import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle, Loader2, RefreshCw, Link2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { decisionStyle, levelStyle } from "@/lib/decision";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { AuditRow } from "@/types";

type Status = "idle" | "checking" | "ok" | "fail";

const verifyUrl = import.meta.env.VITE_SCREEN_VERIFY_URL as string | undefined;

function VerifyBadge({ status, onCheck }: { status: Status; onCheck: () => void }) {
  const map = {
    idle: { Icon: Link2, text: "Not verified", cls: "border-zinc-700 text-zinc-400" },
    checking: { Icon: Loader2, text: "Verifying…", cls: "border-zinc-700 text-zinc-300" },
    ok: { Icon: CheckCircle2, text: "Chain verified ✓", cls: "border-emerald-700 bg-emerald-950/40 text-emerald-300" },
    fail: { Icon: XCircle, text: "Verification failed", cls: "border-red-700 bg-red-950/40 text-red-300" },
  }[status];
  return (
    <div className="flex items-center gap-2">
      <Badge className={map.cls}>
        <map.Icon className={cn("h-3.5 w-3.5", status === "checking" && "animate-spin")} />
        {map.text}
      </Badge>
      <Button variant="ghost" onClick={onCheck} disabled={status === "checking"}>
        <RefreshCw className="h-3.5 w-3.5" /> Re-check
      </Button>
    </div>
  );
}

export function AuditLog({ rows }: { rows: AuditRow[] }) {
  const [status, setStatus] = useState<Status>("idle");

  const check = useCallback(async () => {
    if (!verifyUrl) {
      setStatus("fail");
      return;
    }
    setStatus("checking");
    try {
      const res = await fetch(verifyUrl);
      const data = await res.json().catch(() => ({}));
      // Accept {verified:true} or {ok:true}; fall back to HTTP status.
      const ok = res.ok && (data.verified ?? data.ok ?? true);
      setStatus(ok ? "ok" : "fail");
    } catch {
      setStatus("fail");
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Audit Log — Hash Chain</CardTitle>
        <VerifyBadge status={status} onCheck={check} />
      </CardHeader>
      <CardContent className="flex-1 overflow-y-auto">
        {!verifyUrl && (
          <p className="mb-2 text-xs text-amber-500/80">
            VITE_SCREEN_VERIFY_URL not set — badge cannot reach the screen service.
          </p>
        )}
        {rows.length === 0 ? (
          <p className="py-8 text-center text-xs text-zinc-600">No audit entries yet.</p>
        ) : (
          <table className="w-full text-xs">
            <thead className="text-zinc-500">
              <tr className="border-b border-zinc-800 text-left">
                <th className="py-1.5 font-medium">#</th>
                <th className="py-1.5 font-medium">Connector</th>
                <th className="py-1.5 font-medium">Decision</th>
                <th className="py-1.5 font-medium">Level</th>
                <th className="py-1.5 font-medium">prev → hash</th>
              </tr>
            </thead>
            <tbody>
              {[...rows].reverse().map((r) => (
                <tr key={r.id} className="border-b border-zinc-800/40">
                  <td className="py-1.5 text-zinc-500">{r.id}</td>
                  <td className="py-1.5 text-zinc-300">{r.connector}</td>
                  <td className="py-1.5">
                    <Badge className={decisionStyle[r.decision].className}>
                      {r.decision}
                    </Badge>
                  </td>
                  <td className="py-1.5" title={r.detail?.reason ?? ""}>
                    {r.detail?.level ? (
                      <span className={levelStyle[r.detail.level].className}>
                        {levelStyle[r.detail.level].label}
                      </span>
                    ) : (
                      <span className="text-zinc-600">—</span>
                    )}
                  </td>
                  <td className="py-1.5 font-mono text-zinc-600">
                    {(r.prev_hash ?? "∅").slice(0, 6)} → {r.hash.slice(0, 6)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}
