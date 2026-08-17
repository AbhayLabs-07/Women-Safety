import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.config import settings
from app.database.mongo import connect_to_mongo, get_database, close_mongo_connection
from app.utils.security import get_password_hash, create_access_token

from datetime import datetime, timezone

TEST_USER_1 = {
    "user_id": "TEST001",
    "name": "Test User One",
    "email": "test1@example.com",
    "phone": "+919999999991",
    "hashed_password": get_password_hash("password123"),
    "is_verified": True,
    "emergency_contacts": [],
    "average_rating": 5.0,
    "total_ratings": 0,
    "created_at": datetime.now(timezone.utc)
}

TEST_USER_2 = {
    "user_id": "TEST002",
    "name": "Test User Two",
    "email": "test2@example.com",
    "phone": "+919999999992",
    "hashed_password": get_password_hash("password123"),
    "is_verified": True,
    "emergency_contacts": [],
    "average_rating": 5.0,
    "total_ratings": 0,
    "created_at": datetime.now(timezone.utc)
}



@pytest_asyncio.fixture(scope="session", autouse=True)
async def setup_test_db():
    await connect_to_mongo()
    db = get_database()

    # Clean & seed test users
    await db.users.delete_many({"user_id": {"$in": ["TEST001", "TEST002"]}})
    await db.users.insert_one(TEST_USER_1)
    await db.users.insert_one(TEST_USER_2)

    yield

    # Teardown
    await db.users.delete_many({"user_id": {"$in": ["TEST001", "TEST002"]}})
    await db.journeys.delete_many({"user_id": {"$in": ["TEST001", "TEST002"]}})
    await db.matches.delete_many({"$or": [{"user_1_id": "TEST001"}, {"user_2_id": "TEST001"}]})
    await db.messages.delete_many({"$or": [{"sender_id": "TEST001"}, {"receiver_id": "TEST001"}]})
    await db.sos_events.delete_many({"user_id": "TEST001"})
    await db.ratings.delete_many({"$or": [{"rater_id": "TEST001"}, {"companion_id": "TEST001"}]})
    await close_mongo_connection()


@pytest.fixture(autouse=True)
def restore_whatsapp_settings():
    orig_test_mode = settings.WHATSAPP_TEST_MODE
    # Default to True for tests to ensure no real API calls are ever made
    settings.WHATSAPP_TEST_MODE = True
    yield
    settings.WHATSAPP_TEST_MODE = orig_test_mode


@pytest_asyncio.fixture(scope="session")
async def async_client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client


@pytest.fixture
def auth_headers_user1():
    token = create_access_token(data={"sub": "TEST001", "name": "Test User One"})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def auth_headers_user2():
    token = create_access_token(data={"sub": "TEST002", "name": "Test User Two"})
    return {"Authorization": f"Bearer {token}"}
