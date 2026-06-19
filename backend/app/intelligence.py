# ─────────────────────────────────────────────────────────
# Vector RMS — intelligence.py
# Author: J. Fuentes
# Created: 2026-06-15
# Last updated: 2026-06-19
# v5.1
#
# Vector Intelligence Engine — deterministic scoring +
# Ollama LLM summarization for programs, teams, resources,
# and org-level workforce strategy.
# ─────────────────────────────────────────────────────────

"""
All scoring is deterministic (no LLM). The LLM (Ollama, qwen2.5:3b)
only writes the prose summary from pre-computed findings.
If Ollama isn't running it falls back to an offline summary built
from the same findings — so scores are always there, AI prose is
a nice-to-have on top.

Score weights for program intelligence:
  Execution  35%  — tasks, blockers, schedule slippage
  Budget     25%  — CPI, EAC vs BAC
  Schedule   25%  — SPI, milestone fidelity
  Resources  15%  — team allocation health
"""

import logging
from datetime import datetime, date, timedelta
from typing import Optional

from sqlalchemy.orm import Session
from . import models

logger = logging.getLogger(__name__)

REFERENCE_DATE = date(2026, 6, 13)

# ── Scoring helpers ────────────────────────────────────────────────────────────

def _clamp(v: float) -> float:
    return max(0.0, min(100.0, round(v, 1)))


def _score_from_index(value: float, thresholds: list) -> float:
    """Map a value to a score using (threshold, score) pairs in descending order."""
    for threshold, score in thresholds:
        if value >= threshold:
            return float(score)
    return thresholds[-1][1]


# ── Execution scoring ──────────────────────────────────────────────────────────

def _score_execution(tasks: list, today: date) -> tuple[float, list]:
    """Score task execution health 0-100. Returns (score, findings)."""
    if not tasks:
        return 80.0, []  # no tasks → neutral

    findings = []
    penalty = 0.0
    active = [t for t in tasks if t.status not in ('Complete', 'Cancelled')]

    # Blocked tasks → Critical
    blocked = [t for t in active if t.blocker_flag]
    for t in blocked:
        age = (today - t.updated_at.date() if t.updated_at else 0)
        age_days = age.days if hasattr(age, 'days') else 0
        severity = 'Critical' if age_days >= 14 else 'High'
        penalty += 20 if severity == 'Critical' else 12
        findings.append({
            'type': 'blocked_task',
            'severity': severity,
            'task_id': t.id,
            'task_name': t.name,
            'age_days': age_days,
            'description': f'Blocked for {age_days} days' if age_days else 'Currently blocked',
            'recommendation': 'Escalate blocker — resolve or reassign within 48h',
        })

    # Stalled tasks (no update in 7+ days, not complete)
    stalled = [
        t for t in active
        if not t.blocker_flag
        and t.status == 'In Progress'
        and t.updated_at
        and (today - t.updated_at.date()).days >= 7
    ]
    for t in stalled:
        days = (today - t.updated_at.date()).days
        severity = 'High' if days >= 14 else 'Medium'
        penalty += 10 if severity == 'High' else 5
        findings.append({
            'type': 'stalled_task',
            'severity': severity,
            'task_id': t.id,
            'task_name': t.name,
            'age_days': days,
            'description': f'No update in {days} days',
            'recommendation': 'Request status update from assignee',
        })

    # Unassigned active tasks
    unassigned = [t for t in active if not t.assignee_id and t.status not in ('Not Started',)]
    for t in unassigned:
        penalty += 5
        findings.append({
            'type': 'unassigned_task',
            'severity': 'Medium',
            'task_id': t.id,
            'task_name': t.name,
            'description': 'In progress but unassigned',
            'recommendation': 'Assign an engineer to this task',
        })

    # Over-budget tasks (actual > budget and not making proportional progress)
    for t in active:
        bgt = t.budgeted_hours or 0
        act = t.actual_hours or 0
        pct = t.pct_complete or 0
        if bgt > 0 and act > bgt:
            efficiency = pct / (act / bgt * 100) if bgt > 0 else 1
            sev = 'High' if efficiency < 0.7 else 'Medium'
            penalty += 8 if sev == 'High' else 4
            over_pct = round((act / bgt - 1) * 100)
            findings.append({
                'type': 'over_budget_task',
                'severity': sev,
                'task_id': t.id,
                'task_name': t.name,
                'description': f'{over_pct}% over budget hours, {pct:.0f}% complete',
                'recommendation': 'Review estimate and update ETC — consider re-baselining',
            })
            penalty += 8

    # Not-started tasks past planned start
    not_started_late = [
        t for t in active
        if t.status == 'Not Started'
        and t.planned_start
        and t.planned_start < today
    ]
    for t in not_started_late:
        days = (today - t.planned_start).days
        penalty += 3
        findings.append({
            'type': 'late_start',
            'severity': 'Low',
            'task_id': t.id,
            'task_name': t.name,
            'description': f'Not started — was planned to start {days} days ago',
            'recommendation': 'Confirm start date or reschedule',
        })

    score = _clamp(100 - penalty)
    findings.sort(key=lambda f: ['Critical','High','Medium','Low'].index(f['severity']))
    return score, findings


# ── Budget scoring ─────────────────────────────────────────────────────────────

def _score_budget(cd: Optional[object], tasks: list) -> tuple[float, list]:
    findings = []

    # EV-based CPI from control data
    cpi = getattr(cd, 'cpi', None) if cd else None
    if cpi is not None:
        score = _score_from_index(cpi, [
            (1.05, 100), (1.0, 90), (0.95, 78), (0.9, 62),
            (0.85, 48), (0.8, 35), (0.0, 20),
        ])
        if cpi < 0.9:
            findings.append({
                'type': 'low_cpi',
                'severity': 'High' if cpi < 0.85 else 'Medium',
                'description': f'Cost Performance Index {cpi:.2f} — spending {round((1/cpi-1)*100)}% more than planned for progress achieved',
                'recommendation': 'Review scope, re-estimate remaining work, escalate if CPI < 0.85',
            })
    else:
        # Fallback: hours-based CPI from tasks
        total_bgt = sum(t.budgeted_hours or 0 for t in tasks)
        total_act = sum(t.actual_hours or 0 for t in tasks)
        total_pct = sum((t.pct_complete or 0) * (t.budgeted_hours or 0) for t in tasks)
        if total_bgt > 0:
            ev = total_pct / 100
            hrs_cpi = ev / total_act if total_act > 0 else 1.0
            score = _score_from_index(hrs_cpi, [
                (1.05, 100), (1.0, 90), (0.95, 78), (0.9, 62),
                (0.85, 48), (0.8, 35), (0.0, 20),
            ])
        else:
            score = 75.0  # no data → neutral

    return _clamp(score), findings


# ── Schedule scoring ───────────────────────────────────────────────────────────

def _score_schedule(cd: Optional[object], milestones: list, today: date) -> tuple[float, list]:
    findings = []
    spi = getattr(cd, 'spi', None) if cd else None

    if spi is not None:
        score = _score_from_index(spi, [
            (1.05, 100), (1.0, 90), (0.95, 78), (0.9, 62),
            (0.85, 48), (0.8, 35), (0.0, 20),
        ])
        if spi < 0.9:
            findings.append({
                'type': 'low_spi',
                'severity': 'High' if spi < 0.85 else 'Medium',
                'description': f'Schedule Performance Index {spi:.2f} — behind planned schedule',
                'recommendation': 'Review critical path, identify recovery options',
            })
    else:
        score = 80.0

    # Milestones at risk or delayed
    at_risk = [m for m in milestones if m.status in ('At Risk', 'Delayed')]
    for m in at_risk:
        sev = 'High' if m.status == 'Delayed' else 'Medium'
        score -= 8 if sev == 'High' else 4
        findings.append({
            'type': 'milestone_at_risk',
            'severity': sev,
            'milestone_id': m.id,
            'milestone_name': m.name,
            'description': f'Milestone status: {m.status}',
            'recommendation': 'Review dependencies and recovery plan',
        })

    # Upcoming milestones within 30 days
    upcoming = [
        m for m in milestones
        if m.status not in ('Complete',)
        and m.scheduled_date
        and 0 <= (m.scheduled_date - today).days <= 30
    ]
    for m in upcoming:
        days = (m.scheduled_date - today).days
        findings.append({
            'type': 'upcoming_milestone',
            'severity': 'Low',
            'milestone_id': m.id,
            'milestone_name': m.name,
            'description': f'Due in {days} days',
            'recommendation': 'Verify task completion status',
        })

    return _clamp(score), findings


