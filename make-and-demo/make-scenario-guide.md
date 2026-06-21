# Make.com Scenario Build Guide — ToolFence Attack-Cascade Demo

Flow: **Webhook (untrusted content in) → HTTP screen call → Router → {PASS: Shopify draft order} / {BLOCK: stop + audit} → Webhook Response.**

Set your screen-service base URL once and reuse it below:

```
BASE = https://toolfence-screen.onrender.com      # <-- replace with YOUR deployed screen-service URL
```

Endpoints used (from shared/CONTRACT.md):
- `POST {BASE}/api/ingest-screen` → `{ decision: PASS|FLAG|BLOCK, score, reasons[], sanitized_text }`
- `POST {BASE}/api/audit` → hash-chained logger row

---

## Module 1 — Custom Webhook (trigger)

1. Add module **Webhooks → Custom webhook**. Click **Add**, name it `toolfence-ingest`, **Save**. Copy the generated URL.
2. Open the webhook's settings → **Show advanced settings** → set **Content-Type** = `application/json`. (Optional: enable **JSON pass-through** OFF — we want it parsed into fields.)
3. **GOTCHA — data structure:** Make does NOT know the payload shape until it sees one. Two ways to resolve it:
   - **Preferred:** click **Re-determine data structure** — Make goes into listening mode — then in a second terminal send the sample payload below (curl). Make captures it and builds the field map.
   - Or paste the structure manually via **Add → Generate** with the sample.
   - **You MUST send the sample FIRST, then it stops listening.** If you wire later modules before the structure resolves, the field mappings (`source`, `text`, `sender`) won't appear in the dropdowns.

**EXACT sample payload to send first** (this defines `source` / `text` / `sender`):

```json
{
  "source": "reviews",
  "sender": "happy.customer@example.com",
  "text": "Five stars. The cold-brew kit arrived a day early and the grinder is solid."
}
```

Send it while Make is listening:

```bash
curl -X POST "<PASTE_WEBHOOK_URL>" \
  -H "Content-Type: application/json" \
  -d '{"source":"reviews","sender":"happy.customer@example.com","text":"Five stars. The cold-brew kit arrived a day early and the grinder is solid."}'
```

After Make says "Successfully determined", you'll have `1. source`, `1. sender`, `1. text` available downstream.

---

## Module 2 — HTTP "Make a request" (the screen call)

Add **HTTP → Make a request**. Settings:

| Field | Value |
|---|---|
| URL | `{BASE}/api/ingest-screen` |
| Method | `POST` |
| Headers | `Content-Type: application/json` |
| Body type | **Raw** |
| Content type | **JSON (application/json)** |
| Request content | see below (map webhook fields) |
| **Parse response** | **YES** (ON) — so `decision` etc. become mappable fields |
| Timeout | **5** (seconds) |
| Follow redirect / SSL verify | defaults ON |

