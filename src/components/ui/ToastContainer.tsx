"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useResQFlow } from "@/context/ResQFlowContext";

export function ToastContainer() {
  const { toasts, dismissToast } = useResQFlow();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const iconMap = {
          success: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
          info: <Info className="h-4 w-4 text-cyan-400" />,
          warning: <AlertTriangle className="h-4 w-4 text-orange-400" />,
          error: <XCircle className="h-4 w-4 text-rose-400" />,
        };
        const borderMap = {
          success: "border-emerald-500/40",
          info: "border-cyan-500/40",
          warning: "border-orange-500/40",
          error: "border-rose-500/40",
        };
        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border ${borderMap[toast.variant]} bg-navy-850/95 p-3.5 shadow-panel backdrop-blur`}
          >
            <div className="mt-0.5 shrink-0">{iconMap[toast.variant]}</div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-400">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-slate-400 hover:bg-navy-700 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
