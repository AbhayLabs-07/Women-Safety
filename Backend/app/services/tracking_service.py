import uuid
import hashlib
import secrets
from datetime import datetime, timezone, timedelta
from typing import Optional, Union
from fastapi import HTTPException, status
from app.database.mongo import get_database
from app.config import settings
from app.models.tracking import LocationUpdate
from app.services.whatsapp_service import WhatsAppService


class TrackingService:
    @staticmethod
    async def start_session(
        user_id: str, companion_id: str, journey_id: str, destination: str
    ) -> dict:
        db = get_database()

        # Complete any existing active sessions for this user
        await db.live_tracking_sessions.update_many(
            {"user_id": user_id, "status": "ACTIVE"},
            {
                "$set": {
                    "status": "COMPLETED",
                    "ended_at": datetime.now(timezone.utc),
                }
            },
        )

        session_id = str(uuid.uuid4())
        doc = {
            "session_id": session_id,
            "user_id": user_id,
            "companion_id": companion_id,
            "journey_id": journey_id,
            "status": "ACTIVE",
            "started_at": datetime.now(timezone.utc),
            "ended_at": None,
            "destination": destination,
            "user_location": None,
            "companion_location": None,
            "user_location_updated_at": None,
            "companion_location_updated_at": None,
            "meeting_point": None,
            "user_location_sharing": False,
            "companion_location_sharing": False,
            "last_location": None,
            "last_location_at": None,
        }

        await db.live_tracking_sessions.insert_one(doc)

        # Trigger WhatsApp notification to companion
        try:
            companion = await db.users.find_one({"user_id": companion_id})
            if companion and companion.get("phone"):
                # Mask phone number to avoid logging it
                raw_phone = companion["phone"]
                
                # Fetch journey owner profile to personalize message
                owner = await db.users.find_one({"user_id": user_id})
                owner_name = owner.get("name", "Your companion") if owner else "Your companion"
                
                message = (
                    f"Your companion {owner_name} has started a Safe Woman journey. "
                    f"Open the Safe Woman application to view the live journey."
                )
                
                # Call existing WhatsAppService (which respects test mode)
                await WhatsAppService.send_whatsapp_message(
                    recipient_phone=raw_phone,
                    message=message
                )
        except Exception:
            # Gracefully fail WhatsApp dispatch so it doesn't crash session creation
            pass

        return doc

    @staticmethod
    async def get_session(session_id: str, current_user_id: str) -> dict:
        db = get_database()
        session = await db.live_tracking_sessions.find_one({"session_id": session_id})
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tracking session not found",
            )

        if (
            session["user_id"] != current_user_id
            and session["companion_id"] != current_user_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access this tracking session",
            )

        # Check for dynamic session expiration
        if session["status"] == "ACTIVE":
            max_duration = timedelta(hours=settings.TRACKING_MAX_DURATION_HOURS)
            started_at = session.get("started_at")
            if started_at:
                if started_at.tzinfo is None:
                    started_at = started_at.replace(tzinfo=timezone.utc)
                if datetime.now(timezone.utc) - started_at > max_duration:
                    session["status"] = "EXPIRED"
                    session["ended_at"] = datetime.now(timezone.utc)
                    await db.live_tracking_sessions.update_one(
                        {"session_id": session_id},
                        {
                            "$set": {
                                "status": "EXPIRED",
                                "ended_at": session["ended_at"],
                            }
                        },
                    )

        return session

    @staticmethod
    async def get_active_session(current_user_id: str) -> Optional[dict]:
        db = get_database()
        # Find any active tracking session where user is either the owner or companion
        session = await db.live_tracking_sessions.find_one(
            {
                "$or": [{"user_id": current_user_id}, {"companion_id": current_user_id}],
                "status": "ACTIVE",
            }
        )
        if not session:
            return None

        # Double check expiry dynamically
        session_id = session["session_id"]
        return await TrackingService.get_session(session_id, current_user_id)

    @staticmethod
    async def stop_session(session_id: str, current_user_id: str) -> dict:
        db = get_database()
        session = await db.live_tracking_sessions.find_one({"session_id": session_id})
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tracking session not found",
            )

        if (
            session["user_id"] != current_user_id
            and session["companion_id"] != current_user_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only session participants can end the meeting",
            )

        now_time = datetime.now(timezone.utc)
        await db.live_tracking_sessions.update_one(
            {"session_id": session_id},
            {
                "$set": {
                    "status": "COMPLETED",
                    "ended_at": now_time,
                    "user_location": None,
                    "companion_location": None,
                    "user_location_updated_at": None,
                    "companion_location_updated_at": None,
                    "meeting_point": None,
                    "last_location": None,
                    "last_location_at": None,
                }
            },
        )

        session["status"] = "COMPLETED"
        session["ended_at"] = now_time
        session["user_location"] = None
        session["companion_location"] = None
        session["user_location_updated_at"] = None
        session["companion_location_updated_at"] = None
        session["meeting_point"] = None
        session["last_location"] = None
        session["last_location_at"] = None
        return session

    @staticmethod
    async def generate_tracking_token(session_id: str, user_id: str) -> dict:
        db = get_database()
        
        # Verify session exists and user is authorized
        session = await db.live_tracking_sessions.find_one({"session_id": session_id})
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tracking session not found",
            )
            
        if session["user_id"] != user_id and session["companion_id"] != user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized for this session",
            )

        # Generate a cryptographically secure random token
        raw_token = secrets.token_urlsafe(32)
        
        # Store the hash of the token in MongoDB
        hashed_token = hashlib.sha256(raw_token.encode()).hexdigest()
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)

        await db.tracking_tokens.insert_one(
            {
                "token": hashed_token,
                "session_id": session_id,
                "user_id": user_id,
                "expires_at": expires_at,
            }
        )

        return {"tracking_token": raw_token, "expires_at": expires_at}

    @staticmethod
    async def verify_tracking_token(session_id: str, raw_token: str) -> Optional[str]:
        db = get_database()
        hashed_token = hashlib.sha256(raw_token.encode()).hexdigest()
        
        token_doc = await db.tracking_tokens.find_one(
            {"token": hashed_token, "session_id": session_id}
        )
        if not token_doc:
            return None

        # Delete token immediately (single-use constraint)
        await db.tracking_tokens.delete_one({"_id": token_doc["_id"]})

        # Check expiration
        expires_at = token_doc["expires_at"]
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
            
        if datetime.now(timezone.utc) > expires_at:
            return None

        return token_doc["user_id"]

    @staticmethod
    async def update_location(
        session_id: str, user_id: str, location_update: LocationUpdate
    ) -> dict:
        return await TrackingService.update_location_for_user(session_id, user_id, location_update)

    @staticmethod
    async def update_location_for_user(
        session_id: str, user_id: str, location_update: LocationUpdate
    ) -> dict:
        db = get_database()
        session = await db.live_tracking_sessions.find_one({"session_id": session_id})
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tracking session not found",
            )

        if session["user_id"] != user_id and session["companion_id"] != user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the session participants can update coordinates",
            )

        if session["status"] != "ACTIVE":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot update coordinates for an inactive session",
            )

        # Store only the latest location
        last_location = location_update.model_dump()
        now_time = datetime.now(timezone.utc)
        
        if user_id == session["user_id"]:
            update_fields = {
                "user_location": last_location,
                "user_location_updated_at": now_time,
                "last_location": last_location,
                "last_location_at": now_time
            }
        else:
            update_fields = {
                "companion_location": last_location,
                "companion_location_updated_at": now_time
            }

        await db.live_tracking_sessions.update_one(
            {"session_id": session_id},
            {"$set": update_fields},
        )

        for k, v in update_fields.items():
            session[k] = v
        return session
