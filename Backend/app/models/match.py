from datetime import datetime, timezone
from typing import List, Optional
from pydantic import BaseModel, Field


class MatchRequest(BaseModel):
    journey_id: str = Field(..., example="65cc1234567890abcdef1234")


class SharedSegmentDetail(BaseModel):
    from_location: str
    to_location: str
    transport: str


class MatchResponse(BaseModel):
    id: str
    user_1_id: str
    user_2_id: str
    user_2_name: Optional[str] = None
    user_2_rating: Optional[float] = 5.0
    user_2_online: Optional[bool] = False
    user_2_last_seen: Optional[datetime] = None
    journey_1_id: str
    journey_2_id: str
    compatibility_score: float = Field(..., example=85.5)
    shared_source: bool = True
    shared_destination: bool = True
    time_difference_minutes: int = 0
    matched_transport_modes: List[str] = Field(default_factory=list)
    status: str = "PENDING"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
