from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import User, Debate, DebateRound
from app.schemas.debate import (
    DebateCreate,
    DebateResponse,
    DebateSummary,
    DebateRoundCreate,
    DebateRoundResponse,
)
from app.services.auth_service import get_current_user
from app.services.rate_limiter import ensure_gemini_quota, record_gemini_usage
from app.services.gemini_service import (
    generate_counterargument,
    analyze_argument_quality,
    generate_post_debate_report,
)

router = APIRouter(prefix="/api/debates", tags=["Debates"])

FALLACIES_CATALOG = {
    "strawman": {
        "name": "Strawman",
        "explanation": "Misrepresenting, exaggerating, or fabricating someone's argument to make it easier to attack.",
        "example": "Student: 'We should spend more on public education.' Critic: 'My opponent wants to slash defense funding and leave our nation defenseless!'"
    },
    "ad hominem": {
        "name": "Ad Hominem",
        "explanation": "Attacking the opponent's character, personal traits, or motives instead of addressing their logical argument.",
        "example": "Scientist: 'Global temperatures are rising due to greenhouse gases.' Denier: 'Why believe you? You are just a greedy academic trying to get grants!'"
    },
    "slippery slope": {
        "name": "Slippery Slope",
        "explanation": "Asserting that a relatively small first step will inevitably lead to a chain of negative events, without providing any logical link.",
        "example": "If we let students use calculators in math class, they will forget basic arithmetic, math skills will collapse, and we will descend into a technological dark age."
    },
    "false dichotomy": {
        "name": "False Dichotomy",
        "explanation": "Presenting only two alternative states or choices when in fact more options exist.",
        "example": "Either you support this tax increase, or you hate our school system and don't care about our children's future."
    },
    "appeal to emotion": {
        "name": "Appeal to Emotion",
        "explanation": "Manipulating the listener's emotions (fear, pity, anger) to win an argument in the absence of factual evidence.",
        "example": "This pesticide should be banned! Imagine the poor, helpless birds dying in agony in their nests as their babies starve."
    },
    "hasty generalization": {
        "name": "Hasty Generalization",
        "explanation": "Drawing a broad conclusion from a very small or unrepresentative sample size.",
        "example": "My grandfather smoked two packs of cigarettes a day and lived to be 95, so smoking isn't actually bad for you."
    },
    "red herring": {
        "name": "Red Herring",
        "explanation": "Introducing an irrelevant topic to divert attention away from the original subject of debate.",
        "example": "Reporter: 'Why did you fail to report these donations?' Politician: 'Let me tell you, we have worked hard to lower taxes and create jobs for working families.'"
    },
    "circular reasoning": {
        "name": "Circular Reasoning",
        "explanation": "Using the conclusion as a premise to support the argument itself (proving a statement by restating it).",
        "example": "The Bible is the word of God because it says so in the Bible, and we know the Bible is true because God wrote it."
    },
    "appeal to authority": {
        "name": "Appeal to Authority",
        "explanation": "Claiming that something must be true because an authority figure said so, especially if the authority is not an expert in that specific field.",
        "example": "This diet supplement is highly effective because a famous Hollywood actor endorsed it in a commercial."
    },
    "bandwagon": {
        "name": "Bandwagon",
        "explanation": "Arguing that a claim must be true or good simply because a large number of people believe or do it.",
        "example": "Everyone is buying this cryptocurrency, so it must be a solid, low-risk investment."
    }
}

@router.get("/fallacies/lookup", response_model=Dict[str, Dict[str, str]])
async def lookup_fallacies(current_user: User = Depends(get_current_user)):
    """
    Returns generic fallacy explanations and examples for client-side caching.
    """
    return FALLACIES_CATALOG

