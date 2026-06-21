export type Decision = "PASS" | "FLAG" | "BLOCK" | "REQUIRE_APPROVAL";
export type Action = "ingest" | "egress" | "approval";

// Which ToolFence level fired + a short reason, stamped on the audit row's
// `detail` jsonb by the screen service. Optional: legacy rows may lack it.
export interface AuditDetail {
  level?: 1 | 2 | 3;
  reason?: string;
  [k: string]: unknown;
}

// Mirrors the Supabase `audit_log` table. See README for the schema DDL.
export interface AuditRow {
  id: number;
  ts: string;
  connector: string;
  action: Action;
  decision: Decision;
  tool: string | null;
  reason: string | null;
  hash: string;
  prev_hash: string | null;
  detail?: AuditDetail | null;
}
