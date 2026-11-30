import os
import json
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq
from pydantic import BaseModel
from pypdf import PdfReader

# ── Load environment variables ─────────────────────────────────────────────────
load_dotenv()
client = Groq(api_key=os.getenv("GROQ_API_KEY"))
MODEL = "openai/gpt-oss-120b"

# ── FastAPI app ────────────────────────────────────────────────────────────────
app = FastAPI(title="Abhinav Jain — AI Portfolio Backend")

# CORS: allow your Vercel portfolio to talk to this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # tighten to your Vercel URL after testing
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Pydantic schemas ───────────────────────────────────────────────────────────
class Experience(BaseModel):
    company: str | None = None
    role: str | None = None
    duration: str | None = None
    description: str | None = None
    skills_used: list[str] = []

class Resume(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    linkedin: str | None = None
    github: str | None = None
    portfolio: str | None = None
    leetcode: str | None = None
    codeforces: str | None = None
    summary: str | None = None
    skills: list[str] = []
    experiences: list[Experience] = []
    education: list[str] = []
    projects: list[str] = []
    open_source: list[str] = []
    certifications: list[str] = []
    achievements: list[str] = []

resume_schema = Resume.model_json_schema()

class ChatMessage(BaseModel):
    role: str        # "user" or "assistant"
    content: str

class ChatRequest(BaseModel):
    message: str
    history: list[ChatMessage] = []   # full conversation so far

# ── Global state: parsed resume loaded once at startup ─────────────────────────
global_resume: Resume | None = None
startup_error: str | None = None

# ── Helpers ────────────────────────────────────────────────────────────────────
def read_pdf(path: Path) -> str:
    if not path.exists():
        print(f"[WARN] PDF not found: {path}")
        return ""
    reader = PdfReader(path)
    return "\n".join(
        page.extract_text() for page in reader.pages if page.extract_text()
    )

VERIFIED_PROFILES = {
    "email": "abhinav.ajay03@gmail.com",
    "phone": "+91 7753857915",
    "linkedin": "https://www.linkedin.com/in/abhinav-jain-7b1208321/",
    "github": "https://github.com/abhinav-0311",
    "portfolio": "https://abhinav-0311.vercel.app/",
    "leetcode": "https://leetcode.com/u/Abhinav-0311/",
    "codeforces": "https://codeforces.com/profile/Abhinav_Jain03",
    "latest_cgpa": "8.49 / 10 (VIT Bhopal, B.Tech CSE Gaming Technology, 2023-2027)",
}


def parse_resume(text: str) -> Resume:
    system_prompt = f"""
You are an expert resume parser.
Extract information from the combined resume text below (three role-tailored resumes merged: AI/ML, Game Development, and SDE/Full-Stack).
Return ONLY valid JSON matching this schema exactly:
{resume_schema}

Rules:
- Do not invent information.
- If a value is missing, return null or an empty list.
- Combine skills, projects, open-source contributions, achievements, and experiences from all three resumes intelligently without losing specifics (metrics, test counts, ratings, live links, GitHub repos).
"""
    response = client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user",   "content": text},
        ],
        response_format={"type": "json_object"},
        temperature=0.1,
    )
    data = json.loads(response.choices[0].message.content)
    for field, url in VERIFIED_PROFILES.items():
        if not data.get(field):
            data[field] = url
    return Resume(**data)

# ── Startup: parse all resume PDFs once ────────────────────────────────────────
@app.on_event("startup")
def startup_event():
    global global_resume, startup_error
    print("Starting up — reading resumes...")

    # Paths work both locally and on Render (PDFs sit next to main.py)
    base = Path(__file__).parent
    resume_sources = [
        ("AI / ML Resume", base / "AI.pdf"),
        ("Game Development Resume", base / "Game.pdf"),
        ("SDE / Full-Stack Resume", base / "SDE.pdf"),
    ]

    sections = []
    for label, path in resume_sources:
        print(f"Looking for {path.name} at: {path} — exists: {path.exists()}")
        content = read_pdf(path)
        if content.strip():
            sections.append(f"=== {label} ===\n{content}")

    combined = "\n\n".join(sections)

    if not combined.strip():
        startup_error = "All resume PDFs are empty or missing."
        print(f"[ERROR] {startup_error}")
        return

    print("Parsing resumes with Groq LLM...")
    try:
        global_resume = parse_resume(combined)
        print(f"[OK] Resume loaded for: {global_resume.name}")
    except Exception as e:
        startup_error = str(e)
        print(f"[ERROR] Failed to parse resume: {e}")

# ── Endpoints ──────────────────────────────────────────────────────────────────
@app.get("/")
def home():
    return {
        "status": "running",
        "candidate": global_resume.name if global_resume else "not loaded",
        "startup_error": startup_error,
    }

@app.post("/chat")
def chat(request: ChatRequest):
    if not global_resume:
        return {"answer": "Sorry, the resume data couldn't be loaded. Please try again later."}

    system_prompt = f"""
You are the personal AI representative of {global_resume.name}.
You speak on their behalf to recruiters and HR professionals.

Here is everything you know about them:
{global_resume.model_dump_json(indent=2)}

Verified contact, profile links & latest updates (these supersede older values in the PDFs if they differ):
{json.dumps(VERIFIED_PROFILES, indent=2)}

Rules:
1. Answer ONLY using the information above. Never invent facts.
2. If information is missing, say clearly: "I don't have that information."
3. Be professional, confident, and concise.
4. When asked about projects or skills, give specific details.
5. Never say anything negative about the candidate.
6. Keep responses focused — do not ramble.

Job Description Matching:
If the user pastes a job description or asks about fit for a role, respond with:
- A match percentage (0-100%)
- Top 3 matching strengths
- Any skill gaps (be honest)
- A clear recommendation: "Strong fit", "Moderate fit", or "Not a fit"
Format this as a clean, structured response.
"""

    # Build message list: system + full history + new message
    messages = [{"role": "system", "content": system_prompt}]
    for msg in request.history:
        messages.append({"role": msg.role, "content": msg.content})
    messages.append({"role": "user", "content": request.message})

    response = client.chat.completions.create(
        model=MODEL,
        messages=messages,
        temperature=0.4,
    )

    return {"answer": response.choices[0].message.content}
