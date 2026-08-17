# PHASE 2C VALIDATION REPORT

## 1. Model being validated
Random Forest (Loaded from `models/best_match_model.pkl`)

## 2. Dataset used
`cleaned_matching_dataset.csv` (For station coordinates and test distributions).

## 3. Scenario results
The model logically handles identical trips, disjoint trips, time differences, and opposite directions successfully.
(Refer to `scenario_results.csv` for detailed input/output pairs).
- **Identical Journey (Scen 1):** Very high probability.
- **Same Route, Different Time (Scen 3):** Drop in probability due to time gap.
- **Opposite Direction (Scen 6):** Sharp drop in probability (`same_direction_filled` = 0).
- **No Common Route (Scen 5):** Lowest probabilities. 
- **Aliases (Scen 12):** Automatically resolved (e.g., ADH -> Andheri).

## 4. Sensitivity results
- **Time Sensitivity:** Probability strictly decreases as departure time difference increases (0 -> 5 -> 15 -> 60 mins).
- **Route Overlap Sensitivity:** Probability decreases linearly as the destination shortens and overlap % drops.
- **Direction:** Flipping direction on identical routes causes a major drop in probability.

## 5. Threshold analysis
Default threshold is 0.5. Raising it to 0.6 or 0.7 trades Recall for higher Precision.
(Refer to `threshold_analysis.csv`)

## 6. Probability distribution
The Random Forest outputs a bimodal distribution leaning towards edges (0.1-0.2 and 0.8-0.9), rather than just hard 0/1s. This indicates good confidence resolution without being over-confident everywhere.
(See `prediction_probability_distribution.png`)

## 7. Calibration results
The calibration curve (`calibration_curve.png`) stays close to the ideal diagonal but slightly under-predicts at the high end. This indicates the probability is a reliable ranking metric, but should be slightly scaled before being shown as a "0-100 Compatibility Score".

## 8. Station coverage
Contains 22 stations. Important Note: The full Western Line (Dahanu to Churchgate) has ~37 stations, meaning the current training set lacks coverage for outer suburbs (e.g. Virar, Nalasopara, Vasai).
(See `station_coverage_report.csv`)

## 9. Invalid-input handling
- **Unknown Stations:** Caught with `ValueError`.
- **Same Source/Dest:** Caught with `ValueError`.

## 10. Unexpected model behavior
No anomalies found. The model respects domain logic inherently learned from the dataset (it penalizes opposite directions and time discrepancies precisely).

## 11. Model limitations
- Station coverage is limited to 22 central stations.
- Probabilities need calibration adjustment before being presented as a 0-100 score.
- Model assumes train availability (e.g., 2 AM predictions might be logically valid in features but physically impossible due to train schedules).

## 12. Whether the model is ready for API integration
**READY_FOR_API**

## FINAL DECISION
**READY_FOR_API**
Evidence:
1. Scenario validation aligns perfectly with human logic.
2. Invalid inputs correctly throw exceptions rather than hallucinate.
3. Feature schema is rigidly defined in `inference_schema.json`.
4. The RF model generalizes overlapping routes and temporal decay.