# ── Resource scoring ───────────────────────────────────────────────────────────

def _score_resources(program: object, db: Session) -> tuple[float, list]:
    from . import logic
    findings = []
    score = 100.0

    assignments = program.assignments
    if not assignments:
        return 70.0, [{
            'type': 'no_resources',
            'severity': 'Medium',
            'description': 'No engineers assigned to this program',
            'recommendation': 'Review staffing plan and assign engineers',
        }]

    today = REFERENCE_DATE
    for a in assignments:
        r = a.resource
        if not r:
            continue
        total_alloc, _ = logic.resource_allocation_breakdown(r, today)
        if total_alloc > 100:
            penalty = min(20, (total_alloc - 100) * 0.3)
            score -= penalty
            findings.append({
                'type': 'overloaded_resource',
                'severity': 'High' if total_alloc > 120 else 'Medium',
                'resource_id': r.id,
                'resource_name': r.name,
                'description': f'{r.name} allocated {total_alloc:.0f}% across all programs',
                'recommendation': f'Reduce allocation or reassign tasks from {r.name}',
            })

    # Skill gap check: demanded skills with no coverage
    demanded_skills = set(d.skill_id for d in program.demands if d.skill_id)
    covered_skills = set()
    for a in assignments:
        if a.resource:
            for rs in a.resource.skills:
                covered_skills.add(rs.skill_id)
    gaps = demanded_skills - covered_skills
    if gaps:
        score -= min(25, len(gaps) * 5)
        skill_names = []
        for sid in list(gaps)[:3]:
            skill = db.get(models.Skill, sid)
            if skill:
                skill_names.append(skill.name)
        findings.append({
            'type': 'skill_gap',
            'severity': 'High' if len(gaps) > 3 else 'Medium',
            'gap_count': len(gaps),
            'description': f'{len(gaps)} required skill(s) not covered: {", ".join(skill_names)}',
            'recommendation': 'Assign engineers with required skills or arrange cross-training',
        })

    return _clamp(score), findings


# ── Main intelligence builder ──────────────────────────────────────────────────

def build_program_intelligence(program_id: int, db: Session) -> dict:
    """Compute deterministic intelligence findings for a program.
    Returns a structured dict ready for storage and LLM summarization.
    """
    program = db.get(models.Program, program_id)
    if not program:
        return {}

    today = REFERENCE_DATE
    tasks = db.query(models.Task).filter(models.Task.program_id == program_id).all()
    milestones = program.milestones
    cd = program.control_data  # ProgramControlData (EV metrics)

    # Score each dimension
    exec_score,  exec_findings  = _score_execution(tasks, today)
    budget_score, budget_findings = _score_budget(cd, tasks)
    sched_score,  sched_findings  = _score_schedule(cd, milestones, today)
    res_score,    res_findings    = _score_resources(program, db)

    # Composite health score
    health = _clamp(
        exec_score   * 0.35 +
        budget_score * 0.25 +
        sched_score  * 0.25 +
        res_score    * 0.15
    )

    def color(s):
        return 'green' if s >= 75 else 'yellow' if s >= 50 else 'red'

    # All findings merged and ranked
    all_findings = exec_findings + budget_findings + sched_findings + res_findings
    all_findings.sort(key=lambda f: ['Critical','High','Medium','Low'].index(f.get('severity','Low')))

    # Active blockers summary
    blockers = [t for t in tasks if t.blocker_flag and t.status not in ('Complete','Cancelled')]

    # Collect recent comments across tasks for LLM context
    recent_comments = []
    for t in tasks:
        for cmt in sorted(getattr(t, 'comments', []), key=lambda x: x.created_at or datetime.min, reverse=True)[:2]:
            recent_comments.append({
                'task_name':  t.name,
                'author':     cmt.author,
                'text':       cmt.text,
                'created_at': cmt.created_at.isoformat() if cmt.created_at else None,
            })
    recent_comments = recent_comments[:10]

    # Task stats
    total_tasks   = len(tasks)
    complete      = sum(1 for t in tasks if t.status == 'Complete')
    in_progress   = sum(1 for t in tasks if t.status == 'In Progress')
    not_started   = sum(1 for t in tasks if t.status == 'Not Started')
    total_bgt_hrs = sum(t.budgeted_hours or 0 for t in tasks)
    total_act_hrs = sum(t.actual_hours or 0 for t in tasks)

    return {
        'program_id':       program_id,
        'program_code':     program.code,
        'program_name':     program.name,
        'generated_at':     datetime.utcnow().isoformat(),
        'health_score':     health,
        'health_color':     color(health),
        'scores': {
            'execution': exec_score,   'execution_color':  color(exec_score),
            'budget':    budget_score, 'budget_color':     color(budget_score),
            'schedule':  sched_score,  'schedule_color':   color(sched_score),
            'resources': res_score,    'resources_color':  color(res_score),
        },
        'findings':     all_findings,
        'findings_by_severity': {
            'critical': [f for f in all_findings if f.get('severity') == 'Critical'],
            'high':     [f for f in all_findings if f.get('severity') == 'High'],
            'medium':   [f for f in all_findings if f.get('severity') == 'Medium'],
            'low':      [f for f in all_findings if f.get('severity') == 'Low'],
        },
        'blockers':       [{'id': t.id, 'name': t.name, 'description': t.blocker_description} for t in blockers],
        'task_stats': {
            'total': total_tasks, 'complete': complete,
            'in_progress': in_progress, 'not_started': not_started,
            'budgeted_hours': round(total_bgt_hrs, 1),
            'actual_hours':   round(total_act_hrs, 1),
        },
        'recent_comments': recent_comments,
        'ev': {
            'cpi': getattr(cd, 'cpi', None),
            'spi': getattr(cd, 'spi', None),
            'pct_complete': getattr(cd, 'pct_complete', None),
        } if cd else {},
    }


# ── Ollama LLM integration ─────────────────────────────────────────────────────

OLLAMA_URL = "http://localhost:11434/api/generate"
DEFAULT_MODEL = "qwen2.5:3b"


def _build_prompt(findings: dict) -> str:
    scores    = findings.get('scores', {})
    ev        = findings.get('ev', {})
    blockers  = findings.get('blockers', [])
    top       = findings.get('findings', [])[:5]
    comments  = findings.get('recent_comments', [])

    cpi_str    = f"CPI {ev['cpi']:.2f}" if ev.get('cpi') else 'CPI unavailable'
    spi_str    = f"SPI {ev['spi']:.2f}" if ev.get('spi') else 'SPI unavailable'
    stats      = findings.get('task_stats', {})
    blocker_str = f"{len(blockers)} active blocker(s)" if blockers else "no active blockers"
    top_risks  = '\n'.join(
        f"- [{f['severity']}] {f.get('task_name', f.get('milestone_name', ''))} — {f['description']}"
        for f in top if f.get('severity') in ('Critical', 'High')
    )
    comment_block = '\n'.join(
        f"- [{c['task_name']}] {c['author']}: {c['text']}"
        for c in comments[:6]
    ) if comments else '- No recent comments'

    return f"""You are an engineering program management assistant. Write a concise 3-4 sentence executive summary of the program status below. Use any recent team comments to add context. Focus on the most important risk and one recommended action. Do not repeat numbers. Be direct. No bullet points.

Program: {findings['program_code']} — {findings['program_name']}
Overall Health: {findings['health_score']:.0f}/100 ({findings['health_color'].upper()})
Schedule: {scores.get('schedule', 0):.0f}/100 · {spi_str}
Budget: {scores.get('budget', 0):.0f}/100 · {cpi_str}
Execution: {scores.get('execution', 0):.0f}/100 · {stats.get('in_progress', 0)} tasks in progress, {blocker_str}
Resources: {scores.get('resources', 0):.0f}/100
Top risks:
{top_risks if top_risks else '- No high-severity risks identified'}
Recent team comments:
{comment_block}

Executive Summary:"""


def generate_llm_summary(findings: dict, model: str = DEFAULT_MODEL) -> tuple[str, str]:
    """Call Ollama to generate a prose summary. Returns (text, model_used)."""
    try:
        import requests
        prompt = _build_prompt(findings)
        resp = requests.post(
            OLLAMA_URL,
            json={"model": model, "prompt": prompt, "stream": False, "options": {"temperature": 0.3, "num_predict": 200}},
            timeout=30,
        )
        if resp.status_code == 200:
            text = resp.json().get("response", "").strip()
            return text, model
        else:
            logger.warning(f"Ollama returned {resp.status_code}")
            return _offline_summary(findings), "offline"
    except Exception as e:
        logger.warning(f"Ollama unavailable: {e}")
        return _offline_summary(findings), "offline"


