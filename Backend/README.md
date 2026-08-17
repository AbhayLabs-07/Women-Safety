# Women Safety Companion Platform Backend

A complete, production-grade RESTful backend built with **FastAPI**, **MongoDB (Async Motor Driver)**, and **Pydantic v2** for the Women Safety Companion Platform.

The platform enables verified women users (identified by dataset User IDs such as `TCET001`) to find safe travel companions with overlapping routes and departure schedules, communicate via encrypted chat, trigger real-time SOS emergency alerts, and rate travel companions.

---

## 🌟 Modules Implemented

1. **Authentication Module**
   - Credentials login using dataset `user_id` (e.g., `TCET001`) and `password`.
   - JWT authentication (`Bearer` token issuance and validation).
   - Protected routes dependency (`get_current_user`).

2. **Journey Module**
   - Full CRUD for user travel plans (`Create`, `Read`, `Update`, `Delete`).
   - Supports exact multi-segment transport structure (`source`, `destination`, `departure_time`, `segments`).

3. **Companion Matching Module**
   - Intelligent compatibility score algorithm based on:
     - Route location overlap & common source/destination.
     - Departure time closeness (in minutes).
     - Transport mode alignment (Rickshaw, Train, Metro, Bus, Walking).
   - Stores and retrieves matched companions in MongoDB `matches`.

4. **Chat Module**
   - Direct messaging between verified companions.
   - Conversation history retrieval with automatic read status tracking.

5. **SOS Emergency Module**
   - Emergency SOS alert trigger with GPS location coordinates & address.
   - Stores emergency events in MongoDB `sos_events`.
   - View active SOS alerts and mark alerts as resolved.

6. **Rating Module**
   - Companion rating (1 to 5 stars), review feedback, and safety tags (`Punctual`, `Safe Travel`, `Friendly`).
   - Automatically recalculates recipient companion's average rating in MongoDB `users`.

---

## 🗄️ MongoDB Collections

- `users` - Verified user profiles & credentials
- `journeys` - Scheduled travel itineraries and route segments
- `matches` - Computed companion compatibility records
- `messages` - Direct chat messages between users
- `sos_events` - Real-time emergency SOS alerts
- `ratings` - User reviews & rating feedback

---

## 🚀 Getting Started

### Prerequisites

- **Python 3.10+**
- **MongoDB** running locally on default port `27017` (`mongodb://localhost:27017`)

### 1. Environment Setup

```bash
# Clone or navigate to project directory
cd /Users/riyasarvjeetyadav/.gemini/antigravity-ide/scratch/women-safety-platform

# Create virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 2. Seed Database with Sample Dataset Users

Run the seeder script to populate MongoDB `women_safety_db` with predefined verified users (`TCET001` to `TCET005`) and sample journeys:

```bash
python3 seed_data.py
```

**Predefined Credentials:**
- `user_id`: `TCET001` | `password`: `password123` | Name: Ananya Sharma
- `user_id`: `TCET002` | `password`: `password123` | Name: Sneha Patel
- `user_id`: `TCET003` | `password`: `password123` | Name: Riya Sarvjeet
- `user_id`: `TCET004` | `password`: `password123` | Name: Pooja Verma
- `user_id`: `TCET005` | `password`: `password123` | Name: Kavita Singh

### 3. Run FastAPI Application

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Access Swagger UI Documentation:
👉 **[http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)**

---

## 🧪 Running Automated Tests

Run the complete test suite using `pytest`:

```bash
pytest -v
```

---

## 📮 Postman Collection Instructions

1. Open Postman.
2. Click **Import** and select `postman_collection.json`.
3. Execute request **1. Authentication -> Login User (TCET001)**.
   - The test script automatically sets the `{{bearer_token}}` variable.
4. Execute subsequent requests across **Journey**, **Companion Matching**, **Chat**, **SOS**, and **Rating** folders.
