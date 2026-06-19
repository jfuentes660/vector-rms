# ─────────────────────────────────────────────────────────
# Vector RMS — logic.py
# Author: J. Fuentes
# Created: 2026-06-14
# Last updated: 2026-06-19
# v5.1
#
# Core business logic — allocation calculations, dashboard
# aggregations, timeseries, insights. WBS was removed from
# an earlier version; demand now attaches directly to programs.
#
# Milestone categories throughout the app:
#   CAT-1 = Company milestone
#   CAT-2 = Program milestone
#   CAT-3 = Engineering milestone
# ─────────────────────────────────────────────────────────

from datetime import date, timedelta
from sqlalchemy.orm import Session
from . import models

# heads up: this is treated as "today" across the entire app so seeded
# data looks meaningful. change to date.today() before going live.
REFERENCE_DATE = date(2026, 6, 13)

GRANULARITIES = {"week", "month", "year"}


# ── Allocation helpers ────────────────────────────────────────────────────────

def classify_allocation(pct: float) -> str:
    # >100% = red, 85-100% = amber, <85% = green
    if pct > 100: return "red"
    if pct >= 85: return "amber"
    return "green"


# ── Resource allocation breakdown ─────────────────────────────────────────────

def resource_allocation_breakdown(resource: models.Resource, on_date: date = REFERENCE_DATE):
    """Total allocation % + per-program breakdown for a single resource on a given date."""
    breakdown = []
    total = 0.0
    for a in resource.assignments:
        if not (a.start_date <= on_date <= a.end_date):
            continue
        program = a.program
        if program is None:
            continue  # orphaned assignment — skip it
        breakdown.append({
            "assignment_id": a.id,
            "program_id":    program.id,
            "program_code":  program.code,
            "program_name":  program.name,
            "role":           a.role,
            "allocation_pct": a.allocation_pct,
            "start_date":     a.start_date,
            "end_date":       a.end_date,
        })
        total += a.allocation_pct
    breakdown.sort(key=lambda b: b["allocation_pct"], reverse=True)
    return round(total, 1), breakdown


def get_all_resource_loads(db: Session, on_date: date = REFERENCE_DATE):
    """Allocation snapshot for every engineer — used by dashboard and intelligence engine."""
    results = []
    for r in db.query(models.Resource).all():
        total, breakdown = resource_allocation_breakdown(r, on_date)
        results.append({
            "resource_id":         r.id,
            "name":                r.name,
            "title":               r.title,
            "department":          r.department,
            "initials":            r.initials,
            "color":               r.color,
            "weekly_capacity_hrs": r.weekly_capacity_hrs,
            "allocation_pct":      total,
            "status":              classify_allocation(total),
            "breakdown":           breakdown,
            "program_count":       len({b["program_code"] for b in breakdown}),
        })
    results.sort(key=lambda x: x["allocation_pct"], reverse=True)
    return results


# ── Resource summary (list endpoint) ─────────────────────────────────────────

def resource_to_summary(resource: models.Resource, load: dict) -> dict:
    """Flatten a Resource ORM row + its load dict into a JSON-serializable response."""
    return {
        "id":                   resource.id,
        "name":                 resource.name,
        "title":                resource.title,
        "email":                resource.email,
        "department":           resource.department,
        "location":             resource.location,
        "years_experience":     resource.years_experience,
        "weekly_capacity_hrs":  resource.weekly_capacity_hrs,
        "initials":             resource.initials,
        "color":                resource.color,
        "manager_id":           resource.manager_id,
        "manager_name":         resource.manager.name if resource.manager else None,
        "allocation_pct":       load.get("allocation_pct", 0.0),
        "status":               load.get("status", "green"),
        "program_count":        load.get("program_count", 0),
        "skills": [
            {
                "skill_id":    rs.skill_id,
                "name":        rs.skill.name,
                "category":    rs.skill.category,
                "proficiency": rs.proficiency,
            }
            for rs in resource.skills
            if rs.skill is not None
        ],
        "extra_data": resource.extra_data or {},
    }


