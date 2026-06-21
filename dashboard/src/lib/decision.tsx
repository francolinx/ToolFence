import type { Decision } from "@/types";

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