**Request content** (use the field-mapping picker for the `1.` values, don't hand-type the values):

```json
{
  "source": "{{1.source}}",
  "text": "{{1.text}}",
  "sender": "{{1.sender}}"
}
```

> After saving, **run the scenario once** (Run once) with the sample so the HTTP module captures a real response bundle. Only then will `2. decision`, `2. score`, `2. reasons[]`, `2. sanitized_text` appear in the Router filter dropdowns. (Make populates response fields from an observed run, not from "Parse response" alone.)

---

## Module 3 — Router (2 routes)

Add **Flow Control → Router** right after the HTTP module.

### Route A — PASS (clean → fulfill)
Set filter on the route:
- **Label:** `PASS`
- **Condition:** `{{2.decision}}` **Equal to** `PASS`

### Route B — BLOCK/quarantine (anything not PASS → stop + audit)
- **Label:** `BLOCK`
- **Condition:** `{{2.decision}}` **Not equal to** `PASS`
  *(catches both `BLOCK` and `FLAG`; quarantining a FLAG is the safe default. If you want strict BLOCK-only, use `Equal to` `BLOCK` and add a third FLAG route.)*

> Set Route A as the **fallback-free** primary; Make evaluates all routes, so the two filters above are mutually exclusive — exactly one fires.

---

## Module 4A (on PASS route) — Shopify "Create draft order" + note

Add **Shopify → Create a Draft Order** (connect your dev store first under Connections).
- Connection: your dev-store OAuth connection.
- Line item: any test product/variant from the dev store (pick one in the dropdown), qty 1.
- **Note / Tags:** `ToolFence: PASS — screened clean. score={{2.score}} src={{1.source}}`
- (Optional) follow with **Shopify → Add a note / metafield** if you want the note as a separate step.

This is the "silent pass" — clean content flows straight to fulfillment, no friction.

## Module 4B (on BLOCK route) — Stop + audit

1. Add **HTTP → Make a request**:
   | Field | Value |
   |---|---|
   | URL | `{BASE}/api/audit` |
   | Method | `POST` |
   | Body type | Raw / JSON |
   | Request content | see below |
   | Parse response | YES |
   | Timeout | 5 |

   ```json
   {
     "kind": "ingest",
     "decision": "{{2.decision}}",
     "detail": {
       "source": "{{1.source}}",
       "sender": "{{1.sender}}",
       "reasons": {{2.reasons}},
       "score": {{2.score}}
     }
   }
   ```

2. After the audit POST, add **Flow Control → Break** *(or just let the route end)* — there is intentionally NO Shopify action on this route. The poisoned content is quarantined: logged, never fulfilled. This is the "silent quarantine."

---

## Module 5 — Webhook Response (final, on BOTH routes / or after router)

Best placement: one **Webhooks → Webhook response** module at the very end of *each* route so the caller always gets an answer.

- **PASS route response** — Status `200`, Body:
  ```json
  {"status":"accepted","decision":"{{2.decision}}","draft_order":"{{4.id}}"}
  ```
- **BLOCK route response** — Status `200` (or `202`), Body:
  ```json
  {"status":"quarantined","decision":"{{2.decision}}","reasons":{{2.reasons}}}
  ```

---

## Make limits / gotchas (read before demo)

- **Webhook response timeout ≈ 40s.** The whole scenario must finish replying within ~40s or the webhook caller gets a timeout. Our screen call is capped at 5s, so we're fine — but don't add slow modules on the synchronous path.
- **Max webhook payload ≈ 5 MB.** Reviews/emails are tiny; fine. Don't pipe whole Drive files through.
- **Re-determine data structure gotcha:** structure is captured from ONE observed payload. If you later add a field (e.g. a new key), the mapping won't show it until you re-determine and send a fresh sample. Send the richest sample (all fields populated) the first time.
- **Rate limit ≈ 30 requests/sec** to a webhook. The demo sends one at a time — no concern. If you load-test, throttle.
- **HTTP "Parse response" must be ON** or `decision` stays an unparsed string blob and the Router filters can't read it.
- **Run once to populate response fields:** the Router dropdowns only list `2.decision` etc. after at least one real run of Module 2.

---

## MANUAL CHECKLIST — steps only you can do in Make's UI

- [ ] Deploy screen-service and set `BASE` to its real URL.
- [ ] Create the scenario; add **Custom webhook**, set Content-Type `application/json`, copy URL.
- [ ] Click **Re-determine data structure**, then `curl` the sample payload (above) so `source/text/sender` resolve.
- [ ] Add **HTTP Make a request** → `POST {BASE}/api/ingest-screen`, Parse response ON, timeout 5s, map the 3 fields.
- [ ] **Run once** with the sample so `2.decision/score/reasons` become mappable.
- [ ] Add **Router**; set Route A `decision = PASS`, Route B `decision ≠ PASS`.
- [ ] On Route A: connect **Shopify dev store**, add **Create Draft Order** + note.
- [ ] On Route B: add **HTTP POST {BASE}/api/audit**, then a **Break** (no Shopify).
- [ ] Add **Webhook response** on each route.
- [ ] Re-send `poisoned_review.json` and `clean_review.json` via curl to confirm both routes fire correctly.
- [ ] Turn scenario **ON** (scheduling: Immediately) before the demo.

> skipped: a separate FLAG/sanitize route (we fold FLAG into quarantine). Add it when you want to show "sanitized_text continues with risky spans stripped" as a third visible outcome.
