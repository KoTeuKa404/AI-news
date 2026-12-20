# Portfolio case study

## AI-assisted Telegram content moderation

A local-first prototype that combines n8n, FastAPI, PostgreSQL, and Telegram. It focuses on editorial approval and safe recovery around publishing.

### Implemented in this repository

- FastAPI content store backed by PostgreSQL.
- Candidate reservation and deduplication.
- Bounded fetching of public article text.
- Analysis, quality-gate, moderation, error, and metric records.
- Atomic approval and publication-state handling to reduce duplicate posts.
- Telegram moderation workflow for approval, rejection, edits, regeneration, and publishing.
- API endpoints for client style context and review predictions.

### Included n8n exports

The repository contains an ORM-backed moderation/publishing workflow and an older SQL-based reference workflow. The RSS ingestion workflow and Client Review webhook workflow are not part of this snapshot.

### Technology

n8n · Python · FastAPI · SQLAlchemy · PostgreSQL · REST API · Telegram Bot API · Docker Compose · OpenAI-compatible AI Gateway

### Demo scope

This portfolio MVP shows workflow orchestration paired with an API and transactional state management. The content-store API has no authentication, and Compose binds ports to localhost. It is not configured for public production deployment.
