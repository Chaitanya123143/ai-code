# API Documentation

Base URL (local/container): `http://localhost:8000`
Interactive OpenAPI docs: `http://localhost:8000/docs`
ReDoc: `http://localhost:8000/redoc`

All endpoints live under the `/api/v1` prefix. Through nginx the frontend proxies
`/api/` to the backend, so the frontend URL is `http://localhost:8080/api/v1/...`.

## Health

### `GET /api/v1/health/`

Checks database connectivity.

**Response 200**

```json
{
  "status": "healthy",
  "service": "AI Code Platform Backend",
  "version": "1.0.0",
  "database": "ok"
}
```

If the database is unreachable, `status` becomes `degraded` and `database`
becomes `unavailable` (still HTTP 200).

---

## Generate

### `GET /api/v1/generate/task-types`

Lists supported task types grouped by routing complexity.

**Response 200**

```json
{
  "simple": ["boilerplate", "comments", "documentation", "unit-tests", "explain", "simple"],
  "complex": ["architecture", "security", "optimization", "bug-fixing", "review", "refactor"]
}
```

### `POST /api/v1/generate/`

Generates code from a natural-language prompt. Routing: simple tasks → Groq,
complex tasks → Gemini.

**Request body**

```json
{
  "prompt": "Write a Python function that fetches a URL and retries on failure",
  "language": "python",
  "task_type": "boilerplate"
}
```

| Field | Type | Constraints | Default |
| --- | --- | --- | --- |
| `prompt` | string | 1–10,000 chars, required | — |
| `language` | string | `python` or `javascript` | `python` |
| `task_type` | string | 1–50 chars, required | — |

**Response 200**

```json
{
  "code": "import requests\n\nURL = ...\n\ndef fetch_with_retry(url):\n    ...",
  "explanation": "This function ...",
  "routed_model": "llama-3.3-70b-versatile",
  "history_id": "0f9e2c3a-..."
}
```

**Error responses**

| Status | Condition |
| --- | --- |
| `422` | Validation failure |
| `503` | Provider timeout, rate limit, or missing API key |

---

## Analyze

### `POST /api/v1/analyze/`

Analyzes submitted code with static-analysis tools (pylint for Python, ESLint for
JavaScript) plus an LLM security/best-practice review. The review is attempted on
**Gemini** first and fails over exactly once to **Groq** if Gemini fails. Static
analysis is always returned, even when both providers are unavailable.

**Request body**

```json
{
  "code": "import os\nprint(os.getcwd())",
  "language": "python",
  "include_security": true
}
```

| Field | Type | Constraints | Default |
| --- | --- | --- | --- |
| `code` | string | 1–100,000 chars, required | — |
| `language` | string | `python` or `javascript` | `python` |
| `include_security` | boolean | — | `false` |

**Response 200 — review served by the primary provider (Gemini)**

```json
{
  "static_analysis": [
    {
      "tool": "pylint",
      "issues": [
        {
          "source": "pylint",
          "severity": "warning",
          "line": 1,
          "column": 0,
          "message": "Unused import os",
          "symbol": "unused-import"
        }
      ],
      "issue_count": 1,
      "summary": "1 issue found"
    }
  ],
  "llm_feedback": "## Security & Best Practices\n- ...",
  "ai_review_available": true,
  "ai_review_error": null,
  "routed_model": "gemini-flash-latest",
  "primary_provider": "gemini",
  "fallback_provider": "groq",
  "provider_used": "gemini",
  "fallback_triggered": false,
  "llm_error": null,
  "history_id": "b7f1d98e-..."
}
```

**Response 200 — Gemini failed, review served by the fallback (Groq)**

```json
{
  "ai_review_available": true,
  "ai_review_error": null,
  "routed_model": "gemini-flash-latest",
  "primary_provider": "gemini",
  "fallback_provider": "groq",
  "provider_used": "groq",
  "fallback_triggered": true,
  "llm_error": "gemini rate limit hit: 429 RESOURCE_EXHAUSTED ...",
  "history_id": "b7f1d98e-..."
}
```

**Response 200 — both providers failed (degraded but not an HTTP error)**

```json
{
  "static_analysis": [ { "tool": "pylint", "issues": [], "issue_count": 0, "summary": "No issues found" } ],
  "llm_feedback": "AI Review unavailable.\n\nReason:\n429 RESOURCE_EXHAUSTED ...",
  "ai_review_available": false,
  "ai_review_error": "429 RESOURCE_EXHAUSTED: daily quota exhausted ...",
  "routed_model": "gemini-flash-latest",
  "primary_provider": "gemini",
  "fallback_provider": "groq",
  "provider_used": null,
  "fallback_triggered": true,
  "llm_error": "429 RESOURCE_EXHAUSTED: daily quota exhausted ...",
  "history_id": "b7f1d98e-..."
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `static_analysis` | array | pylint/ESLint results (always present) |
| `llm_feedback` | string | review markdown, or an "unavailable" message with the reason |
| `ai_review_available` | boolean | whether a review was produced |
| `ai_review_error` | string \| null | real reason when the review is unavailable |
| `routed_model` | string | model the router selected (primary provider) |
| `primary_provider` | string | provider tried first |
| `fallback_provider` | string | provider tried second |
| `provider_used` | string \| null | provider that actually served the review |
| `fallback_triggered` | boolean | whether the fallback path ran |
| `llm_error` | string \| null | real provider error from the failed call(s) |
| `history_id` | string | stored history record id |

**Error responses**

| Status | Condition |
| --- | --- |
| `422` | Validation failure |

The analyze endpoint always returns HTTP 200 for reachable inputs; an LLM outage
is reported through `ai_review_available`, `ai_review_error`, and `llm_error`
rather than an HTTP error status.

---

## History

### `GET /api/v1/history/`

Paginated list of stored generations and analyses (newest first).

**Query parameters**

| Name | Type | Constraints | Default |
| --- | --- | --- | --- |
| `limit` | integer | 1–200 | 50 |
| `offset` | integer | ≥ 0 | 0 |

**Response 200**

```json
{
  "items": [
    {
      "id": "0f9e2c3a-...",
      "endpoint_used": "generate",
      "language": "python",
      "task_type": "boilerplate",
      "user_input": "Write a Python function that ...",
      "model_routed_to": "llama-3.3-70b-versatile",
      "primary_provider": null,
      "fallback_provider": null,
      "provider_used": null,
      "fallback_triggered": false,
      "llm_error": null,
      "response_payload": { "code": "...", "explanation": "..." },
      "created_at": "2026-08-01T12:00:00"
    }
  ],
  "total": 42
}
```

For analyze records the failover columns are populated: `primary_provider`,
`fallback_provider`, `provider_used`, `fallback_triggered`, and `llm_error`
(see the [Analyze](#analyze) section for semantics).

### `GET /api/v1/history/{history_id}`

Returns a single history record.

**Response 200** — same shape as an item above.
**Response 404** — `{"detail": "History record not found"}`

### `DELETE /api/v1/history/{history_id}`

Deletes a history record.

**Response 204** — no body.
**Response 404** — `{"detail": "History record not found"}`

---

## Error Format

Standard FastAPI error format:

```json
{ "detail": "message" }
```

Provider outage responses:

```json
{ "error": "LLM provider unavailable", "detail": "..." }
```
