# DebateForge — AI Debate Sparring Partner

DebateForge is a full-stack web application that helps users train their rhetoric, reasoning, and debating skills. Users pick a topic and a stance, spar turn by turn against an AI partner set to a chosen difficulty, and receive real-time fallacy analysis and quality grades powered by the Google Gemini API.

## Features

### 1. Topic and Stance Selection
- Pick a suggested topic or enter your own.
- Suggestions are grouped into Politics, Ethics, Tech, Society, and Science.
- The opposing stance is assigned to the AI partner automatically.

### 2. Adjustable AI Difficulty
- **Easy:** simple arguments that include common logical flaws (for example ad hominem or appeal to emotion).
- **Medium:** clear, balanced counterarguments that point out structural flaws.
- **Hard:** advanced rhetoric that aggressively counters your logic and exploits gaps in your reasoning.

### 3. AI Personas
- Choose the opponent's style: **Calm Philosopher**, **Aggressive Lawyer**, or **Sarcastic Skeptic**.

### 4. Steel Man Mode
- An optional toggle. Before the AI counters you, it restates your argument in its strongest, most charitable form, with a short summary, so you can see what your best case looks like.

### 5. Argument Quality Analysis (Google Gemini API)
- Every submitted argument is evaluated in real time.
- Detects and tracks logical fallacies such as strawman, slippery slope, false dichotomy, and circular reasoning.
- Grades each argument on **Strength**, **Clarity**, and **Evidence Usage** (1–10 each).
- Returns constructive feedback on how to improve.

### 6. API Usage Limits
- To control API costs, real Gemini usage is limited to **20 Gemini API calls per hour**.
- A normal debate turn uses 2 Gemini calls; the final turn uses 3, because it also generates the post-debate report.
- Mock/fallback responses do not count toward the quota.
- Call timestamps are stored in a persistent database log, so the limit survives server restarts.

### 7. Fallacy Tracker Dashboard
- **Fallacy Frequency:** bar chart (Recharts) of the types of fallacies flagged.
- **Score Progression:** line chart of how your scores change across sessions.
- **Balance Profile:** radar chart comparing your average strength, clarity, and evidence scores.

### 8. Interactive Argument Graph (D3.js)
- Each debate is visualized as an interactive graph of rounds, showing how your arguments and the AI's counterarguments connect. Click a node to inspect it.

### 9. Devil's Advocate Replay
- Replay any finished debate with the sides switched: you now defend the stance the AI held, and the AI defends yours.
- The AI remembers the original debate and can quote your earlier arguments back at you ("Earlier you argued X. Now defend against it.").

## Tech Stack

| Layer | Technologies |
|-------|--------------|
| Backend | FastAPI (Python), async SQLAlchemy 2.0, SQLite (development), python-jose, passlib (bcrypt) |
| Frontend | React, Vite, TailwindCSS (dark glassmorphism theme), Zustand, D3.js, Recharts, Lucide Icons |
| AI | Google Gemini API with structured JSON schema outputs |

**Mock fallback mode:** if no API key is provided, the backend automatically returns simulated feedback, so you can try every feature without a key.

## Setup

### Prerequisites
- Python 3.10+
- Node.js 18+

### Backend

1. Go to the `backend/` directory:

   ```bash
   cd backend
   ```

2. Create and activate a virtual environment:

   ```bash
   python -m venv venv
   # Windows (PowerShell):
   .\venv\Scripts\Activate.ps1
   # macOS/Linux:
   source venv/bin/activate
   ```

3. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

4. Configure environment variables. Copy `.env.example` to `.env` and set:
   - `GEMINI_API_KEY`: your Google Gemini API key. If it is left as `YOUR_GEMINI_API_KEY`, the backend falls back to simulated mock data.
   - `JWT_SECRET`: required in production. In development, a temporary secret is generated automatically on startup. Use a long random value in production.

5. Start the FastAPI server:

   ```bash
   uvicorn app.main:app --reload --port 8000
   ```

   API docs are available at http://localhost:8000/docs.

### Frontend

1. Go to the `frontend/` directory:

   ```bash
   cd ../frontend
   ```

2. Install packages:

   ```bash
   npm install
   ```

3. Start the Vite dev server:

   ```bash
   npm run dev
   ```

4. Open http://localhost:5173.

## Testing

A self-contained integration test script verifies the full backend without starting any external servers:

```bash
cd backend
# run inside the activated virtual environment
python test_backend.py
```

It covers registration, login, profile queries, debate creation, a 5-round turn-based debate, auto-completion, report generation, and dashboard aggregation.

## Security Notes

- Secrets are read from environment variables; `.env` files and local databases are excluded from version control.
- The backend refuses to start in production without a `JWT_SECRET`.

## Author

Built by [Krunal](https://github.com/krunal3459).
