from datetime import datetime, timezone
from fastapi import HTTPException, status
from app.database.mongo import get_database
from app.models.user import LoginRequest, Token, UserCreate, UserResponse
from app.utils.security import verify_password, get_password_hash, create_access_token


class AuthService:
    @staticmethod
    async def register_user(user_data: UserCreate) -> UserResponse:
        db = get_database()
        
        # Check if user_id or email already exists in MongoDB
        existing_user = await db.users.find_one({
            "$or": [
                {"user_id": user_data.user_id},
                {"email": user_data.email}
            ]
        })
        if existing_user:
            if existing_user.get("user_id") == user_data.user_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="User ID already exists in MongoDB database."
                )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email is already registered in MongoDB database."
            )

        hashed_password = get_password_hash(user_data.password)
        now = datetime.now(timezone.utc)
        
        user_doc = {
            "user_id": user_data.user_id,
            "name": user_data.name,
            "email": user_data.email,
            "phone": user_data.phone,
            "hashed_password": hashed_password,
            "is_verified": True,
            "average_rating": 5.0,
            "total_ratings": 0,
            "created_at": now
        }
        
        await db.users.insert_one(user_doc)
        
        return UserResponse(
            user_id=user_doc["user_id"],
            name=user_doc["name"],
            email=user_doc["email"],
            phone=user_doc["phone"],
            is_verified=user_doc["is_verified"],
            average_rating=user_doc["average_rating"],
            total_ratings=user_doc["total_ratings"],
            created_at=user_doc["created_at"]
        )

    @staticmethod
    async def authenticate_user(login_data: LoginRequest) -> Token:
        db = get_database()
        user = await db.users.find_one({"user_id": login_data.user_id})
        
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid User ID or Password",
                headers={"WWW-Authenticate": "Bearer"},
            )

        if not verify_password(login_data.password, user["hashed_password"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid User ID or Password",
                headers={"WWW-Authenticate": "Bearer"},
            )

        access_token = create_access_token(data={"sub": user["user_id"], "name": user["name"]})
        return Token(
            access_token=access_token,
            token_type="bearer",
            user_id=user["user_id"],
            name=user["name"]
        )

