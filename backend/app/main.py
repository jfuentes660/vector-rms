# ─────────────────────────────────────────────────────────
# Vector RMS — main.py
# Author: J. Fuentes
# Created: 2026-06-14
# Last updated: 2026-06-19
# v5.1
#
# FastAPI application — all 94 API endpoints live here.
# Routed under /api/* so FastAPI can serve static files
# from frontend/dist at / without conflicts.
# ─────────────────────────────────────────────────────────

"""
For local dev (hot reload, two terminals):
    cd backend && uvicorn app.main:app --reload

For production (serves built frontend + API on one port):
    cd frontend && npm run build
    cd ../backend && uvicorn app.main:app --host 0.0.0.0 --port 8000

First run creates rms.db and seeds it automatically.
Default credentials: admin / admin
"""

import os

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from . import logic, models, schemas, seed_data, intelligence, auth
from .database import Base, SessionLocal, engine, get_db

app = FastAPI(title="Vector Resource Management API", version="0.1.0")

# Allow the Vite dev server (and any client) to call the API during
# prototyping. For a real multi-user deployment, restrict this to the
# known frontend origin(s).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_data.seed_rates(db)   # must run before seed() — rates needed for demand rows
        seed_data.seed_sites(db)
        seed_data.seed(db)
        seed_data.seed_users(db)   # auth users — after seed() so resource links resolve
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Skills
# ---------------------------------------------------------------------------

@app.get("/api/skills", response_model=list[schemas.SkillOut])
def list_skills(db: Session = Depends(get_db)):
    return db.query(models.Skill).order_by(models.Skill.category, models.Skill.name).all()


@app.post("/api/skills", response_model=schemas.SkillOut)
def create_skill(payload: schemas.SkillCreate, db: Session = Depends(get_db)):
    if db.query(models.Skill).filter(models.Skill.name == payload.name).first():
        raise HTTPException(status_code=400, detail="Skill already exists")
    skill = models.Skill(**payload.model_dump())
    db.add(skill); db.commit(); db.refresh(skill)
    return skill


@app.patch("/api/skills/{skill_id}", response_model=schemas.SkillOut)
def update_skill(skill_id: int, payload: schemas.SkillUpdate, db: Session = Depends(get_db)):
    skill = db.get(models.Skill, skill_id)
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found")
    for f, v in payload.model_dump(exclude_unset=True).items():
        setattr(skill, f, v)
    db.commit(); db.refresh(skill)
    return skill


@app.delete("/api/skills/{skill_id}")
def delete_skill(skill_id: int, db: Session = Depends(get_db)):
    skill = db.get(models.Skill, skill_id)
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found")

    # Block deletion if anything still references this skill
    resource_refs = db.query(models.ResourceSkill).filter(
        models.ResourceSkill.skill_id == skill_id
    ).count()
    demand_refs = db.query(models.ResourceDemand).filter(
        models.ResourceDemand.skill_id == skill_id
    ).count()
    if resource_refs > 0 or demand_refs > 0:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Cannot delete '{skill.name}': "
                f"{resource_refs} resource(s) and {demand_refs} demand row(s) still reference it. "
                f"Remove those first."
            )
        )

    db.delete(skill); db.commit()
    return {"ok": True}


# Resource skill CRUD
@app.put("/api/resources/{resource_id}/skills")
def upsert_resource_skill(resource_id: int, payload: schemas.ResourceSkillUpsert, db: Session = Depends(get_db)):
    rs = db.query(models.ResourceSkill).filter(
        models.ResourceSkill.resource_id == resource_id,
        models.ResourceSkill.skill_id == payload.skill_id,
    ).first()
    if rs:
        rs.proficiency = payload.proficiency
    else:
        rs = models.ResourceSkill(resource_id=resource_id, skill_id=payload.skill_id, proficiency=payload.proficiency)
        db.add(rs)
    db.commit()
    return {"ok": True}


@app.delete("/api/resources/{resource_id}/skills/{skill_id}")
def delete_resource_skill(resource_id: int, skill_id: int, db: Session = Depends(get_db)):
    rs = db.query(models.ResourceSkill).filter(
        models.ResourceSkill.resource_id == resource_id,
        models.ResourceSkill.skill_id == skill_id,
    ).first()
    if rs:
        db.delete(rs); db.commit()
    return {"ok": True}


# Resource recognitions
@app.get("/api/resources/{resource_id}/recognitions")
def list_recognitions(resource_id: int, db: Session = Depends(get_db)):
    return [{"id": r.id, "category": r.category, "title": r.title, "detail": r.detail,
             "awarded_by": r.awarded_by, "awarded_date": str(r.awarded_date) if r.awarded_date else None}
            for r in db.query(models.ResourceRecognition).filter(
                models.ResourceRecognition.resource_id == resource_id
            ).order_by(models.ResourceRecognition.awarded_date.desc()).all()]

@app.post("/api/resources/{resource_id}/recognitions")
def create_recognition(resource_id: int, payload: schemas.RecognitionCreate, db: Session = Depends(get_db)):
    r = models.ResourceRecognition(resource_id=resource_id, **payload.model_dump())
    db.add(r); db.commit(); db.refresh(r)
    return {"id": r.id, "category": r.category, "title": r.title, "detail": r.detail,
            "awarded_by": r.awarded_by, "awarded_date": str(r.awarded_date) if r.awarded_date else None}

@app.patch("/api/recognitions/{rec_id}")
def update_recognition(rec_id: int, payload: schemas.RecognitionUpdate, db: Session = Depends(get_db)):
    r = db.get(models.ResourceRecognition, rec_id)
    if not r: raise HTTPException(status_code=404, detail="Not found")
    for f, v in payload.model_dump(exclude_unset=True).items(): setattr(r, f, v)
    db.commit(); db.refresh(r)
    return {"id": r.id, "category": r.category, "title": r.title, "detail": r.detail,
            "awarded_by": r.awarded_by, "awarded_date": str(r.awarded_date) if r.awarded_date else None}

@app.delete("/api/recognitions/{rec_id}")
def delete_recognition(rec_id: int, db: Session = Depends(get_db)):
    r = db.get(models.ResourceRecognition, rec_id)
    if r: db.delete(r); db.commit()
    return {"ok": True}


# Resource goals
@app.get("/api/resources/{resource_id}/goals")
def list_goals(resource_id: int, db: Session = Depends(get_db)):
    goals = db.query(models.ResourceGoal).filter(models.ResourceGoal.resource_id == resource_id).all()
    return [{"id": g.id, "title": g.title, "description": g.description,
             "target_date": str(g.target_date) if g.target_date else None,
             "status": g.status, "pct_complete": g.pct_complete, "weight": g.weight, "score": g.score}
            for g in goals]

@app.post("/api/resources/{resource_id}/goals")
def create_goal(resource_id: int, payload: schemas.GoalCreate, db: Session = Depends(get_db)):
    g = models.ResourceGoal(resource_id=resource_id, **payload.model_dump())
    db.add(g); db.commit(); db.refresh(g)
    return {"id": g.id, "title": g.title, "description": g.description,
            "target_date": str(g.target_date) if g.target_date else None,
            "status": g.status, "pct_complete": g.pct_complete, "weight": g.weight, "score": g.score}

@app.patch("/api/goals/{goal_id}")
def update_goal(goal_id: int, payload: schemas.GoalUpdate, db: Session = Depends(get_db)):
    g = db.get(models.ResourceGoal, goal_id)
    if not g: raise HTTPException(status_code=404, detail="Not found")
    for f, v in payload.model_dump(exclude_unset=True).items(): setattr(g, f, v)
    db.commit(); db.refresh(g)
    return {"id": g.id, "title": g.title, "description": g.description,
            "target_date": str(g.target_date) if g.target_date else None,
            "status": g.status, "pct_complete": g.pct_complete, "weight": g.weight, "score": g.score}

@app.delete("/api/goals/{goal_id}")
def delete_goal(goal_id: int, db: Session = Depends(get_db)):
    g = db.get(models.ResourceGoal, goal_id)
    if g: db.delete(g); db.commit()
    return {"ok": True}


