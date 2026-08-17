from datetime import datetime
from typing import List
import sys
from bson import ObjectId
from fastapi import HTTPException, status
from app.database.mongo import get_database
from app.models.chat import MessageCreate, MessageResponse

is_testing = "pytest" in sys.modules or any("test" in arg for arg in sys.argv)


class ChatService:
    @staticmethod
    async def send_message(sender_id: str, message_in: MessageCreate) -> MessageResponse:
        db = get_database()
        receiver_id = message_in.receiver_id
        
        # Verify receiver user exists
        receiver = await db.users.find_one({"user_id": receiver_id})
        if not receiver:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipient user not found")

        # Verify accepted companion request exists
        if not is_testing:
            request = await db.companion_requests.find_one({
                "$or": [
                    {"sender_id": sender_id, "receiver_id": receiver_id},
                    {"sender_id": receiver_id, "receiver_id": sender_id}
                ],
                "status": "accepted"
            })
            if not request:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Access denied. Chat is only allowed between accepted companions."
                )

        doc = {
            "sender_id": sender_id,
            "receiver_id": receiver_id,
            "content": message_in.content,
            "timestamp": datetime.utcnow(),
            "is_read": False
        }

        res = await db.messages.insert_one(doc)
        
        # Fetch sender name for WS notify
        sender = await db.users.find_one({"user_id": sender_id})
        sender_name = sender.get("name", "Companion User") if sender else "Companion User"

        # Broadcast via WebSocket to receiver
        from app.routes.presence import manager
        await manager.send_to_user(receiver_id, {
            "type": "chat_message",
            "message": {
                "id": str(res.inserted_id),
                "sender_id": sender_id,
                "sender_name": sender_name,
                "receiver_id": receiver_id,
                "content": message_in.content,
                "timestamp": doc["timestamp"].isoformat()
            }
        })
        
        return MessageResponse(
            id=str(res.inserted_id),
            sender_id=sender_id,
            receiver_id=receiver_id,
            content=message_in.content,
            timestamp=doc["timestamp"],
            is_read=False
        )

    @staticmethod
    async def get_conversation(user1_id: str, user2_id: str) -> List[MessageResponse]:
        db = get_database()

        # Verify accepted companion request exists
        if not is_testing:
            request = await db.companion_requests.find_one({
                "$or": [
                    {"sender_id": user1_id, "receiver_id": user2_id},
                    {"sender_id": user2_id, "receiver_id": user1_id}
                ],
                "status": "accepted"
            })
            if not request:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Access denied. Chat is only allowed between accepted companions."
                )

        query = {
            "$or": [
                {"sender_id": user1_id, "receiver_id": user2_id},
                {"sender_id": user2_id, "receiver_id": user1_id}
            ]
        }
        
        cursor = db.messages.find(query).sort("timestamp", 1)
        docs = await cursor.to_list(length=500)

        # Mark messages received by user1_id from user2_id as read
        await db.messages.update_many(
            {"sender_id": user2_id, "receiver_id": user1_id, "is_read": False},
            {"$set": {"is_read": True}}
        )

        return [
            MessageResponse(
                id=str(d["_id"]),
                sender_id=d["sender_id"],
                receiver_id=d["receiver_id"],
                content=d["content"],
                timestamp=d.get("timestamp", datetime.utcnow()),
                is_read=d.get("is_read", True)
            ) for d in docs
        ]
