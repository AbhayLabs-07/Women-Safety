"""
stage_compatibility.py -- Phase 2F Update
===========================================
Single-stage compatibility calculator for the multi-modal journey engine.

Public API
----------
compare_stages(stage_a, stage_b) -> dict

    Computes compatibility between two individual travel stages.

    For TRAIN vs TRAIN:
        Delegates to the existing Phase 2E.1 compatibility_engine.
        Hard rules (opposite direction, no shared segment) are fully inherited.
        railway_ml_match_probability = None (geographic features disabled,
        Phase 2D revert policy -- NEVER substitute 0.0 for missing data).

    For non-TRAIN stages or cross-mode pairs:
        Uses time proximity (departure time only) and mode compatibility matrix.
        route_compatibility  = None   (no route geometry available)
        direction_compatibility = None

Return schema
-------------
{
    "mode_match":                  bool,
    "mode_compatibility_score":    float,  # 0.0-1.0 from config matrix
    "time_compatibility":          float | None,   # 0.0-1.0 (based on departure time)
    "route_compatibility":         float | None,   # 0.0-1.0  (TRAIN only)
    "direction_compatibility":     int   | None,   # 0 or 1   (TRAIN only)
    "compatibility_score":         int,            # 0-100
    "shared_segment":              bool,
    "shared_stations":             list  | None,   # canonical station names (TRAIN)
    "railway_ml_match_probability":None,           # always null in Phase 2F
    "engine_result":               dict  | None,   # full engine output (TRAIN only)
    "error":                       str   | None,
}
"""

import os
import json
import math
from datetime import datetime

from transport_mode_resolver import TransportMode, resolve_mode
from station_resolver import resolve_station as _raw_resolve_station

# ============================================================
# Load mode compatibility config
# ============================================================

_DIR              = os.path.dirname(os.path.abspath(__file__))
_MODE_COMPAT_PATH = os.path.join(_DIR, 'config', 'mode_compatibility.json')

with open(_MODE_COMPAT_PATH, 'r') as _f:
    _CFG = json.load(_f)

_SAME_SCORES       = _CFG['same_mode_scores']
_CROSS_SCORES      = _CFG['cross_mode_scores']
_NT_WEIGHTS        = _CFG['non_train_stage_score_weights']  # non-train weights
_TIME_DECAY        = _CFG['time_decay']


# ============================================================
# Internal time utilities
# ============================================================

def _time_diff_minutes(t1: str, t2: str) -> float:
    """
    Absolute departure-time difference in minutes, midnight-wrap aware.
    Maximum returned value is 720 (12 hours).
    """
    fmt = '%H:%M'
    dt1 = datetime.strptime(str(t1).strip(), fmt)
    dt2 = datetime.strptime(str(t2).strip(), fmt)
    diff = abs((dt1 - dt2).total_seconds() / 60.0)
    return (24 * 60) - diff if diff > (12 * 60) else diff


def _time_compatibility(diff_minutes: float) -> float:
    """
    Exponential decay: exp(-(diff / scale)^exponent).
    Parameters come from config/mode_compatibility.json.

    Reference values (default scale=25, exponent=1.5):
      0 min  -> 1.000
     15 min  -> 0.630
     25 min  -> 0.368
     60 min  -> 0.088
    """
    scale = _TIME_DECAY.get('scale_minutes', 25.0)
    exp   = _TIME_DECAY.get('exponent',      1.5)
    return math.exp(-((diff_minutes / scale) ** exp))


# ============================================================
# Mode compatibility lookup
# ============================================================

def _mode_compat_score(mode_a: TransportMode, mode_b: TransportMode) -> float:
    """
    Retrieve the mode compatibility score (0.0-1.0) from config.
    Same mode -> same_mode_scores.
    Different modes -> cross_mode_scores (symmetric key lookup).
    Falls back to 0.05 for any unmatched cross-mode pair.
    """
    if mode_a == mode_b:
        return float(_SAME_SCORES.get(mode_a.value, 1.0))

    key_ab = f"{mode_a.value}|{mode_b.value}"
    key_ba = f"{mode_b.value}|{mode_a.value}"
    if key_ab in _CROSS_SCORES:
        return float(_CROSS_SCORES[key_ab])
    if key_ba in _CROSS_SCORES:
        return float(_CROSS_SCORES[key_ba])
    return 0.05   # unmatched cross-mode pair (very low)


# ============================================================
# Station resolution wrapper
# ============================================================

def _resolve_station(raw: str):
    """
    Resolve to canonical Western Railway station name.
    Returns (canonical_name: str, error: str|None).
    """
    result = _raw_resolve_station(raw)
    return result['canonical_name'], result['error']


# ============================================================
# TRAIN vs TRAIN comparison
# ============================================================

