import OpenAI from "openai";

let client: OpenAI | null = null;

type ModelPricing = {
  inputPer1M: number;
  outputPer1M: number;
  contextWindow: number;
};

const DEFAULT_MODEL = "gpt-4.1-mini";
export const SUPPORTED_MODELS = [
  "gpt-4o-mini",
  "gpt-4o",
  "gpt-4.1-mini",
  "gpt-4.1",
  "gpt-5-nano",
  "gpt-5-mini",
  "gpt-5",
] as const;

const MODEL_PRICING: Record<string, ModelPricing> = {
  "gpt-4.1-mini": {
    inputPer1M: 0.4,
    outputPer1M: 1.6,
    contextWindow: 128000,
  },
  "gpt-4.1": {
    inputPer1M: 2,
    outputPer1M: 8,
    contextWindow: 128000,
  },
  "gpt-4o-mini": {
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    contextWindow: 128000,
  },
  "gpt-4o": {
    inputPer1M: 5,
    outputPer1M: 15,
    contextWindow: 128000,
  },
  "gpt-5-nano": {
    inputPer1M: 0.2,
    outputPer1M: 0.8,
    contextWindow: 128000,
  },
  "gpt-5-mini": {
    inputPer1M: 1,
    outputPer1M: 4,
    contextWindow: 128000,
  },
  "gpt-5": {
    inputPer1M: 5,
    outputPer1M: 15,
    contextWindow: 128000,
  },
};

export function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("Missing OPENAI_API_KEY environment variable.");
  }

  if (!client) {
    client = new OpenAI({ apiKey });
  }

  return client;
}

export function getModelName(modelOverride?: string) {
  const preferred = modelOverride?.trim() || process.env.OPENAI_MODEL || DEFAULT_MODEL;
  if (SUPPORTED_MODELS.includes(preferred as (typeof SUPPORTED_MODELS)[number])) {
    return preferred;
  }
  return DEFAULT_MODEL;
}

export function getModelPricing(modelName: string): ModelPricing {
  return MODEL_PRICING[modelName] ?? MODEL_PRICING[DEFAULT_MODEL];
}
