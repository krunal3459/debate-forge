# DebateForge — AI Debate Sparring Partner

DebateForge is a full-stack web application designed to help users train and master their rhetoric, reasoning, and debating skills. Users select categories and stances, engage in turn-based sparring against an AI partner customized for difficulty, and receive real-time fallacy analysis and quality grades powered by the Google Gemini API.

---

## 🏗️ Architecture & Features

### 1. Topic & Stance Selectors
- Users pick or input a debate topic.
- Suggestions categorized by **Politics**, **Ethics**, **Tech**, **Society**, and **Science**.
- Opposing stance automatically assigned to the AI partner.

### 2. Tailored AI Difficulty Levels
- **Easy**: Simplistic arguments with simulated common logical flaws (e.g. ad hominem, appeal to emotion).
- **Medium**: Clear, balanced counterarguments mapping structural flaws.
- **Hard**: Advanced rhetoric, aggressive countering of user logic, and exploitation of reasoning gaps.

### 3. Argument Quality Analysis (Google Gemini API)
- Real-time evaluations on every submitted argument.
- Analyzes and tracks logical fallacies (strawman, slippery slope, false dichotomy, circular reasoning, etc.).
- Grades arguments on **Strength (1-10)**, **Clarity (1-10)**, and **Evidence Usage (1-10)**.
- Returns constructive feedback for improvement.

### 4. Rate-Limiting Security
- To manage API costs, real Gemini usage is limited to **20 underlying Gemini API calls per hour**. A normal debate turn uses 2 Gemini calls; the final turn uses 3 because it also generates the post-debate report. Mock/fallback responses do not consume quota.
- Implemented using an persistent database log to track timestamps across container lifecycles.

### 5. Fallacy Tracker Dashboard
- **Fallacy Frequency**: Bar chart (using Recharts) representing types of fallacies flagged.
- **Score Progression**: Line chart tracing score changes over sessions.
- **Balance Profile**: Radar chart comparing average strength, clarity, and evidence scores.

---

## 🛠️ Tech Stack

- **Backend**: FastAPI (Python), async SQLAlchemy (v2.0), SQLite for dev, python-jose, passlib (bcrypt)
- **Frontend**: React, Vite, TailwindCSS (glassmorphism/dark theme), Zustand (state management), Recharts, Lucide Icons
- **AI Integration**: Google Gemini API (`gemini-1.5-flash` model with structured JSON schema outputs).
  - *Mock Fallback Mode*: Automatically activates if no API key is provided, returning simulated feedback so you can test all features out-of-the-box.

---

## 🚀 Setup Instructions

### Prerequisites
- Python 3.10+
- Node.js 18+

### Backend Setup
1. Navigate to the `backend/` directory:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   # On Windows (PowerShell):
   .\venv\Scripts\Activate.ps1
   # On macOS/Linux:
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure environment variables. Rename `.env.example` to `.env` and configure:
   - `GEMINI_API_KEY`: Set this to your Google Gemini API key. If left as `YOUR_GEMINI_API_KEY`, the backend automatically falls back to simulated mock data.
5. Launch the FastAPI server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   API docs will be available at [http://localhost:8000/docs](http://localhost:8000/docs).

### Frontend Setup
1. Navigate to the `frontend/` directory:
   ```bash
   cd ../frontend
   ```
2. Install node packages:
   ```bash
   npm install
   ```
3. Start the Vite dev server:
   ```bash
   npm run dev
   ```
4. Access the web interface at [http://localhost:5173](http://localhost:5173).

---

## 🧪 Integration Testing

We provide a self-contained integration test script to verify full backend functionality without launching external servers:
```bash
cd backend
# Execute in active virtualenv
python test_backend.py
```
This test covers registration, login, profile queries, debate creation, 5-round turn-based argument flows, auto-completion, reports, and dashboard aggregation.
