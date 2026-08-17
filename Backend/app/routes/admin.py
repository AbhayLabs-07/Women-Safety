from fastapi import APIRouter
from app.services.admin_service import AdminService
from app.models.user import UserCreate

router = APIRouter(prefix="/admin", tags=["Admin Verification"])

@router.get("/users", summary="Get all users for admin review")
async def get_all_users():
    """
    Admin route: Retrieve all users and their verification status.
    """
    return await AdminService.get_all_users()

@router.put("/users/{user_id}/verify", summary="Toggle user verification status")
async def toggle_verification(user_id: str, is_verified: bool):
    """
    Admin route: Set a user's is_verified flag to True or False.
    """
    return await AdminService.toggle_verification(user_id, is_verified)

@router.delete("/users/{user_id}", summary="Delete a user")
async def delete_user(user_id: str):
    """
    Admin route: Permanently delete a user from the database.
    """
    return await AdminService.delete_user(user_id)

@router.post("/users", summary="Create a new user", status_code=201)
async def create_user(user_in: UserCreate):
    """
    Admin route: Add a new user with a securely hashed password.
    """
    return await AdminService.create_user(user_in)
