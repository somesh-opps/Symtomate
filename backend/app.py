import smtplib
import random
import string
import time
import os

# Load .env file automatically (requires python-dotenv)
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass  # dotenv not installed; rely on environment variables set externally
import json
import re
import sys
import atexit
import subprocess
import socket
from datetime import datetime, timedelta, timezone
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from flask import Flask, request, jsonify, send_from_directory, g
from flask_cors import CORS
from pymongo import MongoClient, ASCENDING, DESCENDING
from pymongo.errors import DuplicateKeyError
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from bson.objectid import ObjectId
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from main import analyze_image_with_llava, triage_image_report

try:
    from faster_whisper import WhisperModel
except Exception:
    WhisperModel = None





# ++++++++++++++++++++++++++
# FLASK APP INITIALIZATION
# ++++++++++++++++++++++++++
app = Flask(__name__)
CORS(app)

_llm_process: subprocess.Popen | None = None


def _llm_service_base_url() -> str:
    host = os.getenv("LLM_HOST", "127.0.0.1")
    port = os.getenv("LLM_PORT", "5001")
    return f"http://{host}:{port}"


def _is_port_in_use(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.5)
        return sock.connect_ex((host, port)) == 0


def _start_llm_service_if_needed() -> None:
    global _llm_process
    if os.getenv("START_LLM_SERVICE", "1") != "1":
        return
    if _llm_process is not None and _llm_process.poll() is None:
        return

    main_py_path = os.path.join(os.path.dirname(__file__), "main.py")
    if not os.path.exists(main_py_path):
        print("WARN: main.py not found, skipping LLM service startup")
        return

    llm_host = os.getenv("LLM_HOST", "127.0.0.1")
    llm_port = int(os.getenv("LLM_PORT", "5001"))
    if _is_port_in_use(llm_host, llm_port):
        print(f"LLM service port {llm_port} already in use, skipping startup")
        return

    env = os.environ.copy()
    env["HOST"] = llm_host
    env["PORT"] = str(llm_port)
    _llm_process = subprocess.Popen(
        [sys.executable, main_py_path],
        cwd=os.path.dirname(__file__),
        env=env,
    )
    print(f"LLM service started on {_llm_service_base_url()} (pid={_llm_process.pid})")


def _stop_llm_service() -> None:
    global _llm_process
    if _llm_process is None:
        return
    if _llm_process.poll() is None:
        _llm_process.terminate()
    _llm_process = None


atexit.register(_stop_llm_service)

# ++++++++++++++++++++++++++
# UPLOADS CONFIG
# ++++++++++++++++++++++++++
UPLOAD_ROOT = os.path.join(os.path.dirname(__file__), 'uploads')
PROFILE_IMAGE_DIR = os.path.join(UPLOAD_ROOT, 'profile_images')
os.makedirs(PROFILE_IMAGE_DIR, exist_ok=True)

CHAT_IMAGE_DIR = os.path.join(UPLOAD_ROOT, 'chat_images')
os.makedirs(CHAT_IMAGE_DIR, exist_ok=True)

ALLOWED_IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}
ALLOWED_AUDIO_EXTENSIONS = {"wav", "mp3", "m4a", "ogg", "webm", "flac", "aac"}
VOICE_UPLOAD_DIR = os.path.join(UPLOAD_ROOT, "voice_inputs")
os.makedirs(VOICE_UPLOAD_DIR, exist_ok=True)

_whisper_model = None
_whisper_model_load_error: str | None = None

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _allowed_image(filename: str) -> bool:
    if not filename or '.' not in filename:
        return False
    ext = filename.rsplit('.', 1)[1].lower()
    return ext in ALLOWED_IMAGE_EXTENSIONS


def _allowed_audio(filename: str) -> bool:
    if not filename or '.' not in filename:
        return False
    ext = filename.rsplit('.', 1)[1].lower()
    return ext in ALLOWED_AUDIO_EXTENSIONS


def _get_whisper_model():
    global _whisper_model, _whisper_model_load_error

    if WhisperModel is None:
        _whisper_model_load_error = "faster-whisper is not installed"
        return None

    if _whisper_model is not None:
        return _whisper_model

    model_size = os.getenv("WHISPER_MODEL_SIZE", "base")
    device = os.getenv("WHISPER_DEVICE", "cpu")
    compute_type = os.getenv("WHISPER_COMPUTE_TYPE", "int8")

    try:
        _whisper_model = WhisperModel(model_size, device=device, compute_type=compute_type)
        _whisper_model_load_error = None
    except Exception as exc:
        _whisper_model = None
        _whisper_model_load_error = str(exc)

    return _whisper_model


