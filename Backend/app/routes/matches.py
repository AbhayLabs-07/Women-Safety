from typing import List
from fastapi import APIRouter, Depends
from app.models.match import MatchRequest, MatchResponse
from app.services.matching_service import MatchingService
from app.utils.security import get_current_user

router = APIRouter(prefix="/matches", tags=["Companion Matching"])


@router.post("/find", response_model=List[MatchResponse], summary="Find companion matches for a journey")
async def find_companion_matches(
    req: MatchRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Compares the user's journey against active journeys of other verified women users,
    calculates compatibility score, and stores/returns matches.
    """
    return await MatchingService.find_and_store_matches(current_user["user_id"], req.journey_id)


@router.get("", response_model=List[MatchResponse], summary="Get all companion matches for logged-in user")
async def get_my_matches(current_user: dict = Depends(get_current_user)):
    """
    Protected route: Retrieve all stored matched companions for the authenticated user.
    """
    return await MatchingService.get_user_matches(current_user["user_id"])
