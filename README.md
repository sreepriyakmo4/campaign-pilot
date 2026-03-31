# CampaignPilot AI

> **Multi-Agent Autonomous Content Factory for Marketing Teams**

CampaignPilot AI transforms any source document into a fully coordinated, fact-checked multi-channel marketing campaign in minutes — powered by a three-agent AI pipeline.

---

## What It Does

Paste or type any source material (product brief, press release, landing page copy, etc.) and three specialized AI agents collaborate to produce:

- **Blog Post** — ~500-word, professionally written, CMS-ready Markdown
- **Social Thread** — 5-post platform-ready thread
- **Email Teaser** — single-paragraph, action-oriented email copy

Every output is reviewed by an AI Editor-in-Chief for factual accuracy, tone, and formatting. Rejected outputs include specific correction notes and can be regenerated per channel.

---

## Architecture

```
Source Text
     │
     ▼
┌─────────────────────┐
│  Research Agent      │  Extracts facts → FactSheet
└─────────────────────┘
     │
     ▼
┌─────────────────────┐
│  Copywriter Agent    │  Blog + Thread + Email from FactSheet
└─────────────────────┘
     │
     ▼
┌─────────────────────┐
│  Editor-in-Chief     │  Validates accuracy, tone, format
└─────────────────────┘
     │
     ▼
  Campaign Response → Dashboard → Export ZIP
```

---

## Tech Stack

| Layer     | Technology                        |
|-----------|-----------------------------------|
| Frontend  | Next.js 14, TypeScript, Tailwind  |
| Backend   | FastAPI, Python 3.11+             |
| LLM       | OpenAI-compatible (pluggable)     |
| Transport | REST API                          |

---

## Project Structure

```
campaign-pilot/
├── backend/
│   ├── main.py                    # FastAPI app entry point
│   ├── requirements.txt
│   ├── .env.example
│   ├── agents/
│   │   ├── research_agent.py      # Fact extraction
│   │   ├── copywriter_agent.py    # Content generation
│   │   └── editor_agent.py        # Editorial review
│   ├── services/
│   │   ├── llm_service.py         # LLM provider abstraction + prompts
│   │   ├── orchestrator.py        # Pipeline coordination
│   │   └── export_service.py      # ZIP packaging
│   ├── models/
│   │   └── schemas.py             # Pydantic models
│   └── routes/
│       ├── campaign.py            # /run-campaign, /regenerate
│       └── export.py              # /export
│
├── frontend/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── page.tsx               # Campaign Start Page
│   │   └── dashboard/
│   │       └── page.tsx           # Campaign Dashboard
│   ├── components/
│   │   ├── SourceInput.tsx
│   │   ├── AgentCard.tsx
│   │   ├── ActivityFeed.tsx
│   │   ├── FactSheetPanel.tsx
│   │   ├── BlogPreview.tsx
│   │   ├── ThreadPreview.tsx
│   │   ├── EmailPreview.tsx
│   │   ├── ReviewPanel.tsx
│   │   └── ExportPanel.tsx
│   ├── lib/
│   │   ├── types.ts               # TypeScript interfaces
│   │   └── api.ts                 # API client
│   ├── package.json
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── .env.example
│
└── README.md
```

---

## Quick Start

### 1. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — set LLM_PROVIDER=mock for demo mode (no API key needed)

# Start server
uvicorn main:app --reload --port 8000
```

Backend runs at: http://localhost:8000
API docs at: http://localhost:8000/docs

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env.local
# NEXT_PUBLIC_API_URL=http://localhost:8000

# Start dev server
npm run dev
```

Frontend runs at: http://localhost:3000

---

## Configuration

### Backend `.env`

```env
# "mock" = demo mode, no API key needed
# "openai" = live generation via OpenAI-compatible API
LLM_PROVIDER=mock

OPENAI_API_KEY=sk-your-key-here
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
```

**Compatible providers** (set `LLM_BASE_URL` accordingly):
- OpenAI — `https://api.openai.com/v1`
- Anthropic (via proxy) — use an OpenAI-compatible adapter
- Together AI — `https://api.together.xyz/v1`
- Groq — `https://api.groq.com/openai/v1`
- Ollama (local) — `http://localhost:11434/v1`

---

## API Reference

### `POST /api/run-campaign`

Run the full three-agent pipeline.

**Request:**
```json
{
  "source_text": "Your product description...",
  "tone": "professional"
}
```

**Response:** `CampaignResponse` with `fact_sheet`, `content`, `review`, `activity_log`

---

### `POST /api/regenerate`

Regenerate a single channel and re-run the editor review.

**Request:**
```json
{
  "channel": "blog",
  "source_text": "...",
  "fact_sheet": { ... },
  "current_content": { ... },
  "review": { ... },
  "tone": "professional"
}
```

---

### `POST /api/export`

Download all campaign assets as a ZIP file.

**Request:** `{ fact_sheet, content, review }`

**Response:** `application/zip` — `campaign.zip` containing:
- `fact_sheet.json`
- `blog.md`
- `thread.txt`
- `email.txt`
- `review_report.json`

---

## Tone Presets

| Tone         | Description                          |
|--------------|--------------------------------------|
| professional | Polished and authoritative           |
| casual       | Friendly and conversational          |
| bold         | Direct and high-energy               |
| empathetic   | Warm and human-centered              |

---

## Demo Mode

Set `LLM_PROVIDER=mock` in `backend/.env`. The system returns realistic sample data without calling any LLM API. Perfect for demos, CI, and local development.

---

## License

MIT