def _normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def _is_valid_email(email: str) -> bool:
    return bool(EMAIL_REGEX.match(email or ""))


def _is_strong_password(password: str) -> bool:
    # Minimum baseline for app auth compatibility.
    return isinstance(password, str) and len(password) >= 8


def _safe_user_payload(user_doc: dict) -> dict:
    return {
        "user_id": user_doc.get("user_id"),
        "name": user_doc.get("name", ""),
        "email": user_doc.get("email", ""),
        "profile_image": user_doc.get("profile_image", ""),
        "created_at": user_doc.get("created_at").isoformat() if user_doc.get("created_at") else None,
    }


def _json_error(message: str, status_code: int = 400):
    return jsonify({"success": False, "message": message}), status_code


SENSITIVE_KEYS = {
    "password",
    "new_password",
    "confirm_password",
    "confirmpassword",
    "otp",
    "reset_otp_hash",
    "smtp_password",
    "authorization",
    "token",
}


def _sanitize_for_log(value):
    if isinstance(value, dict):
        out = {}
        for k, v in value.items():
            if str(k).lower() in SENSITIVE_KEYS:
                out[k] = "***REDACTED***"
            else:
                out[k] = _sanitize_for_log(v)
        return out
    if isinstance(value, list):
        return [_sanitize_for_log(v) for v in value]
    if isinstance(value, str) and len(value) > 2000:
        return value[:2000] + "...<truncated>"
    return value


