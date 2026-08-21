from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field

class CompanionRequestCreate(BaseModel):
    receiver_id: str = Field(..., example="TCET002")

class CompanionRequestUpdate(BaseModel):
    status: str = Field(..., example="accepted") # accepted, rejected, cancelled

class CompanionRequestResponse(BaseModel):
    id: str
    sender_id: str
    sender_name: str
    receiver_id: str
    receiver_name: str
    status: str
    created_at: datetime
    updated_at: datetime
    sender_source: Optional[str] = None
    sender_destination: Optional[str] = None
    sender_departure_time: Optional[str] = None
