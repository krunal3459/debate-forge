import datetime
from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User, AIRequest

HOURLY_GEMINI_CALL_LIMIT = 20

async def get_gemini_calls_used(user: User, db: AsyncSession) -> int:
    one_hour_ago = datetime.datetime.utcnow() - datetime.timedelta(hours=1)
    query = select(func.coalesce(func.sum(AIRequest.gemini_calls), 0)).where(
        AIRequest.user_id == user.id,
        AIRequest.timestamp >= one_hour_ago,
    )
    result = await db.execute(query)
    return int(result.scalar() or 0)

async def ensure_gemini_quota(user: User, db: AsyncSession, requested_calls: int) -> None:
    """Reject the request before any Gemini work if it would exceed the hourly call budget."""
    used = await get_gemini_calls_used(user, db)
    if used + requested_calls > HOURLY_GEMINI_CALL_LIMIT:
        remaining = max(0, HOURLY_GEMINI_CALL_LIMIT - used)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                f"AI rate limit exceeded. Limit is {HOURLY_GEMINI_CALL_LIMIT} Gemini API calls/hour. "
                f"You have {remaining} Gemini calls remaining in this window; this action needs {requested_calls}."
            ),
        )

async def record_gemini_usage(user: User, db: AsyncSession, gemini_calls: int) -> None:
    """Record successful real Gemini API calls. Mock/fallback responses do not consume quota."""
    if gemini_calls <= 0:
        return
    db.add(AIRequest(user_id=user.id, gemini_calls=gemini_calls))
    await db.commit()
