from app.repositories.history_repository import HistoryRepository


def _create_record(repo: HistoryRepository, **overrides) -> dict:
    defaults = {
        "endpoint_used": "/api/v1/generate",
        "language": "python",
        "task_type": "boilerplate",
        "user_input": "write a function",
        "model_routed_to": "llama-3.3-70b-versatile",
        "response_payload": {"code": "print('x')", "explanation": ""},
    }
    defaults.update(overrides)
    return defaults


def test_create_and_get(db_session):
    repo = HistoryRepository(db_session)
    record = repo.create(**_create_record(repo))
    assert record.id

    fetched = repo.get(record.id)
    assert fetched is not None
    assert fetched.language == "python"


def test_list_returns_newest_first(db_session):
    repo = HistoryRepository(db_session)
    first = repo.create(**_create_record(repo, task_type="boilerplate"))
    second = repo.create(**_create_record(repo, task_type="comments"))

    records = repo.list_all()
    assert len(records) == 2
    assert records[0].id == second.id
    assert records[1].id == first.id


def test_count(db_session):
    repo = HistoryRepository(db_session)
    assert repo.count() == 0
    repo.create(**_create_record(repo))
    assert repo.count() == 1


def test_delete(db_session):
    repo = HistoryRepository(db_session)
    record = repo.create(**_create_record(repo))
    repo.delete(record)
    assert repo.get(record.id) is None
    assert repo.count() == 0


def test_limit_and_offset(db_session):
    repo = HistoryRepository(db_session)
    for i in range(5):
        repo.create(**_create_record(repo, task_type=f"task-{i}"))

    page = repo.list_all(limit=2, offset=0)
    assert len(page) == 2

    second_page = repo.list_all(limit=2, offset=2)
    assert len(second_page) == 2
    assert {r.task_type for r in second_page} != {r.task_type for r in page}
