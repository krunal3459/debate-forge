import os
import secrets
import logging
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)

class Settings:
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./debate_forge.db")
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development").lower()

    jwt_secret_env = os.getenv("JWT_SECRET")
    if jwt_secret_env:
        JWT_SECRET: str = jwt_secret_env
    elif ENVIRONMENT in {"production", "prod"}:
        raise RuntimeError("JWT_SECRET is required in production. Set it in your environment or .env file.")
    else:
        JWT_SECRET: str = secrets.token_urlsafe(48)
        logger.warning(
            "JWT_SECRET is not set. Generated a temporary development-only secret; "
            "existing tokens will be invalid after server restart."
        )

    cors_raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    CORS_ORIGINS: list = [origin.strip() for origin in cors_raw.split(",") if origin.strip()]

settings = Settings()
