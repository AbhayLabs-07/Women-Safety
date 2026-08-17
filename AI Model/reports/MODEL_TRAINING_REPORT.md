# MODEL TRAINING REPORT

## 1. Dataset size
- **Total Records:** 7000
- **Training Set:** 5600
- **Test Set:** 1400

## 2. Features used
user_a_route_length, user_b_route_length, common_station_count, route_overlap_percentage, departure_time_difference_minutes, arrival_time_difference_minutes, departure_time_similarity, arrival_time_similarity, source_geographic_distance, destination_geographic_distance, journey_distance_difference, journey_length_similarity, expected_travel_time_difference, same_direction_filled, direction_undefined

## 3. Target definition
`match_success` (1 = successful trip, 0 = unsuccessful or unmatched). Representing historical match outcome, NOT a human compatibility score.

## 4. Handling of same_direction
Original `same_direction` contained NaNs for journeys with <2 common stations. This was handled by converting to two columns:
- `same_direction_filled` (1 if original was 1, else 0)
- `direction_undefined` (1 if original was NaN, else 0)

## 5. Train/test methodology
- **Split:** 80% Training / 20% Testing.
- **Stratification:** Stratified by `match_success` to preserve class balance.
- **Random Seed:** 42

## 6. Cross-validation methodology
- **CV Strategy:** 5-fold Stratified Cross-Validation on the training set.

## 7. Logistic Regression results
- **CV ROC-AUC:** 0.9026
- **Test F1:** 0.8554

## 8. Random Forest results
- **CV ROC-AUC:** 0.9221
- **Test F1:** 0.8453

## 9. XGBoost results
- **CV ROC-AUC:** 0.9213
- **Test F1:** 0.8482

## 10. Final model selection
**Best Model Selected:** Random Forest
Selected primarily due to highest cross-validated ROC-AUC, providing stable and generalized predictive performance.

## 11. Confusion matrix interpretation
(See `confusion_matrix.png`)
- **True Positives:** Model correctly predicted they would successfully match.
- **False Positives:** Model predicted they'd match, but they historically didn't (maybe due to external human factors not in the dataset).
- **True Negatives:** Model correctly predicted they wouldn't match.
- **False Negatives:** Model predicted no match, but they did (perhaps they walked further or compromised on time).

## 12. Feature importance
Top 3 most important features based on the chosen model:
1. route_overlap_percentage (Score: 0.1610)
2. common_station_count (Score: 0.1091)
3. destination_geographic_distance (Score: 0.0990)
(See `feature_importance.csv` for full list).

## 13. Calibration results
- **Brier Score Loss:** 0.1193 (Closer to 0 is perfectly calibrated probability).

## 14. Overfitting analysis
No significant overfitting detected.
CV F1 Mean: 0.8569 vs Test F1: 0.8453. 

## 15. Limitations
- Dataset contains 7000 records, representing a limited sample.
- Current station inventory contains 22 unique stations on the Western line.
- `match_success` is the current target, but the dataset does not yet establish a scientifically validated 0–100 compatibility score.
- Model performance on this dataset does not automatically establish real-world performance.
- Real user feedback should eventually be used for validation/retraining.

## 16. Recommended next step
The model is saved and verified. The recommended next step is to wrap this `predict.py` logic into a backend API (FastAPI) and construct the normalized 0-100 Compatibility Score formula scaling off this model's predicted probability and domain logic.
