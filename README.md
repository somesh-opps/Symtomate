<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&size=30&duration=3000&pause=1000&color=22D3EE&center=true&vCenter=true&width=500&lines=Symtomate;AI+Health+Companion" alt="Symtomate" />

<br/>

**Understand your symptoms. Get calm guidance. Know when to act.**

<br/>

[![Flutter](https://img.shields.io/badge/Flutter-Mobile_App-02569B?style=flat-square&logo=flutter&logoColor=white)](https://flutter.dev)
[![Python](https://img.shields.io/badge/Python-Backend-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![React](https://img.shields.io/badge/React-Web_App-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![MongoDB](https://img.shields.io/badge/MongoDB-Database-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://mongodb.com)
[![Ollama](https://img.shields.io/badge/Ollama-Local_AI-FF6B35?style=flat-square)](https://ollama.com)
[![License](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)](LICENSE.txt)

<br/>

[![Live Demo](https://img.shields.io/badge/🌐_Live_Demo-symtomate.vercel.app-black?style=for-the-badge)](https://symtomate.vercel.app)

</div>

---

## What is Symtomate?

Symtomate is a private, AI-powered health companion. Describe your symptoms in plain language and get structured, calm guidance — what it might mean, what to do next, and when to seek urgent care.

All AI runs **locally on your machine** via [Ollama](https://ollama.com). Your health data never leaves your device.

```
You  ›  I've had a sore throat and mild fever for two days.

AI   ›  That sounds uncomfortable. This is often viral and tends to ease in a few days.

         What to do now:
          • Rest and stay hydrated
          • Saltwater gargle, paracetamol if needed

         See a doctor if: fever exceeds 39°C, symptoms worsen after day 3,
         or you have difficulty swallowing or breathing.
```

> ⚠️ **Not a diagnosis tool.** Always consult a qualified healthcare professional.
> In an emergency, call your local emergency services (911 / 112 / 999).

---

## Features

| | |
|---|---|
| 💬 **Symptom Chat** | Describe how you feel, get a clear structured reply |
| 🖼️ **Image Triage** | Upload a photo of a wound or rash for AI analysis |
| 🎙️ **Voice Input** | Speak your symptoms instead of typing |
| 🕓 **Chat History** | Every conversation is saved so you can revisit it |
| 🔐 **Accounts** | Sign up, log in, reset password via email OTP |
| 📱 **Cross-Platform** | Runs on Android, iOS, Windows, macOS, Web |

---

## Setup Guide

### Prerequisites

| Tool | Version | Link |
|---|---|---|
| Python | 3.11+ | [python.org](https://python.org/downloads) |
| Flutter SDK | 3.x | [flutter.dev](https://flutter.dev/docs/get-started/install) |
| Node.js | 18+ | [nodejs.org](https://nodejs.org) |
| Ollama | Latest | [ollama.com](https://ollama.com/download) |

You also need a free **MongoDB Atlas** cluster → [cloud.mongodb.com](https://cloud.mongodb.com)

---

### 1 · Pull the AI Models

```bash
ollama pull llama3.1   # chat & triage  (~4.7 GB)
ollama pull llava      # image analysis (~4.5 GB)
```

---

### 2 · Start the Backend

```bash
cd backend

python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate    # macOS / Linux

pip install -r requirements.txt
cp .env.example .env
```

Open `backend/.env` and fill in your credentials:

```dotenv
MONGODB_CONNECTION_STRING=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-gmail-app-password
```

> 💡 For Gmail, generate an **App Password** at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)

```bash
python app.py
# Flask API starts on :5000 · AI microservice auto-starts on :5001
```

---

### 3 · Run the Flutter App

```bash
cd symtomate
flutter pub get
flutter run
```

On a **physical Android device**, pass your machine's local IP:

```bash
flutter run --dart-define=BACKEND_URL=http://192.168.X.X:5000
```

---

### 4 · Run the Web App

```bash
cd symtomateweb
npm install
npm run dev
# Opens at http://localhost:3000
```

---

### Running Everything Together

```bash
# Terminal 1 — AI engine
ollama serve

# Terminal 2 — Backend
cd backend && python app.py

# Terminal 3 — Flutter
cd symtomate && flutter run

# Terminal 4 — Web
cd symtomateweb && npm run dev
```

---

<div align="center">

Made with ❤️ by [somesh-opps](https://github.com/somesh-opps) &nbsp;·&nbsp; MIT License

⭐ **Star this repo** if Symtomate helped you!

</div>
