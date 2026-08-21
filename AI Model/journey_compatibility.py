"""
journey_compatibility.py -- Phase 2F Update
=============================================
Multi-modal journey compatibility engine.

Public API
----------
calculate_journey_compatibility(journey_a, journey_b) -> dict

    Computes overall compatibility between two full journeys.
    Validates input structure and stage chronology.
    Builds the full N x M travel stage compatibility matrix.
    Extracts the best meaningful shared segment.
    Calculates journey coverage score.
    Returns Phase 2F final score.

Score formula (Phase 2F):
    final_score = w1 * best_shared_segment_score + w2 * journey_coverage_score

Where w1=0.6, w2=0.4 (configurable).
"""

import os
import json
from datetime import datetime

from stage_compatibility import compare_stages
from transport_mode_resolver import resolve_mode, resolve_mode_name

# ============================================================
# Load mode compatibility config
# ============================================================

_DIR = os.path.dirname(os.path.abspath(__file__))
_MODE_COMPAT_PATH = os.path.join(_DIR, 'config', 'mode_compatibility.json')

with open(_MODE_COMPAT_PATH, 'r') as _f:
    _CFG = json.load(_f)

_STAGE_IMPORTANCE = _CFG['stage_importance']
_SCORE_WEIGHTS  = _CFG['journey_score_weights']
_THRESH         = _CFG['compatibility_threshold']


# ============================================================
# Validation Utilities
# ============================================================

def _parse_time(t_str: str) -> datetime:
    """Parse HH:MM string to dummy datetime (same day)."""
    return datetime.strptime(str(t_str).strip(), '%H:%M')


def _time_diff_minutes(t1_str: str, t2_str: str) -> float:
    """Absolute minute difference, midnight-wrap aware. Max 720."""
    t1 = datetime.strptime(str(t1_str).strip(), '%H:%M')
    t2 = datetime.strptime(str(t2_str).strip(), '%H:%M')
    diff = abs((t1 - t2).total_seconds() / 60.0)
    return (24 * 60) - diff if diff > (12 * 60) else diff


def _validate_journey(journey: dict, user_label: str):
    """
    Validates journey structure, required keys, modes, and stage chronology.
    Raises ValueError on failure.
    """
    if 'stages' not in journey or not isinstance(journey['stages'], list):
        raise ValueError(f"{user_label} journey must contain a 'stages' list.")

    stages = journey['stages']
    if not stages:
        raise ValueError(f"{user_label} journey must have at least one stage.")

    for i, stage in enumerate(stages):
        # 1. Required keys
        for k in ['origin', 'destination', 'mode', 'departure_time']:
            if k not in stage or not str(stage[k]).strip():
                raise ValueError(f"{user_label} Stage {i+1}: Missing or empty '{k}'.")

        # 2. Origin != Destination
        if stage['origin'].strip().lower() == stage['destination'].strip().lower():
            raise ValueError(f"{user_label} Stage {i+1}: Origin and destination cannot be the same.")

        # 3. Mode validation
        mode_str = stage['mode']
        mode_enum = resolve_mode(mode_str)
        if mode_enum is None:
            raise ValueError(f"{user_label} Stage {i+1}: Invalid mode '{mode_str}'.")
        # Overwrite with canonical name to ensure consistent matching downstream
        stage['mode'] = mode_enum.value

        # 4. Time format validation
        try:
            dep_dt = _parse_time(stage['departure_time'])
        except ValueError:
            raise ValueError(f"{user_label} Stage {i+1}: Time must be in HH:MM format.")

        # 5. Chronology check (Departure of Stage i <= Departure of Stage i+1)
        if i > 0:
            prev_stage = stages[i-1]
            try:
                prev_dep = _parse_time(prev_stage['departure_time'])
                curr_dep = _parse_time(stage['departure_time'])
                
                # Check for significant backward jumps (e.g. going from 14:00 to 08:00 on the same day).
                # We allow some difference for midnight wrapping (e.g., 23:50 -> 00:15).
                diff_sec = (curr_dep - prev_dep).total_seconds()
                if diff_sec < 0 and abs(diff_sec) < 43200:
                    # If it jumps back by less than 12 hours, it's a chronology error
                    # (if it jumps back by > 12 hours, assume midnight wrap).
                    raise ValueError(
                        f"{user_label}: Chronology error. Stage {i} departs at {prev_stage['departure_time']}, "
                        f"but Stage {i+1} departs earlier at {stage['departure_time']}."
                    )
            except ValueError:
                pass


# ============================================================
# Core Logic
# ============================================================

def _calculate_journey_coverage(stage_matrix: list, stages_a: list, stages_b: list) -> float:
    """
    Calculate the journey coverage score.
    Formula: Coverage = sum(best_match(stage_i) * importance(stage_i)) / sum(importance(stage_i))
    Computed symmetrically for A and B, then averaged.
    """
    def _stage_coverage(stages, get_matches_for_stage):
        total_score = 0.0
        total_importance = 0.0

        for i, stage in enumerate(stages):
            imp = float(_STAGE_IMPORTANCE.get(stage['mode'], 0.5))
            matches = get_matches_for_stage(i)
            # best score for this stage against any stage in the other journey
            best_score = max([m['result']['compatibility_score'] for m in matches]) if matches else 0
            
            # Zero out if below the meaningful threshold
            if best_score < _THRESH:
                best_score = 0
                
            total_score += (best_score / 100.0) * imp
            total_importance += imp

        return (total_score / total_importance * 100.0) if total_importance > 0 else 0.0

    # User A perspective
    cov_a = _stage_coverage(stages_a, lambda i: [m for m in stage_matrix if m['a_index'] == i])
    
    # User B perspective
    cov_b = _stage_coverage(stages_b, lambda j: [m for m in stage_matrix if m['b_index'] == j])

    return (cov_a + cov_b) / 2.0


