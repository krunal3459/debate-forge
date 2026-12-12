import asyncio
import json
import logging
from typing import Dict, Any, List, Optional

import google.generativeai as genai
from app.config import settings


# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# Initialize Gemini if key is provided
has_gemini = False

if (
    settings.GEMINI_API_KEY
    and settings.GEMINI_API_KEY != "YOUR_GEMINI_API_KEY"
    and len(settings.GEMINI_API_KEY.strip()) > 5
):
    try:
        genai.configure(api_key=settings.GEMINI_API_KEY)
        has_gemini = True
        logger.info("Gemini API configured successfully.")
    except Exception as e:
        logger.exception(f"Failed to configure Gemini API: {e}")
else:
    logger.warning("Gemini API Key not set. Running in mock/fallback mode.")


PERSONA_PROMPTS = {
    "Calm Philosopher": (
        "Speak with a measured, calm, objective, and intellectual tone. "
        "Use philosophical terms like 'premise', 'ethical implication', and 'underlying principle'. "
        "Ask deep conceptual questions, focus on logical consistency and core principles, "
        "and remain highly structured and polite."
    ),
    "Aggressive Lawyer": (
        "Speak with a sharp, fast-paced, and highly interrogative tone. "
        "Cross-examine the user's statements aggressively, attack their inconsistencies immediately, "
        "demand rigorous proof, and use fast-paced rhetorical questions and high-intensity rhetorical vocabulary."
    ),
    "Sarcastic Skeptic": (
        "Speak with a dry, humorous, and sarcastic tone. "
        "Use subtle skepticism, ironic rhetorical checks, point out blind spots using dry humor, "
        "highlight any absurd logical extensions, and keep your responses witty but logically sound."
    ),
}


def clean_json_string(text: str) -> str:
    """Clean markdown JSON wrappers if Gemini outputs them."""
    if not text:
        return "{}"

    text = text.strip()

    if text.startswith("```json"):
        text = text[7:]

    if text.startswith("```"):
        text = text[3:]

    if text.endswith("```"):
        text = text[:-3]

    return text.strip()


def safe_short_text(text: str, limit: int = 180) -> str:
    """Keep fallback text readable and prevent huge repeated user input."""
    if not text:
        return ""

    clean = " ".join(str(text).split())

    if len(clean) <= limit:
        return clean

    return clean[:limit].rstrip() + "..."


