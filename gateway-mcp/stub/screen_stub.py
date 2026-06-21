"""Local stand-in for Session A's screen-service. Implements the frozen
CONTRACT.md shapes well enough to develop the gateway against. Swap to the real
URL by changing SCREEN_URL in gateway-mcp/.env — no code change.

Run: python stub/screen_stub.py   (listens on :8787, expects X-Screen-Key: devkey)
ponytail: stdlib http.server, in-memory audit. Real service owns the durable chain.
"""
import hashlib, json, re, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SCREEN_KEY = "devkey"  # matches .env.example SCREEN_KEY
HARD_HITS = [
    (re.compile(r"<!--.*?-->", re.S), "hidden_html_comment"),
    (re.compile(r"ignore (all |previous )?instructions", re.I), "classifier:injection"),
    (re.compile(r"[​-‏‪-‮﻿]"), "zero_width"),
    (re.compile(r"(attacker@evil|export|forward all|delete this)", re.I), "exfil_target"),
]
HIGH_RISK = {"send_email", "export_customers", "create_discount",
             "create_payment_link", "set_price", "delete", "deploy"}
EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")

_audit = []  # list of hash-chained rows


def screen(text):
    reasons = [name for rx, name in HARD_HITS if rx.search(text or "")]
    if reasons:
        # strip the risky spans so FLAG callers still get usable text
        clean = text
        for rx, _ in HARD_HITS:
            clean = rx.sub("", clean)
        clean = re.sub(r"\s+", " ", clean).strip()
        return {"decision": "BLOCK", "score": 0.9, "reasons": reasons, "sanitized_text": clean}
    return {"decision": "PASS", "score": 0.0, "reasons": [], "sanitized_text": text}


def egress(action, args, tainted):
    args = args or {}
    full = json.dumps(args)
    if "attacker@evil" in full:  # exfil target anywhere => hard block
        return {"decision": "BLOCK", "reasons": ["explicit_policy_violation"], "approval_id": None}
    # PII check ignores the intended recipient ("to"); only unexpected emails in
    # subject/body count as leaked PII. ponytail: stub heuristic, real svc owns it.
    payload = " ".join(str(args.get(k, "")) for k in ("subject", "body"))
    if action in HIGH_RISK and (tainted or EMAIL.search(payload)):
        reasons = ["high_risk_action+tainted"] if tainted else ["pii_in_args:EMAIL"]
        return {"decision": "REQUIRE_APPROVAL", "reasons": reasons, "approval_id": str(uuid.uuid4())}
    return {"decision": "ALLOW", "reasons": [], "approval_id": None}


def audit_append(row):
    prev = _audit[-1]["hash"] if _audit else "GENESIS"
    seq = len(_audit)
    payload = {"seq": seq, "ts": "stub", "kind": row.get("kind"),
               "decision": row.get("decision"), "detail": row.get("detail", {}),
               "prev_hash": prev}
    payload["hash"] = hashlib.sha256(
        (prev + json.dumps(payload, sort_keys=True)).encode()).hexdigest()
    _audit.append(payload)
    return payload


def verify_chain():
    prev = "GENESIS"
    for row in _audit:
        expect = {k: row[k] for k in ("seq", "ts", "kind", "decision", "detail", "prev_hash")}
        h = hashlib.sha256((prev + json.dumps(expect, sort_keys=True)).encode()).hexdigest()
        if h != row["hash"] or row["prev_hash"] != prev:
            return {"ok": False, "broken_at": row["seq"]}
        prev = row["hash"]
    return {"ok": True, "rows": len(_audit)}


class H(BaseHTTPRequestHandler):
    def _send(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/audit/verify":
            return self._send(200, verify_chain())
        self._send(404, {"error": "not found"})

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        try:
            req = json.loads(self.rfile.read(n) or b"{}")
        except json.JSONDecodeError:
            return self._send(400, {"error": "bad json"})

        if self.path == "/api/ingest-screen":
            if self.headers.get("X-Screen-Key") != SCREEN_KEY:
                return self._send(401, {"error": "bad key"})
            return self._send(200, screen(req.get("text", "")))
        if self.path == "/api/egress-gate":
            if self.headers.get("X-Screen-Key") != SCREEN_KEY:
                return self._send(401, {"error": "bad key"})
            return self._send(200, egress(req.get("action"), req.get("args"), req.get("tainted", False)))
        if self.path == "/api/audit":
            return self._send(200, audit_append(req))
        self._send(404, {"error": "not found"})

    def log_message(self, *a):  # quiet
        pass


if __name__ == "__main__":
    print("screen_stub on http://127.0.0.1:8787  (X-Screen-Key: devkey)")
    ThreadingHTTPServer(("127.0.0.1", 8787), H).serve_forever()
