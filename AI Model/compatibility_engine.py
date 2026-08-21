"""
compatibility_engine.py -- Phase 2E.1
======================================
Two-layer compatibility architecture with corrected direction logic.

LAYER 1: Random Forest (15 ML features) -- informational only
LAYER 2: 8 product-level parameters     -- authoritative final score

KEY CHANGES IN PHASE 2E.1
--------------------------
1. Direction determined from route INDEX SIGN, not from common-station traversal.
   Both routes use the sequence defined in config/western_railway_station_order.json.
   sign_A = sign(order[dst_A] - order[src_A])
   sign_B = sign(order[dst_B] - order[src_B])
   same_direction = 1 if sign_A == sign_B else 0
   Direction is ALWAYS defined for valid, distinct src/dst pairs.

2. Route overlap uses SHARED EDGES (consecutive station pairs) rather than shared
   station sets. A single shared station at the junction of two routes (one user
   ending where another begins) does NOT constitute a shared travel segment.

3. HARD RULES (applied before any weighted scoring):
   RULE A: same_direction == 0  --> final_score = 0 (opposite travel directions)
   RULE B: shared_segment_count == 0  --> final_score = 0 (no actual shared segment)
   ML probability is displayed separately but NEVER overrides these rules.

4. ML prediction returns "Unavailable".
   Geographic features (source_geographic_distance, destination_geographic_distance)
   are disabled (Phase 2D revert). Imputing 0.0 would silently corrupt inference.
   The deterministic 8-parameter score always runs.

5. Station order loaded from config/western_railway_station_order.json (single
   source of truth -- not duplicated in this file).
"""

import os
import json
import joblib
import pandas as pd
import numpy as np
import math
from datetime import datetime
import warnings
warnings.filterwarnings('ignore')

# ============================================================
# 1. STATION ORDER (single source of truth)
# ============================================================

_BASE_DIR           = os.path.dirname(os.path.abspath(__file__))
_STATION_ORDER_PATH = os.path.join(_BASE_DIR, 'config', 'western_railway_station_order.json')

with open(_STATION_ORDER_PATH, 'r') as _f:
    _raw = json.load(_f)

# Strip metadata keys
STATION_ORDER = {k: v for k, v in _raw.items() if not k.startswith('_')}

# western_line: ordered list, index 0 = Churchgate (southernmost)
western_line    = sorted(STATION_ORDER.keys(), key=lambda s: STATION_ORDER[s])
_NETWORK_LENGTH = len(western_line)   # 25

# Backward-compat aliases (still used by console_test.py)
aliases = {
    "ADH": "Andheri",   "Andheri Station": "Andheri",
    "CCG": "Churchgate", "BVI": "Borivali",
    "BCT": "Mumbai Central", "DR": "Dadar", "BA": "Bandra",
}

# ============================================================
# 2. WEIGHTS
# ============================================================

_WEIGHTS_PATH = os.path.join(_BASE_DIR, 'config', 'compatibility_weights.json')
try:
    with open(_WEIGHTS_PATH, 'r') as _f:
        WEIGHTS = json.load(_f)
except FileNotFoundError:
    WEIGHTS = {
        "route_compatibility": 40.0,
        "time_compatibility": 25.0,
        "location_compatibility": 15.0,
        "travel_mode": 5.0,
        "companion_reliability": 15.0,
        "route_similarity_sub_weight": 0.5,
        "route_overlap_sub_weight": 0.5,
        "departure_time_sub_weight": 1.0,
        "start_location_sub_weight": 0.5,
        "destination_sub_weight": 0.5,
        "companion_reliability_unavailable_default": 0.5,
    }

# ============================================================
# 3. MODEL LOADING  (Layer 1 -- Random Forest)
# ============================================================

_MODEL_PATH  = os.path.join(_BASE_DIR, 'models', 'best_match_model.pkl')
_SCHEMA_PATH = os.path.join(_BASE_DIR, 'inference_schema.json')

