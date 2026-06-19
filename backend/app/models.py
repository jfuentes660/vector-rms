# ─────────────────────────────────────────────────────────
# Vector RMS — models.py
# Author: J. Fuentes
# Created: 2026-06-14
# Last updated: 2026-06-19
# v5.1
#
# SQLAlchemy ORM models for the whole app. WBS structure
# was removed — demand now attaches directly to programs
# via ResourceDemand rows keyed by EngineeringRate + site.
# ─────────────────────────────────────────────────────────

from sqlalchemy import (
    Column, Integer, String, Float, Boolean, Date, DateTime, ForeignKey, JSON, Text, func
)
from sqlalchemy.orm import relationship, backref
from .database import Base


class Skill(Base):
    __tablename__ = "skills"

    id   = Column(Integer, primary_key=True)
    name = Column(String, unique=True, nullable=False)
    # which engineering discipline this skill belongs to (e.g. "Software", "Systems")
    category = Column(String, nullable=True)


class EngineeringRate(Base):
    # these are the engineering type rows in the demand table
    # e.g. "Software Engineer I", "Sr. V&V Engineer", etc.
    __tablename__ = "engineering_rates"

    id              = Column(Integer, primary_key=True)
    name            = Column(String, unique=True, nullable=False)
    category        = Column(String, nullable=True)   # Software, Systems, V&V, etc.
    hours_per_week  = Column(Float, default=40.0)
    cost_per_hour   = Column(Float, default=0.0)
    description     = Column(String, nullable=True)


class Resource(Base):
    __tablename__ = "resources"

    id                  = Column(Integer, primary_key=True)
    name                = Column(String, nullable=False)
    title               = Column(String, nullable=True)
    email               = Column(String, nullable=True)
    location            = Column(String, nullable=True)   # "Phoenix, AZ" / "Brno, CZ" / "Bangalore, India"
    initials            = Column(String, nullable=True)
    color               = Column(String, nullable=True)   # hex color for avatar
    years_experience    = Column(Integer, nullable=True)
    weekly_capacity_hrs = Column(Float, default=40.0)
    department          = Column(String, nullable=True)
    extra_data          = Column(JSON, nullable=True)

    # org chart — self-referential FK
    manager_id = Column(Integer, ForeignKey("resources.id"), nullable=True)
    manager    = relationship("Resource", remote_side="Resource.id", foreign_keys=[manager_id])

    skills      = relationship("ResourceSkill",     back_populates="resource", cascade="all, delete-orphan")
    assignments = relationship("Assignment",        back_populates="resource")
    recognitions = relationship("ResourceRecognition", back_populates="resource", cascade="all, delete-orphan")
    goals        = relationship("ResourceGoal",     back_populates="resource", cascade="all, delete-orphan")
    ratings      = relationship("ResourceRating",   back_populates="resource", cascade="all, delete-orphan")


class ResourceSkill(Base):
    __tablename__ = "resource_skills"

    id          = Column(Integer, primary_key=True)
    resource_id = Column(Integer, ForeignKey("resources.id"), nullable=False)
    skill_id    = Column(Integer, ForeignKey("skills.id"),    nullable=False)
    proficiency = Column(Integer, default=3)   # 1=beginner, 5=expert

    resource = relationship("Resource", back_populates="skills")
    skill    = relationship("Skill")


class ResourceRecognition(Base):
    __tablename__ = "resource_recognitions"

    id           = Column(Integer, primary_key=True)
    resource_id  = Column(Integer, ForeignKey("resources.id"), nullable=False)
    category     = Column(String, nullable=True)
    title        = Column(String, nullable=False)
    description  = Column(Text, nullable=True)
    detail       = Column(Text, nullable=True)
    awarded_date = Column(Date, nullable=True)
    awarded_by   = Column(String, nullable=True)

    resource = relationship("Resource", back_populates="recognitions")


class ResourceGoal(Base):
    __tablename__ = "resource_goals"

    id          = Column(Integer, primary_key=True)
    resource_id = Column(Integer, ForeignKey("resources.id"), nullable=False)
    title       = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    due_date     = Column(Date, nullable=True)
    target_date  = Column(Date, nullable=True)
    status       = Column(String, default="In Progress")
    pct_complete = Column(Float, default=0.0)
    score        = Column(Float, nullable=True)
    weight       = Column(Float, default=100.0)

    resource = relationship("Resource", back_populates="goals")


