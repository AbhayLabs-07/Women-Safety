import pytest
from unittest.mock import patch, AsyncMock
from app.services.whatsapp_service import normalize_phone_number, WhatsAppService
from app.config import settings


def test_phone_number_normalization():
    # 1. Unchanged if already standard international E.164 starting with +
    assert normalize_phone_number("+919999999991") == "+919999999991"
    assert normalize_phone_number("+14155552671") == "+14155552671"
    
    # 2. Add + if starts with 91 followed by 10 digits
    assert normalize_phone_number("919999999991") == "+919999999991"
    
    # 3. Add +91 if unqualified 10-digit Indian mobile number
    assert normalize_phone_number("9999999991") == "+919999999991"
    
    # 4. Standard local 0 prefix
    assert normalize_phone_number("09999999991") == "+919999999991"

    # 5. Invalid formats throw ValueError
    with pytest.raises(ValueError):
        normalize_phone_number("invalid")
    with pytest.raises(ValueError):
        normalize_phone_number("12345")


@pytest.mark.asyncio
async def test_whatsapp_test_mode_simulation():
    # Verify that in TEST_MODE, no HTTP requests are sent and simulated status returns
    with patch("app.services.whatsapp_service.httpx.AsyncClient.post") as mock_post:
        res = await WhatsAppService.send_whatsapp_message(
            recipient_phone="9999999991",
            message="Hello E2E Test Message",
            template_name="hello_world"
        )
        assert res["status"] == "SIMULATED"
        assert res["recipient"] == "+91******9991"
        mock_post.assert_not_called()


@pytest.mark.asyncio
async def test_whatsapp_api_failure_does_not_crash_sos(async_client, auth_headers_user1):
    # Mock real dispatch failure and verify that the SOS event document is still created
    with patch("app.services.whatsapp_service.WhatsAppService.send_whatsapp_message") as mock_send:
        mock_send.return_value = {"status": "FAILED", "error": "Internal Server Error"}

        sos_payload = {
            "latitude": 19.2056,
            "longitude": 72.8656,
            "location_address": "Near Kandivali Station East, Mumbai",
            "alert_message": "EMERGENCY: SOS test trigger!"
        }
        
        res = await async_client.post("/api/v1/sos/trigger", json=sos_payload, headers=auth_headers_user1)
        # Endpoint should succeed (201 Created) because notification failure is handled gracefully
        assert res.status_code == 201
        assert res.json()["status"] == "ACTIVE"


@pytest.mark.asyncio
async def test_sos_alert_flow(async_client, auth_headers_user1):
    # 1. Trigger SOS Alert
    sos_payload = {
        "latitude": 19.2056,
        "longitude": 72.8656,
        "location_address": "Near Kandivali Station East, Mumbai",
        "alert_message": "EMERGENCY: I feel unsafe near the train station!"
    }
    trigger_res = await async_client.post("/api/v1/sos/trigger", json=sos_payload, headers=auth_headers_user1)
    assert trigger_res.status_code == 201
    sos_data = trigger_res.json()
    assert sos_data["user_id"] == "TEST001"
    assert sos_data["status"] == "ACTIVE"
    sos_id = sos_data["id"]

    # 2. Get Active SOS Alerts
    active_res = await async_client.get("/api/v1/sos/active", headers=auth_headers_user1)
    assert active_res.status_code == 200
    active_list = active_res.json()
    assert any(item["id"] == sos_id for item in active_list)

    # 3. Resolve SOS Alert
    resolve_res = await async_client.put(f"/api/v1/sos/{sos_id}/resolve", headers=auth_headers_user1)
    assert resolve_res.status_code == 200
    assert resolve_res.json()["status"] == "RESOLVED"