model = None

def load_ml_model():
    global model
    if model is None:
        if os.path.exists(_MODEL_PATH):
            try:
                model = joblib.load(_MODEL_PATH)
            except Exception as e:
                # Fail safely if model cannot be loaded
                model = None
    return model

with open(_SCHEMA_PATH, 'r') as _f:
    _schema = json.load(_f)
expected_cols = _schema['expected_features']

# ============================================================
# 4. UTILITY FUNCTIONS
# ============================================================

def resolve_station(name: str) -> str:
    """Resolve short-form aliases to canonical station names."""
    return aliases.get(name.strip(), name.strip())


def get_route(src: str, dst: str) -> list:
    """
    Return ordered list of stations from src to dst on Western Line.
    Direction follows the actual direction of travel.
    Returns [] if either station is not in STATION_ORDER.
    """
    if src not in STATION_ORDER or dst not in STATION_ORDER:
        return []
    idx_src = STATION_ORDER[src] - 1   # convert to 0-indexed
    idx_dst = STATION_ORDER[dst] - 1
    if idx_src <= idx_dst:
        return western_line[idx_src : idx_dst + 1]
    else:
        return western_line[idx_dst : idx_src + 1][::-1]


def get_direction_sign(src: str, dst: str) -> int:
    """
    Return +1 if the journey travels northbound (Churchgate -> Bhayandar direction),
    -1 if southbound. Defined for any valid distinct src/dst pair.

    Uses station sequence order, NOT common-station traversal.
    Formula: sign(STATION_ORDER[dst] - STATION_ORDER[src])
    """
    return 1 if STATION_ORDER[dst] > STATION_ORDER[src] else -1


def get_shared_segment(rA: list, rB: list) -> list:
    """
    Return the ordered list of stations that form an actual shared travel segment.

    Uses EDGE INTERSECTION (consecutive station pairs) to avoid false overlap:
    A single shared station that is the endpoint of both routes (e.g., User A
    starts at Andheri, User B ends at Andheri) does NOT constitute a shared
    travel segment -- there are no shared edges in that case.

    Returns [] if no shared segment exists.
    """
    if len(rA) < 2 or len(rB) < 2:
        return []

    edges_A = set(zip(rA, rA[1:]))
    edges_B = set(zip(rB, rB[1:]))
    shared_edges = edges_A & edges_B

    if not shared_edges:
        return []

    # Collect unique stations involved in shared edges, preserve route-A order
    shared_station_set = set()
    for a, b in shared_edges:
        shared_station_set.add(a)
        shared_station_set.add(b)

    return [s for s in rA if s in shared_station_set]


def _time_diff_minutes(t1_str: str, t2_str: str) -> float:
    """Absolute minute difference, midnight-wrap aware. Max 720."""
    t1 = datetime.strptime(str(t1_str).strip(), '%H:%M')
    t2 = datetime.strptime(str(t2_str).strip(), '%H:%M')
    diff = abs((t1 - t2).total_seconds() / 60.0)
    return (24 * 60) - diff if diff > (12 * 60) else diff


def _time_compatibility(diff_minutes: float) -> float:
    """
    Exponential decay: exp(-(diff / 25.0)^1.5)
      0 min -> 1.000,  15 min -> 0.630,  25 min -> 0.368,  60 min -> 0.088
    """
    return math.exp(-((diff_minutes / 25.0) ** 1.5))


def get_label(score: float) -> str:
    if score <= 20: return "Very Low"
    if score <= 40: return "Low"
    if score <= 60: return "Moderate"
    if score <= 80: return "High"
    return "Very High"


# ============================================================
# 5. PARAMETER CALCULATORS
# ============================================================

