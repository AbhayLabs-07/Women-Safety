"""
station_resolver.py -- Phase 2E.1
==================================
Canonical station name resolution for the Western Railway companion matching system.

Resolution priority:
  1. Exact match      (case-insensitive, whitespace-normalized)
  2. Alias / shortcode
  3. Fuzzy match      (conservative threshold 0.80 -- avoids false positives)
  4. No match         (returns error)

This module loads station names from config/western_railway_station_order.json,
which is the SINGLE SOURCE OF TRUTH for station identity and sequence.
"""

import json
import os
import difflib

# ============================================================
# Load station list from JSON (single source of truth)
# ============================================================

_DIR = os.path.dirname(os.path.abspath(__file__))
_STATION_ORDER_PATH = os.path.join(_DIR, 'config', 'western_railway_station_order.json')

with open(_STATION_ORDER_PATH, 'r') as _f:
    _STATION_ORDER_RAW = json.load(_f)

# Remove the "_note" key if present
STATION_ORDER = {k: v for k, v in _STATION_ORDER_RAW.items() if not k.startswith('_')}

# Ordered canonical list (south -> north)
CANONICAL_STATIONS = sorted(STATION_ORDER.keys(), key=lambda s: STATION_ORDER[s])
_LOWER_CANONICALS  = [s.lower() for s in CANONICAL_STATIONS]

# ============================================================
# Alias table  (lowercase normalized -> canonical name)
# ============================================================

STATION_ALIASES = {
    # Short codes
    "adh": "Andheri",
    "ccg": "Churchgate",
    "bvi": "Borivali",
    "bct": "Mumbai Central",
    "dr":  "Dadar",
    "ba":  "Bandra",
    "vp":  "Vile Parle",
    "kh":  "Khar Road",

    # Common aliases / spelling variants
    "mc":              "Mumbai Central",
    "khar":            "Khar Road",
    "bhayander":       "Bhayandar",
    "bhayander station": "Bhayandar",
    "andheri station": "Andheri",
    "borivali station": "Borivali",
    "santacruz station": "Santacruz",
    "churchgate station": "Churchgate",
    "dadar station":     "Dadar",
    "bandra station":    "Bandra",
    "malad station":     "Malad",
    "kandivali station": "Kandivali",
    "goregaon station":  "Goregaon",
    "jogeshwari station": "Jogeshwari",
    "vile parle station": "Vile Parle",
    "khar road station":  "Khar Road",
    "mahalaxmi station":  "Mahalaxmi",
    "lower parel station": "Lower Parel",
    "prabhadevi station":  "Prabhadevi",
    "matunga road station": "Matunga Road",
    "mahim station":        "Mahim",
    "dahisar station":      "Dahisar",
    "mira road station":    "Mira Road",
    "grant road station":   "Grant Road",
    "charni road station":  "Charni Road",
    "marine lines station": "Marine Lines",
    "ram mandir station":   "Ram Mandir",
    "mumbai central station": "Mumbai Central",
    
    # Campus/Landmark mappings (SIH Integration)
    "tcet college": "Kandivali",
    "tcet": "Kandivali",
    "thakur college": "Kandivali",
    "thakur college of engineering": "Kandivali",
    "thakur college of engineering & technology": "Kandivali",
    "thakur college of engineering and technology": "Kandivali",

    # Northern terminal station mappings (SIH Integration)
    "virar": "Bhayandar",
    "virar station": "Bhayandar",
    "vasai": "Bhayandar",
    "vasai road": "Bhayandar",
    "vasai road station": "Bhayandar",
    "vasai station": "Bhayandar",
    "nallasopara": "Bhayandar",
    "nallasopara station": "Bhayandar",
    "naigaon": "Bhayandar",
    "naigaon station": "Bhayandar",
}

# Fuzzy matching: conservative threshold to avoid wrong-station matches
FUZZY_THRESHOLD = 0.80


# ============================================================
# Normalization
# ============================================================

def _normalize(raw: str) -> str:
    """
    Normalize user input for matching:
      1. Strip leading/trailing whitespace
      2. Lowercase
      3. Collapse multiple internal spaces
      4. Remove trailing word 'station' (e.g., 'Andheri Station' -> 'andheri')
    """
    s = raw.strip().lower()
    s = ' '.join(s.split())                   # collapse spaces
    if s.endswith(' station'):
        s = s[:-8].rstrip()
    return s


# ============================================================
# Main resolver
# ============================================================

def resolve_station(user_input: str) -> dict:
    """
    Resolve a user-provided string to a canonical Western Railway station name.

    Returns
    -------
    dict:
        canonical_name : str | None   -- canonical station name if resolved
        matched_by     : str | None   -- "exact" | "alias" | "fuzzy" | None
        confidence     : float        -- 1.0 for exact/alias, ratio for fuzzy, 0.0 if not found
        suggestion     : str | None   -- for fuzzy: station to confirm with user ("Did you mean?")
        error          : str | None   -- human-readable error if not resolved
    """
    if not user_input or not user_input.strip():
        return _fail("Empty input.")

    normalized = _normalize(user_input)

    # ── 1. Exact case-insensitive match ────────────────────────────────────
    for i, lower_canonical in enumerate(_LOWER_CANONICALS):
        if normalized == lower_canonical:
            return _ok(CANONICAL_STATIONS[i], "exact", 1.0)

    # ── 2. Alias match ──────────────────────────────────────────────────────
    if normalized in STATION_ALIASES:
        return _ok(STATION_ALIASES[normalized], "alias", 1.0)

    # ── 3. Fuzzy match ──────────────────────────────────────────────────────
    matches = difflib.get_close_matches(normalized, _LOWER_CANONICALS, n=1, cutoff=FUZZY_THRESHOLD)
    if matches:
        idx        = _LOWER_CANONICALS.index(matches[0])
        canonical  = CANONICAL_STATIONS[idx]
        confidence = difflib.SequenceMatcher(None, normalized, matches[0]).ratio()
        return {
            "canonical_name": canonical,
            "matched_by"    : "fuzzy",
            "confidence"    : round(confidence, 3),
            "suggestion"    : canonical,
            "error"         : None,
        }

    # ── 4. No match ─────────────────────────────────────────────────────────
    return _fail(
        f"Station '{user_input}' not found in the supported Western Railway network.\n"
        f"Supported stations: {', '.join(CANONICAL_STATIONS)}"
    )


def _ok(canonical: str, matched_by: str, confidence: float) -> dict:
    return {
        "canonical_name": canonical,
        "matched_by"    : matched_by,
        "confidence"    : confidence,
        "suggestion"    : None,
        "error"         : None,
    }


def _fail(error_msg: str) -> dict:
    return {
        "canonical_name": None,
        "matched_by"    : None,
        "confidence"    : 0.0,
        "suggestion"    : None,
        "error"         : error_msg,
    }
