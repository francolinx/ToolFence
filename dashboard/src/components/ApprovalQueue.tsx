import { Check, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { AuditRow } from "@/types";
import type { UseAuditLog } from "@/lib/useAuditLog";

export function ApprovalQueue({ rows, decide }: Pick<UseAuditLog, "rows" | "decide">) {
  // A request is still pending if no later approval row resolves it.
  const resolved = new Set(
    rows
      .filter((r) => r.action === "approval")
      .map((r) => /#(\d+)/.exec(r.reason ?? "")?.[1])
      .filter(Boolean)
  );
  const pending = rows.filter(
    (r) => r.decision === "REQUIRE_APPROVAL" && !resolved.has(String(r.id))
  );

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Approval Queue</CardTitle>
        <span className="text-xs text-zinc-500">{pending.length} pending</span>
      </CardHeader>
      <CardContent className="flex-1 overflow-y-auto">
        {pending.length === 0 ? (
          <p className="py-8 text-center text-xs text-zinc-600">
            Nothing awaiting approval. High-risk actions land here for sign-off.
          </p>
        ) : (
          <ul className="space-y-2">
            {pending.map((r) => (
              <Row key={r.id} row={r} decide={decide} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function Row({ row, decide }: { row: AuditRow; decide: UseAuditLog["decide"] }) {
  return (
    <li className="rounded-md border border-purple-900/50 bg-purple-950/20 p-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-zinc-200">{row.connector}</span>
        {row.tool && <code className="text-xs text-zinc-500">{row.tool}</code>}
      </div>
      {row.reason && <p className="mt-1 text-xs text-zinc-400">{row.reason}</p>}
      <div className="mt-2 flex gap-2">
        <Button variant="approve" onClick={() => decide(row, "PASS")}>
          <Check className="h-3.5 w-3.5" /> Approve
        </Button>
        <Button variant="reject" onClick={() => decide(row, "BLOCK")}>
          <X className="h-3.5 w-3.5" /> Reject
        </Button>
      </div>
    </li>
  );
}
