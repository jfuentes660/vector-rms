# ─────────────────────────────────────────────────────────
# Vector RMS — schemas.py
# Author: J. Fuentes
# Created: 2026-06-14
# Last updated: 2026-06-19
# v5.1
#
# Pydantic schemas for request validation and response shaping.
# Pattern: XxxCreate (POST body), XxxUpdate (PATCH body, all optional),
# XxxOut (response). Some models (Risks, ControlData, etc.) use raw
# dicts at the endpoint level and don't have full Out schemas yet.
# ─────────────────────────────────────────────────────────

from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict


# ── Skills ────────────────────────────────────────────────────────────────────

class SkillOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    category: str

class SkillCreate(BaseModel):
    name: str
    category: str

class SkillUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None


# ── Engineering Rates (types) ─────────────────────────────────────────────────

class EngineeringRateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    cost_per_hour: float
    description: Optional[str] = None

class EngineeringRateCreate(BaseModel):
    name: str
    cost_per_hour: float
    description: Optional[str] = None

class EngineeringRateUpdate(BaseModel):
    name: Optional[str] = None
    cost_per_hour: Optional[float] = None
    description: Optional[str] = None


# ── Resource sub-objects ──────────────────────────────────────────────────────

class ResourceSkillUpsert(BaseModel):
    skill_id: int
    proficiency: int  # 1-5

class RecognitionCreate(BaseModel):
    category: str
    title: str
    detail: Optional[str] = None
    awarded_by: Optional[str] = None
    awarded_date: Optional[date] = None

class RecognitionUpdate(BaseModel):
    category: Optional[str] = None
    title: Optional[str] = None
    detail: Optional[str] = None
    awarded_by: Optional[str] = None
    awarded_date: Optional[date] = None

class GoalCreate(BaseModel):
    title: str
    description: Optional[str] = None
    target_date: Optional[date] = None
    status: str = "Not Started"
    pct_complete: float = 0.0
    weight: float = 25.0
    score: Optional[float] = None

class GoalUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    target_date: Optional[date] = None
    status: Optional[str] = None
    pct_complete: Optional[float] = None
    weight: Optional[float] = None
    score: Optional[float] = None

class RatingCreate(BaseModel):
    rater_name: str
    rating_type: str = "manager"
    period: str
    technical_score: Optional[float] = None
    delivery_score: Optional[float] = None
    collaboration_score: Optional[float] = None
    leadership_score: Optional[float] = None
    innovation_score: Optional[float] = None
    composite_score: Optional[float] = None
    notes: Optional[str] = None

class RatingUpdate(BaseModel):
    technical_score: Optional[float] = None
    delivery_score: Optional[float] = None
    collaboration_score: Optional[float] = None
    leadership_score: Optional[float] = None
    innovation_score: Optional[float] = None
    composite_score: Optional[float] = None
    notes: Optional[str] = None


# ── Resource ──────────────────────────────────────────────────────────────────

class ResourceCreate(BaseModel):
    name: str
    title: str
    email: str = ""
    department: str = ""
    location: str = ""
    years_experience: float = 0.0
    manager_id: Optional[int] = None
    weekly_capacity_hrs: float = 40.0
    initials: str = ""
    color: str = "#6B7686"

class ResourceUpdate(BaseModel):
    name: Optional[str] = None
    title: Optional[str] = None
    email: Optional[str] = None
    department: Optional[str] = None
    location: Optional[str] = None
    years_experience: Optional[float] = None
    manager_id: Optional[int] = None
    weekly_capacity_hrs: Optional[float] = None


# ── Programs ──────────────────────────────────────────────────────────────────

# ProgramSummary is used both as a schema name AND a model name — the schema
# is for API responses, the model is the DB table for weekly intelligence
# snapshots. They don't conflict because FastAPI uses the schema version
# in response_model annotations and SQLAlchemy uses the model class directly.
class ProgramSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    keycode: Optional[str] = None
    name: str
    description: str
    status: str
    health: str
    start_date: date
    end_date: date
    budget: float
    pm_name: str
    pe_name: Optional[str] = None
    pct_complete: float
    team_size: int
    extra_data: Dict[str, Any] = {}

class ProgramCreate(BaseModel):
    code: str
    keycode: Optional[str] = None
    name: str
    description: str = ""
    status: str = "Planning"
    health: str = "green"
    start_date: date
    end_date: date
    budget: float = 0.0
    capital: Optional[float] = None
    pm_name: str = ""
    pe_name: Optional[str] = None
    milestone_margin_days: int = 10

