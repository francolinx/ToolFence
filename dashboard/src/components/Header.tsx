import { Shield } from "lucide-react";

export function Header({ live }: { live: boolean }) {
  return (
    <header className="border-b border-zinc-800 bg-zinc-950/60 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-6 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 ring-1 ring-emerald-500/30">
          <Shield className="h-5 w-5 text-emerald-400" />
        </div>
        <div className="flex-1">
          <h1 className="text-lg font-semibold tracking-tight text-zinc-100">ToolFence</h1>
          <p className="text-xs text-zinc-500">
            The connector you route your connectors through.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 px-2.5 py-1 text-xs text-zinc-400">
          <span
            className={`h-1.5 w-1.5 rounded-full ${live ? "bg-emerald-400 animate-pulse" : "bg-zinc-600"}`}
          />
          {live ? "Live" : "Demo data"}
        </span>
      </div>
    </header>
  );
}
