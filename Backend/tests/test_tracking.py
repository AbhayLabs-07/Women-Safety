import pytest
import asyncio
import time
from datetime import datetime, timezone, timedelta
from fastapi import status
from fastapi.testclient import TestClient
from app.main import app
from app.database.mongo import get_database
from app.services.tracking_service import TrackingService
from app.models.tracking import LocationUpdate


@pytest.mark.asyncio
async def test_tracking_session_flow_rest(async_client, auth_headers_user1, auth_headers_user2):
    db = get_database()
    
    # Clean any old sessions
    await db.live_tracking_sessions.delete_many({"user_id": "TEST001"})

    # 1. Start tracking session
    payload = {
        "companion_id": "TEST002",
        "journey_id": "65cc1234567890abcdef1234",
        "destination": "Virar Station"
    }
    
    res = await async_client.post("/api/v1/tracking/start", json=payload, headers=auth_headers_user1)
    assert res.status_code == 201
    data = res.json()
    assert data["user_id"] == "TEST001"
    assert data["companion_id"] == "TEST002"
    assert data["status"] == "ACTIVE"
    session_id = data["session_id"]
    
    # 2. Get active session
    active_res = await async_client.get("/api/v1/tracking/active", headers=auth_headers_user1)
    assert active_res.status_code == 200
    assert active_res.json()["session_id"] == session_id

    # 3. Get session by ID (Companion)
    get_res = await async_client.get(f"/api/v1/tracking/{session_id}", headers=auth_headers_user2)
    assert get_res.status_code == 200
    assert get_res.json()["session_id"] == session_id

    # 4. Try unauthorized access (User 2 stopping User 1's journey)
    stop_unauth = await async_client.post(f"/api/v1/tracking/{session_id}/stop", headers=auth_headers_user2)
    assert stop_unauth.status_code == 403

    # 5. Stop tracking session (Owner)
    stop_res = await async_client.post(f"/api/v1/tracking/{session_id}/stop", headers=auth_headers_user1)
    assert stop_res.status_code == 200
    assert stop_res.json()["status"] == "COMPLETED"


@pytest.mark.asyncio
async def test_tracking_unauthorized_access(async_client, auth_headers_user1):
    db = get_database()
    
    # Create a session where User 2 is companion, and some dummy is owner
    session_id = "test-session-unauth"
    await db.live_tracking_sessions.delete_many({"session_id": session_id})
    await db.live_tracking_sessions.insert_one({
        "session_id": session_id,
        "user_id": "SOME_OTHER_USER",
        "companion_id": "TEST002",
        "journey_id": "65cc1234567890abcdef1234",
        "status": "ACTIVE",
        "destination": "Borivali"
    })

    # User 1 tries to fetch it -> Should fail with 403
    res = await async_client.get(f"/api/v1/tracking/{session_id}", headers=auth_headers_user1)
    assert res.status_code == 403
    
    # Clean up
    await db.live_tracking_sessions.delete_one({"session_id": session_id})


@pytest.mark.asyncio
async def test_location_coordinate_validation(async_client, auth_headers_user1):
    db = get_database()
    
    # Start session
    payload = {
        "companion_id": "TEST002",
        "journey_id": "65cc1234567890abcdef1234",
        "destination": "Virar Station"
    }
    start_res = await async_client.post("/api/v1/tracking/start", json=payload, headers=auth_headers_user1)
    session_id = start_res.json()["session_id"]

    # Test coordinate updates directly using tracking service validation
    with pytest.raises(ValueError):
        LocationUpdate(latitude=95.0, longitude=72.0) # Invalid Lat
        
    with pytest.raises(ValueError):
        LocationUpdate(latitude=19.0, longitude=185.0) # Invalid Lon
        
    with pytest.raises(ValueError):
        LocationUpdate(latitude=19.0, longitude=72.0, accuracy=-5.0) # Negative accuracy


