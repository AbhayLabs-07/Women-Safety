from datetime import datetime, timezone
from typing import List, Optional
import logging
from bson import ObjectId
from fastapi import HTTPException, status
from app.database.mongo import get_database
from app.models.sos import SOSCreate, SOSResponse
from app.config import settings

logger = logging.getLogger("uvicorn")


class SOSService:
    @staticmethod
    async def create_sos_alert(user_id: str, sos_in: SOSCreate) -> SOSResponse:
        db = get_database()
        
        doc = {
            "user_id": user_id,
            "latitude": sos_in.latitude,
            "longitude": sos_in.longitude,
            "location_address": sos_in.location_address,
            "alert_message": sos_in.alert_message or "EMERGENCY: User triggered SOS alert!",
            "journey_id": sos_in.journey_id,
            "status": "ACTIVE",
            "created_at": datetime.now(timezone.utc),
            "resolved_at": None
        }

        res = await db.sos_events.insert_one(doc)
        sos_id_str = str(res.inserted_id)

        # Fetch emergency contacts for alert simulation logging/WhatsApp
        contacts_cursor = db.emergency_contacts.find({"user_id": user_id})
        contacts = await contacts_cursor.to_list(length=100)

        from app.services.whatsapp_service import WhatsAppService

        # Loop through contacts and send alert
        for contact in contacts:
            c_name = contact.get("name", "Contact")
            c_phone = contact.get("phone", "")
            
            message_body = (
                f"🚨 EMERGENCY SOS ALERT\n\n"
                f"A verified user has triggered an SOS alert.\n\n"
                f"Location:\n{sos_in.location_address or 'Unknown location'}\n\n"
                f"Please contact the user immediately."
            )
            
            try:
                # Meta test template is sent if template name is configured.
                template = settings.WHATSAPP_SOS_TEMPLATE_NAME or None
                await WhatsAppService.send_whatsapp_message(
                    recipient_phone=c_phone,
                    message=message_body,
                    template_name=template,
                    language=settings.WHATSAPP_TEMPLATE_LANGUAGE
                )
            except Exception as e:
                logger.error(f"[SOS SERVICE ERROR] Failed to trigger emergency WhatsApp notify block for {c_name}: {e}")

        return SOSResponse(
            id=sos_id_str,
            user_id=user_id,
            latitude=sos_in.latitude,
            longitude=sos_in.longitude,
            location_address=sos_in.location_address,
            alert_message=doc["alert_message"],
            journey_id=sos_in.journey_id,
            status="ACTIVE",
            created_at=doc["created_at"],
            resolved_at=None
        )

    @staticmethod
    async def get_active_sos_alerts() -> List[SOSResponse]:
        db = get_database()
        cursor = db.sos_events.find({"status": "ACTIVE"}).sort("created_at", -1)
        docs = await cursor.to_list(length=100)

        return [
            SOSResponse(
                id=str(d["_id"]),
                user_id=d["user_id"],
                latitude=d.get("latitude"),
                longitude=d.get("longitude"),
                location_address=d["location_address"],
                alert_message=d.get("alert_message", "Emergency Alert"),
                journey_id=d.get("journey_id"),
                status=d.get("status", "ACTIVE"),
                created_at=d.get("created_at", datetime.now(timezone.utc)),
                resolved_at=d.get("resolved_at")
            ) for d in docs
        ]

    @staticmethod
    async def resolve_sos_alert(sos_id: str, user_id: str) -> SOSResponse:
        db = get_database()
        if not ObjectId.is_valid(sos_id):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid SOS ID format")

        doc = await db.sos_events.find_one({"_id": ObjectId(sos_id)})
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="SOS alert event not found")

        if doc["user_id"] != user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to resolve this SOS alert")

        now = datetime.now(timezone.utc)
        await db.sos_events.update_one(
            {"_id": ObjectId(sos_id)},
            {"$set": {"status": "RESOLVED", "resolved_at": now}}
        )

        doc["status"] = "RESOLVED"
        doc["resolved_at"] = now

        return SOSResponse(
            id=str(doc["_id"]),
            user_id=doc["user_id"],
            latitude=doc.get("latitude"),
            longitude=doc.get("longitude"),
            location_address=doc["location_address"],
            alert_message=doc.get("alert_message", ""),
            journey_id=doc.get("journey_id"),
            status="RESOLVED",
            created_at=doc.get("created_at", datetime.now(timezone.utc)),
            resolved_at=now
        )
