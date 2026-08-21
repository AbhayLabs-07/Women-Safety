from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database.mongo import connect_to_mongo, close_mongo_connection
from app.routes import auth, journeys, matches, chat, sos, ratings, admin, debug, presence, requests, tracking


import asyncio

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup DB connection
    await connect_to_mongo()
    # Start presence cleanup background loop
    from app.routes.presence import presence_cleanup_loop
    cleanup_task = asyncio.create_task(presence_cleanup_loop())
    yield
    # Shutdown DB connection
    cleanup_task.cancel()
    await close_mongo_connection()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend platform for verified women users to find safe travel companions, chat, trigger SOS alerts, and rate companions.",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

# Enable CORS for frontend applications
origins = [
    "http://localhost:5173", "http://127.0.0.1:5173",
    "http://localhost:5174", "http://127.0.0.1:5174",
    "http://localhost:5175", "http://127.0.0.1:5175",
    "http://localhost:3000", "http://127.0.0.1:3000"
]
if settings.CORS_ORIGINS:
    env_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
    origins.extend(env_origins)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Router Modules under API V1 Prefix
api_prefix = settings.API_V1_STR
app.include_router(auth.router, prefix=api_prefix)
app.include_router(journeys.router, prefix=api_prefix)
app.include_router(matches.router, prefix=api_prefix)
app.include_router(chat.router, prefix=api_prefix)
app.include_router(sos.router, prefix=api_prefix)
app.include_router(ratings.router, prefix=api_prefix)
app.include_router(admin.router, prefix=api_prefix)
app.include_router(debug.router, prefix=api_prefix)
app.include_router(presence.router, prefix=api_prefix)
app.include_router(requests.router, prefix=api_prefix)
app.include_router(tracking.router, prefix=api_prefix)


@app.get("/", summary="Platform Root")
async def root():
    return {
        "message": f"Welcome to {settings.PROJECT_NAME} API",
        "docs": "/docs",
        "health": "/health",
        "version": settings.VERSION
    }


@app.get("/health", summary="Health Check")
async def health_check():
    whatsapp_status = "TEST MODE" if settings.WHATSAPP_TEST_MODE else "CONFIGURED"
    if not settings.WHATSAPP_TEST_MODE and (not settings.WHATSAPP_ACCESS_TOKEN or not settings.WHATSAPP_PHONE_NUMBER_ID):
        whatsapp_status = "UNCONFIGURED"
        
    return {
        "status": "ok",
        "database": "connected",
        "notification_service": {
            "provider": "Meta WhatsApp Cloud API",
            "status": whatsapp_status
        }
    }
