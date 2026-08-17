from typing import List
from fastapi import APIRouter, Depends, status
from app.models.sos import SOSCreate, SOSResponse
from app.services.sos_service import SOSService
from app.utils.security import get_current_user

router = APIRouter(prefix="/sos", tags=["SOS Emergency Alert"])


@router.post("/trigger", response_model=SOSResponse, status_code=status.HTTP_201_CREATED, summary="Trigger SOS Emergency Alert")
async def trigger_sos(
    sos_in: SOSCreate,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Trigger an emergency SOS alert with current coordinates/address.
    Performs emergency contact notification workflow and stores event in MongoDB `sos_events`.
    """
    return await SOSService.create_sos_alert(current_user["user_id"], sos_in)


@router.get("/active", response_model=List[SOSResponse], summary="Get active SOS alerts")
async def get_active_sos_alerts(current_user: dict = Depends(get_current_user)):
    """
    Protected route: Retrieve all active emergency SOS alerts across the system.
    """
    return await SOSService.get_active_sos_alerts()


@router.put("/{sos_id}/resolve", response_model=SOSResponse, summary="Resolve an SOS alert")
async def resolve_sos(
    sos_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Mark an emergency SOS alert as resolved.
    """
    return await SOSService.resolve_sos_alert(sos_id, current_user["user_id"])
