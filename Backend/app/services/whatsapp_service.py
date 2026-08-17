import re
import logging
from typing import Optional, Dict, Any
import httpx
from app.config import settings

logger = logging.getLogger("uvicorn")


def normalize_phone_number(phone: str) -> str:
    if not phone:
        raise ValueError("Phone number is empty.")
    
    # Remove spaces, dashes, brackets, etc.
    cleaned = re.sub(r'[\s\-\(\)]', '', phone)
    
    # 1. Starts with +
    if cleaned.startswith('+'):
        # Validate E.164: + followed by 7-15 digits
        if re.match(r'^\+[1-9]\d{6,14}$', cleaned):
            return cleaned
        raise ValueError(f"Phone number starts with '+' but violates E.164 format: {phone}")
        
    # 2. Unqualified 10-digit number (e.g. 9999999991)
    if re.match(r'^\d{10}$', cleaned):
        return f"+91{cleaned}"
        
    # 3. Starts with 91 followed by 10 digits (e.g. 919999999991)
    if re.match(r'^91\d{10}$', cleaned):
        return f"+{cleaned}"
        
    # 4. Double zero prefix (e.g. 0091...)
    if cleaned.startswith('00'):
        normalized = f"+{cleaned[2:]}"
        if re.match(r'^\+[1-9]\d{6,14}$', normalized):
            return normalized
            
    # 5. Local 0 prefix (e.g. 09999999991)
    if re.match(r'^0\d{10}$', cleaned):
        return f"+91{cleaned[1:]}"
        
    # Cannot be safely normalized or validated
    raise ValueError(f"Phone number '{phone}' cannot be safely normalized or validated.")


def mask_phone_number(phone: str) -> str:
    if not phone:
        return ""
    if len(phone) >= 7:
        return f"{phone[:3]}******{phone[-4:]}"
    return "***"


class WhatsAppService:
    @staticmethod
    async def send_whatsapp_message(
        recipient_phone: str,
        message: str,
        template_name: Optional[str] = None,
        language: Optional[str] = None
    ) -> Dict[str, Any]:
        # 1. Normalize number
        try:
            normalized_recipient = normalize_phone_number(recipient_phone)
        except ValueError as err:
            logger.error(f"[WHATSAPP ERROR] Normalization failed: {err}")
            return {
                "status": "FAILED",
                "error": str(err),
                "simulated": settings.WHATSAPP_TEST_MODE
            }

        masked_recipient = mask_phone_number(normalized_recipient)

        # 2. Compile payload
        # Meta Graph API message structure
        payload: Dict[str, Any] = {
            "messaging_product": "whatsapp",
            "to": normalized_recipient
        }

        # Handle templates vs text
        if template_name:
            payload["type"] = "template"
            payload["template"] = {
                "name": template_name,
                "language": {
                    "code": language or settings.WHATSAPP_TEMPLATE_LANGUAGE
                }
            }
            # For hello_world test template, no components parameters are required.
            # If using custom variables in future, add components list here.
            if template_name != "hello_world":
                payload["template"]["components"] = [
                    {
                        "type": "body",
                        "parameters": [
                            {"type": "text", "text": message}
                        ]
                    }
                ]
        else:
            payload["type"] = "text"
            payload["text"] = {
                "body": message
            }

        # 3. Check Test Mode
        if settings.WHATSAPP_TEST_MODE:
            simulated_log = (
                f"WhatsApp TEST MODE:\n"
                f"  recipient={masked_recipient}\n"
                f"  message_type={'template' if template_name else 'text'}\n"
                f"  template_name={template_name or 'N/A'}\n"
                f"  message_body={message.replace('\n', ' ')}\n"
                f"  status=SIMULATED"
            )
            logger.info(simulated_log)
            print(simulated_log)
            return {
                "status": "SIMULATED",
                "recipient": masked_recipient,
                "message_type": "template" if template_name else "text",
                "template_name": template_name,
                "message_id": "simulated_msg_id_12345"
            }

        # 4. Outgoing Real API Call
        if not settings.WHATSAPP_ACCESS_TOKEN or not settings.WHATSAPP_PHONE_NUMBER_ID:
            err_msg = "Meta WhatsApp credentials missing (token or phone number ID)."
            logger.error(f"[WHATSAPP ERROR] {err_msg}")
            return {
                "status": "FAILED",
                "error": err_msg,
                "simulated": False
            }

        url = f"https://graph.facebook.com/{settings.WHATSAPP_GRAPH_API_VERSION}/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
        headers = {
            "Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}",
            "Content-Type": "application/json"
        }

        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                res = await client.post(url, json=payload, headers=headers)
                
                # Check status
                if res.status_code == 200:
                    res_data = res.json()
                    logger.info(f"[WHATSAPP SUCCESS] Sent message to {masked_recipient}")
                    return {
                        "status": "SENT",
                        "recipient": masked_recipient,
                        "message_id": res_data.get("messages", [{}])[0].get("id")
                    }
                else:
                    # Capture error but DO NOT expose token or request credentials in exception
                    error_detail = res.text
                    logger.error(f"[WHATSAPP API ERROR] Status {res.status_code}: {error_detail}")
                    return {
                        "status": "FAILED",
                        "error": f"Meta Graph API responded with status {res.status_code}",
                        "simulated": False
                    }
        except httpx.RequestError as exc:
            logger.error(f"[WHATSAPP REQUEST ERROR] Failed connecting to Meta Graph API: {exc}")
            return {
                "status": "FAILED",
                "error": "Failed connecting to Meta Graph API endpoint",
                "simulated": False
            }
        except Exception as exc:
            logger.error(f"[WHATSAPP UNEXPECTED ERROR] Unexpected failure: {exc}")
            return {
                "status": "FAILED",
                "error": "Unexpected notification dispatch failure",
                "simulated": False
            }
