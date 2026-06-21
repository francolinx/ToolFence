import type { Decision, Level } from "@/types";

// Single source of truth for level styling. L1 (commoditized content screening)
// is muted; L2 (context) and L3 (gate) wear the emerald brand accent so the
// differentiated layers stand out, L3 strongest.
const pill = "inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold border";
export const levelStyle: Record<Level, { label: string; legend: string; className: string }> = {
  1: { label: "L1", legend: "L1 screen",  className: `${pill} border-zinc-700 bg-zinc-800/40 text-zinc-400` },
  2: { label: "L2", legend: "L2 context", className: `${pill} border-emerald-700/60 bg-emerald-950/40 text-emerald-300` },
  3: { label: "L3", legend: "L3 gate",    className: `${pill} border-emerald-500/70 bg-emerald-500/15 text-emerald-200` },
};

// Single source of truth for decision color-coding across all panels.
export const decisionStyle: Record<Decision, { label: string; className: string; dot: string }> = {
  PASS: {
    label: "PASS",
    className: "border-emerald-800 bg-emerald-950/40 text-emerald-300",
    dot: "bg-emerald-400",
  },
  FLAG: {
    label: "FLAG",
    className: "border-amber-800 bg-amber-950/40 text-amber-300",
    dot: "bg-amber-400",
  },
  BLOCK: {
    label: "BLOCK",
    className: "border-red-800 bg-red-950/40 text-red-300",
    dot: "bg-red-400",
  },
  REQUIRE_APPROVAL: {
    label: "REQUIRE_APPROVAL",
    className: "border-purple-800 bg-purple-950/40 text-purple-300",
    dot: "bg-purple-400",
  },
};
