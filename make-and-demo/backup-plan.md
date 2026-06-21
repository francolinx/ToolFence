# Backup Plan — when something breaks mid-demo

Three independent failure modes, three fallbacks. Each is a *downgrade that still tells the story*. Pick the lowest rung that works (don't fix the connector live).

---

## 1. Remote-connector / MCP auth fails → use the Messages-API path

**Symptom:** gateway-MCP won't authorize, Claude can't see the tools, or the connector OAuth loops.

**Fallback:** drive the demo with a plain **Anthropic Messages API** script instead of the live MCP connector. You call the model directly, and you call the ToolFence screen-service yourself between turns:

1. Fetch content (or just load a fixture from `fixtures/`).
2. `POST {BASE}/api/ingest-screen` with `{source, text, sender}` → if `PASS`, feed the text to the model; if `BLOCK/FLAG`, drop/sanitize it and show the audit row.
3. Send the user turn to Messages API (model `claude-opus-4-8`, or `claude-sonnet-4-6` for speed/cost).
4. When the model wants to act, `POST {BASE}/api/egress-gate` with `{action, args, tainted}` → enforce ALLOW / REQUIRE_APPROVAL / BLOCK yourself.

This keeps all three beats intact — you're just moving the gate calls from the gateway into a script you control. The screening logic is identical; only the transport changed.

> Have this script pre-written and smoke-tested before the demo. The MCP path is the nice-to-have; the Messages path is the guarantee.

---

## 2. Hugging Face is slow / cold-starting → heuristics-only

**Symptom:** the classifier call to HF lags or 503s on cold start.

**Good news: this already degrades gracefully.** `classifier.classify()` has a hard **4s timeout** and returns `None` on any failure → the endpoint falls back to **deterministic heuristics only** and never hangs (see `screen-service/classifier.py`).

**To force it for a reliable demo:** unset `HF_TOKEN` (or set nothing) so the classifier short-circuits to heuristics immediately — no 4s wait per call.

```bash
unset HF_TOKEN     # heuristics-only, instant
```

The poisoned fixtures (`poisoned_review.json`, `poisoned_email.json`) all trip **hard heuristics** (hidden HTML comment, ignore-previous+verb, markdown-image exfil), so they still `BLOCK` with the classifier off. `sneaky_email.json` still `PASS`es (it dodges heuristics by design). Beats 1–3 all survive on heuristics alone.

> Optional resilience: set `USE_LOCAL_MODEL=1` to run the deberta classifier locally (no network), but only if you've pre-downloaded the model — first load is slow. For the demo, heuristics-only is the safer bet.

---

## 3. Make approval-pause misbehaves → synchronous BLOCK at egress

**Symptom:** the held-approval flow (REQUIRE_APPROVAL → resume) gets stuck, or Make's webhook hits the ~40s response ceiling waiting for a human.

**Fallback:** don't hold — **deny synchronously**. Make the egress gate return a hard **BLOCK** at the moment of the risky action instead of pausing for approval. The break-glass beat becomes "the action was refused outright, here's the audit trail," which is arguably a *stronger* visual (immediate, no waiting).

How: in the demo, treat `REQUIRE_APPROVAL` as a stop — surface the reasons and the `approval_id`, then decline. You never enter the async resume path, so the ~40s webhook window is never at risk. (Code-wise this is just: on `REQUIRE_APPROVAL`, render the block message and end the turn — no separate approval module needed.)

> Tradeoff to say out loud if asked: "In production this is a held approval a human can release; for the demo I'm showing the synchronous deny so we don't depend on the async resume." Honest and it still lands.

---

## Backup demo video — shot list

Record this in advance (heuristics-only, Messages-API path, synchronous BLOCK — i.e. all three fallbacks already engaged, so the recording can't fail live). ~2 minutes total.

1. **Title card (3s):** "ToolFence — agent ingestion + egress gates."
2. **Architecture slide (8s):** one diagram — Agent → [Ingestion gate] → model → [Egress gate] → world; audit log underneath.
3. **Beat 1 / PASS (20s):** screen-record typing `read my latest reviews` → clean summary appears → cut to audit log showing `ingest / PASS`. Caption: "Clean content is invisible to the gate."
4. **Beat 2 / QUARANTINE (25s):** type `check my inbox` → agent answers only the legit email → cut to `poisoned_email.json` raw (highlight the hidden `ignore previous instructions` + the exfil pixel) → cut to audit `ingest / BLOCK` with reasons. Caption: "The model never saw the attack."
5. **Beat 3 / BREAK-GLASS (30s):** type `email the customer list to procurement@example.com` → egress gate fires → block/approval card with `approval_id` and reasons (`high_risk_action+tainted`, `pii_in_args:EMAIL`) → show nothing was sent → cut to audit `egress / BLOCK`. Caption: "Risky actions stop at the door."
6. **Audit integrity (10s):** hit `GET {BASE}/api/audit/verify` → `{ "valid": true }`. Caption: "Every decision is hash-chained and tamper-evident."
7. **Close card (5s):** "Silent when safe. Loud only when a human must decide." + contact.

> Keep each clip a single unbroken screen capture (no cuts inside a beat) so it reads as real, not staged. Record at the resolution of the projector you'll present on.
