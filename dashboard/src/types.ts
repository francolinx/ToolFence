export type Decision = "PASS" | "FLAG" | "BLOCK" | "REQUIRE_APPROVAL";
export type Action = "ingest" | "egress" | "approval";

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
}