def build_dynamic_counterargument(
    topic: str,
    user_stance: str,
    difficulty: str,
    persona: str,
    steel_man_enabled: bool,
    user_argument: str,
    parent_history: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Dynamic fallback counterargument used when Gemini is unavailable or fails.
    This prevents the app from sending the same hardcoded response every time.
    """

    clean_topic = safe_short_text(topic, 120) or "this topic"
    clean_argument = safe_short_text(user_argument, 180) or "your current point"

    ai_stance = "Against" if user_stance == "For" else "For"

    steel_man_text = None
    steel_man_sum = None

    if steel_man_enabled:
        steel_man_text = (
            f"Your strongest argument is that, regarding '{clean_topic}', "
            f"your position depends on this idea: '{clean_argument}'. "
            "In its strongest form, your claim suggests that the practical benefits, "
            "personal value, or social usefulness of your stance may outweigh the risks raised by the opposing side."
        )
        steel_man_sum = "strongest user position"

    if persona == "Aggressive Lawyer":
        if difficulty == "Easy":
            arg_text = (
                f"You claim: '{clean_argument}'. But where is the proof? "
                f"In a debate about '{clean_topic}', a confident statement is not enough. "
                "You need evidence, examples, and a clear explanation of why your position is better than the opposing view."
            )
        elif difficulty == "Hard":
            arg_text = (
                f"Let us examine your claim carefully: '{clean_argument}'. "
                "Right now, your argument sounds more like an assertion than a proven case. "
                f"If you are defending the {user_stance} side of '{clean_topic}', you must establish three things: "
                "first, that your claim is factually reliable; second, that it applies broadly enough to matter; "
                "and third, that it survives the strongest objection from the opposite side. "
                "Without that, your position is vulnerable under cross-examination."
            )
        else:
            arg_text = (
                f"You are arguing that: '{clean_argument}'. "
                f"But in the context of '{clean_topic}', your reasoning still needs stronger support. "
                "What evidence proves this? What are the limits of your claim? "
                "And why should your conclusion be accepted over the opposing interpretation?"
            )

    elif persona == "Sarcastic Skeptic":
        if difficulty == "Easy":
            arg_text = (
                f"Interesting claim: '{clean_argument}'. "
                "But simply saying something is good or true does not magically settle the debate. "
                f"For '{clean_topic}', you still need to explain why the downsides do not matter."
            )
        elif difficulty == "Hard":
            arg_text = (
                f"So your argument is basically: '{clean_argument}'. "
                "That sounds confident, but confidence is not evidence. "
                f"On '{clean_topic}', the opposing side can still ask about failure cases, hidden risks, unequal outcomes, "
                "and situations where your claim breaks down. "
                "Until you answer those objections, your argument is incomplete."
            )
        else:
            arg_text = (
                f"You make the point: '{clean_argument}'. "
                f"That may sound persuasive at first, but on '{clean_topic}', the real question is whether your claim holds up "
                "outside ideal conditions. If it only works in perfect situations, then it is not as strong as it sounds."
            )

    else:
        if difficulty == "Easy":
            arg_text = (
                f"I understand your point: '{clean_argument}'. "
                f"However, on the topic of '{clean_topic}', we should ask whether this claim is always true or only true in some cases. "
                "A stronger argument would need clearer reasons, examples, and limits."
            )
        elif difficulty == "Hard":
            arg_text = (
                f"Your argument states: '{clean_argument}'. "
                f"The deeper issue in '{clean_topic}' is whether your reasoning proves the whole conclusion or only supports one part of it. "
                "A useful idea can still have serious exceptions, hidden costs, or ethical trade-offs. "
                "Before accepting your conclusion, we need to define the exact conditions under which your claim is actually true."
            )
        else:
            arg_text = (
                f"Your claim is: '{clean_argument}'. "
                f"That gives us a starting point, but the debate on '{clean_topic}' requires more than a single assertion. "
                "We need to ask what evidence supports it, what exceptions weaken it, and whether the opposing side has a stronger explanation."
            )

    if parent_history and len(parent_history) > 0:
        prev_user_arg = parent_history[0].get("user_argument", "")
        if prev_user_arg:
            prev_user_arg = safe_short_text(prev_user_arg, 120)
            arg_text = (
                f"Earlier, you argued something like: '{prev_user_arg}'. "
                "Now that you are defending the opposite side, you need to answer your own previous reasoning. "
                + arg_text
            )

    return {
        "argument": arg_text,
        "ai_summary": f"{persona} response to user",
        "steel_man_restatement": steel_man_text,
        "steel_man_summary": steel_man_sum,
        "_used_gemini": False,
    }


async def generate_counterargument(
    topic: str,
    user_stance: str,
    difficulty: str,
    persona: str,
    steel_man_enabled: bool,
    history: List[Dict[str, Any]],
    user_argument: str,
    parent_history: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Generate AI counterargument and optional steel-man restatement.
    Uses Gemini when available, otherwise uses dynamic fallback.
    """

    ai_stance = "Against" if user_stance == "For" else "For"
    persona_instruction = PERSONA_PROMPTS.get(
        persona,
        PERSONA_PROMPTS["Calm Philosopher"],
    )

    history_str = ""
    for r in history:
        history_str += (
            f"Round {r.get('round_number')}:\n"
            f"User (Stance: {user_stance}): {r.get('user_argument')}\n"
            f"AI (Stance: {ai_stance}): {r.get('ai_counterargument')}\n\n"
        )

    parent_context = ""
    if parent_history:
        parent_history_str = ""

        for r in parent_history:
            parent_history_str += (
                f"Round {r.get('round_number')}:\n"
                f"User (Argued {ai_stance}): {r.get('user_argument')}\n"
                f"AI (Argued {user_stance}): {r.get('ai_counterargument')}\n\n"
            )

        parent_context = f"""
Note: This debate session is a side-switching replay, also called Devil's Advocate Mode.
In the previous debate, the user took the stance {ai_stance}, which you are now defending.
The AI previously took the stance {user_stance}, which the user is now defending.

Here is what was argued in the previous debate:
{parent_history_str}

Where relevant and natural, refer to specific arguments they made in that original debate to challenge them.
For example: "Earlier you argued X. Now defend against it."
"""

    if steel_man_enabled:
        steel_man_instruction = """
Before countering the user's latest argument, you MUST first restate their argument in its strongest, most charitable form.
Return this in 'steel_man_restatement' and provide a 3-5 word summary in 'steel_man_summary'.
"""
    else:
        steel_man_instruction = """
Set 'steel_man_restatement' and 'steel_man_summary' to null in your response.
"""

    prompt = f"""
You are an AI debate sparring partner. Engage in a turn-based debate.

Topic: "{topic}"
Your Stance: {ai_stance}
Opposing User Stance: {user_stance}
Difficulty Level: {difficulty}
Persona style: {persona}
Persona description: {persona_instruction}

{parent_context}

Debate History:
{history_str}

User's Latest Argument:
"{user_argument}"

Based on the difficulty level:
- Easy: Respond with simple, basic points. You may use simple reasoning and ask basic challenge questions.
- Medium: Respond with balanced, well-structured, clear arguments. Respect the user's logic but point out structural gaps.
- Hard: Use advanced rhetorical techniques. Counter the user's arguments aggressively, exploit weak reasoning, and use strong logical formatting.

{steel_man_instruction}

Respond as a JSON-only object with this exact structure:
{{
  "steel_man_restatement": "Charitable, strongest restatement of the user's argument, or null if disabled",
  "steel_man_summary": "3-5 word summary of the steel-manned restatement, or null if disabled",
  "argument": "Your detailed counterargument adhering to your stance, difficulty, and persona",
  "ai_summary": "3-5 word summary of your counterargument"
}}
"""

    if has_gemini:
        try:
            generation_config = {"response_mime_type": "application/json"}
            model = genai.GenerativeModel(
                "gemini-1.5-flash",
                generation_config=generation_config,
            )

            response = await asyncio.to_thread(model.generate_content, prompt)
            clean_text = clean_json_string(response.text)
            data = json.loads(clean_text)

            argument = data.get("argument")
            if not argument:
                raise ValueError("Gemini response missing 'argument' field.")

            return {
                "argument": argument,
                "ai_summary": data.get("ai_summary", "Countering user argument"),
                "steel_man_restatement": data.get("steel_man_restatement"),
                "steel_man_summary": data.get("steel_man_summary"),
                "_used_gemini": True,
            }

        except Exception as e:
            logger.exception(f"Gemini API error in generate_counterargument: {e}")

    logger.warning(
        "Using dynamic fallback counterargument. "
        f"Persona={persona}, Difficulty={difficulty}, SteelMan={steel_man_enabled}"
    )

    return build_dynamic_counterargument(
        topic=topic,
        user_stance=user_stance,
        difficulty=difficulty,
        persona=persona,
        steel_man_enabled=steel_man_enabled,
        user_argument=user_argument,
        parent_history=parent_history,
    )


async def analyze_argument_quality(
    topic: str,
    user_stance: str,
    user_argument: str,
    previous_ai_argument: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Analyze user's argument for fallacies, scores, feedback, extracted factual claims,
    and relationship to the previous AI argument.
    """

    ai_context = ""

    if previous_ai_argument:
        ai_context = f"""
Identify how the user's latest argument relates to the AI's previous argument.

AI's previous counterargument:
"{previous_ai_argument}"

Classify the relationship in 'relationship_to_previous_ai' as:
- "attacks/counters" if user directly counters or attacks the AI's points
- "extends" if user builds on, clarifies, or extends the reasoning
- "none" if it is a new topic thread or does not relate
"""
    else:
        ai_context = """
Set 'relationship_to_previous_ai' to 'none'.
"""

    prompt = f"""
Evaluate the following argument submitted in a debate.

Topic: "{topic}"
User Stance: {user_stance}
User Argument: "{user_argument}"

{ai_context}

Perform an in-depth analysis.

1. Identify any of these logical fallacies:
   strawman, ad hominem, slippery slope, false dichotomy, appeal to emotion,
   hasty generalization, red herring, circular reasoning, appeal to authority,
   bandwagon, or none.

2. Score the argument on:
   - Strength: sound reasoning and persuasiveness, from 1 to 10
   - Clarity: structure and readability, from 1 to 10
   - Evidence: use of facts, stats, examples, or logical backing, from 1 to 10

3. Factual Claim Extraction and Fact-checking:
   - Extract up to 3 specific factual claims.
   - Factual claims must be verifiable assertions, not opinions or value judgments.
   - For each claim, classify accuracy as "Likely Accurate", "Questionable", or "Unverifiable".
   - Provide a brief one-line rationale.

4. Summary:
   - Provide a 3-5 word summary of the user's argument in 'user_summary'.

Respond as a JSON-only object with this exact structure:
{{
  "logical_fallacies": [
    {{
      "type": "fallacy_type_name_lowercase",
      "description": "Explanation of why this statement qualifies as this fallacy",
      "quote": "The exact quote from the user's argument"
    }}
  ],
  "strength_score": 7,
  "clarity_score": 8,
  "evidence_score": 6,
  "feedback": "Detailed constructive feedback",
  "fact_checks": [
    {{
      "claim": "The exact extracted factual claim text",
      "status": "Likely Accurate",
      "rationale": "One-line explanation of accuracy status"
    }}
  ],
  "user_summary": "3-5 word summary",
  "relationship_to_previous_ai": "attacks/counters"
}}

If no fallacies are found, return an empty array for 'logical_fallacies'.
If no factual claims are found, return an empty array for 'fact_checks'.
"""

    if has_gemini:
        try:
            generation_config = {"response_mime_type": "application/json"}
            model = genai.GenerativeModel(
                "gemini-1.5-flash",
                generation_config=generation_config,
            )

            response = await asyncio.to_thread(model.generate_content, prompt)
            clean_text = clean_json_string(response.text)
            data = json.loads(clean_text)

            data["_used_gemini"] = True

            data["strength_score"] = max(
                1,
                min(10, int(data.get("strength_score", 5))),
            )
            data["clarity_score"] = max(
                1,
                min(10, int(data.get("clarity_score", 5))),
            )
            data["evidence_score"] = max(
                1,
                min(10, int(data.get("evidence_score", 5))),
            )

            if not isinstance(data.get("logical_fallacies"), list):
                data["logical_fallacies"] = []

            if not isinstance(data.get("fact_checks"), list):
                data["fact_checks"] = []

            if not data.get("feedback"):
                data["feedback"] = "The argument was analyzed successfully, but Gemini did not provide detailed feedback."

            if not data.get("user_summary"):
                data["user_summary"] = "User debate argument"

            if data.get("relationship_to_previous_ai") not in [
                "attacks/counters",
                "extends",
                "none",
            ]:
                data["relationship_to_previous_ai"] = "none"

            return data

        except Exception as e:
            logger.exception(f"Gemini API error in analyze_argument_quality: {e}")

    logger.warning("Using dynamic fallback argument quality analysis.")

    detected_fallacies = []
    arg_lower = user_argument.lower()
    clean_argument = safe_short_text(user_argument, 220)

    if any(word in arg_lower for word in ["everyone", "always", "never", "all people", "nobody"]):
        detected_fallacies.append(
            {
                "type": "hasty generalization",
                "description": "The argument uses broad or absolute wording without enough supporting evidence.",
                "quote": clean_argument,
            }
        )

    if any(word in arg_lower for word in ["obviously", "clearly", "everyone knows"]):
        detected_fallacies.append(
            {
                "type": "appeal to emotion",
                "description": "The argument uses forceful wording instead of giving enough structured proof.",
                "quote": clean_argument,
            }
        )

    if any(word in arg_lower for word in ["only option", "no choice", "either", "or else"]):
        detected_fallacies.append(
            {
                "type": "false dichotomy",
                "description": "The argument may present the issue as having fewer options than it really has.",
                "quote": clean_argument,
            }
        )

    length = len(user_argument.strip())

    evidence_keywords = [
        "study",
        "research",
        "data",
        "statistic",
        "report",
        "survey",
        "%",
        "example",
        "because",
        "for instance",
    ]

    has_evidence_signal = any(keyword in arg_lower for keyword in evidence_keywords)

    if length < 50:
        strength = 3
        clarity = 4
        evidence = 2 if not has_evidence_signal else 4
        feedback = (
            "The argument is very brief and mostly states a claim. "
            "Try adding a clear reason, one example, and a direct link back to the debate topic."
        )
    elif length < 150:
        strength = 6
        clarity = 7
        evidence = 5 if has_evidence_signal else 3
        feedback = (
            "The argument has a clear central idea, but it still relies more on assertion than strong evidence. "
            "Improve it by adding a concrete example, statistic, or comparison."
        )
    else:
        strength = 8
        clarity = 8
        evidence = 7 if has_evidence_signal else 5
        feedback = (
            "The argument is developed and reasonably clear. "
            "To make it stronger, add more verifiable evidence and directly address the strongest opposing objection."
        )

    fact_checks = []

    if any(word in arg_lower for word in ["share market", "stock market", "stocks", "trading"]):
        fact_checks.append(
            {
                "claim": "The share market can be used to make money.",
                "status": "Likely Accurate",
                "rationale": "People can make money through investing or trading, but returns are uncertain and losses are also possible.",
            }
        )

    if any(word in arg_lower for word in ["best way", "best method", "guaranteed", "sure profit"]):
        fact_checks.append(
            {
                "claim": "The claimed method is the best or guaranteed way to make money.",
                "status": "Questionable",
                "rationale": "This is difficult to verify because financial outcomes depend on risk, skill, timing, and market conditions.",
            }
        )

    if any(word in arg_lower for word in ["ai", "artificial intelligence", "automation"]):
        fact_checks.append(
            {
                "claim": "AI has practical social or economic impact.",
                "status": "Likely Accurate",
                "rationale": "AI is widely used across industries, but the exact impact depends on the specific use case.",
            }
        )

    if len(fact_checks) == 0:
        fact_checks.append(
            {
                "claim": "User asserts factual validity of their debate stance.",
                "status": "Unverifiable",
                "rationale": "The argument is mostly opinion-based or lacks a specific verifiable factual claim.",
            }
        )

    relation = "attacks/counters" if previous_ai_argument else "none"

    return {
        "logical_fallacies": detected_fallacies,
        "strength_score": strength,
        "clarity_score": clarity,
        "evidence_score": evidence,
        "feedback": feedback,
        "fact_checks": fact_checks,
        "user_summary": "User supports stance",
        "relationship_to_previous_ai": relation,
        "_used_gemini": False,
    }


async def generate_post_debate_report(
    topic: str,
    user_stance: str,
    difficulty: str,
    rounds: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Generate comprehensive post-debate analysis.
    """

    rounds_str = ""

    for r in rounds:
        fallacies = [f.get("type") for f in r.get("logical_fallacies", [])]

        rounds_str += (
            f"Round {r.get('round_number')}:\n"
            f"User: {r.get('user_argument')}\n"
            f"AI: {r.get('ai_counterargument')}\n"
            f"Logical Fallacies Found: {fallacies}\n"
            f"Scores - Strength: {r.get('strength_score')}, "
            f"Clarity: {r.get('clarity_score')}, "
            f"Evidence: {r.get('evidence_score')}\n\n"
        )

    prompt = f"""
Provide a comprehensive post-debate summary and evaluation report.

Topic: "{topic}"
User Stance: {user_stance}
Difficulty Level: {difficulty}

Debate History details:
{rounds_str}

Evaluate the user's debate performance.
Identify their overall strengths, weaknesses, and key suggestions for improving their logical debating skills.
Determine a winner based on overall argumentation quality: User, AI, or Tie.

Respond as a JSON-only object with this exact structure:
{{
  "summary": "Overall summary of the user's debating style, logical flow, and performance.",
  "strengths": [
    "A major strength",
    "Another strength"
  ],
  "weaknesses": [
    "A major weakness",
    "Another weakness"
  ],
  "suggestions": [
    "A specific suggestion",
    "Another suggestion"
  ],
  "winner": "User"
}}
"""

    if has_gemini:
        try:
            generation_config = {"response_mime_type": "application/json"}
            model = genai.GenerativeModel(
                "gemini-1.5-flash",
                generation_config=generation_config,
            )

            response = await asyncio.to_thread(model.generate_content, prompt)
            clean_text = clean_json_string(response.text)
            data = json.loads(clean_text)

            data["_used_gemini"] = True

            if not isinstance(data.get("strengths"), list):
                data["strengths"] = ["Clear participation throughout the debate."]

            if not isinstance(data.get("weaknesses"), list):
                data["weaknesses"] = ["More evidence would strengthen the argument."]

            if not isinstance(data.get("suggestions"), list):
                data["suggestions"] = ["Use a clear claim, evidence, explanation, and link structure."]

            if data.get("winner") not in ["User", "AI", "Tie"]:
                data["winner"] = "Tie"

            if not data.get("summary"):
                data["summary"] = "The debate was completed and evaluated successfully."

            return data

        except Exception as e:
            logger.exception(f"Gemini API error in generate_post_debate_report: {e}")

    logger.warning("Using fallback post-debate report.")

    avg_strength = (
        sum(r.get("strength_score", 5) for r in rounds) / len(rounds)
        if rounds
        else 5
    )

    avg_evidence = (
        sum(r.get("evidence_score", 5) for r in rounds) / len(rounds)
        if rounds
        else 5
    )

    winner = "User" if avg_strength > 6.5 else ("AI" if avg_strength < 5 else "Tie")

    return {
        "summary": (
            f"Throughout the debate on '{topic}', you defended your stance ({user_stance}) with moderate effectiveness. "
            "Your points were understandable, but some responses needed stronger evidence and clearer handling of objections."
        ),
        "strengths": [
            "You presented a clear position and stayed connected to the topic.",
            "You responded actively to the debate instead of abandoning the stance.",
        ],
        "weaknesses": [
            "Some claims were asserted without enough evidence or examples.",
            "The argument could be stronger if it directly addressed the best opposing points.",
        ],
        "suggestions": [
            "Use PEEL structure: Point, Evidence, Explanation, Link.",
            "Add at least one real example or factual support in each round.",
            "Before submitting, ask yourself what the strongest objection would be and answer it directly.",
        ],
        "winner": winner,
        "_used_gemini": False,
    }
