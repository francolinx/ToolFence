export type Decision = "PASS" | "FLAG" | "BLOCK" | "REQUIRE_APPROVAL";
export type Action = "ingest" | "egress" | "approval";
export type Level = 1 | 2 | 3;

// Which ToolFence defense level fired + a short reason, stamped on the audit
// row's `detail` jsonb by the screen service. Optional: legacy rows may lack it.
export interface AuditDetail {
  level?: Level;
  reason?: string;
  [k: string]: unknown;
}

// Mirrors the Supabase `audit_log` table. See README for the schema DDL.
export interface AuditRow {
  id: number;
  created_at: string;
  connector: string;
  action: Action;
  decision: Decision;
  tool: string | null;
  reason: string | null;
  hash: string;
  prev_hash: string | null;
  detail?: AuditDetail | null;
}
