import pytest
from app.database.mongo import get_database

@pytest.mark.asyncio
async def test_travel_requests_flow(async_client, auth_headers_user1, auth_headers_user2):
    db = get_database()

    # Pre-clean requests collection for these test users
    await db.companion_requests.delete_many({
        "$or": [
            {"sender_id": "TEST001"},
            {"sender_id": "TEST002"},
            {"receiver_id": "TEST001"},
            {"receiver_id": "TEST002"}
        ]
    })

    # Pre-clean matches collection for these test users
    await db.matches.delete_many({
        "$or": [
            {"user_1_id": "TEST001", "user_2_id": "TEST002"},
            {"user_1_id": "TEST002", "user_2_id": "TEST001"}
        ]
    })

    # Also seed a mock match document so match updates work
    await db.matches.insert_one({
        "user_1_id": "TEST001",
        "user_2_id": "TEST002",
        "journey_1_id": "journey1",
        "journey_2_id": "journey2",
        "compatibility_score": 85.0,
        "shared_source": "TCET College",
        "shared_destination": "Borivali",
        "time_difference_minutes": 5.0,
        "matched_transport_modes": ["Rickshaw", "Train"],
        "status": "PENDING"
    })

    # 1. Send travel request (User 1 to User 2)
    payload = {"receiver_id": "TEST002"}
    res_send = await async_client.post("/api/v1/companion-requests", json=payload, headers=auth_headers_user1)
    assert res_send.status_code == 201
    data = res_send.json()
    assert data["sender_id"] == "TEST001"
    assert data["receiver_id"] == "TEST002"
    assert data["status"] == "pending"
    request_id = data["id"]

    # 2. Test duplicate travel request (should gracefully return 200/201 pending response)
    res_dup = await async_client.post("/api/v1/companion-requests", json=payload, headers=auth_headers_user1)
    assert res_dup.status_code in [200, 201]
    dup_data = res_dup.json()
    assert dup_data["id"] == request_id
    assert dup_data["status"] == "pending"

    # 3. Request visibility (User 2 fetches incoming requests)
    res_inc = await async_client.get("/api/v1/companion-requests?type=incoming", headers=auth_headers_user2)
    assert res_inc.status_code == 200
    incoming = res_inc.json()
    assert len(incoming) >= 1
    assert incoming[0]["id"] == request_id
    assert incoming[0]["sender_id"] == "TEST001"

    # 4. Unauthorized accept (User 1 tries to accept own sent request)
    res_unauth = await async_client.put(
        f"/api/v1/companion-requests/{request_id}",
        json={"status": "accepted"},
        headers=auth_headers_user1
    )
    assert res_unauth.status_code == 403

    # 5. Accept travel request (User 2 accepts request)
    res_accept = await async_client.put(
        f"/api/v1/companion-requests/{request_id}",
        json={"status": "accepted"},
        headers=auth_headers_user2
    )
    assert res_accept.status_code == 200
    accept_data = res_accept.json()
    assert accept_data["status"] == "accepted"

    # Verify match record status changed to ACCEPTED in DB
    match = await db.matches.find_one({"user_1_id": "TEST001", "user_2_id": "TEST002"})
    assert match is not None
    assert match["status"] == "ACCEPTED"

    # 6. Test already processed request check (cannot accept again)
    res_reaccept = await async_client.put(
        f"/api/v1/companion-requests/{request_id}",
        json={"status": "accepted"},
        headers=auth_headers_user2
    )
    assert res_reaccept.status_code == 400

    # 7. Reject travel request test (send new request, then reject it)
    # Clean first
    from bson import ObjectId
    await db.companion_requests.delete_many({"_id": ObjectId(request_id)})
    
    # Also delete any other existing requests between these two users
    await db.companion_requests.delete_many({
        "$or": [
            {"sender_id": "TEST001", "receiver_id": "TEST002"},
            {"sender_id": "TEST002", "receiver_id": "TEST001"}
        ]
    })
    # Reset matches status to PENDING
    await db.matches.update_many(
        {"user_1_id": "TEST001", "user_2_id": "TEST002"},
        {"$set": {"status": "PENDING"}}
    )

    res_send2 = await async_client.post("/api/v1/companion-requests", json=payload, headers=auth_headers_user1)
    assert res_send2.status_code == 201
    request_id2 = res_send2.json()["id"]

    res_reject = await async_client.put(
        f"/api/v1/companion-requests/{request_id2}",
        json={"status": "rejected"},
        headers=auth_headers_user2
    )
    assert res_reject.status_code == 200
    assert res_reject.json()["status"] == "rejected"

    # Verify match record status changed to REJECTED in DB
    match_rej = await db.matches.find_one({"user_1_id": "TEST001", "user_2_id": "TEST002"})
    assert match_rej is not None
    assert match_rej["status"] == "REJECTED"

    # Clean up test database records
    await db.companion_requests.delete_many({
        "$or": [
            {"sender_id": "TEST001"},
            {"sender_id": "TEST002"},
            {"receiver_id": "TEST001"},
            {"receiver_id": "TEST002"}
        ]
    })
    await db.matches.delete_many({
        "$or": [
            {"user_1_id": "TEST001", "user_2_id": "TEST002"},
            {"user_1_id": "TEST002", "user_2_id": "TEST001"}
        ]
    })
