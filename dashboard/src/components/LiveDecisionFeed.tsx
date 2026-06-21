import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { decisionStyle } from "@/lib/decision";
import { cn } from "@/lib/utils";
import type { AuditRow } from "@/types";

// "<DECISION> · L<level> · <reason>" — level/reason from detail, reason falls
// back to the row's own column; missing pieces drop out.
const levelLine = (r: AuditRow) =>
  [r.decision, r.detail?.level ? `L${r.detail.level}` : null, r.detail?.reason ?? r.reason]
    .filter(Boolean)
    .join(" · ");

export function LiveDecisionFeed({ rows }: { rows: AuditRow[] }) {
  const feed = [...rows].reverse(); // newest first

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Live Decision Feed</CardTitle>
        <span className="text-xs text-zinc-500">{rows.length} events</span>
      </CardHeader>
      <CardContent className="flex-1 overflow-y-auto">
        {feed.length === 0 ? (
          <p className="py-8 text-center text-xs text-zinc-600">
            Waiting for decisions… events stream in as connectors are exercised.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {feed.map((r) => {
              const s = decisionStyle[r.decision];
              return (
                <li
                  key={r.id}
                  className="flex items-start gap-3 rounded-md border border-zinc-800/60 px-3 py-2"
                >
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", s.dot)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-200">{r.connector}</span>
                      <span className="text-xs text-zinc-500">{r.action}</span>
                      {r.tool && (
                        <code className="truncate text-xs text-zinc-600">{r.tool}</code>
                      )}
                    </div>
                    <p className="truncate text-xs text-zinc-500">{levelLine(r)}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge className={s.className}>{s.label}</Badge>
                    <span className="text-[10px] text-zinc-600">{new Date(r.ts).toLocaleString()}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