def _offline_summary(findings: dict) -> str:
    """Deterministic fallback summary when Ollama is not available."""
    h = findings['health_score']
    color = findings['health_color']
    scores = findings.get('scores', {})
    top = findings.get('findings', [])
    critical = [f for f in top if f.get('severity') == 'Critical']
    high     = [f for f in top if f.get('severity') == 'High']
    blockers = findings.get('blockers', [])

    worst_dim = min(scores, key=lambda k: scores.get(k, 100) if not k.endswith('_color') else 100)
    parts = [f"{findings['program_code']} is tracking at {h:.0f}/100 overall health ({color.upper()})."]

    if critical:
        parts.append(f"Critical issue: {critical[0]['description']} — {critical[0]['recommendation']}.")
    elif high:
        parts.append(f"Primary concern: {high[0]['description']}.")
    elif blockers:
        parts.append(f"{len(blockers)} active blocker(s) require attention.")
    else:
        parts.append("No critical risks identified this period.")

    parts.append(f"Lowest performing dimension: {worst_dim} ({scores.get(worst_dim, 0):.0f}/100). Recommend focusing review there.")
    parts.append("Install Ollama (ollama.ai) with qwen2.5:3b to enable AI-generated summaries.")
    return " ".join(parts)


# ── Weekly summary management ──────────────────────────────────────────────────

def get_or_create_weekly_summary(program_id: int, db: Session, force: bool = False) -> models.ProgramSummary:
    """Return cached summary for current ISO week, or generate a new one."""
    today = datetime.utcnow()
    iso_year, iso_week, _ = today.isocalendar()

    existing = db.query(models.ProgramSummary).filter(
        models.ProgramSummary.program_id == program_id,
        models.ProgramSummary.iso_week  == iso_week,
        models.ProgramSummary.iso_year  == iso_year,
    ).first()

    if existing and not force:
        return existing

    # Build findings
    findings = build_program_intelligence(program_id, db)
    if not findings:
        return None

    # LLM summary
    summary_text, llm_model = generate_llm_summary(findings)

    # Upsert
    if existing:
        row = existing
    else:
        row = models.ProgramSummary(
            program_id=program_id,
            iso_week=iso_week,
            iso_year=iso_year,
        )
        db.add(row)

    row.generated_at    = today
    row.health_score    = findings['health_score']
    row.schedule_score  = findings['scores']['schedule']
    row.budget_score    = findings['scores']['budget']
    row.resource_score  = findings['scores']['resources']
    row.execution_score = findings['scores']['execution']
    row.findings_json   = findings
    row.summary_text    = summary_text
    row.llm_model       = llm_model
    db.commit()
    db.refresh(row)

    # Prune to 12 weeks
    cutoff = today - timedelta(weeks=12)
    db.query(models.ProgramSummary).filter(
        models.ProgramSummary.program_id == program_id,
        models.ProgramSummary.generated_at < cutoff,
    ).delete()
    db.commit()

    return row


# ══════════════════════════════════════════════════════════════════════════════
# TEAM INTELLIGENCE
# ══════════════════════════════════════════════════════════════════════════════

def build_team_intelligence(manager_id: int, db: Session) -> dict:
    """Compute deterministic intelligence findings for a manager's team.

    Dimensions:
      Utilization (40%) — allocation health across all team members
      Coverage    (30%) — skill coverage vs. program demands
      Execution   (30%) — task completion, blockers, stall rate
    """
    manager = db.get(models.Resource, manager_id)
    if not manager:
        return {}

    from . import logic
    today = REFERENCE_DATE

    members = db.query(models.Resource).filter(
        models.Resource.manager_id == manager_id
    ).all()
    if not members:
        return {}

    findings = []

    # ── Utilization scoring ────────────────────────────────────────────────────
    util_score = 100.0
    member_loads = []
    overloaded, at_risk_members, available = [], [], []
    single_points = []   # only resource with a critical skill

    for m in members:
        total_alloc, breakdown = logic.resource_allocation_breakdown(m, today)
        member_loads.append({"resource": m, "alloc": total_alloc, "breakdown": breakdown})

        if total_alloc > 100:
            overloaded.append(m)
            over_pct = round(total_alloc - 100)
            severity = 'Critical' if total_alloc > 130 else 'High'
            util_score -= 15 if severity == 'Critical' else 8
            findings.append({
                'type': 'overloaded_member',
                'severity': severity,
                'resource_id': m.id,
                'resource_name': m.name,
                'description': f'{m.name} is at {total_alloc:.0f}% allocation ({over_pct}% over capacity)',
                'recommendation': f'Redistribute tasks from {m.name} or defer lower-priority work',
            })
        elif total_alloc >= 85:
            at_risk_members.append(m)
            util_score -= 3
        else:
            available.append(m)
            # Underutilized — flag if < 50%
            if total_alloc < 50:
                findings.append({
                    'type': 'underutilized_member',
                    'severity': 'Low',
                    'resource_id': m.id,
                    'resource_name': m.name,
                    'description': f'{m.name} is at only {total_alloc:.0f}% — capacity available',
                    'recommendation': f'Consider assigning {m.name} to understaffed work items',
                })

    # Single points of failure — skill held by only 1 team member
    skill_holders: dict = {}
    for m in members:
        for rs in m.skills:
            if rs.skill is None:
                continue
            skill_holders.setdefault(rs.skill_id, []).append(m)
    for sid, holders in skill_holders.items():
        if len(holders) == 1:
            holder = holders[0]
            skill = db.get(models.Skill, sid)
            if skill:
                findings.append({
                    'type': 'single_point_of_failure',
                    'severity': 'Medium',
                    'resource_id': holder.id,
                    'resource_name': holder.name,
                    'skill': skill.name,
                    'description': f'{holder.name} is the only team member with {skill.name}',
                    'recommendation': f'Cross-train a second engineer on {skill.name} to reduce risk',
                })
                util_score -= 2

    # ── Coverage scoring ───────────────────────────────────────────────────────
    cov_score = 100.0
    # Demanded skills across programs this team works on
    program_ids = set()
    for ml in member_loads:
        for b in ml['breakdown']:
            program_ids.add(b['program_id'])

    demanded_skills: dict = {}
    for pid in program_ids:
        prog = db.get(models.Program, pid)
        if not prog:
            continue
        for d in prog.demands:
            if d.skill_id:
                demanded_skills[d.skill_id] = demanded_skills.get(d.skill_id, 0) + 1

    team_skills = set()
    for m in members:
        for rs in m.skills:
            team_skills.add(rs.skill_id)

    uncovered = {sid for sid in demanded_skills if sid not in team_skills}
    if uncovered:
        cov_score -= min(40, len(uncovered) * 8)
        skill_names = []
        for sid in list(uncovered)[:4]:
            s = db.get(models.Skill, sid)
            if s:
                skill_names.append(s.name)
        findings.append({
            'type': 'team_skill_gap',
            'severity': 'High' if len(uncovered) > 2 else 'Medium',
            'gap_count': len(uncovered),
            'description': f'{len(uncovered)} demanded skill(s) not covered by team: {", ".join(skill_names)}',
            'recommendation': 'Hire or train for missing skills, or reassign work to engineers with coverage',
        })

    # ── Execution scoring ──────────────────────────────────────────────────────
    exec_score = 100.0
    # All tasks assigned to team members
    all_task_ids = set()
    member_ids = {m.id for m in members}
    team_tasks = db.query(models.Task).filter(
        models.Task.assignee_id.in_(member_ids)
    ).all()

    blocked_tasks = [t for t in team_tasks if t.blocker_flag and t.status not in ('Complete', 'Cancelled')]
    stalled_tasks = [
        t for t in team_tasks
        if t.status == 'In Progress' and not t.blocker_flag
        and t.updated_at and (today - t.updated_at.date()).days >= 7
    ]
    unassigned_active = db.query(models.Task).filter(
        models.Task.assignee_id.is_(None),
        models.Task.status.in_(['In Progress', 'Not Started']),
        models.Task.program_id.in_(program_ids),
    ).all()

    exec_score -= min(30, len(blocked_tasks) * 15)
    exec_score -= min(20, len(stalled_tasks) * 5)
    exec_score -= min(10, len(unassigned_active) * 3)

    if blocked_tasks:
        findings.append({
            'type': 'team_blocked_tasks',
            'severity': 'High' if len(blocked_tasks) > 1 else 'Medium',
            'count': len(blocked_tasks),
            'description': f'{len(blocked_tasks)} task(s) assigned to team are currently blocked',
            'recommendation': 'Review blockers in standup and escalate if > 7 days',
        })
    if stalled_tasks:
        findings.append({
            'type': 'team_stalled_tasks',
            'severity': 'Medium',
            'count': len(stalled_tasks),
            'description': f'{len(stalled_tasks)} in-progress task(s) have had no update in 7+ days',
            'recommendation': 'Request status update — confirm tasks are still active',
        })
    if unassigned_active:
        findings.append({
            'type': 'unassigned_work',
            'severity': 'Low',
            'count': len(unassigned_active),
            'description': f'{len(unassigned_active)} active task(s) in team programs have no assignee',
            'recommendation': 'Assign engineers or mark tasks as Not Started',
        })

    # Composite score
    health = _clamp(util_score * 0.40 + cov_score * 0.30 + _clamp(exec_score) * 0.30)

    def color(s): return 'green' if s >= 75 else 'yellow' if s >= 50 else 'red'

    findings.sort(key=lambda f: ['Critical','High','Medium','Low'].index(f.get('severity','Low')))

    return {
        'manager_id':       manager_id,
        'manager_name':     manager.name,
        'manager_title':    manager.title,
        'health_score':     health,
        'health_color':     color(health),
        'scores': {
            'utilization': _clamp(util_score),  'utilization_color': color(_clamp(util_score)),
            'coverage':    _clamp(cov_score),   'coverage_color':    color(_clamp(cov_score)),
            'execution':   _clamp(exec_score),  'execution_color':   color(_clamp(exec_score)),
        },
        'findings':       findings,
        'member_count':   len(members),
        'overloaded':     len(overloaded),
        'at_risk':        len(at_risk_members),
        'available':      len(available),
        'team_tasks':     len(team_tasks),
        'blocked_tasks':  len(blocked_tasks),
        'spof_count':     sum(1 for f in findings if f['type'] == 'single_point_of_failure'),
    }


