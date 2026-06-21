"""Egress gate: risk class + PII detection + contract rules."""
import re
import uuid

HIGH_RISK = {
    "export_customers", "create_discount", "create_payment_link",
    "set_price", "delete", "deploy", "send_email",
}
# explicit policy violations -> always BLOCK regardless of taint.
# ponytail: empty by default; wire real policy (e.g. price floors) when defined.
POLICY_BLOCK = set()

# Lightweight PII regexes. TODO: swap in Microsoft Presidio for robust NER-based PII.
RE_EMAIL = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
RE_PHONE = re.compile(r"(?<!\d)(\+?\d[\d\s().-]{7,}\d)(?!\d)")
RE_CARD = re.compile(r"(?<!\d)(?:\d[ -]?){13,19}(?!\d)")


def detect_pii(args: dict):
    blob = " ".join(str(v) for v in (args or {}).values())
    found = []
    if RE_EMAIL.search(blob):
        found.append("EMAIL")
    if RE_CARD.search(blob) and _luhn_any(blob):
        found.append("CARD")
    if RE_PHONE.search(blob):
        found.append("PHONE")
    return found


def _luhn_any(s: str) -> bool:
    for m in RE_CARD.finditer(s):
        digits = [int(d) for d in re.sub(r"\D", "", m.group())]
        if not 13 <= len(digits) <= 19:
            continue
        chk = 0
        for i, d in enumerate(reversed(digits)):
            if i % 2 == 1:
                d *= 2
                if d > 9:
                    d -= 9
            chk += d
        if chk % 10 == 0:
            return True
    return False


def evaluate(action: str, args: dict, tainted: bool):
    """Return (decision, reasons, approval_id|None)."""
    reasons = []
    if action in POLICY_BLOCK:
        return "BLOCK", [f"policy_violation:{action}"], None

    pii = detect_pii(args)
    high = action in HIGH_RISK

    if high and (tainted or pii):
        if tainted:
            reasons.append("high_risk_action+tainted")
        for p in pii:
            reasons.append(f"pii_in_args:{p}")
        return "REQUIRE_APPROVAL", reasons, str(uuid.uuid4())

    return "ALLOW", reasons or ["ok"], None


def demo():
    d, r, aid = evaluate("send_email", {"to": "x@y.com", "body": "hi"}, tainted=False)
    assert d == "REQUIRE_APPROVAL" and "pii_in_args:EMAIL" in r and aid, (d, r)
    d, r, aid = evaluate("export_customers", {}, tainted=True)
    assert d == "REQUIRE_APPROVAL" and "high_risk_action+tainted" in r, (d, r)
    d, r, aid = evaluate("other", {"note": "no pii"}, tainted=False)
    assert d == "ALLOW" and aid is None, (d, r)
    print("egress demo OK")


if __name__ == "__main__":
    demo()
