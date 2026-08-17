import pytest


@pytest.mark.asyncio
async def test_rating_companion_flow(async_client, auth_headers_user1):
    # 1. Submit Rating for TEST002
    rating_payload = {
        "companion_id": "TEST002",
        "rating": 5,
        "review": "Awesome companion! Traveled safely together.",
        "tags": ["Safe Travel", "Punctual", "Friendly"]
    }
    rate_res = await async_client.post("/api/v1/ratings", json=rating_payload, headers=auth_headers_user1)
    assert rate_res.status_code == 201
    rate_data = rate_res.json()
    assert rate_data["rater_id"] == "TEST001"
    assert rate_data["companion_id"] == "TEST002"
    assert rate_data["rating"] == 5

    # 2. Get Companion Ratings for TEST002
    get_res = await async_client.get("/api/v1/ratings/companion/TEST002", headers=auth_headers_user1)
    assert get_res.status_code == 200
    ratings_list = get_res.json()
    assert len(ratings_list) >= 1
    assert ratings_list[0]["companion_id"] == "TEST002"
