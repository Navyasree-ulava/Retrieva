# Retrieva

A small RAG app. Upload documents, search them, and get answers with citations.

- **Dense retrieval** finds passages by meaning (MiniLM sentence embeddings).
- **Sparse retrieval** finds passages by keywords (hashed term-frequency vectors).
- **Hybrid retrieval** fuses both rankings with weighted Reciprocal Rank Fusion.
- **Grounded answers** come from an LLM (Gemini or Grok) that may only use the retrieved passages. Every claim is cited as `[Source N]`, and the app says so when the documents don't contain the answer.

Supported files: `.txt`, `.md`, `.pdf` (text-based), `.docx`.

## Run it

You need Python 3.11 or 3.12 and Node 18+.

```bash
pip install -e ".[dev]"
cp .env.example .env            # then add your LLM_API_KEY
uvicorn app.main:app --app-dir backend --reload
```

```bash
npm --prefix frontend install
npm --prefix frontend run dev   # open http://localhost:5173
```

The first upload downloads the embedding model (about 90 MB) and takes a moment.

Prefer one process? Run `npm --prefix frontend run build` once, and the backend serves the UI at http://localhost:8000.

## Configuration

Everything is in `.env` (see `.env.example`).

| Variable | Purpose | Default |
| --- | --- | --- |
| `LLM_PROVIDER` | `gemini` or `grok` | `gemini` |
| `LLM_API_KEY` | Your Gemini or Grok key. Needed only for answers; upload and search work without it. | empty |
| `LLM_MODEL` | Optional. Only set it if the default model name is rejected. | provider default |

Embeddings run locally, so the LLM key is the only credential. Vectors are saved in `./data/qdrant`. Advanced options, all optional: `QDRANT_PATH` (different data folder), `QDRANT_URL` (use a Qdrant server) and `MAX_UPLOAD_MB` (default 10).

### Getting an API key

- **Gemini (free tier available):** open [Google AI Studio](https://aistudio.google.com/apikey), sign in with a Google account, click **Create API key**, and copy it.
- **Grok:** sign in at the [xAI console](https://console.x.ai), open **API Keys**, create a key, and copy it. xAI may require adding credit before the key works.

Then in `.env`:

```
LLM_PROVIDER=gemini     # or grok
LLM_API_KEY=your-key-here
```

If you see "has no model named …", model names change over time: copy a current name from the provider's docs into `LLM_MODEL`.

Tuning values (chunk size, RRF constant, weights) are plain constants in the code.

## How it works

```
upload -> extract text -> chunk (200 words, 40 overlap)
       -> dense vector + sparse vector per chunk -> Qdrant

question -> dense search (top 20) \
                                   >-- weighted RRF --> top passages -> LLM -> cited answer
         -> sparse search (top 20) /
```

- **RRF:** a chunk's score is the sum of `weight / (60 + rank)` over the two lists, with weight 1.5 for dense and 1.0 for sparse. Ties break on best rank, then chunk ID.
- **Sparse vectors:** each token is hashed to an index and weighted `(k1+1)·tf / (k1+tf)` with `k1 = 1.2`. This is BM25-style term-frequency scoring without IDF or length normalization, not full BM25.
- **Answers:** the top passages are numbered and sent to the model with strict instructions. The reply's citation markers are checked against the sources that were actually supplied, with one retry. If nothing relevant is retrieved the model is not called. If the model says the context is insufficient, no citations are returned.
- **Retrieval details:** the UI can show matching passages in dense, sparse or hybrid mode, with each branch's rank, raw score and RRF contribution.

## Project layout

```
backend/app/
  main.py        app setup
  api.py         routes
  schemas.py     request and response models
  config.py      settings from .env
  loaders.py     txt / md / pdf / docx text extraction
  chunking.py    normalization and chunking
  embeddings.py  dense embeddings
  sparse.py      sparse keyword vectors
  store.py       Qdrant (local folder or server)
  indexing.py    upload -> chunks -> vectors -> store
  search.py      dense, sparse and hybrid search
  rrf.py         Reciprocal Rank Fusion
  answer.py      prompt, Gemini/Grok call, citation checks
frontend/src/    one page: documents, questions, answers, sources
```

## Security notes

- There is no login. The app is meant for one person on their own machine, and `uvicorn` listens on `127.0.0.1` by default. If you expose it to a network, put authentication in front of it.
- Uploads are limited to four extensions and a size cap, the filename is reduced to its base name, files are parsed from a temporary folder that is deleted afterwards, and request fields are validated.
- Your API key lives only in `.env`, which is git-ignored, and is never sent to the browser.

## Tests

```bash
pytest                          # backend (uses a fake embedder and LLM; no key needed)
npm --prefix frontend test      # frontend
```

Two sample PDFs are in `datasets/sample-documents/`. Upload both, then try:

- "What is the initial response target for a P1 critical issue?"
- "What does the fusion layer do, and which document describes the support hours?"
- "What is the CEO's salary at Aster Labs?" (not in the documents, so you get the insufficient-context answer)
