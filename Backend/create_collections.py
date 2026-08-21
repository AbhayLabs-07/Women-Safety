import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

MONGO_URI = "mongodb://localhost:27017"
TARGET_DATABASES = ["women_safety_db", "womensafety"]

ALL_COLLECTIONS = [
    "users",
    "journeys",
    "emergency_contacts",
    "matches",
    "messages",
    "sos_events",
    "ratings",
    "live_tracking_sessions",
    "tracking_tokens"
]

async def create_all_collections():
    print(f"Connecting to MongoDB at {MONGO_URI}...")
    client = AsyncIOMotorClient(MONGO_URI)

    for db_name in TARGET_DATABASES:
        db = client[db_name]
        existing_collections = await db.list_collection_names()
        print(f"\n==========================================")
        print(f"Database: '{db_name}'")
        print(f"Existing collections: {existing_collections}")
        print(f"==========================================")

        for col_name in ALL_COLLECTIONS:
            if col_name not in existing_collections:
                await db.create_collection(col_name)
                print(f"  [Created] collection: '{col_name}'")
            else:
                print(f"  [Exists] collection: '{col_name}'")

        print(f"\nSetting up indexes for '{db_name}'...")
        await db.users.create_index("user_id", unique=True)
        await db.journeys.create_index([("user_id", 1), ("departure_time", 1)])
        await db.emergency_contacts.create_index([("user_id", 1)])
        await db.matches.create_index([("user_1_id", 1), ("user_2_id", 1)])
        await db.messages.create_index([("sender_id", 1), ("receiver_id", 1), ("timestamp", 1)])
        await db.sos_events.create_index([("user_id", 1), ("status", 1)])
        await db.ratings.create_index([("companion_id", 1)])
        
        await db.live_tracking_sessions.create_index("session_id", unique=True)
        await db.live_tracking_sessions.create_index([("user_id", 1), ("status", 1)])
        await db.live_tracking_sessions.create_index("companion_id")
        await db.live_tracking_sessions.create_index("last_location_at")

        await db.tracking_tokens.create_index("token", unique=True)
        await db.tracking_tokens.create_index("expires_at", expireAfterSeconds=0)
        await db.tracking_tokens.create_index([("session_id", 1), ("token", 1)])

        print(f"  [Setup] All indexes setup for '{db_name}'.")

        updated_collections = await db.list_collection_names()
        print(f"\nFinal collections summary for '{db_name}':")
        for name in sorted(updated_collections):
            count = await db[name].count_documents({})
            print(f"   [Coll] {name} ({count} documents)")

    client.close()

if __name__ == "__main__":
    asyncio.run(create_all_collections())
