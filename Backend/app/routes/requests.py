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
        sender_user = await db.users.find_one({"user_id": existing["sender_id"]})
        receiver_user = await db.users.find_one({"user_id": existing["receiver_id"]})
        sender_n = sender_user.get("name", "Unknown") if sender_user else "Unknown"
        receiver_n = receiver_user.get("name", "Unknown") if receiver_user else "Unknown"

        # Also get journey details for existing request
        ex_journey = await db.journeys.find_one({"user_id": existing["sender_id"], "is_active": True})
        ex_src = ex_journey.get("source") if ex_journey else None
        ex_dst = ex_journey.get("destination") if ex_journey else None
        ex_dep = ex_journey.get("departure_time") if ex_journey else None

        status_val = "accepted" if existing["status"] == "accepted" else "pending"

        return CompanionRequestResponse(
            id=str(existing["_id"]),
            sender_id=existing["sender_id"],
            sender_name=sender_n,
            receiver_id=existing["receiver_id"],
            receiver_name=receiver_n,
            status=status_val,
            created_at=existing["created_at"],
            updated_at=existing.get("updated_at", existing["created_at"]),
            sender_source=ex_src,
            sender_destination=ex_dst,
            sender_departure_time=ex_dep
        )

    # Fetch sender's active journey to get route details
    sender_journey = await db.journeys.find_one({"user_id": sender_id, "is_active": True})
    sender_src = sender_journey.get("source") if sender_journey else None
    sender_dst = sender_journey.get("destination") if sender_journey else None
    sender_dep = sender_journey.get("departure_time") if sender_journey else None

    doc = {
        "sender_id": sender_id,
        "receiver_id": receiver_id,
        "status": "pending",
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc)
    }

    res = await db.companion_requests.insert_one(doc)
    request_id = str(res.inserted_id)

    # Trigger real-time notification to receiver with journey details
    await manager.send_to_user(receiver_id, {
        "type": "companion_request",
        "request": {
            "id": request_id,
            "sender_id": sender_id,
            "sender_name": current_user["name"],
            "receiver_id": receiver_id,
            "receiver_name": receiver["name"],
            "status": "pending",
            "created_at": doc["created_at"].isoformat(),
            "sender_source": sender_src,
            "sender_destination": sender_dst,
            "sender_departure_time": sender_dep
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
        updated_at=doc["updated_at"],
        sender_source=sender_src,
        sender_destination=sender_dst,
        sender_departure_time=sender_dep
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
        
        # Get active journey of the sender for route details
        sender_journey = await db.journeys.find_one({"user_id": doc["sender_id"], "is_active": True})
        sender_src = sender_journey.get("source") if sender_journey else None
        sender_dst = sender_journey.get("destination") if sender_journey else None
        sender_dep = sender_journey.get("departure_time") if sender_journey else None

        results.append(CompanionRequestResponse(
            id=str(doc["_id"]),
            sender_id=doc["sender_id"],
            sender_name=sender.get("name", "Unknown") if sender else "Unknown",
            receiver_id=doc["receiver_id"],
            receiver_name=receiver.get("name", "Unknown") if receiver else "Unknown",
            status=doc["status"],
            created_at=doc["created_at"],
            updated_at=doc["updated_at"],
            sender_source=sender_src,
            sender_destination=sender_dst,
            sender_departure_time=sender_dep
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

    # Fetch journey details of sender
    sender_journey = await db.journeys.find_one({"user_id": request["sender_id"], "is_active": True})
    sender_src = sender_journey.get("source") if sender_journey else None
    sender_dst = sender_journey.get("destination") if sender_journey else None
    sender_dep = sender_journey.get("departure_time") if sender_journey else None

    return CompanionRequestResponse(
        id=request_id,
        sender_id=request["sender_id"],
        sender_name=sender.get("name", "Unknown") if sender else "Unknown",
        receiver_id=request["receiver_id"],
        receiver_name=receiver.get("name", "Unknown") if receiver else "Unknown",
        status=new_status,
        created_at=request["created_at"],
        updated_at=datetime.now(timezone.utc),
        sender_source=sender_src,
        sender_destination=sender_dst,
        sender_departure_time=sender_dep
    )
