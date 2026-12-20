# Roadmap

## Current state

- [x] FastAPI content-store with PostgreSQL persistence
- [x] Candidate reservation, deduplication, moderation, and publication-state endpoints
- [x] ORM-backed Telegram moderation/publishing export
- [x] Legacy SQL moderation export retained for comparison
- [x] Local Docker Compose setup

## Next steps for a complete public demo

- [ ] Add the RSS ingestion workflow export or remove future references to it
- [ ] Add the Client Review webhook workflow export, or present the related API only
- [ ] Add automated coverage for candidate transitions and publishing recovery
- [ ] Add redacted screenshots or a short demo recording
- [ ] Choose and add a license if reuse is intended

## Hardening before any hosted deployment

- [ ] Add API authentication and request authorization
- [ ] Pin container image versions and document upgrades
- [ ] Move runtime schema changes into explicit migrations
- [ ] Add structured logs, retry policy, and alerting
- [ ] Define retention rules for source text and moderation history

## Possible later modules

- [ ] Daily advertising KPI snapshots
- [ ] CPL, CPA, CTR, and budget anomaly alerts
- [ ] AI-generated explanations for metric changes
