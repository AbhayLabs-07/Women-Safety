from typing import Optional
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, Query, HTTPException, status
from app.utils.security import get_current_user
from app.database.mongo import get_database
from app.models.tracking import (
    TrackingSessionCreate,
    TrackingSessionResponse,
    TrackingTokenResponse,
    LocationUpdate
)
from app.services.tracking_service import TrackingService

router = APIRouter(prefix="/tracking", tags=["Live Location Tracking"])


# Real-time WebSocket connection manager
class TrackingConnectionManager:
    def __init__(self):
        # session_id -> list of {"user_id": str, "websocket": WebSocket}
        self.active_connections: dict[str, list[dict]] = {}

    async def connect(self, session_id: str, user_id: str, websocket: WebSocket):
        await websocket.accept()
        if session_id not in self.active_connections:
            self.active_connections[session_id] = []
        self.active_connections[session_id].append({
            "user_id": user_id,
            "websocket": websocket
        })

    def disconnect(self, session_id: str, websocket: WebSocket):
        if session_id in self.active_connections:
            connections = self.active_connections[session_id]
            for conn in list(connections):
                if conn["websocket"] == websocket:
                    connections.remove(conn)
            if not self.active_connections[session_id]:
                del self.active_connections[session_id]

    async def broadcast_to_session(self, session_id: str, sender_id: str, message: dict):
        if session_id in self.active_connections:
            for conn in list(self.active_connections[session_id]):
                if conn["user_id"] != sender_id:
                    try:
                        await conn["websocket"].send_json(message)
                    except Exception:
                        self.disconnect(session_id, conn["websocket"])

    async def broadcast_session_ended(self, session_id: str):
        if session_id in self.active_connections:
            for conn in list(self.active_connections[session_id]):
                try:
                    await conn["websocket"].send_json({
                        "type": "session_ended",
                        "session_id": session_id
                    })
                except Exception:
                    pass


tracking_manager = TrackingConnectionManager()


@router.post("/start", response_model=TrackingSessionResponse, status_code=status.HTTP_201_CREATED, summary="Start a new live location tracking session")
async def start_tracking_session(
    req: TrackingSessionCreate,
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["user_id"]
    session_data = await TrackingService.start_session(
        user_id=user_id,
        companion_id=req.companion_id,
        journey_id=req.journey_id,
        destination=req.destination
    )
    return TrackingSessionResponse(**session_data)


@router.get("/active", response_model=Optional[TrackingSessionResponse], summary="Retrieve current active tracking session")
async def get_active_tracking_session(current_user: dict = Depends(get_current_user)):
    user_id = current_user["user_id"]
    session_data = await TrackingService.get_active_session(user_id)
    if not session_data:
        return None
    return TrackingSessionResponse(**session_data)


@router.get("/{session_id}", response_model=TrackingSessionResponse, summary="Get tracking session metadata by ID")
async def get_tracking_session(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["user_id"]
    session_data = await TrackingService.get_session(session_id, user_id)
    return TrackingSessionResponse(**session_data)


@router.post("/{session_id}/stop", response_model=TrackingSessionResponse, summary="Stop/Complete location sharing for a session")
async def stop_tracking_session(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["user_id"]
    session_data = await TrackingService.stop_session(session_id, user_id)
    
    # Broadcast session ended notification via websockets
    await tracking_manager.broadcast_session_ended(session_id)
    
    return TrackingSessionResponse(**session_data)


@router.post("/{session_id}/token", response_model=TrackingTokenResponse, summary="Generate a short-lived single-use WebSocket tracking token")
async def generate_tracking_token(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["user_id"]
    token_data = await TrackingService.generate_tracking_token(session_id, user_id)
    return TrackingTokenResponse(**token_data)


@router.websocket("/ws/{session_id}")
async def tracking_websocket_endpoint(websocket: WebSocket, session_id: str, token: str = Query(None)):
    # Verify temporary single-use tracking token
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return
        
    user_id = await TrackingService.verify_tracking_token(session_id, token)
    if not user_id:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # Check database to fetch profile (confirming user is verified/exists)
    db = get_database()
    user = await db.users.find_one({"user_id": user_id})
    if not user:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # Load session and verify user matches details
    session = await db.live_tracking_sessions.find_one({"session_id": session_id})
    if not session:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # Validate active state
    if session["status"] != "ACTIVE":
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # Connect WebSocket in manager
    await tracking_manager.connect(session_id, user_id, websocket)

    try:
        if user_id == session["user_id"]:
            # Owner loop: receives and processes coordinates updates
            while True:
                data = await websocket.receive_json()
                
                # Parse & Validate LocationUpdate schema
                try:
                    loc = LocationUpdate(**data)
                except Exception:
                    # Ignore malformed or validation failed payloads (privacy logging respected: NO GPS data printed)
                    continue

                # Save coordinate in MongoDB
                await TrackingService.update_location(session_id, user_id, loc)

                # Broadcast location update to other subscribers (i.e. authorized companion)
                # PRIVACY PRESERVED: Raw details only go to companion, no logging of coordinates
                await tracking_manager.broadcast_to_session(
                    session_id=session_id,
                    sender_id=user_id,
                    message={
                        "type": "location_update",
                        "session_id": session_id,
                        "user_id": user_id,
                        "location": loc.model_dump()
                    }
                )
        else:
            # Companion loop: keeps socket open to receive notifications from owner
            while True:
                # Discard any client messages sent by the companion
                await websocket.receive_text()
    except WebSocketDisconnect:
        tracking_manager.disconnect(session_id, websocket)
    except Exception:
        tracking_manager.disconnect(session_id, websocket)
