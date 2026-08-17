import asyncio
import sys
import os

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.config import settings

# Force TEST_MODE to False to test real Graph API connection
settings.WHATSAPP_TEST_MODE = False

from app.services.whatsapp_service import WhatsAppService

async def main():
    if len(sys.argv) < 2:
        print("Usage: python test_whatsapp_api.py <recipient_phone_number>")
        print("Example: python test_whatsapp_api.py +919876543210")
        return
        
    recipient = sys.argv[1]
    print(f"Testing real WhatsApp Graph API message dispatch to {recipient}...")
    print(f"Using Phone Number ID: {settings.WHATSAPP_PHONE_NUMBER_ID}")
    print(f"Using API Version: {settings.WHATSAPP_GRAPH_API_VERSION}")
    
    # We will trigger hello_world template (which is standard and approved by default on Meta test environment)
    res = await WhatsAppService.send_whatsapp_message(
        recipient_phone=recipient,
        message="Hello World",
        template_name=settings.WHATSAPP_SOS_TEMPLATE_NAME or "hello_world",
        language=settings.WHATSAPP_TEMPLATE_LANGUAGE or "en_US"
    )
    print("\nResult payload returned from Meta:")
    print(res)

if __name__ == "__main__":
    asyncio.run(main())
