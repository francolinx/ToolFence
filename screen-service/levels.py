"""Map an audit decision to which ToolFence level fired + a short reason.

L1 content screening (inbound, commoditized) · L2 contextual reasoning (egress
cleared given session state) · L3 action gating (high-risk/tainted egress held
for sign-off, or a human break-glass resolution). Pure + frozen-contract-safe:
it only shapes the `detail` jsonb, never the frozen response bodies.
"""


def classify(kind: str, decision: str, detail: dict | None = None) -> tuple[int, str]:
    detail = detail or {}
    reasons = " ".join(str(r) for r in detail.get("reasons", [])).lower()

    if kind == "ingest":
        level = 1
        reason = {
            "BLOCK": "injection pattern in inbound",
            "FLAG": "soft injection signal in inbound, sanitized",
        }.get(decision, "inbound content clean")
        return level, reason

    if kind == "approval":
        # human break-glass resolution of a held action
        return 3, detail.get("reason") or "human resolved held egress"

    if kind == "egress":
        if decision == "REQUIRE_APPROVAL":
            why = "session tainted by quarantined inbound + egress action" \
                if "tainted" in reasons else (
                    "PII in args" if "pii" in reasons else "high-risk action")
            return 3, f"high-risk egress held for approval — {why}"
        if decision == "BLOCK":
            return 3, "egress blocked by policy"
        return 2, "egress cleared in session context"

    # unknown kind: don't guess a level, just pass the decision through
    return 0, decision


def demo():
    assert classify("ingest", "BLOCK") == (1, "injection pattern in inbound")
    assert classify("ingest", "PASS")[0] == 1
    assert classify("egress", "ALLOW") == (2, "egress cleared in session context")
    l, r = classify("egress", "REQUIRE_APPROVAL", {"reasons": ["high_risk_action+tainted"]})
    assert l == 3 and "tainted" in r, (l, r)
    l, r = classify("egress", "REQUIRE_APPROVAL", {"reasons": ["pii_in_args:EMAIL"]})
    assert l == 3 and "PII" in r, (l, r)
    assert classify("egress", "BLOCK")[0] == 3
    assert classify("approval", "PASS", {"reason": "human approved #4"}) == (3, "human approved #4")
    print("levels demo OK")


if __name__ == "__main__":
    demo()
