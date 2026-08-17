from datetime import datetime, timezone
from typing import List, Optional
from pydantic import BaseModel, Field


class RatingCreate(BaseModel):
    companion_id: str = Field(..., example="TCET002")
    journey_id: Optional[str] = Field(None, example="65cc1234567890abcdef1234")
    rating: int = Field(..., ge=1, le=5, example=5)
    review: Optional[str] = Field(None, example="Great companion! We traveled together safely on the train.")
    tags: List[str] = Field(default_factory=list, example=["Punctual", "Safe Travel", "Friendly"])


class RatingResponse(BaseModel):
    id: str
    rater_id: str
    companion_id: str
    journey_id: Optional[str] = None
    rating: int
    review: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
