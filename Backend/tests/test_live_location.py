import pytest
from httpx import AsyncClient
from app.database.mongo import get_database
from bson import ObjectId

@pytest.mark.asyncio
async def test_live_location_sharing_lifecycle(async_client: AsyncClient, auth_headers_user1, auth_headers_user2):
    db = get_database()
    
    # 1. Create a test journey for TEST001
    journey_payload = {
        "source": "Thakur College",
        "destination": "Kandivali Station",
        "departure_time": "19:00",
        "segments": [
            {
                "from": "Thakur College",
                "to": "Kandivali Station",
                "transport": "Auto Rickshaw"
            }
        ]
    }
    
    create_res = await async_client.post("/api/v1/journeys", json=journey_payload, headers=auth_headers_user1)
    assert create_res.status_code == 201
    journey = create_res.json()
    journey_id = journey["id"]
    
    # 2. Check defaults are correct
    assert journey["location_sharing_prompted"] is False
    assert journey["location_sharing_enabled"] is False
    assert journey["latitude"] is None
    assert journey["longitude"] is None
    
    # 3. Test update location without sharing enabled (should return 400 Bad Request)
    loc_payload = {"latitude": 19.2056, "longitude": 72.8656}
    update_fail_res = await async_client.post(f"/api/v1/journeys/{journey_id}/location", json=loc_payload, headers=auth_headers_user1)
    assert update_fail_res.status_code == 400
    assert "not enabled" in update_fail_res.json()["detail"]
    
    # 4. Start location sharing
    start_res = await async_client.post(f"/api/v1/journeys/{journey_id}/location-sharing/start", headers=auth_headers_user1)
    assert start_res.status_code == 200
    start_data = start_res.json()
    assert start_data["status"] == "success"
    assert "public_tracking_token" in start_data
    public_token = start_data["public_tracking_token"]
    
    # Verify DB updated
    db_journey = await db.journeys.find_one({"_id": ObjectId(journey_id)})
    assert db_journey["location_sharing_prompted"] is True
    assert db_journey["location_sharing_enabled"] is True
    assert db_journey["public_tracking_token"] == public_token
    
    # 5. Update location (success)
    update_res = await async_client.post(f"/api/v1/journeys/{journey_id}/location", json=loc_payload, headers=auth_headers_user1)
    assert update_res.status_code == 200
    assert update_res.json()["status"] == "success"
    
    # Verify DB coordinates updated
    db_journey = await db.journeys.find_one({"_id": ObjectId(journey_id)})
    assert db_journey["latitude"] == 19.2056
    assert db_journey["longitude"] == 72.8656
    assert db_journey["location_timestamp"] is not None
    
    # 6. Test GET location (owner - authorized)
    get_owner_res = await async_client.get(f"/api/v1/journeys/{journey_id}/location", headers=auth_headers_user1)
    assert get_owner_res.status_code == 200
    owner_data = get_owner_res.json()
    assert owner_data["latitude"] == 19.2056
    assert owner_data["longitude"] == 72.8656
    assert owner_data["sharing_enabled"] is True
    
    # 7. Test GET location (unauthorized user TEST002 without token)
    get_unauth_res = await async_client.get(f"/api/v1/journeys/{journey_id}/location", headers=auth_headers_user2)
    assert get_unauth_res.status_code == 403
    
    # 8. Test GET location (unauthorized user TEST002 WITH correct public token)
    get_token_res = await async_client.get(f"/api/v1/journeys/{journey_id}/location?token={public_token}")
    assert get_token_res.status_code == 200
    token_data = get_token_res.json()
    assert token_data["latitude"] == 19.2056
    assert token_data["longitude"] == 72.8656
    
    # 9. Test GET location (with incorrect public token)
    get_bad_token_res = await async_client.get(f"/api/v1/journeys/{journey_id}/location?token=badtokenvalue123")
    assert get_bad_token_res.status_code == 403
    
    # 10. Stop location sharing
    stop_res = await async_client.post(f"/api/v1/journeys/{journey_id}/location-sharing/stop", headers=auth_headers_user1)
    assert stop_res.status_code == 200
    assert stop_res.json()["status"] == "success"
    
    # Verify DB sharing_enabled is false
    db_journey = await db.journeys.find_one({"_id": ObjectId(journey_id)})
    assert db_journey["location_sharing_enabled"] is False
    
    # 11. Cleanup test journey
    await db.journeys.delete_one({"_id": ObjectId(journey_id)})
