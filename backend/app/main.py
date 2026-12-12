from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from sqlalchemy import text
from app.database import engine, Base
from app.routers import auth, debates, dashboard

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Create SQLite tables if they do not exist
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        if settings.DATABASE_URL.startswith("sqlite"):
            columns = await conn.execute(text("PRAGMA table_info(ai_requests)"))
            column_names = {row[1] for row in columns.fetchall()}
            if "gemini_calls" not in column_names:
                await conn.execute(text("ALTER TABLE ai_requests ADD COLUMN gemini_calls INTEGER NOT NULL DEFAULT 1"))
    yield
    # Shutdown
    await engine.dispose()

app = FastAPI(
    title="DebateForge API",
    description="AI Sparring Partner and Argument Analysis API",
    version="1.0.0",
    lifespan=lifespan
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth.router)
app.include_router(debates.router)
app.include_router(dashboard.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to DebateForge API. Use /docs for documentation."}
