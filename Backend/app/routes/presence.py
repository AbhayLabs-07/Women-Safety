import asyncio
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, Query, status
from app.database.mongo import get_database
from app.utils.security import get_current_user, settings
from jose import jwt
from typing import Optional

router = APIRouter(prefix="/presence", tags=["Presence & Real-Time"])

# WebSocket connection manager to handle real-time notifications
class ConnectionManager:
    def __init__(self):
        # Maps user_id -> list of active WebSocket connections
        self.active_connections: dict[str, list[WebSocket]] = {}

    async def connect(self, user_id: str, websocket: WebSocket):
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        self.active_connections[user_id].append(websocket)

    def disconnect(self, user_id: str, websocket: WebSocket):
        if user_id in self.active_connections:
            if websocket in self.active_connections[user_id]:
                self.active_connections[user_id].remove(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]

    async def send_to_user(self, user_id: str, message: dict):
        if user_id in self.active_connections:
            for ws in list(self.active_connections[user_id]):
                try:
                    await ws.send_json(message)
                except Exception:
                    self.disconnect(user_id, ws)

    async def broadcast(self, message: dict):
        for user_id, connections in list(self.active_connections.items()):
            for ws in list(connections):
                try:
                    await ws.send_json(message)
                except Exception:
                    self.disconnect(user_id, ws)

manager = ConnectionManager()

async def get_ws_user(token: str) -> Optional[dict]:
    if not token:
        return None
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id = payload.get("sub")
        if not user_id:
            return None
        db = get_database()
        return await db.users.find_one({"user_id": user_id})
    except Exception:
        return None

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = Query(None)):
    user = await get_ws_user(token)
    if not user:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    user_id = user["user_id"]
    await manager.connect(user_id, websocket)
    
    # Mark user online in DB
    db = get_database()
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"is_online": True, "last_seen": datetime.now(timezone.utc)}}
    )
    
    # Broadcast status change
    await manager.broadcast({
        "type": "presence_change",
        "user_id": user_id,
        "status": "online"
    })
    print(f"[WS CONNECT] User {user_id} is online.")

    try:
        while True:
            # Maintain connection, wait for client messages (ping/heartbeats)
            data = await websocket.receive_text()
            # Update last_seen on any activity
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {"is_online": True, "last_seen": datetime.now(timezone.utc)}}
            )
    except WebSocketDisconnect:
        manager.disconnect(user_id, websocket)
        # Check if user has no more open connections before marking offline
        if user_id not in manager.active_connections:
            is_demo_user = settings.DEMO_MODE and user_id.startswith("TCET") and len(user_id) == 7 and user_id[4:].isdigit() and 1 <= int(user_id[4:]) <= 25
            if not is_demo_user:
                await db.users.update_one(
                    {"user_id": user_id},
                    {"$set": {"is_online": False, "last_seen": datetime.now(timezone.utc)}}
                )
                await manager.broadcast({
                    "type": "presence_change",
                    "user_id": user_id,
                    "status": "offline"
                })
                print(f"[WS DISCONNECT] User {user_id} is offline.")
    except Exception as e:
        print(f"[WS ERROR] User {user_id} error: {e}")
        manager.disconnect(user_id, websocket)


@router.post("/heartbeat", summary="Post presence heartbeat")
async def presence_heartbeat(current_user: dict = Depends(get_current_user)):
    db = get_database()
    user_id = current_user["user_id"]
    
    was_online = current_user.get("is_online", False)
    
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"is_online": True, "last_seen": datetime.now(timezone.utc)}}
    )
    
    if not was_online:
        await manager.broadcast({
            "type": "presence_change",
            "user_id": user_id,
            "status": "online"
        })
        
    return {"status": "ok", "is_online": True}


@router.post("/logout", summary="Post presence logout")
async def presence_logout(current_user: dict = Depends(get_current_user)):
    db = get_database()
    user_id = current_user["user_id"]
    
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"is_online": False, "last_seen": datetime.now(timezone.utc) - timedelta(minutes=10)}}
    )
    
    await manager.broadcast({
        "type": "presence_change",
        "user_id": user_id,
        "status": "offline"
    })
    
    # Close any active websocket connections for this user
    if user_id in manager.active_connections:
        for ws in list(manager.active_connections[user_id]):
            try:
                await ws.close()
            except Exception:
                pass
        del manager.active_connections[user_id]
        
    return {"status": "ok"}


@router.get("/stats", summary="Get real-time presence and safety statistics")
async def get_safety_stats():
    db = get_database()
    active_users = await db.users.count_documents({"is_online": True})
    verified_students = await db.users.count_documents({})
    completed_journeys = await db.journeys.count_documents({"is_active": False})
    
    # Calculate average rating
    pipeline = [
        {"$group": {"_id": None, "avg_rating": {"$avg": "$average_rating"}}}
    ]
    avg_rating_cursor = db.users.aggregate(pipeline)
    avg_rating_list = await avg_rating_cursor.to_list(length=1)
    avg_rating = 4.8
    if avg_rating_list and avg_rating_list[0]["avg_rating"] is not None:
        avg_rating = round(avg_rating_list[0]["avg_rating"], 1)
        
    return {
        "active_users": active_users,
        "verified_students": verified_students,
        "completed_journeys": completed_journeys,
        "average_rating": f"{avg_rating} / 5"
    }


# Periodic offline cleanup background loop (runs in FastAPI lifespan context)
async def presence_cleanup_loop():
    while True:
        try:
            await asyncio.sleep(10)
            db = get_database()
            if db is not None:
                # Find users who are marked online but haven't sent heartbeat in 30 seconds
                cutoff = datetime.now(timezone.utc) - timedelta(seconds=30)
                query = {
                    "is_online": True,
                    "last_seen": {"$lt": cutoff}
                }
                if settings.DEMO_MODE:
                    demo_ids = [f"TCET{i:03d}" for i in range(1, 26)]
                    query["user_id"] = {"$nin": demo_ids}
                cursor = db.users.find(query)
                offline_users = await cursor.to_list(length=100)
                for u in offline_users:
                    user_id = u["user_id"]
                    # If they have no active websocket connection, mark them offline
                    if user_id not in manager.active_connections:
                        await db.users.update_one(
                            {"user_id": user_id},
                            {"$set": {"is_online": False}}
                        )
                        await manager.broadcast({
                            "type": "presence_change",
                            "user_id": user_id,
                            "status": "offline"
                        })
                        print(f"[CLEANUP] User {user_id} timed out and is now offline.")
        except asyncio.CancelledError:
            break
        except Exception as e:
            print(f"[CLEANUP ERROR] presence_cleanup_loop: {e}")
