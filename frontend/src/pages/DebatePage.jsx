import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Send, HelpCircle, Shield, AlertCircle, RefreshCw, Trophy,
  ThumbsUp, ThumbsDown, BookOpen, ChevronDown, ChevronUp, Swords, HelpCircle as HintIcon,
  Sparkles, CheckCircle2, AlertTriangle, Eye, HelpCircle as ExplainerIcon, GitMerge, Repeat, X
} from "lucide-react";
import { useDebateStore } from "../store/store";
import ArgumentGraph from "../components/ArgumentGraph";

const PERSONAS = [
  {
    name: "Calm Philosopher",
    desc: "Measured, objective, and conceptual. Focuses on logical integrity and core principles.",
    emoji: "🏛️"
  },
  {
    name: "Aggressive Lawyer",
    desc: "Sharp, fast-paced, and highly interrogative. Attacks logical gaps and demands strict proof.",
    emoji: "⚖️"
  },
  {
    name: "Sarcastic Skeptic",
    desc: "Dry, witty, and mildly ironic. Highlights absurdities and blind spots with dry humor.",
    emoji: "🃏"
  }
];

const SUGGESTIONS = {
  Politics: [
    "Should social media platforms be regulated by governments?",
    "Should universal basic income (UBI) be implemented globally?"
  ],
  Ethics: [
    "Is animal testing morally justifiable for medical advancement?",
    "Should physician-assisted suicide be legalized worldwide?"
  ],
  Tech: [
    "Should facial recognition technology be banned in public spaces?",
    "Is artificial intelligence a net benefit to human creativity?"
  ],
  Society: [
    "Should college tuition be free at public universities?",
    "Should the wealth tax on billionaires be increased?"
  ],
  Science: [
    "Should gene editing (CRISPR) be allowed on human embryos?",
    "Should space exploration funding be prioritized over ocean research?"
  ]
};

