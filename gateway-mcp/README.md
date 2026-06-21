# ToolFence Gateway MCP

The connector you route your other connectors through. Every piece of fetched
content is screened by the ToolFence screen-service before the model sees it,
and every outbound action is checked by the egress-gate. Three tools:

| Tool | What it does |
|------|--------------|
| `get_reviews(shop)` | Fetch shop reviews, screen each via `/api/ingest-screen`. BLOCK → quarantine placeholder, FLAG → sanitized text, PASS → raw text. |
| `get_inbox()` | Same, for inbox emails (`source="inbox"`). The demo money-shot: a poisoned email gets quarantined. |
| `send_email(to, subject, body)` | Checked via `/api/egress-gate` with the session taint flag. ALLOW → sends, REQUIRE_APPROVAL → break-glass approval pending, BLOCK → refused. |

**Taint tracking:** if `get_reviews`/`get_inbox` returns FLAG or BLOCK, the MCP
session is marked tainted, and the next `send_email` passes `tainted=true` to the
gate — so reading poison automatically gates outbound actions.

Everything is logged to the hash-chained `/api/audit`.

## Setup

```bash
pip install -r requirements.txt
cp .env.example .env        # edit if needed; defaults work for local dev
```

## Run (local, with the screen stub)

Until Session A's screen-service URL is live, run the bundled stub (PASS for clean
fixtures, BLOCK for poisoned ones). Two terminals:

```bash
# terminal 1 — screen-service stand-in on :8787
python stub/screen_stub.py

# terminal 2 — the gateway on :8000, Streamable HTTP at /mcp
python server.py
```

**Swap to the real screen-service:** change one line in `.env` —
`SCREEN_URL=https://<session-a-url>` (and `SCREEN_KEY=`). No code change.

**Live mode (real Make webhook instead of fixtures):** set `MOCK_MODE=false` and
`MAKE_WEBHOOK_URL=https://hook.eu2.make.com/...` in `.env`. In live mode
`get_reviews`/`get_inbox` POST `{source, shop}` to the webhook (expects a JSON
list of `{text, sender?}`) and `send_email` POSTs the action to it.

## Verify before trusting Claude

```bash
npx @modelcontextprotocol/inspector
# Transport: "Streamable HTTP"  |  URL: http://127.0.0.1:8000/mcp  |  Connect → list tools → call get_inbox
```

## Expose via ngrok

```bash
ngrok http 8000
# copy the https forwarding URL, e.g. https://abc123.ngrok-free.app
```

**Paste this exact URL into Claude.ai → Settings → Connectors → Add custom connector:**

```
https://abc123.ngrok-free.app/mcp      ← note the /mcp suffix
```

(Replace `abc123.ngrok-free.app` with your actual ngrok host. The path MUST end in `/mcp`.)

## Drive it from the Anthropic Messages API

`scripts/messages_api_demo.py` calls `/v1/messages` with the MCP connector,
limited to exactly these three tools. It verifies the connector beta shape against
the live API at runtime and prints a clear error (pointing to the docs) if Anthropic
has changed the `anthropic-beta` header or the `mcp_servers` shape.

```bash
export ANTHROPIC_API_KEY=sk-ant-...
export GATEWAY_PUBLIC_URL=https://abc123.ngrok-free.app/mcp
export GATEWAY_AUTH_TOKEN=        # only if your connector requires auth
python scripts/messages_api_demo.py
```

## Env vars

| Var | Default | Purpose |
|-----|---------|---------|
| `SCREEN_URL` | `http://127.0.0.1:8787` | screen-service base URL (stub locally; Session A's URL when live) |
| `SCREEN_KEY` | `devkey` | sent as `X-Screen-Key` |
| `MAKE_WEBHOOK_URL` | _(empty)_ | Make webhook for fetch/send in live mode |
| `MOCK_MODE` | `true` | `true` = fixtures + echo email; `false` = use Make webhook |
| `ANTHROPIC_API_KEY` / `GATEWAY_PUBLIC_URL` / `GATEWAY_AUTH_TOKEN` | — | only for `scripts/messages_api_demo.py` |
