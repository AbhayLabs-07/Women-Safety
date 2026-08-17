from typing import List
from fastapi import APIRouter, Depends, status
from app.models.rating import RatingCreate, RatingResponse
from app.services.rating_service import RatingService
from app.utils.security import get_current_user

router = APIRouter(prefix="/ratings", tags=["Companion Ratings"])


@router.post("", response_model=RatingResponse, status_code=status.HTTP_201_CREATED, summary="Rate a companion")
async def rate_companion(
    rating_in: RatingCreate,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Rate a companion user after a completed journey (1-5 stars + review & tags).
    Automatically updates recipient companion's aggregate score in MongoDB `users` collection.
    """
    return await RatingService.submit_rating(current_user["user_id"], rating_in)


@router.get("/companion/{companion_id}", response_model=List[RatingResponse], summary="Get companion ratings")
async def get_companion_ratings(
    companion_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Get list of ratings and feedback left for a target companion user.
    """
    return await RatingService.get_companion_ratings(companion_id)