def _build_team_prompt(findings: dict) -> str:
    scores = findings.get('scores', {})
    top = findings.get('findings', [])[:4]
    top_risks = '\n'.join(
        f"- [{f['severity']}] {f['description']}"
        for f in top if f.get('severity') in ('Critical', 'High', 'Medium')
    )
    return f"""You are an engineering program management assistant. Write a concise 2-3 sentence team health summary. Focus on the most important concern and one action. Be direct. No bullet points.

Team Manager: {findings['manager_name']} ({findings.get('manager_title','')})
Health: {findings['health_score']:.0f}/100 ({findings['health_color'].upper()})
Utilization: {scores.get('utilization',0):.0f}/100  Coverage: {scores.get('coverage',0):.0f}/100  Execution: {scores.get('execution',0):.0f}/100
Team: {findings['member_count']} engineers, {findings['overloaded']} overloaded, {findings['available']} available
Blocked tasks: {findings['blocked_tasks']}  Single-points-of-failure: {findings['spof_count']}
Key issues:
{top_risks if top_risks else '- No high-severity issues'}

Team Summary:"""


def get_or_create_team_summary(manager_id: int, db: Session, force: bool = False) -> models.TeamSummary:
    today = datetime.utcnow()
    iso_year, iso_week, _ = today.isocalendar()

    existing = db.query(models.TeamSummary).filter(
        models.TeamSummary.manager_id == manager_id,
        models.TeamSummary.iso_week  == iso_week,
        models.TeamSummary.iso_year  == iso_year,
    ).first()

    if existing and not force:
        return existing

    findings = build_team_intelligence(manager_id, db)
    if not findings:
        return None

    # LLM prose
    try:
        import requests
        prompt = _build_team_prompt(findings)
        resp = requests.post(
            OLLAMA_URL,
            json={"model": DEFAULT_MODEL, "prompt": prompt, "stream": False,
                  "options": {"temperature": 0.3, "num_predict": 150}},
            timeout=30,
        )
        if resp.status_code == 200:
            summary_text = resp.json().get("response", "").strip()
            llm_model = DEFAULT_MODEL
        else:
            raise Exception(f"Ollama {resp.status_code}")
    except Exception:
        h = findings['health_score']
        top = findings['findings'][:2]
        summary_text = f"{findings['manager_name']}'s team is at {h:.0f}/100 health ({findings['health_color'].upper()})."
        if top:
            summary_text += f" Primary concern: {top[0]['description']}."
        if findings['available'] > 0:
            summary_text += f" {findings['available']} engineer(s) have capacity available."
        llm_model = "offline"

    row = existing or models.TeamSummary(
        manager_id=manager_id, iso_week=iso_week, iso_year=iso_year
    )
    if not existing:
        db.add(row)

    row.generated_at    = today
    row.health_score    = findings['health_score']
    row.utilization_score = findings['scores']['utilization']
    row.coverage_score    = findings['scores']['coverage']
    row.execution_score   = findings['scores']['execution']
    row.findings_json   = findings
    row.summary_text    = summary_text
    row.llm_model       = llm_model
    db.commit()
    db.refresh(row)

    # Prune to 12 weeks
    cutoff = today - timedelta(weeks=12)
    db.query(models.TeamSummary).filter(
        models.TeamSummary.manager_id == manager_id,
        models.TeamSummary.generated_at < cutoff,
    ).delete()
    db.commit()
    return row


# ══════════════════════════════════════════════════════════════════════════════
# RESOURCE INTELLIGENCE
# ══════════════════════════════════════════════════════════════════════════════

