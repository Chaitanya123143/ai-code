# Architecture

This document describes the architecture of the AI Code Generation and Analysis
Platform, following clean architecture principles: clear separation between
HTTP concerns, business logic, providers, and persistence.

## High-Level Overview

```
┌────────────────────────┐      /api (proxy)      ┌────────────────────────────┐
│  Frontend (React SPA)  │ ─────────────────────► │  Backend (FastAPI)         │
│  nginx :8080           │                        │  uvicorn :8000             │
└────────────────────────┘                        └───────────┬────────────────┘
                                                              │
                                                ┌─────────────▼──────────────┐
                                                │  SQLAlchemy / PostgreSQL    │
                                                │  (Alembic migrations)       │
                                                └────────────────────────────┘

                          ┌────────────────────────────────────────────┐
                          │  LLM Providers (external)                  │
                          │   Groq (Llama 3)  ·  Google Gemini         │
                          └────────────────────────────────────────────┘
```

## Layers (Backend)

### 1. HTTP layer — `app/api/v1/`
Thin route handlers that parse requests, delegate to services via dependency
injection, and return response models.

- `generate.py` — `POST /api/v1/generate/`, `GET /api/v1/generate/task-types`
- `analyze.py` — `POST /api/v1/analyze/`
- `history.py` — history CRUD
- `health.py` — `/api/v1/health/` (checks DB with `SELECT 1`)
- `dependencies.py` — constructs service objects with their dependencies

### 2. Schema layer — `app/schemas/`
Pydantic models (`GenerateRequest/Response`, `AnalyzeRequest/Response`,
`StaticIssue`, `StaticAnalysis`, `HistoryOut`, `HistoryList`). These define the
public API contract and validate input (length bounds, language literals).

### 3. Service layer — `app/services/`
Encapsulates business logic:

- **`generate_service.py`** — renders a prompt, routes to the right provider,
  persists the result, returns code + explanation.
- **`analyze_service.py`** — runs static analysis (pylint/ESLint), runs an LLM
  security/best-practice review with provider failover (Gemini → Groq), persists
  the result including failover metadata.
- **`history_service.py`** — pagination and CRUD over history records.

### 4. Repository layer — `app/repositories/`
- **`history_repository.py`** — all SQLAlchemy persistence for the `history`
  table. Services never touch the ORM directly.

### 5. Provider layer — `app/providers/`
Abstractions over external LLM APIs:

- `base.py` — `LLMProvider` protocol + common helper for extracting code blocks.
- `groq_provider.py`, `gemini_provider.py` — concrete clients with timeout,
  retries with exponential backoff, and structured error types
  (`ProviderTimeoutError`, `RateLimitError`, `ProviderUnavailableError`,
  `ProviderNotConfiguredError`).
- `exceptions.py` — error hierarchy.

### 6. Routing layer — `app/router/llm_router.py`
Decides which provider handles a task:

- **Simple tasks** (boilerplate, comments, documentation, unit-tests, explain,
  simple) → **Groq** (`llama-3.3-70b-versatile`).
- **Complex tasks** (architecture, security, optimization, bug-fixing, review,
  refactor) → **Gemini** (`gemini-flash-latest`).
- Analysis review is always routed to **Gemini** (the primary provider), with
  **Groq** as the fallback.

### 7. Provider failover (analysis only)

The analyze pipeline never loses a review to a single provider outage:

1. The review is attempted on the **primary** provider (Gemini).
2. On any `ProviderError` (rate limit, timeout, connection/auth, server error,
   not configured) the service logs the failure + latency and retries exactly
   once on the **fallback** provider (Groq).
3. If the fallback succeeds, the response reports `fallback_triggered: true`,
   `provider_used: groq`, and `llm_error` carrying the primary provider's real
   reason.
4. If both providers fail, the endpoint still returns HTTP 200 with static
   analysis, `ai_review_available: false`, and the final reason.

