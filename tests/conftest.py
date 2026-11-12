import os
os.environ["SECRET_KEY"] = "test-secret-key"      # must be set before importing the app
os.environ["DATABASE_URL"] = "sqlite://"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import main
from app.db import models  # noqa: F401
from app.db.base import Base
from app.db.session import get_db
from app.services import file_storage

FAKE_OUTPUT = {
    "page_classification": {"1": "itemized_bill"},
    "identity_details": {"name": "Test Patient"},
    "discharge_summary": {},
    "itemized_bill": {"items": [], "calculated_total": 45870},
    "decision": "approved",
}
PDF = ("a.pdf", b"%PDF-1.4 fake test file", "application/pdf")


@pytest.fixture()
def client(tmp_path, monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                           poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False)

    def override_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    main.app.dependency_overrides[get_db] = override_db

    storage = (tmp_path / "storage").resolve()
    storage.mkdir()
    monkeypatch.setattr(file_storage, "STORAGE_DIR", storage)
    monkeypatch.setattr(main, "extract_pages", lambda data: [{"text": "hello"}])

    async def fake_pipeline(claim_id, pages):
        return FAKE_OUTPUT
    monkeypatch.setattr(main, "_run_pipeline", fake_pipeline)

    with TestClient(main.app) as c:
        c.storage = storage
        yield c
    main.app.dependency_overrides.clear()


def login_as(client, email, password="StrongPass123"):
    client.post("/api/auth/register", json={"email": email, "password": password})
    r = client.post("/api/auth/login", data={"username": email, "password": password})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def upload(client, headers, claim_id="C1"):
    return client.post("/api/process", headers=headers,
                       data={"claim_id": claim_id}, files={"file": PDF})