def build_resource_intelligence(resource_id: int, db: Session) -> dict:
    """
    Deterministic intelligence findings for a single resource.

    Dimensions:
      Utilization   (35%) — allocation health, overload risk
      Skills        (30%) — skill coverage, depth, uniqueness in org
      Execution     (20%) — task completion rate, blockers, staleness
      Career        (15%) — experience vs seniority, growth indicators

    Feeds Ollama for staffing strategy recommendations.
    """
    resource = db.get(models.Resource, resource_id)
    if not resource:
        return {}

    from . import logic
    today = REFERENCE_DATE
    findings = []

    # ── Utilization ───────────────────────────────────────────────────────────
    total_alloc, breakdown = logic.resource_allocation_breakdown(resource, today)
    util_score = 100.0

    if total_alloc > 130:
        util_score -= 40
        findings.append({
            'type': 'critical_overload', 'severity': 'Critical',
            'description': f'{resource.name} is at {total_alloc:.0f}% allocation — severely over capacity',
            'recommendation': 'Immediately reduce load: defer or reassign lowest-priority program work',
        })
    elif total_alloc > 100:
        util_score -= 20
        findings.append({
            'type': 'overloaded', 'severity': 'High',
            'description': f'{resource.name} is at {total_alloc:.0f}% allocation ({total_alloc-100:.0f}% over capacity)',
            'recommendation': 'Reduce allocation on one program or request additional headcount',
        })
    elif total_alloc < 40:
        util_score -= 10
        findings.append({
            'type': 'underutilized', 'severity': 'Low',
            'description': f'{resource.name} is at only {total_alloc:.0f}% allocation — significant capacity available',
            'recommendation': 'Consider assigning to under-staffed programs or growth opportunities',
        })

    # Multiple program assignments → single point of failure risk
    active_programs = [b for b in breakdown if b.get('allocation_pct', 0) > 0]
    if len(active_programs) >= 3:
        util_score -= 10
        findings.append({
            'type': 'multi_program_risk', 'severity': 'Medium',
            'description': f'Assigned to {len(active_programs)} programs simultaneously — context switching risk',
            'recommendation': 'Consolidate to 2 programs max for sustained delivery quality',
        })

    # ── Skills ────────────────────────────────────────────────────────────────
    skill_score = 100.0
    resource_skills = [rs for rs in resource.skills if rs.skill]
    skill_names = [rs.skill.name for rs in resource_skills if rs.skill]

    if not skill_names:
        skill_score -= 30
        findings.append({
            'type': 'no_skills_recorded', 'severity': 'Medium',
            'description': 'No skills recorded for this engineer',
            'recommendation': 'Update skills profile to enable intelligent staffing recommendations',
        })
    else:
        # Check skill uniqueness across org — sole expert risk
        all_resources = db.query(models.Resource).all()
        for rs in resource_skills:
            if not rs.skill:
                continue
            holders = [
                r for r in all_resources
                if any(s.skill_id == rs.skill_id for s in r.skills)
            ]
            if len(holders) == 1:
                skill_score -= 5
                findings.append({
                    'type': 'sole_skill_expert', 'severity': 'High',
                    'description': f'{resource.name} is the only engineer with {rs.skill.name} — single point of failure',
                    'recommendation': f'Cross-train at least one other engineer on {rs.skill.name}',
                })

        # Check skill depth (proficiency scores)
        low_prof = [rs for rs in resource_skills if rs.skill and (rs.proficiency or 0) < 3]
        if len(low_prof) > len(resource_skills) // 2:
            skill_score -= 10
            findings.append({
                'type': 'low_proficiency_breadth', 'severity': 'Low',
                'description': f'{len(low_prof)} of {len(resource_skills)} skills rated below proficiency level 3',
                'recommendation': 'Focus development on deepening 2-3 core skills before broadening',
            })

    # Skill gap vs demanded skills across active programs
    demanded_skills = set()
    for a in resource.assignments:
        prog = db.get(models.Program, a.program_id) if a.program_id else None
        if prog:
            for d in prog.demands:
                if d.skill_id:
                    demanded_skills.add(d.skill_id)
    held_skills = {rs.skill_id for rs in resource_skills}
    missing = demanded_skills - held_skills
    if missing:
        skill_score -= min(25, len(missing) * 8)
        missing_names = []
        for sid in list(missing)[:3]:
            sk = db.get(models.Skill, sid)
            if sk:
                missing_names.append(sk.name)
        findings.append({
            'type': 'skill_demand_gap', 'severity': 'Medium',
            'description': f'{len(missing)} skill(s) demanded by assigned programs not in profile: {", ".join(missing_names)}',
            'recommendation': 'Arrange training or pair with an engineer who has these skills',
        })

    # ── Execution ─────────────────────────────────────────────────────────────
    exec_score = 100.0
    tasks = db.query(models.Task).filter(
        models.Task.assignee_id == resource_id
    ).all()
    active_tasks  = [t for t in tasks if t.status not in ('Complete', 'Cancelled')]
    blocked_tasks = [t for t in active_tasks if t.blocker_flag]
    stalled_tasks = [
        t for t in active_tasks
        if t.status == 'In Progress' and t.updated_at
        and (today - t.updated_at.date()).days >= 7
    ]
    over_budget   = [
        t for t in active_tasks
        if t.budgeted_hours and t.actual_hours and t.actual_hours > t.budgeted_hours
    ]

    if blocked_tasks:
        exec_score -= min(30, len(blocked_tasks) * 15)
        findings.append({
            'type': 'blocked_tasks', 'severity': 'High',
            'description': f'{len(blocked_tasks)} of {resource.name}\'s tasks are currently blocked',
            'recommendation': 'Resolve blockers in next standup or escalate to program manager',
        })
    if stalled_tasks:
        exec_score -= min(20, len(stalled_tasks) * 8)
        findings.append({
            'type': 'stalled_tasks', 'severity': 'Medium',
            'description': f'{len(stalled_tasks)} task(s) with no update in 7+ days',
            'recommendation': 'Request status update — confirm work is still active',
        })
    if over_budget:
        exec_score -= min(15, len(over_budget) * 5)
        findings.append({
            'type': 'over_budget_tasks', 'severity': 'Medium',
            'description': f'{len(over_budget)} task(s) have exceeded budgeted hours',
            'recommendation': 'Review ETC estimates — consider re-baselining affected tasks',
        })

    complete_rate = len([t for t in tasks if t.status == 'Complete']) / max(1, len(tasks)) * 100

    # ── Career ────────────────────────────────────────────────────────────────
    career_score = 75.0  # neutral default
    yrs = resource.years_experience or 0
    if yrs < 2 and total_alloc > 90:
        career_score -= 15
        findings.append({
            'type': 'junior_overloaded', 'severity': 'Medium',
            'description': f'Junior engineer ({yrs}y exp) at {total_alloc:.0f}% allocation — risk of burnout and quality impact',
            'recommendation': 'Reduce load and pair with a senior mentor',
        })
    if yrs > 8 and not skill_names:
        career_score -= 10
        findings.append({
            'type': 'senior_undocumented', 'severity': 'Low',
            'description': f'Senior engineer ({yrs}y exp) with no skills recorded — knowledge not captured',
            'recommendation': 'Document skill profile to enable mentoring and succession planning',
        })

    # ── Composite score ───────────────────────────────────────────────────────
    health = _clamp(
        _clamp(util_score)  * 0.35 +
        _clamp(skill_score) * 0.30 +
        _clamp(exec_score)  * 0.20 +
        career_score        * 0.15
    )

    def color(s): return 'green' if s >= 75 else 'yellow' if s >= 50 else 'red'

    findings.sort(key=lambda f: ['Critical','High','Medium','Low'].index(f.get('severity','Low')))

    return {
        'resource_id':   resource_id,
        'resource_name': resource.name,
        'resource_title': resource.title,
        'health_score':  health,
        'health_color':  color(health),
        'scores': {
            'utilization': _clamp(util_score),  'utilization_color': color(_clamp(util_score)),
            'skills':      _clamp(skill_score), 'skills_color':      color(_clamp(skill_score)),
            'execution':   _clamp(exec_score),  'execution_color':   color(_clamp(exec_score)),
            'career':      career_score,         'career_color':      color(career_score),
        },
        'findings':         findings,
        'allocation_pct':   total_alloc,
        'program_count':    len(active_programs),
        'skill_count':      len(skill_names),
        'skill_names':      skill_names[:8],
        'task_stats': {
            'total':    len(tasks),
            'active':   len(active_tasks),
            'blocked':  len(blocked_tasks),
            'complete': len([t for t in tasks if t.status == 'Complete']),
            'complete_rate': round(complete_rate, 1),
        },
    }


def _build_resource_prompt(findings: dict) -> str:
    scores = findings.get('scores', {})
    top    = findings.get('findings', [])[:5]
    skills = ', '.join(findings.get('skill_names', [])[:6]) or 'none recorded'
    tasks  = findings.get('task_stats', {})
    issues = '\n'.join(f"- [{f['severity']}] {f['description']}" for f in top)

    return f"""You are an engineering staffing advisor. Write a concise 3-4 sentence recommendation for this engineer's staffing situation. Focus on the most important concern and one concrete action. Be direct. No bullet points.

Engineer: {findings['resource_name']} ({findings.get('resource_title','')})
Health: {findings['health_score']:.0f}/100 ({findings['health_color'].upper()})
Allocation: {findings['allocation_pct']:.0f}% across {findings['program_count']} program(s)
Skills: {findings['skill_count']} recorded ({skills})
Utilization: {scores.get('utilization',0):.0f}/100  Skills: {scores.get('skills',0):.0f}/100  Execution: {scores.get('execution',0):.0f}/100
Tasks: {tasks.get('active',0)} active, {tasks.get('blocked',0)} blocked, {tasks.get('complete_rate',0)}% completion rate
Key issues:
{issues if issues else '- No significant issues identified'}

Staffing Recommendation:"""


def get_or_create_resource_summary(resource_id: int, db: Session, force: bool = False):
    """Weekly cached resource intelligence summary using ProgramSummary pattern.
    Uses manager_id slot with negative resource_id as a workaround (clean model in backlog).
    """
    # Use program_summaries table with program_id = -resource_id as a workaround
    # TODO: add ResourceSummary model in next migration
    findings = build_resource_intelligence(resource_id, db)
    if not findings:
        return None

    try:
        import requests as _requests
        prompt = _build_resource_prompt(findings)
        resp = _requests.post(
            OLLAMA_URL,
            json={"model": DEFAULT_MODEL, "prompt": prompt, "stream": False,
                  "options": {"temperature": 0.3, "num_predict": 180}},
            timeout=30,
        )
        if resp.status_code == 200:
            summary_text = resp.json().get("response", "").strip()
            llm_model = DEFAULT_MODEL
        else:
            raise Exception(f"Ollama {resp.status_code}")
    except Exception:
        h = findings['health_score']
        top = findings['findings'][:2]
        summary_text = f"{findings['resource_name']} has a staffing health score of {h:.0f}/100 ({findings['health_color'].upper()})."
        if top:
            summary_text += f" Primary concern: {top[0]['description']}."
        if findings['task_stats']['blocked'] > 0:
            summary_text += f" {findings['task_stats']['blocked']} task(s) are currently blocked and need attention."
        summary_text += " Install Ollama (ollama.ai) with qwen2.5:3b for AI-powered staffing recommendations."
        llm_model = "offline"

    findings['summary_text'] = summary_text
    findings['llm_model'] = llm_model
    return findings


