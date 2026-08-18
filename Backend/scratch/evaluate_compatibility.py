import sys
import os
import json

# Add paths to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "AI Model")))

import journey_compatibility
import stage_compatibility
import compatibility_engine

def run_evaluation():
    # User A (Pooja): Borivali -> Andheri, 10:00, Local Train
    journey_a = {
        "stages": [
            {
                "origin": "Borivali",
                "destination": "Andheri",
                "mode": "TRAIN",
                "departure_time": "10:00"
            }
        ]
    }

    # User B (Riya): Borivali -> Andheri, 10:05, Local Train
    journey_b = {
        "stages": [
            {
                "origin": "Borivali",
                "destination": "Andheri",
                "mode": "TRAIN",
                "departure_time": "10:05"
            }
        ]
    }

    print("=== STAGE COMPATIBILITY ===")
    res_stage = stage_compatibility.compare_stages(journey_a["stages"][0], journey_b["stages"][0])
    print(json.dumps(res_stage, indent=2))

    print("\n=== JOURNEY COMPATIBILITY ===")
    res_journey = journey_compatibility.calculate_journey_compatibility(journey_a, journey_b)
    print(json.dumps(res_journey, indent=2))

if __name__ == "__main__":
    run_evaluation()
