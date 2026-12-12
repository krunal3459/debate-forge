import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from "recharts";
import { Award, ShieldAlert, TrendingUp, Sparkles, MessageSquare } from "lucide-react";
import { useDebateStore } from "../store/store";

export default function Dashboard() {
  const { dashboardData, fetchDashboard, isLoading } = useDebateStore();
  const navigate = useNavigate();

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (isLoading && !dashboardData) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-8 animate-pulse">
        <div className="h-20 bg-slate-900/50 rounded-2xl border border-slate-800" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-28 bg-slate-900/50 rounded-2xl border border-slate-800" />
          <div className="h-28 bg-slate-900/50 rounded-2xl border border-slate-800" />
          <div className="h-28 bg-slate-900/50 rounded-2xl border border-slate-800" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-slate-900/50 rounded-2xl border border-slate-800" />
          <div className="h-80 bg-slate-900/50 rounded-2xl border border-slate-800" />
        </div>
      </div>
    );
  }

  // Handle empty dashboard state
  const hasData = dashboardData && dashboardData.total_debates > 0;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight mb-2">Performance Dashboard</h1>
          <p className="text-slate-400 text-sm">Analyze your rhetorical statistics and logical fallacies over time</p>
        </div>
        <button
          onClick={() => navigate("/debate")}
          className="gradient-bg px-5 py-3 rounded-xl font-bold text-sm shadow-lg shadow-indigo-950/20 hover:opacity-95 transition-opacity"
        >
          Enter Sparring Arena
        </button>
      </div>

      {!hasData ? (
        <div className="glass-panel text-center py-20 rounded-3xl border border-slate-800 max-w-xl mx-auto mt-12">
          <TrendingUp className="w-14 h-14 text-indigo-500 mx-auto mb-4 animate-bounce" />
          <h3 className="text-xl font-bold text-slate-200 mb-2">Awaiting Debate Metrics</h3>
          <p className="text-slate-500 text-sm max-w-sm mx-auto mb-8">
            Complete a debate session to unlock logical quality progress tracking, fallacy visualisations, and skill analytics.
          </p>
          <button
            onClick={() => navigate("/debate")}
            className="gradient-bg hover:opacity-95 text-white font-bold text-sm px-6 py-3.5 rounded-xl shadow-lg transition-all"
          >
            Start Sparring Session
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Metric 1 */}
            <div className="glass-card p-6 flex items-center space-x-4">
              <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500">Total Spars</span>
                <h3 className="text-2xl font-black text-white mt-0.5">{dashboardData.total_debates}</h3>
              </div>
            </div>

            {/* Metric 2 */}
            <div className="glass-card p-6 flex items-center space-x-4">
              <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500">Avg Strength</span>
                <h3 className="text-2xl font-black text-white mt-0.5">{dashboardData.average_strength} / 10</h3>
              </div>
            </div>

            {/* Metric 3 */}
            <div className="glass-card p-6 flex items-center space-x-4">
              <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500">Avg Clarity</span>
                <h3 className="text-2xl font-black text-white mt-0.5">{dashboardData.average_clarity} / 10</h3>
              </div>
            </div>

            {/* Metric 4 */}
            <div className="glass-card p-6 flex items-center space-x-4">
              <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500">Total Fallacies</span>
                <h3 className="text-2xl font-black text-white mt-0.5">
                  {dashboardData.fallacies.reduce((sum, item) => sum + item.count, 0)}
                </h3>
              </div>
            </div>
          </div>

          {/* Visualisations Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Score History Line Chart */}
            <div className="glass-card p-6 flex flex-col justify-between min-h-[350px]">
              <div>
                <h3 className="text-lg font-extrabold text-slate-200 mb-1">Argument Quality Progression</h3>
                <p className="text-xs text-slate-500 mb-6">Scores mapped chronologically across completed sessions</p>
              </div>
              <div className="w-full h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dashboardData.score_history} margin={{ left: -20, right: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="date" stroke="#64748b" style={{ fontSize: 10 }} />
                    <YAxis domain={[0, 10]} stroke="#64748b" style={{ fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155" }}
                      labelStyle={{ color: "#94a3b8", fontWeight: "bold" }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                    <Line type="monotone" dataKey="strength" name="Strength" stroke="#6366f1" strokeWidth={3} activeDot={{ r: 6 }} />
                    <Line type="monotone" dataKey="clarity" name="Clarity" stroke="#a855f7" strokeWidth={3} />
                    <Line type="monotone" dataKey="evidence" name="Evidence" stroke="#f59e0b" strokeWidth={3} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Fallacy Tracker Bar Chart */}
            <div className="glass-card p-6 flex flex-col justify-between min-h-[350px]">
              <div>
                <h3 className="text-lg font-extrabold text-slate-200 mb-1">Fallacy Frequency Tracker</h3>
                <p className="text-xs text-slate-500 mb-6">Volume of specific logical flaws flagged in your arguments</p>
              </div>
              {dashboardData.fallacies.length > 0 ? (
                <div className="w-full h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboardData.fallacies} margin={{ left: -20, right: 10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="fallacy" stroke="#64748b" style={{ fontSize: 10 }} />
                      <YAxis stroke="#64748b" style={{ fontSize: 10 }} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155" }}
                        labelStyle={{ color: "#94a3b8", fontWeight: "bold" }}
                      />
                      <Bar dataKey="count" name="Frequency" fill="#ec4899" radius={[8, 8, 0, 0]} barSize={35} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-64 text-slate-500 text-sm">
                  <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1.5 rounded-xl text-xs font-semibold mb-2">
                    Clean Record
                  </span>
                  No logical fallacies detected in your arguments yet!
                </div>
              )}
            </div>

            {/* Radar Radar Balance Chart */}
            <div className="glass-card p-6 flex flex-col justify-between min-h-[380px] lg:col-span-2 max-w-2xl mx-auto w-full">
              <div>
                <h3 className="text-lg font-extrabold text-slate-200 mb-1">Core Capability Balance</h3>
                <p className="text-xs text-slate-500 mb-6">Distribution and balance across debate criteria</p>
              </div>
              <div className="w-full h-72 flex justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="75%" data={dashboardData.radar_data}>
                    <PolarGrid stroke="#334155" />
                    <PolarAngleAxis dataKey="subject" stroke="#94a3b8" style={{ fontSize: 12, fontWeight: "semibold" }} />
                    <PolarRadiusAxis angle={30} domain={[0, 10]} stroke="#475569" style={{ fontSize: 9 }} />
                    <Radar
                      name="Averages"
                      dataKey="value"
                      stroke="#818cf8"
                      fill="#6366f1"
                      fillOpacity={0.25}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
