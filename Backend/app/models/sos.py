from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field


class SOSCreate(BaseModel):
    latitude: Optional[float] = Field(None, example=19.2056)
    longitude: Optional[float] = Field(None, example=72.8656)
    location_address: str = Field(..., example="Near Kandivali Station East, Mumbai")
    alert_message: Optional[str] = Field("EMERGENCY: User triggered SOS alert!", example="I feel unsafe near the train station")
    journey_id: Optional[str] = None


class SOSResponse(BaseModel):
    id: str
    user_id: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_address: str
    alert_message: str
    journey_id: Optional[str] = None
    status: str = "ACTIVE"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    resolved_at: Optional[datetime] = None


class EmergencyNotification(BaseModel):
    id: Optional[str] = None
    sos_id: str
    user_id: str
    contact_name: str
    contact_phone: str
    message_body: str
    status: str = "SENT"
    sent_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
