"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Binary, Braces, Coins, Layers, Sparkles } from "lucide-react";
import { AmbientBackground } from "@/components/playground/AmbientBackground";
import { MetricGlowCard } from "@/components/playground/MetricGlowCard";
import {
  ComparisonTemperaturesPanel,
  DEFAULT_LANE_TEMPERATURES,
  LANE_IDS,
  type LaneId,
} from "@/components/playground/ComparisonTemperaturesPanel";
import { DashboardSection } from "@/components/playground/DashboardSection";
import { PlaygroundModelSelect } from "@/components/playground/PlaygroundModelSelect";
import {
  TemperatureOutputCard,
  type StreamSlot,
} from "@/components/playground/TemperatureOutputCard";
import { TokenDisplay } from "@/components/TokenDisplay";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Textarea } from "@/components/ui/textarea";
import { consumeNdjsonStream, type NdjsonStreamLine } from "@/lib/ndjson-stream";
import {
  DEFAULT_PLAYGROUND_MODEL,
  getModelPricing,
  type PlaygroundModelId,
} from "@/lib/model-catalog";
import { tokenizeText } from "@/lib/tokenizer";
import { cn } from "@/lib/utils";

const DEFAULT_PROMPT =
  "Write a short product announcement for a new AI coding assistant.";

function emptySlots(): Record<LaneId, StreamSlot> {
  return {
    0: { text: "", streaming: false },
    1: { text: "", streaming: false },
    2: { text: "", streaming: false },
  };
}

function clampTemperature(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(2, Math.max(0, value));
}

