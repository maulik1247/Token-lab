"use client";

import { motion } from "framer-motion";

export const LANE_IDS = [0, 1, 2] as const;
export type LaneId = (typeof LANE_IDS)[number];

export const DEFAULT_LANE_TEMPERATURES: [number, number, number] = [0, 0.7, 1];

type ComparisonTemperaturesPanelProps = {
  values: [number, number, number];
  onLaneChange: (lane: LaneId, value: number) => void;
  disabled?: boolean;
};

export function ComparisonTemperaturesPanel({
  values,
  onLaneChange,
  disabled = false,
}: ComparisonTemperaturesPanelProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.06 }}
      className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 p-4 sm:p-5"
    >
      <div className="grid gap-4 md:grid-cols-3">
        {LANE_IDS.map((lane) => (
          <div
            key={lane}
            className="rounded-lg border border-zinc-800 bg-black/40 p-3 sm:p-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-zinc-500">Lane {lane + 1}</p>
                <span className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-xs text-zinc-300 tabular-nums">
                  {values[lane].toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.01}
                value={values[lane]}
                disabled={disabled}
                onChange={(e) => onLaneChange(lane, Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-800 accent-zinc-400 disabled:cursor-not-allowed disabled:opacity-50"
                aria-valuemin={0}
                aria-valuemax={2}
                aria-valuenow={values[lane]}
                aria-label={`Temperature for lane ${String(lane + 1)}, 0 to 2`}
              />
              <p className="text-[11px] leading-snug text-zinc-600">
                {values[lane] <= 0.15
                  ? "Tight, deterministic."
                  : values[lane] <= 0.9
                    ? "Balanced variation."
                    : "More creative / variable."}
              </p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 border-t border-zinc-800 pt-4 text-center text-[11px] text-zinc-600">
        0 = deterministic · ~0.7 = balanced · 1+ = creative · 2 = max randomness
      </p>
    </motion.div>
  );
}
