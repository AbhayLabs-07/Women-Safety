from typing import List
from fastapi import APIRouter, Depends, status
from app.models.chat import MessageCreate, MessageResponse
from app.services.chat_service import ChatService
from app.utils.security import get_current_user

router = APIRouter(prefix="/chat", tags=["Chat & Messaging"])


@router.post("/send", response_model=MessageResponse, status_code=status.HTTP_201_CREATED, summary="Send direct message")
async def send_message(
    message_in: MessageCreate,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Send a direct message to a verified companion.
    """
    return await ChatService.send_message(current_user["user_id"], message_in)


@router.get("/history/{companion_id}", response_model=List[MessageResponse], summary="Get chat conversation history")
async def get_conversation_history(
    companion_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Protected route: Retrieve message history between authenticated user and specified companion user.
    """
    return await ChatService.get_conversation(current_user["user_id"], companion_id)
