import pytest
from app.utils.matching_algorithm import calculate_journey_compatibility


def test_matching_algorithm_perfect_overlap():
    j1 = {
        "source": "Thakur College",
        "destination": "Virar",
        "departure_time": "19:00",
        "segments": [
            {"from": "Thakur College", "to": "Andheri", "transport": "Rickshaw"},
            {"from": "Andheri", "to": "Virar", "transport": "Train"}
        ]
    }

    j2 = {
        "source": "Thakur College",
        "destination": "Virar",
        "departure_time": "19:05",
        "segments": [
            {"from": "Thakur College", "to": "Andheri", "transport": "Rickshaw"},
            {"from": "Andheri", "to": "Virar", "transport": "Train"}
        ]
    }

    res = calculate_journey_compatibility(j1, j2)
    assert res["compatibility_score"] >= 80.0
    assert res["shared_source"] is True
    assert res["shared_destination"] is True
    assert res["time_difference_minutes"] == 5


@pytest.mark.asyncio
async def test_find_and_get_matches_api(async_client, auth_headers_user1, auth_headers_user2):
    # 1. Create Journey for User 2
    j2_res = await async_client.post("/api/v1/journeys", json={
        "source": "Thakur College",
        "destination": "Virar",
        "departure_time": "19:00",
        "segments": [{"from": "Thakur College", "to": "Virar", "transport": "Train"}]
    }, headers=auth_headers_user2)
    assert j2_res.status_code == 201

    # 2. Create Journey for User 1
    j1_res = await async_client.post("/api/v1/journeys", json={
        "source": "Thakur College",
        "destination": "Virar",
        "departure_time": "19:10",
        "segments": [{"from": "Thakur College", "to": "Virar", "transport": "Train"}]
    }, headers=auth_headers_user1)
    assert j1_res.status_code == 201
    j1_id = j1_res.json()["id"]

    # 3. Find matches for User 1's journey
    find_res = await async_client.post("/api/v1/matches/find", json={"journey_id": j1_id}, headers=auth_headers_user1)
    assert find_res.status_code == 200
    matches = find_res.json()
    assert len(matches) >= 1
    assert any(m["user_2_id"] == "TEST002" for m in matches)
    assert any(m["compatibility_score"] > 50.0 for m in matches)

    # 4. Get User 1's matches list
    list_matches_res = await async_client.get("/api/v1/matches", headers=auth_headers_user1)
    assert list_matches_res.status_code == 200
    assert len(list_matches_res.json()) >= 1
