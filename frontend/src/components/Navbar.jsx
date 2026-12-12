import React from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { MessageSquare, LayoutDashboard, History, LogOut, Flame } from "lucide-react";
import { useAuthStore } from "../store/store";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isActive = (path) => {
    return location.pathname === path ? "text-indigo-400 bg-slate-900/80 border border-slate-800" : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/30";
  };

  return (
    <nav className="sticky top-0 z-50 glass-panel border-b border-slate-900 px-6 py-4 flex items-center justify-between">
      {/* Brand Logo */}
      <Link to="/" className="flex items-center space-x-2 group">
        <div className="gradient-bg p-2 rounded-xl shadow-md group-hover:scale-105 transition-transform duration-200">
          <Flame className="w-5 h-5" />
        </div>
        <span className="text-xl font-black tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
          Debate<span className="text-indigo-500 font-medium">Forge</span>
        </span>
      </Link>

      {/* Navigation Links */}
      {isAuthenticated && (
        <div className="hidden md:flex items-center space-x-2">
          <Link
            to="/debate"
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${isActive("/debate")}`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Sparring Arena</span>
          </Link>
          <Link
            to="/dashboard"
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${isActive("/dashboard")}`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
          <Link
            to="/history"
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${isActive("/history")}`}
          >
            <History className="w-4 h-4" />
            <span>Debate History</span>
          </Link>
        </div>
      )}

      {/* Auth Actions */}
      <div className="flex items-center space-x-4">
        {isAuthenticated ? (
          <div className="flex items-center space-x-4">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-semibold text-slate-200">{user?.username}</span>
              <span className="text-xs text-slate-500">{user?.email}</span>
            </div>
            <div className="w-8 h-8 rounded-full gradient-bg flex items-center justify-center font-bold text-sm text-white select-none">
              {user?.username?.charAt(0).toUpperCase()}
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center space-x-2 bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-900/30 hover:bg-rose-950/20 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-200"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center space-x-3">
            <Link
              to="/login"
              className="text-slate-300 hover:text-white px-4 py-2 rounded-xl text-sm font-medium transition-all duration-150"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="gradient-bg hover:opacity-95 text-white shadow-lg shadow-indigo-950/20 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150"
            >
              Get Started
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}
