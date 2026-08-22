from datetime import datetime, timezone
from typing import List, Optional
from pydantic import BaseModel, Field


class JourneySegment(BaseModel):
    from_location: str = Field(..., alias="from", example="Thakur College")
    to_location: str = Field(..., alias="to", example="Andheri")
    transport: str = Field(..., example="Rickshaw")

    class Config:
        populate_by_name = True


class JourneyCreate(BaseModel):
    user_id: Optional[str] = Field(None, example="TCET001")  # Auto-filled from auth if omitted
    source: str = Field(..., example="Thakur College")
    destination: str = Field(..., example="Virar")
    departure_time: str = Field(..., example="19:00", description="Time string HH:MM")
    segments: List[JourneySegment]


class JourneyUpdate(BaseModel):
    source: Optional[str] = Field(None, example="Thakur College")
    destination: Optional[str] = Field(None, example="Vasai")
    departure_time: Optional[str] = Field(None, example="19:30")
    segments: Optional[List[JourneySegment]] = None
    is_active: Optional[bool] = None


class JourneyResponse(BaseModel):
    id: str = Field(..., example="65cc1234567890abcdef1234")
    user_id: str = Field(..., example="TCET001")
    source: str = Field(..., example="Thakur College")
    destination: str = Field(..., example="Virar")
    departure_time: str = Field(..., example="19:00")
    segments: List[JourneySegment]
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    location_sharing_prompted: Optional[bool] = False
    location_sharing_enabled: Optional[bool] = False
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_timestamp: Optional[datetime] = None
    public_tracking_token: Optional[str] = None
    companion: Optional[str] = None

    class Config:
        populate_by_name = True
