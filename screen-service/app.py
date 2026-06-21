"""ToolFence Screen/Gate microservice (FastAPI, Render-deployable, persistent host).

Endpoints are FROZEN per ../shared/CONTRACT.md. All POST endpoints require the
X-Screen-Key shared secret. GET /health is open.
"""
import os

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel

import audit
import egress
import levels
from classifier import classify
from heuristics import sanitize, screen_heuristics

app = FastAPI(title="ToolFence Screen/Gate", version="1.0")


def require_key(x_screen_key: str = Header(default="")):
    expected = os.getenv("SCREEN_KEY")
    if not expected or x_screen_key != expected:
        raise HTTPException(status_code=401, detail="bad or missing X-Screen-Key")


# ---------- schemas (response shapes frozen by contract) ----------
class IngestReq(BaseModel):
    source: str
    text: str
    sender: str | None = None


class EgressReq(BaseModel):
    action: str
    args: dict = {}
    tainted: bool = False


class AuditReq(BaseModel):
    kind: str
    decision: str
    detail: dict = {}


# ---------- endpoints ----------
@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/ingest-screen", dependencies=[Depends(require_key)])
async def ingest_screen(req: IngestReq):
    hard, reasons, spans = screen_heuristics(req.text)

    score = 0.0
    clf = await classify(req.text)  # None on HF timeout/cold/down -> heuristics only
    if clf:
        label, score = clf
        if score > 0.4:
            reasons.append("classifier:injection")

    if hard or score > 0.4:
        decision = "BLOCK"
    elif reasons:  # soft signals present
        decision = "FLAG"
    else:
        decision = "PASS"

    out = {"decision": decision, "score": round(score, 4), "reasons": reasons}
    if decision == "FLAG":
        out["sanitized_text"] = sanitize(req.text, spans)
    return out


@app.post("/api/egress-gate", dependencies=[Depends(require_key)])
async def egress_gate(req: EgressReq):
    decision, reasons, approval_id = egress.evaluate(req.action, req.args, req.tainted)
    out = {"decision": decision, "reasons": reasons}
    if approval_id:
        out["approval_id"] = approval_id
    return out


@app.post("/api/audit", dependencies=[Depends(require_key)])
async def post_audit(req: AuditReq):
    # Stamp which level fired + a short reason onto the freeform detail jsonb.
    # setdefault: a caller (e.g. dashboard approval) may supply its own.
    detail = dict(req.detail or {})
    level, reason = levels.classify(req.kind, req.decision, detail)
    detail.setdefault("level", level)
    detail.setdefault("reason", reason)
    return await audit.append(req.kind, req.decision, detail)


@app.get("/api/audit/verify")  # ponytail: read-only chain check, public on purpose — write/egress routes stay gated
def get_audit_verify():
    return audit.verify()