@pytest.mark.asyncio
async def test_tracking_token_behavior(async_client, auth_headers_user1, auth_headers_user2):
    db = get_database()
    
    payload = {
        "companion_id": "TEST002",
        "journey_id": "65cc1234567890abcdef1234",
        "destination": "Virar Station"
    }
    start_res = await async_client.post("/api/v1/tracking/start", json=payload, headers=auth_headers_user1)
    session_id = start_res.json()["session_id"]

    # 1. Generate token
    token_res = await async_client.post(f"/api/v1/tracking/{session_id}/token", headers=auth_headers_user1)
    assert token_res.status_code == 200
    token = token_res.json()["tracking_token"]
    assert token is not None

    # 2. Verify token is single-use
    verified_user_id = await TrackingService.verify_tracking_token(session_id, token)
    assert verified_user_id == "TEST001"

    # Secondary verification must fail (since it was deleted)
    second_verify = await TrackingService.verify_tracking_token(session_id, token)
    assert second_verify is None


@pytest.mark.asyncio
async def test_session_expiration(async_client, auth_headers_user1):
    db = get_database()
    
    session_id = "test-session-expiry"
    await db.live_tracking_sessions.delete_many({"session_id": session_id})
    
    # Insert session started 13 hours ago
    started_at = datetime.now(timezone.utc) - timedelta(hours=13)
    await db.live_tracking_sessions.insert_one({
        "session_id": session_id,
        "user_id": "TEST001",
        "companion_id": "TEST002",
        "journey_id": "65cc1234567890abcdef1234",
        "status": "ACTIVE",
        "started_at": started_at,
        "destination": "Borivali"
    })

    # Fetch session -> Should trigger auto-expiration to status "EXPIRED"
    res = await async_client.get(f"/api/v1/tracking/{session_id}", headers=auth_headers_user1)
    assert res.status_code == 200
    assert res.json()["status"] == "EXPIRED"
    
    # Clean up
    await db.live_tracking_sessions.delete_one({"session_id": session_id})


def test_websocket_tracking_endpoints():
    client = TestClient(app)
    
    # Setup database entries synchronously for TestClient compatibility
    import pymongo
    mongo_client = pymongo.MongoClient("mongodb://localhost:27017")
    db = mongo_client["women_safety_db"]
    
    # Pre-insert users if not existing
    db.users.update_one({"user_id": "TEST001"}, {"$set": {"name": "Test User One", "is_verified": True}}, upsert=True)
    db.users.update_one({"user_id": "TEST002"}, {"$set": {"name": "Test User Two", "is_verified": True}}, upsert=True)

    # 1. Create a session in DB
    session_id = "ws-test-session-uuid"
    db.live_tracking_sessions.delete_many({"session_id": session_id})
    db.live_tracking_sessions.insert_one({
        "session_id": session_id,
        "user_id": "TEST001",
        "companion_id": "TEST002",
        "journey_id": "65cc1234567890abcdef1234",
        "status": "ACTIVE",
        "destination": "Dadar"
    })

    # 2. Generate a valid tracking token for TEST001 (Owner)
    import secrets
    import hashlib
    raw_token = secrets.token_urlsafe(32)
    hashed_token = hashlib.sha256(raw_token.encode()).hexdigest()
    db.tracking_tokens.insert_one({
        "token": hashed_token,
        "session_id": session_id,
        "user_id": "TEST001",
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=5)
    })

    # 3. Connect WebSocket for Owner
    with client.websocket_connect(f"/api/v1/tracking/ws/{session_id}?token={raw_token}") as ws_owner:
        # Owner sends location update
        loc_data = {
            "latitude": 19.1022,
            "longitude": 72.8431,
            "accuracy": 10.0,
            "timestamp": "2026-08-21T22:25:21Z"
        }
        ws_owner.send_json(loc_data)
        
        # Sleep briefly to allow async MongoDB updates on the FastAPI server thread
        time.sleep(0.5)
        
        # Verify MongoDB updated
        session_doc = db.live_tracking_sessions.find_one({"session_id": session_id})
        assert session_doc["last_location"] is not None
        assert session_doc["last_location"]["latitude"] == 19.1022
        
    # Clean up
    db.live_tracking_sessions.delete_many({"session_id": session_id})
    db.tracking_tokens.delete_many({"session_id": session_id})
    mongo_client.close()
