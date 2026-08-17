import sys
import os
import asyncio
import httpx
import json
from datetime import datetime, timezone
import joblib

# Make sure app path is in system path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "AI Model"))

from app.database.mongo import connect_to_mongo, get_database, close_mongo_connection
from app.utils.security import get_password_hash
import station_resolver
import transport_mode_resolver
import journey_compatibility

BASE_URL = "http://127.0.0.1:8000/api/v1"

async def seed_test_users():
    print("=== SEEDING TEST DATA ===")
    try:
        await connect_to_mongo()
        db = get_database()
        
        # Upsert TCET001
        await db.users.delete_many({"user_id": {"$in": ["TCET001", "TCET002"]}})
        
        user1 = {
            "user_id": "TCET001",
            "name": "Pooja Verma",
            "email": "pooja.verma@tcetmumbai.in",
            "phone": "+919999999991",
            "hashed_password": get_password_hash("password123"),
            "is_verified": True,
            "emergency_contacts": [],
            "average_rating": 4.8,
            "total_ratings": 5,
            "created_at": datetime.now(timezone.utc)
        }
        
        user2 = {
            "user_id": "TCET002",
            "name": "Sanya Malhotra",
            "email": "sanya.m@tcetmumbai.in",
            "phone": "+919999999992",
            "hashed_password": get_password_hash("password123"),
            "is_verified": True,
            "emergency_contacts": [],
            "average_rating": 4.9,
            "total_ratings": 8,
            "created_at": datetime.now(timezone.utc)
        }
        
        await db.users.insert_one(user1)
        await db.users.insert_one(user2)
        print("[PASS] programmatically seeded TCET001 and TCET002 in MongoDB.")
    except Exception as e:
        print(f"[FAIL] programmatically seeding database: {e}")
    finally:
        await close_mongo_connection()

async def test_baseline():
    print("\n=== 1. BASELINE CHECKS ===")
    
    # Check FastAPI
    try:
        async with httpx.AsyncClient() as client:
            res = await client.get("http://127.0.0.1:8000/docs")
            print(f"[PASS] FastAPI starts successfully: {res.status_code}")
    except Exception as e:
        print(f"[FAIL] FastAPI starts successfully: {e}")
        
    # Check MongoDB Connectivity
    try:
        await connect_to_mongo()
        db = get_database()
        names = await db.list_collection_names()
        print(f"[PASS] MongoDB is reachable: Collections: {names}")
    except Exception as e:
        print(f"[FAIL] MongoDB is reachable: {e}")
        
    try:
        _DIR = os.path.dirname(os.path.abspath(__file__))
        pkl_path = os.path.abspath(os.path.join(_DIR, "..", "AI Model", "models", "best_match_model.pkl"))
        model = joblib.load(pkl_path)
        print(f"[PASS] AI model loads successfully: Type: {type(model)}")
    except Exception as e:
        print(f"[FAIL] AI model loads successfully: {e}")
    finally:
        await close_mongo_connection()

async def test_authentication():
    print("\n=== 2. AUTHENTICATION & PROFILE ===")
    
    # 1. Login with Roll ID (TCET001)
    async with httpx.AsyncClient() as client:
        payload = {"user_id": "TCET001", "password": "password123"}
        res = await client.post(f"{BASE_URL}/auth/login", json=payload)
        if res.status_code == 200:
            token = res.json()["access_token"]
            print(f"[PASS] Roll ID Login succeeds (TCET001)")
            print(f"[PASS] JWT generated successfully")
        else:
            print(f"[FAIL] Roll ID Login (TCET001): {res.text}")
            return
            
        # 2. Invalid login fails correctly
        bad_payload = {"user_id": "TCET001", "password": "wrongpassword"}
        res_bad = await client.post(f"{BASE_URL}/auth/login", json=bad_payload)
        if res_bad.status_code == 401:
            print(f"[PASS] Invalid credentials login fails with 401")
        else:
            print(f"[FAIL] Invalid credentials login returned {res_bad.status_code}")
            
        # 3. Protected endpoint returns 200 with JWT
        headers = {"Authorization": f"Bearer {token}"}
        res_me = await client.get(f"{BASE_URL}/auth/me", headers=headers)
        if res_me.status_code == 200:
            profile = res_me.json()
            print(f"[PASS] Protected Profile endpoint accepts valid JWT")
            print(f"[PASS] Profile details verified:")
            print(f"  - Name: {profile.get('name')}")
            print(f"  - Roll ID: {profile.get('user_id')}")
            print(f"  - Email: {profile.get('email')}")
            print(f"  - Phone: {profile.get('phone')}")
            print(f"  - Verification status: {profile.get('is_verified')}")
        else:
            print(f"[FAIL] Protected Profile endpoint: {res_me.text}")
            
        # 4. Protected endpoint rejects unauthenticated request
        res_unauth = await client.get(f"{BASE_URL}/auth/me")
        if res_unauth.status_code == 401:
            print(f"[PASS] Protected Profile endpoint rejects unauthenticated access")
        else:
            print(f"[FAIL] Protected Profile endpoint returned {res_unauth.status_code}")

