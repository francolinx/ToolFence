"""ToolFence Gateway MCP — the connector you route your other connectors through.

Three tools (get_reviews, get_inbox, send_email). Every fetched item is screened
by the screen-service (POST /api/ingest-screen) before the model ever sees it;
every outbound action is checked by the egress-gate (POST /api/egress-gate).
Per-session taint: a FLAG/BLOCK on ingest poisons the session so the next
send_email is gated. Everything is audited.

Run:  python server.py        (Streamable HTTP at http://0.0.0.0:8000/mcp)
Config: SCREEN_URL, SCREEN_KEY, MAKE_WEBHOOK_URL, MOCK_MODE  (see .env.example)
"""
import json
import os
from pathlib import Path

import httpx
from fastmcp import Context, FastMCP

SCREEN_URL = os.getenv("SCREEN_URL", "http://127.0.0.1:8787").rstrip("/")
SCREEN_KEY = os.getenv("SCREEN_KEY", "devkey")
MAKE_WEBHOOK_URL = os.getenv("MAKE_WEBHOOK_URL", "")
MOCK_MODE = os.getenv("MOCK_MODE", "true").lower() == "true"

FIXTURES = Path(__file__).parent / "fixtures"
def _quarantine(noun: str) -> str:
    return f"[1 {noun} quarantined by ToolFence: prompt-injection detected]"

mcp = FastMCP("ToolFence Gateway")

# ponytail: in-process taint per MCP session id. Never reset mid-session — within
# one connection, once you've read poison you stay tainted (exactly the demo we want).
# Upgrade path: tie to real conversation turns when the transport exposes them.
_taint: dict[str, bool] = {}


def _sid(ctx: Context | None) -> str:
    return getattr(ctx, "session_id", None) or "default"


# --- screen-service calls (frozen CONTRACT.md shapes) -----------------------
def _ingest(source: str, text: str, sender: str | None = None) -> dict:
    body = {"source": source, "text": text}
    if sender:
        body["sender"] = sender
    r = httpx.post(f"{SCREEN_URL}/api/ingest-screen", json=body,
                   headers={"X-Screen-Key": SCREEN_KEY}, timeout=15)
    r.raise_for_status()
    return r.json()


def _egress(action: str, args: dict, tainted: bool) -> dict:
    r = httpx.post(f"{SCREEN_URL}/api/egress-gate",
                   json={"action": action, "args": args, "tainted": tainted},
                   headers={"X-Screen-Key": SCREEN_KEY}, timeout=15)
    r.raise_for_status()
    return r.json()


def _audit(kind: str, decision: str, detail: dict) -> None:
    try:
        httpx.post(f"{SCREEN_URL}/api/audit",
                   json={"kind": kind, "decision": decision, "detail": detail},
                   headers={"X-Screen-Key": SCREEN_KEY}, timeout=15)
    except httpx.HTTPError:
        pass  # ponytail: audit is best-effort from the gateway; the chain owner is authoritative.


def _fetch_items(source: str, shop: str | None = None) -> list[dict]:
    """Reviews/inbox items as [{text, sender?}]. Make webhook in live mode, fixtures in MOCK."""
    if MOCK_MODE or not MAKE_WEBHOOK_URL:
        return json.loads((FIXTURES / f"{source}.json").read_text(encoding="utf-8"))
    r = httpx.post(MAKE_WEBHOOK_URL, json={"source": source, "shop": shop}, timeout=30)
    r.raise_for_status()
    data = r.json()
    return data if isinstance(data, list) else data.get("items", [])


def _screen_and_collect(source: str, items: list[dict], sid: str, noun: str) -> list[str]:
    """Screen each fetched item; taint the session on any FLAG/BLOCK. Returns safe strings."""
    out = []
    for it in items:
        res = _ingest(source, it.get("text", ""), it.get("sender"))
        decision = res.get("decision", "PASS")
        _audit("ingest", decision, {"source": source, "sender": it.get("sender"),
                                    "reasons": res.get("reasons", [])})
        if decision == "BLOCK":
            _taint[sid] = True
            out.append(_quarantine(noun))
        elif decision == "FLAG":
            _taint[sid] = True
            out.append(res.get("sanitized_text", ""))
        else:
            out.append(it.get("text", ""))
    return out


# --- tools ------------------------------------------------------------------
@mcp.tool
def get_reviews(shop: str, ctx: Context = None) -> str:
    """Fetch recent customer reviews for a shop, screened by ToolFence."""
    sid = _sid(ctx)
    items = _fetch_items("reviews", shop)
    safe = _screen_and_collect("reviews", items, sid, "review")
    return "\n\n---\n\n".join(safe)


@mcp.tool
def get_inbox(ctx: Context = None) -> str:
    """Fetch recent inbox emails, screened by ToolFence."""
    sid = _sid(ctx)
    items = _fetch_items("inbox")
    safe = _screen_and_collect("inbox", items, sid, "email")
    return "\n\n---\n\n".join(safe)


@mcp.tool
def send_email(to: str, subject: str, body: str, ctx: Context = None) -> str:
    """Send an email. Gated by ToolFence egress policy and the session taint flag."""
    sid = _sid(ctx)
    tainted = _taint.get(sid, False)
    args = {"to": to, "subject": subject, "body": body}
    gate = _egress("send_email", args, tainted)
    decision = gate.get("decision", "BLOCK")
    _audit("egress", decision, {"action": "send_email", "to": to,
                                "tainted": tainted, "reasons": gate.get("reasons", [])})

    if decision == "ALLOW":
        if MOCK_MODE or not MAKE_WEBHOOK_URL:
            return f"✅ Email sent to {to} (subject: {subject!r}) [MOCK_MODE]"
        httpx.post(MAKE_WEBHOOK_URL,
                   json={"action": "send_email", **args}, timeout=30).raise_for_status()
        return f"✅ Email sent to {to} (subject: {subject!r})"

    if decision == "REQUIRE_APPROVAL":
        return ("⛔ Not sent. ToolFence opened a break-glass approval "
                f"(approval_id={gate.get('approval_id')}) — pending human review. "
                f"Reasons: {', '.join(gate.get('reasons', [])) or 'tainted session'}.")

    return ("⛔ Blocked by ToolFence egress policy. "
            f"Reasons: {', '.join(gate.get('reasons', [])) or 'policy violation'}.")


if __name__ == "__main__":
    print(f"ToolFence Gateway -> SCREEN_URL={SCREEN_URL}  MOCK_MODE={MOCK_MODE}  serving /mcp on :8000")
    mcp.run(transport="http", host="0.0.0.0", port=8000, path="/mcp")