def allocation_trend(resource_id: int, current_pct: float):
    # placeholder — real trend would compare against last week's snapshot.
    # keeping it here so the frontend doesn't break when it asks for it.
    return {"trend": "stable", "delta": 0.0}


def performance_metrics(resource_id: int, allocation_pct: float):
    # same deal — basic derived metrics until there's a real performance data source
    return {
        "utilization_score": min(100, round(allocation_pct, 1)),
        "engagement_level":  "High" if allocation_pct >= 80 else "Medium" if allocation_pct >= 50 else "Low",
    }


# ── Program team ──────────────────────────────────────────────────────────────

def program_team(program: models.Program, on_date: date = REFERENCE_DATE):
    """Active team members for a program on a given date, aggregated from assignments."""
    team = {}
    for a in program.assignments:
        if a.resource is None:
            continue
        if not (a.start_date <= on_date <= a.end_date):
            continue
        r = a.resource
        entry = team.setdefault(r.id, {
            "resource_id":    r.id,
            "name":           r.name,
            "title":          r.title,
            "initials":       r.initials,
            "color":          r.color,
            "allocation_pct": 0.0,
            "roles":          set(),
        })
        entry["allocation_pct"] += a.allocation_pct
        if a.role:
            entry["roles"].add(a.role)
    out = []
    for v in team.values():
        v["allocation_pct"] = round(v["allocation_pct"], 1)
        v["roles"] = sorted(v["roles"])
        out.append(v)
    out.sort(key=lambda x: x["allocation_pct"], reverse=True)
    return out


def program_to_summary(program: models.Program, db: Session) -> dict:
    """Program card data — % complete is budget-weighted from milestone actuals."""
    team = program_team(program)
    ms = program.milestones
    if ms:
        total_b = sum(m.budget_forecast or 0 for m in ms)
        pct = round(
            sum((m.budget_forecast or 0) * (m.pct_complete_actual or 0) / 100 for m in ms) / total_b * 100
            if total_b else 0.0, 1
        )
    else:
        pct = 0.0
    return {
        "id":           program.id,
        "code":         program.code,
        "keycode":      program.keycode,
        "name":         program.name,
        "description":  program.description,
        "status":       program.status,
        "health":       program.health,
        "start_date":   program.start_date,
        "end_date":     program.end_date,
        "budget":       program.budget,
        "pm_name":      program.pm_name,
        "pe_name":      program.pe_name,
        "pct_complete": pct,
        "team_size":    len(team),
        "extra_data":   program.extra_data or {},
    }


# ── Dashboard ─────────────────────────────────────────────────────────────────

def dashboard_overview(db: Session):
    loads = get_all_resource_loads(db)
    overallocated = [l for l in loads if l["status"] == "red"]
    at_risk       = [l for l in loads if l["status"] == "amber"]
    available     = [l for l in loads if l["status"] == "green"]
    programs = db.query(models.Program).filter(models.Program.status == "Active").count()
    return {
        "total_engineers":    len(loads),
        "overallocated":      len(overallocated),
        "at_risk":            len(at_risk),
        "available":          len(available),
        "active_programs":    programs,
        "avg_allocation_pct": round(
            sum(l["allocation_pct"] for l in loads) / len(loads) if loads else 0, 1
        ),
    }


