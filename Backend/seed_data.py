import asyncio
from datetime import datetime, timezone
import bcrypt
from motor.motor_asyncio import AsyncIOMotorClient
import os
import sys

# Ensure paths are set correctly for backend imports
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "AI Model"))

# Set environment variables for config
os.environ["MONGO_URI"] = os.getenv("MONGO_URI", "mongodb://localhost:27017")
os.environ["DATABASE_NAME"] = os.getenv("DATABASE_NAME", "women_safety_db")
os.environ["SECRET_KEY"] = os.getenv("SECRET_KEY", "super-secret-key-change-in-production-women-safety-platform-2026")

from app.database.mongo import get_database
from app.services.matching_service import calculate_ai_compatibility
from app.utils.security import get_password_hash

MONGO_URI = os.environ["MONGO_URI"]
DATABASE_NAME = os.environ["DATABASE_NAME"]

# Define 25 demo user details
first_names = ["Ananya", "Sneha", "Riya", "Pooja", "Kavita", "Aarti", "Bhavna", "Chitra", "Divya", "Esha", "Farah", "Gauri", "Hina", "Isha", "Jyoti", "Kiran", "Lata", "Maya", "Neha", "Ojas", "Priti", "Qurat", "Radha", "Sonia", "Tara"]
last_names = ["Sharma", "Patel", "Sarvjeet", "Verma", "Singh", "Gupta", "Mishra", "Jain", "Desai", "Rao", "Nair", "Kaur", "Menon", "Reddy", "Bhat", "Iyer", "Joshi", "Bose", "Das", "Roy", "Dutta", "Sen", "Pillai", "Dixit", "Kapoor"]

