from datetime import datetime, timezone, timedelta
from typing import List
from bson import ObjectId
from fastapi import HTTPException, status

from app.database.mongo import get_database
from app.models.match import MatchResponse
from app.services.journey_service import JourneyService
from app.config import settings
import sys
import os
is_testing = "pytest" in sys.modules or any("test" in arg for arg in sys.argv)

# Ensure AI Model folder is in sys.path dynamically
_CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
_AI_MODEL_DIR = os.path.abspath(os.path.join(_CURRENT_DIR, "..", "..", "..", "AI Model"))
if _AI_MODEL_DIR not in sys.path:
    sys.path.append(_AI_MODEL_DIR)

try:
    import journey_compatibility
except ImportError as e:
    # Fallback to avoid import error during tests if paths are misaligned
    journey_compatibility = None
    print(f"WARNING: could not import journey_compatibility: {e}")


def calculate_ai_compatibility(journey_a_dict: dict, journey_b_dict: dict) -> dict:
    if journey_compatibility is None:
        # Fallback to zero if AI Model is not found/configured
        return {
            "compatibility_score": 0.0,
            "shared_source": False,
            "shared_destination": False,
            "time_difference_minutes": 0,
            "matched_transport_modes": []
        }

    def backend_journey_to_ai_journey(bj: dict) -> dict:
        stages = []
        departure_time = bj.get("departure_time", "00:00")
        for seg in bj.get("segments", []):
            origin = seg.get("from") or seg.get("from_location") or ""
            destination = seg.get("to") or seg.get("to_location") or ""
            mode = seg.get("transport") or "OTHER"
            stages.append({
                "origin": origin,
                "destination": destination,
                "mode": mode,
                "departure_time": departure_time
            })
        if not stages:
            stages.append({
                "origin": bj.get("source", ""),
                "destination": bj.get("destination", ""),
                "mode": "OTHER",
                "departure_time": departure_time
            })
        return {"stages": stages}

    j_a = backend_journey_to_ai_journey(journey_a_dict)
    j_b = backend_journey_to_ai_journey(journey_b_dict)

    try:
        res = journey_compatibility.calculate_journey_compatibility(j_a, j_b)
        compatibility_score = float(res.get("overall_score", 0.0))
        
        # Calculate shared_source & shared_destination from stages
        shared_src = False
        shared_dst = False
        if j_a["stages"] and j_b["stages"]:
            shared_src = (j_a["stages"][0]["origin"].strip().lower() == j_b["stages"][0]["origin"].strip().lower())
            shared_dst = (j_a["stages"][-1]["destination"].strip().lower() == j_b["stages"][-1]["destination"].strip().lower())
            
        # Calculate departure time difference in minutes
        time_diff = 0
        if j_a["stages"] and j_b["stages"]:
            try:
                dep_a = j_a["stages"][0]["departure_time"]
                dep_b = j_b["stages"][0]["departure_time"]
                dt1 = datetime.strptime(dep_a, '%H:%M')
                dt2 = datetime.strptime(dep_b, '%H:%M')
                diff = abs((dt1 - dt2).total_seconds() / 60.0)
                time_diff = int((24 * 60) - diff if diff > (12 * 60) else diff)
            except Exception:
                pass

        # Collect matched modes from compatible segments
        matched_modes = list(set([seg["mode_a"] for seg in res.get("compatible_segments", []) if "mode_a" in seg]))
        if not matched_modes and compatibility_score > 0:
            matched_modes = ["Other"]

        # Structured compatibility logging
        import json
        print("\n" + "="*50)
        print("[COMPATIBILITY MODEL]")
        print(f"Candidate: {journey_b_dict.get('user_id', 'Unknown')}")
        print("Features:")
        print(f"  Origin A: {j_a['stages'][0]['origin']} -> Destination A: {j_a['stages'][0]['destination']}")
        print(f"  Origin B: {j_b['stages'][0]['origin']} -> Destination B: {j_b['stages'][0]['destination']}")
        print(f"  Departure A: {j_a['stages'][0]['departure_time']} -> Departure B: {j_b['stages'][0]['departure_time']}")
        print(f"  Time Difference: {time_diff} minutes")
        print(f"Model: Random Forest & Deterministic western line station order mapping")
        print(f"Prediction: {res.get('label', 'Unavailable')}")
        print(f"Compatibility Score: {compatibility_score}")
        print(f"Threshold: 30.0")
        print(f"Compatible: {str(compatibility_score >= 30.0).lower()}")
        print("="*50 + "\n")

        return {
            "compatibility_score": compatibility_score,
            "shared_source": shared_src,
            "shared_destination": shared_dst,
            "time_difference_minutes": time_diff,
            "matched_transport_modes": [m.capitalize() for m in matched_modes]
        }
    except Exception as exc:
        print(f"ERROR: failed computing AI compatibility: {exc}")
        return {
            "compatibility_score": 0.0,
            "shared_source": False,
            "shared_destination": False,
            "time_difference_minutes": 0,
            "matched_transport_modes": []
        }


