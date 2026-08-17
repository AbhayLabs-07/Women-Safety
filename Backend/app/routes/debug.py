from fastapi import APIRouter, Depends, HTTPException, status
from app.database.mongo import get_database
from app.utils.security import get_current_user
import os
import subprocess

router = APIRouter(prefix="/debug", tags=["Debug"])

def is_debug_mode():
    val = os.getenv("DEBUG_API_ENABLED", "True")
    return val.lower() in ("true", "1", "yes")

@router.get("/db-summary", summary="Get Database Summary")
async def get_db_summary():
    if not is_debug_mode():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Debug mode disabled")

    db = get_database()
    
    # Define the collections to check
    collections = ["users", "admins", "journeys", "matches", "messages", "sos_events", "emergency_contacts", "ratings"]
    
    summary = {}
    for coll in collections:
        count = await db[coll].count_documents({})
        summary[coll] = count
        
    return summary

@router.get("/db/{collection_name}", summary="Get Database Collection Data")
async def get_db_collection(collection_name: str):
    if not is_debug_mode():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Debug mode disabled")

    db = get_database()
    
    allowed_collections = ["users", "admins", "journeys", "matches", "messages", "sos_events", "emergency_contacts", "ratings"]
    if collection_name not in allowed_collections:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found or access denied")

    cursor = db[collection_name].find({}).limit(100)
    records = []
    
    async for doc in cursor:
        doc["_id"] = str(doc["_id"])  # convert ObjectId to string
        # Sanitize sensitive fields
        if "password" in doc:
            doc["password"] = "[REDACTED]"
        if "hashed_password" in doc:
            doc["hashed_password"] = "[REDACTED]"
            
        records.append(doc)
        
    return {"collection": collection_name, "count": len(records), "records": records}


@router.post("/run-tests", summary="Run Backend pytest suite")
async def run_backend_tests():
    if not is_debug_mode():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Debug mode disabled")
    
    try:
        # Run pytest inside the backend directory
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        # Try running venv python test command
        venv_pytest = os.path.join(backend_dir, "venv", "Scripts", "pytest.exe")
        cmd = [venv_pytest, "-v"] if os.path.exists(venv_pytest) else ["pytest", "-v"]
        
        res = subprocess.run(cmd, capture_output=True, text=True, cwd=backend_dir)
        return {
            "exit_code": res.returncode,
            "stdout": res.stdout,
            "stderr": res.stderr
        }
    except Exception as e:
        return {
            "exit_code": -1,
            "stdout": "",
            "stderr": str(e)
        }

