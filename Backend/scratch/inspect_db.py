import sys
import os
import asyncio
from datetime import datetime, timezone

# Add parent path to import app modules
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "AI Model")))

from app.database.mongo import connect_to_mongo, get_database, close_mongo_connection
import journey_compatibility
import compatibility_engine

async def main():
    await connect_to_mongo()
    db = get_database()
    
    print("=== USERS ===")
    users = await db.users.find().to_list(length=100)
    for u in users:
        print(f"User ID: {u.get('user_id')}, Name: {u.get('name')}, Online: {u.get('is_online')}, Last Seen: {u.get('last_seen')}")
        
    print("\n=== ACTIVE JOURNEYS ===")
    journeys = await db.journeys.find().to_list(length=100)
    for j in journeys:
        print(f"User ID: {j.get('user_id')}, Source: {j.get('source')}, Dest: {j.get('destination')}, Active: {j.get('is_active')}, Created At: {j.get('created_at')}")

    print("\n=== MATCHES ===")
    matches = await db.matches.find().to_list(length=100)
    for m in matches:
        print(f"User 1: {m.get('user_1_id')}, User 2: {m.get('user_2_id')}, Score: {m.get('compatibility_score')}, Status: {m.get('status')}")

    print("\n=== REQUESTS ===")
    reqs = await db.companion_requests.find().to_list(length=100)
    for r in reqs:
        print(f"Sender: {r.get('sender_id')}, Recipient: {r.get('receiver_id')}, Status: {r.get('status')}")

    await close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(main())
