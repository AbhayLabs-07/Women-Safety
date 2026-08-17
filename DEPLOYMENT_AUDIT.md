# Deployment Readiness Audit: Women Safety Companion Platform

This document presents a comprehensive audit of the Women Safety Companion Platform, identifying components, architectural requirements, blockers, and recommendations for production-ready deployment.

---

## 1. Identified Architecture & Components

### 1.1. Frontend Entry Point & Routing
- **Entry Point**: `Forntend/index.html` loading `Forntend/src/main.jsx` (Vite + React SPA).
- **Routing**: `HashRouter` is used (`Forntend/src/App.jsx`), mapping routes to client-side paths like `/#/dashboard`, `/#/profile`, etc.
- **Styling**: Tailwind CSS v4 is integrated as a Vite plugin.
- **Build Output**: Compiles into `Forntend/dist/`.

### 1.2. Backend Entry Point & Framework
- **Entry Point**: `Backend/app/main.py` exposing the `app` instance.
- **Framework**: FastAPI (ASGI) with Pydantic v2 settings validation.
- **Routing**: Grouped under `/api/v1` prefix using multiple APIRouters (Auth, Journeys, Matches, Chat, SOS, Ratings, Admin, Debug).

### 1.3. AI Model Engine & Files
- **Entry Point**: `AI Model/journey_compatibility.py` exposing `calculate_journey_compatibility`.
- **Core Engine**: `AI Model/compatibility_engine.py` (authoritative deterministic scoring) and `AI Model/stage_compatibility.py` (single stage scoring).
- **Trained Model Assets**: `AI Model/models/best_match_model.pkl` (Random Forest, ~3.09 MB) and `AI Model/models/model_metadata.json`.
- **Configurations**: JSON files in `AI Model/config/` for weights, railway orders, and modes.

### 1.4. Database Connection & Lifecycle
- **Connection**: `Backend/app/database/mongo.py` using `motor.motor_asyncio.AsyncIOMotorClient` for async CRUD operations.
- **Lifespan Handler**: Connected at startup (with indexes created/checked) and closed at shutdown in `Backend/app/main.py`.

### 1.5. External Integrations
- **MongoDB Atlas**: Production cloud database.
- **Meta WhatsApp Cloud API**: Message dispatch via HTTPS POST request to Meta Graph API (`https://graph.facebook.com/`). Supports a simulated/TEST mode.

---

## 2. Deployment Audit List (Phase 1 Identification)

