from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator


class LocationUpdate(BaseModel):
    latitude: float = Field(..., example=19.2056)
    longitude: float = Field(..., example=72.8656)
    accuracy: Optional[float] = Field(None, example=15.0)
    timestamp: Optional[str] = Field(None, example="2026-08-21T22:14:12Z")
    speed: Optional[float] = Field(None, example=1.5)
    heading: Optional[float] = Field(None, example=90.0)

    @field_validator("latitude")
    @classmethod
    def validate_latitude(cls, v: float) -> float:
        if not (-90.0 <= v <= 90.0):
            raise ValueError("Latitude must be between -90 and 90 degrees.")
        return v

    @field_validator("longitude")
    @classmethod
    def validate_longitude(cls, v: float) -> float:
        if not (-180.0 <= v <= 180.0):
            raise ValueError("Longitude must be between -180 and 180 degrees.")
        return v

    @field_validator("accuracy")
    @classmethod
    def validate_accuracy(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and v < 0:
            raise ValueError("Accuracy must be a non-negative value.")
        return v


class TrackingSessionCreate(BaseModel):
    companion_id: str = Field(..., example="TCET002")
    journey_id: str = Field(..., example="65cc1234567890abcdef1234")
    destination: str = Field(..., example="Kandivali Station")


class TrackingSessionResponse(BaseModel):
    session_id: str
    user_id: str
    companion_id: str
    journey_id: str
    status: str  # IDLE, ACTIVE, COMPLETED, EXPIRED
    started_at: Optional[datetime] = None
    ended_at: Optional[datetime] = None
    destination: str
    user_location: Optional[dict] = None
    companion_location: Optional[dict] = None
    user_location_updated_at: Optional[datetime] = None
    companion_location_updated_at: Optional[datetime] = None
    meeting_point: Optional[dict] = None
    user_location_sharing: bool = False
    companion_location_sharing: bool = False
    last_location: Optional[dict] = None
    last_location_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class TrackingTokenResponse(BaseModel):
    tracking_token: str
    expires_at: datetime