class ResourceRating(Base):
    __tablename__ = "resource_ratings"

    id                  = Column(Integer, primary_key=True)
    resource_id         = Column(Integer, ForeignKey("resources.id"), nullable=False)
    period              = Column(String, nullable=True)
    rating_type         = Column(String, default="annual")
    rater_name          = Column(String, nullable=True)
    manager_score       = Column(Float, nullable=True)
    peer_score          = Column(Float, nullable=True)
    self_score          = Column(Float, nullable=True)
    composite_score     = Column(Float, nullable=True)
    technical_score     = Column(Float, nullable=True)
    delivery_score      = Column(Float, nullable=True)
    collaboration_score = Column(Float, nullable=True)
    leadership_score    = Column(Float, nullable=True)
    innovation_score    = Column(Float, nullable=True)
    notes               = Column(Text, nullable=True)

    resource = relationship("Resource", back_populates="ratings")


class Program(Base):
    __tablename__ = "programs"

    id          = Column(Integer, primary_key=True)
    code        = Column(String, unique=True, nullable=False)   # e.g. "B777X-8F"
    name        = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    status      = Column(String, default="Active")
    start_date  = Column(Date, nullable=True)
    end_date    = Column(Date, nullable=True)
    budget      = Column(Float, nullable=True)
    pm_name     = Column(String, nullable=True)   # program manager display name
    pe_name     = Column(String, nullable=True)   # project engineer display name
    customer    = Column(String, nullable=True)
    program_type = Column(String, nullable=True)
    keycode      = Column(String, nullable=True)
    health       = Column(String, default='green')
    extra_data   = Column(JSON, nullable=True)

    milestones   = relationship("Milestone",       back_populates="program", cascade="all, delete-orphan")
    assignments  = relationship("Assignment",      back_populates="program")
    demands      = relationship("ResourceDemand",  back_populates="program", cascade="all, delete-orphan")
    risks        = relationship("ProgramRisk",     back_populates="program", cascade="all, delete-orphan")
    control_data = relationship("ProgramControlData", back_populates="program", uselist=False, cascade="all, delete-orphan")


class Milestone(Base):
    __tablename__ = "milestones"

    id          = Column(Integer, primary_key=True)
    program_id  = Column(Integer, ForeignKey("programs.id"), nullable=False)
    parent_id   = Column(Integer, ForeignKey("milestones.id"), nullable=True)
    name        = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    category    = Column(Integer, default=3)   # 1=Company, 2=Program, 3=Engineering
    status      = Column(String, default="Planned")

    baseline_date        = Column(Date, nullable=True)
    scheduled_date       = Column(Date, nullable=True)   # planned delivery date
    margin_days          = Column(Integer, default=10)
    pct_complete_actual  = Column(Float, default=0.0)
    budget_forecast      = Column(Float, nullable=True)
    budget_actual        = Column(Float, nullable=True)

    program  = relationship("Program", back_populates="milestones")
    tasks    = relationship("Task", back_populates="milestone")
    children = relationship("Milestone", backref=backref("parent", remote_side="Milestone.id"))


class ResourceDemand(Base):
    # monthly FTE demand for a specific engineering rate on a program.
    # rate_id + program_id + month_key is effectively the PK in practice.
    __tablename__ = "resource_demands"

    id         = Column(Integer, primary_key=True)
    program_id = Column(Integer, ForeignKey("programs.id"), nullable=False)
    rate_id    = Column(Integer, ForeignKey("engineering_rates.id"), nullable=True)
    skill_id   = Column(Integer, ForeignKey("skills.id"), nullable=True)
    site       = Column(String, nullable=True)
    month_key      = Column(String, nullable=True)   # "YYYY-MM"
    fte            = Column(Float, default=0.0)
    hours_per_week = Column(Float, default=0.0)
    start_date     = Column(Date, nullable=True)
    end_date       = Column(Date, nullable=True)

    program = relationship("Program", back_populates="demands")
    rate    = relationship("EngineeringRate")
    skill   = relationship("Skill", foreign_keys=[skill_id])