export function TemperatureCompare() {
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [slots, setSlots] = useState<Record<LaneId, StreamSlot>>(emptySlots);
  const [selectedModel, setSelectedModel] =
    useState<PlaygroundModelId>(DEFAULT_PLAYGROUND_MODEL);
  const [resolvedModel, setResolvedModel] = useState<string | null>(null);
  const [laneTemperatures, setLaneTemperatures] =
    useState<[number, number, number]>(DEFAULT_LANE_TEMPERATURES);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [usage, setUsage] = useState({
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  });
  const [wallMs, setWallMs] = useState<number | null>(null);

  const pricing = useMemo(
    () => getModelPricing(resolvedModel ?? selectedModel),
    [resolvedModel, selectedModel],
  );

  const abortRef = useRef<AbortController | null>(null);
  const textAccRef = useRef<Partial<Record<LaneId, string>>>({});
  const rafRef = useRef<number | null>(null);

  const tokens = useMemo(() => tokenizeText(prompt), [prompt]);
  const characterCount = prompt.length;
  const promptEstimatedCost = (tokens.length / 1_000_000) * pricing.inputPer1M;
  const actualCost =
    (usage.inputTokens / 1_000_000) * pricing.inputPer1M +
    (usage.outputTokens / 1_000_000) * pricing.outputPer1M;
  const displayCost = usage.totalTokens > 0 ? actualCost : promptEstimatedCost;
  const contextUsage =
    ((usage.totalTokens > 0 ? usage.totalTokens : tokens.length) /
      pricing.contextWindow) *
    100;
  const totalCost = Number(actualCost.toFixed(4));

  const hasRunData = usage.totalTokens > 0;

  const footprintInputTokens = hasRunData ? tokens.length : 0;
  const footprintCharacters = hasRunData ? characterCount : 0;
  const footprintCost = hasRunData ? displayCost : 0;
  const footprintContextPercent = hasRunData ? contextUsage : 0;

  const outputsIdleEmpty = useMemo(
    () =>
      LANE_IDS.every((lane) => {
        const s = slots[lane];
        return s && !s.streaming && !s.text && !s.error;
      }),
    [slots],
  );
  const showOutputsPlaceholder = !hasRunData && !loading && outputsIdleEmpty;

  const chartTheme = useMemo(
    () => ({
      gridStroke: "#3f3f46",
      axisTick: "#a1a1aa",
      inputBar: "#71717a",
      outputBar: "#fafafa",
      monoBar: "#d4d4d8",
    }),
    [],
  );

  const chartData = useMemo(
    () =>
      LANE_IDS.map((lane) => {
        const slot = slots[lane];
        const inputTokens = slot?.usage?.inputTokens ?? 0;
        const outputTokens = slot?.usage?.outputTokens ?? 0;
        const cost =
          (inputTokens / 1_000_000) * pricing.inputPer1M +
          (outputTokens / 1_000_000) * pricing.outputPer1M;
        return {
          laneLabel: `L${String(lane + 1)}`,
          temperature: `${laneTemperatures[lane].toFixed(2)}`,
          inputTokens,
          outputTokens,
          cost: Number(cost.toFixed(4)),
          latencyMs: Number((slot?.latencyMs ?? 0).toFixed(0)),
        };
      }),
    [slots, pricing, laneTemperatures],
  );

  const breakdownChartConfig = useMemo(
    () => ({
      inputTokens: { label: "Input", color: chartTheme.inputBar },
      outputTokens: { label: "Output", color: chartTheme.outputBar },
    }),
    [chartTheme],
  );

  const costChartConfig = useMemo(
    () => ({ cost: { label: "Cost ($)", color: chartTheme.monoBar } }),
    [chartTheme],
  );

  const latencyChartConfig = useMemo(
    () => ({ latencyMs: { label: "Latency (ms)", color: chartTheme.monoBar } }),
    [chartTheme],
  );

  const flushRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const scheduleSlotsFlush = useCallback(() => {
    if (rafRef.current !== null) {
      return;
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      setSlots((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const lane of LANE_IDS) {
          const cur = prev[lane];
          if (!cur?.streaming) {
            continue;
          }
          const text = textAccRef.current[lane];
          if (text === undefined) {
            continue;
          }
          if (cur.text !== text) {
            next[lane] = { ...cur, text, streaming: true };
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });
  }, []);

  const pushDelta = useCallback(
    (lane: LaneId, chunk: string) => {
      textAccRef.current[lane] = (textAccRef.current[lane] ?? "") + chunk;
      scheduleSlotsFlush();
    },
    [scheduleSlotsFlush],
  );

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      flushRaf();
    };
  }, [flushRaf]);

  function handleLaneTemperatureChange(lane: LaneId, value: number) {
    const clamped = clampTemperature(value);
    setLaneTemperatures((prev) => {
      if (prev[lane] === clamped) {
        return prev;
      }
      const next: [number, number, number] = [...prev];
      next[lane] = clamped;
      return next;
    });
  }

  function resetPlayground() {
    abortRef.current?.abort();
    flushRaf();
    textAccRef.current = {};
    setPrompt("");
    setSlots(emptySlots());
    setUsage({ inputTokens: 0, outputTokens: 0, totalTokens: 0 });
    setWallMs(null);
    setResolvedModel(null);
    setError("");
    setLaneTemperatures([...DEFAULT_LANE_TEMPERATURES]);
  }

  async function runStreamForLane(
    lane: LaneId,
    temperature: number,
    signal: AbortSignal,
  ) {
    const response = await fetch("/api/chat/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        model: selectedModel,
        temperature,
      }),
      signal,
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      delete textAccRef.current[lane];
      setSlots((prev) => ({
        ...prev,
        [lane]: {
          ...prev[lane],
          streaming: false,
          error:
            payload.error ??
            `Request failed with status ${response.status.toString()}.`,
        },
      }));
      return;
    }

    await consumeNdjsonStream(
      response,
      (line: NdjsonStreamLine) => {
        if (line.type === "delta") {
          pushDelta(lane, line.text);
        } else if (line.type === "done") {
          flushRaf();
          const finalText = textAccRef.current[lane] ?? "";
          delete textAccRef.current[lane];

          setResolvedModel((prev) => prev ?? line.model);
          setUsage((prev) => ({
            inputTokens: prev.inputTokens + line.usage.inputTokens,
            outputTokens: prev.outputTokens + line.usage.outputTokens,
            totalTokens: prev.totalTokens + line.usage.totalTokens,
          }));

          setSlots((prev) => ({
            ...prev,
            [lane]: {
              text: finalText,
              streaming: false,
              usage: line.usage,
              latencyMs: line.latencyMs,
            },
          }));
        } else if (line.type === "error") {
          flushRaf();
          delete textAccRef.current[lane];
          setSlots((prev) => ({
            ...prev,
            [lane]: {
              ...prev[lane],
              streaming: false,
              error: line.message,
            },
          }));
        }
      },
      signal,
    );

    flushRaf();
    const tailText = textAccRef.current[lane];
    delete textAccRef.current[lane];
    setSlots((prev) => {
      if (!prev[lane]) {
        return prev;
      }
      if (!prev[lane].streaming) {
        return prev;
      }
      return {
        ...prev,
        [lane]: {
          ...prev[lane],
          streaming: false,
          text: tailText ?? prev[lane].text ?? "",
        },
      };
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    abortRef.current?.abort();
    flushRaf();
    textAccRef.current = {};
    setResolvedModel(null);
    setUsage({ inputTokens: 0, outputTokens: 0, totalTokens: 0 });
    setWallMs(null);

    const tempsSnapshot: [number, number, number] = [
      clampTemperature(laneTemperatures[0]),
      clampTemperature(laneTemperatures[1]),
      clampTemperature(laneTemperatures[2]),
    ];

    const nextSlots: Record<LaneId, StreamSlot> = { ...emptySlots() };
    for (const lane of LANE_IDS) {
      nextSlots[lane] = { text: "", streaming: true };
    }
    setSlots(nextSlots);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.getElementById("playground-outputs")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    });

    const controller = new AbortController();
    abortRef.current = controller;

    const startedAt = performance.now();

    try {
      await Promise.all(
        LANE_IDS.map((lane) =>
          runStreamForLane(lane, tempsSnapshot[lane], controller.signal),
        ),
      );
      setWallMs(performance.now() - startedAt);
    } catch (submissionError) {
      if ((submissionError as Error).name !== "AbortError") {
        setError(
          submissionError instanceof Error
            ? submissionError.message
            : "Request failed unexpectedly.",
        );
      }
    } finally {
      setLoading(false);
    }
  }

  const modelLabel = resolvedModel ?? selectedModel;

  return (
    <div className="relative min-h-screen text-zinc-100">
      <AmbientBackground />

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 mx-auto flex w-full max-w-[1580px] flex-col gap-12 px-4 py-10 sm:gap-14 sm:px-6 lg:px-10"
      >
        <DashboardSection
          eyebrow="Token Lab"
          title="AI Playground"
          description={
            <>
              <span className="hidden sm:block">
                Pick a model, set three temperatures, then write your prompt in the section below.
                After you run, outputs appear first; footprint metrics and charts follow so you can
                review usage and compare lanes.
              </span>
              <span className="sm:hidden">
                Choose a model, set temperatures, run your prompt—then scroll to outputs, footprint,
                and charts.
              </span>
            </>
          }
          titleAside={
            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                Model
              </span>
              <PlaygroundModelSelect
                value={selectedModel}
                onChange={setSelectedModel}
              />
            </div>
          }
        />

        <DashboardSection
          eyebrow="Sampling"
          title="Temperature lanes"
          description="Each lane sends the same prompt at a different temperature when you run a comparison."
        >
          <ComparisonTemperaturesPanel
            values={laneTemperatures}
            onLaneChange={handleLaneTemperatureChange}
            disabled={loading}
          />
        </DashboardSection>

        <DashboardSection
          eyebrow="Compose"
          title="Prompt & run"
          description={
            <>
              <span className="hidden sm:block">
                Start here: edit your prompt, inspect tokenizer chips, and run. Results and analytics
                show up in the sections below.
              </span>
              <span className="sm:hidden">
                Edit your prompt, inspect tokens, run—results and charts appear below.
              </span>
            </>
          }
          contentClassName="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start"
        >
            <motion.form
              onSubmit={handleSubmit}
              className="flex min-w-0 flex-col gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5 shadow-sm transition-[box-shadow,border-color] focus-within:border-zinc-700 focus-within:shadow-[0_0_0_1px_rgba(63,63,70,0.45)] lg:min-h-0"
            >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-950 text-zinc-400">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-zinc-100">Your prompt</p>
                  <p className="text-xs text-zinc-500">
                    Tokens update live · streams run in parallel
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={resetPlayground}
                className="text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                Reset
              </Button>
            </div>

            <Textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              className="min-h-36 rounded-xl border border-zinc-700 bg-black text-sm text-zinc-100 shadow-inner placeholder:text-zinc-600 focus-visible:border-zinc-500 focus-visible:ring-1 focus-visible:ring-zinc-500"
              placeholder="Describe what you want the model to write..."
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
              <span className="rounded-md border border-zinc-800 bg-zinc-950 px-3 py-1 font-mono text-[11px] text-zinc-300">
                {tokens.length} tokens
              </span>
              <span>
                Context window · {pricing.contextWindow.toLocaleString()} tokens
              </span>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-zinc-100">Token visualization</p>
              <TokenDisplay tokens={tokens} />
            </div>

            <Button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="h-12 rounded-xl border border-zinc-700 bg-white px-6 text-sm font-semibold text-black shadow-sm transition hover:bg-zinc-200 focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex items-center justify-center gap-2">
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-400 border-t-zinc-900" />
                    Generating…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Compare temperatures
                  </>
                )}
              </span>
            </Button>

            {error ? (
              <p className="rounded-lg border border-red-900/60 bg-red-950/30 px-3 py-2 text-sm text-red-200">
                {error}
              </p>
            ) : null}
            </motion.form>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="min-w-0 rounded-xl border border-zinc-800 bg-zinc-900 p-5 shadow-sm"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                Last run
              </p>
              <p className="mt-1 text-xs text-zinc-600">
                <span className="hidden sm:inline">
                  Wall time, token sum, and pricing for the most recent comparison (model is set above).
                </span>
                <span className="sm:hidden">Stats from your last comparison run.</span>
              </p>
              <div className="mt-3 grid gap-3 text-sm text-zinc-300 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-lg border border-zinc-800 bg-black p-3">
                  <p className="text-[11px] uppercase tracking-wide text-zinc-500">
                    Parallel wall time
                  </p>
                  <p className="mt-1 font-mono text-sm text-zinc-100">
                    {wallMs !== null ? `${wallMs.toFixed(0)} ms` : loading ? "…" : "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-black p-3">
                  <p className="text-[11px] uppercase tracking-wide text-zinc-500">
                    Total tokens (sum)
                  </p>
                  <p className="mt-1 font-mono text-sm text-zinc-100">
                    {usage.totalTokens > 0
                      ? usage.totalTokens.toLocaleString()
                      : "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-black p-3 sm:col-span-2 lg:col-span-1">
                  <p className="text-[11px] uppercase tracking-wide text-zinc-500">
                    Pricing snapshot
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                    In ${pricing.inputPer1M}/M · Out ${pricing.outputPer1M}/M
                  </p>
                </div>
              </div>
            </motion.div>
        </DashboardSection>

        <DashboardSection
          id="playground-outputs"
          eyebrow="Results"
          title="Outputs"
          description="One card per lane while generating or after a run. The page scrolls here when you click Compare."
          contentClassName="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3"
        >
          {showOutputsPlaceholder ? (
            <div className="col-span-full rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/50 px-6 py-14 text-center">
              <p className="text-sm font-medium text-zinc-300">No outputs yet</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
                Run a comparison to stream three answers side by side—one temperature per lane.
              </p>
            </div>
          ) : (
            LANE_IDS.map((lane, index) => (
              <TemperatureOutputCard
                key={lane}
                temperature={laneTemperatures[lane]}
                modelLabel={modelLabel}
                slot={slots[lane] ?? { text: "", streaming: false }}
                index={index}
                laneLabel={`Lane ${String(lane + 1)}`}
              />
            ))
          )}
        </DashboardSection>

        <DashboardSection
          eyebrow="Metrics"
          title="Prompt footprint"
          description="All zeros until a run finishes; then shows your prompt size and combined usage across the three lanes."
          contentClassName="rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-4 sm:p-5"
        >
          {loading && !hasRunData ? (
            <p className="mb-3 flex items-center gap-2 text-xs text-zinc-500">
              <span
                className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-zinc-600 border-t-zinc-300"
                aria-hidden
              />
              <span>Waiting for usage from the API—numbers update as each lane finishes.</span>
            </p>
          ) : null}
          <div
            className={cn(
              "grid gap-3 sm:grid-cols-2 xl:grid-cols-4",
              loading && !hasRunData && "opacity-70 transition-opacity",
            )}
          >
          <MetricGlowCard
            icon={Binary}
            label="Input Tokens"
            value={footprintInputTokens.toLocaleString()}
            accent="violet"
            delay={0}
          />
          <MetricGlowCard
            icon={Braces}
            label="Character Count"
            value={footprintCharacters.toLocaleString()}
            accent="cyan"
            delay={0.05}
          />
          <MetricGlowCard
            icon={Coins}
            label="Estimated Cost"
            value={`$${footprintCost.toFixed(4)}`}
            accent="blue"
            delay={0.1}
          />
          <MetricGlowCard
            icon={Layers}
            label="Context Window Usage"
            value={`${footprintContextPercent.toFixed(2)}%`}
            accent="amber"
            delay={0.15}
          />
          </div>
        </DashboardSection>

        <DashboardSection
          eyebrow="Analytics"
          title="Charts"
          description="Per-lane token split, estimated cost, and latency from your last run—scroll up to adjust the prompt and run again."
          contentClassName="space-y-3 rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-4 sm:p-5"
        >
          {!hasRunData ? (
            <p className="text-xs leading-relaxed text-zinc-600">
              Bars populate after your first successful run. Token and cost reflect API usage per lane.
            </p>
          ) : null}
          <div className="grid gap-4 lg:grid-cols-3">
          <Card className="border border-zinc-800 bg-zinc-900 shadow-sm transition-colors hover:border-zinc-700">
            <CardContent className="p-4">
              <p className="mb-2 text-sm font-semibold text-zinc-100">Token Breakdown</p>
              <ChartContainer config={breakdownChartConfig} className="h-56 w-full">
                <BarChart data={chartData}>
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 3"
                    stroke={chartTheme.gridStroke}
                  />
                  <XAxis
                    dataKey="laneLabel"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={36}
                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="inputTokens"
                    fill="var(--color-inputTokens)"
                    radius={4}
                  />
                  <Bar
                    dataKey="outputTokens"
                    fill="var(--color-outputTokens)"
                    radius={4}
                  />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card className="border border-zinc-800 bg-zinc-900 shadow-sm transition-colors hover:border-zinc-700">
            <CardContent className="p-4">
              <p className="mb-2 text-sm font-semibold text-zinc-100">Cost Comparison</p>
              <ChartContainer config={costChartConfig} className="h-56 w-full">
                <BarChart data={chartData}>
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 3"
                    stroke={chartTheme.gridStroke}
                  />
                  <XAxis
                    dataKey="laneLabel"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={36}
                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="cost" fill="var(--color-cost)" radius={4} />
                </BarChart>
              </ChartContainer>
              <div className="mt-2 rounded-lg border border-zinc-800 bg-black px-2.5 py-1 text-xs text-zinc-400">
                Total request cost: ${totalCost.toFixed(4)}
              </div>
            </CardContent>
          </Card>

          <Card className="border border-zinc-800 bg-zinc-900 shadow-sm transition-colors hover:border-zinc-700">
            <CardContent className="p-4">
              <p className="mb-2 text-sm font-semibold text-zinc-100">Latency Comparison</p>
              <ChartContainer config={latencyChartConfig} className="h-56 w-full">
                <BarChart data={chartData}>
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 3"
                    stroke={chartTheme.gridStroke}
                  />
                  <XAxis
                    dataKey="laneLabel"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={36}
                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="latencyMs" fill="var(--color-latencyMs)" radius={4} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
          </div>
        </DashboardSection>

        <p className="text-center text-xs text-zinc-500">
          Tip: Lower temperatures are more deterministic; higher temperatures are more creative.
        </p>
      </motion.div>

      <AnimatePresence>
        {loading ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-6 right-6 z-50 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-zinc-200 shadow-lg"
          >
            <div className="flex items-center gap-3">
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-zinc-500 opacity-50" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-zinc-400" />
              </span>
              <div>
                <p className="font-semibold text-zinc-100">Generating</p>
                <p className="text-xs text-zinc-500">Three parallel requests…</p>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
