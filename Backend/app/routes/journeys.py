from typing import List, Optional
import secrets
import logging
from datetime import datetime, timezone
from bson import ObjectId
from fastapi import APIRouter, Depends, status, HTTPException, Query, Header
from pydantic import BaseModel, Field
from app.models.journey import JourneyCreate, JourneyUpdate, JourneyResponse
from app.services.journey_service import JourneyService
from app.utils.security import get_current_user
from app.database.mongo import get_database

logger = logging.getLogger("uvicorn")

router = APIRouter(prefix="/journeys", tags=["Journeys"])


@router.post("", response_model=JourneyResponse, status_code=status.HTTP_201_CREATED, summary="Create a new Journey")
async def create_journey(
    journey_in: JourneyCreate,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Create a new journey schedule for the authenticated user.
    """
    user_id = current_user["user_id"]
    return await JourneyService.create_journey(user_id, journey_in)


@router.get("", response_model=List[JourneyResponse], summary="Get logged-in user's journeys")
async def get_my_journeys(current_user: dict = Depends(get_current_user)):
    """
    Protected route: Retrieve all journeys associated with the authenticated user.
    """
    return await JourneyService.get_user_journeys(current_user["user_id"])


@router.get("/{journey_id}", response_model=JourneyResponse, summary="Get journey details by ID")
async def get_journey_by_id(
    journey_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Fetch details for a specific journey by ID.
    """
    return await JourneyService.get_journey(journey_id)


@router.put("/{journey_id}", response_model=JourneyResponse, summary="Update an existing journey")
async def update_journey(
    journey_id: str,
    journey_update: JourneyUpdate,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Update source, destination, departure time, or route segments.
    """
    return await JourneyService.update_journey(journey_id, current_user["user_id"], journey_update)


@router.delete("/{journey_id}", summary="Delete a journey")
async def delete_journey(
    journey_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Delete/cancel a scheduled journey.
    """
    return await JourneyService.delete_journey(journey_id, current_user["user_id"])


class LocationSubmit(BaseModel):
    latitude: float = Field(..., example=19.2056)
    longitude: float = Field(..., example=72.8656)


@router.post("/{journey_id}/location-sharing/start", summary="Start location sharing for journey")
async def start_location_sharing(
    journey_id: str,
    current_user: dict = Depends(get_current_user)
):
    db = get_database()
    if not ObjectId.is_valid(journey_id):
        raise HTTPException(status_code=400, detail="Invalid journey ID format")
    
    journey = await db.journeys.find_one({"_id": ObjectId(journey_id)})
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")
        
    if journey["user_id"] != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Not authorized to share location for this journey")
        
    if not journey.get("is_active", True):
        raise HTTPException(status_code=400, detail="Journey is inactive")
        
    public_token = secrets.token_urlsafe(32)
    
    await db.journeys.update_one(
        {"_id": ObjectId(journey_id)},
        {
            "$set": {
                "location_sharing_prompted": True,
                "location_sharing_enabled": True,
                "public_tracking_token": public_token
            }
        }
    )
    
    # Notify companion via WebSocket if they are matched
    match = await db.matches.find_one({
        "$or": [
            {"user_1_id": current_user["user_id"], "status": "ACCEPTED"},
            {"user_2_id": current_user["user_id"], "status": "ACCEPTED"}
        ]
    })
    if match:
        companion_id = match["user_2_id"] if match["user_1_id"] == current_user["user_id"] else match["user_1_id"]
        from app.routes.presence import manager
        await manager.send_to_user(companion_id, {
            "type": "companion_location_sharing_started",
            "journey_id": journey_id,
            "user_id": current_user["user_id"]
        })
        
    # Notify Emergency Contacts via WhatsApp
    contacts_cursor = db.emergency_contacts.find({"user_id": current_user["user_id"]})
    contacts = await contacts_cursor.to_list(length=100)
    
    from app.services.whatsapp_service import WhatsAppService
    owner_name = current_user.get("name", "A user")
    
    for contact in contacts:
        c_phone = contact.get("phone")
        if c_phone:
            message_body = (
                f"📍 LIVE LOCATION SHARING STARTED\n\n"
                f"{owner_name} has started a journey and shared their live location with you as an emergency contact.\n\n"
                f"Track live location: http://localhost:5173/track-public/{journey_id}?token={public_token}\n\n"
                f"This link is active only during the journey."
            )
            try:
                await WhatsAppService.send_whatsapp_message(
                    recipient_phone=c_phone,
                    message=message_body
                )
            except Exception as e:
                logger.error(f"[LOCATION SERVICE] Failed to notify emergency contact: {e}")
                
    return {"status": "success", "message": "Location sharing started", "public_tracking_token": public_token}


@router.post("/{journey_id}/location-sharing/stop", summary="Stop/disable location sharing for journey")
async def stop_location_sharing(
    journey_id: str,
    current_user: dict = Depends(get_current_user)
):
    db = get_database()
    if not ObjectId.is_valid(journey_id):
        raise HTTPException(status_code=400, detail="Invalid journey ID format")
    
    journey = await db.journeys.find_one({"_id": ObjectId(journey_id)})
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")
        
    if journey["user_id"] != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Not authorized to stop location sharing for this journey")
        
    await db.journeys.update_one(
        {"_id": ObjectId(journey_id)},
        {"$set": {"location_sharing_prompted": True, "location_sharing_enabled": False}}
    )
    
    return {"status": "success", "message": "Location sharing stopped"}


@router.post("/{journey_id}/location", summary="Update latest location for journey")
async def update_journey_location(
    journey_id: str,
    loc: LocationSubmit,
    current_user: dict = Depends(get_current_user)
):
    db = get_database()
    if not ObjectId.is_valid(journey_id):
        raise HTTPException(status_code=400, detail="Invalid journey ID format")
        
    journey = await db.journeys.find_one({"_id": ObjectId(journey_id)})
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")
        
    if journey["user_id"] != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Not authorized to update location for this journey")
        
    if not journey.get("is_active", True):
        raise HTTPException(status_code=400, detail="Cannot update location for an inactive journey")
        
    if not journey.get("location_sharing_enabled", False):
        raise HTTPException(status_code=400, detail="Location sharing is not enabled for this journey")
        
    now = datetime.now(timezone.utc)
    await db.journeys.update_one(
        {"_id": ObjectId(journey_id)},
        {
            "$set": {
                "latitude": loc.latitude,
                "longitude": loc.longitude,
                "location_timestamp": now
            }
        }
    )
    
    # Broadcast location update to companion via WebSocket
    match = await db.matches.find_one({
        "$or": [
            {"user_1_id": current_user["user_id"], "status": "ACCEPTED"},
            {"user_2_id": current_user["user_id"], "status": "ACCEPTED"}
        ]
    })
    if match:
        companion_id = match["user_2_id"] if match["user_1_id"] == current_user["user_id"] else match["user_1_id"]
        from app.routes.presence import manager
        await manager.send_to_user(companion_id, {
            "type": "companion_location_update",
            "journey_id": journey_id,
            "user_id": current_user["user_id"],
            "latitude": loc.latitude,
            "longitude": loc.longitude,
            "timestamp": now.isoformat()
        })
        
    return {"status": "success", "message": "Location updated"}


@router.get("/{journey_id}/location", summary="Get journey latest location")
async def get_journey_location(
    journey_id: str,
    token: Optional[str] = Query(None),
    authorization: Optional[str] = Header(None)
):
    db = get_database()
    if not ObjectId.is_valid(journey_id):
        raise HTTPException(status_code=400, detail="Invalid journey ID format")
        
    journey = await db.journeys.find_one({"_id": ObjectId(journey_id)})
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")
        
    authorized = False
    
    # 1. Query token check (for public emergency contact link)
    if token and journey.get("public_tracking_token") == token:
        authorized = True
        
    # 2. JWT auth header check
    if not authorized and authorization:
        try:
            token_str = authorization.split(" ")[1]
            from app.utils.security import settings
            from jose import jwt
            payload = jwt.decode(token_str, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            user_id = payload.get("sub")
            if user_id:
                current_user = await db.users.find_one({"user_id": user_id})
                if current_user:
                    if journey["user_id"] == current_user["user_id"]:
                        authorized = True
                    else:
                        match = await db.matches.find_one({
                            "$or": [
                                {"user_1_id": journey["user_id"], "user_2_id": current_user["user_id"], "status": "ACCEPTED"},
                                {"user_1_id": current_user["user_id"], "user_2_id": journey["user_id"], "status": "ACCEPTED"}
                            ]
                        })
                        if match:
                            authorized = True
                        else:
                            owner_contacts = await db.emergency_contacts.find({"user_id": journey["user_id"]}).to_list(length=100)
                            user_phone = current_user.get("phone")
                            if user_phone:
                                from app.services.whatsapp_service import normalize_phone_number
                                for contact in owner_contacts:
                                    c_phone = contact.get("phone")
                                    if c_phone:
                                        try:
                                            if normalize_phone_number(user_phone) == normalize_phone_number(c_phone):
                                                authorized = True
                                                break
                                        except Exception:
                                            digits1 = "".join(c for c in user_phone if c.isdigit())
                                            digits2 = "".join(c for c in c_phone if c.isdigit())
                                            if len(digits1) >= 10 and len(digits2) >= 10 and digits1[-10:] == digits2[-10:]:
                                                authorized = True
                                                break
        except Exception:
            pass
            
    if not authorized:
        raise HTTPException(status_code=403, detail="Not authorized to access this journey's location")
        
    return {
        "journey_id": journey_id,
        "user_id": journey["user_id"],
        "sharing_enabled": journey.get("location_sharing_enabled", False),
        "latitude": journey.get("latitude"),
        "longitude": journey.get("longitude"),
        "timestamp": journey.get("location_timestamp"),
        "is_active": journey.get("is_active", True)
    }
