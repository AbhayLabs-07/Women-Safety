import pytest


@pytest.mark.asyncio
async def test_chat_messaging_flow(async_client, auth_headers_user1, auth_headers_user2):
    # 1. User 1 sends message to User 2
    send_res = await async_client.post("/api/v1/chat/send", json={
        "receiver_id": "TEST002",
        "content": "Hi! Are you taking the 19:00 train from Andheri to Virar?"
    }, headers=auth_headers_user1)
    assert send_res.status_code == 201
    msg_data = send_res.json()
    assert msg_data["sender_id"] == "TEST001"
    assert msg_data["receiver_id"] == "TEST002"
    assert msg_data["content"] == "Hi! Are you taking the 19:00 train from Andheri to Virar?"

    # 2. User 2 reads history
    hist_res = await async_client.get("/api/v1/chat/history/TEST001", headers=auth_headers_user2)
    assert hist_res.status_code == 200
    messages = hist_res.json()
    assert len(messages) >= 1
    assert messages[-1]["content"] == "Hi! Are you taking the 19:00 train from Andheri to Virar?"