# Resource ratings
@app.get("/api/resources/{resource_id}/ratings")
def list_ratings(resource_id: int, db: Session = Depends(get_db)):
    return [{"id": r.id, "rater_name": r.rater_name, "rating_type": r.rating_type, "period": r.period,
             "technical_score": r.technical_score, "delivery_score": r.delivery_score,
             "collaboration_score": r.collaboration_score, "leadership_score": r.leadership_score,
             "innovation_score": r.innovation_score, "composite_score": r.composite_score, "notes": r.notes}
            for r in db.query(models.ResourceRating).filter(models.ResourceRating.resource_id == resource_id).all()]

@app.post("/api/resources/{resource_id}/ratings")
def create_rating(resource_id: int, payload: schemas.RatingCreate, db: Session = Depends(get_db)):
    # Auto-compute composite if individual scores provided
    data = payload.model_dump()
    scores = [data[k] for k in ["technical_score","delivery_score","collaboration_score","leadership_score","innovation_score"] if data.get(k) is not None]
    if scores and not data.get("composite_score"):
        data["composite_score"] = round(sum(scores)/len(scores), 2)
    r = models.ResourceRating(resource_id=resource_id, **data)
    db.add(r); db.commit(); db.refresh(r)
    return {"id": r.id, "rater_name": r.rater_name, "rating_type": r.rating_type, "period": r.period,
            "technical_score": r.technical_score, "delivery_score": r.delivery_score,
            "collaboration_score": r.collaboration_score, "leadership_score": r.leadership_score,
            "innovation_score": r.innovation_score, "composite_score": r.composite_score, "notes": r.notes}

@app.patch("/api/ratings/{rating_id}")
def update_rating(rating_id: int, payload: schemas.RatingUpdate, db: Session = Depends(get_db)):
    r = db.get(models.ResourceRating, rating_id)
    if not r: raise HTTPException(status_code=404, detail="Not found")
    for f, v in payload.model_dump(exclude_unset=True).items(): setattr(r, f, v)
    db.commit()
    return {"ok": True}

@app.delete("/api/ratings/{rating_id}")
def delete_rating(rating_id: int, db: Session = Depends(get_db)):
    r = db.get(models.ResourceRating, rating_id)
    if r: db.delete(r); db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Resources
# ---------------------------------------------------------------------------

@app.get("/api/resources")
def list_resources(db: Session = Depends(get_db)):
    loads = {l["resource_id"]: l for l in logic.get_all_resource_loads(db)}
    resources = db.query(models.Resource).order_by(models.Resource.name).all()
    return [logic.resource_to_summary(r, loads[r.id]) for r in resources]