This lives entirely in `app/services/analyze_service.py`
(`_llm_review_safe` / `_attempt_review`); the Generate pipeline and
`route_for_analysis()` are untouched.

### 8. Analysis layer — `app/analysis/`
Runs real static-analysis tools in subprocesses against temp files:

- `pylint_runner.py` — runs `pylint --output-format=json` for Python.
- `eslint_runner.py` — runs ESLint through a Node helper
  (`backend/eslint_runner/run_eslint.js`) for JavaScript.
- `base.py` — shared temp-file creation/cleanup and result models.

### 9. Prompts — `app/prompts/`
YAML files (`generate.yaml`, `review.yaml`, `security.yaml`) loaded by
`prompt_manager.py`, which supports `$VARIABLE` substitution. Prompts are data,
not code.

### 10. Core — `app/core/`
- `config.py` — environment-driven settings (Pydantic Settings).
- `logging.py` — structured logging setup.

### 11. Database — `app/database/` + `migrations/`
- `session.py` — engine + session factory + `get_db` dependency.
- `base.py` — SQLAlchemy `DeclarativeBase`.
- `init_db.py` — optional `create_all` path used by tests.
- Alembic migrations under `backend/migrations/` are the source of truth for
  schema changes in production (`alembic upgrade head` runs on container boot).

## History Persistence

Every generation and analysis is stored in the `history` table:

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid (string) | primary key |
| `endpoint_used` | string | `generate` or `analyze` |
| `language` | string | python / javascript |
| `task_type` | string | task type (generate only) |
| `user_input` | text | original prompt/code |
| `model_routed_to` | string | provider/model that handled it |
| `primary_provider` | string | provider tried first (analyze) |
| `fallback_provider` | string | provider tried second (analyze) |
| `provider_used` | string | provider that actually served the review |
| `fallback_triggered` | boolean | whether the fallback path was exercised |
| `llm_error` | text | real provider error when a call failed |
| `response_payload` | json | full API response |
| `created_at` | datetime | creation timestamp |

## Frontend Architecture

React SPA with a component-per-concern layout:

- `services/` — Axios clients (`api.ts` base instance, `code.ts`, `history.ts`).
- `pages/Workspace.tsx` — main generation + analysis UI with Monaco editor,
  language/task selectors, prompt input, and result panels.
- `pages/History.tsx` — paginated history list with expandable results and delete.
- `lib/monaco.ts` — Monaco editor worker setup (editor + language workers).
- `lib/toast-context.ts`, `components/ToastProvider.tsx`, `hooks/useToast.ts` —
  toast notification system.
- `vite.config.ts` — dev proxy `/api` → `http://localhost:8000`.

## Error Handling Strategy

| Condition | HTTP status | Body |
| --- | --- | --- |
| Generate: provider timeout / rate limit / not configured | `503` | `{"error": "LLM provider unavailable", "detail": ...}` |
| Generate: malformed provider response | `502` | `{"error": "LLM provider error", "detail": ...}` |
| Analyze: LLM unavailable | `200` | `ai_review_available: false` + real reason in `ai_review_error` (static analysis always returned) |
| History record not found | `404` | `{"detail": "History record not found"}` |
| Validation failure | `422` | FastAPI default |

The analyze endpoint never propagates an LLM failure as an HTTP error: it fails
over to the fallback provider first and, only when both providers fail, degrades
to HTTP 200 with static analysis and a clear reason.

Frontend surfaces these as dismissible toasts.

## Container Topology (docker-compose)

1. **postgres** — PostgreSQL 16, volume `postgres_data`, healthcheck
   `pg_isready`.
2. **backend** — FastAPI + uvicorn, runs Alembic migrations on boot, healthcheck
   against `/api/v1/health/`, starts only after postgres is healthy.
3. **frontend** — nginx serving the built SPA, proxies `/api` to `backend:8000`,
   starts only after backend is healthy.
4. **pgadmin** — optional DB admin UI on port 5050.
