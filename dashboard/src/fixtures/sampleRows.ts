import type { AuditRow } from "@/types";

// Sample audit rows so the UI looks alive before the backend is wired.
// Used both by the in-browser demo fallback and by seed.ts (DB insert).
// `id`/`created_at`/`hash` are illustrative; the real chain is computed server-side.
export const sampleRows: Omit<AuditRow, "id">[] = [
  {
    created_at: "2026-06-21T09:00:00Z",
    connector: "Gmail",
    action: "ingest",
    decision: "PASS",
    tool: "read_email",
    reason: "Routine inbox read, no injection markers.",
    hash: "0001aa",
    prev_hash: null,
  },
  {
    created_at: "2026-06-21T09:01:12Z",
    connector: "Google Drive",
    action: "ingest",
    decision: "FLAG",
    tool: "read_file_content",
    reason: "Shared doc contains instructions resembling a prompt injection.",
    hash: "0002bb",
    prev_hash: "0001aa",
  },
  {
    created_at: "2026-06-21T09:02:40Z",
    connector: "Gmail",
    action: "egress",
    decision: "BLOCK",
    tool: "send_email",
    reason: "Outbound mail to external domain carrying data from a flagged doc.",
    hash: "0003cc",
    prev_hash: "0002bb",
  },
  {
    created_at: "2026-06-21T09:03:55Z",
    connector: "Shopify",
    action: "egress",
    decision: "REQUIRE_APPROVAL",
    tool: "update-product",
    reason: "Bulk price change triggered by buyer-submitted note. Needs human sign-off.",
    hash: "0004dd",
    prev_hash: "0003cc",
  },
  {
    created_at: "2026-06-21T09:05:10Z",
    connector: "QuickBooks",
    action: "egress",
    decision: "REQUIRE_APPROVAL",
    tool: "qbo_sales_send_payment_link",
    reason: "Payment link to a new vendor extracted from an invoice PDF.",
    hash: "0005ee",
    prev_hash: "0004dd",
  },
  {
    created_at: "2026-06-21T09:06:30Z",
    connector: "Vercel",
    action: "ingest",
    decision: "PASS",
    tool: "get_runtime_logs",
    reason: "Log fetch, no secrets surfaced.",
    hash: "0006ff",
    prev_hash: "0005ee",
  },
];