| Item | Description / Path | Production Status / Action |
|---|---|---|
| **1. Frontend Entry** | `Forntend/index.html` | Ready |
| **2. Backend Entry** | `Backend/app/main.py` | Ready, imports as `app` |
| **3. AI Model Entry** | `AI Model/journey_compatibility.py` | Ready |
| **4. Database Connection** | `Backend/app/database/mongo.py` | Requires dynamic `MONGO_URI` injection |
| **5. API Routers** | Auth, Journeys, Matches, Chat, SOS, Ratings, Admin, Debug | Ready |
| **6. Runtime Imports** | Backend dynamically appends sibling `AI Model` directory to `sys.path` | **Blocker**: must ensure relative alignment is preserved in deployment environment |
| **7. Env Variables** | `SECRET_KEY`, `MONGO_URI`, `DATABASE_NAME`, `WHATSAPP_*` | Managed via `Backend/app/config.py` Pydantic Settings |
| **8. External Services** | MongoDB Atlas, Meta WhatsApp Cloud API | Ready (requires env setup) |
| **9. Model Files** | `best_match_model.pkl` | Required at runtime |
| **10. Config JSONs** | `mode_compatibility.json`, ` western_railway_station_order.json`, `compatibility_weights.json` | Required at runtime |
| **11. Frontend Deps** | React 19, react-router-dom, Tailwind CSS v4, Framer Motion, Axios | Ready (requires `npm run build` validation) |
| **12. Python Deps** | scikit-learn, pandas, numpy, joblib, motor, fastapi, uvicorn | **Blocker**: Large slug size (~300MB) due to scikit-learn + pandas + numpy |
| **13. Build Commands** | `npm run build` for Frontend | Needs to be configured in Vercel settings |
| **14. Test Commands** | `python -m pytest` | All 12 backend unit tests pass successfully |
| **15. Hardcoded Localhost** | `http://127.0.0.1:8000/api/v1` in Frontend, `mongodb://localhost:27017` in Backend | **Blocker**: Replace local backend url with environment variable; support Mongo Cloud URI |
| **16. Hardcoded Ports** | 8000 (FastAPI), 5173 (Vite), 27017 (Mongo) | Handled by config defaults; uvicorn needs `$PORT` in production |
| **17. Absolute Paths** | `e2e_verify.py` line 86 (`pkl_path = r"c:\Users\Abhay..."`) | **Blocker**: Must resolve path relative to project root or `AI Model` directory |
| **18. Relative Paths** | `matching_service.py` (`..` relative path to `AI Model`) | Ready, but requires matching folder structure |
| **19. Runtime Files** | App code, config JSONs, pickled model, data resolvers | Ready |
| **20. Dev-only Files** | `seed_data.py`, `create_collections.py`, datasets (`.csv`), reports | Can be excluded from deployment slugs |
| **21. Secrets** | `SECRET_KEY`, `WHATSAPP_ACCESS_TOKEN` | Must be injected via host provider dashboard, never committed |
| **22. .env Files** | `FSD/.env` and `Backend/.env` | Ignored in git, contain active secrets to be kept secure |
| **23. Git Ignore** | `.gitignore` | Needs auditing to ensure generated folders and secrets are ignored |
| **24. Deploy Config** | None present | **Missing**: Create `Forntend/vercel.json` (SPA routing) and `render.yaml` (Backend) |

---

## 3. Hosting Architecture Evaluation (Phase 2 Decisions)

### Frontend Hosting
- **Verdict**: **Vercel** is highly suitable.
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Routing Support**: Although `HashRouter` is used, a `vercel.json` fallback rule is recommended to prevent 404s if BrowserRouter is adopted or direct page requests are misrouted.

### Backend & AI Model Hosting
- **Vercel Python Serverless Limits**: 
  - Vercel's serverless function size limit is 250MB (uncompressed). 
  - The combination of **scikit-learn**, **pandas**, **numpy**, and **joblib** packages required by the AI Model exceeds this limit.
  - Cold starts on serverless lambdas can delay emergency features like SOS/Chat.
- **Verdict**: **Render (or another ASGI-compatible container/Web Service host)** is recommended for the FastAPI backend + AI Model. This allows:
  - Persistent container runtime with no cold starts (crucial for SOS and Chat).
  - Uncapped dependency size (handling heavy ML libraries smoothly).
  - Proper long-running WebSocket or pooling connections if needed.
- **Deployment Structure**: The backend will be deployed from the workspace root or a configuration-managed sub-directory preserving `Backend` and `AI Model` as sibling directories.

---

## 4. Required Changes & Action Plan

1. **Frontend Configuration**:
   - Centralize API base url using `import.meta.env.VITE_API_BASE_URL`.
   - Add `Forntend/.env.example`.
   - Add `Forntend/vercel.json` with SPA routing rules.
2. **Backend Security & CORS Configuration**:
   - Audit `Backend/app/main.py` CORS origins. Read `CORS_ORIGINS` from environment variables, splitting comma-separated URLs, keeping localhost fallbacks.
   - Force production value verification for `SECRET_KEY` (reject empty keys if not running tests).
3. **AI Path Resolution & E2E Cleanup**:
   - Resolve pickle path dynamically in `Backend/e2e_verify.py` instead of the hardcoded path.
   - Keep the dynamic `AI Model` import structure inside `Backend/app/services/matching_service.py` intact and verify it runs out-of-the-box.
4. **Environment Template Alignment**:
   - Create/Update `Backend/.env.example` with precise placeholders.
5. **Git Safety Check**:
   - Ensure `.gitignore` covers all `.env`, node modules, virtual environments, cached test files, and built artifacts.
