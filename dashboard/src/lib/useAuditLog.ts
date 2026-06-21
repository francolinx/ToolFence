import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { sampleRows } from "@/fixtures/sampleRows";
import type { AuditRow, Decision } from "@/types";

const demoRows: AuditRow[] = sampleRows.map((r, i) => ({ ...r, id: i + 1 }));

export interface UseAuditLog {
  rows: AuditRow[];
  live: boolean; // true when backed by Supabase Realtime, false = demo fixtures
  // Approve/Reject writes a new row back (the demo "action").
  decide: (source: AuditRow, decision: Extract<Decision, "PASS" | "BLOCK">) => Promise<void>;
}

export function useAuditLog(): UseAuditLog {
  const [rows, setRows] = useState<AuditRow[]>(supabase ? [] : demoRows);

  useEffect(() => {
    const sb = supabase;
    if (!sb) return;

    sb.from("audit_log")
      .select("*")
      .order("id", { ascending: true })
      .then(({ data }) => data && setRows(data as AuditRow[]));

    const channel = sb
      .channel("audit_log")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "audit_log" },
        (payload) => setRows((prev) => [...prev, payload.new as AuditRow])
      )
      .subscribe();

    return () => {
      sb.removeChannel(channel);
    };
  }, []);

  const decide: UseAuditLog["decide"] = async (source, decision) => {
    const last = rows[rows.length - 1];
    const verb = decision === "PASS" ? "approved" : "rejected";
    const reason = `Human ${verb} #${source.id} (${source.tool ?? "—"})`;
    const row: Omit<AuditRow, "id"> = {
      ts: new Date().toISOString(),
      connector: source.connector,
      action: "approval",
      decision,
      tool: source.tool,
      reason,
      hash: Math.random().toString(16).slice(2, 8),
      prev_hash: last?.hash ?? null,
      // L3: human break-glass resolution releases (PASS) or cancels (BLOCK) the held action.
      detail: { level: 3, reason: `break-glass ${verb}: ${source.detail?.reason ?? source.reason ?? "held egress"}` },
    };

    const sb = supabase;
    if (sb) {
      await sb.from("audit_log").insert(row);
      // Realtime INSERT handler appends it.
    } else {
      setRows((prev) => [...prev, { ...row, id: (prev[prev.length - 1]?.id ?? 0) + 1 }]);
    }
  };

  return { rows, live: !!supabase, decide };
}