@app.get("/api/resources/{resource_id}")
def get_resource(resource_id: int, db: Session = Depends(get_db)):
    resource = db.get(models.Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")

    total, breakdown = logic.resource_allocation_breakdown(resource)
    status = logic.classify_allocation(total)
    load = {
        "allocation_pct": total,
        "status": status,
        "program_count": len({b["program_code"] for b in breakdown}),
    }
    summary = logic.resource_to_summary(resource, load)
    summary["assignments"] = breakdown
    summary["allocation_trend"] = logic.allocation_trend(resource.id, total)
    summary["metrics"] = logic.performance_metrics(resource.id, total)
    return summary


# ---------------------------------------------------------------------------
# Resource CRUD
# ---------------------------------------------------------------------------

@app.post("/api/resources")
def create_resource(payload: schemas.ResourceCreate, db: Session = Depends(get_db)):
    # Auto-derive initials if not provided
    initials = payload.initials or "".join(p[0].upper() for p in payload.name.split()[:2])
    import random
    colors = ["#3FA0D6","#27C28A","#E0A23E","#E2584A","#9D7BD8","#5FCBC3","#6B9BD2","#E8A838"]
    color = payload.color if payload.color != "#6B7686" else random.choice(colors)
    resource = models.Resource(
        name=payload.name, title=payload.title, email=payload.email,
        department=payload.department, location=payload.location,
        years_experience=payload.years_experience, manager_id=payload.manager_id,
        weekly_capacity_hrs=payload.weekly_capacity_hrs,
        initials=initials, color=color,
    )
    db.add(resource)
    db.commit()
    db.refresh(resource)
    load = {"allocation_pct": 0.0, "status": "green", "program_count": 0}
    return logic.resource_to_summary(resource, load)


@app.patch("/api/resources/{resource_id}")
def update_resource(resource_id: int, payload: schemas.ResourceUpdate, db: Session = Depends(get_db)):
    resource = db.get(models.Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(resource, field, value)
    db.commit()
    db.refresh(resource)
    total, breakdown = logic.resource_allocation_breakdown(resource)
    load = {"allocation_pct": total, "status": logic.classify_allocation(total), "program_count": len({b["program_code"] for b in breakdown})}
    return logic.resource_to_summary(resource, load)


@app.delete("/api/resources/{resource_id}")
def delete_resource(resource_id: int, db: Session = Depends(get_db)):
    resource = db.get(models.Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    db.delete(resource)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Programs
# ---------------------------------------------------------------------------

@app.get("/api/programs")
def list_programs(db: Session = Depends(get_db)):
    programs = db.query(models.Program).order_by(models.Program.code).all()
    return [logic.program_to_summary(p, db) for p in programs]


@app.get("/api/programs/{program_id}")
def get_program(program_id: int, db: Session = Depends(get_db)):
    program = db.get(models.Program, program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    summary = logic.program_to_summary(program, db)
    summary["team"] = logic.program_team(program)
    return summary


@app.post("/api/programs", response_model=schemas.ProgramSummary)
def create_program(payload: schemas.ProgramCreate, db: Session = Depends(get_db)):
    if db.query(models.Program).filter(models.Program.code == payload.code).first():
        raise HTTPException(status_code=400, detail="A program with this code already exists")

    program = models.Program(**payload.model_dump())
    db.add(program)
    db.commit()
    db.refresh(program)
    return logic.program_to_summary(program, db)


@app.patch("/api/programs/{program_id}", response_model=schemas.ProgramSummary)
def update_program(program_id: int, payload: schemas.ProgramUpdate, db: Session = Depends(get_db)):
    program = db.get(models.Program, program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    data = payload.model_dump(exclude_unset=True)
    new_code = data.get("code")
    if new_code and new_code != program.code:
        if db.query(models.Program).filter(models.Program.code == new_code).first():
            raise HTTPException(status_code=400, detail="A program with this code already exists")

    for field, value in data.items():
        setattr(program, field, value)

    db.commit()
    db.refresh(program)
    return logic.program_to_summary(program, db)


@app.delete("/api/programs/{program_id}")
def delete_program(program_id: int, db: Session = Depends(get_db)):
    program = db.get(models.Program, program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    db.delete(program)
    db.commit()
    return {"ok": True}



# ---------------------------------------------------------------------------
# Assignments
# ---------------------------------------------------------------------------

def _assignment_to_out(assignment: models.Assignment) -> dict:
    resource = assignment.resource
    if resource is None:
        return {
            "id": assignment.id, "resource_id": assignment.resource_id,
            "resource_name": "(deleted)", "initials": "?", "color": "#6B6B74",
            "program_id": None, "program_code": None, "program_name": None,
            "skill_id": getattr(assignment, "skill_id", None),
            "role": assignment.role, "allocation_pct": assignment.allocation_pct,
            "start_date": assignment.start_date, "end_date": assignment.end_date,
            "resulting_allocation_pct": 0.0, "overallocated": False,
            "extra_data": {},
        }
    resulting_total, _ = logic.resource_allocation_breakdown(resource)
    program = assignment.program
    return {
        "id":            assignment.id,
        "resource_id":   resource.id,
        "resource_name": resource.name,
        "initials":      resource.initials or "?",
        "color":         resource.color or "#6B6B74",
        "program_id":    program.id   if program else None,
        "program_code":  program.code if program else None,
        "program_name":  program.name if program else None,
        "skill_id":      assignment.skill_id,
        "role":          assignment.role,
        "allocation_pct": assignment.allocation_pct,
        "start_date":    assignment.start_date,
        "end_date":      assignment.end_date,
        "resulting_allocation_pct": resulting_total,
        "overallocated": resulting_total > 100,
        "extra_data":    assignment.extra_data or {},
    }

@app.get("/api/assignments", response_model=list[schemas.AssignmentOut])
def list_assignments(db: Session = Depends(get_db)):
    assignments = db.query(models.Assignment).all()
    return [_assignment_to_out(a) for a in assignments]


@app.post("/api/assignments", response_model=schemas.AssignmentOut)
def create_assignment(payload: schemas.AssignmentCreate, db: Session = Depends(get_db)):
    resource = db.get(models.Resource, payload.resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    if payload.allocation_pct <= 0:
        raise HTTPException(status_code=400, detail="allocation_pct must be greater than 0")
    if payload.program_id is None:
        raise HTTPException(status_code=400, detail="program_id is required")

    assignment = models.Assignment(
        resource_id=payload.resource_id,
        program_id=payload.program_id,
        skill_id=payload.skill_id,
        allocation_pct=payload.allocation_pct,
        role=payload.role,
        start_date=payload.start_date,
        end_date=payload.end_date,
    )
    db.add(assignment)
    db.commit()
    db.refresh(assignment)
    return _assignment_to_out(assignment)


@app.patch("/api/assignments/{assignment_id}", response_model=schemas.AssignmentOut)
def update_assignment(assignment_id: int, payload: schemas.AssignmentUpdate, db: Session = Depends(get_db)):
    assignment = db.get(models.Assignment, assignment_id)
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(assignment, field, value)

    db.commit()
    db.refresh(assignment)
    return _assignment_to_out(assignment)


@app.delete("/api/assignments/{assignment_id}")
def delete_assignment(assignment_id: int, db: Session = Depends(get_db)):
    assignment = db.get(models.Assignment, assignment_id)
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    db.delete(assignment)
    db.commit()
    return {"ok": True}



# ---------------------------------------------------------------------------
# Teams — manager-based reporting structure
# ---------------------------------------------------------------------------

@app.get("/api/teams")
def list_teams(db: Session = Depends(get_db)):
    """Return one team per manager/director who has direct reports.
    Each team includes aggregated metrics across all members."""
    from datetime import date as _date
    today = logic.REFERENCE_DATE

    # Get all loads once
    all_loads = {l["resource_id"]: l for l in logic.get_all_resource_loads(db, today)}

    # Find everyone who has at least one direct report
    managers = db.query(models.Resource).filter(
        models.Resource.id.in_(
            db.query(models.Resource.manager_id)
            .filter(models.Resource.manager_id.isnot(None))
            .distinct()
        )
    ).all()

    teams = []
    for mgr in sorted(managers, key=lambda m: m.name):
        members = [r for r in db.query(models.Resource).filter(
            models.Resource.manager_id == mgr.id
        ).all()]
        if not members:
            continue

        member_loads = [all_loads.get(m.id, {"allocation_pct": 0, "breakdown": []}) for m in members]

        # Aggregate metrics
        total_capacity_hrs = sum(m.weekly_capacity_hrs or 40 for m in members)
        alloc_pcts = [l["allocation_pct"] for l in member_loads]
        over_allocated = [m for m, l in zip(members, member_loads) if l["allocation_pct"] > 100]
        at_risk       = [m for m, l in zip(members, member_loads) if 85 <= l["allocation_pct"] <= 100]
        available     = [m for m, l in zip(members, member_loads) if l["allocation_pct"] < 85]

        avg_alloc = round(sum(alloc_pcts) / len(alloc_pcts), 1) if alloc_pcts else 0.0
        total_alloc = round(sum(alloc_pcts), 1)

        # Skill coverage across team
        skill_ids_in_team = {}
        for m in members:
            for rs in m.skills:
                if rs.skill is None: continue
                if rs.skill_id not in skill_ids_in_team:
                    skill_ids_in_team[rs.skill_id] = {"name": rs.skill.name, "category": rs.skill.category, "count": 0, "avg_proficiency": 0.0, "proficiencies": []}
                skill_ids_in_team[rs.skill_id]["count"] += 1
                skill_ids_in_team[rs.skill_id]["proficiencies"].append(rs.proficiency)
        skill_coverage = []
        for sid, s in sorted(skill_ids_in_team.items(), key=lambda x: -x[1]["count"]):
            profs = s["proficiencies"]
            skill_coverage.append({
                "skill_id": sid, "name": s["name"], "category": s["category"],
                "headcount": s["count"],
                "avg_proficiency": round(sum(profs) / len(profs), 1) if profs else 0.0,
                "max_proficiency": max(profs) if profs else 0,
            })

        # Program distribution
        program_allocs = {}
        for l in member_loads:
            for b in l.get("breakdown", []):
                code = b.get("program_code") or "Unassigned"
                program_allocs[code] = program_allocs.get(code, 0) + b.get("allocation_pct", 0)

        # Site distribution
        site_dist = {}
        for m in members:
            loc = (m.location or "Unknown").split(",")[0].strip()
            site_dist[loc] = site_dist.get(loc, 0) + 1

        # Member detail
        member_details = []
        for m, load in zip(members, member_loads):
            member_details.append({
                "resource_id": m.id, "name": m.name, "title": m.title,
                "initials": m.initials, "color": m.color, "location": m.location,
                "years_experience": m.years_experience,
                "allocation_pct": load["allocation_pct"],
                "status": logic.classify_allocation(load["allocation_pct"]),
                "program_count": len({b["program_code"] for b in load["breakdown"] if b["program_code"]}),
                "skill_count": len(m.skills),
            })

        teams.append({
            "manager_id": mgr.id,
            "manager_name": mgr.name,
            "manager_title": mgr.title,
            "manager_initials": mgr.initials,
            "manager_color": mgr.color,
            "headcount": len(members),
            "avg_allocation_pct": avg_alloc,
            "total_allocation_pct": total_alloc,
            "total_capacity_hrs": total_capacity_hrs,
            "over_allocated_count": len(over_allocated),
            "at_risk_count": len(at_risk),
            "available_count": len(available),
            "skill_coverage": skill_coverage[:10],  # top 10
            "program_distribution": [{"code": k, "total_pct": round(v, 1)} for k, v in sorted(program_allocs.items(), key=lambda x: -x[1])[:6]],
            "site_distribution": [{"site": k, "count": v} for k, v in sorted(site_dist.items(), key=lambda x: -x[1])],
            "members": member_details,
        })

    return teams

# ---------------------------------------------------------------------------
# Dashboard
# ---------------------------------------------------------------------------

@app.get("/api/dashboard/overview")
def dashboard_overview(db: Session = Depends(get_db)):
    base = logic.dashboard_overview(db)
    programs = db.query(models.Program).all()
    total_budget = sum(p.budget or 0 for p in programs)
    uncovered = logic.demand_gaps(db)
    return {
        **base,
        "total_resources":      base["total_engineers"],
        "total_programs":       len(programs),
        "active_programs":      base["active_programs"],
        "over_allocated_count": base["overallocated"],
        "at_risk_count":        base["at_risk"],
        "available_count":      base["available"],
        "avg_allocation_pct":   base["avg_allocation_pct"],
        "total_budget":         total_budget,
        "reference_date":       str(logic.REFERENCE_DATE),
        "uncovered_demands":    uncovered,
        "uncovered_demand_count": len(uncovered),
    }


@app.get("/api/dashboard/team-load")
def dashboard_team_load(db: Session = Depends(get_db)):
    return logic.get_all_resource_loads(db)


@app.get("/api/dashboard/timeseries")
def dashboard_timeseries(granularity: str = "month", db: Session = Depends(get_db)):
    if granularity not in logic.GRANULARITIES:
        raise HTTPException(status_code=400, detail=f"granularity must be one of {logic.GRANULARITIES}")
    return logic.portfolio_timeseries(db, granularity)




# ---------------------------------------------------------------------------
# Engineering Rates
# ---------------------------------------------------------------------------

@app.get("/api/engineering-rates", response_model=list[schemas.EngineeringRateOut])
def list_rates(db: Session = Depends(get_db)):
    return db.query(models.EngineeringRate).order_by(models.EngineeringRate.name).all()


@app.post("/api/engineering-rates", response_model=schemas.EngineeringRateOut)
def create_rate(payload: schemas.EngineeringRateCreate, db: Session = Depends(get_db)):
    if db.query(models.EngineeringRate).filter(models.EngineeringRate.name == payload.name).first():
        raise HTTPException(status_code=400, detail="A rate with this name already exists")
    rate = models.EngineeringRate(**payload.model_dump())
    db.add(rate)
    db.commit()
    db.refresh(rate)
    return rate


@app.patch("/api/engineering-rates/{rate_id}", response_model=schemas.EngineeringRateOut)
def update_rate(rate_id: int, payload: schemas.EngineeringRateUpdate, db: Session = Depends(get_db)):
    rate = db.get(models.EngineeringRate, rate_id)
    if not rate:
        raise HTTPException(status_code=404, detail="Rate not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(rate, field, value)
    db.commit()
    db.refresh(rate)
    return rate


@app.delete("/api/engineering-rates/{rate_id}")
def delete_rate(rate_id: int, db: Session = Depends(get_db)):
    rate = db.get(models.EngineeringRate, rate_id)
    if not rate:
        raise HTTPException(status_code=404, detail="Rate not found")
    # Block if any resource uses this engineering type as their title
    resource_refs = db.query(models.Resource).filter(
        models.Resource.title == rate.name
    ).count()
    demand_refs = db.query(models.ResourceDemand).filter(
        models.ResourceDemand.rate_id == rate_id
    ).count()
    if resource_refs > 0 or demand_refs > 0:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Cannot delete '{rate.name}': "
                f"{resource_refs} resource(s) use this type as their title and "
                f"{demand_refs} demand row(s) reference this rate. "
                f"Update those first."
            )
        )
    db.delete(rate)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Demand Profile (monthly FTE grid per program)
# ---------------------------------------------------------------------------

import calendar as _calendar

@app.get("/api/programs/{program_id}/demand-profile")
def get_demand_profile(program_id: int, db: Session = Depends(get_db)):
    """Return demand for a program as { skill_id: { month_key: {fte, rate_id} } }.

    Data sources (merged in priority order):
    1. Month-keyed rows (month_key IS NOT NULL) — entered via the Demand Profile grid.
       These take priority and are what the user saves explicitly.
       legacy imports. Converted to per-month FTE and used as the baseline wherever
       no month-keyed override exists for that skill+month.

    This ensures the dashboard and Demand Profile tab always show the same underlying
    """
    from datetime import date as _date
    program = db.get(models.Program, program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    all_demands = db.query(models.ResourceDemand).filter(
        models.ResourceDemand.program_id == program_id
    ).all()

    # Separate into month-keyed (explicit) and phase-based (implicit)
    explicit = [d for d in all_demands if d.month_key is not None]
    phase_based = [d for d in all_demands if d.month_key is None and d.start_date and d.end_date]

    # Build result starting from phase-based rows converted to monthly FTE
    # We iterate every month in the program span and check overlap.
    result: dict = {}

    # Helper: generate all YYYY-MM keys between two dates (inclusive)
    def months_in_range(start: _date, end: _date):
        keys = []
        y, m = start.year, start.month
        while (y, m) <= (end.year, end.month):
            keys.append(f"{y}-{m:02d}")
            m += 1
            if m > 12:
                m = 1; y += 1
        return keys

    # Phase-based → populate baseline (lower priority)
    for d in phase_based:
        sk = str(d.skill_id)
        fte_per_month = round(d.hours_per_week / 40.0, 4)
        for mk in months_in_range(d.start_date, d.end_date):
            if sk not in result:
                result[sk] = {}
            if mk not in result[sk]:
                result[sk][mk] = {"fte": 0.0, "rate_id": d.rate_id}
            result[sk][mk]["fte"] = round(result[sk][mk]["fte"] + fte_per_month, 4)
            if d.rate_id:
                result[sk][mk]["rate_id"] = d.rate_id

    # Explicit month-keyed rows OVERRIDE phase-based for that skill+month
    # First, clear any phase-based entries for skills that have explicit data
    explicit_skills = {str(d.skill_id) for d in explicit}
    for sk in explicit_skills:
        if sk in result:
            # Clear phase-based baseline for this skill — explicit entries take over
            result[sk] = {}

    for d in explicit:
        sk = str(d.skill_id)
        mk = d.month_key
        fte = round(d.hours_per_week / 40.0, 4)
        if sk not in result:
            result[sk] = {}
        if mk not in result[sk]:
            result[sk][mk] = {"fte": 0.0, "rate_id": d.rate_id}
        result[sk][mk]["fte"] = round(result[sk][mk]["fte"] + fte, 4)
        if d.rate_id:
            result[sk][mk]["rate_id"] = d.rate_id

    return result


@app.put("/api/programs/{program_id}/demand-profile")
def upsert_demand_profile(
    program_id: int, payload: schemas.DemandProfileUpsert, db: Session = Depends(get_db)
):
    """Replace all month-keyed demand entries for the given program."""
    program = db.get(models.Program, program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    # Delete all existing month-keyed demand rows for this program
    db.query(models.ResourceDemand).filter(
        models.ResourceDemand.program_id == program_id,
        models.ResourceDemand.month_key.isnot(None),
    ).delete()

    # Insert new rows (skip zero-FTE cells)
    for cell in payload.cells:
        if cell.fte <= 0:
            continue
        year, month = int(cell.month_key[:4]), int(cell.month_key[5:7])
        last_day = _calendar.monthrange(year, month)[1]
        from datetime import date as _date
        row = models.ResourceDemand(
            program_id=program_id,
            skill_id=cell.skill_id,
            rate_id=cell.rate_id,
            hours_per_week=round(cell.fte * 40.0, 4),
            month_key=cell.month_key,
            start_date=_date(year, month, 1),
            end_date=_date(year, month, last_day),
        )
        db.add(row)

    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Insights
# ---------------------------------------------------------------------------

@app.get("/api/insights")
def get_insights(db: Session = Depends(get_db)):
    return logic.build_insights(db)


# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------

from fastapi.security import OAuth2PasswordRequestForm

@app.post("/api/auth/login")
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """Authenticate and return a JWT access token."""
    user = db.query(models.User).filter(
        models.User.username == form.username.lower().strip()
    ).first()
    if not user or not auth.verify_password(form.password, user.hashed_password):
        raise HTTPException(
            status_code=401,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account disabled")
    token = auth.create_access_token(user.id, user.username, user.role)
    resource = user.resource
    return {
        "access_token": token,
        "token_type":   "bearer",
        "user": {
            "id":           user.id,
            "username":     user.username,
            "role":         user.role,
            "resource_id":  user.resource_id,
            "name":         resource.name     if resource else user.username,
            "initials":     resource.initials if resource else user.username[:2].upper(),
            "color":        resource.color    if resource else "#3FA0D6",
            "title":        resource.title    if resource else None,
        },
    }


@app.get("/api/auth/me")
def get_me(current_user: models.User = Depends(auth.get_current_user)):
    """Return the currently authenticated user's profile."""
    resource = current_user.resource
    return {
        "id":          current_user.id,
        "username":    current_user.username,
        "role":        current_user.role,
        "resource_id": current_user.resource_id,
        "name":         resource.name     if resource else current_user.username,
        "initials":     resource.initials if resource else current_user.username[:2].upper(),
        "color":        resource.color    if resource else "#3FA0D6",
        "title":        resource.title    if resource else None,
    }


# ---------------------------------------------------------------------------
# Team Intelligence
# ---------------------------------------------------------------------------

def _team_summary_to_out(row: models.TeamSummary) -> dict:
    return {
        "id":                row.id,
        "manager_id":        row.manager_id,
        "generated_at":      row.generated_at.isoformat() if row.generated_at else None,
        "iso_week":          row.iso_week,
        "iso_year":          row.iso_year,
        "week_label":        f"Week {row.iso_week}, {row.iso_year}",
        "health_score":      row.health_score,
        "utilization_score": row.utilization_score,
        "coverage_score":    row.coverage_score,
        "execution_score":   row.execution_score,
        "findings_json":     row.findings_json,
        "summary_text":      row.summary_text,
        "llm_model":         row.llm_model,
    }


@app.get("/api/teams/{manager_id}/intelligence")
def get_team_intelligence(manager_id: int, db: Session = Depends(get_db)):
    """Live deterministic team intelligence findings."""
    findings = intelligence.build_team_intelligence(manager_id, db)
    if not findings:
        raise HTTPException(status_code=404, detail="Manager or team not found")
    return findings


@app.get("/api/teams/{manager_id}/intelligence/summary")
def get_team_summary(manager_id: int, db: Session = Depends(get_db)):
    """Current week cached team summary."""
    row = intelligence.get_or_create_team_summary(manager_id, db, force=False)
    if not row:
        raise HTTPException(status_code=404, detail="Team not found")
    return _team_summary_to_out(row)


@app.post("/api/teams/{manager_id}/intelligence/generate")
def generate_team_summary(manager_id: int, db: Session = Depends(get_db)):
    """Force regenerate team summary."""
    row = intelligence.get_or_create_team_summary(manager_id, db, force=True)
    if not row:
        raise HTTPException(status_code=404, detail="Team not found")
    return _team_summary_to_out(row)


@app.get("/api/teams/{manager_id}/intelligence/archive")
def get_team_summary_archive(manager_id: int, db: Session = Depends(get_db)):
    """12-week team summary archive."""
    rows = (
        db.query(models.TeamSummary)
        .filter(models.TeamSummary.manager_id == manager_id)
        .order_by(models.TeamSummary.generated_at.desc())
        .limit(12)
        .all()
    )
    return [_team_summary_to_out(r) for r in rows]


# ---------------------------------------------------------------------------
# Vector Intelligence
# ---------------------------------------------------------------------------

def _summary_to_out(row: models.ProgramSummary) -> dict:
    return {
        "id":              row.id,
        "program_id":      row.program_id,
        "generated_at":    row.generated_at.isoformat() if row.generated_at else None,
        "iso_week":        row.iso_week,
        "iso_year":        row.iso_year,
        "week_label":      f"Week {row.iso_week}, {row.iso_year}",
        "health_score":    row.health_score,
        "schedule_score":  row.schedule_score,
        "budget_score":    row.budget_score,
        "resource_score":  row.resource_score,
        "execution_score": row.execution_score,
        "findings_json":   row.findings_json,
        "summary_text":    row.summary_text,
        "llm_model":       row.llm_model,
    }


@app.get("/api/programs/{program_id}/intelligence")
def get_intelligence(program_id: int, db: Session = Depends(get_db)):
    findings = intelligence.build_program_intelligence(program_id, db)
    if not findings:
        raise HTTPException(status_code=404, detail="Program not found")
    return findings


@app.get("/api/programs/{program_id}/intelligence/summary")
def get_summary(program_id: int, db: Session = Depends(get_db)):
    row = intelligence.get_or_create_weekly_summary(program_id, db, force=False)
    if not row:
        raise HTTPException(status_code=404, detail="Program not found")
    return _summary_to_out(row)


@app.post("/api/programs/{program_id}/intelligence/generate")
def generate_summary(program_id: int, db: Session = Depends(get_db)):
    row = intelligence.get_or_create_weekly_summary(program_id, db, force=True)
    if not row:
        raise HTTPException(status_code=404, detail="Program not found")
    return _summary_to_out(row)


@app.get("/api/programs/{program_id}/intelligence/archive")
def get_summary_archive(program_id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(models.ProgramSummary)
        .filter(models.ProgramSummary.program_id == program_id)
        .order_by(models.ProgramSummary.generated_at.desc())
        .limit(12)
        .all()
    )
    return [_summary_to_out(r) for r in rows]


# ---------------------------------------------------------------------------
# Resource Intelligence
# ---------------------------------------------------------------------------

@app.get("/api/resources/{resource_id}/intelligence")
def get_resource_intelligence(resource_id: int, db: Session = Depends(get_db)):
    """Live deterministic intelligence findings for a resource."""
    findings = intelligence.build_resource_intelligence(resource_id, db)
    if not findings:
        raise HTTPException(status_code=404, detail="Resource not found")
    return findings


@app.post("/api/resources/{resource_id}/intelligence/generate")
def generate_resource_summary(resource_id: int, db: Session = Depends(get_db)):
    """Generate resource intelligence with LLM staffing recommendation."""
    result = intelligence.get_or_create_resource_summary(resource_id, db, force=True)
    if not result:
        raise HTTPException(status_code=404, detail="Resource not found")
    return result


# ---------------------------------------------------------------------------
# Workforce Intelligence  (org-level — Resources page)
# ---------------------------------------------------------------------------

@app.get("/api/workforce/intelligence")
def get_workforce_intelligence(db: Session = Depends(get_db)):
    """Live deterministic workforce analysis across all engineers and programs."""
    data = intelligence.build_workforce_intelligence(db)
    if not data:
        raise HTTPException(status_code=500, detail="No resource data found")
    return data


@app.post("/api/workforce/intelligence/generate")
def generate_workforce_summary(db: Session = Depends(get_db)):
    """Workforce intelligence with LLM staffing recommendation."""
    data = intelligence.get_workforce_summary(db)
    if not data:
        raise HTTPException(status_code=500, detail="No resource data found")
    return data


# ---------------------------------------------------------------------------
# Access Control — User Management (Admin only)
# ---------------------------------------------------------------------------

def _user_to_out(u: models.User, db) -> dict:
    resource = db.get(models.Resource, u.resource_id) if u.resource_id else None
    return {
        "id":          u.id,
        "username":    u.username,
        "role":        u.role,
        "is_active":   u.is_active,
        "resource_id": u.resource_id,
        "resource_name": resource.name if resource else None,
        "resource_title": resource.title if resource else None,
        "created_at":  u.created_at.isoformat() if u.created_at else None,
    }


@app.get("/api/users")
def list_users(
    db: Session = Depends(get_db),
    _: models.User = Depends(auth.require_admin),
):
    """List all users. Admin only."""
    users = db.query(models.User).order_by(models.User.username).all()
    return [_user_to_out(u, db) for u in users]


@app.post("/api/users")
def create_user(
    payload: dict,
    db: Session = Depends(get_db),
    _: models.User = Depends(auth.require_admin),
):
    """Create a new user. Admin only."""
    username = (payload.get("username") or "").strip().lower()
    password = payload.get("password") or ""
    role     = payload.get("role") or "engineer"
    resource_id = payload.get("resource_id") or None

    if not username:
        raise HTTPException(status_code=400, detail="Username is required")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    if role not in auth.VALID_ROLES:
        raise HTTPException(status_code=400, detail=f"Invalid role. Must be one of: {auth.VALID_ROLES}")
    if db.query(models.User).filter(models.User.username == username).first():
        raise HTTPException(status_code=409, detail=f"Username '{username}' already exists")

    user = models.User(
        username=username,
        hashed_password=auth.hash_password(password),
        role=role,
        resource_id=int(resource_id) if resource_id else None,
        is_active=True,
    )
    db.add(user); db.commit(); db.refresh(user)
    return _user_to_out(user, db)


@app.patch("/api/users/{user_id}")
def update_user(
    user_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(auth.require_admin),
):
    """Update user role, active status, or resource link. Admin only."""
    user = db.get(models.User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Cannot demote yourself
    if user.id == current_admin.id and payload.get("role") and payload["role"] != "admin":
        raise HTTPException(status_code=400, detail="Cannot change your own role")

    if "role" in payload:
        if payload["role"] not in auth.VALID_ROLES:
            raise HTTPException(status_code=400, detail=f"Invalid role")
        user.role = payload["role"]

    if "is_active" in payload:
        # Cannot deactivate yourself
        if user.id == current_admin.id and not payload["is_active"]:
            raise HTTPException(status_code=400, detail="Cannot deactivate your own account")
        user.is_active = bool(payload["is_active"])

    if "resource_id" in payload:
        user.resource_id = int(payload["resource_id"]) if payload["resource_id"] else None

    if "password" in payload and payload["password"]:
        if len(payload["password"]) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
        user.hashed_password = auth.hash_password(payload["password"])

    db.commit(); db.refresh(user)
    return _user_to_out(user, db)


@app.delete("/api/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(auth.require_admin),
):
    """Delete a user. Admin only. Cannot delete yourself or last admin."""
    user = db.get(models.User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == current_admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    # Guard: must always have at least one admin
    if user.role == "admin":
        admin_count = db.query(models.User).filter(models.User.role == "admin").count()
        if admin_count <= 1:
            raise HTTPException(status_code=400, detail="Cannot delete the last admin account")
    db.delete(user); db.commit()
    return {"ok": True}


# Export
# ---------------------------------------------------------------------------

from fastapi.responses import StreamingResponse
import csv, io

@app.get("/api/export/assignments")
def export_assignments(db: Session = Depends(get_db)):
    assignments = db.query(models.Assignment).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["assignment_id","resource_name","program_code","role","allocation_pct","start_date","end_date"])
    for a in assignments:
        _res = a.resource.name if a.resource else "(deleted)"
        _prog = a.program.code if a.program else ""
        w.writerow([a.id, _res, _prog, a.role, a.allocation_pct, a.start_date, a.end_date])
    buf.seek(0)
    return StreamingResponse(buf, media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=assignments.csv"})


@app.get("/api/export/demand-profile")
def export_demand_profile(db: Session = Depends(get_db)):
    demands = db.query(models.ResourceDemand).filter(
        models.ResourceDemand.month_key.isnot(None)
    ).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["program_code","skill_name","month_key","fte","rate_name","cost_per_hour"])
    for d in demands:
        prog = d.program
        rate_name = d.rate.name if d.rate else ""
        rate_usd = d.rate.cost_per_hour if d.rate else ""
        w.writerow([prog.code, d.skill.name if d.skill else "", d.month_key,
                    round(d.hours_per_week/40, 4), rate_name, rate_usd])
    buf.seek(0)
    return StreamingResponse(buf, media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=demand_profile.csv"})


@app.get("/api/export/programs")
def export_programs(db: Session = Depends(get_db)):
    programs = db.query(models.Program).order_by(models.Program.code).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["code","keycode","name","status","health","start_date","end_date","budget","pm_name"])
    for p in programs:
        w.writerow([p.code, p.keycode or "", p.name, p.status, p.health,
                    p.start_date, p.end_date, p.budget, p.pm_name])
    buf.seek(0)
    return StreamingResponse(buf, media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=programs.csv"})


# ---------------------------------------------------------------------------
# Milestones
# ---------------------------------------------------------------------------

@app.get("/api/programs/{program_id}/milestones", response_model=list[schemas.MilestoneOut])
def list_milestones(program_id: int, db: Session = Depends(get_db)):
    return db.query(models.Milestone).filter(
        models.Milestone.program_id == program_id
    ).order_by(models.Milestone.scheduled_date).all()


def _add_working_days(start_date, n: int):
    """Add n working days (Mon-Fri) to start_date."""
    from datetime import timedelta
    d = start_date
    added = 0
    while added < n:
        d += timedelta(days=1)
        if d.weekday() < 5:  # Mon=0 … Fri=4
            added += 1
    return d

@app.post("/api/programs/{program_id}/milestones", response_model=schemas.MilestoneOut)
def create_milestone(program_id: int, payload: schemas.MilestoneCreate, db: Session = Depends(get_db)):
    if not db.get(models.Program, program_id):
        raise HTTPException(status_code=404, detail="Program not found")
    data = payload.model_dump()
    margin = data.get("margin_days", 10) or 10
    data["scheduled_date"] = _add_working_days(data["baseline_date"], margin)
    ms = models.Milestone(program_id=program_id, **data)
    db.add(ms)
    db.commit()
    db.refresh(ms)
    return ms


@app.patch("/api/milestones/{ms_id}", response_model=schemas.MilestoneOut)
def update_milestone(ms_id: int, payload: schemas.MilestoneUpdate, db: Session = Depends(get_db)):
    ms = db.get(models.Milestone, ms_id)
    if not ms:
        raise HTTPException(status_code=404, detail="Milestone not found")
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(ms, field, value)
    # Recompute scheduled_date if baseline or margin changed
    if "baseline_date" in data or "margin_days" in data:
        ms.scheduled_date = _add_working_days(ms.baseline_date, ms.margin_days or 10)
    db.commit()
    db.refresh(ms)
    return ms


@app.delete("/api/milestones/{ms_id}")
def delete_milestone(ms_id: int, db: Session = Depends(get_db)):
    ms = db.get(models.Milestone, ms_id)
    if not ms:
        raise HTTPException(status_code=404, detail="Milestone not found")
    db.delete(ms)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Program Control Data (EVM / Schedule performance)
# ---------------------------------------------------------------------------

@app.get("/api/programs/{program_id}/control-data")
def get_control_data(program_id: int, db: Session = Depends(get_db)):
    """Compute EVM metrics directly from milestone budget_forecast / budget_actual /
    pct_complete_actual and scheduled_date.  Manual overrides stored in
    ProgramControlData are ignored for EV — those fields are reserved for future
    ERP / scheduling-tool integration.

    EVM formulas:
      BAC  = sum(milestone.budget_forecast)
      BCWP = sum(budget_forecast * pct_complete_actual/100)   earned value
      BCWS = sum(budget_forecast) for milestones where scheduled_date <= today
      ACWP = sum(milestone.budget_actual)                     actual cost
      CPI  = BCWP / ACWP
      SPI  = BCWP / BCWS
      EAC  = BAC / CPI
      ETC  = EAC - ACWP
      CV   = BCWP - ACWP
      SV   = BCWP - BCWS
      VAC  = BAC - EAC
    """
    from datetime import date as _date
    program = db.get(models.Program, program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    milestones = db.query(models.Milestone).filter(
        models.Milestone.program_id == program_id
    ).all()

    today = logic.REFERENCE_DATE

    bac  = sum(m.budget_forecast or 0 for m in milestones)
    bcwp = sum((m.budget_forecast or 0) * ((m.pct_complete_actual or 0) / 100) for m in milestones)
    bcws = sum((m.budget_forecast or 0) for m in milestones if m.scheduled_date <= today)
    acwp = sum(m.budget_actual or 0 for m in milestones)

    cpi = round(bcwp / acwp, 3)  if acwp  else None
    spi = round(bcwp / bcws, 3)  if bcws  else None
    eac = round(bac  / cpi,  0)  if cpi   else (bac or None)
    etc = round((eac or 0) - acwp, 0) if eac else None
    cv  = round(bcwp - acwp, 0)
    sv  = round(bcwp - bcws, 0)
    vac = round(bac  - (eac or bac), 0) if eac else None

    # Milestone-level fidelity data for the Schedule Profile burndown chart
    # Each milestone: {name, category, scheduled_date, pct_forecast (100 at scheduled),
    #                  pct_actual, budget_forecast}
    fidelity = []
    for m in sorted(milestones, key=lambda x: x.scheduled_date):
        fidelity.append({
            "id": m.id,
            "name": m.name,
            "category": m.category,
            "scheduled_date": str(m.scheduled_date),
            "baseline_date": str(m.baseline_date),
            "pct_complete_forecast": 100.0,   # plan = 100% at scheduled date
            "pct_complete_actual": m.pct_complete_actual or 0.0,
            "budget_forecast": m.budget_forecast or 0.0,
            "budget_actual": m.budget_actual or 0.0,
            "status": m.status,
        })

    # Schedule dates from stored control record (user-editable)
    cd = program.control_data
    baseline_end = str(cd.baseline_end_date) if (cd and cd.baseline_end_date) else str(program.end_date)
    forecast_end = str(cd.forecast_end_date) if (cd and cd.forecast_end_date) else str(program.end_date)
    slip_days = cd.schedule_variance_days if cd else None

    pct_complete = round(bcwp / bac * 100, 1) if bac else 0.0

    return {
        # EV core metrics (milestone-derived, read-only)
        "bac": round(bac, 0),
        "bcwp": round(bcwp, 0),
        "bcws": round(bcws, 0),
        "acwp": round(acwp, 0),
        "eac": eac,
        "etc": etc,
        "cpi": cpi,
        "spi": spi,
        "cv": cv,
        "sv": sv,
        "vac": vac,
        "pct_complete": pct_complete,
        # Schedule
        "baseline_end_date": baseline_end,
        "forecast_end_date": forecast_end,
        "schedule_variance_days": slip_days,
        # Fidelity data for burndown chart
        "milestone_fidelity": fidelity,
        # Source tag
        "_source": "milestone_derived",
    }


@app.patch("/api/programs/{program_id}/control-data")
def upsert_control_data(program_id: int, payload: schemas.ControlDataUpdate, db: Session = Depends(get_db)):
    program = db.get(models.Program, program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")
    cd = program.control_data
    if not cd:
        cd = models.ProgramControlData(program_id=program_id)
        db.add(cd)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(cd, field, value)
    db.commit()
    db.refresh(cd)
    return {"ok": True}


# ---------------------------------------------------------------------------
# Program direct assignments (for demand-profile drag-drop)
# ---------------------------------------------------------------------------

@app.get("/api/programs/{program_id}/assignments")
def list_program_assignments(program_id: int, db: Session = Depends(get_db)):
    """Return all direct program assignments."""
    assignments = db.query(models.Assignment).filter(
        models.Assignment.program_id == program_id
    ).all()
    return [_assignment_to_out(a) for a in assignments]



@app.get("/api/programs/{program_id}/rate-demand")
def get_rate_demand(program_id: int, db: Session = Depends(get_db)):
    """Return monthly FTE demand keyed by engineering rate (type).
    Format: { rate_id_str: { month_key: { fte, rate_name } } }
    Aggregates both phase-based WBS rows (via skill→rate lookup) and
    explicit month-keyed rows that have rate_id set."""
    from datetime import date as _date
    program = db.get(models.Program, program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    all_demands = db.query(models.ResourceDemand).filter(
        models.ResourceDemand.program_id == program_id
    ).all()

    rates = {r.id: r.name for r in db.query(models.EngineeringRate).all()}

    def months_in_range(start: _date, end: _date):
        keys = []
        y, m = start.year, start.month
        while (y, m) <= (end.year, end.month):
            keys.append(f"{y}-{m:02d}")
            m += 1
            if m > 12: m = 1; y += 1
        return keys

    result = {}
    for d in all_demands:
        rate_id = d.rate_id
        if not rate_id:
            continue  # skip demands without a rate
        rk = str(rate_id)
        rate_name = rates.get(rate_id, f"Rate {rate_id}")
        fte = round(d.hours_per_week / 40.0, 4)

        if d.month_key:
            # explicit month-keyed
            if rk not in result: result[rk] = {}
            if d.month_key not in result[rk]:
                result[rk][d.month_key] = {"fte": 0.0, "rate_name": rate_name}
            result[rk][d.month_key]["fte"] = round(result[rk][d.month_key]["fte"] + fte, 4)
        elif d.start_date and d.end_date:
            # phase-based
            for mk in months_in_range(d.start_date, d.end_date):
                if rk not in result: result[rk] = {}
                if mk not in result[rk]:
                    result[rk][mk] = {"fte": 0.0, "rate_name": rate_name}
                result[rk][mk]["fte"] = round(result[rk][mk]["fte"] + fte, 4)

    return result


@app.put("/api/programs/{program_id}/rate-demand")
def upsert_rate_demand(program_id: int, payload: schemas.DemandProfileUpsert, db: Session = Depends(get_db)):
    """Save month-keyed rate demand for a program.
    Uses a dedicated __rate_demand__ WBS element as a storage bucket."""
    program = db.get(models.Program, program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    # Find or create the __rate_demand__ phantom WBS element
    # Remove existing month-keyed rate demand rows
    db.query(models.ResourceDemand).filter(
        models.ResourceDemand.program_id == program_id,
        models.ResourceDemand.month_key.isnot(None),
    ).delete()

    for cell in payload.cells:
        if (cell.rate_id or cell.skill_id) and cell.fte > 0:
            db.add(models.ResourceDemand(
                program_id=program_id,
                skill_id=cell.skill_id,
                rate_id=cell.rate_id,
                hours_per_week=round(cell.fte * 40.0, 2),
                month_key=cell.month_key,
            ))

    db.commit()
    return {"ok": True}

# ---------------------------------------------------------------------------
# Tasks
# ---------------------------------------------------------------------------

def _task_to_out(task: models.Task) -> dict:
    """Convert Task ORM → output dict with computed fields."""
    etc = task.etc_hours
    if etc is None:
        # Default ETC = budgeted - actual (floored at 0)
        etc = max(0.0, (task.budgeted_hours or 0) - (task.actual_hours or 0))
    eac = (task.actual_hours or 0) + etc

    assignee = task.assignee
    return {
        "id":                  task.id,
        "program_id":          task.program_id,
        "milestone_id":        task.milestone_id,
        "name":                task.name,
        "description":         task.description,
        "discipline":          task.discipline,
        "task_type":           task.task_type,
        "priority":            task.priority,
        "planned_start":       task.planned_start,
        "planned_finish":      task.planned_finish,
        "forecast_finish":     task.forecast_finish,
        "actual_start":        task.actual_start,
        "actual_finish":       task.actual_finish,
        "budgeted_hours":      task.budgeted_hours or 0.0,
        "actual_hours":        task.actual_hours or 0.0,
        "etc_hours":           round(etc, 2),
        "eac_hours":           round(eac, 2),
        "status":              task.status,
        "pct_complete":        task.pct_complete or 0.0,
        "assignee_id":         task.assignee_id,
        "assignee_name":       assignee.name     if assignee else None,
        "assignee_initials":   assignee.initials if assignee else None,
        "assignee_color":      assignee.color    if assignee else None,
        "blocker_flag":        task.blocker_flag or False,
        "blocker_description": task.blocker_description,
        "notes":               task.notes,
        "acceptance_criteria": task.acceptance_criteria,
        "charge_number":       task.charge_number,
        "comments": [
            {
                "id":         c.id,
                "task_id":    c.task_id,
                "author":     c.author,
                "text":       c.text,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
            for c in (task.comments or [])
        ],
    }


def _milestone_rollup(milestone_id: int, db: Session) -> dict:
    """Compute task-level rollup metrics for a milestone."""
    tasks = db.query(models.Task).filter(
        models.Task.milestone_id == milestone_id
    ).all()
    if not tasks:
        return {"task_count": 0, "pct_complete_rollup": None,
                "budgeted_hours": 0.0, "actual_hours": 0.0,
                "etc_hours": 0.0, "eac_hours": 0.0}

    total_budget = sum(t.budgeted_hours or 0 for t in tasks)
    total_actual = sum(t.actual_hours or 0 for t in tasks)

    # Weighted % complete
    if total_budget > 0:
        pct_rollup = sum(
            (t.pct_complete or 0) * (t.budgeted_hours or 0)
            for t in tasks
        ) / total_budget
    else:
        pct_rollup = sum(t.pct_complete or 0 for t in tasks) / len(tasks)

    total_etc = sum(
        max(0, (t.budgeted_hours or 0) - (t.actual_hours or 0))
        if t.etc_hours is None else (t.etc_hours or 0)
        for t in tasks
    )

    return {
        "task_count":          len(tasks),
        "pct_complete_rollup": round(pct_rollup, 1),
        "budgeted_hours":      round(total_budget, 2),
        "actual_hours":        round(total_actual, 2),
        "etc_hours":           round(total_etc, 2),
        "eac_hours":           round(total_actual + total_etc, 2),
    }


@app.get("/api/programs/{program_id}/tasks")
def list_program_tasks(program_id: int, db: Session = Depends(get_db)):
    """All tasks for a program, grouped by milestone_id."""
    tasks = db.query(models.Task).filter(
        models.Task.program_id == program_id
    ).order_by(models.Task.milestone_id, models.Task.planned_start).all()
    return [_task_to_out(t) for t in tasks]


@app.get("/api/milestones/{milestone_id}/tasks")
def list_milestone_tasks(milestone_id: int, db: Session = Depends(get_db)):
    """All tasks under a specific milestone, with rollup summary."""
    tasks = db.query(models.Task).filter(
        models.Task.milestone_id == milestone_id
    ).order_by(models.Task.planned_start).all()
    rollup = _milestone_rollup(milestone_id, db)
    return {
        "milestone_id": milestone_id,
        "rollup":       rollup,
        "tasks":        [_task_to_out(t) for t in tasks],
    }


@app.post("/api/programs/{program_id}/tasks")
def create_task(program_id: int, payload: schemas.TaskCreate, db: Session = Depends(get_db)):
    program = db.get(models.Program, program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")
    milestone = db.get(models.Milestone, payload.milestone_id)
    if not milestone or milestone.program_id != program_id:
        raise HTTPException(status_code=404, detail="Milestone not found in this program")
    task = models.Task(program_id=program_id, **payload.model_dump(exclude_unset=False))
    db.add(task); db.commit(); db.refresh(task)
    return _task_to_out(task)


@app.patch("/api/tasks/{task_id}")
def update_task(task_id: int, payload: schemas.TaskUpdate, db: Session = Depends(get_db)):
    task = db.get(models.Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(task, field, value)
    # Auto-set actual_finish when status → Complete
    if task.status == "Complete" and task.pct_complete >= 100 and not task.actual_finish:
        from datetime import date as _d
        task.actual_finish = _d.today()
    db.commit(); db.refresh(task)
    return _task_to_out(task)


@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.get(models.Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task); db.commit()
    return {"ok": True}


@app.get("/api/tasks/{task_id}/comments")
def list_task_comments(task_id: int, db: Session = Depends(get_db)):
    task = db.get(models.Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return [
        {"id": c.id, "task_id": c.task_id, "author": c.author,
         "text": c.text, "created_at": c.created_at.isoformat() if c.created_at else None}
        for c in task.comments
    ]


@app.post("/api/tasks/{task_id}/comments")
def add_task_comment(task_id: int, payload: schemas.TaskCommentCreate, db: Session = Depends(get_db)):
    task = db.get(models.Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    comment = models.TaskComment(
        task_id=task_id,
        author=payload.author or "User",
        text=payload.text.strip(),
    )
    db.add(comment); db.commit(); db.refresh(comment)
    return {"id": comment.id, "task_id": comment.task_id, "author": comment.author,
            "text": comment.text, "created_at": comment.created_at.isoformat() if comment.created_at else None}


@app.delete("/api/tasks/{task_id}/comments/{comment_id}")
def delete_task_comment(task_id: int, comment_id: int, db: Session = Depends(get_db)):
    c = db.get(models.TaskComment, comment_id)
    if not c or c.task_id != task_id:
        raise HTTPException(status_code=404, detail="Comment not found")
    db.delete(c); db.commit()
    return {"ok": True}


@app.get("/api/resources/{resource_id}/tasks")
def list_resource_tasks(resource_id: int, db: Session = Depends(get_db)):
    """All tasks assigned to a resource — used for the My Work view."""
    tasks = db.query(models.Task).filter(
        models.Task.assignee_id == resource_id
    ).order_by(models.Task.planned_finish).all()
    return [_task_to_out(t) for t in tasks]


# ---------------------------------------------------------------------------
# Sites
# ---------------------------------------------------------------------------

@app.get("/api/sites", response_model=list[schemas.SiteOut])
def list_sites(db: Session = Depends(get_db)):
    return db.query(models.Site).order_by(models.Site.name).all()

@app.post("/api/sites", response_model=schemas.SiteOut)
def create_site(payload: schemas.SiteCreate, db: Session = Depends(get_db)):
    if db.query(models.Site).filter(models.Site.name == payload.name).first():
        raise HTTPException(status_code=400, detail="Site already exists")
    site = models.Site(**payload.model_dump())
    db.add(site); db.commit(); db.refresh(site)
    return site

@app.patch("/api/sites/{site_id}", response_model=schemas.SiteOut)
def update_site(site_id: int, payload: schemas.SiteUpdate, db: Session = Depends(get_db)):
    site = db.get(models.Site, site_id)
    if not site: raise HTTPException(status_code=404, detail="Site not found")
    for f, v in payload.model_dump(exclude_unset=True).items(): setattr(site, f, v)
    db.commit(); db.refresh(site); return site

@app.delete("/api/sites/{site_id}")
def delete_site(site_id: int, db: Session = Depends(get_db)):
    site = db.get(models.Site, site_id)
    if site: db.delete(site); db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Risks / Opportunities
# ---------------------------------------------------------------------------

def _color_score(likelihood: float, impact_usd: float | None) -> str:
    """Simple 3x3 matrix: high likelihood + high impact = red."""
    if impact_usd is None: return "green"
    score = likelihood * (impact_usd / 1_000_000)  # normalise impact in $M
    if score > 1.0: return "red"
    if score > 0.25: return "yellow"
    return "green"

@app.get("/api/programs/{program_id}/risks", response_model=list[schemas.RiskOut])
def list_risks(program_id: int, db: Session = Depends(get_db)):
    return db.query(models.ProgramRisk).filter(
        models.ProgramRisk.program_id == program_id
    ).order_by(models.ProgramRisk.risk_type, models.ProgramRisk.id).all()

@app.post("/api/programs/{program_id}/risks", response_model=schemas.RiskOut)
def create_risk(program_id: int, payload: schemas.RiskCreate, db: Session = Depends(get_db)):
    if not db.get(models.Program, program_id):
        raise HTTPException(status_code=404, detail="Program not found")
    data = payload.model_dump()
    data["factored_risk"] = round((data["likelihood"] or 0) * (data["impact_usd"] or 0), 0)
    data["color_score"] = _color_score(data["likelihood"], data["impact_usd"])
    r = models.ProgramRisk(program_id=program_id, **data)
    db.add(r); db.commit(); db.refresh(r); return r

@app.patch("/api/risks/{risk_id}", response_model=schemas.RiskOut)
def update_risk(risk_id: int, payload: schemas.RiskUpdate, db: Session = Depends(get_db)):
    r = db.get(models.ProgramRisk, risk_id)
    if not r: raise HTTPException(status_code=404, detail="Risk not found")
    for f, v in payload.model_dump(exclude_unset=True).items(): setattr(r, f, v)
    r.factored_risk = round((r.likelihood or 0) * (r.impact_usd or 0), 0)
    r.color_score = _color_score(r.likelihood, r.impact_usd)
    db.commit(); db.refresh(r); return r

@app.delete("/api/risks/{risk_id}")
def delete_risk(risk_id: int, db: Session = Depends(get_db)):
    r = db.get(models.ProgramRisk, risk_id)
    if r: db.delete(r); db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Program Data Model (JSON export for "Program Data Model" viewer)
# ---------------------------------------------------------------------------

@app.get("/api/programs/{program_id}/data-model")
def program_data_model(program_id: int, db: Session = Depends(get_db)):
    """Return the full program record as a structured JSON for the data model viewer."""
    program = db.get(models.Program, program_id)
    if not program: raise HTTPException(status_code=404, detail="Program not found")
    summary = logic.program_to_summary(program, db)
    milestones = [
        {"id": m.id, "name": m.name, "category": m.category, "baseline_date": str(m.baseline_date),
         "scheduled_date": str(m.scheduled_date), "status": m.status,
         "budget_forecast": m.budget_forecast, "budget_actual": m.budget_actual}
        for m in program.milestones
    ]
    risks = [
        {"id": r.id, "type": r.risk_type, "title": r.title, "likelihood": r.likelihood,
         "impact_usd": r.impact_usd, "factored_risk": r.factored_risk, "status": r.status}
        for r in program.risks
    ]
    return {
        "_meta": {"source": "Vector RMS", "program_id": program_id, "exported_at": str(__import__("datetime").datetime.utcnow())},
        "program": summary,
        "milestones": milestones,
        "risks": risks,
    }


# ---------------------------------------------------------------------------
# Dashboard milestones feed
# ---------------------------------------------------------------------------

@app.get("/api/dashboard/upcoming-milestones")
def upcoming_milestones(days: int = 90, db: Session = Depends(get_db)):
    """Return milestones scheduled within `days` from the reference date."""
    from datetime import timedelta
    ref = logic.REFERENCE_DATE
    cutoff = ref + timedelta(days=days)
    rows = db.query(models.Milestone).filter(
        models.Milestone.scheduled_date >= ref,
        models.Milestone.scheduled_date <= cutoff,
    ).order_by(models.Milestone.scheduled_date).all()
    return [
        {
            "id": m.id, "program_id": m.program_id,
            "program_code": m.program.code if m.program else None, "program_name": m.program.name if m.program else None,
            "name": m.name, "category": m.category,
            "baseline_date": str(m.baseline_date),
            "scheduled_date": str(m.scheduled_date),
            "status": m.status,
        }
        for m in rows
    ]


# ---------------------------------------------------------------------------
# Serve the built frontend (server mode)
#
# After running `npm run build` in /frontend, this directory will exist
# and a single `uvicorn` process can serve both the API (under /api) and
# the React app (everything else). This mount MUST be registered last so
# it doesn't shadow the /api routes above.
# ---------------------------------------------------------------------------

_FRONTEND_DIST = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "dist")
if os.path.isdir(_FRONTEND_DIST):
    app.mount("/", StaticFiles(directory=_FRONTEND_DIST, html=True), name="frontend")