def _compare_train_stages(stage_a: dict, stage_b: dict) -> dict:
    """
    Compare two TRAIN stages via the Phase 2E.1 compatibility engine.

    Hard rules inherited from compatibility_engine:
      RULE A: opposite travel directions  -> final_score = 0
      RULE B: no shared travel segment    -> final_score = 0

    ML probability disabled (Phase 2D revert).
    Never impute geographic features with 0.0.
    """
    # Lazy import to avoid circular dependency and to keep Phase 2E intact
    from compatibility_engine import calculate_final_compatibility

    # Resolve stations
    canon_a_src,  err_a_src  = _resolve_station(stage_a.get('origin',      ''))
    canon_a_dst,  err_a_dst  = _resolve_station(stage_a.get('destination', ''))
    canon_b_src,  err_b_src  = _resolve_station(stage_b.get('origin',      ''))
    canon_b_dst,  err_b_dst  = _resolve_station(stage_b.get('destination', ''))

    station_errors = []
    if err_a_src:  station_errors.append(f"A origin '{stage_a.get('origin', '')}': {err_a_src}")
    if err_a_dst:  station_errors.append(f"A dest '{stage_a.get('destination', '')}': {err_a_dst}")
    if err_b_src:  station_errors.append(f"B origin '{stage_b.get('origin', '')}': {err_b_src}")
    if err_b_dst:  station_errors.append(f"B dest '{stage_b.get('destination', '')}': {err_b_dst}")

    if station_errors:
        return _error_result(True, 1.0, f"Station resolution failed: {'; '.join(station_errors)}")

    user_a = {
        "source":       canon_a_src,
        "destination":  canon_a_dst,
        "time":         stage_a['departure_time'],
    }
    user_b = {
        "source":       canon_b_src,
        "destination":  canon_b_dst,
        "time":         stage_b['departure_time'],
    }

    try:
        eng = calculate_final_compatibility(user_a, user_b)
    except ValueError as exc:
        return _error_result(True, 1.0, str(exc))
    except Exception as exc:
        return _error_result(True, 1.0, f"Engine error: {exc}")

    return {
        "mode_match":                  True,
        "mode_compatibility_score":    1.0,
        "time_compatibility":          round(float(eng["departure_time_compatibility"]), 4),
        "route_compatibility":         round(float(eng["route_similarity"]), 4),
        "direction_compatibility":     int(eng["same_direction"]),
        "compatibility_score":         int(eng["final_compatibility_score"]),
        "shared_segment":              eng["shared_segment_count"] > 0,
        "shared_stations":             list(eng.get("shared_segment", [])),
        "railway_ml_match_probability": None,   # disabled -- Phase 2D revert
        "engine_result":               eng,
        "error":                       None,
    }


# ============================================================
# Non-TRAIN or cross-mode comparison
# ============================================================

def _compare_non_train_stages(stage_a: dict, stage_b: dict,
                             mode_a: TransportMode,
                             mode_b: TransportMode) -> dict:
    """
    Compare two stages where at least one is not TRAIN.

    route_compatibility  = None  (no route geometry available)
    direction_compatibility = None
    Scored using mode compatibility matrix + time proximity only.
    """
    mode_match = (mode_a == mode_b)
    mc_score   = _mode_compat_score(mode_a, mode_b)

    try:
        dep_diff    = _time_diff_minutes(
            stage_a['departure_time'], stage_b['departure_time']
        )
        time_compat = round(_time_compatibility(dep_diff), 4)
    except Exception:
        dep_diff    = None
        time_compat = None

    mw = float(_NT_WEIGHTS.get('mode_weight', 0.40))
    tw = float(_NT_WEIGHTS.get('time_weight',  0.60))

    if time_compat is not None:
        raw_score = (mc_score * mw + time_compat * tw) * 100.0
    else:
        raw_score = mc_score * 100.0   # time unavailable: mode only

    score = max(0, min(100, int(round(raw_score))))

    # Hard time limit check (Rule C equivalent for non-train stages)
    if dep_diff is not None and dep_diff > 60.0:
        score = 0

    return {
        "mode_match":                  mode_match,
        "mode_compatibility_score":    round(mc_score, 4),
        "time_compatibility":          time_compat,
        "route_compatibility":         None,
        "direction_compatibility":     None,
        "compatibility_score":         score,
        "shared_segment":              False,
        "shared_stations":             None,
        "railway_ml_match_probability": None,
        "engine_result":               None,
        "error":                       None,
    }


# ============================================================
# Helpers
# ============================================================

def _error_result(mode_match: bool, mc_score: float, error_msg: str) -> dict:
    return {
        "mode_match":                  mode_match,
        "mode_compatibility_score":    mc_score,
        "time_compatibility":          None,
        "route_compatibility":         None,
        "direction_compatibility":     None,
        "compatibility_score":         0,
        "shared_segment":              False,
        "shared_stations":             None,
        "railway_ml_match_probability": None,
        "engine_result":               None,
        "error":                       error_msg,
    }


# ============================================================
# Public API
# ============================================================

def compare_stages(stage_a: dict, stage_b: dict) -> dict:
    """
    Compare two travel stages and return a compatibility result dict.

    Parameters
    ----------
    stage_a, stage_b : dict
        Stage dicts with required keys:
            origin               : str
            destination          : str
            mode                 : str   (resolved via transport_mode_resolver)
            departure_time       : str   (HH:MM)

    Returns
    -------
    dict -- see module docstring for full schema.
    """
    mode_str_a = str(stage_a.get('mode', '')).strip()
    mode_str_b = str(stage_b.get('mode', '')).strip()

    mode_a = resolve_mode(mode_str_a)
    mode_b = resolve_mode(mode_str_b)

    # Unresolvable mode(s)
    if mode_a is None or mode_b is None:
        unresolvable = []
        if mode_a is None:
            unresolvable.append(f"'{mode_str_a}' (stage A)")
        if mode_b is None:
            unresolvable.append(f"'{mode_str_b}' (stage B)")
        return _error_result(
            False, 0.0,
            f"Unresolvable mode(s): {', '.join(unresolvable)}"
        )

    # Both TRAIN -> railway engine
    if mode_a == TransportMode.TRAIN and mode_b == TransportMode.TRAIN:
        return _compare_train_stages(stage_a, stage_b)

    # All other cases
    return _compare_non_train_stages(stage_a, stage_b, mode_a, mode_b)