export default function DebatePage() {
  const {
    activeDebate, startDebate, submitArgument, finishDebate, createReplay, fetchDebateDetails,
    fallacyLookup, fetchFallacyLookup, isLoading, isSparring, error
  } = useDebateStore();

  const [topic, setTopic] = useState("");
  const [category, setCategory] = useState("Politics");
  const [userStance, setUserStance] = useState("For");
  const [difficulty, setDifficulty] = useState("Medium");
  const [persona, setPersona] = useState("Calm Philosopher");
  const [steelManEnabled, setSteelManEnabled] = useState(false);
  
  const [argumentInput, setArgumentInput] = useState("");
  const [activeTab, setActiveTab] = useState("chat"); // "chat" or "graph"
  const [selectedFallacy, setSelectedFallacy] = useState(null);
  const [expandedRounds, setExpandedRounds] = useState({});
  
  const chatEndRef = useRef(null);
  const navigate = useNavigate();
  const { id } = useParams();

  // Load Fallacy Catalog Lookup on mount
  useEffect(() => {
    fetchFallacyLookup();
  }, [fetchFallacyLookup]);

  // Bookmarkable debate route: /debate/:id reloads the session after refresh/share.
  useEffect(() => {
    if (id && String(activeDebate?.id) !== String(id)) {
      fetchDebateDetails(id);
    }
  }, [id, activeDebate?.id, fetchDebateDetails]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (activeTab === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeDebate?.rounds?.length, isSparring, activeTab]);

  const handleStart = async (e) => {
    e.preventDefault();
    if (!topic.trim()) return;
    const newId = await startDebate(topic.trim(), category, userStance, difficulty, persona, steelManEnabled);
    if (newId) navigate(`/debate/${newId}`);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!argumentInput.trim() || argumentInput.trim().length < 10 || isSparring) return;
    const currentInput = argumentInput;
    setArgumentInput("");
    await submitArgument(currentInput);
  };

  const handleFinishEarly = async () => {
    if (window.confirm("Are you sure you want to finish the sparring session early? AI will evaluate your current rounds.")) {
      await finishDebate();
    }
  };

  const handleReplay = async () => {
    if (!activeDebate) return;
    const newId = await createReplay(activeDebate.id);
    if (newId) {
      setActiveTab("chat");
      setExpandedRounds({});
      navigate(`/debate/${newId}`);
    }
  };

  const toggleRoundExpand = (index) => {
    setExpandedRounds(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const handleFallacyClick = (fal) => {
    setSelectedFallacy(fal);
  };

  const resetArena = () => {
    useDebateStore.setState({ activeDebate: null, error: null });
    navigate("/debate");
  };

  const getScoreColor = (score) => {
    if (score >= 8) return "text-emerald-400";
    if (score >= 5) return "text-amber-400";
    return "text-rose-400";
  };

  // Helper to parse text and inject click-triggers for fallacy quotes
  const highlightFallaciesInline = (text, fallacies) => {
    if (!fallacies || fallacies.length === 0) return <span>{text}</span>;
    
    let currentElements = [text];
    
    fallacies.forEach((fal) => {
      const quote = fal.quote;
      if (!quote || !text.includes(quote)) return;
      
      let newElements = [];
      currentElements.forEach((el) => {
        if (typeof el !== "string") {
          newElements.push(el);
          return;
        }
        
        const parts = el.split(quote);
        if (parts.length > 1) {
          parts.forEach((part, pIdx) => {
            newElements.push(part);
            if (pIdx < parts.length - 1) {
              newElements.push(
                <span
                  key={`${fal.type}-${pIdx}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleFallacyClick(fal);
                  }}
                  className="bg-rose-500/10 hover:bg-rose-500/25 border-b-2 border-rose-500/50 text-rose-300 px-1 py-0.5 rounded cursor-pointer transition-all font-semibold select-none inline-block mx-0.5"
                  title="Click to view fallacy explanation"
                >
                  {quote}
                  <span className="text-[8px] bg-rose-500/40 text-white font-extrabold px-1 rounded ml-1 uppercase">
                    {fal.type}
                  </span>
                </span>
              );
            }
          });
        } else {
          newElements.push(el);
        }
      });
      currentElements = newElements;
    });
    
    return <span>{currentElements}</span>;
  };

  // 1. TOPIC SETUP SCREEN
  if (!activeDebate) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="glass-panel p-8 sm:p-12 rounded-3xl relative overflow-hidden border border-slate-900 shadow-2xl">
          <div className="absolute -top-20 -right-20 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex items-center space-x-3 mb-6">
            <div className="gradient-bg p-3 rounded-2xl">
              <Swords className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-white tracking-tight">Debate Sparring Arena</h1>
              <p className="text-slate-400 text-sm">Configure your sparring partner and topic to enter the forge</p>
            </div>
          </div>

          <form onSubmit={handleStart} className="space-y-6 mt-8">
            {/* Category Select */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Topic Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {Object.keys(SUGGESTIONS).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setTopic(SUGGESTIONS[cat][0]);
                    }}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-all ${
                      category === cat
                        ? "bg-indigo-600 border-indigo-500 text-white"
                        : "bg-slate-950/40 border-slate-800/80 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Topic Input & Suggestions */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Debate Topic
              </label>
              <textarea
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Type your own topic (e.g. Should space exploration be prioritized?)"
                className="glass-input h-24 resize-none leading-relaxed"
              />
              <div className="mt-3">
                <span className="text-[10px] uppercase font-bold text-slate-500 block mb-2">Suggestions for {category}</span>
                <div className="flex flex-col space-y-2">
                  {SUGGESTIONS[category].map((sug, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setTopic(sug)}
                      className="text-left text-xs text-slate-400 hover:text-indigo-400 transition-colors bg-slate-950/25 border border-slate-900/50 hover:border-slate-800 px-3 py-2 rounded-lg"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* AI Personas Selection */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                AI Sparring Persona
              </label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {PERSONAS.map((p) => (
                  <div
                    key={p.name}
                    onClick={() => setPersona(p.name)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all glass-card relative ${
                      persona === p.name
                        ? "border-indigo-500 bg-indigo-950/25 shadow-md shadow-indigo-950/30"
                        : "border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 mb-2">
                      <span className="text-xl">{p.emoji}</span>
                      <h4 className="text-xs font-extrabold text-slate-200">{p.name}</h4>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-normal">{p.desc}</p>
                    {persona === p.name && (
                      <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-indigo-500" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Stance, Difficulty & Steel Man Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Your Stance
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setUserStance("For")}
                    className={`py-3 rounded-xl font-bold text-sm border transition-all ${
                      userStance === "For"
                        ? "bg-indigo-600/20 border-indigo-500 text-indigo-400 shadow-md"
                        : "bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    FOR (Affirmative)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserStance("Against")}
                    className={`py-3 rounded-xl font-bold text-sm border transition-all ${
                      userStance === "Against"
                        ? "bg-fuchsia-600/20 border-fuchsia-500 text-fuchsia-400 shadow-md"
                        : "bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    AGAINST (Negative)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  AI Difficulty Level
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {["Easy", "Medium", "Hard"].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setDifficulty(lvl)}
                      className={`py-3 rounded-xl font-bold text-xs border transition-all ${
                        difficulty === lvl
                          ? lvl === "Easy"
                            ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-sm"
                            : lvl === "Medium"
                            ? "bg-amber-500/20 border-amber-500 text-amber-400 shadow-sm"
                            : "bg-rose-500/20 border-rose-500 text-rose-400 shadow-sm"
                          : "bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      {lvl.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Steel Man Toggle */}
            <div className="bg-slate-950/40 border border-slate-900 p-4 rounded-xl flex items-center justify-between">
              <div className="flex-1 pr-4">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <h4 className="text-xs font-extrabold text-slate-200">Enable Steel Man Mode</h4>
                </div>
                <p className="text-[10px] text-slate-500 mt-1 leading-normal">
                  charitably restates your argument in its strongest, most logical form before delivering the AI counterargument.
                </p>
              </div>
              <input
                type="checkbox"
                checked={steelManEnabled}
                onChange={(e) => setSteelManEnabled(e.target.checked)}
                className="w-4 h-4 accent-indigo-500 bg-slate-900 border-slate-800 rounded focus:ring-indigo-500 cursor-pointer"
              />
            </div>

            {error && (
              <div className="flex items-center space-x-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-xl text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full gradient-bg hover:opacity-95 text-white py-4 rounded-xl font-extrabold shadow-xl shadow-indigo-950/20 transition-all text-sm uppercase tracking-wider disabled:opacity-50"
            >
              {isLoading ? "Forging Sparring Partner..." : "Initialize Sparring Session"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 2. POST-DEBATE REPORT DISPLAY
  if (activeDebate.status === "completed") {
    const report = activeDebate.post_debate_report || {
      summary: "Evaluations complete.",
      strengths: ["Solid stance representation."],
      weaknesses: ["Argument depth could be improved."],
      suggestions: ["Structure arguments with PEEL formatting."],
      winner: "Tie"
    };

    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="glass-panel p-8 sm:p-12 rounded-3xl relative overflow-hidden border border-slate-900 shadow-2xl">
          <div className="absolute -top-20 -right-20 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="text-center mb-8">
            <div className="w-16 h-16 gradient-bg rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-500/20">
              <Trophy className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-black text-white tracking-tight mb-2">Debate Evaluation Report</h1>
            <p className="text-slate-400 text-sm">Here is a comprehensive breakdown of your performance</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="glass-card p-6 text-center md:col-span-2 flex flex-col justify-center">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Session Topic</span>
              <p className="text-base font-extrabold text-slate-200 mt-2 leading-relaxed">"{activeDebate.topic}"</p>
            </div>
            <div className="glass-card p-6 text-center flex flex-col justify-center items-center">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Match Winner</span>
              <span className="text-2xl font-black text-indigo-400 mt-2 bg-indigo-500/10 border border-indigo-500/20 px-4 py-1.5 rounded-full">
                {report.winner}
              </span>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center">
                <BookOpen className="w-4.5 h-4.5 text-indigo-400 mr-2" />
                Performance Summary
              </h3>
              <p className="text-slate-300 text-sm bg-slate-950/40 border border-slate-900/60 p-5 rounded-2xl leading-relaxed">
                {report.summary}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="glass-card p-6">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-4 flex items-center">
                  <ThumbsUp className="w-4 h-4 mr-2" />
                  Key Strengths
                </h4>
                <ul className="space-y-3">
                  {report.strengths.map((s, idx) => (
                    <li key={idx} className="text-slate-300 text-xs flex items-start">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 mr-2.5 shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="glass-card p-6">
                <h4 className="text-xs font-bold uppercase tracking-wider text-fuchsia-400 mb-4 flex items-center">
                  <ThumbsDown className="w-4 h-4 mr-2" />
                  Constructive Weaknesses
                </h4>
                <ul className="space-y-3">
                  {report.weaknesses.map((w, idx) => (
                    <li key={idx} className="text-slate-300 text-xs flex items-start">
                      <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-400 mt-1.5 mr-2.5 shrink-0" />
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="glass-card p-6 border-indigo-900/30 bg-indigo-950/5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-400 mb-4 flex items-center">
                <Shield className="w-4 h-4 mr-2" />
                Recommendations for Improvement
              </h4>
              <ul className="space-y-3.5">
                {report.suggestions.map((s, idx) => (
                  <li key={idx} className="text-slate-300 text-xs flex items-start leading-relaxed">
                    <span className="text-indigo-400 font-bold mr-2">{idx + 1}.</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 mt-10 border-t border-slate-900 pt-8">
            <button
              onClick={resetArena}
              className="flex-1 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-200 py-3.5 rounded-xl font-bold text-sm transition-all"
            >
              Start New Topic
            </button>
            <button
              onClick={handleReplay}
              disabled={isLoading}
              className="flex-1 bg-indigo-600/10 border border-indigo-500/20 hover:bg-indigo-600/20 text-indigo-400 py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <Repeat className="w-4.5 h-4.5" />
              <span>Switch Sides (Devil's Advocate)</span>
            </button>
            <button
              onClick={() => navigate("/dashboard")}
              className="flex-1 gradient-bg text-white py-3.5 rounded-xl font-bold text-sm transition-all shadow-md"
            >
              View Analytics Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. ACTIVE SPARRING CHAT INTERFACE
const rounds = activeDebate.rounds || [];
const currentRound = rounds.length;

return (
  <div className="max-w-[1600px] mx-auto px-4 py-6 flex flex-col h-[88vh]">
    {/* Top Banner */}
    <div className="glass-card p-4 mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shrink-0">
      <div className="flex-1 min-w-0">
        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
          <span className="text-[9px] uppercase font-bold text-slate-500 bg-slate-950/60 px-2 py-0.5 rounded border border-slate-900">
            {activeDebate.category}
          </span>
          <span className="text-[9px] uppercase font-bold text-slate-500 bg-slate-950/60 px-2 py-0.5 rounded border border-slate-900">
            Stance: {activeDebate.user_stance}
          </span>
          <span className="text-[9px] uppercase font-bold text-slate-500 bg-slate-950/60 px-2 py-0.5 rounded border border-slate-900">
            Difficulty: {activeDebate.difficulty}
          </span>
          <span className="text-[9px] uppercase font-bold text-slate-500 bg-slate-950/60 px-2 py-0.5 rounded border border-slate-900">
            Persona: {activeDebate.persona}
          </span>

          {activeDebate.steel_man_enabled && (
            <span className="text-[9px] uppercase font-bold text-amber-400 bg-amber-950/20 px-2 py-0.5 rounded border border-amber-950/40 flex items-center space-x-1">
              <Sparkles className="w-2.5 h-2.5 mr-0.5" />
              <span>Steel Man</span>
            </span>
          )}

          {activeDebate.parent_session_id && (
            <span className="text-[9px] uppercase font-bold text-indigo-400 bg-indigo-950/20 px-2 py-0.5 rounded border border-indigo-950/40 flex items-center space-x-1">
              <Repeat className="w-2.5 h-2.5 mr-0.5" />
              <span>Replay session</span>
            </span>
          )}
        </div>

        <h2 className="text-sm font-extrabold text-slate-200 line-clamp-1 mt-1.5 leading-tight">
          Topic: "{activeDebate.topic}"
        </h2>
      </div>

      {/* Tab Selection + Control buttons */}
      <div className="flex items-center space-x-4 shrink-0 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-0 border-slate-800/50 pt-3 sm:pt-0">
        <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-900 text-xs">
          <button
            onClick={() => setActiveTab("chat")}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
              activeTab === "chat"
                ? "bg-indigo-600 text-white"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            Sparring Chat
          </button>

          <button
            onClick={() => setActiveTab("graph")}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center space-x-1.5 ${
              activeTab === "graph"
                ? "bg-indigo-600 text-white"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            <GitMerge className="w-3.5 h-3.5" />
            <span>Argument Graph</span>
          </button>
        </div>

        <div className="flex items-center space-x-3 text-right">
          <div className="hidden xs:flex flex-col">
            <span className="text-[9px] uppercase font-bold text-slate-500">
              Progress
            </span>
            <span className="text-xs font-extrabold text-indigo-400 mt-0.5">
              {currentRound} / 5 Rounds
            </span>
          </div>

          <button
            onClick={handleFinishEarly}
            disabled={currentRound === 0 || isSparring}
            className="bg-slate-950 border border-slate-900 hover:bg-slate-900 text-slate-400 hover:text-slate-200 px-3.5 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-40"
          >
            End Spar
          </button>
        </div>
      </div>
    </div>

    {/* Main Graph Tab View */}
    {activeTab === "graph" ? (
      <div className="flex-1 min-h-0 flex flex-col mb-4">
        <ArgumentGraph
          rounds={rounds}
          topic={activeDebate.topic}
          userStance={activeDebate.user_stance}
        />
      </div>
    ) : (
      /* Main Grid: Chat Left, Small Evaluation Right */
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-4 flex-1 min-h-0 mb-4">
        {/* Chat Stream Panel */}
        <div className="min-w-0 glass-panel rounded-2xl flex flex-col h-full overflow-hidden border border-slate-900 relative">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
            {rounds.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto px-4">
                <Swords className="w-10 h-10 text-indigo-500 mb-3 animate-pulse" />
                <h3 className="text-base font-bold text-slate-300">
                  Submit Opening Argument
                </h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  You are sparring as{" "}
                  <strong>{activeDebate.user_stance.toUpperCase()}</strong>.
                  Submit your opening argument below to launch the debate!
                </p>
              </div>
            ) : (
              rounds.map((r, index) => (
                <div key={r.id} className="space-y-5">
                  {/* User Bubble */}
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] font-bold text-slate-500 mb-1.5 uppercase mr-1">
                      You
                    </span>

                    <div className="bubble-user leading-relaxed text-sm">
                      {highlightFallaciesInline(
                        r.user_argument,
                        r.logical_fallacies
                      )}
                    </div>

                    <button
                      onClick={() => toggleRoundExpand(index)}
                      className="mt-2 text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center space-x-1 mr-1 bg-indigo-500/5 hover:bg-indigo-500/10 px-2 py-1 rounded-md border border-indigo-950/20"
                    >
                      <span>
                        {expandedRounds[index]
                          ? "Hide Analysis"
                          : "Show Analysis"}
                      </span>
                      {expandedRounds[index] ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {expandedRounds[index] && (
                      <div className="w-full mt-3 glass-card p-4 text-left border-slate-800/80 animate-fadeIn">
                        <div className="flex items-center justify-between border-b border-slate-800/50 pb-2 mb-3">
                          <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center">
                            <Shield className="w-4 h-4 mr-1.5 text-indigo-400" />
                            Argument Evaluation
                          </span>

                          <div className="flex items-center space-x-2 text-[10px] font-bold">
                            <span className={getScoreColor(r.strength_score)}>
                              S: {r.strength_score}
                            </span>
                            <span className={getScoreColor(r.clarity_score)}>
                              C: {r.clarity_score}
                            </span>
                            <span className={getScoreColor(r.evidence_score)}>
                              E: {r.evidence_score}
                            </span>
                          </div>
                        </div>

                        {r.logical_fallacies &&
                        r.logical_fallacies.length > 0 ? (
                          <div className="mb-3">
                            <span className="text-[10px] uppercase font-bold text-rose-400 block mb-1">
                              Detected Fallacies
                            </span>

                            <div className="space-y-1.5">
                              {r.logical_fallacies.map((fal, fIdx) => (
                                <div
                                  key={fIdx}
                                  onClick={() => handleFallacyClick(fal)}
                                  className="bg-rose-500/5 border border-rose-500/15 p-2.5 rounded-xl text-xs cursor-pointer hover:bg-rose-500/10 transition-colors"
                                >
                                  <span className="font-extrabold text-rose-400 block mb-0.5">
                                    {fal.type.toUpperCase()}
                                  </span>
                                  <span className="text-slate-300 leading-normal">
                                    {fal.description}
                                  </span>

                                  {fal.quote && (
                                    <span className="block mt-1 italic text-slate-500">
                                      "{fal.quote}"
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[10px] text-emerald-400 font-semibold mb-3 flex items-center">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5" />
                            No logical fallacies detected. Sound reasoning!
                          </div>
                        )}

                        <div>
                          <span className="text-[10px] uppercase font-bold text-indigo-400 block mb-1">
                            Critique
                          </span>
                          <p className="text-slate-300 text-xs leading-relaxed">
                            {r.analysis_feedback}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Steel Man Restatement */}
                  {r.steel_man_restatement && (
                    <div className="flex flex-col items-start max-w-[85%] animate-fadeIn">
                      <span className="text-[9px] font-bold text-amber-500 mb-1.5 uppercase ml-1.5 flex items-center space-x-1">
                        <Sparkles className="w-3 h-3 text-amber-400 mr-1" />
                        <span>AI's Steel-Manned Version of your Argument</span>
                      </span>

                      <div className="bg-amber-500/5 border border-amber-500/20 text-slate-300 text-xs px-4 py-3 rounded-2xl rounded-tl-none leading-relaxed shadow-sm">
                        "{r.steel_man_restatement}"
                      </div>
                    </div>
                  )}

                  {/* AI Bubble */}
                  <div className="flex flex-col items-start">
                    <span className="text-[10px] font-bold text-slate-500 mb-1.5 uppercase ml-1">
                      AI Partner ({activeDebate.persona})
                    </span>

                    <div className="bubble-ai leading-relaxed text-sm">
                      {r.ai_counterargument}
                    </div>
                  </div>
                </div>
              ))
            )}

            {isSparring && (
              <div className="flex flex-col items-start animate-pulse">
                <span className="text-[10px] font-bold text-slate-500 mb-1.5 uppercase ml-1">
                  AI Sparring Partner
                </span>

                <div className="bubble-ai flex items-center space-x-2 py-4">
                  <div
                    className="w-2.5 h-2.5 bg-slate-500 rounded-full animate-bounce"
                    style={{ animationDelay: "0ms" }}
                  />
                  <div
                    className="w-2.5 h-2.5 bg-slate-500 rounded-full animate-bounce"
                    style={{ animationDelay: "150ms" }}
                  />
                  <div
                    className="w-2.5 h-2.5 bg-slate-500 rounded-full animate-bounce"
                    style={{ animationDelay: "300ms" }}
                  />
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Bigger Chat Input Footer */}
          <form
            onSubmit={handleSend}
            className="p-4 border-t border-slate-900 bg-slate-950/60 flex items-end gap-3 shrink-0"
          >
            <textarea
              required
              rows={2}
              disabled={isSparring}
              value={argumentInput}
              onChange={(e) => setArgumentInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
              placeholder={
                isSparring
                  ? "Awaiting AI sparring partner..."
                  : "Type your counter-argument... (minimum 10 characters)"
              }
              className="glass-input text-base leading-relaxed py-4 px-5 min-h-[72px] max-h-40 flex-1 resize-y"
            />

            <button
              type="submit"
              disabled={isSparring || argumentInput.trim().length < 10}
              className="gradient-bg p-3 h-[72px] w-[72px] rounded-2xl flex items-center justify-center text-white shrink-0 hover:opacity-95 shadow-md disabled:opacity-40"
            >
              <Send className="w-6 h-6" />
            </button>
          </form>
        </div>

        {/* Smaller Real-time Evaluation Panel */}
        <div className="glass-panel rounded-2xl border border-slate-900 p-4 flex flex-col overflow-hidden h-full w-full lg:w-[300px] lg:max-w-[300px] lg:justify-self-end">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 border-b border-slate-900 pb-3 flex items-center">
            <Shield className="w-4 h-4 text-indigo-400 mr-2" />
            Real-time Evaluation
          </h3>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {rounds.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 text-xs px-2 leading-relaxed">
                <HintIcon className="w-8 h-8 text-slate-600 mb-2" />
                Submit your opening argument to receive live fallacy highlights,
                fact checks, and argument logic scores!
              </div>
            ) : (
              (() => {
                const latestRound = rounds[rounds.length - 1];

                return (
                  <div className="space-y-4 animate-fadeIn">
                    {/* Score gauges */}
                    <div className="grid grid-cols-1 gap-2">
                      <div className="bg-slate-950/60 border border-slate-900 p-2 rounded-xl text-center">
                        <span className="text-[9px] uppercase font-bold text-slate-500">
                          Strength
                        </span>
                        <div
                          className={`text-sm font-black mt-1 ${getScoreColor(
                            latestRound.strength_score
                          )}`}
                        >
                          {latestRound.strength_score}/10
                        </div>
                      </div>

                      <div className="bg-slate-950/60 border border-slate-900 p-2 rounded-xl text-center">
                        <span className="text-[9px] uppercase font-bold text-slate-500">
                          Clarity
                        </span>
                        <div
                          className={`text-sm font-black mt-1 ${getScoreColor(
                            latestRound.clarity_score
                          )}`}
                        >
                          {latestRound.clarity_score}/10
                        </div>
                      </div>

                      <div className="bg-slate-950/60 border border-slate-900 p-2 rounded-xl text-center">
                        <span className="text-[9px] uppercase font-bold text-slate-500">
                          Evidence
                        </span>
                        <div
                          className={`text-sm font-black mt-1 ${getScoreColor(
                            latestRound.evidence_score
                          )}`}
                        >
                          {latestRound.evidence_score}/10
                        </div>
                      </div>
                    </div>

                    {/* Fact Checking */}
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Factual Claims Audit
                      </h4>

                      {latestRound.fact_check_flags &&
                      latestRound.fact_check_flags.length > 0 ? (
                        <div className="space-y-2">
                          {latestRound.fact_check_flags.map((fc, index) => (
                            <div
                              key={index}
                              className="bg-slate-950/50 border border-slate-900 p-2.5 rounded-xl text-xs space-y-1"
                            >
                              <div className="flex flex-col gap-1">
                                <span className="text-slate-400 font-extrabold line-clamp-2">
                                  Claim: "{fc.claim}"
                                </span>

                                <span
                                  className={`w-fit text-[8px] uppercase font-extrabold px-2 py-0.5 rounded border ${
                                    fc.status === "Likely Accurate"
                                      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                                      : fc.status === "Questionable"
                                      ? "bg-amber-500/10 border-amber-500/20 text-amber-400"
                                      : "bg-slate-500/10 border-slate-500/20 text-slate-400"
                                  }`}
                                >
                                  {fc.status}
                                </span>
                              </div>

                              <p className="text-slate-500 text-[10px] leading-normal">
                                {fc.rationale}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-500 italic bg-slate-950/40 p-3 rounded-xl">
                          No verifiable factual assertions analyzed in this
                          argument.
                        </div>
                      )}
                    </div>

                    {/* Fallacies */}
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Detected Fallacies
                      </h4>

                      {latestRound.logical_fallacies &&
                      latestRound.logical_fallacies.length > 0 ? (
                        <div className="space-y-2">
                          {latestRound.logical_fallacies.map((fal, index) => (
                            <div
                              key={index}
                              onClick={() => handleFallacyClick(fal)}
                              className="bg-rose-500/5 border border-rose-500/15 p-2.5 rounded-xl text-xs cursor-pointer hover:bg-rose-500/10 transition-colors"
                            >
                              <span className="font-extrabold text-rose-400 block mb-1">
                                {fal.type.toUpperCase()}
                              </span>

                              <span className="text-slate-300 leading-normal">
                                {fal.description}
                              </span>

                              {fal.quote && (
                                <span className="block mt-2 text-[10px] text-slate-500 italic bg-slate-950/40 px-2 py-1 rounded">
                                  Quote: "{fal.quote}"
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="bg-emerald-500/5 border border-emerald-500/10 p-3 rounded-xl text-xs text-emerald-400 font-semibold flex items-start">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-2 mt-1 shrink-0" />
                          <span>Zero fallacies detected.</span>
                        </div>
                      )}
                    </div>

                    {/* Feedback */}
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Sparring Feedback
                      </h4>

                      <div className="bg-slate-950/60 border border-slate-900 p-3 rounded-xl text-xs text-slate-300 leading-relaxed">
                        {latestRound.analysis_feedback}
                      </div>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      </div>
    )}

    {/* Fallacy Explainer Popup Modal */}
    {selectedFallacy && (
      <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
        <div className="glass-card max-w-lg w-full p-6 sm:p-8 relative border-slate-800 shadow-2xl">
          <button
            onClick={() => setSelectedFallacy(null)}
            className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 p-1.5 bg-slate-900 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center space-x-2.5 mb-5 border-b border-slate-900 pb-3">
            <div className="bg-rose-500/10 text-rose-400 p-2 rounded-lg border border-rose-500/20">
              <AlertTriangle className="w-5 h-5" />
            </div>

            <div>
              <h3 className="text-lg font-extrabold text-white tracking-tight">
                Fallacy Explainer: {selectedFallacy.type.toUpperCase()}
              </h3>
              <span className="text-[10px] text-slate-500 uppercase font-bold">
                Logical breakdown
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-slate-950/60 border border-slate-900 p-4 rounded-xl text-xs leading-normal">
              <span className="text-[9px] uppercase font-bold text-slate-500 block mb-1">
                Your Quote
              </span>
              <span className="italic text-slate-300">
                "{selectedFallacy.quote}"
              </span>
            </div>

            <div>
              <span className="text-[9px] uppercase font-bold text-rose-400 block mb-1">
                Why it qualifies
              </span>

              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                {selectedFallacy.description}
              </p>
            </div>

            {fallacyLookup && fallacyLookup[selectedFallacy.type] ? (
              <div className="border-t border-slate-900 pt-4 space-y-3">
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block mb-1">
                    Generic Definition
                  </span>
                  <p className="text-slate-400 text-xs leading-relaxed">
                    {fallacyLookup[selectedFallacy.type].explanation}
                  </p>
                </div>

                <div className="bg-indigo-950/5 border border-indigo-950/20 p-4 rounded-xl text-xs">
                  <span className="text-[9px] uppercase font-bold text-indigo-400 block mb-1.5">
                    Concrete Example
                  </span>
                  <p className="text-slate-400 italic leading-normal">
                    "{fallacyLookup[selectedFallacy.type].example}"
                  </p>
                </div>
              </div>
            ) : (
              <div className="h-20 bg-slate-900/50 rounded-xl animate-pulse" />
            )}
          </div>

          <button
            onClick={() => setSelectedFallacy(null)}
            className="w-full mt-6 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-200 py-3 rounded-xl font-bold text-xs transition-colors"
          >
            Close Explainer
          </button>
        </div>
      </div>
    )}
  </div>
);
}