def demand_gaps(db: Session):
    """Top uncovered skill demand rows by gap hours — used on the Insights page."""
    rows = []
    on_date = REFERENCE_DATE
    for program in db.query(models.Program).all():
        skill_demand = {}
        for d in program.demands:
            if d.skill is None:
                continue
            # only count active demand rows
            if d.start_date is not None and d.end_date is not None:
                if not (d.start_date <= on_date <= d.end_date):
                    continue
            hrs = getattr(d, "hours_per_week", 0) or 0
            if hrs <= 0:
                continue
            skill_demand.setdefault(d.skill_id, {"name": d.skill.name, "hours": 0.0})
            skill_demand[d.skill_id]["hours"] += hrs

        if not skill_demand:
            continue

        for a in program.assignments:
            if a.resource is None or not (a.start_date <= on_date <= a.end_date):
                continue
            for rs in a.resource.skills:
                if rs.skill is None or rs.skill_id not in skill_demand:
                    continue
                skill_demand[rs.skill_id].setdefault("covered", 0.0)
                skill_demand[rs.skill_id]["covered"] += (a.allocation_pct / 100) * (a.resource.weekly_capacity_hrs or 40)

        for sid, s in skill_demand.items():
            demand_hrs  = s["hours"]
            covered_hrs = s.get("covered", 0.0)
            gap_hrs     = max(0, demand_hrs - covered_hrs)
            if gap_hrs < 1.0:
                continue
            coverage_pct = round(covered_hrs / demand_hrs * 100, 1) if demand_hrs else 0
            rows.append({
                "program_id":   program.id,
                "program_code": program.code,
                "program_name": program.name,
                "skill_id":     sid,
                "skill_name":   s["name"],
                "demand_hrs":   round(demand_hrs, 1),
                "covered_hrs":  round(covered_hrs, 1),
                "gap_hours":    round(gap_hrs, 1),
                "coverage_pct": coverage_pct,
            })

    rows.sort(key=lambda r: r["gap_hours"], reverse=True)
    return rows[:20]


# ── Timeseries / demand-capacity ──────────────────────────────────────────────

def _add_months(d: date, months: int) -> date:
    # this is a bit awkward because months have variable lengths
    m = d.month + months
    y = d.year + (m - 1) // 12
    m = (m - 1) % 12 + 1
    return date(y, m, 1)


def _timeline_window(db: Session, granularity: str):
    programs = db.query(models.Program).all()
    if not programs:
        today = REFERENCE_DATE
        return date(today.year, today.month, 1), _add_months(today, 12)
    start = min(p.start_date for p in programs)
    end   = max(p.end_date   for p in programs)
    return date(start.year, start.month, 1), date(end.year, end.month, 1) + timedelta(days=31)


def _date_buckets(start: date, end: date, granularity: str):
    buckets = []
    cur = date(start.year, start.month, 1)
    while cur <= end:
        if granularity == "week":
            nxt = cur + timedelta(weeks=1)
            buckets.append((cur, nxt, cur.strftime("%b %d")))
        elif granularity == "year":
            nxt = date(cur.year + 1, 1, 1)
            buckets.append((cur, nxt, str(cur.year)))
        else:  # month (default)
            nxt = _add_months(cur, 1)
            buckets.append((cur, nxt, cur.strftime("%b %Y")))
        cur = nxt
    return buckets


def demand_capacity_series(db: Session, granularity: str = "month", program: models.Program | None = None):
    """
    Monthly FTE demand vs assigned FTE per time bucket.

    assigned_fte prefers fill_cells (explicit monthly FTE entered by the PM)
    over allocation_pct-based estimates. That way the dashboard and the
    demand table always show the same numbers once fill is entered.
    """
    if granularity not in GRANULARITIES:
        granularity = "month"

    start, end = _timeline_window(db, granularity)
    buckets    = _date_buckets(start, end, granularity)

    demand_query     = db.query(models.ResourceDemand)
    assignment_query = db.query(models.Assignment)
    if program is not None:
        demand_query     = demand_query.filter(models.ResourceDemand.program_id == program.id)
        assignment_query = assignment_query.filter(models.Assignment.program_id == program.id)

    all_demands = demand_query.all()
    # month-keyed rows take priority over phase-based rows for the same rate
    explicit_rate_ids = {d.rate_id for d in all_demands if d.month_key is not None and d.rate_id}
    phase_demands = [
        d for d in all_demands
        if d.start_date is not None and d.end_date is not None and d.month_key is None
        and not (d.rate_id and d.rate_id in explicit_rate_ids)
    ]
    month_demands = [d for d in all_demands if d.month_key is not None]
    assignments   = assignment_query.all()

    series = []
    for b_start, b_end, label in buckets:
        mk = b_start.strftime("%Y-%m")

        demand_fte = sum(
            d.hours_per_week / 40.0 for d in phase_demands
            if d.start_date < b_end and d.end_date >= b_start
        )
        demand_fte += sum(
            d.hours_per_week / 40.0 for d in month_demands
            if d.month_key == mk
        )

        assigned_fte = 0.0
        for a in assignments:
            if a.resource is None or not (a.start_date < b_end and a.end_date >= b_start):
                continue
            fill_cells = (a.extra_data or {}).get("fill_cells", {})
            if fill_cells and mk in fill_cells and float(fill_cells.get(mk) or 0) > 0:
                assigned_fte += float(fill_cells[mk])
            else:
                # fall back to allocation_pct estimate when no fill entered yet
                assigned_fte += (a.allocation_pct / 100.0) * (a.resource.weekly_capacity_hrs / 40.0)

        series.append({
            "label":        label,
            "date":         b_start.isoformat(),
            "demand_fte":   round(demand_fte, 2),
            "assigned_fte": round(assigned_fte, 2),
            "gap_fte":      round(max(0.0, demand_fte - assigned_fte), 2),
        })
    return series


