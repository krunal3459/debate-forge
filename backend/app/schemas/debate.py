import datetime
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

class DebateCreate(BaseModel):
    topic: str = Field(..., min_length=5, max_length=255)
    category: str = Field(..., pattern="^(Politics|Ethics|Tech|Society|Science)$")
    user_stance: str = Field(..., pattern="^(For|Against)$")
    difficulty: str = Field(..., pattern="^(Easy|Medium|Hard)$")
    persona: Optional[str] = Field(default="Calm Philosopher", pattern="^(Calm Philosopher|Aggressive Lawyer|Sarcastic Skeptic)$")
    steel_man_enabled: Optional[bool] = Field(default=False)

class DebateRoundCreate(BaseModel):
    user_argument: str = Field(..., min_length=10, max_length=2000)

class LogicalFallacy(BaseModel):
    type: str
    description: str
    quote: str

class FactCheckItem(BaseModel):
    claim: str
    status: str  # Likely Accurate, Questionable, Unverifiable
    rationale: str

class DebateRoundResponse(BaseModel):
    id: int
    debate_id: int
    round_number: int
    user_argument: str
    ai_counterargument: str
    logical_fallacies: List[LogicalFallacy]
    strength_score: int
    clarity_score: int
    evidence_score: int
    analysis_feedback: str
    steel_man_restatement: Optional[str] = None
    fact_check_flags: List[FactCheckItem] = []
    user_summary: Optional[str] = None
    ai_summary: Optional[str] = None
    steel_man_summary: Optional[str] = None
    relationship_to_previous_ai: Optional[str] = None
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class PostDebateReport(BaseModel):
    summary: str
    strengths: List[str]
    weaknesses: List[str]
    suggestions: List[str]
    winner: str

class DebateResponse(BaseModel):
    id: int
    user_id: int
    topic: str
    category: str
    user_stance: str
    difficulty: str
    persona: str
    steel_man_enabled: bool
    parent_session_id: Optional[int] = None
    status: str
    created_at: datetime.datetime
    post_debate_report: Optional[PostDebateReport] = None
    rounds: List[DebateRoundResponse] = []

    class Config:
        from_attributes = True

class DebateSummary(BaseModel):
    id: int
    topic: str
    category: str
    user_stance: str
    difficulty: str
    persona: str
    steel_man_enabled: bool
    parent_session_id: Optional[int] = None
    status: str
    created_at: datetime.datetime
    rounds_count: int
    average_strength: float
    average_clarity: float
    average_evidence: float

    class Config:
        from_attributes = True
        
class FallacyFrequency(BaseModel):
    fallacy: str
    count: int

class ScoreDataPoint(BaseModel):
    date: str
    strength: float
    clarity: float
    evidence: float
    debate_topic: str

class RadarData(BaseModel):
    subject: str  # e.g., "Strength", "Clarity", "Evidence"
    value: float  # average score

class DashboardSummary(BaseModel):
    total_debates: int
    completed_debates: int
    average_strength: float
    average_clarity: float
    average_evidence: float
    fallacies: List[FallacyFrequency]
    score_history: List[ScoreDataPoint]
    radar_data: List[RadarData]