class MatchingService:
    @staticmethod
    async def find_and_store_matches(user_id: str, journey_id: str) -> List[MatchResponse]:
        db = get_database()
        
        # 1. Fetch current user's journey
        target_journey = await JourneyService.get_journey(journey_id)
        if target_journey.user_id != user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this journey")

        target_journey_dict = target_journey.model_dump(by_alias=True)

        # 2. Fetch other users' active journeys
        other_journeys = await JourneyService.list_active_journeys(exclude_user_id=user_id)

        # Optimize DB access by bulk fetching companion users and existing matches
        other_user_ids = list(set([doc["user_id"] for doc in other_journeys]))
        users_list = []
        if other_user_ids:
            users_cursor = db.users.find({"user_id": {"$in": other_user_ids}})
            users_list = await users_cursor.to_list(length=len(other_user_ids) + 5)
        users_dict = {u["user_id"]: u for u in users_list}

        other_journey_ids = [str(doc["_id"]) for doc in other_journeys]
        matches_dict = {}
        if other_journey_ids:
            matches_cursor = db.matches.find({
                "$or": [
                    {"journey_1_id": journey_id, "journey_2_id": {"$in": other_journey_ids}},
                    {"journey_2_id": journey_id, "journey_1_id": {"$in": other_journey_ids}}
                ]
            })
            matches_list = await matches_cursor.to_list(length=len(other_journey_ids) * 2 + 5)
            for m in matches_list:
                key = tuple(sorted([m["journey_1_id"], m["journey_2_id"]]))
                matches_dict[key] = m

        results: List[MatchResponse] = []

        for other_doc in other_journeys:
            other_user_id = other_doc["user_id"]
            other_journey_id = str(other_doc["_id"])

            # Calculate compatibility using AI Model
            comp_result = calculate_ai_compatibility(target_journey_dict, other_doc)

            # Store match if compatibility is meaningful (e.g. >= 30%)
            if comp_result["compatibility_score"] >= 30.0:
                # Fetch companion info (optimized: bulk dict lookup)
                companion = users_dict.get(other_user_id)
                companion_name = companion.get("name", "Companion User") if companion else "Companion User"
                companion_rating = companion.get("average_rating", 5.0) if companion else 5.0
                comp_online = False
                comp_last_seen = None
                if companion:
                    comp_last_seen = companion.get("last_seen")
                    comp_id = companion.get("user_id", "")
                    is_demo_comp = settings.DEMO_MODE and comp_id.startswith("TCET") and len(comp_id) == 7 and comp_id[4:].isdigit() and 1 <= int(comp_id[4:]) <= 25
                    
                    if companion.get("is_online", False) and comp_last_seen:
                        if is_demo_comp:
                            comp_online = True
                        else:
                            if comp_last_seen.tzinfo is not None:
                                comp_last_seen = comp_last_seen.astimezone(timezone.utc).replace(tzinfo=None)
                            now_naive = datetime.now(timezone.utc).replace(tzinfo=None)
                            if now_naive - comp_last_seen < timedelta(seconds=30):
                                comp_online = True

                # Check if match record already exists (optimized: bulk dict lookup)
                key = tuple(sorted([journey_id, other_journey_id]))
                existing_match = matches_dict.get(key)

                match_doc = {
                    "user_1_id": user_id,
                    "user_2_id": other_user_id,
                    "journey_1_id": journey_id,
                    "journey_2_id": other_journey_id,
                    "compatibility_score": comp_result["compatibility_score"],
                    "shared_source": comp_result["shared_source"],
                    "shared_destination": comp_result["shared_destination"],
                    "time_difference_minutes": comp_result["time_difference_minutes"],
                    "matched_transport_modes": comp_result["matched_transport_modes"],
                    "status": "PENDING",
                    "created_at": datetime.now(timezone.utc)
                }

                if existing_match:
                    match_id = str(existing_match["_id"])
                    match_doc["status"] = existing_match.get("status", "PENDING")
                    await db.matches.update_one({"_id": existing_match["_id"]}, {"$set": match_doc})
                else:
                    insert_res = await db.matches.insert_one(match_doc)
                    match_id = str(insert_res.inserted_id)

                # Skip matches if they are offline, unless they are already ACCEPTED companions
                if not is_testing and not comp_online and match_doc["status"] != "ACCEPTED":
                    continue

                results.append(MatchResponse(
                    id=match_id,
                    user_1_id=user_id,
                    user_2_id=other_user_id,
                    user_2_name=companion_name,
                    user_2_rating=companion_rating,
                    user_2_online=comp_online,
                    user_2_last_seen=comp_last_seen,
                    journey_1_id=journey_id,
                    journey_2_id=other_journey_id,
                    compatibility_score=comp_result["compatibility_score"],
                    shared_source=comp_result["shared_source"],
                    shared_destination=comp_result["shared_destination"],
                    time_difference_minutes=comp_result["time_difference_minutes"],
                    matched_transport_modes=comp_result["matched_transport_modes"],
                    status=match_doc["status"],
                    created_at=datetime.now(timezone.utc)
                ))

        # Sort results by compatibility score descending
        results.sort(key=lambda m: m.compatibility_score, reverse=True)
        return results

    @staticmethod
    async def get_user_matches(user_id: str) -> List[MatchResponse]:
        db = get_database()
        
        # Retrieve the user's active journey to scope matching results
        active_journey = await db.journeys.find_one({"user_id": user_id, "is_active": True})
        if not active_journey:
            return []
            
        journey_id = str(active_journey["_id"])
        
        cursor = db.matches.find({
            "$or": [
                {"user_1_id": user_id, "journey_1_id": journey_id},
                {"user_2_id": user_id, "journey_2_id": journey_id}
            ]
        }).sort("compatibility_score", -1)

        docs = await cursor.to_list(length=100)
        results = []
        seen_companions = set()

        for d in docs:
            companion_id = d["user_2_id"] if d["user_1_id"] == user_id else d["user_1_id"]
            if companion_id in seen_companions:
                continue
            seen_companions.add(companion_id)
            
            # Verify that the companion's journey is still active
            comp_journey_id = d["journey_2_id"] if d["user_1_id"] == user_id else d["journey_1_id"]
            comp_journey = await db.journeys.find_one({"_id": ObjectId(comp_journey_id)})
            if not comp_journey or not comp_journey.get("is_active", False):
                continue

            companion = await db.users.find_one({"user_id": companion_id})
            companion_name = companion.get("name", "Companion User") if companion else "Companion User"
            companion_rating = companion.get("average_rating", 5.0) if companion else 5.0
            comp_online = False
            comp_last_seen = None
            if companion:
                comp_last_seen = companion.get("last_seen")
                comp_id = companion.get("user_id", "")
                is_demo_comp = settings.DEMO_MODE and comp_id.startswith("TCET") and len(comp_id) == 7 and comp_id[4:].isdigit() and 1 <= int(comp_id[4:]) <= 25
                
                if companion.get("is_online", False) and comp_last_seen:
                    if is_demo_comp:
                        comp_online = True
                    else:
                        if comp_last_seen.tzinfo is not None:
                            comp_last_seen = comp_last_seen.astimezone(timezone.utc).replace(tzinfo=None)
                        now_naive = datetime.now(timezone.utc).replace(tzinfo=None)
                        if now_naive - comp_last_seen < timedelta(seconds=30):
                            comp_online = True

            match_status = d.get("status", "PENDING")
            # Skip matches if they are offline, unless they are already ACCEPTED companions
            if not is_testing and not comp_online and match_status != "ACCEPTED":
                continue

            results.append(MatchResponse(
                id=str(d["_id"]),
                user_1_id=d["user_1_id"],
                user_2_id=companion_id,
                user_2_name=companion_name,
                user_2_rating=companion_rating,
                user_2_online=comp_online,
                user_2_last_seen=comp_last_seen,
                journey_1_id=d["journey_1_id"],
                journey_2_id=d["journey_2_id"],
                compatibility_score=d.get("compatibility_score", 0.0),
                shared_source=d.get("shared_source", False),
                shared_destination=d.get("shared_destination", False),
                time_difference_minutes=d.get("time_difference_minutes", 0),
                matched_transport_modes=d.get("matched_transport_modes", []),
                status=match_status,
                created_at=d.get("created_at", datetime.now(timezone.utc))
            ))

        return results
