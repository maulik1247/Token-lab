"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, MessageSquareText, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export type StreamSlot = {
  text: string;
  streaming: boolean;
  error?: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  latencyMs?: number;
};

type TemperatureOutputCardProps = {
  temperature: number;
  modelLabel: string;
  slot: StreamSlot;
  index: number;
  laneLabel?: string;
};

export function TemperatureOutputCard({
  temperature,
  modelLabel,
  slot,
  index,
  laneLabel,
}: TemperatureOutputCardProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!slot.text) {
      return;
    }
    try {
      await navigator.clipboard.writeText(slot.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  const outputTokens = slot.usage?.outputTokens;
  const latency =
    slot.latencyMs !== undefined ? `${slot.latencyMs.toFixed(0)} ms` : "—";

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      className="flex min-h-[240px] flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-sm transition-colors hover:border-zinc-700"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950 text-zinc-400">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-100">
              Temperature {temperature.toFixed(2)}
            </p>
            <p className="truncate text-xs text-zinc-500">
              Live stream
              {laneLabel ? ` · ${laneLabel}` : ""} · {modelLabel}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
            t={temperature.toFixed(2)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!slot.text || slot.streaming}
            onClick={handleCopy}
            className="h-9 w-9 border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-600 hover:bg-zinc-900 hover:text-zinc-50"
            aria-label="Copy response"
          >
            {copied ? (
              <Check className="h-4 w-4 text-zinc-200" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </Button>
        </div>
      </header>

      <div className="relative flex-1 px-4 py-3">
        <div className="relative max-h-[min(420px,55vh)] min-h-[180px] overflow-y-auto rounded-xl border border-zinc-800 bg-black p-4 text-sm leading-relaxed text-zinc-100 shadow-inner">
          {slot.error ? (
            <p className="text-sm text-red-400">{slot.error}</p>
          ) : slot.streaming && !slot.text ? (
            <div className="space-y-2">
              {[1, 0.92, 0.78, 0.64].map((w, i) => (
                <div
                  key={i}
                  className="h-2.5 animate-pulse rounded-full bg-zinc-800"
                  style={{ width: `${w * 100}%` }}
                />
              ))}
            </div>
          ) : slot.text ? (
            <>
              <p className="whitespace-pre-wrap break-words">
                {slot.text}
                {slot.streaming ? (
                  <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-zinc-500 align-middle" />
                ) : null}
              </p>
              <AnimatePresence>
                {slot.streaming ? (
                  <motion.p
                    key="streaming-hint"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="mt-2 text-xs text-zinc-500"
                  >
                    Streaming…
                  </motion.p>
                ) : null}
              </AnimatePresence>
            </>
          ) : (
            <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 text-center">
              <MessageSquareText
                className="h-8 w-8 text-zinc-700"
                strokeWidth={1.25}
                aria-hidden
              />
              <p className="max-w-[200px] text-sm text-zinc-600">
                No output yet. Run a comparison to stream this lane.
              </p>
            </div>
          )}
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 px-4 py-3 text-xs text-zinc-500">
        <span className="font-mono tabular-nums">
          Output tokens:{" "}
          <span className="text-zinc-300">
            {outputTokens !== undefined ? outputTokens : "—"}
          </span>
        </span>
        <span className="font-mono tabular-nums">
          Latency: <span className="text-zinc-300">{latency}</span>
        </span>
      </footer>
    </motion.article>
  );
}
