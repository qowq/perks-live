# PERKS LIVE — The SME Strategy Architect

> **Real-time multimodal AI that watches your screen, listens to your voice, and delivers actionable automation blueprints to your inbox — powered by the Gemini Live API.**

![Architecture](public/architecture.png)

---

## 🎯 What It Does

PERKS LIVE is a **live strategy session interface** built for SMEs (small and medium enterprises). You share your screen showing a messy workflow — spreadsheets, manual processes, disconnected tools — and have a natural voice conversation with an AI consultant that can **see everything on your screen**.

The AI analyzes your workflow in real-time and, when you ask, generates a complete **automation blueprint** including:
- The identified bottleneck or inefficiency
- A recommended automation strategy
- An optional ready-to-import **n8n workflow JSON template**

The blueprint is instantly dispatched to your email via an n8n automation pipeline.

## 🏗️ How It's Built

### Core Technology
- **[Google Gemini 2.5 Flash Live API](https://ai.google.dev/gemini-api/docs/live)** — Real-time multimodal streaming with native audio I/O and vision capabilities
- **[Google GenAI SDK](https://www.npmjs.com/package/@google/genai)** (`@google/genai`) — Official SDK for Gemini Live session management, tool declarations, and real-time input streaming

### Frontend
- **React 19** + **Vite 8** — Modern SPA with HMR
- **Tailwind CSS** — Utility-first styling with custom design system
- **Three.js** — WebGL shader background animation
- **Spline** — Interactive 3D scene on the landing state
- **Framer Motion** — Fluid UI animations
- **Lucide React** — Icon system

### Backend & Automation
- **n8n** — Self-hosted workflow automation engine
- **Webhook → AI Agent → SMTP** pipeline for blueprint delivery
- **Firebase Hosting** — Static deployment

### Key Capabilities
| Feature | Implementation |
|---------|---------------|
| Real-time voice conversation | Gemini Live API with `responseModalities: ['AUDIO']` and Puck voice |
| Screen understanding | 1 FPS JPEG frame capture via `getDisplayMedia()` → `sendRealtimeInput()` |
| Microphone capture | 16-bit PCM @ 16kHz via `ScriptProcessorNode` → base64 streaming |
| AI tool calling | `draft_automation_blueprint` function declaration with webhook dispatch |
| Live transcription | Chrome `webkitSpeechRecognition` API for user speech overlay |
| Audio playback | Custom `AudioStreamer` class with jitter-buffered PCM decoding @ 24kHz |
| Blueprint delivery | n8n webhook → AI processing → SMTP email with strategy document |

## 🛠️ Architecture

```
┌─────────────┐     Audio + Video     ┌──────────────────────┐
│             │ ───────────────────► │                      │
│   Browser   │                      │  Gemini 2.5 Flash    │
│  React+Vite │ ◄─────────────────── │  Live API            │
│             │     AI Audio          │  (Multimodal)        │
└─────────────┘                      └──────┬───────────────┘
                                            │ Tool Call
                                            ▼
                                     ┌──────────────────────┐
                                     │  n8n Webhook          │
                                     │  Automation Engine    │
                                     └──────┬───────────────┘
                                            │ Process
                                            ▼
                                     ┌──────────────────────┐
                                     │  AI Agent             │
                                     │  Blueprint Builder    │
                                     └──────┬───────────────┘
                                            │ SMTP
                                            ▼
                                     ┌──────────────────────┐
                                     │  📧 Email Inbox       │
                                     │  Strategy Blueprint   │
                                     └──────────────────────┘
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- A [Google AI Studio](https://aistudio.google.com/) API key with Gemini Live API access
- An n8n instance with a webhook endpoint configured

### Setup

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/perks-live.git
cd perks-live

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env
# Edit .env with your actual keys:
#   VITE_GEMINI_API_KEY=your_gemini_api_key
#   VITE_N8N_WEBHOOK_URL=https://your-n8n.com/webhook/endpoint

# Start development server
npm run dev
```

### Usage
1. Enter the recipient email address for blueprint delivery
2. Click **"Initialize Strategy"** to start the session
3. Grant microphone and screen share permissions
4. Have a natural conversation about the workflow shown on your screen
5. Ask the AI to **"send me a blueprint"** — it will call the tool and email it

## 📁 Project Structure

```
perks-live/
├── public/
│   └── architecture.png         # System architecture diagram
├── src/
│   ├── components/
│   │   ├── Dashboard.jsx        # Main application UI
│   │   └── ui/                  # Reusable UI components
│   │       ├── web-gl-shader.jsx    # Three.js background
│   │       ├── spline-scene.jsx     # 3D landing scene
│   │       ├── liquid-metal-button.jsx
│   │       ├── glowing-effect.jsx
│   │       ├── spotlight.jsx
│   │       └── card.jsx
│   ├── hooks/
│   │   ├── useLiveAPI.js        # Gemini Live API session management
│   │   └── useMediaCapture.js   # Audio/video capture pipeline
│   ├── lib/
│   │   ├── audioStreamer.js      # PCM audio playback engine
│   │   └── utils.js             # Tailwind merge utility
│   └── main.jsx                 # App entry with env validation
├── .env.example                 # Environment variable template
├── vite.config.js               # Vite configuration
└── package.json
```

## 🔒 Security

- API keys are loaded from environment variables only (never hardcoded)
- `.env` files are excluded from version control via `.gitignore`
- Production source maps are disabled to prevent source code exposure
- Startup validation ensures required environment variables are present
- npm audit: **0 vulnerabilities** across 338 dependencies

## 🏆 Built For

**Gemini API Developer Competition** — demonstrating the Gemini Live API's real-time multimodal capabilities for practical business automation consulting.

## 📄 License

MIT
