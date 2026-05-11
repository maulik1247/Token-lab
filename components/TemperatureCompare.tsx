"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Info, Moon, Sun } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { TokenDisplay } from "@/components/TokenDisplay";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { tokenizeText } from "@/lib/tokenizer";

type ComparisonResult = {
  temperature: number;
  output: string;
  latencyMs: number;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
};

type ApiResponse =
  | {
      model: string;
      results: ComparisonResult[];
      usage: {
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
      };
      pricing: {
        inputPer1M: number;
        outputPer1M: number;
        contextWindow: number;
      };
    }
  | {
      error: string;
    };

const DEFAULT_PROMPT =
  "Write a short product announcement for a new AI coding assistant.";

const temperatures = [0, 0.7, 1];
const MODEL_OPTIONS = [
  "gpt-4o-mini",
  "gpt-4o",
  "gpt-4.1-mini",
  "gpt-4.1",
  "gpt-5-nano",
  "gpt-5-mini",
  "gpt-5",
] as const;
const FALLBACK_PRICING = {
  inputPer1M: 0.4,
  outputPer1M: 1.6,
  contextWindow: 128000,
};
type ThemeMode = "dark" | "light";
type HelpTopic =
  | "tokens"
  | "characters"
  | "token-visualization"
  | "cost"
  | "context-usage"
  | null;