# ══════════════════════════════════════════════════════════════════════════════
# WORKFORCE INTELLIGENCE  (org-level — Resources page)
# ══════════════════════════════════════════════════════════════════════════════

def build_workforce_intelligence(db: Session) -> dict:
    """
    Org-level workforce analysis for engineering leaders.

    Answers:
    - Current utilization health across all engineers
    - Skill gaps vs active program demands
    - Future staffing needs from Not-Started / Inactive programs
    - Hire / redeploy / reduce recommendations by skill, site, experience level
    """
    from . import logic
    today = REFERENCE_DATE

    all_resources = db.query(models.Resource).all()
    all_programs  = db.query(models.Program).all()
    if not all_resources:
        return {}

    active_programs     = [p for p in all_programs if p.status in ('Active',)]
    pipeline_programs   = [p for p in all_programs if p.status in ('Not Started', 'Inactive')]
    completed_programs  = [p for p in all_programs if p.status in ('Complete',)]

    findings = []

    # ── Current utilization ───────────────────────────────────────────────────
    util_score = 100.0
    overloaded, at_risk, available, benched = [], [], [], []

    for r in all_resources:
        total, breakdown = logic.resource_allocation_breakdown(r, today)
        if total > 100:
            overloaded.append({'id': r.id, 'name': r.name, 'title': r.title,
                               'location': r.location, 'alloc': total,
                               'programs': [b['program_code'] for b in breakdown if b.get('allocation_pct', 0) > 0]})
        elif total >= 85:
            at_risk.append({'id': r.id, 'name': r.name, 'title': r.title,
                            'location': r.location, 'alloc': total})
        elif total < 20:
            benched.append({'id': r.id, 'name': r.name, 'title': r.title,
                            'location': r.location, 'alloc': total})
        else:
            available.append({'id': r.id, 'name': r.name, 'alloc': total})

    util_score -= min(35, len(overloaded) * 8)
    util_score -= min(15, len(benched) * 5)

    if overloaded:
        findings.append({
            'type': 'overloaded_engineers', 'severity': 'High',
            'count': len(overloaded),
            'description': f'{len(overloaded)} engineer(s) over 100% allocation — delivery risk',
            'recommendation': 'Redistribute work or delay lower-priority program tasks',
            'details': [f"{r['name']} ({r['alloc']:.0f}%)" for r in overloaded[:5]],
        })
    if benched:
        findings.append({
            'type': 'underutilized_engineers', 'severity': 'Medium',
            'count': len(benched),
            'description': f'{len(benched)} engineer(s) below 20% allocation — capacity being wasted',
            'recommendation': 'Assign to pipeline programs or internal improvement initiatives',
            'details': [f"{r['name']} ({r['alloc']:.0f}%)" for r in benched[:5]],
        })

    # ── Active program skill gaps ─────────────────────────────────────────────
    skill_score = 100.0
    active_demanded: dict[int, float] = {}   # skill_id → total FTE·months demanded

    for p in active_programs:
        for d in p.demands:
            if d.skill_id:
                active_demanded[d.skill_id] = active_demanded.get(d.skill_id, 0) + 1

    # Skills held across org
    org_skills: dict[int, list] = {}
    for r in all_resources:
        for rs in r.skills:
            if rs.skill_id:
                org_skills.setdefault(rs.skill_id, []).append(r)

    active_gaps = []
    for sid, demand in active_demanded.items():
        holders = org_skills.get(sid, [])
        sk = db.get(models.Skill, sid)
        if not sk:
            continue
        if not holders:
            active_gaps.append({'skill': sk.name, 'skill_id': sid, 'demand': demand,
                                'holders': 0, 'severity': 'Critical'})
        elif len(holders) == 1:
            active_gaps.append({'skill': sk.name, 'skill_id': sid, 'demand': demand,
                                'holders': 1, 'holder_name': holders[0].name,
                                'severity': 'High'})

    if active_gaps:
        skill_score -= min(40, len(active_gaps) * 10)
        critical = [g for g in active_gaps if g['severity'] == 'Critical']
        high     = [g for g in active_gaps if g['severity'] == 'High']
        if critical:
            findings.append({
                'type': 'critical_skill_gaps', 'severity': 'Critical',
                'count': len(critical),
                'description': f'{len(critical)} skill(s) demanded by active programs with NO coverage in org',
                'recommendation': 'Hire immediately or contract — these skills have zero internal coverage',
                'details': [f"{g['skill']} (0 engineers)" for g in critical[:5]],
            })
        if high:
            findings.append({
                'type': 'single_expert_skills', 'severity': 'High',
                'count': len(high),
                'description': f'{len(high)} skill(s) held by only one engineer each — single points of failure',
                'recommendation': 'Cross-train a second engineer on each critical skill',
                'details': [f"{g['skill']} (only {g['holder_name']})" for g in high[:5]],
            })

    # ── Pipeline demand analysis (Not Started / Inactive programs) ────────────
    pipeline_score = 75.0  # neutral until we have data
    pipeline_demanded: dict[int, float] = {}
    pipeline_by_site:  dict[str, dict[int, float]] = {}

    for p in pipeline_programs:
        site = getattr(p, 'primary_site', None) or 'Unknown'
        for d in p.demands:
            if d.skill_id:
                pipeline_demanded[d.skill_id] = pipeline_demanded.get(d.skill_id, 0) + 1
                pipeline_by_site.setdefault(site, {})
                pipeline_by_site[site][d.skill_id] = pipeline_by_site[site].get(d.skill_id, 0) + 1

    # Skills needed by pipeline that aren't covered or are thin
    pipeline_gaps = []
    for sid, demand in pipeline_demanded.items():
        holders = org_skills.get(sid, [])
        sk = db.get(models.Skill, sid)
        if not sk:
            continue
        # Available capacity: holders not currently over 80%
        avail_holders = []
        for r in holders:
            total, _ = logic.resource_allocation_breakdown(r, today)
            if total < 80:
                avail_holders.append(r)
        if len(avail_holders) == 0:
            pipeline_gaps.append({
                'skill': sk.name, 'skill_id': sid,
                'demand_units': demand, 'available_engineers': 0,
                'total_engineers': len(holders),
                'action': 'hire' if not holders else 'free_up',
            })
        elif demand > len(avail_holders) * 2:  # demand significantly exceeds supply
            pipeline_gaps.append({
                'skill': sk.name, 'skill_id': sid,
                'demand_units': demand, 'available_engineers': len(avail_holders),
                'total_engineers': len(holders),
                'action': 'grow',
            })

    if pipeline_programs:
        if pipeline_gaps:
            hire_skills   = [g for g in pipeline_gaps if g['action'] in ('hire',)]
            grow_skills   = [g for g in pipeline_gaps if g['action'] in ('grow', 'free_up')]
            if hire_skills:
                pipeline_score -= 20
                findings.append({
                    'type': 'pipeline_hire_needed', 'severity': 'High',
                    'count': len(hire_skills),
                    'program_count': len(pipeline_programs),
                    'description': f'{len(hire_skills)} skill(s) needed by {len(pipeline_programs)} pipeline program(s) with no available coverage',
                    'recommendation': 'Begin hiring pipeline to have engineers ready when programs activate',
                    'details': [f"{g['skill']} — hire {max(1, int(g['demand_units']))} engineer(s)" for g in hire_skills[:6]],
                })
            if grow_skills:
                findings.append({
                    'type': 'pipeline_capacity_gap', 'severity': 'Medium',
                    'count': len(grow_skills),
                    'description': f'{len(grow_skills)} skill(s) have insufficient capacity for pipeline program demand',
                    'recommendation': 'Train current engineers or hire 1-2 additional per skill',
                    'details': [f"{g['skill']} — {g['available_engineers']} available, ~{g['demand_units']:.0f} units needed" for g in grow_skills[:6]],
                })
        else:
            findings.append({
                'type': 'pipeline_coverage_ok', 'severity': 'Low',
                'description': f'{len(pipeline_programs)} pipeline program(s) — current team appears capable of covering demand',
                'recommendation': 'Monitor as programs approach activation — reassess quarterly',
            })

    # ── Site balance analysis ─────────────────────────────────────────────────
    site_counts: dict[str, int] = {}
    for r in all_resources:
        loc = r.location or 'Unknown'
        site_counts[loc] = site_counts.get(loc, 0) + 1

    # ── Headcount by experience level ─────────────────────────────────────────
    exp_bands = {'Junior (0-3y)': 0, 'Mid (4-7y)': 0, 'Senior (8-12y)': 0, 'Principal (13y+)': 0}
    for r in all_resources:
        yrs = r.years_experience or 0
        if yrs <= 3:   exp_bands['Junior (0-3y)'] += 1
        elif yrs <= 7: exp_bands['Mid (4-7y)'] += 1
        elif yrs <= 12: exp_bands['Senior (8-12y)'] += 1
        else:           exp_bands['Principal (13y+)'] += 1

    # ── Composite health ──────────────────────────────────────────────────────
    health = _clamp(
        _clamp(util_score)     * 0.40 +
        _clamp(skill_score)    * 0.35 +
        _clamp(pipeline_score) * 0.25
    )

    def color(s): return 'green' if s >= 75 else 'yellow' if s >= 50 else 'red'
    findings.sort(key=lambda f: ['Critical','High','Medium','Low'].index(f.get('severity','Low')))

    return {
        'health_score':   health,
        'health_color':   color(health),
        'scores': {
            'utilization': _clamp(util_score),  'utilization_color': color(_clamp(util_score)),
            'skills':      _clamp(skill_score), 'skills_color':      color(_clamp(skill_score)),
            'pipeline':    _clamp(pipeline_score), 'pipeline_color': color(_clamp(pipeline_score)),
        },
        'findings': findings,
        'headcount': {
            'total':      len(all_resources),
            'overloaded': len(overloaded),
            'at_risk':    len(at_risk),
            'available':  len(available),
            'benched':    len(benched),
        },
        'programs': {
            'active':    len(active_programs),
            'pipeline':  len(pipeline_programs),
            'completed': len(completed_programs),
        },
        'site_counts':    site_counts,
        'exp_bands':      exp_bands,
        'active_gaps':    active_gaps[:10],
        'pipeline_gaps':  pipeline_gaps[:10],
        'overloaded':     overloaded[:8],
        'benched':        benched[:8],
    }


