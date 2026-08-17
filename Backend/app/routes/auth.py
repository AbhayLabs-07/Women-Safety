from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from app.models.user import LoginRequest, Token, UserResponse, EmergencyContact, UserCreate
from app.services.auth_service import AuthService
from app.database.mongo import get_database
from app.utils.security import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED, summary="Register and save new user information in MongoDB")
async def register(user_data: UserCreate):
    """
    Registers a new user and saves their information directly into the MongoDB database `users` collection.
    """
    return await AuthService.register_user(user_data)


@router.post("/login", response_model=Token, summary="Login with User ID and Password")
async def login(credentials: LoginRequest):
    """
    Authenticates predefined verified user using User ID (e.g. `TCET001`) and Password.
    Returns JWT access token.
    """
    return await AuthService.authenticate_user(credentials)


@router.post("/token", response_model=Token, summary="OAuth2 compatible token login", include_in_schema=False)
async def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends()):
    credentials = LoginRequest(user_id=form_data.username, password=form_data.password)
    return await AuthService.authenticate_user(credentials)


from datetime import datetime, timezone

@router.get("/me", response_model=UserResponse, summary="Get current logged in user profile")
async def get_my_profile(current_user: dict = Depends(get_current_user)):
    """
    Protected route: Returns authenticated user profile details.
    """
    return UserResponse(
        user_id=current_user["user_id"],
        name=current_user["name"],
        email=current_user["email"],
        phone=current_user["phone"],
        is_verified=current_user.get("is_verified", True),
        average_rating=current_user.get("average_rating", 5.0),
        total_ratings=current_user.get("total_ratings", 0),
        created_at=current_user.get("created_at") or datetime.now(timezone.utc)
    )


@router.post("/contacts", response_model=EmergencyContact, status_code=201, summary="Add an emergency contact")
async def add_emergency_contact(contact: EmergencyContact, current_user: dict = Depends(get_current_user)):
    db = get_database()
    doc = contact.model_dump(exclude={"id"}) if hasattr(contact, "model_dump") else contact.dict(exclude={"id"})
    doc["user_id"] = current_user["user_id"] # Force user_id to be the logged-in user
    
    res = await db.emergency_contacts.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    return EmergencyContact(**doc)


@router.get("/contacts", response_model=list[EmergencyContact], summary="Get user emergency contacts")
async def get_emergency_contacts(current_user: dict = Depends(get_current_user)):
    db = get_database()
    cursor = db.emergency_contacts.find({"user_id": current_user["user_id"]})
    contacts = []
    async for doc in cursor:
        doc["id"] = str(doc["_id"])
        contacts.append(EmergencyContact(**doc))
    return contacts


@router.delete("/contacts/{contact_id}", summary="Delete an emergency contact")
async def delete_emergency_contact(contact_id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    from bson import ObjectId
    from fastapi import HTTPException
    if not ObjectId.is_valid(contact_id):
        raise HTTPException(status_code=400, detail="Invalid Contact ID format")
    res = await db.emergency_contacts.delete_one({"_id": ObjectId(contact_id), "user_id": current_user["user_id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contact not found")
    return {"status": "success", "message": "Contact deleted"}


