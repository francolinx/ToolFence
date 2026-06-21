# ToolFence — Screen/Gate Microservice

Python/FastAPI control-plane service that screens untrusted content (ingestion),
gates outbound actions (egress), and keeps a hash-chained audit log. Endpoint
shapes are **frozen** per [`../shared/CONTRACT.md`](../shared/CONTRACT.md).

## Endpoints
| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET  | `/health`            | none          | liveness |
| POST | `/api/ingest-screen` | `X-Screen-Key`| heuristics + ML classifier -> PASS/FLAG/BLOCK |
| POST | `/api/egress-gate`   | `X-Screen-Key`| risk + PII -> ALLOW/REQUIRE_APPROVAL/BLOCK |
| POST | `/api/audit`         | `X-Screen-Key`| append hash-chained row |
| GET  | `/api/audit/verify`  | `X-Screen-Key`| walk chain -> `{valid, length}` |

## How ingestion decides (tuned for high recall)
1. Deterministic heuristics: HTML comments, zero-width chars, base64 blobs,
   markdown-image exfil, non-allowlisted URL/email, "ignore previous"+verb.
2. ML classifier — HF Inference API `protectai/deberta-v3-base-prompt-injection-v2`,
   **4s timeout**. On cold start / timeout / no token it falls back to
   heuristics-only so the endpoint never hangs. Set `USE_LOCAL_MODEL=1` to run
   the model locally via `transformers` instead (needs `torch`).
3. Combine: any hard heuristic hit **or** score > 0.4 ⇒ `BLOCK`; soft signal ⇒
   `FLAG` (+ `sanitized_text` with risky spans stripped); else `PASS`.

## Run locally
```bash
cd screen-service
pip install -r requirements.txt
cp .env.example .env        # set SCREEN_KEY at minimum
set -a; . ./.env; set +a    # load env (bash)
uvicorn app:app --reload --port 8000
# in another shell:
SCREEN_KEY=dev-secret ./test/smoke.sh
```
Self-checks (no server needed): `python heuristics.py && python egress.py && python audit.py`

## Deploy to Render (persistent web service, not serverless)
`render.yaml` is included for blueprint deploys:
1. Push this repo to GitHub.
2. Render → **New → Blueprint** → pick the repo (uses `screen-service/render.yaml`),
   **or** New → Web Service with: root `screen-service`,
   build `pip install -r requirements.txt`,
   start `uvicorn app:app --host 0.0.0.0 --port $PORT`, health check `/health`.
3. Set the env vars below in the Render dashboard.

### Supabase table (one-time)
```sql
create table audit_log (
  seq int, ts text, kind text, decision text,
  detail jsonb, prev_hash text, hash text primary key
);
```

## Environment variables
| Var | Required | Notes |
|-----|----------|-------|
| `SCREEN_KEY`           | **yes** | shared secret for `X-Screen-Key` on all POST/verify calls |
| `HF_TOKEN`             | no | HF Inference token; blank ⇒ heuristics-only |
| `SUPABASE_URL`         | no | blank ⇒ in-memory audit chain only |
| `SUPABASE_SERVICE_KEY` | no | service-role key for `audit_log` inserts |
| `USE_LOCAL_MODEL`      | no | `1` ⇒ local transformers model (needs `torch`); ignores HF |

Never send real customer data through these endpoints — they are a security
control plane, not a data store.