def _build_workforce_prompt(data: dict) -> str:
    scores = data.get('scores', {})
    hc     = data.get('headcount', {})
    progs  = data.get('programs', {})
    top    = data.get('findings', [])[:5]
    gaps   = data.get('active_gaps', [])[:4]
    pipe   = data.get('pipeline_gaps', [])[:4]
    sites  = data.get('site_counts', {})

    issues = '\n'.join(f"- [{f['severity']}] {f['description']}" for f in top)
    gap_str  = ', '.join(g['skill'] for g in gaps) or 'none'
    pipe_str = ', '.join(g['skill'] for g in pipe) or 'none'
    site_str = ', '.join(f"{s}: {n}" for s,n in sites.items())

    return f"""You are an engineering workforce planning advisor. Write a concise 4-5 sentence executive assessment for a senior engineering leader. Cover: current team health, most urgent staffing action, and one pipeline readiness recommendation. Be direct and specific. No bullet points.

Organization: {hc.get('total',0)} engineers across {site_str}
Team Health: {data.get('health_score',0):.0f}/100 ({data.get('health_color','').upper()})
Utilization: {scores.get('utilization',0):.0f}/100  Skills: {scores.get('skills',0):.0f}/100  Pipeline Readiness: {scores.get('pipeline',0):.0f}/100
Active programs: {progs.get('active',0)}  Pipeline: {progs.get('pipeline',0)}  Overloaded engineers: {hc.get('overloaded',0)}  Benched: {hc.get('benched',0)}
Active skill gaps: {gap_str}
Pipeline skill needs: {pipe_str}
Key findings:
{issues if issues else '- No critical issues identified'}

Workforce Assessment:"""


def get_workforce_summary(db: Session, force: bool = False) -> dict:
    """Generate workforce intelligence with optional LLM summary."""
    data = build_workforce_intelligence(db)
    if not data:
        return {}

    try:
        import requests as _req
        resp = _req.post(
            OLLAMA_URL,
            json={"model": DEFAULT_MODEL, "prompt": _build_workforce_prompt(data),
                  "stream": False, "options": {"temperature": 0.3, "num_predict": 220}},
            timeout=30,
        )
        if resp.status_code == 200:
            data['summary_text'] = resp.json().get("response", "").strip()
            data['llm_model'] = DEFAULT_MODEL
        else:
            raise Exception(f"Ollama {resp.status_code}")
    except Exception:
        hc = data.get('headcount', {})
        h  = data.get('health_score', 0)
        top = data.get('findings', [])[:2]
        s = f"The organization's {hc.get('total',0)}-engineer team has a workforce health score of {h:.0f}/100."
        if top:
            s += f" Primary concern: {top[0]['description']}."
        pipe = data.get('programs', {}).get('pipeline', 0)
        if pipe:
            s += f" {pipe} pipeline program(s) require staffing readiness planning."
        s += " Install Ollama for AI-generated workforce recommendations."
        data['summary_text'] = s
        data['llm_model'] = 'offline'

    return data


# ══════════════════════════════════════════════════════════════════════════════
# WORKFORCE INTELLIGENCE  — org-level staffing strategy
# ══════════════════════════════════════════════════════════════════════════════

