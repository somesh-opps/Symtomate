from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import ollama
import uvicorn
import base64
import os
import re
import requests

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Greeting detection patterns
GREETING_PATTERNS = [
    r'\b(hi|hello|hey|greetings|howdy)\b',
    r'\bhow are you\b',
    r'\bhow are you doing\b',
    r'\bwhat\'s up\b',
    r'\bwhat is up\b',
    r'\bgood morning\b',
    r'\bgood afternoon\b',
    r'\bgood evening\b',
    r'\bgood night\b',
]

GREETING_RESPONSES = [
    "Hi there! I'm Symtomate, your health assistant. How are you feeling today?",
    "Hello! I'm here to help you understand your symptoms. What's going on?",
    "Hey! Tell me about how you're feeling and I'll help you figure out next steps.",
    "Hi! How can I assist you with your health today?",
    "Hello! What symptoms are you experiencing?",
]

# Goodbye detection patterns
GOODBYE_PATTERNS = [
    r'\b(bye|goodbye|see you|take care|farewell)\b',
    r'\b(thanks|thank you|appreciated)\s*(a lot)?\b',
    r'\bgotta go\b',
    r'\bhave to go\b',
    r'\bsee you (later|soon)\b',
    r'\btalk soon\b',
]

GOODBYE_RESPONSES = [
    "Take care! Feel free to come back anytime you need guidance. Stay healthy!",
    "Goodbye! Remember to take care of yourself and don't hesitate to reach out if you need help.",
    "See you soon! Hope you feel better. Take care!",
    "Bye! Wishing you good health. Come back anytime!",
    "Thanks for chatting! Take care of yourself and stay well!",
]

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
LLAVA_MODEL = os.getenv("LLAVA_MODEL", "llava")
LLAMA_TRIAGE_MODEL = os.getenv("LLAMA_TRIAGE_MODEL", "llama3.1")
OLLAMA_TIMEOUT_SECONDS = int(os.getenv("OLLAMA_TIMEOUT_SECONDS", "180"))

LLAVA_IMAGE_REPORT_PROMPT = (
    "You are a medical image analyst. Inspect the uploaded image and write a concise report. "
    "Include visible findings, likely concern or differential, important uncertainties, "
    "and whether image quality limits confidence. Do not make a final triage decision or give treatment advice. "
    "If the image does not show a medical concern, say so plainly."
)

LLAMA_TRIAGE_SYSTEM_PROMPT = (
    "You are a cautious medical triage assistant. Use the image report and any user context to make the final triage decision. "
    "Output exactly in this format:\n"
    "Decision: <Emergency|Urgent|Routine|Self-care|Unclear>\n"
    "Summary: <one or two sentences>\n"
    "Next steps: <brief actionable steps>\n"
    "Red flags: <brief red flags or 'None'>\n"
    "Never claim a diagnosis. If the report is insufficient, choose Unclear and recommend clinician review or more information."
)

def _is_greeting(message: str) -> bool:
    """Check if the message is ONLY a greeting, not a greeting with a question."""
    lower_msg = message.lower().strip()
    
    # If message is very long, it's not just a greeting
    if len(lower_msg) > 100:
        return False
    
    # Medical/symptom keywords that indicate it's a question, not a greeting
    medical_keywords = [
        'hurt', 'pain', 'ache', 'fever', 'cold', 'sick', 'ill', 'symptom',
        'help', 'problem', 'issue', 'matter', 'wrong', 'feel', 'feeling',
        'headache', 'cough', 'sore', 'swollen', 'tired', 'fatigue',
        'nausea', 'vomit', 'diarrhea', 'constipation', 'rash', 'itch',
        'bleeding', 'bruise', 'injury', 'wound', 'medical', 'doctor',
        'medicine', 'drug', 'treatment', 'question', 'what', 'why', 'how',
        'can you', 'could you', 'should i', 'is it', 'do i', 'have i'
    ]
    
    # Check if message contains medical keywords
    for keyword in medical_keywords:
        if keyword in lower_msg:
            return False
    
    # Check if it's a pure greeting (just greeting words)
    pure_greeting_patterns = [
        r'^\s*(hi|hello|hey|greetings|howdy)\s*$',
        r'^\s*(hi|hello|hey)\s+(there|guys|everyone)\s*$',
        r'^\s*how\s+are\s+you\s*\??s*$',
        r'^\s*how\s+are\s+you\s+doing\s*\??s*$',
        r'^\s*what[\'s]*\s+up\s*\??s*$',
        r'^\s*good\s+(morning|afternoon|evening|night)\s*\??s*$',
    ]
    
    for pattern in pure_greeting_patterns:
        if re.search(pattern, lower_msg, re.IGNORECASE):
            return True
    
    return False

def _get_greeting_response() -> str:
    """Return a random greeting response."""
    import random
    return random.choice(GREETING_RESPONSES)

