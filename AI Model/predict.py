import joblib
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
    expected_cols = ['user_a_route_length', 'user_b_route_length', 'common_station_count', 'route_overlap_percentage', 'departure_time_difference_minutes', 'arrival_time_difference_minutes', 'departure_time_similarity', 'arrival_time_similarity', 'source_geographic_distance', 'destination_geographic_distance', 'journey_distance_difference', 'journey_length_similarity', 'expected_travel_time_difference', 'same_direction_filled', 'direction_undefined']
    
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
    
    return {
        "match_success_probability": round(float(prob), 4),
        "predicted_class": int(pred)
    }

if __name__ == '__main__':
    # Test example
    sample_feat = {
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
    }
    res = predict_compatibility(sample_feat)
    print(json.dumps(res, indent=2))
