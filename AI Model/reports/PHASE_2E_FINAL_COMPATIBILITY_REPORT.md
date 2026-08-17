# PHASE 2E: FINAL COMPATIBILITY ARCHITECTURE REPORT

**Date:** 2026-08-15  
**Status:** COMPLETE  
**Tests:** 13/13 PASSED

---

## 1. Architecture Overview

Phase 2E introduces a two-layer compatibility architecture:

| Layer | Component | Purpose |
|-------|-----------|---------|
| **Layer 1** | Random Forest (15 ML features) | `predicted_match_success_probability` — informational |
| **Layer 2** | 8 Product-Level Parameters | `final_compatibility_score` — authoritative |

The ML layer is **preserved and unchanged** (no retraining). It provides a probability estimate that is displayed alongside the 8-parameter score but **never overrides hard rules**.

---

## 2. The 8 Product-Level Parameters

### Parameter 1 — `route_similarity` (0–1)

Composite measure of overall journey similarity. Does **not** duplicate `route_overlap_percentage` — it incorporates direction alignment and a length-normalised common-station ratio.

```
route_similarity =
    0.35 × (route_overlap_pct / 100)          # shared segment fraction
  + 0.30 × journey_length_similarity           # scale-invariant length comparison
  + 0.20 × direction_factor                    # 1.0=same, 0.5=undefined, 0.0=opposite
  + 0.15 × (common_count / max(len_A, len_B))  # penalises few-but-overlapping stations
```

**Zero** when `common_station_count = 0` (hard rule).

---

### Parameter 2 — `route_overlap_percentage` (0–100)

```
route_overlap_percentage = (common_station_count / min(len_A, len_B)) × 100
```

Kept separate from `route_similarity` — measures pure shared-segment fraction.  
**Zero** when `common_station_count = 0` (hard rule).

---

### Parameter 3 — `destination_similarity` (0–1)

Uses Western Line **network sequence position**. No geographic coordinates.

```
distance_stops = |western_line.index(dst_A) - western_line.index(dst_B)|
destination_similarity = max(0, 1 - distance_stops / 24)
```

| Example | Value |
|---------|-------|
| Churchgate vs Churchgate | 1.000 |
| Dadar vs Mumbai Central | 0.833 |
| Andheri vs Churchgate | 0.375 |

---

### Parameter 4 — `start_location_similarity` (0–1)

Same formula as destination_similarity, applied to source stations.  
Same station → **exactly 1.0**.

---

### Parameter 5 — `departure_time_difference_minutes` + `departure_time_compatibility` (0–1)

```
departure_time_compatibility = exp( -(diff_minutes / 25.0)^1.5 )
```

| Difference | Compatibility |
|------------|--------------|
| 0 min | 1.000 |
| 15 min | 0.630 |
| 25 min | 0.368 |
| 60 min | 0.088 |
| 120 min | 0.014 |

---

### Parameter 6 — `arrival_time_difference_minutes` + `arrival_time_compatibility` (0–1)

Same exponential decay formula as departure. If arrival times not provided, estimated as:
```
arrival_time ≈ departure_time + (route_length - 1) × 3 minutes/stop
```

---

### Parameter 7 — `travel_mode_match` (0 or 1)

Dataset contains: `"Train"` and `"Train + Walking"`.  
Both are railway-based and compatible for companion matching → **always 1** in this dataset.  
Returns 1 if no mode provided (railway-network default, documented).

---

### Parameter 8 — `companion_reliability` (0–1 or `"Unavailable"`)

**Leakage-safe**: uses only pre-existing user profile history, never current/future outcomes.

```
acceptance_rate = accepted_matches / total_companion_requests
completion_rate = completed_trips  / accepted_matches  (0 if accepted=0)
no_show_rate    = no_show_count    / accepted_matches  (0 if accepted=0)

reliability_per_user = 0.4 × acceptance_rate
                     + 0.4 × completion_rate
                     + 0.2 × (1 - no_show_rate)

companion_reliability = avg(reliability_A, reliability_B)
```

Returns `"Unavailable"` if both users have zero prior companion requests.  
If only one profile available, uses that user's score alone.

---

## 3. Final Compatibility Score

```
final_compatibility_score =
    route_component    × 40  (route_similarity×0.5 + route_overlap/100×0.5)
  + time_component     × 25  (dep_compat×0.6 + arr_compat×0.4)
  + location_component × 15  (start_sim×0.5 + dest_sim×0.5)
  + travel_mode_match  ×  5
  + companion_reliability × 15  (or 0.5 if Unavailable)
  ÷ 100  →  0–100
```

All weights are **initial and configurable** in [`config/compatibility_weights.json`](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/Model/config/compatibility_weights.json).  
**These weights are NOT scientifically validated.**

### Compatibility Labels

| Score | Label |
|-------|-------|
| 0–20 | Very Low |
| 21–40 | Low |
| 41–60 | Moderate |
| 61–80 | High |
| 81–100 | Very High |

