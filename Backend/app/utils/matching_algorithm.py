from datetime import datetime
from typing import Dict, List, Set, Any


def parse_time_to_minutes(time_str: str) -> int:
    """Parses HH:MM string to minutes past midnight."""
    try:
        parts = time_str.split(":")
        hours = int(parts[0])
        minutes = int(parts[1])
        return hours * 60 + minutes
    except Exception:
        return 0


def calculate_time_compatibility(time1_str: str, time2_str: str) -> tuple[float, int]:
    """Calculates departure time score (0-100) and absolute minute difference."""
    t1 = parse_time_to_minutes(time1_str)
    t2 = parse_time_to_minutes(time2_str)
    diff = abs(t1 - t2)

    if diff == 0:
        score = 100.0
    elif diff <= 15:
        score = 90.0
    elif diff <= 30:
        score = 75.0
    elif diff <= 45:
        score = 60.0
    elif diff <= 60:
        score = 40.0
    elif diff <= 90:
        score = 20.0
    else:
        score = 0.0

    return score, diff


def extract_journey_locations(journey: Dict[str, Any]) -> Set[str]:
    """Extracts unique set of locations (normalized lowercase) visited in a journey."""
    locations = set()
    if journey.get("source"):
        locations.add(journey["source"].strip().lower())
    if journey.get("destination"):
        locations.add(journey["destination"].strip().lower())
    
    segments = journey.get("segments", [])
    for seg in segments:
        # Handle dict or Pydantic model alias ('from', 'to') or ('from_location', 'to_location')
        from_loc = seg.get("from") or seg.get("from_location")
        to_loc = seg.get("to") or seg.get("to_location")
        if from_loc:
            locations.add(from_loc.strip().lower())
        if to_loc:
            locations.add(to_loc.strip().lower())

    return locations


def extract_transport_modes(journey: Dict[str, Any]) -> Set[str]:
    """Extracts unique transport modes used in a journey."""
    modes = set()
    for seg in journey.get("segments", []):
        transport = seg.get("transport")
        if transport:
            modes.add(transport.strip().lower())
    return modes


def calculate_journey_compatibility(journey1: Dict[str, Any], journey2: Dict[str, Any]) -> Dict[str, Any]:
    """
    Compares two journeys and returns compatibility score (0-100) along with detailed breakdown.
    """
    # 1. Time Compatibility (40% weight)
    time_score, time_diff = calculate_time_compatibility(
        journey1.get("departure_time", "00:00"),
        journey2.get("departure_time", "00:00")
    )

    # 2. Route Location Overlap (40% weight)
    locs1 = extract_journey_locations(journey1)
    locs2 = extract_journey_locations(journey2)

    shared_locs = locs1.intersection(locs2)
    all_locs = locs1.union(locs2)

    jaccard = len(shared_locs) / len(all_locs) if all_locs else 0.0
    route_score = jaccard * 100.0

    # Source & Destination match bonuses
    shared_src = (journey1.get("source", "").strip().lower() == journey2.get("source", "").strip().lower())
    shared_dst = (journey1.get("destination", "").strip().lower() == journey2.get("destination", "").strip().lower())

    if shared_src and shared_dst:
        route_score = min(100.0, route_score + 25.0)
    elif shared_src or shared_dst:
        route_score = min(100.0, route_score + 15.0)

    # 3. Transport Mode Alignment (20% weight)
    modes1 = extract_transport_modes(journey1)
    modes2 = extract_transport_modes(journey2)
    shared_modes = modes1.intersection(modes2)

    if modes1 and modes2:
        mode_score = (len(shared_modes) / max(len(modes1), len(modes2))) * 100.0
    else:
        mode_score = 50.0

    # Overall weighted score
    overall_score = (time_score * 0.40) + (route_score * 0.40) + (mode_score * 0.20)
    final_score = round(overall_score, 1)

    return {
        "compatibility_score": final_score,
        "shared_source": shared_src,
        "shared_destination": shared_dst,
        "time_difference_minutes": time_diff,
        "matched_transport_modes": [m.capitalize() for m in shared_modes],
        "shared_locations": [loc.title() for loc in shared_locs]
    }
