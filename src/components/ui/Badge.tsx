import React from "react";

export type BadgeVariant =
  | "neutral"
  | "cyan"
  | "teal"
  | "warning"
  | "danger"
  | "success";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-slate-800/80 text-slate-300 border-slate-700/80",
  cyan: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  teal: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  warning: "bg-orange-500/15 text-orange-300 border-orange-500/35",
  danger: "bg-rose-500/15 text-rose-300 border-rose-500/35",
  success: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
};

export function Badge({
  children,
  variant = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-tight ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
