# Veridex (Hybrid Search RAG) - College Project Quick Start

This guide tells you exactly what environment variables to provide and how to run the project simply for a college assignment/demo.

## 📋 Environment Variables (.env file)

Copy `.env.example` to `.env` and the project already includes a simplified `.env` created for you. Here's what matters:

### Required (already configured in `.env`):

| Variable | Value | Why |
|---|---|---|
| `ENVIRONMENT` | `development` | Tells the app it's local development |
| `LOG_LEVEL` | `INFO` | Basic logging |
| `OBSERVABILITY_ENABLED` | `false` | Disables verbose request logging |
| `SECURITY_HEADERS_ENABLED` | `false` | **Bypasses verbose security headers** (X-Content-Type-Options, X-Frame-Options, etc.) |
| `CORS_ENABLED` | `true` | Enables CORS for local frontend-dev communication |
| `CORS_ALLOWED_ORIGINS` | `["http://localhost:3000","http://127.0.0.1:3000"]` | Allows your frontend at port 3000 |
| `API_AUTH_ENABLED` | `false` | **Bypasses API key authentication** - no X-API-Key header needed |
| `API_AUTH_PROTECT_SEARCH` | `false` | Allows search routes without auth |
| `DENSE_EMBEDDING_PROVIDER` | `sentence_transformers` | Uses local ML models (no GPU needed) |
| `DENSE_EMBEDDING_DIMENSIONS` | `384` | Matches sentence-transformers all-MiniLM-L6-v2 |
| `GENERATION_PROVIDER` | `deterministic` | Uses built-in deterministic generator (no API key needed) |
| `QDRANT_URL` | `http://localhost:6333` | Local Qdrant vector database |
| `QDRANT_API_KEY` | *(leave empty)* | Local Qdrant doesn't need auth |
| `QDRANT_HEALTH_TIMEOUT_SECONDS` | `3.0` | How long to wait for Qdrant to start |
| `CONTEXT_INCLUDE_METADATA_HEADERS` | `false` | Reduces verbose context output |
| `GROUNDED_ANSWER_RATE_LIMIT_ENABLED` | `false` | Disables rate limiting for testing |

### NOT needed (already set to safe defaults):

- `GEMINI_API_KEY` - Not used when `DENSE_EMBEDDING_PROVIDER=sentence_transformers`
- `OPENAI_API_KEY` - Not used when `GENERATION_PROVIDER=deterministic`
- `API_AUTH_KEY_SHA256` - Not needed when `API_AUTH_ENABLED=false`
- `TRUSTED_HOSTS` - Already includes localhost/127.0.0.1

## 🚀 How to Run

### 1. Start Qdrant (vector database)

```powershell
cd C:\Users\navya\Downloads\Veridex-main\Veridex-main
docker compose up -d qdrant
```

Wait for Qdrant to be healthy (check with `docker compose ps`).

### 2. Start the Backend API

```powershell
cd C:\Users\navya\Downloads\Veridex-main\Veridex-main
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

The backend will be available at `http://127.0.0.1:8000/api/v1`

### 3. Start the Frontend

```powershell
cd C:\Users\navya\Downloads\Veridex-main\Veridex-main\frontend
npm ci
npm run dev
```

The frontend will be available at `http://localhost:3000`

### 4. Test it works

Open your browser to `http://localhost:3000`

- **Health check**: Visit `http://127.0.0.1:8000/api/v1/health`
- **System status**: Visit `http://127.0.0.1:8000/api/v1/system`

## ✅ What's Been Bypassed/Simplified

For your college project, these "verbose" things have been simplified:

| Item | Original | Simplified |
|---|---|---|
| **Security Headers** | Enabled by default (X-Content-Type-Options, X-Frame-Options, CSP, Referrer-Policy, Permissions-Policy, CORP, CSP) | `SECURITY_HEADERS_ENABLED=false` - completely disabled |
| **API Key Auth** | Required for search/answer routes; must provide `X-API-Key` header | `API_AUTH_ENABLED=false` - no auth header required |
| **Gemini Embeddings** | Requires API key and internet access | `DENSE_EMBEDDING_PROVIDER=sentence_transformers` - local models only |
| **OpenAI Generation** | Requires API key | `GENERATION_PROVIDER=deterministic` - built-in generator |
| **Rate Limiting** | Grounded answers limited to 10 requests/minute | `GROUNDED_ANSWER_RATE_LIMIT_ENABLED=false` |
| **Observability Logging** | Structured JSON logs for every request | `OBSERVABILITY_ENABLED=false` |
| **CORS** | Disabled by default, complex config | `CORS_ENABLED=true` with simple localhost origins |
| **Metadata in Context** | Include metadata headers in retrieval context | `CONTEXT_INCLUDE_METADATA_HEADERS=false` |

## 📁 Project Structure (relevant parts)

```
Veridex-main/
├── .env                    ← Your environment config (already simplified!)
├── docker-compose.yml      ← Starts API, Frontend, and Qdrant
├── backend/                ← FastAPI application
├── frontend/               ← React + Vite SPA
├── requirements-vercel.txt ← Python deps (not needed for local run)
└── package.json            ← Node.js deps
```

## 🐛 Troubleshooting

### Qdrant not starting?
- Ensure Docker is running
- Check: `docker compose logs qdrant`
- Make sure ports 6333/6334 aren't already in use

### Frontend can't connect to backend?
- Ensure backend is running on port 8000
- The frontend `.env.example` has `VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1`

### Error about missing Python modules?
- Activate venv: `.\.venv\Scripts\Activate.ps1`
- Install deps: `pip install -e ".[dev]"`

### Want to enable some features later?
Just edit the `.env` file and restart the backend. The app reads all config from `.env` via Pydantic Settings.

## 🎓 For College Demo

This setup lets you:
1. ✅ **Run end-to-end** without any API keys
2. ✅ **Upload documents** (TXT, MD, PDF, DOCX)
3. ✅ **Search** via dense/sparse/hybrid retrieval
4. ✅ **Get grounded answers** with citations (using deterministic generation)
5. ✅ **No verbose security headers** in responses
6. ✅ **No X-API-Key header** required in requests
7. ✅ **Works locally** on any Windows/macOS/Linux machine with Docker

---

*Generated from `.env` configuration. For production, you'd need to add proper API keys and configure for Vercel/Qdrant Cloud.*