def _calc_route_similarity(overlap_pct, journey_len_sim, direction_factor,
                            shared_count, len_a, len_b):
    """
    PARAMETER 1 -- Route Similarity (0-1)

    Formula (direction_factor is now always 1.0 or 0.0 in Phase 2E.1):
        0.35 * (overlap_pct / 100)                       # shared segment fraction
      + 0.30 * journey_length_similarity                  # scale-invariant length
      + 0.20 * direction_factor                           # 1.0=same, 0.0=opposite
      + 0.15 * (shared_count / max(len_a, len_b))         # shared / longer route

    Returns 0.0 if called when direction=0 or shared_count=0 (hard rules handle this).
    """
    overlap_ratio        = overlap_pct / 100.0
    shared_station_ratio = shared_count / max(len_a, len_b) if max(len_a, len_b) > 0 else 0.0
    return min(1.0, max(0.0,
        0.35 * overlap_ratio +
        0.30 * journey_len_sim +
        0.20 * direction_factor +
        0.15 * shared_station_ratio
    ))


def _calc_network_similarity(station_a: str, station_b: str) -> float:
    """
    Network sequence-based similarity for Parameters 3 & 4 (0-1).
    NO geographic coordinates used.

    Formula: max(0, 1 - |order_A - order_B| / (NETWORK_LENGTH - 1))
    Same station -> 1.0.  Adjacent -> ~0.958.  Furthest apart -> 0.0.
    """
    if station_a not in STATION_ORDER or station_b not in STATION_ORDER:
        return 0.0
    distance = abs(STATION_ORDER[station_a] - STATION_ORDER[station_b])
    return max(0.0, 1.0 - distance / (_NETWORK_LENGTH - 1))


def _calc_travel_mode_match(mode_a, mode_b) -> int:
    """
    PARAMETER 7 -- Travel Mode Match (0 or 1).
    Dataset modes: "Train", "Train + Walking". Both railway-based -> 1.
    None -> 1 (railway-network default assumption, documented in output).
    """
    _COMPATIBLE = {"Train", "Train + Walking"}
    if mode_a is None or mode_b is None:
        return 1
    return 1 if (mode_a in _COMPATIBLE and mode_b in _COMPATIBLE) else 0


def _calc_companion_reliability(profile_a=None, profile_b=None):
    """
    PARAMETER 8 -- Companion Reliability (0-1 or "Unavailable").

    Leakage-safe: uses only pre-existing user profile stats.
    Returns "Unavailable" when no prior history exists for both users.

    Per-user formula (requires total_companion_requests > 0):
        acceptance_rate = accepted_matches / total_companion_requests
        completion_rate = completed_trips  / accepted_matches  (0 if accepted=0)
        no_show_rate    = no_show_count    / accepted_matches  (0 if accepted=0)
        reliability     = 0.4*acceptance_rate + 0.4*completion_rate + 0.2*(1-no_show_rate)

    Final = avg(reliability_A, reliability_B).
    If only one profile available, uses that user's score alone.
    """
    def _per_user(profile):
        if profile is None:
            return None
        total = int(profile.get('total_companion_requests', 0))
        if total == 0:
            return None
        accepted   = int(profile.get('accepted_matches', 0))
        completed  = int(profile.get('completed_trips',  0))
        no_shows   = int(profile.get('no_show_count',    0))
        acc_rate   = accepted  / total
        comp_rate  = completed / accepted if accepted > 0 else 0.0
        ns_rate    = no_shows  / accepted if accepted > 0 else 0.0
        return 0.4 * acc_rate + 0.4 * comp_rate + 0.2 * (1.0 - ns_rate)

    r_a = _per_user(profile_a)
    r_b = _per_user(profile_b)
    if r_a is None and r_b is None:
        return "Unavailable"
    if r_a is None: return round(r_b, 3)
    if r_b is None: return round(r_a, 3)
    return round((r_a + r_b) / 2.0, 3)


# ============================================================
# 6. MAIN ENGINE
# ============================================================