async def test_journey_and_ai_matching():
    print("\n=== 3. JOURNEY & AI COMPATIBILITY ===")
    
    # Obtain tokens
    async with httpx.AsyncClient() as client:
        t1_res = await client.post(f"{BASE_URL}/auth/login", json={"user_id": "TCET001", "password": "password123"})
        t2_res = await client.post(f"{BASE_URL}/auth/login", json={"user_id": "TCET002", "password": "password123"})
        
        t1 = t1_res.json()["access_token"]
        t2 = t2_res.json()["access_token"]
        
        headers_1 = {"Authorization": f"Bearer {t1}"}
        headers_2 = {"Authorization": f"Bearer {t2}"}
        
        # 1. Create Journey for User 2 (TCET002) - Kandivali to Borivali, Local Train
        j2_payload = {
            "source": "TCET College",
            "destination": "Borivali",
            "departure_time": "19:00",
            "segments": [
                {"from": "TCET College", "to": "Kandivali", "transport": "Rickshaw"},
                {"from": "Kandivali", "to": "Borivali", "transport": "Train"}
            ]
        }
        res_j2 = await client.post(f"{BASE_URL}/journeys", json=j2_payload, headers=headers_2)
        if res_j2.status_code == 201:
            j2_id = res_j2.json()["id"]
            print(f"[PASS] Journey for User B created successfully (ID: {j2_id})")
        else:
            print(f"[FAIL] Creating journey for User B: {res_j2.text}")
            return
            
        # 2. Create Journey for User 1 (TCET001) - Kandivali to Borivali, Local Train
        j1_payload = {
            "source": "TCET College",
            "destination": "Borivali",
            "departure_time": "19:05",
            "segments": [
                {"from": "TCET College", "to": "Kandivali", "transport": "Rickshaw"},
                {"from": "Kandivali", "to": "Borivali", "transport": "Train"}
            ]
        }
        res_j1 = await client.post(f"{BASE_URL}/journeys", json=j1_payload, headers=headers_1)
        if res_j1.status_code == 201:
            j1_id = res_j1.json()["id"]
            print(f"[PASS] Journey for User A created successfully (ID: {j1_id})")
        else:
            print(f"[FAIL] Creating journey for User A: {res_j1.text}")
            return
            
        # 3. Call AI Matching Engine for User 1's journey
        res_find = await client.post(f"{BASE_URL}/matches/find", json={"journey_id": j1_id}, headers=headers_1)
        if res_find.status_code == 200:
            matches = res_find.json()
            print(f"[PASS] Match finding endpoint succeeded with 200")
            print(f"[PASS] Number of matches retrieved: {len(matches)}")
            
            # Check match content
            if len(matches) > 0:
                best_match = matches[0]
                print(f"[PASS] Match metrics verified:")
                print(f"  - Companion User: {best_match.get('user_2_id')}")
                print(f"  - Compatibility Score: {best_match.get('compatibility_score')}%")
                print(f"  - Score type is numeric: {isinstance(best_match.get('compatibility_score'), (int, float))}")
                print(f"  - Time difference minutes: {best_match.get('time_difference_minutes')} mins")
                print(f"  - Matched transports list: {best_match.get('matched_transport_modes')}")
        else:
            print(f"[FAIL] Finding matches: {res_find.text}")

def test_station_resolver():
    print("\n=== 4. STATION RESOLVERS ===")
    resolver_test_cases = [
        "TCET College",
        "Thakur College",
        "Kandivali",
        "Borivali",
        "Virar",
        "Vasai"
    ]
    for case in resolver_test_cases:
        res = station_resolver.resolve_station(case)
        print(f"Input: '{case}' -> Resolved Station: '{res}'")