async def seed():
    client = AsyncIOMotorClient(MONGO_URI)
    db = client[DATABASE_NAME]

    demo_ids = [f"TCET{i:03d}" for i in range(1, 26)]
    
    # 1. Clean existing demo-user records safely to ensure idempotency
    print("Cleaning existing demo-user records only...")
    await db.users.delete_many({"user_id": {"$in": demo_ids}})
    await db.emergency_contacts.delete_many({"user_id": {"$in": demo_ids}})
    await db.journeys.delete_many({"user_id": {"$in": demo_ids}})
    await db.matches.delete_many({
        "$or": [
            {"user_1_id": {"$in": demo_ids}},
            {"user_2_id": {"$in": demo_ids}}
        ]
    })
    await db.messages.delete_many({
        "$or": [
            {"sender_id": {"$in": demo_ids}},
            {"receiver_id": {"$in": demo_ids}}
        ]
    })
    await db.ratings.delete_many({
        "$or": [
            {"user_id": {"$in": demo_ids}},
            {"companion_id": {"$in": demo_ids}}
        ]
    })
    await db.sos_events.delete_many({"user_id": {"$in": demo_ids}})

    print("Generating demo users...")
    users_to_insert = []
    
    # Keep standard passwords for e2e tests
    # TCET001 and TCET002 are Pooja Verma and Sanya Malhotra with 'password123'
    # For others, we also use 'password123' to make them easy to test
    password_hash = get_password_hash("password123")
    
    for i in range(1, 26):
        uid = f"TCET{i:03d}"
        fname = first_names[i-1]
        lname = last_names[i-1]
        
        # Override TCET001 and TCET002 names to match E2E checks
        if uid == "TCET001":
            name = "Pooja Verma"
            email = "pooja.verma@tcetmumbai.in"
            phone = "+919999999991"
        elif uid == "TCET002":
            name = "Sanya Malhotra"
            email = "sanya.m@tcetmumbai.in"
            phone = "+919999999992"
        else:
            name = f"{fname} {lname}"
            email = f"{fname.lower()}.{lname.lower()}@tcetmumbai.in"
            phone = f"+919876543{i:03d}"
            
        users_to_insert.append({
            "user_id": uid,
            "name": name,
            "email": email,
            "phone": phone,
            "hashed_password": password_hash,
            "is_verified": True,
            "emergency_contacts": [],
            "average_rating": 5.0 if uid != "TCET001" else 4.8,
            "total_ratings": 1 if uid != "TCET001" else 5,
            "is_online": True, # Keep online status true for demo mode
            "last_seen": datetime.now(timezone.utc), # Real current UTC time
            "created_at": datetime.now(timezone.utc)
        })
        
    await db.users.insert_many(users_to_insert)
    print(f"Seeded {len(users_to_insert)} users successfully.")

    # 2. Seed Emergency Contacts
    print("Generating emergency contacts...")
    contacts_to_insert = []
    for i in range(1, 26):
        uid = f"TCET{i:03d}"
        fname = first_names[i-1]
        if uid == "TCET001":
            contacts_to_insert.append({
                "user_id": uid,
                "name": "Priya Sharma (Mother)",
                "phone": "+919876500001",
                "relation": "Parent",
                "created_at": datetime.now(timezone.utc)
            })
            contacts_to_insert.append({
                "user_id": uid,
                "name": "Rohan Sharma (Brother)",
                "phone": "+919876500002",
                "relation": "Sibling",
                "created_at": datetime.now(timezone.utc)
            })
        elif uid == "TCET002":
            contacts_to_insert.append({
                "user_id": uid,
                "name": "Meena Patel (Mother)",
                "phone": "+919876500003",
                "relation": "Parent",
                "created_at": datetime.now(timezone.utc)
            })
        else:
            contacts_to_insert.append({
                "user_id": uid,
                "name": f"{fname} Contact",
                "phone": f"+919876500{i:03d}",
                "relation": "Family",
                "created_at": datetime.now(timezone.utc)
            })
            
    await db.emergency_contacts.insert_many(contacts_to_insert)
    print(f"Seeded {len(contacts_to_insert)} emergency contacts.")

    # 3. Seed Active Journeys with varying compatibility
    print("Generating active journeys...")
    journeys_to_insert = []
    
    # TCET001 and TCET002 are heading from TCET College to Borivali (Highly compatible)
    # TCET003 - TCET012 are also on compatible/partially compatible routes
    # TCET013 - TCET018 are moderately compatible (TCET College to Malad)
    # TCET019 - TCET025 are completely incompatible (Dadar to Bandra at morning 08:30)
    
    for i in range(1, 26):
        uid = f"TCET{i:03d}"
        
        # User 1-12: highly compatible Borivali route
        if i <= 12:
            minutes_offset = (i - 1) * 5
            dep_time = f"19:{minutes_offset:02d}" if minutes_offset < 60 else f"20:{(minutes_offset-60):02d}"
            if uid == "TCET001":
                dep_time = "19:05"
            elif uid == "TCET002":
                dep_time = "19:00"
                
            journeys_to_insert.append({
                "user_id": uid,
                "source": "TCET College",
                "destination": "Borivali",
                "departure_time": dep_time,
                "segments": [
                    {"from": "TCET College", "to": "Kandivali", "transport": "Rickshaw"},
                    {"from": "Kandivali", "to": "Borivali", "transport": "Train"}
                ],
                "is_active": True,
                "created_at": datetime.now(timezone.utc)
            })
            
        # User 13-18: moderately compatible Malad route (overlaps on Kandivali)
        elif i <= 18:
            dep_time = "19:15"
            journeys_to_insert.append({
                "user_id": uid,
                "source": "TCET College",
                "destination": "Malad",
                "departure_time": dep_time,
                "segments": [
                    {"from": "TCET College", "to": "Kandivali", "transport": "Rickshaw"},
                    {"from": "Kandivali", "to": "Malad", "transport": "Train"}
                ],
                "is_active": True,
                "created_at": datetime.now(timezone.utc)
            })
            
        # User 19-25: completely incompatible route (different directions / morning hours)
        else:
            dep_time = "08:30"
            journeys_to_insert.append({
                "user_id": uid,
                "source": "Bandra",
                "destination": "Dadar",
                "departure_time": dep_time,
                "segments": [
                    {"from": "Bandra", "to": "Dadar", "transport": "Train"}
                ],
                "is_active": True,
                "created_at": datetime.now(timezone.utc)
            })
            
    await db.journeys.insert_many(journeys_to_insert)
    print(f"Seeded {len(journeys_to_insert)} active journeys.")

    # 4. Generate compatibility matches in MongoDB using AI Engine
    print("Calculating matches using the AI Engine...")
    inserted_journeys = await db.journeys.find({"user_id": {"$in": demo_ids}}).to_list(length=100)
    matches_to_insert = []
    
    for i in range(len(inserted_journeys)):
        for j in range(i + 1, len(inserted_journeys)):
            j1 = inserted_journeys[i]
            j2 = inserted_journeys[j]
            
            if j1["user_id"] == j2["user_id"]:
                continue
                
            comp = calculate_ai_compatibility(j1, j2)
            
            if comp["compatibility_score"] >= 30.0:
                matches_to_insert.append({
                    "user_1_id": j1["user_id"],
                    "user_2_id": j2["user_id"],
                    "journey_1_id": str(j1["_id"]),
                    "journey_2_id": str(j2["_id"]),
                    "compatibility_score": comp["compatibility_score"],
                    "shared_source": comp["shared_source"],
                    "shared_destination": comp["shared_destination"],
                    "time_difference_minutes": comp["time_difference_minutes"],
                    "matched_transport_modes": comp["matched_transport_modes"],
                    "status": "PENDING",
                    "created_at": datetime.now(timezone.utc)
                })
                
    if matches_to_insert:
        await db.matches.insert_many(matches_to_insert)
        print(f"Seeded {len(matches_to_insert)} matches successfully.")
        
    print("\nDatabase Seeding Complete!")
    print("Predefined Users Available:")
    for u in users_to_insert:
        print(f"  - User ID: {u['user_id']} | Password: password123 | Name: {u['name']}")

    client.close()

if __name__ == "__main__":
    asyncio.run(seed())
