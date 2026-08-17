from typing import List
from fastapi import APIRouter, Depends, status
from app.models.journey import JourneyCreate, JourneyUpdate, JourneyResponse
from app.services.journey_service import JourneyService
from app.utils.security import get_current_user

router = APIRouter(prefix="/journeys", tags=["Journeys"])


@router.post("", response_model=JourneyResponse, status_code=status.HTTP_201_CREATED, summary="Create a new Journey")
async def create_journey(
    journey_in: JourneyCreate,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Create a new journey schedule for the authenticated user.
    """
    user_id = current_user["user_id"]
    return await JourneyService.create_journey(user_id, journey_in)


@router.get("", response_model=List[JourneyResponse], summary="Get logged-in user's journeys")
async def get_my_journeys(current_user: dict = Depends(get_current_user)):
    """
    Protected route: Retrieve all journeys associated with the authenticated user.
    """
    return await JourneyService.get_user_journeys(current_user["user_id"])


@router.get("/{journey_id}", response_model=JourneyResponse, summary="Get journey details by ID")
async def get_journey_by_id(
    journey_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Fetch details for a specific journey by ID.
    """
    return await JourneyService.get_journey(journey_id)


@router.put("/{journey_id}", response_model=JourneyResponse, summary="Update an existing journey")
async def update_journey(
    journey_id: str,
    journey_update: JourneyUpdate,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Update source, destination, departure time, or route segments.
    """
    return await JourneyService.update_journey(journey_id, current_user["user_id"], journey_update)


@router.delete("/{journey_id}", summary="Delete a journey")
async def delete_journey(
    journey_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Delete/cancel a scheduled journey.
    """
    return await JourneyService.delete_journey(journey_id, current_user["user_id"])