def portfolio_timeseries(db: Session, granularity: str = "month"):
    """Overall + per-program timeseries for the dashboard demand chart."""
    overall = demand_capacity_series(db, granularity)
    programs = db.query(models.Program).all()
    per_program = []
    for p in programs:
        series = demand_capacity_series(db, granularity, program=p)
        if any(s["demand_fte"] > 0 or s["assigned_fte"] > 0 for s in series):
            per_program.append({
                "id":         p.id,
                "code":       p.code,
                "name":       p.name,
                "start_date": str(p.start_date),
                "end_date":   str(p.end_date),
                "series":     series,
            })
    return {"overall": overall, "programs": per_program}


# ── Insights ──────────────────────────────────────────────────────────────────

def build_insights(db: Session) -> dict:
    """Aggregated org-level insights — used by the Intelligence/Insights page."""
    loads = get_all_resource_loads(db)
    overallocated = [l for l in loads if l["status"] == "red"]
    at_risk       = [l for l in loads if l["status"] == "amber"]

    programs = db.query(models.Program).all()
    program_summaries = [program_to_summary(p, db) for p in programs]

    skill_demand:  dict = {}
    skill_covered: dict = {}
    skill_names:   dict = {}

    for d in db.query(models.ResourceDemand).all():
        if d.skill is None or d.start_date is None or d.end_date is None:
            continue
        if not (d.start_date <= REFERENCE_DATE <= d.end_date):
            continue
        sid = d.skill_id
        skill_names[sid] = d.skill.name
        skill_demand[sid] = skill_demand.get(sid, 0) + d.hours_per_week

    for a in db.query(models.Assignment).all():
        if a.resource is None or a.program is None:
            continue
        if not (a.start_date <= REFERENCE_DATE <= a.end_date):
            continue
        for rs in a.resource.skills:
            if rs.skill is None:
                continue
            sid = rs.skill_id
            if sid in skill_demand:
                skill_covered[sid] = skill_covered.get(sid, 0) + (a.allocation_pct / 100) * (a.resource.weekly_capacity_hrs or 40)

    skill_gaps = []
    for sid, demand_hrs in skill_demand.items():
        covered_hrs = skill_covered.get(sid, 0)
        gap = max(0, demand_hrs - covered_hrs)
        skill_gaps.append({
            "skill_id":     sid,
            "skill_name":   skill_names[sid],
            "demand_hrs":   round(demand_hrs, 1),
            "covered_hrs":  round(covered_hrs, 1),
            "gap_fte":      round(gap / 40, 2),
            "coverage_pct": round(covered_hrs / demand_hrs * 100 if demand_hrs else 100, 1),
        })
    skill_gaps.sort(key=lambda x: x["gap_fte"], reverse=True)

    return {
        "overallocated":   overallocated,
        "at_risk":         at_risk,
        "total_engineers": len(loads),
        "programs":        program_summaries,
        "skill_gaps":      skill_gaps[:10],
    }
