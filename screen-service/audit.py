"""Hash-chained audit log. In-memory chain + best-effort Supabase persistence.

hash = sha256(canonical_json(row_without_hash) + prev_hash); genesis prev_hash = "0".
Canonical = sorted keys, compact separators -> no false tamper alerts.
"""
import hashlib
import json
import os
from datetime import datetime, timezone

import httpx

GENESIS = "0"
_chain: list[dict] = []


def _canonical(row: dict) -> str:
    return json.dumps(row, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _row_hash(row_without_hash: dict, prev_hash: str) -> str:
    return hashlib.sha256((_canonical(row_without_hash) + prev_hash).encode()).hexdigest()


async def append(kind: str, decision: str, detail: dict) -> dict:
    prev = _chain[-1]["hash"] if _chain else GENESIS
    body = {
        "seq": len(_chain),
        "ts": datetime.now(timezone.utc).isoformat(),
        "kind": kind,
        "decision": decision,
        "detail": detail or {},
        "prev_hash": prev,
    }
    row = {**body, "hash": _row_hash(body, prev)}
    _chain.append(row)
    await _persist(row)
    return row


def verify() -> dict:
    prev = GENESIS
    for i, row in enumerate(_chain):
        body = {k: v for k, v in row.items() if k != "hash"}
        if row.get("seq") != i or row.get("prev_hash") != prev:
            return {"valid": False, "length": len(_chain)}
        if _row_hash(body, prev) != row["hash"]:
            return {"valid": False, "length": len(_chain)}
        prev = row["hash"]
    return {"valid": True, "length": len(_chain)}


async def _persist(row: dict):
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_KEY")
    if not (url and key):
        return  # local/dev: in-memory only
    try:
        async with httpx.AsyncClient(timeout=4.0) as c:
            await c.post(
                f"{url.rstrip('/')}/rest/v1/audit_log",
                headers={
                    "apikey": key,
                    "Authorization": f"Bearer {key}",
                    "Content-Type": "application/json",
                    "Prefer": "return=minimal",
                },
                json=row,
            )
    except Exception:
        pass  # persistence is best-effort; in-memory chain remains source of truth


def demo():
    import asyncio
    _chain.clear()

    async def run():
        await append("ingest", "BLOCK", {"a": 1})
        await append("egress", "ALLOW", {"b": 2})
        assert verify() == {"valid": True, "length": 2}, verify()
        _chain[0]["decision"] = "PASS"  # tamper
        assert verify()["valid"] is False
    asyncio.run(run())
    print("audit demo OK")


if __name__ == "__main__":
    demo()