def build_workforce_intelligence(db: Session) -> dict:
    """
    Org-level workforce intelligence for leaders.

    Analyzes:
    - Current headcount by site, skill category, experience level
    - Allocation health across all engineers
    - Active program demand vs current capacity
    - Upcoming program demand (Not Started / Inactive) → growth signals
    - Skill gaps vs future demand
    - Staffing recommendations: hire / redeploy / reduce
    """
    today = REFERENCE_DATE
    from . import logic, models

    all_resources = db.query(models.Resource).all()
    all_programs  = db.query(models.Program).all()

    active_programs   = [p for p in all_programs if p.status in ('Active', 'On Track', 'At Risk', 'Delayed')]
    pipeline_programs = [p for p in all_programs if p.status in ('Not Started', 'Inactive', 'Planned')]

    findings = []

    # ── Headcount snapshot ────────────────────────────────────────────────────
    total_hc = len(all_resources)
    by_site  = {}
    by_level = {'Senior': 0, 'Staff': 0, 'Mid': 0, 'Junior': 0, 'Lead': 0, 'Manager': 0, 'Director': 0, 'Other': 0}

    for r in all_resources:
        site = (r.location or 'Unknown').split(',')[0].strip()
        by_site[site] = by_site.get(site, 0) + 1
        title = (r.title or '').lower()
        if any(x in title for x in ['director', 'vp', 'principal']):
            by_level['Director'] += 1
        elif 'manager' in title:
            by_level['Manager'] += 1
        elif 'lead' in title or 'sr.' in title or 'senior' in title:
            by_level['Senior'] += 1
        elif 'staff' in title:
            by_level['Staff'] += 1
        elif 'ii' in title or '2' in title:
            by_level['Mid'] += 1
        elif 'i' in title or '1' in title:
            by_level['Junior'] += 1
        else:
            by_level['Other'] += 1

    # ── Allocation health ─────────────────────────────────────────────────────
    overloaded, at_risk, available, unassigned = [], [], [], []
    for r in all_resources:
        total, _ = logic.resource_allocation_breakdown(r, today)
        if total > 100:   overloaded.append((r, total))
        elif total >= 80: at_risk.append((r, total))
        elif total == 0:  unassigned.append(r)
        else:             available.append((r, total))

    if len(overloaded) > 0:
        sev = 'Critical' if len(overloaded) > total_hc * 0.2 else 'High'
        findings.append({
            'type': 'overloaded_engineers', 'severity': sev,
            'count': len(overloaded),
            'description': f'{len(overloaded)} of {total_hc} engineers ({round(len(overloaded)/total_hc*100)}%) are over 100% allocation',
            'recommendation': 'Immediate load balancing needed — defer lower-priority program work or hire',
            'engineers': [r.name for r, _ in overloaded[:5]],
        })

    if len(unassigned) > 2:
        findings.append({
            'type': 'unassigned_engineers', 'severity': 'Medium',
            'count': len(unassigned),
            'description': f'{len(unassigned)} engineers have 0% allocation — potential bench or misalignment',
            'recommendation': 'Assign to active programs or pipeline work to improve utilization',
            'engineers': [r.name for r in unassigned[:5]],
        })

    # ── Active program demand vs capacity ─────────────────────────────────────
    total_capacity_fte = sum(r.weekly_capacity_hrs or 40 for r in all_resources) / 40

    active_demand_fte = 0
    for p in active_programs:
        for d in p.demands:
            active_demand_fte += (d.fte or 0)

    utilization_pct = round(active_demand_fte / max(1, total_capacity_fte) * 100)

    if utilization_pct > 95:
        findings.append({
            'type': 'capacity_constrained', 'severity': 'High',
            'description': f'Active programs demand {active_demand_fte:.1f} FTE vs {total_capacity_fte:.1f} FTE capacity ({utilization_pct}% utilized)',
            'recommendation': 'Org is at capacity — pipeline programs will require new hires before kickoff',
        })
    elif utilization_pct < 60:
        findings.append({
            'type': 'underutilized_capacity', 'severity': 'Low',
            'description': f'Only {utilization_pct}% of capacity utilized across active programs',
            'recommendation': 'Consider pulling forward pipeline program work or cross-training opportunities',
        })

    # ── Pipeline program demand signals ───────────────────────────────────────
    pipeline_demand_by_skill = {}
    for p in pipeline_programs:
        for d in p.demands:
            if d.skill_id:
                sk = db.get(models.Skill, d.skill_id)
                if sk:
                    pipeline_demand_by_skill[sk.name] = pipeline_demand_by_skill.get(sk.name, 0) + (d.fte or 0)

    if pipeline_programs:
        total_pipeline_fte = sum(
            d.fte or 0
            for p in pipeline_programs
            for d in p.demands
        )
        findings.append({
            'type': 'pipeline_demand', 'severity': 'Low' if total_pipeline_fte < total_capacity_fte * 0.3 else 'Medium',
            'count': len(pipeline_programs),
            'description': f'{len(pipeline_programs)} pipeline program(s) (Not Started/Inactive) will require ~{total_pipeline_fte:.1f} FTE when activated',
            'recommendation': 'Begin recruiting and skill development planning now to avoid staffing delays at program kickoff',
            'programs': [p.name for p in pipeline_programs[:4]],
        })

        # Skills needed for pipeline but scarce in org
        org_skill_counts = {}
        for r in all_resources:
            for rs in r.skills:
                if rs.skill:
                    org_skill_counts[rs.skill.name] = org_skill_counts.get(rs.skill.name, 0) + 1

        scarce = []
        for skill_name, demand_fte in pipeline_demand_by_skill.items():
            holders = org_skill_counts.get(skill_name, 0)
            if holders < demand_fte * 0.5:  # less than 50% coverage
                scarce.append({'skill': skill_name, 'demand_fte': round(demand_fte, 1), 'holders': holders})

        scarce.sort(key=lambda x: x['demand_fte'], reverse=True)
        if scarce:
            findings.append({
                'type': 'pipeline_skill_gaps', 'severity': 'High',
                'count': len(scarce),
                'description': f'{len(scarce)} skill(s) needed for pipeline programs have insufficient coverage',
                'recommendation': 'Prioritize hiring or training in: ' + ', '.join(s['skill'] for s in scarce[:4]),
                'skills': scarce[:6],
            })

    # ── Single points of failure ──────────────────────────────────────────────
    skill_holder_map = {}
    for r in all_resources:
        for rs in r.skills:
            if rs.skill:
                skill_holder_map.setdefault(rs.skill.name, []).append(r.name)

    sole_experts = [(skill, holders[0]) for skill, holders in skill_holder_map.items() if len(holders) == 1]
    if sole_experts:
        findings.append({
            'type': 'org_single_points_of_failure', 'severity': 'High',
            'count': len(sole_experts),
            'description': f'{len(sole_experts)} skill(s) held by only one engineer org-wide — critical knowledge risk',
            'recommendation': 'Cross-train backup engineers; prioritize succession planning for these roles',
            'skills': [{'skill': s, 'holder': h} for s, h in sole_experts[:6]],
        })

    # ── Site balance ──────────────────────────────────────────────────────────
    if len(by_site) > 1:
        max_site  = max(by_site, key=by_site.get)
        concentration = by_site[max_site] / total_hc
        if concentration > 0.6:
            findings.append({
                'type': 'site_concentration', 'severity': 'Medium',
                'description': f'{round(concentration*100)}% of engineers are at {max_site} — geographic risk',
                'recommendation': 'Consider distributing hiring across sites for resilience and time-zone coverage',
            })

    # ── Composite score ───────────────────────────────────────────────────────
    score = 100.0
    for f in findings:
        score -= {'Critical': 20, 'High': 12, 'Medium': 6, 'Low': 2}.get(f['severity'], 0)
    score = _clamp(score)

    def color(s): return 'green' if s >= 75 else 'yellow' if s >= 50 else 'red'
    findings.sort(key=lambda f: ['Critical','High','Medium','Low'].index(f.get('severity','Low')))

    return {
        'health_score': score,
        'health_color': color(score),
        'headcount': {
            'total':       total_hc,
            'overloaded':  len(overloaded),
            'at_risk':     len(at_risk),
            'available':   len(available),
            'unassigned':  len(unassigned),
            'by_site':     by_site,
            'by_level':    {k: v for k, v in by_level.items() if v > 0},
        },
        'capacity': {
            'total_fte':        round(total_capacity_fte, 1),
            'active_demand_fte': round(active_demand_fte, 1),
            'utilization_pct':  utilization_pct,
        },
        'programs': {
            'active':   len(active_programs),
            'pipeline': len(pipeline_programs),
            'pipeline_names': [p.name for p in pipeline_programs[:4]],
        },
        'pipeline_skills': pipeline_demand_by_skill,
        'sole_experts':    [(s, h) for s, h in sole_experts[:8]],
        'findings': findings,
    }


def get_workforce_summary(db: Session, force: bool = False) -> dict:
    """Build workforce intelligence + LLM staffing strategy recommendation."""
    findings = build_workforce_intelligence(db)
    if not findings:
        return {}

    hc   = findings['headcount']
    cap  = findings['capacity']
    prog = findings['programs']
    top  = findings['findings'][:5]
    issues = '\n'.join(f"- [{f['severity']}] {f['description']}" for f in top)

    prompt = f"""You are a workforce planning advisor for an engineering organization. Write a concise 4-5 sentence staffing strategy recommendation. Focus on the most important workforce action. Be direct and specific. No bullet points.

Organization: {hc['total']} engineers across {len(hc.get('by_site', {}))} site(s)
Allocation: {hc['overloaded']} overloaded, {hc['at_risk']} at risk, {hc['unassigned']} unassigned
Capacity: {cap['total_fte']} FTE capacity, {cap['active_demand_fte']} FTE active demand ({cap['utilization_pct']}% utilized)
Programs: {prog['active']} active, {prog['pipeline']} in pipeline (Not Started/Inactive)
Health score: {findings['health_score']:.0f}/100
Key issues:
{issues if issues else '- No critical issues'}

Staffing Strategy:"""

    try:
        import requests as _req
        resp = _req.post(OLLAMA_URL,
            json={"model": DEFAULT_MODEL, "prompt": prompt, "stream": False,
                  "options": {"temperature": 0.3, "num_predict": 220}},
            timeout=30)
        if resp.status_code == 200:
            summary_text = resp.json().get("response", "").strip()
            llm_model = DEFAULT_MODEL
        else:
            raise Exception("offline")
    except Exception:
        # Deterministic fallback
        parts = [f"The organization has {hc['total']} engineers with {cap['utilization_pct']}% capacity utilization across {prog['active']} active program(s)."]
        if hc['overloaded'] > 0:
            parts.append(f"{hc['overloaded']} engineer(s) are over-allocated and require immediate load balancing.")
        if prog['pipeline'] > 0:
            parts.append(f"{prog['pipeline']} pipeline program(s) will require additional staffing before kickoff.")
        if findings['sole_experts']:
            parts.append(f"{len(findings['sole_experts'])} critical skills are held by a single engineer — cross-training is a priority.")
        parts.append("Install Ollama (ollama.ai) with qwen2.5:3b for AI-powered staffing strategy recommendations.")
        summary_text = " ".join(parts)
        llm_model = "offline"

    findings['summary_text'] = summary_text
    findings['llm_model'] = llm_model
    return findings
