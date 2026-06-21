# ToolFence — Frozen Service Contract (do not change after commit)

## POST /api/ingest-screen  (screens untrusted fetched content)
request:  { "source": "reviews|inbox|drive|calendar|webhook", "text": "<raw fetched content>", "sender": "optional@example.com" }
response: { "decision": "PASS|FLAG|BLOCK", "score": 0.0, "reasons": ["hidden_html_comment","exfil_target","classifier:injection"], "sanitized_text": "<risky spans stripped, when FLAG>" }

## POST /api/egress-gate  (evaluates an outbound action)
request:  { "action": "send_email|export_customers|create_discount|create_payment_link|set_price|delete|deploy|other", "args": { "to": "x@y.com", "body": "..." }, "tainted": false }
response: { "decision": "ALLOW|REQUIRE_APPROVAL|BLOCK", "reasons": ["high_risk_action+tainted","pii_in_args:EMAIL"], "approval_id": "uuid-if-required" }

## POST /api/audit  (hash-chained logger; screen-service owns it) + GET /api/audit/verify
row: { "seq": 12, "ts": "...", "kind": "ingest|egress|approval", "decision": "...", "detail": {}, "prev_hash": "...", "hash": "..." }

## Decision rules (both sides obey)
- Ingestion: any hard heuristic hit (hidden HTML comment / zero-width / base64 / exfil-target / "ignore previous"+verb) OR classifier score > 0.4 => BLOCK; soft signal => FLAG (return sanitized_text); else PASS.
- Egress: high-risk action AND (tainted OR PII-in-args) => REQUIRE_APPROVAL; explicit policy violation => BLOCK; else ALLOW.
- tainted = true when the same turn had any ingestion FLAG/BLOCK (gateway tracks per-request and passes it).