def _client_ip() -> str:
    forwarded = request.headers.get("X-Forwarded-For", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.remote_addr or "unknown"


def _log_auth_event(event_type: str, email: str = "", outcome: str = "success", extra: dict | None = None):
    if auth_events_collection is None:
        return
    doc = {
        "event_type": event_type,
        "email": _normalize_email(email),
        "outcome": outcome,
        "extra": _sanitize_for_log(extra or {}),
        "ip": _client_ip(),
        "user_agent": request.headers.get("User-Agent", ""),
        "path": request.path,
        "method": request.method,
        "created_at": _utc_now(),
    }
    try:
        auth_events_collection.insert_one(doc)
    except Exception:
        pass


def _log_api_request(response_status: int):
    if api_logs_collection is None:
        return

    started_at = getattr(g, "request_started_at", _utc_now())
    duration_ms = int((_utc_now() - started_at).total_seconds() * 1000)
    body = getattr(g, "request_body", {})

    doc = {
        "path": request.path,
        "method": request.method,
        "query": _sanitize_for_log(dict(request.args)),
        "body": _sanitize_for_log(body),
        "status_code": response_status,
        "duration_ms": duration_ms,
        "ip": _client_ip(),
        "user_agent": request.headers.get("User-Agent", ""),
        "created_at": _utc_now(),
    }

    try:
        api_logs_collection.insert_one(doc)
    except Exception:
        pass

# ++++++++++++++++++++
# DATABASE SETUP
# ++++++++++++++++++++
CONNECTION_STRING = os.getenv("MONGODB_CONNECTION_STRING", "")  # Set MONGODB_CONNECTION_STRING in .env
try:
    connection_string = CONNECTION_STRING
    database_name = os.getenv("MONGODB_DB_NAME", "medicaldata_db")
    client = MongoClient(connection_string, serverSelectionTimeoutMS=5000)
    db = client.get_database(database_name)

    # Collections
    users_collection = db.get_collection('users')
    chat_sessions_collection = db.get_collection('chat_sessions')
    news_articles_collection = db.get_collection('news_articles')
    news_meta_collection = db.get_collection('news_meta')
    auth_events_collection = db.get_collection('auth_events')
    api_logs_collection = db.get_collection('api_logs')

    # Create indexes for performance
    users_collection.create_index("user_id", unique=True)
    users_collection.create_index("email", unique=True)
    chat_sessions_collection.create_index([("user_id", 1), ("session_id", 1)], unique=True)
    auth_events_collection.create_index([("email", ASCENDING), ("created_at", DESCENDING)])
    auth_events_collection.create_index([("event_type", ASCENDING), ("created_at", DESCENDING)])
    api_logs_collection.create_index([("created_at", DESCENDING)])
    api_logs_collection.create_index([("path", ASCENDING), ("created_at", DESCENDING)])

    # News indexes (newsfeed.py also creates these; safe to call here)
    news_articles_collection.create_index("article_id", unique=True)
    news_articles_collection.create_index([("categories", ASCENDING), ("published_ts", DESCENDING)])
    try:
        news_articles_collection.create_index("expires_at", expireAfterSeconds=0, name="ttl_expires")
    except Exception:
        pass
    try:
        news_articles_collection.create_index(
            [("title", "text"), ("description", "text")],
            name="text_search_index",
            weights={"title": 3, "description": 1},
        )
    except Exception:
        pass

    print("Connected to MongoDB Atlas successfully!")
except Exception as e:
    print(f"ERROR: Could not connect to MongoDB. {e}")
    client = None
    users_collection = None
    chat_sessions_collection = None
    news_articles_collection = None
    news_meta_collection = None
    auth_events_collection = None
    api_logs_collection = None


@app.before_request
def _capture_request_for_logging():
    g.request_started_at = _utc_now()
    if request.is_json:
        g.request_body = request.get_json(silent=True) or {}
    else:
        g.request_body = {}


@app.after_request
def _persist_request_log(response):
    _log_api_request(response.status_code)
    return response


# ++++++++++++++++++++
# EMAIL / OTP HELPERS
# ++++++++++++++++++++
def _generate_otp() -> str:
    return "".join(random.choices(string.digits, k=6))


def _send_reset_email(to_email: str, otp: str) -> tuple[bool, str]:
    smtp_host = os.getenv("SMTP_HOST", "")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    sender_email = os.getenv("SMTP_FROM", smtp_user)
    app_name = os.getenv("APP_NAME", "Symtomate")

    if not smtp_host or not sender_email:
        return False, "SMTP is not configured"

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = f"{app_name} Password Reset OTP"
        msg["From"] = sender_email
        msg["To"] = to_email

        html_content = f"""
        <html>
          <body style=\"font-family: Arial, sans-serif;\">
            <h2>{app_name} Password Reset</h2>
            <p>Your OTP is:</p>
            <p style=\"font-size: 22px; font-weight: 700; letter-spacing: 2px;\">{otp}</p>
            <p>This OTP expires in 15 minutes.</p>
            <p>If you did not request this, you can ignore this email.</p>
          </body>
        </html>
        """
        msg.attach(MIMEText(html_content, "html"))

        with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
            server.starttls()
            if smtp_user and smtp_password:
                server.login(smtp_user, smtp_password)
            server.sendmail(sender_email, to_email, msg.as_string())

        return True, "OTP email sent"
    except Exception as e:
        return False, str(e)


def _db_ready() -> bool:
    return users_collection is not None


# ++++++++++++++++++++
# BASIC ROUTES
# ++++++++++++++++++++
@app.route("/", methods=["GET"])
def root():
    return jsonify(
        {
            "success": True,
            "service": "Symtomate backend",
            "status": "running",
            "time": _utc_now().isoformat(),
        }
    )


@app.route("/api/health", methods=["GET"])
@app.route("/health", methods=["GET"])
def health():
    return jsonify(
        {
            "success": True,
            "status": "ok",
            "db_connected": _db_ready(),
            "timestamp": _utc_now().isoformat(),
        }
    )


@app.route("/chat", methods=["POST"])
def llm_chat_proxy():
    data = request.get_json(silent=True) or {}
    message = (data.get("message") or "").strip()
    if not message:
        return _json_error("message is required")

    payload = json.dumps({"message": message}).encode("utf-8")
    req = Request(
        f"{_llm_service_base_url()}/chat",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    llm_timeout_sec = int(os.getenv("LLM_PROXY_TIMEOUT_SEC", "120"))

    try:
        with urlopen(req, timeout=llm_timeout_sec) as response:
            body = response.read().decode("utf-8")
            status = getattr(response, "status", 200)
        return body, status, {"Content-Type": "application/json"}
    except HTTPError as e:
        error_body = e.read().decode("utf-8") if hasattr(e, "read") else ""
        if error_body:
            return error_body, e.code, {"Content-Type": "application/json"}
        return _json_error(f"LLM service HTTP error: {e.reason}", e.code)
    except URLError:
        return _json_error("LLM service is unavailable", 503)


@app.route("/api/speech/transcribe", methods=["POST"])
@app.route("/speech/transcribe", methods=["POST"])
def transcribe_speech():
    model = _get_whisper_model()
    if model is None:
        detail = _whisper_model_load_error or "model initialization failed"
        return _json_error(f"Speech service unavailable: {detail}", 503)

    audio_file = request.files.get("audio")
    if audio_file is None or not audio_file.filename:
        return _json_error("audio file is required")

    if not _allowed_audio(audio_file.filename):
        return _json_error("Unsupported audio format. Use wav/mp3/m4a/ogg/webm/flac/aac")

    language = (request.form.get("language") or "").strip().lower()
    if language == "":
        language = None

    safe_name = secure_filename(audio_file.filename)
    temp_name = f"voice_{int(time.time() * 1000)}_{random.randint(1000, 9999)}_{safe_name}"
    temp_path = os.path.join(VOICE_UPLOAD_DIR, temp_name)

    try:
        audio_file.save(temp_path)
        segments, info = model.transcribe(
            temp_path,
            language=language,
            vad_filter=True,
            beam_size=1,
        )
        text_parts = [segment.text.strip() for segment in segments if segment.text.strip()]
        transcript = " ".join(text_parts).strip()

        if not transcript:
            return jsonify({
                "success": False,
                "message": "Could not detect speech in the audio",
                "text": "",
                "language": getattr(info, "language", None),
                "language_probability": getattr(info, "language_probability", None),
            }), 200

        return jsonify({
            "success": True,
            "message": "Transcription successful",
            "text": transcript,
            "language": getattr(info, "language", None),
            "language_probability": getattr(info, "language_probability", None),
        })
    except Exception as exc:
        return _json_error(f"Transcription failed: {exc}", 500)
    finally:
        try:
            if os.path.exists(temp_path):
                os.remove(temp_path)
        except Exception:
            pass


@app.route('/uploads/chat_images/<path:filename>', methods=['GET'])
def serve_chat_image(filename):
    return send_from_directory(CHAT_IMAGE_DIR, filename)


@app.route('/api/chat/image', methods=['POST'])
@app.route('/chat/image', methods=['POST'])
def upload_chat_image():
    image_file = request.files.get('image')
    if image_file is None or not image_file.filename:
        return _json_error('image file is required')

    if not _allowed_image(image_file.filename):
        return _json_error('Unsupported image format. Use png/jpg/jpeg/webp')

    user_id = (request.form.get('user_id') or '').strip()
    session_id = (request.form.get('session_id') or '').strip()
    message_text = (request.form.get('text') or '').strip()

    safe_name = secure_filename(image_file.filename)
    unique_name = f"img_{int(time.time() * 1000)}_{random.randint(1000, 9999)}_{safe_name}"
    save_path = os.path.join(CHAT_IMAGE_DIR, unique_name)

    try:
        image_file.save(save_path)
    except Exception as exc:
        return _json_error(f'Failed to save image: {exc}', 500)

    image_url = f"{request.host_url.rstrip('/')}/uploads/chat_images/{unique_name}"
    analysis_report = ''
    assistant_reply = 'Image uploaded successfully, but I could not generate a triage analysis right now.'
    analysis_error = ''

    try:
        analysis_report = analyze_image_with_llava(save_path, message_text)
        assistant_reply = triage_image_report(analysis_report, message_text)
    except Exception as exc:
        analysis_error = str(exc)
        assistant_reply = (
            'Image uploaded successfully, but the vision analysis service is unavailable right now. '
            'Please try again in a moment or add more symptom details.'
        )

    should_persist_message = bool(user_id and session_id and _db_ready())
    if should_persist_message:
        try:
            session_doc = chat_sessions_collection.find_one(
                {
                    'user_id': user_id,
                    'session_id': session_id,
                }
            )

            if not session_doc:
                title_seed = message_text or 'Image message'
                chat_sessions_collection.insert_one(
                    {
                        'user_id': user_id,
                        'session_id': session_id,
                        'title': title_seed[:50],
                        'messages': [],
                        'created_at': _utc_now(),
                        'updated_at': _utc_now(),
                    }
                )

            chat_sessions_collection.update_one(
                {'user_id': user_id, 'session_id': session_id},
                {
                    '$push': {
                        'messages': {
                            'role': 'user',
                            'text': message_text,
                            'image_url': image_url,
                            'timestamp': _utc_now(),
                        }
                    },
                    '$set': {'updated_at': _utc_now()},
                },
            )

            chat_sessions_collection.update_one(
                {'user_id': user_id, 'session_id': session_id},
                {
                    '$push': {
                        'messages': {
                            'role': 'assistant',
                            'text': assistant_reply,
                            'analysis_report': analysis_report,
                            'image_url': image_url,
                            'timestamp': _utc_now(),
                        }
                    },
                    '$set': {'updated_at': _utc_now()},
                },
            )
        except Exception as exc:
            return _json_error(f'Image saved but message persistence failed: {exc}', 500)

    return jsonify(
        {
            'success': True,
            'message': 'Image analyzed successfully' if analysis_report else assistant_reply,
            'reply': assistant_reply,
            'response': assistant_reply,
            'analysis_report': analysis_report,
            'analysis_error': analysis_error,
            'image_url': image_url,
            'session_id': session_id,
        }
    )


# ++++++++++++++++++++
# AUTH ROUTES
# ++++++++++++++++++++
@app.route("/api/auth/signup", methods=["POST"])
@app.route("/api/signup", methods=["POST"])
@app.route("/signup", methods=["POST"])
def signup():
    if not _db_ready():
        _log_auth_event("signup", outcome="failed", extra={"reason": "db_unavailable"})
        return _json_error("Database is not connected", 503)

    data = request.get_json(silent=True) or {}
    name = (data.get("name") or data.get("full_name") or "").strip()
    email = _normalize_email(data.get("email", ""))
    password = data.get("password", "")
    confirm_password = data.get("confirm_password") or data.get("confirmPassword") or ""

    if not name:
        _log_auth_event("signup", email=email, outcome="failed", extra={"reason": "name_missing"})
        return _json_error("Name is required")
    if not _is_valid_email(email):
        _log_auth_event("signup", email=email, outcome="failed", extra={"reason": "invalid_email"})
        return _json_error("Please enter a valid email address")
    if not _is_strong_password(password):
        _log_auth_event("signup", email=email, outcome="failed", extra={"reason": "weak_password"})
        return _json_error("Password must be at least 8 characters long")
    if confirm_password and password != confirm_password:
        _log_auth_event("signup", email=email, outcome="failed", extra={"reason": "password_mismatch"})
        return _json_error("Passwords do not match")

    user_doc = {
        "user_id": f"USR-{int(time.time())}-{random.randint(1000, 9999)}",
        "name": name,
        "email": email,
        "password": generate_password_hash(password),
        "profile_image": "",
        "created_at": _utc_now(),
        "updated_at": _utc_now(),
    }

    try:
        users_collection.insert_one(user_doc)
    except DuplicateKeyError:
        _log_auth_event("signup", email=email, outcome="failed", extra={"reason": "email_exists"})
        return _json_error("An account with this email already exists", 409)
    except Exception as e:
        _log_auth_event("signup", email=email, outcome="failed", extra={"reason": "db_error", "error": str(e)})
        return _json_error(f"Could not create account: {e}", 500)

    _log_auth_event("signup", email=email, outcome="success", extra={"user_id": user_doc["user_id"]})

    return (
        jsonify(
            {
                "success": True,
                "message": "Account created successfully",
                "user": _safe_user_payload(user_doc),
            }
        ),
        201,
    )


@app.route("/api/auth/login", methods=["POST"])
@app.route("/api/login", methods=["POST"])
@app.route("/login", methods=["POST"])
def login():
    if not _db_ready():
        _log_auth_event("login", outcome="failed", extra={"reason": "db_unavailable"})
        return _json_error("Database is not connected", 503)

    data = request.get_json(silent=True) or {}
    email = _normalize_email(data.get("email", ""))
    password = data.get("password", "")

    if not _is_valid_email(email):
        _log_auth_event("login", email=email, outcome="failed", extra={"reason": "invalid_email"})
        return _json_error("Please enter a valid email address")
    if not password:
        _log_auth_event("login", email=email, outcome="failed", extra={"reason": "password_missing"})
        return _json_error("Password is required")

    user_doc = users_collection.find_one({"email": email})
    if not user_doc or not check_password_hash(user_doc.get("password", ""), password):
        _log_auth_event("login", email=email, outcome="failed", extra={"reason": "invalid_credentials"})
        return _json_error("Invalid email or password", 401)

    users_collection.update_one(
        {"_id": user_doc["_id"]},
        {"$set": {"last_login_at": _utc_now(), "updated_at": _utc_now()}},
    )
    _log_auth_event("login", email=email, outcome="success", extra={"user_id": user_doc.get("user_id")})

    return jsonify(
        {
            "success": True,
            "message": "Login successful",
            "user": _safe_user_payload(user_doc),
        }
    )


@app.route("/api/auth/forgot-password", methods=["POST"])
@app.route("/api/forgot-password", methods=["POST"])
@app.route("/forgot-password", methods=["POST"])
def forgot_password():
    if not _db_ready():
        _log_auth_event("forgot_password", outcome="failed", extra={"reason": "db_unavailable"})
        return _json_error("Database is not connected", 503)

    data = request.get_json(silent=True) or {}
    email = _normalize_email(data.get("email", ""))

    if not _is_valid_email(email):
        _log_auth_event("forgot_password", email=email, outcome="failed", extra={"reason": "invalid_email"})
        return _json_error("Please enter a valid email address")

    user_doc = users_collection.find_one({"email": email})
    generic_message = "If the email exists, a reset OTP has been sent"
    if not user_doc:
        _log_auth_event("forgot_password", email=email, outcome="success", extra={"account_exists": False})
        return jsonify({"success": True, "message": generic_message})

    otp = _generate_otp()
    expires_at = _utc_now() + timedelta(minutes=15)
    users_collection.update_one(
        {"_id": user_doc["_id"]},
        {
            "$set": {
                "reset_otp_hash": generate_password_hash(otp),
                "reset_otp_expires_at": expires_at,
                "updated_at": _utc_now(),
            },
            "$inc": {"reset_otp_generation_count": 1},
        },
    )

    sent, reason = _send_reset_email(email, otp)
    response = {"success": True, "message": generic_message, "email_sent": sent}
    _log_auth_event(
        "forgot_password",
        email=email,
        outcome="success" if sent else "partial",
        extra={"account_exists": True, "email_sent": sent, "email_error": "" if sent else reason},
    )

    # Helpful for local development when SMTP is unavailable.
    if os.getenv("APP_ENV", "development").lower() != "production":
        response["debug_otp"] = otp
        if not sent:
            response["email_error"] = reason

    return jsonify(response)


@app.route("/api/auth/verify-reset-otp", methods=["POST"])
def verify_reset_otp():
    if not _db_ready():
        _log_auth_event("verify_reset_otp", outcome="failed", extra={"reason": "db_unavailable"})
        return _json_error("Database is not connected", 503)

    data = request.get_json(silent=True) or {}
    email = _normalize_email(data.get("email", ""))
    otp = str(data.get("otp", "")).strip()

    if not _is_valid_email(email):
        _log_auth_event("verify_reset_otp", email=email, outcome="failed", extra={"reason": "invalid_email"})
        return _json_error("Please enter a valid email address")
    if not otp:
        _log_auth_event("verify_reset_otp", email=email, outcome="failed", extra={"reason": "otp_missing"})
        return _json_error("OTP is required")

    user_doc = users_collection.find_one({"email": email})
    if not user_doc:
        _log_auth_event("verify_reset_otp", email=email, outcome="failed", extra={"reason": "invalid_account"})
        return _json_error("Invalid OTP", 400)

    otp_hash = user_doc.get("reset_otp_hash")
    otp_expiry = user_doc.get("reset_otp_expires_at")
    if not otp_hash or not otp_expiry:
        _log_auth_event("verify_reset_otp", email=email, outcome="failed", extra={"reason": "no_active_otp"})
        return _json_error("No active OTP. Please request a new one", 400)
    if _utc_now() > otp_expiry:
        _log_auth_event("verify_reset_otp", email=email, outcome="failed", extra={"reason": "otp_expired"})
        return _json_error("OTP has expired. Please request a new one", 400)
    if not check_password_hash(otp_hash, otp):
        _log_auth_event("verify_reset_otp", email=email, outcome="failed", extra={"reason": "otp_invalid"})
        return _json_error("Invalid OTP", 400)

    _log_auth_event("verify_reset_otp", email=email, outcome="success")

    return jsonify({"success": True, "message": "OTP verified"})


@app.route("/api/auth/reset-password", methods=["POST"])
@app.route("/api/reset-password", methods=["POST"])
@app.route("/reset-password", methods=["POST"])
def reset_password():
    if not _db_ready():
        _log_auth_event("reset_password", outcome="failed", extra={"reason": "db_unavailable"})
        return _json_error("Database is not connected", 503)

    data = request.get_json(silent=True) or {}
    email = _normalize_email(data.get("email", ""))
    otp = str(data.get("otp", "")).strip()
    new_password = data.get("new_password") or data.get("password") or ""

    if not _is_valid_email(email):
        _log_auth_event("reset_password", email=email, outcome="failed", extra={"reason": "invalid_email"})
        return _json_error("Please enter a valid email address")
    if not otp:
        _log_auth_event("reset_password", email=email, outcome="failed", extra={"reason": "otp_missing"})
        return _json_error("OTP is required")
    if not _is_strong_password(new_password):
        _log_auth_event("reset_password", email=email, outcome="failed", extra={"reason": "weak_password"})
        return _json_error("New password must be at least 8 characters long")

    user_doc = users_collection.find_one({"email": email})
    if not user_doc:
        _log_auth_event("reset_password", email=email, outcome="failed", extra={"reason": "invalid_account"})
        return _json_error("Invalid OTP or email", 400)

    otp_hash = user_doc.get("reset_otp_hash")
    otp_expiry = user_doc.get("reset_otp_expires_at")
    if not otp_hash or not otp_expiry:
        _log_auth_event("reset_password", email=email, outcome="failed", extra={"reason": "no_active_otp"})
        return _json_error("No active OTP. Please request a new one", 400)
    if _utc_now() > otp_expiry:
        _log_auth_event("reset_password", email=email, outcome="failed", extra={"reason": "otp_expired"})
        return _json_error("OTP has expired. Please request a new one", 400)
    if not check_password_hash(otp_hash, otp):
        _log_auth_event("reset_password", email=email, outcome="failed", extra={"reason": "otp_invalid"})
        return _json_error("Invalid OTP", 400)

    users_collection.update_one(
        {"_id": user_doc["_id"]},
        {
            "$set": {
                "password": generate_password_hash(new_password),
                "updated_at": _utc_now(),
            },
            "$unset": {
                "reset_otp_hash": "",
                "reset_otp_expires_at": "",
            },
        },
    )
    _log_auth_event("reset_password", email=email, outcome="success", extra={"user_id": user_doc.get("user_id")})

    return jsonify({"success": True, "message": "Password reset successful"})


@app.route("/api/auth/me", methods=["POST"])
def me():
    if not _db_ready():
        _log_auth_event("me", outcome="failed", extra={"reason": "db_unavailable"})
        return _json_error("Database is not connected", 503)

    data = request.get_json(silent=True) or {}
    email = _normalize_email(data.get("email", ""))
    if not _is_valid_email(email):
        _log_auth_event("me", email=email, outcome="failed", extra={"reason": "invalid_email"})
        return _json_error("Please enter a valid email address")

    user_doc = users_collection.find_one({"email": email})
    if not user_doc:
        _log_auth_event("me", email=email, outcome="failed", extra={"reason": "not_found"})
        return _json_error("User not found", 404)

    _log_auth_event("me", email=email, outcome="success", extra={"user_id": user_doc.get("user_id")})

    return jsonify({"success": True, "user": _safe_user_payload(user_doc)})


@app.route("/api/chat/history", methods=["POST"])
def get_chat_history():
    if not _db_ready():
        return _json_error("Database is not connected", 503)

    data = request.get_json(silent=True) or {}
    user_id = data.get("user_id")
    email = _normalize_email(data.get("email", ""))
    limit = int(data.get("limit", 20))

    if not user_id and not _is_valid_email(email):
        return _json_error("user_id or valid email is required")

    # If email is provided, get user_id from users collection
    if email and not user_id:
        user_doc = users_collection.find_one({"email": email})
        if not user_doc:
            return _json_error("User not found", 404)
        user_id = user_doc.get("user_id")

    # Fetch compact recents list ordered by most recently updated sessions.
    chat_history = list(
        chat_sessions_collection.find(
            {"user_id": user_id},
            {
                "_id": 1,
                "session_id": 1,
                "title": 1,
                "created_at": 1,
                "updated_at": 1,
                "messages": 1,
            },
        )
        .sort("updated_at", DESCENDING)
        .limit(limit)
    )

    compact_history = []
    for chat in chat_history:
        messages = chat.get("messages") or []
        compact_history.append(
            {
                "_id": str(chat.get("_id")),
                "session_id": chat.get("session_id"),
                "title": (chat.get("title") or "Untitled Chat")[:120],
                "created_at": chat.get("created_at"),
                "updated_at": chat.get("updated_at") or chat.get("created_at"),
                "message_count": len(messages),
            }
        )

    return jsonify({
        "success": True,
        "chat_history": compact_history,
        "count": len(compact_history)
    })


@app.route("/api/chat/session", methods=["POST"])
def get_chat_session():
    if not _db_ready():
        return _json_error("Database is not connected", 503)

    data = request.get_json(silent=True) or {}
    user_id = data.get("user_id")
    session_id = data.get("session_id")

    if not user_id or not session_id:
        return _json_error("user_id and session_id are required")

    chat_doc = chat_sessions_collection.find_one(
        {"user_id": user_id, "session_id": session_id},
        {
            "_id": 1,
            "session_id": 1,
            "title": 1,
            "messages": 1,
            "created_at": 1,
            "updated_at": 1,
        },
    )
    if not chat_doc:
        return _json_error("Chat session not found", 404)

    chat_doc["_id"] = str(chat_doc.get("_id"))
    return jsonify({"success": True, "chat": chat_doc})


@app.route("/api/chat/session/delete", methods=["POST"])
def delete_chat_session():
    if not _db_ready():
        return _json_error("Database is not connected", 503)

    data = request.get_json(silent=True) or {}
    user_id = data.get("user_id")
    session_id = data.get("session_id")

    if not user_id or not session_id:
        return _json_error("user_id and session_id are required")

    result = chat_sessions_collection.delete_one({"user_id": user_id, "session_id": session_id})
    if result.deleted_count == 0:
        return _json_error("Chat session not found", 404)

    return jsonify({"success": True, "message": "Chat history deleted", "session_id": session_id})


@app.route("/api/chat/message", methods=["POST"])
def save_chat_message():
    if not _db_ready():
        return _json_error("Database is not connected", 503)

    data = request.get_json(silent=True) or {}
    user_id = data.get("user_id")
    session_id = data.get("session_id")
    message_text = data.get("text", "").strip()
    role = data.get("role", "user")  # "user" or "assistant"

    if not user_id or not session_id or not message_text:
        return _json_error("user_id, session_id, and text are required")

    if role not in ("user", "assistant"):
        return _json_error("role must be 'user' or 'assistant'")

    try:
        # First, ensure the chat session exists or create it
        session_doc = chat_sessions_collection.find_one({
            "user_id": user_id,
            "session_id": session_id
        })

        if not session_doc:
            # Create new chat session
            chat_sessions_collection.insert_one({
                "user_id": user_id,
                "session_id": session_id,
                "title": message_text[:50],  # Use first 50 chars as title
                "messages": [],
                "created_at": _utc_now(),
                "updated_at": _utc_now(),
            })

        # Add message to the session's messages array
        chat_sessions_collection.update_one(
            {"user_id": user_id, "session_id": session_id},
            {
                "$push": {
                    "messages": {
                        "role": role,
                        "text": message_text,
                        "timestamp": _utc_now(),
                    }
                },
                "$set": {"updated_at": _utc_now()}
            }
        )

        return jsonify({
            "success": True,
            "message": "Message saved successfully",
            "session_id": session_id,
        })

    except Exception as e:
        return _json_error(f"Failed to save message: {str(e)}", 500)



if __name__ == "__main__":
    flask_debug = os.getenv("FLASK_DEBUG", "1") == "1"
    if not flask_debug or os.environ.get("WERKZEUG_RUN_MAIN") == "true":
        _start_llm_service_if_needed()

    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=flask_debug)

