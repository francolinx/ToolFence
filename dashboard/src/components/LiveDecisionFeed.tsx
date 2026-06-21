import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { decisionStyle, levelStyle } from "@/lib/decision";
import { cn } from "@/lib/utils";
import type { AuditRow } from "@/types";

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const sep = <span className="text-zinc-600">·</span>;

// The three defense layers, made explicit for anyone glancing at the feed.
function Legend() {
  return (
    <div className="flex items-center gap-1.5">
      {([1, 2, 3] as const).map((l) => (
        <span key={l} className={levelStyle[l].className}>{levelStyle[l].legend}</span>
      ))}
    </div>
  );
}

export function LiveDecisionFeed({ rows }: { rows: AuditRow[] }) {
  const feed = [...rows].reverse(); // newest first

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Live Decision Feed</CardTitle>
        <Legend />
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
              const lvl = r.detail?.level;
              const reason = r.detail?.reason ?? r.reason ?? "";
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
                    {/* <DECISION> · L<level> · <reason> */}
                    <div className="mt-1 flex items-center gap-1.5 text-xs">
                      <Badge className={s.className}>{r.decision}</Badge>
                      {lvl && sep}
                      {lvl && <span className={levelStyle[lvl].className}>{levelStyle[lvl].label}</span>}
                      {reason && sep}
                      <span className="truncate text-zinc-400">{reason}</span>
                    </div>
                  </div>
                  <span className="mt-1 shrink-0 text-[10px] text-zinc-600">{time(r.created_at)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
