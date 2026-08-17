# Production Deployment Guide

This guide describes the complete steps to deploy the Women Safety Companion Application in a production environment.

## 🚀 Deployment Topology

```mermaid
graph TD
  User([User Browser]) -->|HTTPS| Frontend[Vercel: React SPA]
  Frontend -->|API Requests| Backend[Render: FastAPI ASGI Web Service]
  Backend -->|Dynamic Path| AIEngine[AI Matching Engine & PKL Model]
  Backend -->|Async Connection| Database[(MongoDB Atlas Cluster)]
  Backend -->|Graph API HTTPS| WhatsApp[Meta WhatsApp Cloud API]
```

---

## 1. GitHub Repository Setup

1. **Clean Codebase**: Ensure all secrets and virtual environments are ignored by verifying the root `.gitignore`.
2. **Push to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Configure production deployment settings"
   git branch -M main
   git remote add origin https://github.com/YOUR_ORGANIZATION/women-safety.git
   git push -u origin main
   ```

---

## 2. MongoDB Atlas Cloud Setup

1. **Sign Up / Log In**: Access [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. **Create Cluster**: Initialize a free-tier shared M0 cluster in your preferred region.
3. **Database Access User**:
   - Create a database user (e.g. `ws_db_user`).
   - Assign the role `Read and write to any database`.
   - Set a strong password (avoid special characters that require URL-encoding, or encode them properly).
4. **Network Access**:
   - Whitelist Render IP addresses (or temporarily allow access from anywhere `0.0.0.0/0` if Render dynamic IPs change, or configure a Transit Gateway/VPC peering if using enterprise tier).
5. **Connection String**:
   - Copy the connection URI:
     `mongodb+srv://ws_db_user:<PASSWORD>@cluster0.xxxx.mongodb.net/?retryWrites=true&w=majority`
   - Copy this URI to a secure notepad for Render configuration.

---

## 3. Backend Deployment (Render Web Service)

Since the backend requires heavy ML packages (`scikit-learn`, `pandas`, `numpy`, `joblib`), it is deployed as a Web Service on **Render** to bypass Vercel serverless function size limits.

1. **Access Render**: Go to [Render Dashboard](https://dashboard.render.com).
2. **Deploy Blueprint**:
   - Click **New** -> **Blueprint**.
   - Connect your GitHub repository.
   - Render automatically parses `render.yaml` and sets up the Python service.
3. **Alternatively, Create Web Service Manually**:
   - **Language**: Python
   - **Build Command**: `pip install -r Backend/requirements.txt`
   - **Start Command**: `cd Backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. **Configure Environment Variables**:
   Inject the following keys in Render Service **Environment** page:

   | Environment Key | Recommended Value / Details |
   |---|---|
   | `SECRET_KEY` | Generate a strong hash: `openssl rand -hex 32` |
   | `MONGO_URI` | `mongodb+srv://ws_db_user:password@cluster...` |
   | `DATABASE_NAME` | `women_safety_db` |
   | `CORS_ORIGINS` | Comma-separated domains: `https://your-frontend.vercel.app` |
   | `WHATSAPP_ACCESS_TOKEN` | Production access token from Meta Developer Portal |
   | `WHATSAPP_PHONE_NUMBER_ID` | Production Phone Number ID |
   | `WHATSAPP_BUSINESS_ACCOUNT_ID`| Business Account ID |
   | `WHATSAPP_TEST_MODE` | `False` (for live dispatch) or `True` (for simulation mode) |
   | `WHATSAPP_SOS_TEMPLATE_NAME` | Name of approved WhatsApp template (e.g. `hello_world`) |
   | `WHATSAPP_TEMPLATE_LANGUAGE` | Language code (e.g., `en_US`) |
   | `DEBUG_API_ENABLED` | `False` |

---

## 4. Frontend Deployment (Vercel Static Hosting)

1. **Access Vercel**: Go to [Vercel Dashboard](https://vercel.com).
2. **Import Project**:
   - Click **Add New** -> **Project**.
   - Connect your GitHub repository.
3. **Configure Build Settings**:
   - **Root Directory**: Select `Forntend`.
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Framework Preset**: `Vite` (Vercel automatically detects this and configures fallback routes using our `vercel.json` rewrite file).
4. **Inject Environment Variable**:
   In Vercel environment settings, add:
   - **Key**: `VITE_API_BASE_URL`
   - **Value**: `https://women-safety-backend.onrender.com/api/v1` (replace with your actual Render service URL).

---

## 5. WhatsApp Graph API Configuration

1. **Meta for Developers Setup**:
   - Register a developer account on [Meta for Developers](https://developers.facebook.com/).
   - Create a Business App.
   - Add **WhatsApp** product.
2. **Test/Production Numbers**:
   - Under WhatsApp Settings, configure a verified phone number.
   - For initial testing, verify recipient numbers.
   - For production, submit templates (e.g. SOS templates) for approval.
3. **WhatsApp Template Configuration**:
   If custom templates are approved, update `WHATSAPP_SOS_TEMPLATE_NAME` on Render to match your approved template.

---

## 6. Verification and Testing

1. **Health Check**:
   - Access `https://YOUR_BACKEND.onrender.com/health`.
   - Ensure response indicates `"status": "ok"` and `"database": "connected"`.
2. **E2E Validation**:
   - Update `BASE_URL` in `Backend/e2e_verify.py` to `https://YOUR_BACKEND.onrender.com/api/v1`.
   - Run the validation script locally to test production API endpoints:
     ```bash
     python Backend/e2e_verify.py
     ```

---

## 7. Rollback and Disaster Recovery

### Rollback Build
- **Vercel**: Select the previous successful deployment and click **Redeploy** to roll back frontend instantly.
- **Render**: Click **Deploy** -> **Rollback to previous commit** in the Render service control center.

### Database Backup (MongoDB Atlas)
- Enable **Cloud Backups** in Atlas.
- In case of data corruption, restore from a selected snapshot in the Atlas console.