class ProgramUpdate(BaseModel):
    code: Optional[str] = None
    keycode: Optional[str] = None
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    health: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    budget: Optional[float] = None
    capital: Optional[float] = None
    pm_name: Optional[str] = None
    pe_name: Optional[str] = None
    milestone_margin_days: Optional[int] = None


# ── Milestones ────────────────────────────────────────────────────────────────

class MilestoneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    program_id: int
    parent_id: Optional[int] = None
    name: str
    description: Optional[str] = None
    category: int
    baseline_date: date
    margin_days: int = 10
    scheduled_date: date
    status: str
    budget_forecast: float = 0.0
    pct_complete_actual: float = 0.0
    budget_actual: float = 0.0

class MilestoneCreate(BaseModel):
    parent_id: Optional[int] = None
    name: str
    description: Optional[str] = None
    category: int = 2
    baseline_date: date
    margin_days: int = 10
    status: str = "Planned"
    budget_forecast: float = 0.0
    pct_complete_actual: float = 0.0
    budget_actual: float = 0.0

class MilestoneUpdate(BaseModel):
    parent_id: Optional[int] = None
    name: Optional[str] = None
    description: Optional[str] = None
    category: Optional[int] = None
    baseline_date: Optional[date] = None
    margin_days: Optional[int] = None
    scheduled_date: Optional[date] = None
    status: Optional[str] = None
    budget_forecast: Optional[float] = None
    pct_complete_actual: Optional[float] = None
    budget_actual: Optional[float] = None


# ── Control Data (EV metrics) ─────────────────────────────────────────────────

class ControlDataUpdate(BaseModel):
    # all optional so the PM can update just what they know
    bac: Optional[float] = None;   bac_source: Optional[str] = None
    bcws: Optional[float] = None;  bcws_source: Optional[str] = None
    bcwp: Optional[float] = None;  bcwp_source: Optional[str] = None
    acwp: Optional[float] = None;  acwp_source: Optional[str] = None
    eac: Optional[float] = None;   eac_source: Optional[str] = None
    etc: Optional[float] = None;   etc_source: Optional[str] = None
    pct_complete: Optional[float] = None
    pct_complete_source: Optional[str] = None
    baseline_end_date: Optional[date] = None
    forecast_end_date: Optional[date] = None
    extra_metrics: Optional[Dict[str, Any]] = None
    last_synced_at: Optional[str] = None


# ── Assignments ───────────────────────────────────────────────────────────────

class AssignmentCreate(BaseModel):
    resource_id: int
    program_id: Optional[int] = None
    skill_id: Optional[int] = None
    allocation_pct: float
    role: str
    start_date: date
    end_date: date

class AssignmentUpdate(BaseModel):
    allocation_pct: Optional[float] = None
    role: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    extra_data: Optional[Dict[str, Any]] = None  # used to save fill_cells

class AssignmentOut(BaseModel):
    id: int
    resource_id: int
    resource_name: str
    initials: str
    color: str
    program_id: Optional[int]
    program_code: Optional[str]
    program_name: Optional[str]
    skill_id: Optional[int]
    role: str
    allocation_pct: float
    start_date: date
    end_date: date
    resulting_allocation_pct: float
    overallocated: bool
    extra_data: Dict[str, Any] = {}


# ── Demand profile ────────────────────────────────────────────────────────────

class DemandCell(BaseModel):
    skill_id: int
    month_key: str    # "YYYY-MM"
    fte: float
    rate_id: Optional[int] = None

class DemandProfileUpsert(BaseModel):
    cells: List[DemandCell]


# ── Sites ─────────────────────────────────────────────────────────────────────

class SiteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    code: Optional[str] = None
    country: Optional[str] = None
    active: bool = True

class SiteCreate(BaseModel):
    name: str
    code: Optional[str] = None
    country: Optional[str] = None
    active: bool = True

class SiteUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    country: Optional[str] = None
    active: Optional[bool] = None


# ── Risks / Opportunities ─────────────────────────────────────────────────────

class RiskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    program_id: int
    risk_type: str
    title: str
    description: Optional[str] = None
    category: Optional[str] = None
    owner: Optional[str] = None
    likelihood: float
    impact_usd: Optional[float] = None
    factored_risk: Optional[float] = None
    color_score: Optional[str] = None
    mitigation: Optional[str] = None
    status: str
    identified_date: Optional[date] = None
    target_close_date: Optional[date] = None

