import { create } from "zustand";
import api from "../api";

export const useAuthStore = create((set, get) => ({
  user: null,
  token: localStorage.getItem("token") || null,
  isAuthenticated: !!localStorage.getItem("token"),
  isLoading: false,
  error: null,

  register: async (username, email, password) => {
    set({ isLoading: true, error: null });
    try {
      await api.post("/api/auth/register", { username, email, password });
      set({ isLoading: false });
      // Automate login
      return await get().login(username, password);
    } catch (err) {
      const msg = err.response?.data?.detail || "Registration failed. Please try again.";
      set({ error: msg, isLoading: false });
      return false;
    }
  },

  login: async (usernameOrEmail, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.post("/api/auth/login", {
        username_or_email: usernameOrEmail,
        password: password,
      });
      const token = res.data.access_token;
      localStorage.setItem("token", token);
      set({ token, isAuthenticated: true });
      await get().fetchUser();
      set({ isLoading: false });
      return true;
    } catch (err) {
      const msg = err.response?.data?.detail || "Login failed. Check your credentials.";
      set({ error: msg, isLoading: false });
      return false;
    }
  },

  logout: () => {
    localStorage.removeItem("token");
    set({ user: null, token: null, isAuthenticated: false, error: null });
  },

  fetchUser: async () => {
    if (!get().token) return;
    try {
      const res = await api.get("/api/auth/me");
      set({ user: res.data, isAuthenticated: true });
    } catch (err) {
      get().logout();
    }
  },
}));

export const useDebateStore = create((set, get) => ({
  debates: [],
  activeDebate: null,
  dashboardData: null,
  fallacyLookup: null,
  isLoading: false,
  isSparring: false,
  error: null,

  fetchDebates: async () => {
    set({ isLoading: true });
    try {
      const res = await api.get("/api/debates");
      set({ debates: res.data, isLoading: false });
    } catch (err) {
      set({ error: "Failed to load debates history.", isLoading: false });
    }
  },

  fetchDebateDetails: async (id) => {
    set({ isLoading: true });
    try {
      const res = await api.get(`/api/debates/${id}`);
      set({ activeDebate: res.data, isLoading: false });
      return res.data;
    } catch (err) {
      set({ error: "Failed to load debate details.", isLoading: false });
      return null;
    }
  },

  startDebate: async (topic, category, userStance, difficulty, persona, steelManEnabled) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.post("/api/debates", {
        topic,
        category,
        user_stance: userStance,
        difficulty,
        persona,
        steel_man_enabled: steelManEnabled,
      });
      set({ activeDebate: res.data, isLoading: false });
      return res.data.id;
    } catch (err) {
      const msg = err.response?.data?.detail || "Failed to start debate.";
      set({ error: msg, isLoading: false });
      return null;
    }
  },

  createReplay: async (debateId) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.post(`/api/debates/${debateId}/replay`);
      set({ activeDebate: res.data, isLoading: false });
      return res.data.id;
    } catch (err) {
      const msg = err.response?.data?.detail || "Failed to initiate Devil's Advocate side-switching replay.";
      set({ error: msg, isLoading: false });
      return null;
    }
  },

  fetchFallacyLookup: async () => {
    if (get().fallacyLookup) return;
    try {
      const res = await api.get("/api/debates/fallacies/lookup");
      set({ fallacyLookup: res.data });
    } catch (err) {
      console.error("Failed to load fallacy lookup database:", err);
    }
  },

  submitArgument: async (argument) => {
    const debate = get().activeDebate;
    if (!debate) return;
    set({ isSparring: true, error: null });
    try {
      const res = await api.post(`/api/debates/${debate.id}/argue`, {
        user_argument: argument,
      });
      
      // Fetch fresh debate details to include updated rounds and potential report
      const updatedDebate = await get().fetchDebateDetails(debate.id);
      set({ isSparring: false });
      return updatedDebate;
    } catch (err) {
      const msg = err.response?.data?.detail || "Failed to submit argument.";
      set({ error: msg, isSparring: false });
      return null;
    }
  },

  finishDebate: async () => {
    const debate = get().activeDebate;
    if (!debate) return;
    set({ isLoading: true });
    try {
      const res = await api.post(`/api/debates/${debate.id}/finish`);
      set({ activeDebate: res.data, isLoading: false });
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || "Failed to finish debate.";
      set({ error: msg, isLoading: false });
      return null;
    }
  },

  fetchDashboard: async () => {
    set({ isLoading: true });
    try {
      const res = await api.get("/api/dashboard/summary");
      set({ dashboardData: res.data, isLoading: false });
    } catch (err) {
      set({ error: "Failed to load dashboard statistics.", isLoading: false });
    }
  },
}));
