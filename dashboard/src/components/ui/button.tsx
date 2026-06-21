import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type Variant = "default" | "approve" | "reject" | "ghost";

const variants: Record<Variant, string> = {
  default: "bg-zinc-100 text-zinc-900 hover:bg-white",
  approve: "bg-emerald-600 text-white hover:bg-emerald-500",
  reject: "bg-red-600 text-white hover:bg-red-500",
  ghost: "bg-transparent text-zinc-300 hover:bg-zinc-800",
};

export function Button({
  className,
  variant = "default",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