class RiskCreate(BaseModel):
    risk_type: str = "risk"
    title: str
    description: Optional[str] = None
    category: Optional[str] = None
    owner: Optional[str] = None
    likelihood: float = 0.5
    impact_usd: Optional[float] = None
    mitigation: Optional[str] = None
    status: str = "Open"
    identified_date: Optional[date] = None
    target_close_date: Optional[date] = None

class RiskUpdate(BaseModel):
    risk_type: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    owner: Optional[str] = None
    likelihood: Optional[float] = None
    impact_usd: Optional[float] = None
    factored_risk: Optional[float] = None
    mitigation: Optional[str] = None
    status: Optional[str] = None
    identified_date: Optional[date] = None
    target_close_date: Optional[date] = None


# ── Tasks ─────────────────────────────────────────────────────────────────────

class TaskCreate(BaseModel):
    milestone_id:        int
    name:                str
    description:         Optional[str] = None
    discipline:          Optional[str] = None
    task_type:           Optional[str] = None
    priority:            str = "Normal"
    planned_start:       Optional[date] = None
    planned_finish:      Optional[date] = None
    forecast_finish:     Optional[date] = None
    actual_start:        Optional[date] = None
    actual_finish:       Optional[date] = None
    budgeted_hours:      float = 0.0
    actual_hours:        float = 0.0
    etc_hours:           Optional[float] = None
    status:              str = "Not Started"
    pct_complete:        float = 0.0
    assignee_id:         Optional[int] = None
    blocker_flag:        bool = False
    blocker_description: Optional[str] = None
    notes:               Optional[str] = None
    acceptance_criteria: Optional[str] = None
    charge_number:       Optional[str] = None

class TaskUpdate(BaseModel):
    name:                Optional[str] = None
    description:         Optional[str] = None
    discipline:          Optional[str] = None
    task_type:           Optional[str] = None
    priority:            Optional[str] = None
    planned_start:       Optional[date] = None
    planned_finish:      Optional[date] = None
    forecast_finish:     Optional[date] = None
    actual_start:        Optional[date] = None
    actual_finish:       Optional[date] = None
    budgeted_hours:      Optional[float] = None
    actual_hours:        Optional[float] = None
    etc_hours:           Optional[float] = None
    status:              Optional[str] = None
    pct_complete:        Optional[float] = None
    assignee_id:         Optional[int] = None
    blocker_flag:        Optional[bool] = None
    blocker_description: Optional[str] = None
    notes:               Optional[str] = None
    acceptance_criteria: Optional[str] = None
    charge_number:       Optional[str] = None

class TaskOut(BaseModel):
    id:                  int
    program_id:          int
    milestone_id:        int
    name:                str
    description:         Optional[str]
    discipline:          Optional[str]
    task_type:           Optional[str]
    priority:            str
    planned_start:       Optional[date]
    planned_finish:      Optional[date]
    forecast_finish:     Optional[date]
    actual_start:        Optional[date]
    actual_finish:       Optional[date]
    budgeted_hours:      float
    actual_hours:        float
    etc_hours:           Optional[float]
    eac_hours:           float           # actual + etc (falls back to budget if no etc)
    status:              str
    pct_complete:        float
    assignee_id:         Optional[int]
    assignee_name:       Optional[str]
    assignee_initials:   Optional[str]
    assignee_color:      Optional[str]
    blocker_flag:        bool
    blocker_description: Optional[str]
    notes:               Optional[str]
    acceptance_criteria: Optional[str]
    charge_number:       Optional[str]
    comments:            list = []

    class Config:
        from_attributes = True


# ── Task Comments ─────────────────────────────────────────────────────────────

class TaskCommentCreate(BaseModel):
    text:   str
    author: str = "User"

class TaskCommentOut(BaseModel):
    id:         int
    task_id:    int
    author:     str
    text:       str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ── Team Intelligence Summary ─────────────────────────────────────────────────

class TeamSummaryOut(BaseModel):
    id:                int
    manager_id:        int
    generated_at:      Optional[datetime] = None
    iso_week:          int
    iso_year:          int
    week_label:        Optional[str] = None
    health_score:      float
    utilization_score: float
    coverage_score:    float
    execution_score:   float
    findings_json:     Optional[dict] = None
    summary_text:      Optional[str] = None
    llm_model:         Optional[str] = None

    class Config:
        from_attributes = True