export function TemperatureCompare() {
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [results, setResults] = useState<ComparisonResult[]>([]);
  const [model, setModel] = useState<string>(MODEL_OPTIONS[0]);
  const [selectedModel, setSelectedModel] = useState<string>(MODEL_OPTIONS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [requestMs, setRequestMs] = useState<number | null>(null);
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [helpTopic, setHelpTopic] = useState<HelpTopic>(null);
  const [pricing, setPricing] = useState(FALLBACK_PRICING);
  const [usage, setUsage] = useState({
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  });

  const tokens = useMemo(() => tokenizeText(prompt), [prompt]);
  const characterCount = prompt.length;
  const isDark = theme === "dark";
  const panelClass = isDark
    ? "border-zinc-800 bg-zinc-900 text-zinc-100"
    : "border-zinc-300 bg-white text-zinc-900";
  const mutedClass = isDark ? "text-zinc-400" : "text-zinc-600";
  const inputClass = isDark
    ? "border-zinc-700 bg-black text-zinc-100"
    : "border-zinc-300 bg-zinc-50 text-zinc-900";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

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
  const chartData = useMemo(
    () =>
      temperatures.map((temperature) => {
        const result = results.find((entry) => entry.temperature === temperature);
        const inputTokens = result?.usage.inputTokens ?? 0;
        const outputTokens = result?.usage.outputTokens ?? 0;
        const cost =
          (inputTokens / 1_000_000) * pricing.inputPer1M +
          (outputTokens / 1_000_000) * pricing.outputPer1M;
        return {
          temperature: `t${temperature}`,
          inputTokens,
          outputTokens,
          cost: Number(cost.toFixed(4)),
          latencyMs: Number((result?.latencyMs ?? 0).toFixed(0)),
        };
      }),
    [results, pricing],
  );

  function resetPlayground() {
    setPrompt("");
    setResults([]);
    setUsage({ inputTokens: 0, outputTokens: 0, totalTokens: 0 });
    setRequestMs(null);
    setError("");
  }
  const helpContent: Record<
    Exclude<HelpTopic, null>,
    { title: string; description: string; details: string[] }
  > = {
    "token-visualization": {
      title: "Token Visualization",
      description:
        "Shows how your prompt is split into tokens before being sent to the model.",
      details: [
        "Each chip represents one token, not necessarily one word.",
        "Tokens are used for billing and also consume context window size.",
        "Short words, spaces, punctuation, and emojis can all be separate tokens.",
        "Use this to spot prompts that are longer than they look.",
      ],
    },
    tokens: {
      title: "Tokens",
      description:
        "Tokens are the atomic text units a model reads and writes.",
      details: [
        "A token can be a whole word, part of a word, punctuation, or whitespace.",
        "Token count drives both cost and context usage.",
        "This card shows prompt token count in real-time as you type.",
        "After generation, total request usage is reflected in cost and context cards.",
      ],
    },
    characters: {
      title: "Characters",
      description:
        "Character count is the raw length of your prompt text.",
      details: [
        "Characters are not the same as tokens.",
        "Different languages and symbols can map to tokens differently.",
        "Character count is useful for quick readability checks.",
        "Billing and context limits are still token-based, not character-based.",
      ],
    },
    cost: {
      title: "Estimated Cost",
      description:
        "Calculated using model-specific input and output token pricing.",
      details: [
        "Formula: (input_tokens / 1,000,000) x input_price + (output_tokens / 1,000,000) x output_price.",
        "Before generation, this card shows a rough estimate from prompt tokens only.",
        "After generation, it updates using actual usage from the API response.",
        "Different models have different prices, so cost changes with model selection.",
      ],
    },
    "context-usage": {
      title: "Context Usage",
      description:
        "Represents how much of the model context window is currently consumed.",
      details: [
        "Formula: (tokens_used / context_window) x 100.",
        "Higher usage leaves less room for longer or multi-turn responses.",
        "If context usage gets too high, output quality may drop or truncation can happen.",
        "Switching to models with larger windows can help with long prompts.",
      ],
    },
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const startedAt = performance.now();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt, model: selectedModel }),
      });

      const data = (await response.json()) as ApiResponse;

      if (!response.ok || "error" in data) {
        throw new Error("error" in data ? data.error : "Failed to generate output.");
      }

      setModel(data.model);
      setResults(data.results);
      setUsage(data.usage);
      setPricing(data.pricing);
      setRequestMs(performance.now() - startedAt);
    } catch (submissionError) {
      setResults([]);
      setUsage({ inputTokens: 0, outputTokens: 0, totalTokens: 0 });
      setRequestMs(null);
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Request failed unexpectedly.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={`text-xs uppercase tracking-[0.2em] ${mutedClass}`}>
            Token Lab
          </p>
          <p className="text-lg font-semibold">AI Playground</p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={selectedModel}
            onValueChange={(value) => setSelectedModel(value)}
          >
            <SelectTrigger className={isDark ? "" : "border-zinc-300 bg-zinc-50 text-zinc-900"}>
              <SelectValue placeholder="Select model" />
            </SelectTrigger>
            <SelectContent className={isDark ? "" : "border-zinc-300 bg-white text-zinc-900 shadow-zinc-300/50"}>
              {MODEL_OPTIONS.map((option) => (
                <SelectItem
                  key={option}
                  value={option}
                  className={
                    isDark
                      ? ""
                      : "focus:bg-zinc-100 data-[highlighted]:bg-zinc-100 data-[highlighted]:text-zinc-900"
                  }
                >
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
            className={
              isDark
                ? inputClass
                : `${inputClass} hover:bg-zinc-100 hover:text-zinc-900`
            }
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
            title={`Switch to ${isDark ? "light" : "dark"} mode`}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className={panelClass}>
          <CardContent className="p-3">
          <div className="flex items-center gap-1">
            <p className={`text-xs ${mutedClass}`}>Tokens</p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`h-5 w-5 ${mutedClass}`}
              onClick={() => setHelpTopic("tokens")}
              aria-label="Learn about tokens"
            >
              <Info className="h-3.5 w-3.5" />
            </Button>
          </div>
          <p className="mt-1 text-2xl font-semibold">{tokens.length}</p>
          </CardContent>
        </Card>
        <Card className={panelClass}>
          <CardContent className="p-3">
          <div className="flex items-center gap-1">
            <p className={`text-xs ${mutedClass}`}>Characters</p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`h-5 w-5 ${mutedClass}`}
              onClick={() => setHelpTopic("characters")}
              aria-label="Learn about characters"
            >
              <Info className="h-3.5 w-3.5" />
            </Button>
          </div>
          <p className="mt-1 text-2xl font-semibold">{characterCount}</p>
          </CardContent>
        </Card>
        <Card className={panelClass}>
          <CardContent className="p-3">
          <div className="flex items-center gap-1">
            <p className={`text-xs ${mutedClass}`}>Est. Cost</p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`h-5 w-5 ${mutedClass}`}
              onClick={() => setHelpTopic("cost")}
              aria-label="Learn about estimated cost"
            >
              <Info className="h-3.5 w-3.5" />
            </Button>
          </div>
          <p className="mt-1 text-2xl font-semibold">
            ${displayCost.toFixed(4)}
          </p>
          </CardContent>
        </Card>
        <Card className={panelClass}>
          <CardContent className="p-3">
          <div className="flex items-center gap-1">
            <p className={`text-xs ${mutedClass}`}>Context Usage</p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`h-5 w-5 ${mutedClass}`}
              onClick={() => setHelpTopic("context-usage")}
              aria-label="Learn about context usage"
            >
              <Info className="h-3.5 w-3.5" />
            </Button>
          </div>
          <p className="mt-1 text-2xl font-semibold">
            {contextUsage.toFixed(2)}%
          </p>
          </CardContent>
        </Card>
      </div>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className={panelClass}>
          <CardContent className="p-4">
            <p className="mb-2 text-sm font-semibold">Token Breakdown</p>
            <ChartContainer
              config={{
                inputTokens: { label: "Input", color: "#a1a1aa" },
                outputTokens: { label: "Output", color: "#ffffff" },
              }}
              className="h-56 w-full"
            >
              <BarChart data={chartData}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#3f3f46" />
                <XAxis dataKey="temperature" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={36} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="inputTokens" fill="var(--color-inputTokens)" radius={4} />
                <Bar dataKey="outputTokens" fill="var(--color-outputTokens)" radius={4} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className={panelClass}>
          <CardContent className="p-4">
            <p className="mb-2 text-sm font-semibold">Cost Comparison</p>
            <ChartContainer
              config={{ cost: { label: "Cost ($)", color: "#ffffff" } }}
              className="h-56 w-full"
            >
              <BarChart data={chartData}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#3f3f46" />
                <XAxis dataKey="temperature" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={36} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="cost" fill="var(--color-cost)" radius={4} />
              </BarChart>
            </ChartContainer>
            <div className={`mt-2 rounded-md border px-2.5 py-1 text-xs ${inputClass}`}>
              Total request cost: ${totalCost.toFixed(4)}
            </div>
          </CardContent>
        </Card>

        <Card className={panelClass}>
          <CardContent className="p-4">
            <p className="mb-2 text-sm font-semibold">Latency Comparison</p>
            <ChartContainer
              config={{ latencyMs: { label: "Latency (ms)", color: "#ffffff" } }}
              className="h-56 w-full"
            >
              <BarChart data={chartData}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#3f3f46" />
                <XAxis dataKey="temperature" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={36} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="latencyMs" fill="var(--color-latencyMs)" radius={4} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </section>

      <div className="flex flex-1 flex-col gap-4">
        <form
          onSubmit={handleSubmit}
          className={`flex flex-col rounded-2xl border p-4 shadow-2xl ${panelClass} ${isDark ? "shadow-black/30" : "shadow-zinc-300/40"}`}
        >
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Your Prompt</p>
            <Button
              type="button"
              variant="ghost"
              onClick={resetPlayground}
              className={`${mutedClass} hover:bg-zinc-100/80 hover:text-zinc-900 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-200`}
            >
              Reset
            </Button>
          </div>

          <Textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            className={`min-h-32 ${inputClass}`}
            placeholder="Type your prompt..."
          />

          <div className="mt-3 flex items-center justify-end">
            <span className={`rounded-md border px-2.5 py-1 text-xs ${inputClass}`}>
              {tokens.length} tokens
            </span>
          </div>

          <div className="mt-4">
            <div className="mb-2 flex items-center gap-1">
              <p className="text-sm font-semibold">Token Visualization</p>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={`h-5 w-5 ${mutedClass}`}
                onClick={() => setHelpTopic("token-visualization")}
                aria-label="Learn about token visualization"
              >
                <Info className="h-3.5 w-3.5" />
              </Button>
            </div>
            <TokenDisplay tokens={tokens} isDark={isDark} />
          </div>

          <Button
            type="submit"
            disabled={loading || !prompt.trim()}
            className={`mt-4 rounded-xl ${
              isDark
                ? "border-zinc-700 bg-white text-black hover:bg-zinc-200"
                : "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            {loading ? "Generating..." : "Compare Temperatures"}
          </Button>

          {error ? (
            <p className={`mt-3 rounded-lg border px-3 py-2 text-sm ${inputClass}`}>
              {error}
            </p>
          ) : null}
        </form>

        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {temperatures.map((temperature) => {
            const result = results.find((entry) => entry.temperature === temperature);
            return (
              <article
                key={temperature}
                className={`flex min-h-80 flex-col rounded-2xl border p-4 xl:h-full ${panelClass}`}
              >
                <header className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold">
                      Temperature {temperature}
                    </h2>
                    <p className={`text-xs ${mutedClass}`}>Comparison output</p>
                  </div>
                  <span className={`rounded-md border px-2 py-0.5 text-xs ${inputClass}`}>
                    {temperature.toFixed(1)}
                  </span>
                </header>

                <div className={`flex-1 overflow-y-auto rounded-xl border p-4 text-sm leading-7 ${inputClass}`}>
                  {loading ? (
                    <div className="space-y-2">
                      <div className={`h-3 w-full animate-pulse rounded ${isDark ? "bg-zinc-800" : "bg-zinc-300"}`} />
                      <div className={`h-3 w-11/12 animate-pulse rounded ${isDark ? "bg-zinc-800" : "bg-zinc-300"}`} />
                      <div className={`h-3 w-10/12 animate-pulse rounded ${isDark ? "bg-zinc-800" : "bg-zinc-300"}`} />
                      <div className={`h-3 w-8/12 animate-pulse rounded ${isDark ? "bg-zinc-800" : "bg-zinc-300"}`} />
                    </div>
                  ) : result?.output ? (
                    <p className="whitespace-pre-wrap break-words">{result.output}</p>
                  ) : (
                    <p className={mutedClass}>
                      Submit a prompt to compare outputs side-by-side.
                    </p>
                  )}
                </div>

                <footer className={`mt-3 flex items-center justify-between text-xs ${mutedClass}`}>
                  <span>{model}</span>
                  <span>
                    {loading || requestMs === null
                      ? "..."
                      : `${(requestMs / 1000).toFixed(1)}s`}
                  </span>
                </footer>
              </article>
            );
          })}
        </section>

      </div>

      <p className={`text-xs ${mutedClass}`}>
        Tip: Lower temperatures are more deterministic, higher temperatures are
        more creative.
      </p>

      <Dialog open={helpTopic !== null} onOpenChange={(open) => !open && setHelpTopic(null)}>
        <DialogContent className={isDark ? "" : "border-zinc-300 bg-white text-zinc-900"}>
          {helpTopic ? (
            <DialogHeader>
              <DialogTitle>{helpContent[helpTopic].title}</DialogTitle>
              <DialogDescription className={isDark ? "text-zinc-400" : "text-zinc-600"}>
                {helpContent[helpTopic].description}
              </DialogDescription>
              <ul className={`mt-3 list-disc space-y-2 pl-5 text-sm ${isDark ? "text-zinc-300" : "text-zinc-700"}`}>
                {helpContent[helpTopic].details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            </DialogHeader>
          ) : null}
        </DialogContent>
      </Dialog>

      {loading ? (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-2 text-sm shadow-lg ${
            isDark
              ? "border-zinc-700 bg-zinc-900 text-zinc-100"
              : "border-zinc-300 bg-white text-zinc-900"
          }`}
        >
          Generating...
        </div>
      ) : null}
    </div>
  );
}