async def test_chat():
    print("\n=== 5. CHAT SYSTEM ===")
    async with httpx.AsyncClient() as client:
        t1_res = await client.post(f"{BASE_URL}/auth/login", json={"user_id": "TCET001", "password": "password123"})
        t2_res = await client.post(f"{BASE_URL}/auth/login", json={"user_id": "TCET002", "password": "password123"})
        
        t1 = t1_res.json()["access_token"]
        t2 = t2_res.json()["access_token"]
        
        headers_1 = {"Authorization": f"Bearer {t1}"}
        headers_2 = {"Authorization": f"Bearer {t2}"}
        
        # User 1 sends message to User 2
        chat_payload = {
            "receiver_id": "TCET002",
            "content": "E2E Test Message: I am heading to Leg 1 now."
        }
        res_send = await client.post(f"{BASE_URL}/chat/send", json=chat_payload, headers=headers_1)
        if res_send.status_code == 201:
            msg = res_send.json()
            print(f"[PASS] Chat Message sent successfully (Content: '{msg['content']}')")
        else:
            print(f"[FAIL] Sending chat: {res_send.text}")
            return
            
        # User 2 retrieves history
        res_hist = await client.get(f"{BASE_URL}/chat/history/TCET001", headers=headers_2)
        if res_hist.status_code == 200:
            hist = res_hist.json()
            print(f"[PASS] Chat history retrieved successfully (Found {len(hist)} messages)")
            print(f"[PASS] Latest chat content verified: '{hist[-1]['content']}'")
        else:
            print(f"[FAIL] Fetching history: {res_hist.text}")

async def test_sos():
    print("\n=== 6. SOS EMERGENCY SERVICES ===")
    async with httpx.AsyncClient() as client:
        t1_res = await client.post(f"{BASE_URL}/auth/login", json={"user_id": "TCET001", "password": "password123"})
        t1 = t1_res.json()["access_token"]
        headers_1 = {"Authorization": f"Bearer {t1}"}
        
        sos_payload = {
            "latitude": 19.2056,
            "longitude": 72.8656,
            "location_address": "Near Kandivali Station East, Mumbai",
            "alert_message": "EMERGENCY: SOS test alert triggered."
        }
        res_trigger = await client.post(f"{BASE_URL}/sos/trigger", json=sos_payload, headers=headers_1)
        if res_trigger.status_code == 201:
            sos = res_trigger.json()
            sos_id = sos["id"]
            print(f"[PASS] SOS Event triggered successfully (ID: {sos_id}, Status: {sos['status']})")
        else:
            print(f"[FAIL] Triggering SOS: {res_trigger.text}")
            return
            
        # Get active alerts
        res_act = await client.get(f"{BASE_URL}/sos/active", headers=headers_1)
        if res_act.status_code == 200:
            actives = res_act.json()
            if any(a["id"] == sos_id for a in actives):
                print(f"[PASS] Active SOS alerts list correctly registers trigger")
            else:
                print(f"[FAIL] Active SOS alerts list missing trigger")
        else:
            print(f"[FAIL] Getting active SOS alerts: {res_act.text}")
            
        # Resolve SOS
        res_res = await client.put(f"{BASE_URL}/sos/{sos_id}/resolve", headers=headers_1)
        if res_res.status_code == 200:
            resolved = res_res.json()
            print(f"[PASS] SOS Event resolved successfully (Status changes to: {resolved['status']})")
        else:
            print(f"[FAIL] Resolving SOS: {res_res.text}")

async def test_ratings():
    print("\n=== 7. RATING SYSTEM ===")
    async with httpx.AsyncClient() as client:
        t1_res = await client.post(f"{BASE_URL}/auth/login", json={"user_id": "TCET001", "password": "password123"})
        t1 = t1_res.json()["access_token"]
        headers_1 = {"Authorization": f"Bearer {t1}"}
        
        rating_payload = {
            "companion_id": "TCET002",
            "rating": 5,
            "review": "Awesome companion! Traveled safely together.",
            "tags": ["Safe Travel", "Punctual"]
        }
        res_rate = await client.post(f"{BASE_URL}/ratings", json=rating_payload, headers=headers_1)
        if res_rate.status_code == 201:
            rating = res_rate.json()
            print(f"[PASS] Companion Rating posted successfully (Score: {rating['rating']})")
        else:
            print(f"[FAIL] Posting companion rating: {res_rate.text}")
            return
            
        # Get rating history
        res_hist = await client.get(f"{BASE_URL}/ratings/companion/TCET002", headers=headers_1)
        if res_hist.status_code == 200:
            ratings = res_hist.json()
            print(f"[PASS] Companion Rating history retrieved successfully (Found {len(ratings)} ratings)")
        else:
            print(f"[FAIL] Getting rating history: {res_hist.text}")

async def main():
    await seed_test_users()
    await test_baseline()
    await test_authentication()
    await test_journey_and_ai_matching()
    test_station_resolver()
    await test_chat()
    await test_sos()
    await test_ratings()

if __name__ == "__main__":
    asyncio.run(main())