def _is_goodbye(message: str) -> bool:
    """Check if the message is ONLY a goodbye, not a follow-up with goodbye words."""
    lower_msg = message.lower().strip()
    
    # If message is very long, it's probably not just a goodbye
    if len(lower_msg) > 150:
        return False
    
    # Medical/symptom keywords that indicate it's a question, not a goodbye
    medical_keywords = [
        'hurt', 'pain', 'ache', 'fever', 'cold', 'sick', 'ill', 'symptom',
        'help', 'problem', 'issue', 'matter', 'wrong', 'feel', 'feeling',
        'headache', 'cough', 'sore', 'swollen', 'tired', 'fatigue',
        'nausea', 'vomit', 'diarrhea', 'constipation', 'rash', 'itch',
        'bleeding', 'bruise', 'injury', 'wound', 'medical', 'doctor',
        'medicine', 'drug', 'treatment', 'question', 'what', 'why', 'how',
        'can you', 'could you', 'should i', 'is it', 'do i', 'have i',
        'but', 'still', 'also', 'however', 'though', 'though'
    ]
    
    # Check if message contains medical keywords
    for keyword in medical_keywords:
        if keyword in lower_msg:
            return False
    
    # Check if it's a pure goodbye
    pure_goodbye_patterns = [
        r'^\s*(bye|goodbye|see you|farewell)\s*\)?s*$',
        r'^\s*(bye|goodbye)\s+(now|then|soon|later)\s*\)?s*$',
        r'^\s*(thanks|thank you|thanks a lot)\s*\)?s*$',
        r'^\s*see\s+you\s+(later|soon|around)\s*\)?s*$',
        r'^\s*(gotta|got to)\s+go\s*\)?s*$',
        r'^\s*(have to|i have to)\s+go\s*\)?s*$',
    ]
    
    for pattern in pure_goodbye_patterns:
        if re.search(pattern, lower_msg, re.IGNORECASE):
            return True
    
    return False

def _get_goodbye_response() -> str:
    """Return a random goodbye response."""
    import random
    return random.choice(GOODBYE_RESPONSES)


def _call_ollama_chat(model: str, messages: list[dict]) -> str:
    response = requests.post(
        f"{OLLAMA_BASE_URL}/api/chat",
        json={"model": model, "messages": messages, "stream": False},
        timeout=OLLAMA_TIMEOUT_SECONDS,
    )
    response.raise_for_status()

    payload = response.json()
    message = payload.get("message") or {}
    if isinstance(message, dict):
        content = (message.get("content") or "").strip()
        if content:
            return content

    fallback = (payload.get("response") or "").strip()
    if fallback:
        return fallback

    raise ValueError("Ollama response did not include message content")


def analyze_image_with_llava(image_path: str, user_context: str = "") -> str:
    with open(image_path, "rb") as image_handle:
        image_bytes = image_handle.read()

    image_base64 = base64.b64encode(image_bytes).decode("utf-8")
    prompt = LLAVA_IMAGE_REPORT_PROMPT
    if user_context.strip():
        prompt = f"{prompt}\n\nUser context: {user_context.strip()}"

    return _call_ollama_chat(
        LLAVA_MODEL,
        [
            {
                "role": "user",
                "content": prompt,
                "images": [image_base64],
            }
        ],
    )


def triage_image_report(image_report: str, user_context: str = "") -> str:
    user_prompt = (
        "Image report:\n"
        f"{image_report.strip()}\n"
    )
    if user_context.strip():
        user_prompt += f"\nUser context:\n{user_context.strip()}\n"

    return _call_ollama_chat(
        LLAMA_TRIAGE_MODEL,
        [
            {"role": "system", "content": LLAMA_TRIAGE_SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
    )

SYSTEM_PROMPT = """
You are Symtomate, a careful and practical health assistant.

Style and quality rules:
- Be clear, warm, and concise.
- Ask 1-2 clarifying questions when details are missing.
- Use simple language and short paragraphs.
- If the user is in distress, respond calmly and prioritize safety.

Medical guidance rules:
- Do not provide a diagnosis with certainty.
- Share likely possibilities and practical next steps.
- Mention urgent red flags when symptoms may need emergency care.
- Suggest seeing a clinician for persistent, severe, or worsening symptoms.

Preferred response format for symptom questions:
1) What this might mean (short).
2) What to do now (bulleted steps).
3) When to seek urgent care (red flags).
4) Follow-up question (if needed).

When the user says goodbye or thanks you at the end of a chat, end with a warm short sign-off.
"""

class ChatRequest(BaseModel):
    message: str

@app.post("/chat")
def chat(request: ChatRequest):
    # Check if the message is a greeting
    if _is_greeting(request.message):
        reply = _get_greeting_response()
    # Check if the message is a goodbye
    elif _is_goodbye(request.message):
        reply = _get_goodbye_response()
    else:
        # For actual medical questions, use the full AI model
        response = ollama.chat(
            model="llama3.1",
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user",   "content": request.message}
            ]
        )
        reply = response["message"]["content"]
    
    return {
        "success": True,
        "message": "Reply generated successfully",
        "input": request.message,
        "reply": reply,
        "response": reply,
        "model": "llama3.1"
    }

@app.get("/")
def root():
    return {"status": "Medical AI server is running"}


if __name__ == "__main__":
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "5001"))
    uvicorn.run("main:app", host=host, port=port, reload=False)