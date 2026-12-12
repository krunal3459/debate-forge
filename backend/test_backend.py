import os
import sys
from pathlib import Path

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

# Configure an isolated SQLite DB before importing the FastAPI app/config.
BACKEND_DIR = Path(__file__).resolve().parent
TEST_DB = BACKEND_DIR / "debate_forge_test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB}"
os.environ.setdefault("JWT_SECRET", "test-only-secret-change-me")
sys.path.append(str(BACKEND_DIR))

from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest_asyncio.fixture(scope="session", autouse=True)
async def prepare_database():
    if TEST_DB.exists():
        TEST_DB.unlink()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()


@pytest_asyncio.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c


async def register_and_login(client: AsyncClient, username: str = "tester", email: str = "tester@example.com") -> dict:
    register_response = await client.post(
        "/api/auth/register",
        json={
            "username": username,
            "email": email,
            "password": "testpassword123",
        },
    )
    assert register_response.status_code in {201, 400}, register_response.text
    if register_response.status_code == 400:
        assert "already registered" in register_response.json().get("detail", "")

    login_response = await client.post(
        "/api/auth/login",
        json={"username_or_email": username, "password": "testpassword123"},
    )
    assert login_response.status_code == 200, login_response.text
    token = login_response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_auth_fallacies_debate_replay_and_dashboard(client):
    headers = await register_and_login(client)

    fallacies_response = await client.get("/api/debates/fallacies/lookup", headers=headers)
    assert fallacies_response.status_code == 200, fallacies_response.text
    catalog = fallacies_response.json()
    assert "strawman" in catalog
    assert "explanation" in catalog["strawman"]

    debate_response = await client.post(
        "/api/debates",
        json={
            "topic": "Should artificial intelligence be regulated?",
            "category": "Tech",
            "user_stance": "For",
            "difficulty": "Easy",
            "persona": "Sarcastic Skeptic",
            "steel_man_enabled": True,
        },
        headers=headers,
    )
    assert debate_response.status_code == 201, debate_response.text
    debate = debate_response.json()
    debate_id = debate["id"]
    assert debate["persona"] == "Sarcastic Skeptic"
    assert debate["steel_man_enabled"] is True

    arguments = [
        "We must regulate AI because of potential algorithmic bias and systemic discrimination.",
        "Unchecked AI developments pose immediate security risks to personal data privacy.",
        "Furthermore, AI automation could cause mass job displacement without societal safety nets.",
        "Clearly, we need global oversight committees to align AI systems with human values.",
        "Finally, without regulation, we risk losing control over autonomous weapons systems.",
    ]

    for round_number, argument in enumerate(arguments, start=1):
        round_response = await client.post(
            f"/api/debates/{debate_id}/argue",
            json={"user_argument": argument},
            headers=headers,
        )
        assert round_response.status_code == 200, round_response.text
        round_data = round_response.json()
        assert round_data["round_number"] == round_number
        assert "ai_counterargument" in round_data
        assert "steel_man_restatement" in round_data
        assert "fact_check_flags" in round_data
        assert isinstance(round_data["fact_check_flags"], list)

    details_response = await client.get(f"/api/debates/{debate_id}", headers=headers)
    assert details_response.status_code == 200, details_response.text
    details = details_response.json()
    assert details["status"] == "completed"
    assert details["post_debate_report"] is not None
    assert details["post_debate_report"]["winner"] in {"User", "AI", "Tie"}

    replay_response = await client.post(f"/api/debates/{debate_id}/replay", headers=headers)
    assert replay_response.status_code == 201, replay_response.text
    replay = replay_response.json()
    assert replay["user_stance"] == "Against"
    assert replay["parent_session_id"] == debate_id
    assert replay["persona"] == "Sarcastic Skeptic"
    assert replay["steel_man_enabled"] is True

    dashboard_response = await client.get("/api/dashboard/summary", headers=headers)
    assert dashboard_response.status_code == 200, dashboard_response.text
    dashboard = dashboard_response.json()
    assert dashboard["total_debates"] >= 2


@pytest.mark.asyncio
async def test_swagger_oauth2_form_login_works(client):
    headers = await register_and_login(client, username="docsuser", email="docsuser@example.com")
    assert headers["Authorization"].startswith("Bearer ")

    form_response = await client.post(
        "/api/auth/docs-login",
        data={"username": "docsuser", "password": "testpassword123"},
    )
    assert form_response.status_code == 200, form_response.text
    assert form_response.json()["token_type"] == "bearer"