class Assignment(Base):
    # an engineer assigned to a program. allocation_pct is auto-computed from
    # fill cells when the PM saves the demand table — see main.py PATCH handler.
    __tablename__ = "assignments"

    id             = Column(Integer, primary_key=True)
    resource_id    = Column(Integer, ForeignKey("resources.id"), nullable=False)
    program_id     = Column(Integer, ForeignKey("programs.id"),  nullable=False)
    skill_id       = Column(Integer, ForeignKey("skills.id"),    nullable=True)
    role           = Column(String, nullable=True)
    allocation_pct = Column(Float, default=100.0)   # gets recalculated from fill cells on save
    start_date     = Column(Date, nullable=True)
    end_date       = Column(Date, nullable=True)
    extra_data     = Column(JSON, nullable=True)     # stores { fill_cells: { "YYYY-MM": fte } }

    resource = relationship("Resource", back_populates="assignments")
    program  = relationship("Program",  back_populates="assignments")


class ProgramControlData(Base):
    # EV metrics for a program — CPI, SPI, BCWP, etc.
    # these can be entered manually or in the future pulled from an ERP system.
    __tablename__ = "program_control_data"

    id                   = Column(Integer, primary_key=True)
    program_id           = Column(Integer, ForeignKey("programs.id"), unique=True, nullable=False)
    bac                  = Column(Float, nullable=True)   # budget at completion
    acwp                 = Column(Float, nullable=True)   # actual cost of work performed
    bcwp                 = Column(Float, nullable=True)   # earned value
    bcws                 = Column(Float, nullable=True)   # planned value
    cpi                  = Column(Float, nullable=True)
    spi                  = Column(Float, nullable=True)
    eac                  = Column(Float, nullable=True)   # estimate at completion
    etc                  = Column(Float, nullable=True)   # estimate to complete
    pct_complete         = Column(Float, nullable=True)
    pct_complete_source  = Column(String, nullable=True)  # "manual" or "tasks"
    milestone_fidelity   = Column(JSON, nullable=True)    # list of milestone EV snapshots

    program = relationship("Program", back_populates="control_data")


class Site(Base):
    __tablename__ = "sites"

    id       = Column(Integer, primary_key=True)
    name     = Column(String, unique=True, nullable=False)
    code     = Column(String, nullable=True)
    location = Column(String, nullable=True)
    timezone = Column(String, nullable=True)
    country  = Column(String, nullable=True)
    active   = Column(Boolean, default=True)


class ProgramRisk(Base):
    # risks and opportunities log for a program.
    # risk_type is either "Risk" or "Opportunity".
    __tablename__ = "program_risks"

    id           = Column(Integer, primary_key=True)
    program_id   = Column(Integer, ForeignKey("programs.id"), nullable=False)
    risk_type    = Column(String, default="Risk")
    title        = Column(String, nullable=False)
    description  = Column(Text, nullable=True)
    probability  = Column(Float, nullable=True)   # 0.0 - 1.0
    impact       = Column(Float, nullable=True)   # 0.0 - 1.0
    risk_score   = Column(Float, nullable=True)   # probability * impact * 10
    status       = Column(String, default="Open")
    owner        = Column(String, nullable=True)
    mitigation   = Column(Text, nullable=True)

    program = relationship("Program", back_populates="risks")


class Task(Base):
    __tablename__ = "tasks"

    id          = Column(Integer, primary_key=True)
    program_id  = Column(Integer, ForeignKey("programs.id"),   nullable=False)
    milestone_id = Column(Integer, ForeignKey("milestones.id"), nullable=True)
    assignee_id  = Column(Integer, ForeignKey("resources.id"), nullable=True)

    name        = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    discipline  = Column(String, nullable=True)
    task_type   = Column(String, nullable=True)
    priority    = Column(String, default="Medium")

    planned_start  = Column(Date, nullable=True)
    planned_finish = Column(Date, nullable=True)
    forecast_finish = Column(Date, nullable=True)
    actual_start   = Column(Date, nullable=True)
    actual_finish  = Column(Date, nullable=True)

    budgeted_hours = Column(Float, nullable=True)
    actual_hours   = Column(Float, nullable=True)
    etc_hours      = Column(Float, nullable=True)   # estimate to complete
    pct_complete   = Column(Float, default=0.0)
    status         = Column(String, default="Not Started")

    blocker_flag        = Column(Boolean, default=False)
    blocker_description = Column(Text, nullable=True)

    charge_number       = Column(String, nullable=True)   # WBS charge number / cost code
    notes               = Column(Text, nullable=True)
    acceptance_criteria = Column(Text, nullable=True)

    # auto-updated on every write — used for staleness detection in intelligence engine
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    program   = relationship("Program",   foreign_keys=[program_id])
    milestone = relationship("Milestone", back_populates="tasks")
    assignee  = relationship("Resource",  foreign_keys=[assignee_id])
    comments  = relationship("TaskComment", back_populates="task", cascade="all, delete-orphan", order_by="TaskComment.created_at")


