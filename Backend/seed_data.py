import asyncio
from datetime import datetime, timezone
import bcrypt
from motor.motor_asyncio import AsyncIOMotorClient

import os
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", "women_safety_db")


def hash_pwd(password: str) -> str:
    pwd_bytes = password.encode("utf-8")
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(pwd_bytes, salt).decode("utf-8")


USERS = [
    {
        "user_id": "TCET001",
        "name": "Ananya Sharma",
        "email": "ananya.sharma@example.com",
        "phone": "+919876543210",
        "hashed_password": hash_pwd("Ananya@2026"),
        "is_verified": True,
        "average_rating": 4.9,
        "total_ratings": 8,
        "created_at": datetime.now(timezone.utc)
    },
    {
        "user_id": "TCET002",
        "name": "Sneha Patel",
        "email": "sneha.patel@example.com",
        "phone": "+919876543211",
        "hashed_password": hash_pwd("Sneha@2026"),
        "is_verified": True,
        "average_rating": 5.0,
        "total_ratings": 12,
        "created_at": datetime.now(timezone.utc)
    },
    {
        "user_id": "TCET003",
        "name": "Riya Sarvjeet",
        "email": "riya.sarvjeet@example.com",
        "phone": "+919876543212",
        "hashed_password": hash_pwd("Riya@2026"),
        "is_verified": True,
        "average_rating": 4.8,
        "total_ratings": 15,
        "created_at": datetime.now(timezone.utc)
    },
    {
        "user_id": "TCET004",
        "name": "Pooja Verma",
        "email": "pooja.verma@example.com",
        "phone": "+919876543213",
        "hashed_password": hash_pwd("Pooja@2026"),
        "is_verified": True,
        "average_rating": 4.7,
        "total_ratings": 5,
        "created_at": datetime.now(timezone.utc)
    },
    {
        "user_id": "TCET005",
        "name": "Kavita Singh",
        "email": "kavita.singh@example.com",
        "phone": "+919876543214",
        "hashed_password": hash_pwd("Kavita@2026"),
        "is_verified": True,
        "average_rating": 5.0,
        "total_ratings": 3,
        "created_at": datetime.now(timezone.utc)
    }
]

# Generate 20 more unique users
first_names = ["Aarti", "Bhavna", "Chitra", "Divya", "Esha", "Farah", "Gauri", "Hina", "Isha", "Jyoti", "Kiran", "Lata", "Maya", "Neha", "Ojas", "Priti", "Qurat", "Radha", "Sonia", "Tara"]
last_names = ["Gupta", "Mishra", "Jain", "Desai", "Rao", "Nair", "Kaur", "Menon", "Reddy", "Bhat", "Iyer", "Joshi", "Bose", "Das", "Roy", "Dutta", "Sen", "Pillai", "Dixit", "Kapoor"]

for i in range(6, 26):
    uid = f"TCET{i:03d}"
    fname = first_names[i-6]
    lname = last_names[i-6]
    name = f"{fname} {lname}"
    pwd_plain = f"{fname}@{2026+i}"
    
    USERS.append({
        "user_id": uid,
        "name": name,
        "email": f"{fname.lower()}.{lname.lower()}@example.com",
        "phone": f"+919876543{i:03d}",
        "hashed_password": hash_pwd(pwd_plain),
        "is_verified": True,
        "emergency_contacts": [
            {"name": f"{fname} Contact", "phone": f"+919876500{i:03d}", "relation": "Family"}
        ],
        "average_rating": 5.0,
        "total_ratings": 1,
        "created_at": datetime.now(timezone.utc)
    })


JOURNEYS = [
    {
        "user_id": "TCET001",
        "source": "Thakur College",
        "destination": "Virar",
        "departure_time": "19:00",
        "segments": [
            {
                "from": "Thakur College",
                "to": "Andheri",
                "transport": "Rickshaw"
            },
            {
                "from": "Andheri",
                "to": "Virar",
                "transport": "Train"
            }
        ],
        "is_active": True,
        "created_at": datetime.now(timezone.utc)
    },
    {
        "user_id": "TCET002",
        "source": "Thakur College",
        "destination": "Virar",
        "departure_time": "19:15",
        "segments": [
            {
                "from": "Thakur College",
                "to": "Andheri",
                "transport": "Rickshaw"
            },
            {
                "from": "Andheri",
                "to": "Virar",
                "transport": "Train"
            }
        ],
        "is_active": True,
        "created_at": datetime.now(timezone.utc)
    },
    {
        "user_id": "TCET003",
        "source": "Andheri",
        "destination": "Vasai",
        "departure_time": "19:05",
        "segments": [
            {
                "from": "Andheri",
                "to": "Vasai",
                "transport": "Train"
            }
        ],
        "is_active": True,
        "created_at": datetime.now(timezone.utc)
    }
]



async def seed():
    client = AsyncIOMotorClient(MONGO_URI)
    db = client[DATABASE_NAME]

    print("Cleaning existing collections...")
    await db.users.drop()
    await db.emergency_contacts.drop()
    await db.journeys.drop()
    await db.matches.drop()
    await db.messages.drop()
    await db.sos_events.drop()
    await db.ratings.drop()

    print("Seeding predefined verified users...")
    await db.users.insert_many(USERS)

    print("Seeding sample emergency contacts...")
    SAMPLE_CONTACTS = [
        {"user_id": "TCET001", "name": "Priya Sharma (Mother)", "phone": "+919876500001", "relation": "Parent", "created_at": datetime.now(timezone.utc)},
        {"user_id": "TCET001", "name": "Rohan Sharma (Brother)", "phone": "+919876500002", "relation": "Sibling", "created_at": datetime.now(timezone.utc)},
        {"user_id": "TCET002", "name": "Meena Patel (Mother)", "phone": "+919876500003", "relation": "Parent", "created_at": datetime.now(timezone.utc)},
        {"user_id": "TCET003", "name": "Sunita Yadav (Mother)", "phone": "+919876500004", "relation": "Parent", "created_at": datetime.now(timezone.utc)}
    ]
    await db.emergency_contacts.insert_many(SAMPLE_CONTACTS)

    print("Seeding sample journeys...")
    await db.journeys.insert_many(JOURNEYS)

    print("\nDatabase Seeding Complete!")
    print("Predefined Users Available:")
    passwords = {
        "TCET001": "Ananya@2026",
        "TCET002": "Sneha@2026",
        "TCET003": "Riya@2026",
        "TCET004": "Pooja@2026",
        "TCET005": "Kavita@2026"
    }
    for i in range(6, 26):
        fname = first_names[i-6]
        passwords[f"TCET{i:03d}"] = f"{fname}@{2026+i}"
    for u in USERS:
        uid = u['user_id']
        print(f"  - User ID: {uid} | Password: {passwords[uid]} | Name: {u['name']}")

    client.close()


if __name__ == "__main__":
    asyncio.run(seed())
