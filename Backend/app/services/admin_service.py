from typing import List, Dict
from fastapi import HTTPException, status
from app.database.mongo import get_database
from app.models.user import UserCreate
from app.utils.security import get_password_hash
from datetime import datetime, timezone

class AdminService:
    @staticmethod
    async def get_all_users() -> List[Dict]:
        db = get_database()
        cursor = db.users.find({}, {"_id": 0, "hashed_password": 0}).sort("user_id", 1)
        users = await cursor.to_list(length=1000)
        return users

    @staticmethod
    async def toggle_verification(user_id: str, is_verified: bool) -> Dict:
        db = get_database()
        user = await db.users.find_one({"user_id": user_id})
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"is_verified": is_verified}}
        )
        
        return {"user_id": user_id, "is_verified": is_verified}

    @staticmethod
    async def delete_user(user_id: str) -> Dict:
        db = get_database()
        result = await db.users.delete_one({"user_id": user_id})
        if result.deleted_count == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        return {"message": f"User {user_id} deleted successfully"}

    @staticmethod
    async def create_user(user_in: UserCreate) -> Dict:
        db = get_database()
        
        # Check if user already exists
        existing_user = await db.users.find_one({"user_id": user_in.user_id})
        if existing_user:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User ID already exists")

        # Hash password and prepare document
        hashed_password = get_password_hash(user_in.password)
        doc = user_in.dict(exclude={"password"})
        doc["hashed_password"] = hashed_password
        doc["is_verified"] = True
        doc["average_rating"] = 5.0
        doc["total_ratings"] = 0
        doc["created_at"] = datetime.now(timezone.utc)

        await db.users.insert_one(doc)
        return {"message": f"User {user_in.user_id} created successfully"}
