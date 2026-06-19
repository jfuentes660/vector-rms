# Vector RMS — Backlog

Last updated: 2026-06-19

Items are grouped by theme. Anything marked **[deferred]** was consciously
punted during the main build — noted here so it doesn't get forgotten.

---

## Bugs / Known Issues

- `TaskDetailModal` now slides in from the right but content was designed for
  a centered modal — some padding/spacing feels slightly off at the bottom.
  Minor cosmetic fix.

- `allocation_pct` on assignments is recomputed from fill cells on save, but
  the "Assigned Engineers" right panel in ProgramDetail doesn't refresh until
  you navigate away and back. Could auto-reload `assignments` after save.

- `REFERENCE_DATE` in `logic.py` is hardcoded to `2026-06-13`. This needs
  to become `date.today()` before any live deployment.

---

## Features

### High priority

- **Deployment scripts** — `build/local-exe/` PyInstaller spec and
  `build/docker/` Dockerfiles. Structure is sketched in README, just
  needs the actual files written and tested.

- **ResourceSummary model** — intelligence.py currently uses a workaround
  (negative program_id in program_summaries) for per-resource caching.
  A proper `resource_summaries` table would be cleaner. Noted as TODO
  in intelligence.py.

- **CORS restriction** — currently `allow_origins=["*"]`. Should be set
  to the actual server hostname before going beyond a trusted LAN.

### Medium priority

- **ProgramDetail — 13 known bugs** from scrub pass (see session notes).
  Most critical: Bug 3 (defaultValue on actual hours input — loses focus
  on every quickPatch) and Bug 8 (milestone data diverges between
  ProgramDetail and PlannerTab after edits).

- **Endpoints without named Pydantic schemas** — ResourceRecognition,
  ResourceGoal, ResourceRating, ResourceDemand, ProgramControlData,
  ProgramRisk all use raw dict payloads. Works but doesn't appear in
  `/docs` with proper types.

- **Stale `WBS_SPECS` naming** in seed_data.py — not a bug, just a
  confusing holdover name from the original WBS architecture. Should
  be renamed `PROGRAM_DEMAND_SPECS` or similar for clarity.

- **JIRA integration** — replace placeholder `performance_metrics()` stub
  in logic.py with a real feed: ticket throughput, cycle time, velocity
  per engineer. JIRA API client would slot in here.

- **`date.today()` for REFERENCE_DATE** — when going live, this needs
  to flip. Also need to review seeded milestone/task dates relative to
  real today so data still looks meaningful.

### Lower priority

- **TeamSummary caching** — TeamSummary model exists but the intelligence
  engine doesn't cache weekly team summaries yet (only generates on
  demand). Add the same weekly-cache pattern as ProgramSummary.

- **Export enhancements** — currently only CSV exports for assignments,
  demand profile, programs. PDF export of program report (summary card +
  milestones + risks) would be useful for program reviews.

- **Pagination** — Resources list loads all 22 engineers at once, fine now
  but if the org grows this should paginate.

---

## Infrastructure / Deployment

- **Docker deployment** (`build/docker/`) — Dockerfile.backend,
  Dockerfile.frontend, docker-compose.yml, .dockerignore, README-DOCKER.md.
  This is Phase 2 of the deployment plan (after local server is stable).

- **Windows Service via NSSM** — for local server deployment, wrap uvicorn
  in a Windows Service so it starts with the machine and doesn't need a
  terminal window. `build/local-exe/README-DEPLOY.md` should cover this.

- **SQLite → Postgres migration path** — SQLite is fine for the current
  team. If headcount goes above ~50 or concurrent editing becomes heavy,
  Postgres is the move. Only `database.py` changes; everything else stays.

- **Backup script** — simple daily `robocopy` or `xcopy` of `rms.db` to
  a dated backup file. Should be in `build/local-exe/`.

---

## [Deferred] — Intentional punts

- **Per-milestone owner field** — frontend form removed it in the MsFormP
  rewrite. Should add back as a free-text field.

- **Viewer role** — removed from the role system. If read-only stakeholder
  access is ever needed, add it back as level 0 below engineer.

- **CONTRIBUTING.md** — not needed for a single-maintainer internal tool right now.

- **GitHub Actions / CI** — deferred until Docker deployment is set up.

- **EVM auto-calculation** — CPI/SPI are manual entry in the Cost Profile tab.
  Could auto-compute from task actual/budgeted hours if data is reliable enough.
