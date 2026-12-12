from collections import Counter
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import User, Debate
from app.schemas.debate import (
    DashboardSummary,
    FallacyFrequency,
    ScoreDataPoint,
    RadarData,
)
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

@router.get("/summary", response_model=DashboardSummary)
async def get_dashboard_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Fetch all user debates with rounds
    query = (
        select(Debate)
        .options(selectinload(Debate.rounds))
        .where(Debate.user_id == current_user.id)
        .order_by(Debate.created_at.asc())
    )
    result = await db.execute(query)
    debates = result.scalars().all()
    
    total_debates = len(debates)
    completed_debates = sum(1 for d in debates if d.status == "completed")
    
    # Aggregates
    all_rounds = []
    for d in debates:
        all_rounds.extend(d.rounds)
        
    total_rounds = len(all_rounds)
    
    if total_rounds > 0:
        avg_strength = sum(r.strength_score for r in all_rounds) / total_rounds
        avg_clarity = sum(r.clarity_score for r in all_rounds) / total_rounds
        avg_evidence = sum(r.evidence_score for r in all_rounds) / total_rounds
    else:
        avg_strength = 0.0
        avg_clarity = 0.0
        avg_evidence = 0.0
        
    # Fallacy tracker frequencies
    fallacies_list = []
    for r in all_rounds:
        for fallacy in r.logical_fallacies:
            fallacies_list.append(fallacy.get("type", "unknown").capitalize())
            
    fallacy_counts = Counter(fallacies_list)
    fallacies_summary = [
        FallacyFrequency(fallacy=name, count=cnt)
        for name, cnt in fallacy_counts.items()
    ]
    # Sort fallacies by count descending
    fallacies_summary.sort(key=lambda x: x.count, reverse=True)
    
    # Score history (Line chart points)
    score_history = []
    for d in debates:
        # Only include debates with at least one round
        rounds_in_debate = d.rounds
        if not rounds_in_debate:
            continue
        
        rounds_count = len(rounds_in_debate)
        d_strength = sum(r.strength_score for r in rounds_in_debate) / rounds_count
        d_clarity = sum(r.clarity_score for r in rounds_in_debate) / rounds_count
        d_evidence = sum(r.evidence_score for r in rounds_in_debate) / rounds_count
        
        date_str = d.created_at.strftime("%b %d, %Y")
        score_history.append(
            ScoreDataPoint(
                date=date_str,
                strength=round(d_strength, 1),
                clarity=round(d_clarity, 1),
                evidence=round(d_evidence, 1),
                debate_topic=d.topic[:30] + "..." if len(d.topic) > 30 else d.topic
            )
        )
        
    # Radar chart data
    radar_data = [
        RadarData(subject="Argument Strength", value=round(avg_strength, 1)),
        RadarData(subject="Logical Clarity", value=round(avg_clarity, 1)),
        RadarData(subject="Evidence Usage", value=round(avg_evidence, 1))
    ]
    
    return DashboardSummary(
        total_debates=total_debates,
        completed_debates=completed_debates,
        average_strength=round(avg_strength, 1),
        average_clarity=round(avg_clarity, 1),
        average_evidence=round(avg_evidence, 1),
        fallacies=fallacies_summary,
        score_history=score_history,
        radar_data=radar_data
    )
