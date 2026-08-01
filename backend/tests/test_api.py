def test_health_endpoint(client):
    response = client.get("/api/v1/health/")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "healthy"
    assert body["database"] == "ok"


def test_root_endpoint(client):
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["message"] == "AI Code Platform Backend"


def test_generate_simple_task_routes_to_groq(client):
    response = client.post(
        "/api/v1/generate/",
        json={
            "prompt": "write a hello world",
            "language": "python",
            "task_type": "boilerplate",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["routed_model"] == "llama-3.3-70b-versatile"
    assert "hello" in body["code"]
    assert body["history_id"]


def test_generate_complex_task_routes_to_gemini(client):
    response = client.post(
        "/api/v1/generate/",
        json={
            "prompt": "design an auth flow",
            "language": "python",
            "task_type": "architecture",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["routed_model"] == "gemini-flash-latest"
    assert "complex" in body["code"]


def test_generate_validates_payload(client):
    response = client.post(
        "/api/v1/generate/",
        json={"prompt": "", "language": "python", "task_type": "boilerplate"},
    )
    assert response.status_code == 422


def test_analyze_python_runs_pylint_and_review(analysis_client):
    response = analysis_client.post(
        "/api/v1/analyze/",
        json={
            "code": "import os\nprint('hi')\n",
            "language": "python",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["routed_model"] == "gemini-flash-latest"
    assert isinstance(body["static_analysis"], list)
    assert body["static_analysis"][0]["tool"] == "pylint"
    assert "Review" in body["llm_feedback"]
    assert body["history_id"]


def test_analyze_with_security_review(analysis_client):
    response = analysis_client.post(
        "/api/v1/analyze/",
        json={
            "code": "import os\nprint('hi')\n",
            "language": "python",
            "include_security": True,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert "Security Review" in body["llm_feedback"]


def test_analyze_degrades_gracefully_when_llm_unavailable(degraded_client):
    """LLM quota exhaustion must not 503 the analyze endpoint.

    Static analysis is still returned, HTTP is 200, and the response
    reports ``ai_review_available: false`` with the real reason.
    """
    response = degraded_client.post(
        "/api/v1/analyze/",
        json={
            "code": "import os\nprint('hi')\n",
            "language": "python",
        },
    )
    assert response.status_code == 200
    body = response.json()

    assert isinstance(body["static_analysis"], list)
    assert body["static_analysis"][0]["tool"] == "pylint"
    assert body["static_analysis"][0]["issue_count"] >= 0

    assert body["ai_review_available"] is False
    assert body["ai_review_error"]
    assert "quota" in body["ai_review_error"].lower()
    assert "unavailable" in body["llm_feedback"].lower()

    assert body["routed_model"]
    assert body["history_id"]


def test_analyze_degrades_with_security_when_llm_unavailable(degraded_client):
    response = degraded_client.post(
        "/api/v1/analyze/",
        json={
            "code": "import os\nprint('hi')\n",
            "language": "python",
            "include_security": True,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["ai_review_available"] is False
    assert "Security Review" in body["llm_feedback"]
    assert "unavailable" in body["llm_feedback"].lower()


def test_analyze_response_schema(degraded_client):
    response = degraded_client.post(
        "/api/v1/analyze/",
        json={"code": "x = 1\n", "language": "python"},
    )
    assert response.status_code == 200
    body = response.json()
    assert set(body.keys()) >= {
        "static_analysis",
        "llm_feedback",
        "ai_review_available",
        "ai_review_error",
        "routed_model",
        "primary_provider",
        "fallback_provider",
        "provider_used",
        "fallback_triggered",
        "llm_error",
        "history_id",
    }
    for item in body["static_analysis"]:
        assert set(item.keys()) >= {
            "tool",
            "issues",
            "issue_count",
            "summary",
        }


def test_analyze_fails_over_to_groq_when_gemini_unavailable(failover_client):
    """Gemini quota exhaustion must fail over to Groq, not drop the review."""
    response = failover_client.post(
        "/api/v1/analyze/",
        json={
            "code": "import os\nprint('hi')\n",
            "language": "python",
        },
    )
    assert response.status_code == 200
    body = response.json()

    assert body["ai_review_available"] is True
    assert body["ai_review_error"] is None
    assert "fell back to Groq" in body["llm_feedback"]

    assert body["primary_provider"] == "gemini"
    assert body["fallback_provider"] == "groq"
    assert body["provider_used"] == "groq"
    assert body["fallback_triggered"] is True
    assert body["llm_error"]
    assert "quota" in body["llm_error"].lower()

    assert body["routed_model"] == "gemini-flash-latest"
    assert body["history_id"]


def test_analyze_fails_over_with_security_review(failover_client):
    response = failover_client.post(
        "/api/v1/analyze/",
        json={
            "code": "import os\nprint('hi')\n",
            "language": "python",
            "include_security": True,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["ai_review_available"] is True
    assert body["provider_used"] == "groq"
    assert body["fallback_triggered"] is True
    assert "Security Review" in body["llm_feedback"]


def test_analyze_uses_primary_provider_when_healthy(analysis_client):
    """A healthy primary provider must not trigger the fallback path."""
    response = analysis_client.post(
        "/api/v1/analyze/",
        json={
            "code": "import os\nprint('hi')\n",
            "language": "python",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["ai_review_available"] is True
    assert body["provider_used"] == "gemini"
    assert body["fallback_triggered"] is False
    assert body["primary_provider"] == "gemini"
    assert body["fallback_provider"] == "groq"
    assert body["llm_error"] is None
    assert body["ai_review_error"] is None


def test_analyze_both_providers_fail_keeps_static_analysis(degraded_client):
    """If Gemini and Groq both fail, static analysis is still returned."""
    response = degraded_client.post(
        "/api/v1/analyze/",
        json={
            "code": "import os\nprint('hi')\n",
            "language": "python",
        },
    )
    assert response.status_code == 200
    body = response.json()

    assert isinstance(body["static_analysis"], list)
    assert body["static_analysis"][0]["tool"] == "pylint"
    assert body["ai_review_available"] is False
    assert body["provider_used"] is None
    assert body["fallback_triggered"] is True
    assert body["llm_error"]
    assert "unavailable" in body["llm_feedback"].lower()


def test_history_persists_failover_metadata(failover_client, db_session):
    from app.models.history import History

    response = failover_client.post(
        "/api/v1/analyze/",
        json={
            "code": "import os\nprint('hi')\n",
            "language": "python",
        },
    )
    assert response.status_code == 200
    history_id = response.json()["history_id"]

    record = db_session.get(History, history_id)
    assert record is not None
    assert record.primary_provider == "gemini"
    assert record.fallback_provider == "groq"
    assert record.provider_used == "groq"
    assert record.fallback_triggered is True
    assert record.llm_error
    assert "quota" in record.llm_error.lower()

    fetched = failover_client.get(f"/api/v1/history/{history_id}")
    assert fetched.status_code == 200
    history_body = fetched.json()
    assert history_body["provider_used"] == "groq"
    assert history_body["fallback_triggered"] is True
    assert history_body["primary_provider"] == "gemini"


def test_history_returns_newest_first(client):
    client.post(
        "/api/v1/generate/",
        json={"prompt": "first", "language": "python", "task_type": "boilerplate"},
    )
    client.post(
        "/api/v1/generate/",
        json={"prompt": "second", "language": "python", "task_type": "comments"},
    )

    response = client.get("/api/v1/history/")
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 2
    assert body["items"][0]["task_type"] == "comments"


def test_history_get_and_delete(client):
    created = client.post(
        "/api/v1/generate/",
        json={"prompt": "x", "language": "python", "task_type": "simple"},
    ).json()
    history_id = created["history_id"]

    fetched = client.get(f"/api/v1/history/{history_id}")
    assert fetched.status_code == 200
    assert fetched.json()["id"] == history_id

    deleted = client.delete(f"/api/v1/history/{history_id}")
    assert deleted.status_code == 204

    missing = client.get(f"/api/v1/history/{history_id}")
    assert missing.status_code == 404


def test_history_search_and_filters(client):
    client.post(
        "/api/v1/generate/",
        json={"prompt": "async fetch users", "language": "python", "task_type": "boilerplate"},
    )
    client.post(
        "/api/v1/generate/",
        json={"prompt": "sort list items", "language": "javascript", "task_type": "debug"},
    )
    client.post(
        "/api/v1/generate/",
        json={"prompt": "sort users by id", "language": "python", "task_type": "optimize"},
    )

    search = client.get("/api/v1/history/?q=sort")
    assert search.status_code == 200
    body = search.json()
    assert body["total"] == 2
    assert all("sort" in item["user_input"] for item in body["items"])

    by_language = client.get("/api/v1/history/?language=javascript")
    assert by_language.json()["total"] == 1
    assert by_language.json()["items"][0]["language"] == "javascript"

    by_model = client.get("/api/v1/history/?model=llama-3.3-70b-versatile")
    assert by_model.json()["total"] == 1

    by_gemini = client.get("/api/v1/history/?model=gemini-flash-latest")
    assert by_gemini.json()["total"] == 2

    by_type = client.get("/api/v1/history/?task_type=optimize")
    assert by_type.json()["total"] == 1
    assert by_type.json()["items"][0]["task_type"] == "optimize"

    combined = client.get("/api/v1/history/?q=sort&language=python&task_type=optimize")
    assert combined.json()["total"] == 1


def test_stats_endpoint(client):
    client.post(
        "/api/v1/generate/",
        json={"prompt": "a", "language": "python", "task_type": "boilerplate"},
    )
    client.post(
        "/api/v1/generate/",
        json={"prompt": "b", "language": "javascript", "task_type": "debug"},
    )

    response = client.get("/api/v1/stats/")
    assert response.status_code == 200
    body = response.json()

    assert body["total_history"] == 2
    assert body["total_generations"] == 2
    assert body["total_analyses"] == 0

    languages = {item["key"]: item["count"] for item in body["languages"]}
    assert languages.get("python") == 1
    assert languages.get("javascript") == 1

    endpoints = {item["key"]: item["count"] for item in body["endpoints"]}
    assert endpoints.get("/api/v1/generate") == 2

    assert len(body["recent_activity"]) == 2
    assert body["recent_activity"][0]["language"] == "javascript"
