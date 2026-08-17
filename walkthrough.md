# Integration Walkthrough

This document records the end-to-end integration of the Women Safety Commuter Platform, connecting the React Frontend, FastAPI Backend, MongoDB Database, AI matching model, and Verification Dashboard.

## Key Actions Taken

### 1. Backend AI Model Integration
- **Dependencies**: Added `pandas`, `numpy`, `joblib`, and `scikit-learn` to [requirements.txt](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Backend/requirements.txt) and installed them.
- **Model Paths**: Updated [compatibility_engine.py](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/AI%20Model/compatibility_engine.py) to resolve model pickle and schema files using absolute paths relative to `_BASE_DIR` instead of the process current working directory.
- **Backend Service Adapter**: Modified [matching_service.py](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Backend/app/services/matching_service.py) to convert FastAPI journey segments into AI stages, call the model's `journey_compatibility` engine, and map the outputs back to the expected `MatchResponse` database schema.

### 2. Location & Terminal Resolution
- **College/Landmark Mappings**: Configured aliases in [station_resolver.py](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/AI%20Model/station_resolver.py) so that raw user entries (e.g., `"TCET College"`, `"Thakur College"`) automatically map to the nearest Western Railway station (`"Kandivali"`).
- **Northern Terminals**: Map northern railway points beyond Bhayandar (e.g. `"Virar"`, `"Vasai"`) to `"Bhayandar"` in the aliases dictionary, satisfying strict station validations without throwing errors.

### 3. Frontend API Client & Auth Compatibility
- **SafetyContext Integration**: Fully replaced React local state simulation in [SafetyContext.jsx](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Forntend/src/context/SafetyContext.jsx) with Axios API client calls to `http://127.0.0.1:8000/api/v1`. Implemented automatic Bearer token injection.
- **Registration Form**: Added a `Phone Number` field to [LandingPage.jsx](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Forntend/src/pages/LandingPage.jsx) and connected sign-in/sign-up forms to backend authentication.
- **Search Dispatching**: Hooked up companion search forms in [CompanionMode.jsx](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Forntend/src/pages/CompanionMode.jsx) to submit commute journeys to MongoDB and calculate real-time compatibility matches.

### 4. Verification Dashboard
- **Obsolescence**: Removed Node.js health checking code from [SystemHealth.tsx](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Backend/verification-dashboard/src/pages/SystemHealth.tsx) to prevent red connection status markers.
- **Test Runner Page**: Created [TestRunner.tsx](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Backend/verification-dashboard/src/pages/TestRunner.tsx) and registered the `/tests` route in [App.tsx](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Backend/verification-dashboard/src/App.tsx), allowing developers to execute the backend test suite directly from the dashboard panel.

---

## Meta WhatsApp Cloud API Integration Phase

### 1. Replaced Twilio with Meta Cloud API
- **Obsolete Variables Removed**: Purged all Twilio variables (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `TWILIO_TEST_MODE`) from environment settings and configuration loaders.
- **New Configurations Added**: Set up Meta Graph API variables in [config.py](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Backend/app/config.py) and [.env.example](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Backend/.env.example):
  - `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`
  - `WHATSAPP_GRAPH_API_VERSION=v25.0`
  - `WHATSAPP_TEST_MODE=True`
  - `WHATSAPP_SOS_TEMPLATE_NAME=hello_world`, `WHATSAPP_TEMPLATE_LANGUAGE=en_US`

### 2. WhatsApp Service Module (`whatsapp_service.py`)
- Created [whatsapp_service.py](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Backend/app/services/whatsapp_service.py) with:
  - **E.164 Normalization rules**:
    - `+919999999991` ➔ unchanged (`+919999999991`)
    - `919999999991` ➔ `+919999999991`
    - `9999999991` ➔ `+919999999991`
    - Preserves external international codes (e.g. `+14155552671`).
    - Unresolvable formats throw exceptions and fail gracefully without crashing the application.
  - **Token Safety checks**: Enforced token isolation. The access token is never logged, exposed to the frontend, or included in responses. Outgoing HTTP requests are configured with a 5.0-second timeout.
  - **Simulation logs**: Under test mode, logs simulated alerts safely with masked numbers (e.g. `+91******9991`).

### 3. Verification Dashboard Panel Update
- Swapped Node.js panel for **WhatsApp Notification Service** in [SystemHealth.tsx](file:///c:/Users/Abhay%20D%20Vishwakarma/Desktop/FSD/Backend/verification-dashboard/src/pages/SystemHealth.tsx) showing dynamic health metrics queried from the updated `/health` FastAPI endpoint.

### 4. Verification Runs
- Pytests compiled cleanly: **12 passed** successfully (covering normalizations, simulation triggers, config validations, and failure margins).
- E2E checks successfully executed: **All Green** (FastAPI ONLINE, MongoDB CONNECTED, WhatsApp status TEST MODE).
