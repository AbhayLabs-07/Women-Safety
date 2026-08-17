from datetime import datetime, timezone
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from app.database.mongo import get_database
from app.models.companion_request import (
    CompanionRequestCreate,
    CompanionRequestUpdate,
    CompanionRequestResponse
)
from app.utils.security import get_current_user
from app.routes.presence import manager

router = APIRouter(prefix="/companion-requests", tags=["Companion Requests"])

@router.post("", response_model=CompanionRequestResponse, status_code=status.HTTP_201_CREATED, summary="Send companion request")
async def send_companion_request(
    req: CompanionRequestCreate,
    current_user: dict = Depends(get_current_user)
):
    db = get_database()
    sender_id = current_user["user_id"]
    receiver_id = req.receiver_id

    if sender_id == receiver_id:
        raise HTTPException(status_code=400, detail="Cannot send request to yourself")

    # Verify receiver exists
    receiver = await db.users.find_one({"user_id": receiver_id})
    if not receiver:
        raise HTTPException(status_code=404, detail="Receiver user not found")

    # Check for existing pending/accepted request
    existing = await db.companion_requests.find_one({
        "$or": [
            {"sender_id": sender_id, "receiver_id": receiver_id},
            {"sender_id": receiver_id, "receiver_id": sender_id}
        ],
        "status": {"$in": ["pending", "accepted"]}
    })

    if existing:
        if existing["status"] == "accepted":
            raise HTTPException(status_code=400, detail="Already companions")
        else:
            raise HTTPException(status_code=400, detail="Request already pending")

    doc = {
        "sender_id": sender_id,
        "receiver_id": receiver_id,
        "status": "pending",
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc)
    }

    res = await db.companion_requests.insert_one(doc)
    request_id = str(res.inserted_id)

    # Trigger real-time notification to receiver
    await manager.send_to_user(receiver_id, {
        "type": "companion_request",
        "request": {
            "id": request_id,
            "sender_id": sender_id,
            "sender_name": current_user["name"],
            "receiver_id": receiver_id,
            "receiver_name": receiver["name"],
            "status": "pending",
            "created_at": doc["created_at"].isoformat()
        }
    })

    return CompanionRequestResponse(
        id=request_id,
        sender_id=sender_id,
        sender_name=current_user["name"],
        receiver_id=receiver_id,
        receiver_name=receiver["name"],
        status="pending",
        created_at=doc["created_at"],
        updated_at=doc["updated_at"]
    )


@router.get("", response_model=list[CompanionRequestResponse], summary="Get companion requests")
async def list_companion_requests(
    type: str = "incoming", # incoming or outgoing
    current_user: dict = Depends(get_current_user)
):
    db = get_database()
    user_id = current_user["user_id"]

    query = {}
    if type == "incoming":
        query["receiver_id"] = user_id
    else:
        query["sender_id"] = user_id

    # Get requests sorted by date
    cursor = db.companion_requests.find(query).sort("created_at", -1)
    results = []

    async for doc in cursor:
        sender = await db.users.find_one({"user_id": doc["sender_id"]})
        receiver = await db.users.find_one({"user_id": doc["receiver_id"]})
        
        results.append(CompanionRequestResponse(
            id=str(doc["_id"]),
            sender_id=doc["sender_id"],
            sender_name=sender.get("name", "Unknown") if sender else "Unknown",
            receiver_id=doc["receiver_id"],
            receiver_name=receiver.get("name", "Unknown") if receiver else "Unknown",
            status=doc["status"],
            created_at=doc["created_at"],
            updated_at=doc["updated_at"]
        ))

    return results


@router.put("/{request_id}", response_model=CompanionRequestResponse, summary="Accept or Reject companion request")
async def update_companion_request(
    request_id: str,
    req: CompanionRequestUpdate,
    current_user: dict = Depends(get_current_user)
):
    db = get_database()
    user_id = current_user["user_id"]

    if not ObjectId.is_valid(request_id):
        raise HTTPException(status_code=400, detail="Invalid Request ID format")

    request = await db.companion_requests.find_one({"_id": ObjectId(request_id)})
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")

    new_status = req.status.lower()
    if new_status not in ["accepted", "rejected", "cancelled"]:
        raise HTTPException(status_code=400, detail="Invalid target status")

    # Authorization checks
    if new_status in ["accepted", "rejected"]:
        if request["receiver_id"] != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to update this request")
    elif new_status == "cancelled":
        if request["sender_id"] != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to cancel this request")

    if request["status"] != "pending":
        raise HTTPException(status_code=400, detail=f"Request is already {request['status']}")

    await db.companion_requests.update_one(
        {"_id": ObjectId(request_id)},
        {"$set": {"status": new_status, "updated_at": datetime.now(timezone.utc)}}
    )

    sender = await db.users.find_one({"user_id": request["sender_id"]})
    receiver = await db.users.find_one({"user_id": request["receiver_id"]})

    # Trigger real-time status update to both parties
    notify_party = request["sender_id"] if new_status in ["accepted", "rejected"] else request["receiver_id"]
    await manager.send_to_user(notify_party, {
        "type": "request_status_update",
        "request_id": request_id,
        "sender_id": request["sender_id"],
        "receiver_id": request["receiver_id"],
        "status": new_status
    })

    # Update state in matches collection to match statuses
    match_filter = {
        "$or": [
            {"user_1_id": request["sender_id"], "user_2_id": request["receiver_id"]},
            {"user_1_id": request["receiver_id"], "user_2_id": request["sender_id"]}
        ]
    }
    match_status = "ACCEPTED" if new_status == "accepted" else ("REJECTED" if new_status == "rejected" else "PENDING")
    await db.matches.update_many(match_filter, {"$set": {"status": match_status}})

    return CompanionRequestResponse(
        id=request_id,
        sender_id=request["sender_id"],
        sender_name=sender.get("name", "Unknown") if sender else "Unknown",
        receiver_id=request["receiver_id"],
        receiver_name=receiver.get("name", "Unknown") if receiver else "Unknown",
        status=new_status,
        created_at=request["created_at"],
        updated_at=datetime.now(timezone.utc)
    )
