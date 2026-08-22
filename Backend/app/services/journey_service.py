from datetime import datetime
from typing import List, Optional
from bson import ObjectId
from fastapi import HTTPException, status
from app.database.mongo import get_database
from app.models.journey import JourneyCreate, JourneyUpdate, JourneyResponse


def format_journey(doc: dict, companion_name: Optional[str] = None) -> JourneyResponse:
    segments = []
    for s in doc.get("segments", []):
        segments.append({
            "from": s.get("from") or s.get("from_location"),
            "to": s.get("to") or s.get("to_location"),
            "transport": s.get("transport")
        })
    
    return JourneyResponse(
        id=str(doc["_id"]),
        user_id=doc["user_id"],
        source=doc["source"],
        destination=doc["destination"],
        departure_time=doc["departure_time"],
        segments=segments,
        is_active=doc.get("is_active", True),
        created_at=doc.get("created_at", datetime.utcnow()),
        location_sharing_prompted=doc.get("location_sharing_prompted", False),
        location_sharing_enabled=doc.get("location_sharing_enabled", False),
        latitude=doc.get("latitude"),
        longitude=doc.get("longitude"),
        location_timestamp=doc.get("location_timestamp"),
        public_tracking_token=doc.get("public_tracking_token"),
        companion=companion_name or doc.get("companion")
    )


class JourneyService:
    @staticmethod
    async def create_journey(user_id: str, journey_in: JourneyCreate) -> JourneyResponse:
        db = get_database()
        
        # Deactivate any existing active journeys for this user
        await db.journeys.update_many(
            {"user_id": user_id, "is_active": True},
            {"$set": {"is_active": False}}
        )

        # Prepare document
        doc = {
            "user_id": user_id,
            "source": journey_in.source,
            "destination": journey_in.destination,
            "departure_time": journey_in.departure_time,
            "segments": [s.model_dump(by_alias=True) for s in journey_in.segments],
            "is_active": True,
            "created_at": datetime.utcnow()
        }

        result = await db.journeys.insert_one(doc)
        doc["_id"] = result.inserted_id
        return format_journey(doc)

    @staticmethod
    async def get_journey(journey_id: str) -> JourneyResponse:
        db = get_database()
        if not ObjectId.is_valid(journey_id):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Journey ID format")

        doc = await db.journeys.find_one({"_id": ObjectId(journey_id)})
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Journey not found")
        
        companion_name = "None"
        match = await db.matches.find_one({
            "status": "ACCEPTED",
            "$or": [
                {"journey_1_id": journey_id},
                {"journey_2_id": journey_id}
            ]
        })
        if match:
            comp_user_id = match["user_2_id"] if match["user_1_id"] == doc["user_id"] else match["user_1_id"]
            comp_user = await db.users.find_one({"user_id": comp_user_id})
            if comp_user:
                companion_name = comp_user.get("name", "Companion User")

        return format_journey(doc, companion_name)

    @staticmethod
    async def get_user_journeys(user_id: str) -> List[JourneyResponse]:
        db = get_database()
        cursor = db.journeys.find({"user_id": user_id}).sort("created_at", -1)
        docs = await cursor.to_list(length=100)
        
        results = []
        for d in docs:
            j_id = str(d["_id"])
            companion_name = "None"
            
            # Find matching completed or accepted match for historical reference
            match = await db.matches.find_one({
                "status": {"$in": ["ACCEPTED", "COMPLETED"]},
                "$or": [
                    {"journey_1_id": j_id},
                    {"journey_2_id": j_id}
                ]
            })
            if match:
                comp_user_id = match["user_2_id"] if match["user_1_id"] == user_id else match["user_1_id"]
                comp_user = await db.users.find_one({"user_id": comp_user_id})
                if comp_user:
                    companion_name = comp_user.get("name", "Companion User")
            
            results.append(format_journey(d, companion_name))
        return results

    @staticmethod
    async def list_active_journeys(exclude_user_id: Optional[str] = None) -> List[dict]:
        db = get_database()
        query = {"is_active": True}
        if exclude_user_id:
            query["user_id"] = {"$ne": exclude_user_id}
        
        cursor = db.journeys.find(query)
        docs = await cursor.to_list(length=200)
        return docs

    @staticmethod
    async def update_journey(journey_id: str, user_id: str, journey_update: JourneyUpdate) -> JourneyResponse:
        db = get_database()
        if not ObjectId.is_valid(journey_id):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Journey ID format")

        existing = await db.journeys.find_one({"_id": ObjectId(journey_id)})
        if not existing:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Journey not found")

        if existing["user_id"] != user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to edit this journey")

        update_data = {k: v for k, v in journey_update.model_dump(exclude_unset=True).items() if v is not None}
        if "segments" in update_data:
            update_data["segments"] = [s.model_dump(by_alias=True) for s in journey_update.segments]

        if update_data:
            await db.journeys.update_one({"_id": ObjectId(journey_id)}, {"$set": update_data})

        updated_doc = await db.journeys.find_one({"_id": ObjectId(journey_id)})
        return format_journey(updated_doc)

    @staticmethod
    async def delete_journey(journey_id: str, user_id: str) -> dict:
        db = get_database()
        if not ObjectId.is_valid(journey_id):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Journey ID format")

        existing = await db.journeys.find_one({"_id": ObjectId(journey_id)})
        if not existing:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Journey not found")

        if existing["user_id"] != user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this journey")

        # 1. Clean up matches and chats before deactivating
        match = await db.matches.find_one({
            "status": "ACCEPTED",
            "$or": [
                {"journey_1_id": journey_id},
                {"journey_2_id": journey_id}
            ]
        })
        if match:
            companion_id = match["user_2_id"] if match["user_1_id"] == user_id else match["user_1_id"]
            
            # Delete messages
            await db.messages.delete_many({
                "$or": [
                    {"sender_id": user_id, "receiver_id": companion_id},
                    {"sender_id": companion_id, "receiver_id": user_id}
                ]
            })
            
            # Delete companion requests
            await db.companion_requests.delete_many({
                "$or": [
                    {"sender_id": user_id, "receiver_id": companion_id},
                    {"sender_id": companion_id, "receiver_id": user_id}
                ]
            })
            
            # Mark match as COMPLETED
            await db.matches.update_one(
                {"_id": match["_id"]},
                {"$set": {"status": "COMPLETED"}}
            )

        # 2. Deactivate the journey instead of hard deleting
        await db.journeys.update_one({"_id": ObjectId(journey_id)}, {"$set": {"is_active": False}})
        return {"message": "Journey deleted successfully", "journey_id": journey_id}