@router.post("", response_model=DebateResponse, status_code=status.HTTP_201_CREATED)
async def create_debate(
    debate_in: DebateCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    new_debate = Debate(
        user_id=current_user.id,
        topic=debate_in.topic,
        category=debate_in.category,
        user_stance=debate_in.user_stance,
        difficulty=debate_in.difficulty,
        persona=debate_in.persona,
        steel_man_enabled=debate_in.steel_man_enabled,
        status="active"
    )
    db.add(new_debate)
    await db.commit()
    await db.refresh(new_debate)
    
    # Reload with empty rounds relationship to fit schema
    result = await db.execute(
        select(Debate)
        .options(selectinload(Debate.rounds))
        .where(Debate.id == new_debate.id)
    )
    return result.scalars().first()

@router.post("/{debate_id}/replay", response_model=DebateResponse, status_code=status.HTTP_201_CREATED)
async def create_replay(
    debate_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Creates a new debate session on the same topic with opposing stance (Devil's Advocate).
    Maps parent_session_id for memory continuity.
    """
    query = (
        select(Debate)
        .where(Debate.id == debate_id, Debate.user_id == current_user.id)
    )
    result = await db.execute(query)
    original_debate = result.scalars().first()
    if not original_debate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Original debate not found"
        )
        
    flipped_stance = "Against" if original_debate.user_stance == "For" else "For"
    
    replay_debate = Debate(
        user_id=current_user.id,
        topic=original_debate.topic,
        category=original_debate.category,
        user_stance=flipped_stance,
        difficulty=original_debate.difficulty,
        persona=original_debate.persona,
        steel_man_enabled=original_debate.steel_man_enabled,
        parent_session_id=original_debate.id,
        status="active"
    )
    db.add(replay_debate)
    await db.commit()
    await db.refresh(replay_debate)
    
    # Reload with empty rounds
    res = await db.execute(
        select(Debate)
        .options(selectinload(Debate.rounds))
        .where(Debate.id == replay_debate.id)
    )
    return res.scalars().first()

@router.get("", response_model=List[DebateSummary])
async def list_debates(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = (
        select(Debate)
        .options(selectinload(Debate.rounds))
        .where(Debate.user_id == current_user.id)
        .order_by(Debate.created_at.desc())
    )
    result = await db.execute(query)
    debates = result.scalars().all()
    
    summaries = []
    for d in debates:
        rounds_count = len(d.rounds)
        if rounds_count > 0:
            avg_strength = sum(r.strength_score for r in d.rounds) / rounds_count
            avg_clarity = sum(r.clarity_score for r in d.rounds) / rounds_count
            avg_evidence = sum(r.evidence_score for r in d.rounds) / rounds_count
        else:
            avg_strength = 0.0
            avg_clarity = 0.0
            avg_evidence = 0.0
            
        summaries.append(
            DebateSummary(
                id=d.id,
                topic=d.topic,
                category=d.category,
                user_stance=d.user_stance,
                difficulty=d.difficulty,
                persona=d.persona,
                steel_man_enabled=d.steel_man_enabled,
                parent_session_id=d.parent_session_id,
                status=d.status,
                created_at=d.created_at,
                rounds_count=rounds_count,
                average_strength=round(avg_strength, 1),
                average_clarity=round(avg_clarity, 1),
                average_evidence=round(avg_evidence, 1)
            )
        )
    return summaries

@router.get("/{debate_id}", response_model=DebateResponse)
async def get_debate(
    debate_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = (
        select(Debate)
        .options(selectinload(Debate.rounds))
        .where(Debate.id == debate_id, Debate.user_id == current_user.id)
    )
    result = await db.execute(query)
    debate = result.scalars().first()
    if not debate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Debate not found"
        )
    return debate

@router.post("/{debate_id}/argue", response_model=DebateRoundResponse)
async def submit_argument(
    debate_id: int,
    round_in: DebateRoundCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Fetch debate
    query = (
        select(Debate)
        .options(selectinload(Debate.rounds))
        .where(Debate.id == debate_id, Debate.user_id == current_user.id)
    )
    result = await db.execute(query)
    debate = result.scalars().first()
    if not debate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Debate not found"
        )
        
    if debate.status == "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Debate sparring is already completed"
        )
        
    rounds_count = len(debate.rounds)
    if rounds_count >= 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Maximum debate rounds (5/5) reached"
        )
        
    next_round_number = rounds_count + 1
    expected_gemini_calls = 3 if next_round_number == 5 else 2
    await ensure_gemini_quota(current_user, db, expected_gemini_calls)
    gemini_calls_used = 0
    
    # Check if there is previous AI counter-argument
    previous_ai_arg = None
    if rounds_count > 0:
        for r in debate.rounds:
            if r.round_number == rounds_count:
                previous_ai_arg = r.ai_counterargument
                break

    # Fetch parent history if Devil's Advocate Replay session
    parent_rounds = []
    if debate.parent_session_id:
        parent_query = (
            select(Debate)
            .options(selectinload(Debate.rounds))
            .where(Debate.id == debate.parent_session_id)
        )
        parent_res = await db.execute(parent_query)
        parent_debate = parent_res.scalars().first()
        if parent_debate:
            for r in parent_debate.rounds:
                parent_rounds.append({
                    "round_number": r.round_number,
                    "user_argument": r.user_argument,
                    "ai_counterargument": r.ai_counterargument
                })

    # 1. Analyze User Argument (Gemini Call)
    analysis = await analyze_argument_quality(
        topic=debate.topic,
        user_stance=debate.user_stance,
        user_argument=round_in.user_argument,
        previous_ai_argument=previous_ai_arg
    )
    if analysis.pop("_used_gemini", False):
        gemini_calls_used += 1
    
    # Format rounds history for context
    history_list = []
    for r in debate.rounds:
        history_list.append({
            "round_number": r.round_number,
            "user_argument": r.user_argument,
            "ai_counterargument": r.ai_counterargument
        })
        
    # 2. Generate AI Counterargument & Steel Man restatement (Gemini Call)
    ai_res = await generate_counterargument(
        topic=debate.topic,
        user_stance=debate.user_stance,
        difficulty=debate.difficulty,
        persona=debate.persona,
        steel_man_enabled=debate.steel_man_enabled,
        history=history_list,
        user_argument=round_in.user_argument,
        parent_history=parent_rounds
    )
    if ai_res.pop("_used_gemini", False):
        gemini_calls_used += 1
    
    ai_counter = ai_res.get("argument")
    ai_sum = ai_res.get("ai_summary")
    steel_man_text = ai_res.get("steel_man_restatement")
    steel_man_sum = ai_res.get("steel_man_summary")
    
    # 3. Create DebateRound model
    new_round = DebateRound(
        debate_id=debate.id,
        round_number=next_round_number,
        user_argument=round_in.user_argument,
        ai_counterargument=ai_counter,
        logical_fallacies=analysis.get("logical_fallacies", []),
        strength_score=analysis.get("strength_score", 1),
        clarity_score=analysis.get("clarity_score", 1),
        evidence_score=analysis.get("evidence_score", 1),
        analysis_feedback=analysis.get("feedback", ""),
        # New Extensions:
        steel_man_restatement=steel_man_text,
        fact_check_flags=analysis.get("fact_checks", []),
        user_summary=analysis.get("user_summary"),
        ai_summary=ai_sum,
        steel_man_summary=steel_man_sum,
        relationship_to_previous_ai=analysis.get("relationship_to_previous_ai")
    )
    
    db.add(new_round)
    await db.commit()
    await db.refresh(new_round)
    
    # If this was round 5, automatically trigger report generation and complete
    if next_round_number == 5:
        debate.status = "completed"
        # We need to include this round in the report, so append it to the temporary list
        history_list.append({
            "round_number": next_round_number,
            "user_argument": round_in.user_argument,
            "ai_counterargument": ai_counter,
            "logical_fallacies": analysis.get("logical_fallacies", []),
            "strength_score": analysis.get("strength_score", 1),
            "clarity_score": analysis.get("clarity_score", 1),
            "evidence_score": analysis.get("evidence_score", 1)
        })
        report = await generate_post_debate_report(
            topic=debate.topic,
            user_stance=debate.user_stance,
            difficulty=debate.difficulty,
            rounds=history_list
        )
        if report.pop("_used_gemini", False):
            gemini_calls_used += 1
        debate.post_debate_report = report
        await db.commit()
    
    await record_gemini_usage(current_user, db, gemini_calls_used)
    return new_round

@router.post("/{debate_id}/finish", response_model=DebateResponse)
async def finish_debate(
    debate_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = (
        select(Debate)
        .options(selectinload(Debate.rounds))
        .where(Debate.id == debate_id, Debate.user_id == current_user.id)
    )
    result = await db.execute(query)
    debate = result.scalars().first()
    if not debate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Debate not found"
        )
        
    if len(debate.rounds) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot complete a debate with 0 rounds."
        )
        
    if debate.status == "completed" and debate.post_debate_report:
        return debate
        
    await ensure_gemini_quota(current_user, db, 1)
    gemini_calls_used = 0

    # Generate post debate report
    history_list = []
    for r in debate.rounds:
        history_list.append({
            "round_number": r.round_number,
            "user_argument": r.user_argument,
            "ai_counterargument": r.ai_counterargument,
            "logical_fallacies": r.logical_fallacies,
            "strength_score": r.strength_score,
            "clarity_score": r.clarity_score,
            "evidence_score": r.evidence_score
        })
        
    report = await generate_post_debate_report(
        topic=debate.topic,
        user_stance=debate.user_stance,
        difficulty=debate.difficulty,
        rounds=history_list
    )
    if report.pop("_used_gemini", False):
        gemini_calls_used += 1
    
    debate.status = "completed"
    debate.post_debate_report = report
    await db.commit()
    await record_gemini_usage(current_user, db, gemini_calls_used)
    await db.refresh(debate)
    return debate
