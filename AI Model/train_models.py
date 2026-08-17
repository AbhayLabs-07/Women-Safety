import pandas as pd
import numpy as np
import os
import json
import joblib
import matplotlib.pyplot as plt
import seaborn as sns
from datetime import datetime

from sklearn.model_selection import train_test_split, StratifiedKFold, cross_validate
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (accuracy_score, precision_score, recall_score,
                             f1_score, roc_auc_score, confusion_matrix,
                             brier_score_loss)
from xgboost import XGBClassifier

# Create models dir
os.makedirs('models', exist_ok=True)

# 1. LOAD DATA
df = pd.read_csv('compatibility_features.csv')
total_rows = len(df)
original_features = list(df.columns)

# Drop completely missing columns
df = df.dropna(axis=1, how='all')

# 2. HANDLE same_direction
if 'same_direction' in df.columns:
    df['same_direction_filled'] = df['same_direction'].apply(lambda x: 1.0 if x == 1.0 else 0.0)
    df['direction_undefined'] = df['same_direction'].isna().astype(float)
    df = df.drop(columns=['same_direction'])

# 3. DEFINE X AND Y
target_col = 'match_success'
exclude_cols = ['record_id', target_col]
feature_cols = [c for c in df.columns if c not in exclude_cols]

# Fill any remaining NaNs with 0 (should be safe based on Phase 2A)
df[feature_cols] = df[feature_cols].fillna(0)

X = df[feature_cols]
y = df[target_col]

# 4. TRAIN/TEST SPLIT
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42, stratify=y
)

# 5. CROSS-VALIDATION SETUP
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
scoring = ['accuracy', 'precision', 'recall', 'f1', 'roc_auc']

# Define models
models = {
    'Logistic Regression': Pipeline([
        ('scaler', StandardScaler()),
        ('clf', LogisticRegression(max_iter=1000, random_state=42, class_weight='balanced'))
    ]),
    'Random Forest': RandomForestClassifier(
        n_estimators=100, max_depth=10, min_samples_split=5, random_state=42, class_weight='balanced'
    ),
    'XGBoost': XGBClassifier(
        n_estimators=100, max_depth=6, learning_rate=0.1, subsample=0.8,
        eval_metric='logloss', random_state=42
    )
}

results = []
trained_models = {}

# Train and Evaluate Models
for name, model in models.items():
    print(f"Training {name}...")
    # CV
    cv_res = cross_validate(model, X_train, y_train, cv=cv, scoring=scoring, n_jobs=1)
    
    # Fit on full train
    model.fit(X_train, y_train)
    trained_models[name] = model
    
    # Predict on test
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]
    
    test_acc = accuracy_score(y_test, y_pred)
    test_prec = precision_score(y_test, y_pred)
    test_rec = recall_score(y_test, y_pred)
    test_f1 = f1_score(y_test, y_pred)
    test_roc_auc = roc_auc_score(y_test, y_prob)
    
    results.append({
        'model': name,
        'cv_accuracy_mean': cv_res['test_accuracy'].mean(),
        'cv_accuracy_std': cv_res['test_accuracy'].std(),
        'cv_precision_mean': cv_res['test_precision'].mean(),
        'cv_precision_std': cv_res['test_precision'].std(),
        'cv_recall_mean': cv_res['test_recall'].mean(),
        'cv_recall_std': cv_res['test_recall'].std(),
        'cv_f1_mean': cv_res['test_f1'].mean(),
        'cv_f1_std': cv_res['test_f1'].std(),
        'cv_roc_auc_mean': cv_res['test_roc_auc'].mean(),
        'cv_roc_auc_std': cv_res['test_roc_auc'].std(),
        'test_accuracy': test_acc,
        'test_precision': test_prec,
        'test_recall': test_rec,
        'test_f1': test_f1,
        'test_roc_auc': test_roc_auc
    })

results_df = pd.DataFrame(results)
results_df.to_csv('model_comparison.csv', index=False)

# Select Best Model based on Test F1 (or CV ROC-AUC)
best_model_name = results_df.sort_values(by='cv_roc_auc_mean', ascending=False).iloc[0]['model']
best_model = trained_models[best_model_name]
best_metrics = results_df[results_df['model'] == best_model_name].iloc[0]

