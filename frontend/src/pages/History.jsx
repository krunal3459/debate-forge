import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MessageSquare, Calendar, Award, Shield, Compass, ChevronRight } from "lucide-react";
import { useDebateStore } from "../store/store";

export default function History() {
  const { debates, fetchDebates, fetchDebateDetails, isLoading } = useDebateStore();
  const navigate = useNavigate();

  useEffect(() => {
    fetchDebates();
  }, [fetchDebates]);

  const handleSelectDebate = async (id) => {
    await fetchDebateDetails(id);
    navigate(`/debate/${id}`);
  };

  const getStanceColor = (stance) => {
    return stance === "For"
      ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
      : "bg-fuchsia-500/10 border-fuchsia-500/30 text-fuchsia-400";
  };

  const getDifficultyColor = (diff) => {
    switch (diff) {
      case "Easy":
        return "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
      case "Medium":
        return "bg-amber-500/10 border-amber-500/30 text-amber-400";
      case "Hard":
        return "bg-rose-500/10 border-rose-500/30 text-rose-400";
      default:
        return "bg-slate-500/10 border-slate-500/30 text-slate-400";
    }
  };

  const getScoreColor = (score) => {
    if (score >= 7.5) return "score-badge-green";
    if (score >= 5.0) return "score-badge-yellow";
    return "score-badge-red";
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight mb-2">Debate Archives</h1>
          <p className="text-slate-400 text-sm">Review your past sparring matches and track your improvement</p>
        </div>
        <button
          onClick={() => navigate("/debate")}
          className="gradient-bg px-5 py-3 rounded-xl font-bold text-sm shadow-lg shadow-indigo-950/20 hover:opacity-95 transition-opacity"
        >
          New Sparring Session
        </button>
      </div>

      {isLoading && debates.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-card p-6 h-48 animate-pulse rounded-2xl border border-slate-800" />
          ))}
        </div>
      ) : debates.length === 0 ? (
        <div className="glass-panel text-center py-16 rounded-3xl border border-slate-800 max-w-xl mx-auto mt-12">
          <MessageSquare className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-200 mb-2">No debates found</h3>
          <p className="text-slate-500 text-sm max-w-sm mx-auto mb-6">
            You haven't participated in any sparring matches yet. Step into the arena to begin!
          </p>
          <button
            onClick={() => navigate("/debate")}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm px-6 py-3 rounded-xl transition-all"
          >
            Start First Debate
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {debates.map((d) => (
            <div
              key={d.id}
              onClick={() => handleSelectDebate(d.id, d.status)}
              className="glass-card p-6 flex flex-col justify-between cursor-pointer group hover:scale-[1.01] duration-200"
            >
              <div>
                {/* Meta details */}
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400 bg-indigo-500/5 px-2.5 py-1 rounded-lg border border-indigo-950/30">
                    {d.category}
                  </span>
                  <div className="flex items-center text-xs text-slate-500 space-x-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{new Date(d.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                </div>

                {/* Topic */}
                <h3 className="text-lg font-extrabold text-slate-200 group-hover:text-indigo-400 transition-colors line-clamp-2 mb-4 leading-snug">
                  {d.topic}
                </h3>

                {/* Badges */}
                <div className="flex flex-wrap gap-2 mb-6">
                  <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${getStanceColor(d.user_stance)}`}>
                    User: {d.user_stance}
                  </span>
                  <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${getDifficultyColor(d.difficulty)}`}>
                    {d.difficulty}
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full border border-slate-800 bg-slate-900/50 text-slate-400 font-semibold">
                    {d.rounds_count} / 5 Rounds
                  </span>
                  <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${
                    d.status === "completed" ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400" : "bg-blue-500/5 border-blue-500/20 text-blue-400"
                  }`}>
                    {d.status.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Performance indicators */}
              <div className="border-t border-slate-800/80 pt-4 flex items-center justify-between mt-auto">
                {d.rounds_count > 0 ? (
                  <div className="flex items-center space-x-3">
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-bold text-slate-500">Avg Quality</span>
                      <div className="flex items-center space-x-2 mt-0.5">
                        <span className={getScoreColor(d.average_strength)} title="Strength">
                          S: {d.average_strength}
                        </span>
                        <span className={getScoreColor(d.average_clarity)} title="Clarity">
                          C: {d.average_clarity}
                        </span>
                        <span className={getScoreColor(d.average_evidence)} title="Evidence">
                          E: {d.average_evidence}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <span className="text-xs italic text-slate-500">No rounds completed yet</span>
                )}
                
                <div className="flex items-center text-xs font-bold text-indigo-400 group-hover:translate-x-1 transition-transform">
                  <span>View Spar</span>
                  <ChevronRight className="w-4 h-4 ml-0.5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
