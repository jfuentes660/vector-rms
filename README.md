# Vector RMS

Resource management system for the Honeywell Datalink / CMF engineering team.
Tracks 22 engineers across Phoenix, Brno, and Bangalore working on 4 avionics programs.

Built by J. Fuentes · v5.1 · 2026

---

## What it does

**Program management** — milestone Gantt planner (CAT-1/2/3 hierarchy), monthly resource demand table, schedule fidelity chart, risks/opps log, earned value metrics.

**Resource management** — engineer profiles with skills, allocation breakdown by program, fill rate entry, performance scores (goals, ratings, recognitions).

**Vector Intelligence** — AI-assisted analysis at four levels:
- Program health (execution, budget, schedule, resources)
- Team health (utilization, coverage, execution)
- Resource health (utilization, skills, execution, career)
- Workforce strategy (org capacity, pipeline demand, skill gaps, staffing recommendations)

All scoring is deterministic. Ollama (local LLM) writes prose summaries on top — if it's not running, a deterministic offline summary fills in.

**RBAC** — four roles: Admin, Manager/Director, Program Manager/Project Engineer, Engineer. Access Control page for admins to manage users.

---

## Stack

| Layer     | Tech                                         |
|-----------|----------------------------------------------|
| Backend   | Python 3.12, FastAPI, SQLAlchemy, SQLite      |
| Frontend  | React 18, Vite, Tailwind CSS, Recharts        |
| Auth      | JWT (python-jose), sha256_crypt (passlib)     |
| AI        | Ollama (qwen2.5:3b) — optional, local         |

SQLite is the right call for this team size (~22 engineers, mostly weekly writes). Swap `SQLALCHEMY_DATABASE_URL` in `database.py` and drop `connect_args` to move to Postgres if this ever needs to scale up.

---

## Project structure

```
vector-rms/
├── backend/
│   ├── requirements.txt
│   ├── run-backend.bat         ← Windows dev launcher
│   └── app/
│       ├── main.py             ← FastAPI app + all 94 endpoints
│       ├── models.py           ← SQLAlchemy ORM models
│       ├── schemas.py          ← Pydantic request/response schemas
│       ├── logic.py            ← allocation math, dashboard, insights
│       ├── intelligence.py     ← Vector Intelligence scoring engine
│       ├── auth.py             ← JWT + RBAC role guards
│       ├── seed_data.py        ← sample org + programs (idempotent)
│       └── database.py         ← SQLite engine + session
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── run-frontend.bat        ← Windows dev launcher
│   └── src/
│       ├── App.jsx             ← routes + role guards
│       ├── AuthContext.jsx     ← JWT state
│       ├── api.js              ← Axios + JWT interceptor
│       ├── theme.js            ← chart color tokens
│       ├── format.js           ← shared formatters
│       ├── components/
│       │   ├── Sidebar.jsx
│       │   ├── ui.jsx                        ← shared primitives
│       │   ├── ProgramForm.jsx
│       │   ├── IntelligencePanel.jsx         ← program intelligence drawer
│       │   ├── ResourceIntelligencePanel.jsx ← engineer intelligence drawer
│       │   ├── TeamIntelligence.jsx          ← inline team intelligence
│       │   └── WorkforceIntelligencePanel.jsx← org workforce intelligence
│       └── pages/
│           ├── Login.jsx
│           ├── Dashboard.jsx
│           ├── Programs.jsx
│           ├── ProgramDetail.jsx     ← largest file, 4 tabs
│           ├── Resources.jsx
│           ├── ResourceProfile.jsx
│           ├── Teams.jsx
│           ├── Insights.jsx
│           ├── MyTasks.jsx
│           ├── AccessControl.jsx
│           └── ImportExport.jsx
├── build/
│   ├── local-exe/              ← PyInstaller packaging (single .exe)
│   └── docker/                 ← Docker + docker-compose (IT migration)
├── start-vector.bat            ← double-click to start both servers (dev)
├── start.sh                    ← Linux/Mac equivalent
├── README.md
├── CHANGELOG.md
├── BACKLOG.md
└── .env.example
```

---

## Running locally (dev mode)

Needs Python 3.12+, Node 18+, and pip on your PATH.

**Backend** (Terminal 1):
```bat
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
First run creates `rms.db` and seeds it. API at `http://localhost:8000`, docs at `http://localhost:8000/docs`.

**Frontend** (Terminal 2):
```bat
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` to FastAPI.

Or just double-click `start-vector.bat` — it opens both terminals automatically.

**Ollama** (optional, for AI summaries):
```bat
ollama serve
ollama pull qwen2.5:3b
```
If Ollama isn't running the app works fine — intelligence scores are always computed, just the prose summaries fall back to deterministic text.

---

## Default credentials

| Username      | Password   | Role                      |
|---------------|------------|---------------------------|
| `admin`       | `admin`    | Admin (full access)       |
| `jake.hoffman`| `vector123`| Engineer                  |
| manager names | `vector123`| Manager or Project Manager|

**Change these before sharing the server with anyone.**

---

## Production / local server deployment

Build the frontend and serve everything from one FastAPI process:

```bat
cd frontend
npm run build

cd ../backend
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Engineers access `http://<server-ip>:8000` in their browser. SQLite lives at `backend/rms.db` — back it up regularly (it's just a file).

Set `VECTOR_SECRET_KEY` environment variable to a real random string before running on a shared server:
```bat
set VECTOR_SECRET_KEY=your-random-secret-here
```

See `build/local-exe/` for PyInstaller packaging and `build/docker/` for Docker deployment.

---

## Notes

- `REFERENCE_DATE` in `logic.py` is set to `2026-06-13` so seeded data looks active. Change to `date.today()` in a live deployment.
- CORS is currently open (`allow_origins=["*"]`). Restrict it when deploying beyond a trusted network.
- sha256_crypt is used instead of bcrypt because bcrypt's native bindings hit Windows Defender file-lock issues during pip install. sha256_crypt is pure Python, no native deps.
- Allocation thresholds: >100% = red, 85–100% = amber, <85% = green.
