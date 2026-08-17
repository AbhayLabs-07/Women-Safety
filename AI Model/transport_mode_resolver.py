"""
transport_mode_resolver.py -- Phase 2F
========================================
Canonical transport mode resolution for the multi-modal journey engine.

Resolves arbitrary user-input strings to canonical TransportMode enum values.
Resolution is case-insensitive and whitespace-normalised.

Canonical modes (Phase 2F):
    WALK, TRAIN, AUTO_RICKSHAW, BUS, METRO, TAXI, OTHER

Usage
-----
    from transport_mode_resolver import TransportMode, resolve_mode

    mode = resolve_mode("local train")   # -> TransportMode.TRAIN
    mode = resolve_mode("auto rickshaw") # -> TransportMode.AUTO_RICKSHAW
    mode = resolve_mode("xyz")           # -> None  (unrecognised)

Design rules
------------
- Do NOT allow arbitrary strings to create different modes.
- This file is the SINGLE SOURCE OF TRUTH for mode identity.
- All callers (leg_compatibility, journey_compatibility, console tests) must
  use resolve_mode() instead of comparing raw strings.
- Adding a new alias requires updating _NORMALIZER only -- nowhere else.
"""

from enum import Enum


# ============================================================
# Canonical mode enum
# ============================================================

class TransportMode(Enum):
    """
    Canonical transport mode enum for Phase 2F.
    Use .value to get the string representation (e.g., "TRAIN").
    """
    WALK          = "WALK"
    TRAIN         = "TRAIN"
    AUTO_RICKSHAW = "AUTO_RICKSHAW"
    BUS           = "BUS"
    METRO         = "METRO"
    TAXI          = "TAXI"
    OTHER         = "OTHER"


# ============================================================
# Normalisation table
# All keys are lowercase, whitespace-collapsed strings.
# ============================================================

_NORMALIZER: dict = {

    # ── WALK ──────────────────────────────────────────────────────
    "walk":           TransportMode.WALK,
    "walking":        TransportMode.WALK,
    "on foot":        TransportMode.WALK,
    "foot":           TransportMode.WALK,
    "hike":           TransportMode.WALK,
    "hiking":         TransportMode.WALK,
    "pedestrian":     TransportMode.WALK,
    "stroll":         TransportMode.WALK,

    # ── TRAIN ─────────────────────────────────────────────────────
    "train":           TransportMode.TRAIN,
    "local train":     TransportMode.TRAIN,
    "local":           TransportMode.TRAIN,
    "railway":         TransportMode.TRAIN,
    "rail":            TransportMode.TRAIN,
    "western railway": TransportMode.TRAIN,
    "wr":              TransportMode.TRAIN,
    "suburban":        TransportMode.TRAIN,
    "suburban train":  TransportMode.TRAIN,
    "local rail":      TransportMode.TRAIN,
    "cr":              TransportMode.TRAIN,   # Central Railway alias
    "central railway": TransportMode.TRAIN,

    # ── AUTO_RICKSHAW ──────────────────────────────────────────────
    "auto":             TransportMode.AUTO_RICKSHAW,
    "auto rickshaw":    TransportMode.AUTO_RICKSHAW,
    "autorickshaw":     TransportMode.AUTO_RICKSHAW,
    "auto_rickshaw":    TransportMode.AUTO_RICKSHAW,
    "rickshaw":         TransportMode.AUTO_RICKSHAW,
    "tuk tuk":          TransportMode.AUTO_RICKSHAW,
    "tuk-tuk":          TransportMode.AUTO_RICKSHAW,
    "three wheeler":    TransportMode.AUTO_RICKSHAW,
    "three-wheeler":    TransportMode.AUTO_RICKSHAW,

    # ── BUS ───────────────────────────────────────────────────────
    "bus":          TransportMode.BUS,
    "best bus":     TransportMode.BUS,
    "best":         TransportMode.BUS,
    "city bus":     TransportMode.BUS,
    "public bus":   TransportMode.BUS,
    "minibus":      TransportMode.BUS,
    "mini bus":     TransportMode.BUS,
    "mini-bus":     TransportMode.BUS,

    # ── METRO ─────────────────────────────────────────────────────
    "metro":        TransportMode.METRO,
    "subway":       TransportMode.METRO,
    "tube":         TransportMode.METRO,
    "underground":  TransportMode.METRO,
    "mrt":          TransportMode.METRO,
    "metro rail":   TransportMode.METRO,

    # ── TAXI ──────────────────────────────────────────────────────
    "taxi":     TransportMode.TAXI,
    "cab":      TransportMode.TAXI,
    "ola":      TransportMode.TAXI,
    "uber":     TransportMode.TAXI,
    "rapido":   TransportMode.TAXI,
    "app cab":  TransportMode.TAXI,
    "app-cab":  TransportMode.TAXI,
    "car":      TransportMode.TAXI,

    # ── OTHER ─────────────────────────────────────────────────────
    "other":    TransportMode.OTHER,
    "misc":     TransportMode.OTHER,
    "unknown":  TransportMode.OTHER,
}


# ============================================================
# Public API
# ============================================================

def resolve_mode(user_input: str):
    """
    Resolve a user-provided mode string to a canonical TransportMode value.

    Resolution is case-insensitive and whitespace-normalised.

    Parameters
    ----------
    user_input : str
        Raw mode string (e.g. "local train", "Auto Rickshaw", "WALK").

    Returns
    -------
    TransportMode | None
        Canonical enum value, or None if the input is not recognised.
        Callers should treat None as a validation error.
    """
    if not user_input or not str(user_input).strip():
        return None
    normalised = ' '.join(str(user_input).strip().lower().split())
    return _NORMALIZER.get(normalised, None)


def resolve_mode_name(user_input: str):
    """
    Resolve to a canonical mode name string (e.g., "TRAIN").
    Returns None if unrecognised.
    """
    mode = resolve_mode(user_input)
    return mode.value if mode is not None else None


def list_supported_modes() -> list:
    """Return a sorted list of all canonical mode name strings."""
    return sorted(m.value for m in TransportMode)


def list_all_aliases() -> dict:
    """
    Return the full normalisation alias table for documentation or debugging.
    Maps raw alias -> canonical mode name string.
    """
    return {k: v.value for k, v in sorted(_NORMALIZER.items())}
