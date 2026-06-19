# Vector RMS — Changelog

All notable changes to Vector RMS. Dates are approximate build milestones.

---

## v5.1 — 2026-06-19 (current)

### Added
- **Access Control page** — admin-only user management (create, edit, deactivate, delete users)
- **Workforce Intelligence panel** — org-level staffing strategy on Resources list page; analyzes headcount, capacity utilization, pipeline program demand, skill gaps, single points of failure, site concentration
- **Resource Intelligence panel** — per-engineer AI analysis on Resource Profile page (utilization, skills, execution, career dimensions)
- **Task slide-in panel** — task detail + comment log slides in from right edge instead of centered modal
- **Monthly fill rate Load button** — explicit Load button in demand table fill rows (was onBlur only before)
- **FTE → allocation % conversion** — fill cells auto-compute `allocation_pct` on save (avg monthly FTE × 40 ÷ capacity)
- **Dashboard ↔ Program Details sync** — both now use `fill_cells` when available, fall back to `allocation_pct` estimate

### Fixed
- `User.role` default was `"viewer"` (a removed role) — fixed to `"engineer"`
- Unused `import json` in intelligence.py
- Dead `classify_coverage()` function in logic.py (WBS-era remnant)
- Broken import syntax in MyTasks.jsx (`  , Brain }` — would have crashed page on load)
- Intelligence panel in MyTasks was calling `/programs/null/intelligence` — replaced with WorkforceIntelligencePanel for managers
- 45 unused named imports cleaned across 14 files
- 2 orphaned files deleted (`_PlannerTab.jsx`, `_DemandTab_new.jsx`, `Assignments.jsx`)

### Changed
- RBAC finalized: `viewer` role removed, `manager` role added above `project_manager`
- Sidebar and route guards updated for 4-role model
- Comments casualized across all files, J. Fuentes header block added to every source file

---

## v5.0 — 2026-06-18

### Added
- **Full RBAC system** — JWT auth, 4 roles, route guards, sidebar filtering
- **Access Control page** (admin only)
- **My Tasks page** — engineer task view + manager action items
- **Intelligence panels** — program, team, resource, workforce levels
- **Demand profile collapse/expand** — fill rows hidden by default, expand per row or all at once
- **Schedule fidelity chart** — milestone-based, calendar x-axis, CAT filter, milestone dots

### Fixed
- Resource fill rows not appearing in demand table
- `delete p.scheduled_date` bug in milestone create/edit
- `resourceRows.__all__` phantom key bug — refactored to flat `resourceFillRows` array
- Planner Gantt sticky frozen columns + horizontal scroll

---

## v4.0 — 2026-06-16

### Added
- Vector Intelligence engine — deterministic scoring + Ollama LLM integration
- Program intelligence: Execution/Budget/Schedule/Resource dimensions
- Team intelligence: Utilization/Coverage/Execution dimensions
- Collapsible Gantt planner with zoom controls
- Monthly resource demand table with FTE entry
- Task detail modal with comments tab
- Milestone CAT-1/2/3 hierarchy in Planner

---

## v3.0 — 2026-06-15

### Added
- Full program detail page (4 tabs: Demand Profile, Planner, Cost Profile, Risks/Opps)
- Resource profile page (skills, allocations, goals, ratings, recognitions)
- Teams page with team load visualization
- Insights page with skill gap analysis

---

## v2.0 — 2026-06-14

### Added
- FastAPI backend with SQLite
- SQLAlchemy models for full data model
- Seeded Honeywell Datalink / CMF team data (22 engineers, 4 programs)
- React/Vite frontend with Tailwind CSS
- Dashboard with KPI cards and allocation charts
- Programs list and Resources list

---

## v1.0 — 2026-06-13 (initial)

- Project scaffolding, basic data model
- WBS-based demand structure (later removed in v3.0)