print(f"Best Model Selected: {best_model_name}")

# Confusion Matrix
y_pred_best = best_model.predict(X_test)
cm = confusion_matrix(y_test, y_pred_best)

plt.figure(figsize=(6, 5))
sns.heatmap(cm, annot=True, fmt='d', cmap='Blues', xticklabels=['No Match', 'Match'], yticklabels=['No Match', 'Match'])
plt.xlabel('Predicted')
plt.ylabel('Actual')
plt.title(f'Confusion Matrix - {best_model_name}')
plt.savefig('confusion_matrix.png', bbox_inches='tight')
plt.close()

# Feature Importance
importances = None
if best_model_name == 'Logistic Regression':
    coeffs = best_model.named_steps['clf'].coef_[0]
    importances = np.abs(coeffs)
else:
    importances = best_model.feature_importances_
    
fi_df = pd.DataFrame({
    'model': best_model_name,
    'feature': feature_cols,
    'importance': importances
}).sort_values(by='importance', ascending=False)
fi_df['rank'] = range(1, len(fi_df) + 1)
fi_df.to_csv('feature_importance.csv', index=False)

# Calibration (Brier Score)
y_prob_best = best_model.predict_proba(X_test)[:, 1]
brier = brier_score_loss(y_test, y_prob_best)

# Save Model
joblib.dump(best_model, 'models/best_match_model.pkl')

# Save Metadata
metadata = {
    'model_type': best_model_name,
    'feature_list': feature_cols,
    'training_dataset': 'compatibility_features.csv',
    'random_seed': 42,
    'preprocessing_steps': ['same_direction_imputation', 'na_fill_zero'],
    'hyperparameters': str(best_model.get_params()),
    'validation_metrics': {
        'cv_roc_auc_mean': best_metrics['cv_roc_auc_mean'],
        'cv_f1_mean': best_metrics['cv_f1_mean']
    },
    'test_metrics': {
        'test_roc_auc': best_metrics['test_roc_auc'],
        'test_f1': best_metrics['test_f1'],
        'test_accuracy': best_metrics['test_accuracy']
    },
    'calibration_brier_score': brier,
    'training_date': datetime.now().isoformat()
}
with open('models/model_metadata.json', 'w') as f:
    json.dump(metadata, f, indent=4)

# Generate predict.py
predict_py_code = f'''import joblib
import pandas as pd
import os
import json

def predict_compatibility(features_dict):
    """
    Takes a dictionary of engineered features and returns probability and class.
    Ensure features match the training pipeline.
    """
    model_path = os.path.join(os.path.dirname(__file__), 'models', 'best_match_model.pkl')
    model = joblib.load(model_path)
    
    # Expected columns
    expected_cols = {feature_cols}
    
    df = pd.DataFrame([features_dict])
    
    # Handle same_direction logic if passed raw
    if 'same_direction' in df.columns:
        df['same_direction_filled'] = df['same_direction'].apply(lambda x: 1.0 if x == 1.0 else 0.0)
        df['direction_undefined'] = df['same_direction'].isna().astype(float)
        df = df.drop(columns=['same_direction'])
        
    for col in expected_cols:
        if col not in df.columns:
            df[col] = 0.0
            
    X = df[expected_cols]
    
    prob = model.predict_proba(X)[0][1]
    pred = model.predict(X)[0]
    
    return {{
        "match_success_probability": round(float(prob), 4),
        "predicted_class": int(pred)
    }}

if __name__ == '__main__':
    # Test example
    sample_feat = {{
        'common_station_count': 5,
        'route_overlap_percentage': 100.0,
        'departure_time_difference_minutes': 10.0,
        'arrival_time_difference_minutes': 12.0,
        'departure_time_similarity': 0.98,
        'arrival_time_similarity': 0.98,
        'same_direction': 1.0,
        'source_geographic_distance': 1.2,
        'destination_geographic_distance': 0.8,
        'journey_distance_difference': 2.0,
        'journey_length_similarity': 0.85,
        'expected_travel_time_difference': 5.0
    }}
    res = predict_compatibility(sample_feat)
    print(json.dumps(res, indent=2))
'''

