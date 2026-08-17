import pytest


@pytest.mark.asyncio
async def test_journey_crud_flow(async_client, auth_headers_user1):
    journey_payload = {
        "source": "Thakur College",
        "destination": "Virar",
        "departure_time": "19:00",
        "segments": [
            {
                "from": "Thakur College",
                "to": "Andheri",
                "transport": "Rickshaw"
            },
            {
                "from": "Andheri",
                "to": "Virar",
                "transport": "Train"
            }
        ]
    }

    # 1. Create Journey
    create_res = await async_client.post("/api/v1/journeys", json=journey_payload, headers=auth_headers_user1)
    assert create_res.status_code == 201
    created_data = create_res.json()
    assert "id" in created_data
    assert created_data["user_id"] == "TEST001"
    assert created_data["source"] == "Thakur College"
    assert len(created_data["segments"]) == 2
    journey_id = created_data["id"]

    # 2. Get Journey by ID
    get_res = await async_client.get(f"/api/v1/journeys/{journey_id}", headers=auth_headers_user1)
    assert get_res.status_code == 200
    assert get_res.json()["id"] == journey_id

    # 3. List User Journeys
    list_res = await async_client.get("/api/v1/journeys", headers=auth_headers_user1)
    assert list_res.status_code == 200
    assert len(list_res.json()) >= 1

    # 4. Update Journey
    update_res = await async_client.put(
        f"/api/v1/journeys/{journey_id}",
        json={"departure_time": "19:15"},
        headers=auth_headers_user1
    )
    assert update_res.status_code == 200
    assert update_res.json()["departure_time"] == "19:15"

    # 5. Delete Journey
    delete_res = await async_client.delete(f"/api/v1/journeys/{journey_id}", headers=auth_headers_user1)
    assert delete_res.status_code == 200
    assert delete_res.json()["message"] == "Journey deleted successfully"
