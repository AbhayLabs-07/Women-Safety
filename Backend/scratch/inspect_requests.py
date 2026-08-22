import asyncio
import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.database.mongo import connect_to_mongo, get_database, close_mongo_connection

async def inspect():
    await connect_to_mongo()
    db = get_database()
    requests = await db.companion_requests.find({}).to_list(length=100)
    print("=== COMPANION REQUESTS IN DB ===")
    for r in requests:
        print(f"ID: {r['_id']} (Type: {type(r['_id'])}) | Sender: {r.get('sender_id')} | Receiver: {r.get('receiver_id')} | Status: {r.get('status')}")
    await close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(inspect())