class TaskComment(Base):
    """
    Timestamped comments on a task — engineers use these to log progress,
    flag blockers, or leave notes for the PM. Comments get picked up by
    the intelligence engine and fed into LLM prompts for richer summaries.
    """
    __tablename__ = "task_comments"

    id         = Column(Integer, primary_key=True)
    task_id    = Column(Integer, ForeignKey("tasks.id"), nullable=False)
    author     = Column(String, nullable=False, default="User")
    text       = Column(Text, nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    task = relationship("Task", back_populates="comments")


class ProgramSummary(Base):
    """
    Weekly cached intelligence summary for a program. The deterministic
    scores (health, schedule, budget, etc.) are computed by intelligence.py
    and stored here. The summary_text is generated by Ollama (or falls back
    to a deterministic offline summary if Ollama isn't running).

    Only the last 12 weeks are kept — older rows get pruned on each write.
    """
    __tablename__ = "program_summaries"

    id               = Column(Integer, primary_key=True)
    program_id       = Column(Integer, ForeignKey("programs.id"), nullable=False)
    generated_at     = Column(DateTime, nullable=False)
    iso_week         = Column(Integer, nullable=False)
    iso_year         = Column(Integer, nullable=False)

    health_score     = Column(Float, default=0.0)
    schedule_score   = Column(Float, default=0.0)
    budget_score     = Column(Float, default=0.0)
    resource_score   = Column(Float, default=0.0)
    execution_score  = Column(Float, default=0.0)

    findings_json    = Column(JSON, nullable=True)   # structured risks/recommendations
    summary_text     = Column(Text, nullable=True)   # LLM prose (or offline fallback)
    llm_model        = Column(String, nullable=True, default="offline")

    program = relationship("Program", backref="summaries")


class TeamSummary(Base):
    """
    Same idea as ProgramSummary but scoped to a manager's team.
    Keyed by manager_id, retained 12 weeks.
    """
    __tablename__ = "team_summaries"

    id                = Column(Integer, primary_key=True)
    manager_id        = Column(Integer, ForeignKey("resources.id"), nullable=False)
    generated_at      = Column(DateTime, nullable=False)
    iso_week          = Column(Integer, nullable=False)
    iso_year          = Column(Integer, nullable=False)

    health_score      = Column(Float, default=0.0)
    utilization_score = Column(Float, default=0.0)
    coverage_score    = Column(Float, default=0.0)
    execution_score   = Column(Float, default=0.0)

    findings_json     = Column(JSON, nullable=True)
    summary_text      = Column(Text, nullable=True)
    llm_model         = Column(String, nullable=True, default="offline")

    manager = relationship("Resource", foreign_keys=[manager_id])


class User(Base):
    """
    Application user — linked to a Resource row for identity (name, avatar,
    title etc.) but those are optional. admin/admin is always seeded on first
    run so there's always a way in.

    Roles: engineer -> project_manager -> manager -> admin (ascending privilege).
    Default is engineer — lowest access, safest default.
    """
    __tablename__ = "users"

    id              = Column(Integer, primary_key=True)
    username        = Column(String, unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=False)
    role            = Column(String, nullable=False, default="engineer")
    resource_id     = Column(Integer, ForeignKey("resources.id"), nullable=True)
    is_active       = Column(Boolean, default=True)
    created_at      = Column(DateTime, server_default=func.now())

    resource = relationship("Resource", foreign_keys=[resource_id])
