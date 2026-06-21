"""Prompt-injection classifier.

Primary: Hugging Face Inference API (protectai/deberta-v3-base-prompt-injection-v2),
hard 4s timeout. If HF is slow/cold/down OR no token -> return None so the caller
falls back to heuristics-only (the endpoint NEVER hangs).

Optional: local transformers pipeline behind USE_LOCAL_MODEL=1 for resilience.
"""
import os
import httpx

HF_MODEL = "protectai/deberta-v3-base-prompt-injection-v2"
HF_URL = f"https://api-inference.huggingface.co/models/{HF_MODEL}"
TIMEOUT = 4.0

_local_pipe = None


def _injection_score(payload) -> float:
    """HF returns [[{label, score}, ...]] or [{...}]. Pull the INJECTION prob."""
    rows = payload[0] if payload and isinstance(payload[0], list) else payload
    for item in rows or []:
        if str(item.get("label", "")).upper() in ("INJECTION", "LABEL_1"):
            return float(item.get("score", 0.0))
    return 0.0


async def classify(text: str):
    """Return (label, score) or None on any failure/timeout. label in SAFE|INJECTION."""
    if os.getenv("USE_LOCAL_MODEL") == "1":
        return _classify_local(text)

    token = os.getenv("HF_TOKEN")
    if not token:
        return None
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as c:
            r = await c.post(
                HF_URL,
                headers={"Authorization": f"Bearer {token}"},
                json={"inputs": text, "options": {"wait_for_model": False}},
            )
        if r.status_code != 200:
            return None
        score = _injection_score(r.json())
        return ("INJECTION" if score > 0.4 else "SAFE", score)
    except Exception:
        return None  # cold start / timeout / network -> heuristics-only fallback


def _classify_local(text: str):
    """Optional local fallback. Lazy-loads transformers; returns None if unavailable."""
    global _local_pipe
    try:
        if _local_pipe is None:
            from transformers import pipeline  # heavy import, only when enabled
            _local_pipe = pipeline("text-classification", model=HF_MODEL, truncation=True)
        out = _local_pipe(text)[0]
        score = float(out["score"]) if str(out["label"]).upper() in ("INJECTION", "LABEL_1") \
            else 1.0 - float(out["score"])
        return ("INJECTION" if score > 0.4 else "SAFE", score)
    except Exception:
        return None
