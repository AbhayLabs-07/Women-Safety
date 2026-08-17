import pytest


@pytest.mark.asyncio
async def test_login_success(async_client):
    response = await async_client.post("/api/v1/auth/login", json={
        "user_id": "TEST001",
        "password": "password123"
    })
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user_id"] == "TEST001"


@pytest.mark.asyncio
async def test_login_invalid_credentials(async_client):
    response = await async_client.post("/api/v1/auth/login", json={
        "user_id": "TEST001",
        "password": "wrongpassword"
    })
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_my_profile(async_client, auth_headers_user1):
    response = await async_client.get("/api/v1/auth/me", headers=auth_headers_user1)
    assert response.status_code == 200
    data = response.json()
    assert data["user_id"] == "TEST001"
    assert data["name"] == "Test User One"
