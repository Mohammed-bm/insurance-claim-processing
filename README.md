# AI Claim Processing Pipeline

Upload a medical insurance claim PDF and get structured JSON back: patient identity,
discharge summary and an itemized bill with deterministic totals. Runs entirely locally
with Ollama. No claim data leaves your machine.

Stack: **FastAPI · LangGraph · Ollama · PostgreSQL · SQLAlchemy/Alembic · React + TypeScript (Vite)**

## Features
- JWT authentication with Argon2 password hashing
- Per-user claim isolation: other users' claims return 404
- Secure PDF storage with random file names, size limit and magic-byte check
- Background processing with status tracking (`queued → processing → completed | partial | failed`)
- Hybrid page classification (rules first, LLM fallback) and page-level routing
- Bill totals calculated in Python, never by the LLM
- Pydantic schema validation, partial-failure tolerance, retry endpoint
- React UI: register, login, upload, history, claim details with extracted JSON

## Architecture
```
React (Vite) ──/api──▶ FastAPI ──▶ PostgreSQL (users, claims, claim_documents, claim_results)
                          │
                          ├──▶ storage/<user_id>/<uuid>.pdf
                          └──▶ background job ──▶ LangGraph ──▶ Ollama
                                  Segregator → ID / Discharge / Bill agents → Aggregator
```

## Project structure
```
app/
  agents/      LLM agents (segregator, id, discharge, bill, claim form)
  api/         auth, claims, documents routers and dependencies
  core/        password hashing and JWT
  db/          SQLAlchemy models, session
  graph/       LangGraph state and workflow
  services/    pdf loading, file storage, pipeline, background processor
  validation/  validator and decision logic
alembic/       database migrations
frontend/      React + TypeScript app
tests/         pytest suite
scripts/       end-to-end test, OpenAPI export
```

## Quick start

**Prerequisites:** Python 3.10+, Node 20+, Docker Desktop, [Ollama](https://ollama.com)

```bash
# 1. Configuration
cp .env.example .env          # then edit: set POSTGRES_PASSWORD, DATABASE_URL, SECRET_KEY
python -c "import secrets; print(secrets.token_urlsafe(32))"   # use as SECRET_KEY

# 2. Database
docker compose up -d
python -m venv venv && source venv/bin/activate     # Windows: venv\Scripts\activate
pip install -r requirements.txt
alembic upgrade head

# 3. LLM
ollama pull llama3.1:8b

# 4. Backend
uvicorn app.main:app --reload          # http://127.0.0.1:8000/docs

# 5. Frontend (new terminal)
cd frontend && npm install && npm run dev      # http://localhost:5173
```

Run with a single uvicorn worker. Background jobs run in-process.

## Configuration
All settings are environment variables (see `.env.example`).

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLAlchemy URL for PostgreSQL |
| `SECRET_KEY` | JWT signing key, at least 32 characters |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime (default 60) |
| `STORAGE_DIR` | Where PDFs are stored (default `storage`) |
| `MAX_FILES`, `MAX_FILE_MB` | Upload limits |
| `CORS_ORIGINS` | Allowed browser origins, comma-separated |
| `LOG_LEVEL`, `LOG_DIR` | Logging |

## API
Interactive docs: `/docs` (Swagger) and `/redoc`. Static spec: `docs/openapi.json`.

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Form login, returns JWT |
| GET | `/api/auth/me` | Current user |
| POST | `/api/process` | Upload one PDF (`claim_id`, `file`), returns 202 |
| POST | `/process-claim` | Upload several PDFs |
| GET | `/api/claims` | Your claims |
| GET | `/api/claims/{claim_id}` | Claim with extracted JSON |
| GET | `/api/claims/{claim_id}/status` | Processing status |
| POST | `/api/claims/{claim_id}/retry` | Re-run a failed or partial claim |
| GET | `/api/claims/{claim_id}/documents` | Stored files |
| GET | `/api/documents/{id}/download` | Download (`?inline=true` to view) |
| DELETE | `/api/documents/{id}` | Delete a file |
| GET | `/health`, `/health/ready` | Liveness / database check |

Errors share one shape:
`{"status":"error","request_id":"...","error":{"code":"...","message":"...","details":...}}`

### Example
```bash
curl -X POST localhost:8000/api/auth/register -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","password":"StrongPass123"}'
TOKEN=$(curl -s -X POST localhost:8000/api/auth/login \
  -d "username=me@example.com&password=StrongPass123" | python -c "import sys,json;print(json.load(sys.stdin)['access_token'])")
curl -X POST localhost:8000/api/process -H "Authorization: Bearer $TOKEN" \
  -F claim_id=CLAIM123 -F file=@final.pdf
curl localhost:8000/api/claims/CLAIM123/status -H "Authorization: Bearer $TOKEN"
curl localhost:8000/api/claims/CLAIM123 -H "Authorization: Bearer $TOKEN"
```

## Status lifecycle
`queued` waiting for its turn · `processing` pipeline running · `completed` all sections extracted ·
`partial` finished but some sections are empty (see `error`) · `failed` pipeline error (see `error`, then retry).
Claims left in flight by a server restart are marked `failed` on startup.

## Testing
```bash
pytest -q                                    # fast tests: SQLite, mocked LLM
python scripts/e2e.py path/to/claim.pdf      # full stack: needs Docker DB, Ollama, running server
```

## Troubleshooting
| Symptom | Fix |
|---|---|
| `relation "users" does not exist` | Run `alembic upgrade head` |
| App won't start, `secret_key` error | `SECRET_KEY` missing or shorter than 32 characters |
| `password authentication failed` | `DATABASE_URL` password doesn't match `POSTGRES_PASSWORD` (re-create the volume with `docker compose down -v` if you changed it) |
| Port 5432/5433 in use | Change `POSTGRES_PORT` and `DATABASE_URL` |
| 503 `llm_unavailable` | Start Ollama and `ollama pull` the model, then use retry |
| Claim `failed` after restart | Expected; call `/retry` |

## Security notes
Passwords hashed with Argon2id. Files are stored under random names outside any public path and served only to their owner. Users can't see whether other users' claim IDs exist (404). Claim contents are never written to logs. For production: HTTPS, a secrets manager, a real job queue, and httpOnly-cookie auth.

## Roadmap
Confidence scores per agent · human review queue · embedding-based clustering · model fallback · OCR for scanned PDFs · Celery/ARQ job queue

## License
MIT © 2025. Author: Mohammed Ahmed