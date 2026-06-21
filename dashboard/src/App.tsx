import { Header } from "@/components/Header";
import { ConnectorRiskMap } from "@/components/ConnectorRiskMap";
import { LiveDecisionFeed } from "@/components/LiveDecisionFeed";
import { ApprovalQueue } from "@/components/ApprovalQueue";
import { AuditLog } from "@/components/AuditLog";
import { useAuditLog } from "@/lib/useAuditLog";

export default function App() {
  const { rows, live, decide } = useAuditLog();

  return (
    <div className="min-h-screen">
      <Header live={live} />
      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        <ConnectorRiskMap />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-[28rem]">
            <LiveDecisionFeed rows={rows} />
          </div>
          <div className="h-[28rem]">
            <ApprovalQueue rows={rows} decide={decide} />
          </div>
        </div>
        <div className="h-[28rem]">
          <AuditLog rows={rows} />
        </div>
      </main>
    </div>
  );
}
