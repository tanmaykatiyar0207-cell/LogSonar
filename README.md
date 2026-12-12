# LogSonar — Incident Log Analyzer

LogSonar condenses noisy production logs in code before consulting an LLM (Google Gemini), surfacing a severity-coded timeline, evidence-linked root-cause hypotheses, and actionable debugging steps without inventing facts.

---

## Problem & Goal

During outages, on-call engineers scan thousands of repetitive log lines under time pressure. Downstream symptoms (such as repeated `502 Bad Gateway` or `504 Gateway Timeout` errors) drown out the small, earlier trigger (such as a pre-spike `WARN` or `OOM` event), inflating Mean Time to Resolution (MTTR).

LogSonar solves this with a two-stage approach:
1. **Deterministic condensation in Node.js/TypeScript** (parse, redact secrets, group templates, detect spike onset, rank clues, enforce a token budget).
2. **Grounded LLM reasoning with Gemini**, strictly validated against schema and real evidence IDs (`E1`, `E2`, ...), with an explicit `"not enough evidence"` fallback when logs lack an outage clue.

---

## Stack

- **Frontend**: React, TypeScript, Tailwind CSS, Vite (single light-theme underwater UI with toggleable click ripples, bubbles, Web Audio drop sound, vibration, and `prefers-reduced-motion` support)
- **Backend**: Node.js, Express, TypeScript, Zod
- **LLM**: Google Gemini (`gemini-3.5-flash-lite`) via REST API — key stored strictly in `.env` (gitignored)
- **No database, login, agents, or vector store**

---

## Setup & Running Locally

### 1. Install dependencies
```bash
npm install
```

### 2. Configure `.env`
Copy `.env.example` to `.env` and add your Gemini API key:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
PORT=3001
```

### 3. Run in development (Vite + Express)
```bash
npm run dev
```
- Frontend dev server: `http://localhost:5173` (proxies `/api/*` to Express)
- Backend API server: `http://localhost:3001`

### 4. Build & run in production mode (single server)
```bash
npm run build
npm start
```
Express automatically serves the built frontend from `client/dist/` alongside `/api/health`, `/api/samples`, and `/api/analyze` on `http://localhost:3001`.

### 5. Run tests & benchmark evaluation
```bash
npm test        # Offline unit tests for parser, redactor, grouper, ranker, and validator
npm run eval    # Live 10-incident benchmark comparing LogSonar vs Last-35-Lines baseline
```

---

## Pipeline & Design Choices

1. **Input Limits (`server/src/pipeline/parser.ts`)**: Enforces a `2.0 MB` / `20,000` line limit on pasted text and `.log`/`.txt` uploads.
2. **Multiline & Zero-Drop Parsing**: Supports ISO service logs, nginx access logs, and nginx error logs. Keeps Python `Traceback` blocks and indented stack frames attached to their parent `LogEvent`. Unparsed lines (e.g. `kernel: Out of memory`) are preserved as `parsed: false` events rather than dropped silently.
3. **Secret Redaction First (`server/src/pipeline/redactor.ts`)**: Scrubs `Bearer`/`Basic` headers, database URI passwords (including `@` inside passwords), `password=`/`token=`/`api_key=` pairs, and common API key prefixes (`sk_live_`, `AIza`, `ghp_`, `AKIA`) while avoiding false positives on code expressions like `os.environ[...]`.
4. **Template Grouping (`server/src/pipeline/grouper.ts`)**: Masks embedded timestamps, UUIDs, hex addresses, IPv4 addresses, query values, prefixed IDs (`req-`, `ord-`, `u-`), and numbers **while keeping HTTP status codes intact** (`200`, `401`, `404`, `429`, `500`, `502`, `503`, `504`). Tracks count, first/last seen, line range, redacted example, and stack trace.
5. **Spike-Aware Ranking & Token Budget (`server/src/pipeline/ranker.ts`)**:
   - Detects error spike onset from the earliest 10-second burst (`>= 3` `ERROR`/`CRITICAL` events, stepping back up to 15s for a triggering error).
   - Scores clusters by severity, rarity (`25 / sqrt(count)` for non-`INFO`/`DEBUG` clusters), and proximity to spike onset (with line-number fallback for un-timestamped lines).
   - Explicitly flags and reserves budget slots for **rare pre-spike warnings** (`WARN`, `count <= 3` within 60s before spike onset) within a `1,800`-token summary budget.
6. **Prompt Hardening & Validation (`server/src/pipeline/llm.ts`)**:
   - Sends only the condensed summary inside `<UNTRUSTED_LOG_SUMMARY>` tags and instructs Gemini to treat log text strictly as untrusted data.
   - Validates output JSON with Zod and strips any hallucinated evidence ID not present in the condensed summary.
   - Instructs the model to return `insufficientEvidence: true` and `hypotheses: []` rather than guessing when logs show only routine traffic.

---

## Evaluation Results

Tested across **10 labeled incidents** (`7 dev` + `3 unseen` held-out during pipeline tuning) with planted root causes, rare pre-spike clues, misleading noise (`404` scans, cache misses, legacy TLS warnings), and one healthy/no-outage incident (`dev-07`). Ground-truth answers in `server/src/data/incidents/manifest.json` are never sent to the LLM.

Baseline comparison: sending the raw **Last 35 non-empty lines** directly to Gemini.

| Split | Raw Tokens | LogSonar Tokens (Avg Reduction) | LogSonar Top-1 | LogSonar Top-3 | Last-35 Tokens | Last-35 Top-1 | Last-35 Top-3 |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Dev (`n=7`)** | `25,838` | `3,296` (`86.5%`) | `7/7 (100%)` | `7/7 (100%)` | `7,058` | `5/7 (71%)` | `5/7 (71%)` |
| **Unseen (`n=3`)** | `11,172` | `1,471` (`86.8%`) | `3/3 (100%)` | `3/3 (100%)` | `3,037` | `2/3 (67%)` | `2/3 (67%)` |
| **All (`n=10`)** | `37,010` | `4,767` (`86.6%`) | **`10/10 (100%)`** | **`10/10 (100%)`** | `10,095` | `7/10 (70%)` | `7/10 (70%)` |

LogSonar used **86.6% fewer tokens** than raw logs (and **52.8% fewer tokens** than Last-35-Lines) while preserving pre-spike clues that tail-slicing lost under symptom floods (`dev-01`, `dev-02`, `unseen-01`).

---

## Deployment (Single-Service Node/Express)

LogSonar deploys as a single Node.js web service (e.g., on Render using [`render.yaml`](render.yaml) or Railway):
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Health Check**: `/api/health`
- **Environment Variables**:
  - `GEMINI_API_KEY` (required)
  - `GEMINI_MODEL` (optional, defaults to `gemini-3.5-flash-lite`)
  - `PORT` (provided by platform, defaults to `3001`)

---

## Limitations

- **Format coverage**: Regex parsing targets ISO service logs, nginx access/error logs, and Python tracebacks. Custom JSON logs or exotic formats fall back to `parsed: false` (preserved, not dropped, but without structured service/timestamp extraction).
- **Token estimation**: Uses a deterministic `chars / 4` estimate rather than a model-specific tokenizer.
- **Scale & persistence**: Runs in memory with a `2 MB` / `20,000` line limit per request and stores no incident history.
- **Benchmark scope**: Accuracy was measured on 10 constructed outage logs (`65–190` lines each); real multi-megabyte production logs may require tuning the token budget or service-specific masking rules.
