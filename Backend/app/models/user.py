from datetime import datetime, timezone
from typing import List, Optional
from pydantic import BaseModel, Field, EmailStr


class EmergencyContact(BaseModel):
    id: Optional[str] = None
    user_id: Optional[str] = Field(None, example="TCET001")
    name: str = Field(..., example="Rohan Sharma")
    phone: str = Field(..., pattern=r"^\+?\d{10,15}$", example="9876500002", description="10 to 15 numerical digits, optional leading +")
    relation: Optional[str] = "Family/Friend"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class UserBase(BaseModel):
    user_id: str = Field(..., example="TCET001", description="Predefined dataset User ID")
    name: str = Field(..., example="Ananya Sharma")
    email: EmailStr = Field(..., example="ananya@example.com")
    phone: str = Field(..., example="+919876543210")


class UserCreate(UserBase):
    password: str = Field(..., example="password123")


class UserInDB(UserBase):
    hashed_password: str
    is_verified: bool = True
    average_rating: float = 5.0
    total_ratings: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class UserResponse(UserBase):
    is_verified: bool
    average_rating: float
    total_ratings: int
    created_at: datetime


class LoginRequest(BaseModel):
    user_id: str = Field(..., example="TCET001")
    password: str = Field(..., example="password123")


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    name: str


class TokenData(BaseModel):
    user_id: Optional[str] = None