def calculate_final_compatibility(user_a: dict, user_b: dict,
                                   profile_a: dict = None,
                                   profile_b: dict = None) -> dict:
    """
    Phase 2E.1 Final Compatibility Engine.

    Parameters
    ----------
    user_a : dict
        Required: 'source', 'destination', 'time' (HH:MM)
        Optional: 'travel_mode'
    user_b : dict  (same structure as user_a)
    profile_a / profile_b : dict, optional
        Keys: total_companion_requests, accepted_matches, completed_trips, no_show_count

    Returns
    -------
    dict -- all 8 product-level parameters + ML probability + final score

    Hard Rules (applied BEFORE weighted scoring)
    --------------------------------------------
    RULE A: same_direction == 0  --> final_score = 0
    RULE B: shared_segment_count == 0  --> final_score = 0
    Both rules override ML probability.
    """
    explanation = []

    # ------------------------------------------------------------------
    # STEP 1 & 2: Validate and resolve station names
    # ------------------------------------------------------------------
    ua_src = resolve_station(user_a['source'])
    ua_dst = resolve_station(user_a['destination'])
    ub_src = resolve_station(user_b['source'])
    ub_dst = resolve_station(user_b['destination'])

    for station, label in [
        (ua_src, "User A source"), (ua_dst, "User A destination"),
        (ub_src, "User B source"), (ub_dst, "User B destination"),
    ]:
        if station not in STATION_ORDER:
            raise ValueError(f"Station not in supported network: '{station}' ({label})")

    if ua_src == ua_dst:
        raise ValueError("User A: source and destination cannot be the same.")
    if ub_src == ub_dst:
        raise ValueError("User B: source and destination cannot be the same.")

    # ------------------------------------------------------------------
    # STEP 3: Build ordered routes
    # ------------------------------------------------------------------
    rA     = get_route(ua_src, ua_dst)
    rB     = get_route(ub_src, ub_dst)
    len_a  = len(rA)
    len_b  = len(rB)

    # ------------------------------------------------------------------
    # STEP 4: Determine direction
    #
    # Uses station SEQUENCE INDICES, not common-station traversal order.
    # Direction is ALWAYS defined for valid distinct src/dst pairs.
    # ------------------------------------------------------------------
    sign_a        = get_direction_sign(ua_src, ua_dst)
    sign_b        = get_direction_sign(ub_src, ub_dst)
    same_direction = 1.0 if sign_a == sign_b else 0.0

    # ------------------------------------------------------------------
    # STEP 5: Common stations (set intersection -- for display)
    # ------------------------------------------------------------------
    common_stations    = [s for s in rA if s in set(rB)]
    common_station_count = len(common_stations)

    # ------------------------------------------------------------------
    # Shared segment (edge intersection -- for overlap and hard rule)
    # A single shared endpoint does NOT count as a shared segment.
    # ------------------------------------------------------------------
    if same_direction == 1.0:
        shared_segment     = get_shared_segment(rA, rB)
        shared_segment_count = len(shared_segment)
    else:
        shared_segment       = []
        shared_segment_count = 0

    # Route overlap based on shared segment (not raw common stations)
    if shared_segment_count > 0:
        route_overlap_pct = (shared_segment_count / min(len_a, len_b)) * 100.0
    else:
        route_overlap_pct = 0.0

    # Journey length similarity (station count proxy)
    journey_len_sim = min(len_a, len_b) / max(len_a, len_b) if max(len_a, len_b) > 0 else 1.0

    # ------------------------------------------------------------------
    # STEP 6: Hard incompatibility rules (evaluated BEFORE scoring)
    # ------------------------------------------------------------------
    dep_diff = _time_diff_minutes(user_a['time'], user_b['time'])

    # RULE A: Opposite travel directions
    if same_direction == 0.0:
        _hard_rule = "opposite_direction"
        explanation.append("Opposite travel directions")
        explanation.append("Final compatibility forced to 0 -- journeys travel in opposite directions.")

    # RULE C: Departure time difference too large (> 60 minutes)
    elif dep_diff > 60.0:
        _hard_rule = "time_difference_too_large"
        explanation.append(f"Departure time difference too large ({int(dep_diff)} minutes)")
        explanation.append("Final compatibility forced to 0 -- departure times are more than 60 minutes apart.")

    # RULE B: No shared travel segment
    elif shared_segment_count == 0:
        if common_station_count == 0:
            _hard_rule = "no_common_stations"
            explanation.append("No common railway stations")
            explanation.append("No shared journey segment")
        else:
            _hard_rule = "no_shared_segment"
            explanation.append(
                f"No shared journey segment (common station "
                f"'{common_stations[0] if common_stations else ''}' is only a connection point)"
            )
            explanation.append("Final compatibility forced to 0 -- no actual shared travel segment.")

    else:
        _hard_rule = None

    # ------------------------------------------------------------------
    # PARAMETER 1: Route Similarity
    # ------------------------------------------------------------------
    direction_factor = 1.0 if same_direction == 1.0 else 0.0

    if _hard_rule is not None:
        route_similarity = 0.0
    else:
        route_similarity = round(_calc_route_similarity(
            route_overlap_pct, journey_len_sim, direction_factor,
            shared_segment_count, len_a, len_b
        ), 4)

    # ------------------------------------------------------------------
    # PARAMETER 2: Route Overlap %
    # ------------------------------------------------------------------
    route_overlap_percentage = round(route_overlap_pct, 1)

    # ------------------------------------------------------------------
    # PARAMETER 3: Destination Similarity (network sequence, no geo coords)
    # ------------------------------------------------------------------
    destination_similarity = round(_calc_network_similarity(ua_dst, ub_dst), 4)

    # ------------------------------------------------------------------
    # PARAMETER 4: Start Location Similarity (network sequence, no geo coords)
    # ------------------------------------------------------------------
    start_location_similarity = round(_calc_network_similarity(ua_src, ub_src), 4)

    # ------------------------------------------------------------------
    # PARAMETER 5: Departure Time
    # ------------------------------------------------------------------
    departure_time_difference_minutes = round(dep_diff, 1)
    departure_time_compatibility    = round(_time_compatibility(dep_diff), 4)

    # ------------------------------------------------------------------
    # PARAMETER 6: Travel Mode Match
    # ------------------------------------------------------------------
    travel_mode_match = _calc_travel_mode_match(
        user_a.get('travel_mode'), user_b.get('travel_mode')
    )

    # ------------------------------------------------------------------
    # PARAMETER 7: Companion Reliability
    # ------------------------------------------------------------------
    companion_reliability = _calc_companion_reliability(profile_a, profile_b)

    # ------------------------------------------------------------------
    # ML PREDICTION (Layer 1 -- informational, NEVER overrides hard rules)
    #
    # Geographic features are DISABLED (Phase 2D revert).
    # Imputing 0.0 would silently corrupt inference.
    # ML returns "Unavailable" until coordinates are independently verified.
    # ------------------------------------------------------------------
    ml_prob   = "Unavailable"
    ml_status = ("Unavailable -- geographic features (source_geographic_distance, "
                 "destination_geographic_distance) are disabled (Phase 2D revert). "
                 "Imputing 0.0 would corrupt inference. Deterministic score is authoritative.")

    # ------------------------------------------------------------------
    # FINAL COMPATIBILITY SCORE
    # ------------------------------------------------------------------
    if _hard_rule is not None:
        # ── HARD RULE TRIGGERED ───────────────────────────────────────
        final_score = 0.0

    else:
        # ── NORMAL WEIGHTED SCORING ───────────────────────────────────
        _rsw = WEIGHTS.get('route_similarity_sub_weight', 0.5)
        _row = WEIGHTS.get('route_overlap_sub_weight',    0.5)
        route_component = route_similarity * _rsw + (route_overlap_pct / 100.0) * _row

        _dtw = WEIGHTS.get('departure_time_sub_weight', 1.0)
        time_component = departure_time_compatibility * _dtw

        _slw = WEIGHTS.get('start_location_sub_weight', 0.5)
        _dsw = WEIGHTS.get('destination_sub_weight',    0.5)
        location_component = start_location_similarity * _slw + destination_similarity * _dsw

        mode_component = float(travel_mode_match)

        if companion_reliability == "Unavailable":
            _rel = WEIGHTS.get('companion_reliability_unavailable_default', 0.5)
            explanation.append(f"Companion reliability unavailable -- neutral default ({_rel}) applied.")
        else:
            _rel = companion_reliability

        _wrc = WEIGHTS.get('route_compatibility',    40.0)
        _wtc = WEIGHTS.get('time_compatibility',     25.0)
        _wlc = WEIGHTS.get('location_compatibility', 15.0)
        _wtm = WEIGHTS.get('travel_mode',             5.0)
        _wcr = WEIGHTS.get('companion_reliability',  15.0)
        _total_w = _wrc + _wtc + _wlc + _wtm + _wcr

        final_score = (
            route_component    * _wrc +
            time_component     * _wtc +
            location_component * _wlc +
            mode_component     * _wtm +
            _rel               * _wcr
        )
        final_score = (final_score / _total_w) * 100.0 if _total_w > 0 else 0.0

        # Contextual notes
        if dep_diff > 60:
            explanation.append(f"Large departure time gap: {int(dep_diff)} minutes.")
        elif dep_diff <= 15:
            explanation.append(f"Excellent departure time alignment: {int(dep_diff)} minutes.")
        if route_overlap_pct >= 80:
            explanation.append(f"Excellent route overlap: {route_overlap_pct:.1f}%.")
        elif route_overlap_pct >= 50:
            explanation.append(f"Moderate route overlap: {route_overlap_pct:.1f}%.")
        if not explanation:
            explanation.append("Partial journey overlap.")

    # 100% Match Override Rule
    try:
        ua_src_norm = ua_src.strip().lower()
        ub_src_norm = ub_src.strip().lower()
        ua_dst_norm = ua_dst.strip().lower()
        ub_dst_norm = ub_dst.strip().lower()
        if ua_src_norm == ub_src_norm and ua_dst_norm == ub_dst_norm and dep_diff <= 5.0:
            final_score = 100.0
            explanation = ["100% Match Override: Exact same source, destination, and departure time within 5 minutes."]
    except Exception:
        pass

    final_score = max(0.0, min(100.0, final_score))

    return {
        # ── 8 Product-Level Parameters ───────────────────────────────
        "route_similarity"                 : route_similarity,
        "route_overlap_percentage"         : route_overlap_percentage,
        "destination_similarity"           : destination_similarity,
        "start_location_similarity"        : start_location_similarity,
        "departure_time_difference_minutes": int(departure_time_difference_minutes),
        "departure_time_compatibility"     : departure_time_compatibility,
        "travel_mode_match"                : travel_mode_match,
        "companion_reliability"            : companion_reliability,

        # ── ML Layer (informational -- does NOT override hard rules) ──
        "predicted_match_success_probability": ml_prob,
        "ml_status"                          : ml_status,

        # ── Final Score ──────────────────────────────────────────────
        "final_compatibility_score": int(round(final_score)),
        "compatibility_label"      : get_label(int(round(final_score))),

        # ── Supporting / Debug Fields ────────────────────────────────
        "common_stations"      : common_stations,
        "common_station_count" : common_station_count,
        "shared_segment"       : shared_segment,
        "shared_segment_count" : shared_segment_count,
        "same_direction"       : int(same_direction),
        "direction_sign_a"     : sign_a,
        "direction_sign_b"     : sign_b,

        "explanation": explanation,
    }
