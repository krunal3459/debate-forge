import datetime
from typing import List, Dict, Any, Optional
from sqlalchemy import String, Integer, ForeignKey, DateTime, Text, JSON, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    email: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime, default=func.now())

    # Relationships
    debates: Mapped[List["Debate"]] = relationship("Debate", back_populates="user", cascade="all, delete-orphan")
    ai_requests: Mapped[List["AIRequest"]] = relationship("AIRequest", back_populates="user", cascade="all, delete-orphan")

class Debate(Base):
    __tablename__ = "debates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    topic: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False)  # Politics, Ethics, Tech, Society, Science
    user_stance: Mapped[str] = mapped_column(String(10), nullable=False)  # "For" or "Against"
    difficulty: Mapped[str] = mapped_column(String(10), nullable=False)  # "Easy", "Medium", "Hard"
    persona: Mapped[str] = mapped_column(String(50), default="Calm Philosopher", nullable=False)
    steel_man_enabled: Mapped[bool] = mapped_column(default=False, nullable=False)
    parent_session_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("debates.id", ondelete="SET NULL"), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="active")  # "active", "completed"
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime, default=func.now())
    post_debate_report: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="debates")
    rounds: Mapped[List["DebateRound"]] = relationship("DebateRound", back_populates="debate", cascade="all, delete-orphan")

class DebateRound(Base):
    __tablename__ = "debate_rounds"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    debate_id: Mapped[int] = mapped_column(Integer, ForeignKey("debates.id", ondelete="CASCADE"), nullable=False)
    round_number: Mapped[int] = mapped_column(Integer, nullable=False)
    user_argument: Mapped[str] = mapped_column(Text, nullable=False)
    ai_counterargument: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Argument quality metrics & fallacies (analyzed via Gemini API)
    logical_fallacies: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    strength_score: Mapped[int] = mapped_column(Integer, default=1)  # 1 to 10
    clarity_score: Mapped[int] = mapped_column(Integer, default=1)   # 1 to 10
    evidence_score: Mapped[int] = mapped_column(Integer, default=1)   # 1 to 10
    analysis_feedback: Mapped[str] = mapped_column(Text, default="")
    
    # Extensions fields
    steel_man_restatement: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    fact_check_flags: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    user_summary: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    ai_summary: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    steel_man_summary: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    relationship_to_previous_ai: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime, default=func.now())

    # Relationships
    debate: Mapped["Debate"] = relationship("Debate", back_populates="rounds")

class AIRequest(Base):
    __tablename__ = "ai_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    timestamp: Mapped[datetime.datetime] = mapped_column(DateTime, default=func.now())
    gemini_calls: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="ai_requests")