def calculate_journey_compatibility(journey_a: dict, journey_b: dict) -> dict:
    """
    Phase 2F Multi-Modal Journey Compatibility Engine.

    Parameters
    ----------
    journey_a, journey_b : dict
        Journey dicts with 'stages' list.
        Each stage must have: origin, destination, mode, departure_time.

    Returns
    -------
    dict
        overall_score, best_shared_segment, compatible_segments, matrix, etc.
    """
    explanation = []

    # 1. Validation
    try:
        _validate_journey(journey_a, "User A")
        _validate_journey(journey_b, "User B")
    except ValueError as e:
        return {
            "overall_score": 0,
            "best_shared_segment": None,
            "compatible_segments": [],
            "error": str(e)
        }

    stages_a = journey_a['stages']
    stages_b = journey_b['stages']

    # 2. Build Stage Matrix (N x M comparisons)
    matrix = []
    compatible_segments = []
    best_segment = None
    best_segment_score = 0

    for i, sa in enumerate(stages_a):
        for j, sb in enumerate(stages_b):
            res = compare_stages(sa, sb)
            
            match_data = {
                "a_index": i,
                "b_index": j,
                "stage_a": sa,
                "stage_b": sb,
                "result": res
            }
            matrix.append(match_data)

            score = res['compatibility_score']
            
            # If the stage comparison passes the threshold, it is a compatible segment
            if score >= _THRESH:
                seg_info = {
                    "a_index": i,
                    "b_index": j,
                    "mode_a": sa['mode'],
                    "mode_b": sb['mode'],
                    "origin_a": sa['origin'],
                    "destination_a": sa['destination'],
                    "origin_b": sb['origin'],
                    "destination_b": sb['destination'],
                    "score": score,
                    "is_train_match": (sa['mode'] == 'TRAIN' and sb['mode'] == 'TRAIN'),
                    "shared_stations": res.get('shared_stations')
                }
                compatible_segments.append(seg_info)

                # Keep track of the absolute best segment
                if score > best_segment_score:
                    best_segment_score = score
                    best_segment = seg_info

    # 3. Calculate Journey Coverage Score
    coverage_score = _calculate_journey_coverage(matrix, stages_a, stages_b)

    # 4. Final Score Calculation (0.6 * Best + 0.4 * Coverage)
    w_best = float(_SCORE_WEIGHTS.get('best_shared_segment_weight', 0.60))
    w_cov  = float(_SCORE_WEIGHTS.get('journey_coverage_weight',    0.40))

    if best_segment:
        final_score = (best_segment_score * w_best) + (coverage_score * w_cov)
        
        explanation.append(f"Identified {len(compatible_segments)} compatible segment(s).")
        explanation.append(
            f"Best segment: User A Stage {best_segment['a_index']+1} ({best_segment['mode_a']}) "
            f"vs User B Stage {best_segment['b_index']+1} ({best_segment['mode_b']}) -> Score {best_segment_score}/100."
        )
        if best_segment['is_train_match'] and best_segment['shared_stations']:
            explanation.append(f"Shared railway segment: {' -> '.join(best_segment['shared_stations'])}")
            
        explanation.append(f"Overall journey coverage score: {coverage_score:.1f}/100.")
        explanation.append(f"Final score weighted as ({w_best} * Best Segment) + ({w_cov} * Journey Coverage).")
    else:
        final_score = 0.0
        explanation.append("No meaningfully compatible segments found between the two journeys.")
        if matrix:
            highest_raw = max([m['result']['compatibility_score'] for m in matrix])
            explanation.append(f"Highest single stage score was {highest_raw}/100 (threshold is {_THRESH}).")

    # Hard departure time difference check (Rule C journey level)
    try:
        dep_diff_journey = _time_diff_minutes(stages_a[0]['departure_time'], stages_b[0]['departure_time'])
    except Exception:
        dep_diff_journey = 0.0

    if dep_diff_journey > 60.0:
        final_score = 0.0
        explanation.append(f"Forced compatibility score to 0 -- departure time difference ({int(dep_diff_journey)} mins) exceeds the 60-minute limit.")

    # 100% Match Override Rule
    try:
        src_a = stages_a[0]['origin'].strip().lower()
        src_b = stages_b[0]['origin'].strip().lower()
        dst_a = stages_a[-1]['destination'].strip().lower()
        dst_b = stages_b[-1]['destination'].strip().lower()
        if src_a == src_b and dst_a == dst_b and dep_diff_journey <= 5.0:
            final_score = 100.0
            explanation = ["100% Match Override: Exact same source, destination, and departure time within 5 minutes."]
    except Exception:
        pass

    final_score = max(0, min(100, int(round(final_score))))

    # 5. Labeling
    def _get_label(score):
        if score <= 20: return "Very Low"
        if score <= 40: return "Low"
        if score <= 60: return "Moderate"
        if score <= 80: return "High"
        return "Very High"

    return {
        "overall_score": final_score,
        "label": _get_label(final_score),
        "best_shared_segment": best_segment,
        "compatible_segments": compatible_segments,
        "journey_coverage_score": round(coverage_score, 1),
        "explanation": explanation,
        "error": None,
        # Matrix is included for debugging/reporting if needed
        "_matrix": matrix 
    }
