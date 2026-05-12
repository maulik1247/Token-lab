"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";

type MetricGlowCardProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  /** Kept for API compatibility; all lanes use the same zinc panel style. */
  accent: "violet" | "cyan" | "blue" | "amber";
  delay?: number;
};

export function MetricGlowCard({
  icon: Icon,
  label,
  value,
  delay = 0,
}: MetricGlowCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -2 }}
      className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-zinc-100 shadow-sm transition-colors hover:border-zinc-700"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-950 text-zinc-400">
            <Icon className="h-4 w-4" aria-hidden />
          </span>
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            {label}
          </p>
        </div>
      </div>
      <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-zinc-50 tabular-nums">
        {value}
      </p>
    </motion.div>
  );
}
