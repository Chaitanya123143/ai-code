# AI Code Generation and Analysis Platform

A full-stack AI assistant for generating and analyzing code, built as a lightweight
alternative to tools like Cursor or GitHub Copilot.

- **Backend**: FastAPI + SQLAlchemy + PostgreSQL + Alembic, with clean/hexagonal
  architecture and an intelligent LLM router.
- **Frontend**: React 19 + TypeScript + Vite 8 (Rolldown) + Tailwind CSS v4 +
  Monaco Editor.
- **Infra**: Docker Compose orchestrating `postgres`, `backend`, `frontend`, and
  `pgadmin` with health checks and migration-on-boot.

## Features

- **Generate code** from a natural-language prompt across multiple task types
  (boilerplate, comments, documentation, unit tests, architecture, security,
  optimization, bug fixing, review, refactor, explain).
- **Analyze code** with real static-analysis tools:
  - Python → **pylint**
  - JavaScript → **ESLint**
  - Plus an LLM-based security and best-practice review.
- **Smart model routing**: simple tasks go to Groq (Llama 3), complex tasks go to
  Google Gemini. Analysis reviews always use Gemini. See
  `backend/app/router/llm_router.py`.
- **Provider failover for analysis**: the AI review is attempted on Gemini first;
  if it fails (quota, timeout, outage, auth) the request fails over exactly once
  to Groq. The review is never silently dropped — if both providers fail the
  endpoint still returns HTTP 200 with the static analysis plus the real reason.
- **Prompt management**: all prompts live in YAML under `backend/app/prompts/`
  and are rendered with variable substitution — no hardcoded prompt strings.
- **Full request history** stored in PostgreSQL (list, detail, delete), exposed
  to the UI in the History page.
- **Resilient providers**: configurable timeouts, retries with backoff, and
  structured error mapping (503 on provider outage, 502 on bad responses).
- **Monaco editor** with syntax highlighting for Python and JavaScript.

## Project Structure

```
ai-code-platform/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # HTTP routes (generate, analyze, history, health)
│   │   ├── schemas/         # Pydantic request/response models
│   │   ├── services/        # Business logic (generate, analyze, history)
│   │   ├── repositories/    # Persistence (history repository)
│   │   ├── providers/       # LLM providers (Groq, Gemini) with retry/timeout
│   │   ├── router/          # LLM routing by task complexity + analysis failover
│   │   ├── analysis/        # pylint + ESLint static-analysis runners
│   │   ├── prompts/         # YAML prompt templates
│   │   ├── models/          # SQLAlchemy models
│   │   ├── database/        # Session, engine, Base, init
│   │   └── core/            # Config, logging
│   ├── migrations/          # Alembic migrations
│   ├── eslint_runner/       # ESLint runner (Node + eslint)
│   ├── tests/               # pytest suite
│   ├── Dockerfile
│   └── entrypoint.sh        # migrates then starts uvicorn
├── frontend/
│   ├── src/
│   │   ├── pages/           # Workspace, History
│   │   ├── components/      # Editor, selectors, result panel, toasts, ...
│   │   ├── services/        # Axios API clients
│   │   ├── hooks/           # useToast
│   │   ├── lib/             # Monaco setup, helpers, toast context
│   │   ├── types/           # Shared TS types
│   │   └── test/            # Vitest suite
│   ├── Dockerfile           # multi-stage: build → nginx
│   ├── nginx.conf           # serves SPA + proxies /api to backend
│   └── vite.config.ts
├── docker-compose.yml
└── README.md
```

## Prerequisites

- Docker + Docker Compose (for the containerized path)
- Optional local dev: Python 3.11+, Node 20+ (or 24+), npm

## Configuration

Copy the backend example and fill in your provider keys:

```bash
cp backend/.env.example backend/.env
```

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/ai_code_platform` | SQLAlchemy connection string (Docker overrides it with the in-network URL) |
| `GROQ_API_KEY` | *(empty)* | Groq key (simple/routing tasks) |
| `GEMINI_API_KEY` | *(empty)* | Google Gemini key (complex tasks + analysis review) |
| `LLM_TIMEOUT_SECONDS` | `30` | Provider timeout |
| `LLM_MAX_RETRIES` | `2` | Provider retry count |
| `LLM_RETRY_BACKOFF` | `1.5` | Retry backoff factor |
| `CORS_ORIGINS` | JSON list | Allowed frontend origins |
| `LOG_LEVEL` | `INFO` | Logging level |

## Running with Docker (recommended)

```bash
# 1. Create backend/.env from the example and fill in your API keys.
#    Docker Compose passes backend/.env straight into the container via `env_file`,
#    so no other .env file is needed.
cp backend/.env.example backend/.env

# 2. Build and start everything (postgres → backend → frontend → pgadmin)
docker compose up --build -d

# 3. Open the app
#    Frontend : http://localhost:8080
#    API docs : http://localhost:8000/docs
#    pgAdmin  : http://localhost:5050  (admin@admin.com / admin)

# 4. Watch logs / tear down
docker compose logs -f
docker compose down
docker compose down -v   # also remove the database volume
```

Compose sets `DATABASE_URL` itself, so the only thing you must provide for a
fully working stack is a valid `GROQ_API_KEY` and/or `GEMINI_API_KEY` in
`backend/.env`.

## Local development

Backend:

```bash
cd backend
python -m venv venv
venv\Scripts\activate            # Windows
pip install -r requirements.txt -r requirements-dev.txt
pip install -e .                # only if you want editable installs
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev                      # http://localhost:5173 (proxies /api → :8000)
```

## Testing

```bash
# Backend (pytest + coverage)
cd backend
python -m pytest -q --cov=app

# Frontend (Vitest)
cd frontend
npm test

# Lint
cd frontend && npm run lint
cd backend && python -m pylint app
```

## API Overview

Interactive docs at `http://localhost:8000/docs`.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/v1/generate/` | Generate code from a prompt |
| `GET` | `/api/v1/generate/task-types` | List supported task types |
| `POST` | `/api/v1/analyze/` | Analyze code (pylint/ESLint + LLM review) |
| `GET` | `/api/v1/history/` | List history (pagination) |
| `GET` | `/api/v1/history/{id}` | Get a history record |
| `DELETE` | `/api/v1/history/{id}` | Delete a history record |
| `GET` | `/api/v1/health/` | Health + DB status |

Full request/response details: see [API.md](API.md) and
[Architecture.md](Architecture.md).

## Future Improvements

- Streaming responses for generation.
- More languages (Java, Go, C#) with additional linters.
- Authentication and per-user history.
- Persistent prompt versioning.
