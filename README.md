# AI Help Desk Assistant

An AI-powered IT help desk assistant built with **FastAPI** and the **Claude (Anthropic)** API.  
Generates support recommendations, guides users through step-by-step troubleshooting workflows, and builds a searchable knowledge base from resolved tickets.

---

## Features

| Feature | Description |
|---|---|
| **Issue Analysis** | Paste a problem description and get an instant AI-categorised severity assessment + recommended first steps |
| **Support Chat** | Conversational AI chat with full session context |
| **Guided Workflows** | Interactive step-by-step workflows for Password Reset, Software Installation, Network Connectivity, and Device Troubleshooting |
| **Troubleshooting Templates** | Seeded library of reusable IT procedures — create, browse, and filter by category |
| **Knowledge Base** | AI-generates structured articles from resolved tickets; searchable and persistently stored |

---

## Quick Start

### 1. Clone and set up

```bash
git clone https://github.com/YOUR_USERNAME/ai-helpdesk-assistant.git
cd ai-helpdesk-assistant

python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Configure API key

```bash
cp .env.example .env
# Edit .env and add your Anthropic API key:
#   ANTHROPIC_API_KEY=sk-ant-...
```

Get a key at https://console.anthropic.com

### 3. Run

```bash
python start.py
```

Open **http://localhost:8000** in your browser.

---

## Project Structure

```
ai-helpdesk-assistant/
├── app/
│   ├── main.py             # FastAPI app entry point
│   ├── api/routes.py       # All REST endpoints
│   ├── core/
│   │   ├── ai_engine.py    # Claude API calls (analyze, workflow, chat, KB gen)
│   │   ├── templates.py    # Template CRUD (JSON file store)
│   │   └── knowledge_base.py # KB article CRUD (JSON file store)
│   ├── models/schemas.py   # Pydantic request/response models
│   └── static/             # Frontend (HTML + CSS + vanilla JS)
├── data/
│   ├── templates/          # Seeded troubleshooting templates (JSON)
│   └── knowledge_base/     # Generated KB articles (git-ignored)
├── start.py                # Convenience startup script
└── requirements.txt
```

---

## API Reference

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/analyze` | Analyze an issue (category, severity, steps) |
| `POST` | `/api/chat` | General support chat |
| `POST` | `/api/workflow/step` | Get next guided workflow step |
| `GET` | `/api/templates` | List all templates (filter by `?category=`) |
| `POST` | `/api/templates` | Create a new template |
| `DELETE` | `/api/templates/{id}` | Delete a template |
| `POST` | `/api/kb/generate` | Generate a KB article with AI |
| `GET` | `/api/kb` | List KB articles (search with `?search=`) |
| `GET` | `/api/kb/{id}` | Get a specific KB article |
| `DELETE` | `/api/kb/{id}` | Delete a KB article |

---

## Configuration

All configuration is via environment variables in `.env`:

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Your Anthropic API key |

---

## License

MIT
