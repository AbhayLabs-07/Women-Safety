from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field


class MessageCreate(BaseModel):
    receiver_id: str = Field(..., example="TCET002")
    content: str = Field(..., example="Hi! Are you taking the 19:00 train from Andheri to Virar?")


class MessageResponse(BaseModel):
    id: str
    sender_id: str
    receiver_id: str
    content: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_read: bool = False
