from datetime import datetime, timezone
from typing import List
from bson import ObjectId
from fastapi import HTTPException, status
from app.database.mongo import get_database
from app.models.rating import RatingCreate, RatingResponse


class RatingService:
    @staticmethod
    async def submit_rating(rater_id: str, rating_in: RatingCreate) -> RatingResponse:
        db = get_database()
        
        if rater_id == rating_in.companion_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Users cannot rate themselves")

        companion = await db.users.find_one({"user_id": rating_in.companion_id})
        if not companion:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Companion user not found")

        doc = {
            "rater_id": rater_id,
            "companion_id": rating_in.companion_id,
            "journey_id": rating_in.journey_id,
            "rating": rating_in.rating,
            "review": rating_in.review,
            "tags": rating_in.tags,
            "created_at": datetime.now(timezone.utc)
        }

        res = await db.ratings.insert_one(doc)

        # Recalculate average rating for companion user
        pipeline = [
            {"$match": {"companion_id": rating_in.companion_id}},
            {"$group": {
                "_id": "$companion_id",
                "avg_rating": {"$avg": "$rating"},
                "count": {"$sum": 1}
            }}
        ]
        
        agg = await db.ratings.aggregate(pipeline).to_list(length=1)
        if agg:
            new_avg = round(agg[0]["avg_rating"], 2)
            new_count = agg[0]["count"]
            await db.users.update_one(
                {"user_id": rating_in.companion_id},
                {"$set": {"average_rating": new_avg, "total_ratings": new_count}}
            )

        return RatingResponse(
            id=str(res.inserted_id),
            rater_id=rater_id,
            companion_id=rating_in.companion_id,
            journey_id=rating_in.journey_id,
            rating=rating_in.rating,
            review=rating_in.review,
            tags=rating_in.tags,
            created_at=doc["created_at"]
        )

    @staticmethod
    async def get_companion_ratings(companion_id: str) -> List[RatingResponse]:
        db = get_database()
        cursor = db.ratings.find({"companion_id": companion_id}).sort("created_at", -1)
        docs = await cursor.to_list(length=200)

        return [
            RatingResponse(
                id=str(d["_id"]),
                rater_id=d["rater_id"],
                companion_id=d["companion_id"],
                journey_id=d.get("journey_id"),
                rating=d["rating"],
                review=d.get("review"),
                tags=d.get("tags", []),
                created_at=d.get("created_at", datetime.now(timezone.utc))
            ) for d in docs
        ]