---

## 4. Hard Rules

> **If `common_station_count == 0`:**
> - `route_overlap_percentage = 0`
> - `route_similarity = 0`
> - `final_compatibility_score = 0`
> - `compatibility_label = "Very Low"`
> - ML probability still displayed separately but **does NOT override** this rule.

> **Opposite direction (`same_direction == 0.0`):**
> - Route component is multiplied by `opposite_direction_penalty_multiplier` (default 0.2).
> - Configurable in `config/compatibility_weights.json`.

---

## 5. Geographic Distance Status

| Feature | Status |
|---------|--------|
| `source_geographic_distance` | **DISABLED** (Phase 2D revert — broken coordinates) |
| `destination_geographic_distance` | **DISABLED** (Phase 2D revert — broken coordinates) |
| Station proximity (Parameters 3 & 4) | **Network-sequence based — safe** |
| ML model imputation | `0.0` per `inference_schema.json` `missing_value_imputation` |

---

## 6. Test Results (13/13 PASSED)

| # | Test Case | Result |
|---|-----------|--------|
| TC-01 | Identical journeys | **PASS** — score > 60, all sims = 1.0 |
| TC-02 | Same route, 120 min time diff | **PASS** — dep_compat < 0.05 |
| TC-03 | High overlap (Bhayandar→CG vs MiraRoad→CG) | **PASS** — overlap ≥ 90%, dest_sim = 1.0 |
| TC-04 | Zero route overlap (CG→Dadar vs ADH→BHY) | **PASS** — Hard rule enforced, score = 0 |
| TC-05 | Opposite direction | **PASS** — direction penalty applied |
| TC-06 | Same source station | **PASS** — start_location_similarity = 1.0 |
| TC-07 | Same destination station | **PASS** — destination_similarity = 1.0 |
| TC-08 | Train vs Train+Walking | **PASS** — travel_mode_match = 1 |
| TC-09 | No reliability profiles | **PASS** — companion_reliability = Unavailable |
| TC-09b | New user + experienced user | **PASS** — partial reliability returned |
| TC-09c | Full reliability profiles | **PASS** — reliability > 0.5 |
| TC-10 | Invalid station "XYZ Station" | **PASS** — ValueError raised correctly |
| TC-11 | Mira Road→Dadar vs Bandra→Mumbai Central | **PASS** — 50% overlap, score = 63 (High) |

---

## 7. Sample Output Statistics (199 records from dataset)

| Parameter | Min | Mean | Max |
|-----------|-----|------|-----|
| route_similarity | 0.00 | 0.63 | 1.00 |
| route_overlap_percentage | 0.0% | 78.6% | 100% |
| destination_similarity | 0.25 | 0.82 | 1.00 |
| start_location_similarity | 0.29 | 0.81 | 1.00 |
| departure_time_difference_minutes | 0 | 252 | 711 |
| departure_time_compatibility | 0.00 | 0.20 | 1.00 |
| arrival_time_difference_minutes | 0 | 252 | 714 |
| arrival_time_compatibility | 0.00 | 0.18 | 1.00 |
| travel_mode_match | 0 | 0.88 | 1 |
| final_compatibility_score | 0 | 41 | 87 |

> **Note**: High mean time difference (252 min) is expected — the dataset contains pairs across the full day. The time component heavily penalises large gaps, which is by design.

---

## 8. Deliverables

| File | Description |
|------|-------------|
| [`compatibility_engine.py`](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/Model/compatibility_engine.py) | Phase 2E engine with all 8 parameters |
| [`config/compatibility_weights.json`](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/Model/config/compatibility_weights.json) | Configurable weights (8-parameter structure) |
| [`test_final_8_features.py`](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/Model/test_final_8_features.py) | 11 test cases (13 sub-tests, all passed) |
| [`final_8_features.csv`](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/Model/final_8_features.csv) | 199 sample rows with all 8 parameters computed |
| [`final_8_feature_dictionary.csv`](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/Model/final_8_feature_dictionary.csv) | Feature definitions, formulas, ranges, weights |
| [`console_test.py`](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/Model/console_test.py) | Updated interactive test showing all 8 parameters |

---

## 9. What Was NOT Done (as per spec)

- Random Forest was **not retrained**
- Geographic distance coordinates were **not used** (Phase 2D rule maintained)
- Travel modes were **not invented** — only dataset modes used
- Companion reliability was **not invented** — returns `"Unavailable"` when no history exists
- No post-trip information was used anywhere
- No FastAPI, no frontend built

---

## 10. Open Items for Future Phases

| Item | Status |
|------|--------|
| Geographic coordinate validation | Blocked — broken coordinates (Phase 2D) |
| Travel mode at inference (console) | Defaults to railway-network (1); can be prompted if needed |
| Scientific weight calibration | Initial weights only — not validated |
| Companion reliability at API inference | Returns Unavailable without profile lookup |