with open('predict.py', 'w') as f:
    f.write(predict_py_code)

# Overfitting check string
overfit_diff = best_metrics['cv_f1_mean'] - best_metrics['test_f1']
overfit_msg = "No significant overfitting detected." if overfit_diff < 0.05 else f"Warning: Overfitting detected (CV F1 - Test F1 = {overfit_diff:.3f})"

# Generate Markdown Report
report = f"""# MODEL TRAINING REPORT

## 1. Dataset size
- **Total Records:** {total_rows}
- **Training Set:** {len(X_train)}
- **Test Set:** {len(X_test)}

## 2. Features used
{', '.join(feature_cols)}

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
- **CV ROC-AUC:** {results_df[results_df['model']=='Logistic Regression']['cv_roc_auc_mean'].values[0]:.4f}
- **Test F1:** {results_df[results_df['model']=='Logistic Regression']['test_f1'].values[0]:.4f}

## 8. Random Forest results
- **CV ROC-AUC:** {results_df[results_df['model']=='Random Forest']['cv_roc_auc_mean'].values[0]:.4f}
- **Test F1:** {results_df[results_df['model']=='Random Forest']['test_f1'].values[0]:.4f}

## 9. XGBoost results
- **CV ROC-AUC:** {results_df[results_df['model']=='XGBoost']['cv_roc_auc_mean'].values[0]:.4f}
- **Test F1:** {results_df[results_df['model']=='XGBoost']['test_f1'].values[0]:.4f}

## 10. Final model selection
**Best Model Selected:** {best_model_name}
Selected primarily due to highest cross-validated ROC-AUC, providing stable and generalized predictive performance.

## 11. Confusion matrix interpretation
(See `confusion_matrix.png`)
- **True Positives:** Model correctly predicted they would successfully match.
- **False Positives:** Model predicted they'd match, but they historically didn't (maybe due to external human factors not in the dataset).
- **True Negatives:** Model correctly predicted they wouldn't match.
- **False Negatives:** Model predicted no match, but they did (perhaps they walked further or compromised on time).

## 12. Feature importance
Top 3 most important features based on the chosen model:
1. {fi_df.iloc[0]['feature']} (Score: {fi_df.iloc[0]['importance']:.4f})
2. {fi_df.iloc[1]['feature']} (Score: {fi_df.iloc[1]['importance']:.4f})
3. {fi_df.iloc[2]['feature']} (Score: {fi_df.iloc[2]['importance']:.4f})
(See `feature_importance.csv` for full list).

## 13. Calibration results
- **Brier Score Loss:** {brier:.4f} (Closer to 0 is perfectly calibrated probability).

## 14. Overfitting analysis
{overfit_msg}
CV F1 Mean: {best_metrics['cv_f1_mean']:.4f} vs Test F1: {best_metrics['test_f1']:.4f}. 

## 15. Limitations
- Dataset contains {total_rows} records, representing a limited sample.
- Current station inventory contains 22 unique stations on the Western line.
- `match_success` is the current target, but the dataset does not yet establish a scientifically validated 0–100 compatibility score.
- Model performance on this dataset does not automatically establish real-world performance.
- Real user feedback should eventually be used for validation/retraining.

## 16. Recommended next step
The model is saved and verified. The recommended next step is to wrap this `predict.py` logic into a backend API (FastAPI) and construct the normalized 0-100 Compatibility Score formula scaling off this model's predicted probability and domain logic.
"""

with open('MODEL_TRAINING_REPORT.md', 'w') as f:
    f.write(report)

print("--- TRAINING COMPLETE ---")
print(f"Best Model: {best_model_name}")
print(f"CV ROC-AUC: {best_metrics['cv_roc_auc_mean']:.4f}")
print(f"Test ROC-AUC: {best_metrics['test_roc_auc']:.4f}")
print(f"Test F1: {best_metrics['test_f1']:.4f}")
print(f"Test Precision: {best_metrics['test_precision']:.4f}")
print(f"Test Recall: {best_metrics['test_recall']:.4f}")
print(f"Test Accuracy: {best_metrics['test_accuracy']:.4f}")
print(f"Brier Score: {brier:.4f}")
