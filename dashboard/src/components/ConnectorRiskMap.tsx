import { AlertTriangle, Database, Globe, FileWarning } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { connectors, isLethalTrifecta, type Connector } from "@/connectors";

const legs = [
  { key: "privateData", label: "Private data", Icon: Database },
  { key: "untrustedContent", label: "Untrusted content", Icon: FileWarning },
  { key: "externalComms", label: "External comms", Icon: Globe },
] as const;

function ConnectorCard({ c }: { c: Connector }) {
  const lethal = isLethalTrifecta(c);
  return (
    <Card
      className={cn(
        lethal && "border-red-700/70 bg-red-950/20 ring-1 ring-red-800/40"
      )}
    >
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle>{c.name}</CardTitle>
          <p className="text-xs text-zinc-500">{c.category}</p>
        </div>
        {lethal && (
          <Badge className="border-red-700 bg-red-900/50 text-red-200">
            <AlertTriangle className="h-3 w-3" /> Lethal trifecta
          </Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex gap-1.5">
          {legs.map(({ key, label, Icon }) => {
            const on = c[key];
            return (
              <span
                key={key}
                title={label}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1 rounded-md border py-1 text-[11px]",
                  on
                    ? "border-zinc-600 bg-zinc-800 text-zinc-200"
                    : "border-zinc-800 bg-transparent text-zinc-600"
                )}
              >
                <Icon className="h-3 w-3" />
              </span>
            );
          })}
        </div>
        {c.note && <p className="text-xs leading-snug text-zinc-500">{c.note}</p>}
      </CardContent>
    </Card>
  );
}

export function ConnectorRiskMap() {
  const lethalCount = connectors.filter(isLethalTrifecta).length;
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-zinc-200">Connector Risk Map</h2>
        <p className="text-xs text-zinc-500">
          {lethalCount} of {connectors.length} hit all three legs of the lethal trifecta
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {connectors.map((c) => (
          <ConnectorCard key={c.name} c={c} />
        ))}
      </div>
    </section>
  );
}
