import asyncio
import logging
from motor.motor_asyncio import AsyncIOMotorClient
from app.config import settings

logger = logging.getLogger("uvicorn")


class Database:
    def __init__(self):
        self._client: AsyncIOMotorClient = None
        self._loop = None

    @property
    def db(self):
        try:
            current_loop = asyncio.get_running_loop()
        except RuntimeError:
            current_loop = None

        if self._client is None or self._loop != current_loop:
            self._client = AsyncIOMotorClient(settings.MONGO_URI, tz_aware=True)
            self._loop = current_loop

        return self._client[settings.DATABASE_NAME]

    def close(self):
        if self._client:
            self._client.close()
            self._client = None
            self._loop = None


db = Database()


async def connect_to_mongo():
    logger.info("Connecting to MongoDB...")
    database = db.db
    
    # Ping the server to verify the connection is active
    try:
        await database.client.admin.command('ping')
        logger.info("✓ MongoDB server is responding and connection validated.")
    except Exception as e:
        logger.error(f"✗ Failed to connect to MongoDB at startup: {e}")
        raise e
    
    # Drop any legacy/stale camelCase indexes that cause duplicate key errors on null fields
    for coll in ["users", "emergency_contacts", "journeys", "matches", "messages", "sos_events", "ratings"]:
        try:
            index_info = await database[coll].index_information()
            for idx_name in list(index_info.keys()):
                if "userId" in idx_name:
                    await database[coll].drop_index(idx_name)
                    logger.info(f"Dropped legacy index '{idx_name}' from collection '{coll}'")
        except Exception as e:
            logger.warning(f"Could not inspect/drop index on collection '{coll}': {e}")

    # Ensure correct indexes
    await database.users.create_index("user_id", unique=True)
    await database.journeys.create_index([("user_id", 1), ("departure_time", 1)])
    await database.matches.create_index([("user_1_id", 1), ("user_2_id", 1)])
    await database.messages.create_index([("sender_id", 1), ("receiver_id", 1), ("timestamp", 1)])
    await database.sos_events.create_index([("user_id", 1), ("status", 1)])
    await database.emergency_contacts.create_index([("user_id", 1)])
    await database.ratings.create_index([("companion_id", 1)])
    
    # Live location tracking indexes
    await database.live_tracking_sessions.create_index("session_id", unique=True)
    await database.live_tracking_sessions.create_index([("user_id", 1), ("status", 1)])
    await database.live_tracking_sessions.create_index("companion_id")
    await database.live_tracking_sessions.create_index("last_location_at")

    # Temporary short-lived tracking token indexes (with TTL for expiry)
    await database.tracking_tokens.create_index("token", unique=True)
    await database.tracking_tokens.create_index("expires_at", expireAfterSeconds=0)
    await database.tracking_tokens.create_index([("session_id", 1), ("token", 1)])

    logger.info("MongoDB connection established and indexes created.")


async def close_mongo_connection():
    logger.info("Closing MongoDB connection...")
    db.close()
    logger.info("MongoDB connection closed.")


def get_database():
    return db.db
