# AI Content Automation

A local-first portfolio project for Telegram content moderation, built with n8n, FastAPI, and PostgreSQL.

> **Status: MVP / portfolio demo.** The repository contains the content-store API and Telegram moderation/publishing workflow exports. The content intelligence and moderation workflows are included; the separate Client Review workflow is not included. The API has source-fetch and client-style endpoints, but those flows are not packaged as importable n8n workflows here.

## What is included

- PostgreSQL-backed candidate storage, URL deduplication, moderation history, metrics, and error events.
- FastAPI endpoints for candidate state changes, bounded source fetching, client style context, and style-review predictions.
- An n8n workflow for Telegram approval, rejection, editing, regeneration, and publishing through the content-store API.
- An older SQL-based moderation workflow retained as an inactive reference.
- A Docker Compose stack for local development.

## Architecture

```text
Telegram Bot API
       ↕
n8n moderation workflow ── REST API ──▶ FastAPI content-store ──▶ PostgreSQL
       │
       └── Local AI Gateway (edit / regenerate)
```

The current exports cover content intelligence, moderation and publishing. The separate client-review webhook flow is not included.

## Workflow exports

| File | Purpose |
| --- | --- |
| `workflows/01-telegram-content-intelligence-orm.json` | Content intelligence and candidate preparation (28 nodes). |
| `workflows/02-telegram-moderation-publish-orm.json` | Current moderation and publishing flow using the content-store API. |
| `workflows/02-telegram-moderation-publish.json` | Older SQL-based flow, retained as an inactive reference. |

Use one moderation workflow at a time with a given Telegram bot token. The ORM workflow polls updates through the Telegram Bot API; the legacy workflow uses an n8n Telegram Trigger.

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

The older SQL workflow expects separate Telegram and PostgreSQL n8n credentials. Do not enable it alongside the ORM workflow for the same bot.

## Content-store API

Interactive OpenAPI documentation is available at `/docs` while the stack is running.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Service health |
| POST | `/v1/candidates/reserve` | Reserve a candidate and deduplicate by key |
| POST | `/v1/source/fetch` | Fetch bounded text from a public HTTP(S) source |
| PATCH | `/v1/candidates/{id}/analysis` | Save analysis and quality-gate results |
| POST | `/v1/candidates/{id}/fail` | Record a processing failure |
| GET | `/v1/candidates/{id}` | Read a candidate |
| GET | `/v1/clients/{client_id}/style-context` | Build style context from stored history |
| POST | `/v1/candidates/{id}/style-review` | Save a style-review prediction |
| POST | `/v1/candidates/{id}/approve` | Atomically approve a pending candidate |
| POST | `/v1/candidates/{id}/publish` | Save a successful Telegram publication |
| POST | `/v1/candidates/{id}/release` | Release a publication lock for recovery |
| POST | `/v1/candidates/{id}/reject` | Reject a pending candidate |
| PATCH | `/v1/candidates/{id}/edit` | Save a moderator edit |
| POST | `/v1/errors` | Record a workflow error |
| GET | `/v1/metrics/summary` | Summarize candidate states and events |

## Security and limitations

- Compose binds n8n and content-store ports to `127.0.0.1`.
- The content-store API has no authentication. Keep it on a trusted local network; do not expose it directly to the public internet.
- Source fetching limits schemes, ports, response size, and time, and rejects private or local IP destinations.
- Workflow exports omit credential bindings and use environment-variable expressions for secrets. Assign your own credentials after import.
- This is a local demo, not a production deployment guide.

## Repository layout

```text
.
├── workflows/                  # n8n content intelligence and moderation exports
├── services/content-store/     # FastAPI service
├── sql/                        # reference PostgreSQL schema
├── docs/                       # architecture, portfolio summary, roadmap

├── docker-compose.yml
└── .env.example
```

## Project notes

- [Portfolio summary](docs/PORTFOLIO.md)
- [Architecture and current scope](docs/CONTENT_TELEGRAM_ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)

## License

No license has been selected. Until one is added, the repository is viewable but reuse rights are not granted by an open-source license.
