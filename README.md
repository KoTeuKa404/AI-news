# AI News

AI-powered news collection, analysis, moderation, and Telegram publishing built with n8n, FastAPI, and PostgreSQL.

## Features

- PostgreSQL-backed candidate storage, URL deduplication, moderation history, metrics, and error events.
- FastAPI endpoints for candidate state changes, bounded source fetching, client style context, and style-review predictions.
- An n8n workflow for Telegram approval, rejection, editing, regeneration, and publishing through the content-store API.
- A Docker Compose stack for local development.

## Architecture

```text
Telegram Bot API
       ↕
n8n moderation workflow ── REST API ──▶ FastAPI content-store ──▶ PostgreSQL
       │
       └── Local AI Gateway (edit / regenerate)
```

## Workflow exports

| File | Purpose |
| --- | --- |
| `workflows/01-telegram-content-intelligence-orm.json` | Content intelligence and candidate preparation (28 nodes). |
| `workflows/02-telegram-moderation-publish-orm.json` | Current moderation and publishing flow using the content-store API. |

Use one moderation workflow at a time with a given Telegram bot token. The ORM workflow polls updates through the Telegram Bot API.

## Run locally

### Requirements

- Docker Desktop with Docker Compose
- An OpenAI-compatible AI Gateway
- A Telegram bot, review chat, and target channel

### 1. Configure the environment

```powershell
Copy-Item .env.example .env
```

Set the values in `.env`, including the database password, a long random n8n encryption key, AI Gateway key, Telegram bot token, review chat ID, target channel ID, and moderator user IDs.

The `.env` file is ignored by Git. Keep real credentials there; use `.env.example` only for placeholders.

### 2. Start the stack

```bash
docker compose up -d --build
```

Local endpoints:

- n8n: http://localhost:5678
- content-store health: http://localhost:18090/health
- content-store API docs: http://localhost:18090/docs

### 3. Import the workflow

Import both ORM workflow exports into n8n. Review the nodes, create an OpenAI-compatible `Local AI Gateway` credential and assign it to each AI model node, and confirm the Telegram and moderator environment variables before enabling the workflow.

## Content-store API

Interactive OpenAPI documentation is available at `/docs` while the stack is running. The API handles candidate storage, source fetching, analysis, moderation, publishing, and metrics.

## Security and limitations

- Compose binds n8n and content-store ports to `127.0.0.1`.
- The content-store API has no authentication. Keep it on a trusted local network; do not expose it directly to the public internet.
- Source fetching limits schemes, ports, response size, and time, and rejects private or local IP destinations.
- Workflow exports omit credential bindings and use environment-variable expressions for secrets. Assign your own credentials after import.

## Repository layout

```text
.
├── workflows/                  # n8n content intelligence and moderation exports
├── services/content-store/     # FastAPI service
├── sql/                        # reference PostgreSQL schema
├── docs/                       # technical documentation

├── docker-compose.yml
└── .env.example
```

## Documentation

- [Architecture and current scope](docs/CONTENT_TELEGRAM_ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)

## License

No license has been selected. Until one is added, the repository is viewable but reuse rights are not granted by an open-source license.
