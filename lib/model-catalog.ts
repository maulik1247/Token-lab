export type PlaygroundModelId = "gpt-4.1-mini" | "gpt-4.1" | "gpt-4o";

export const PLAYGROUND_MODEL_IDS: readonly PlaygroundModelId[] = [
  "gpt-4.1-mini",
  "gpt-4.1",
  "gpt-4o",
] as const;

export const DEFAULT_PLAYGROUND_MODEL: PlaygroundModelId = "gpt-4.1-mini";

type ModelPricing = {
  inputPer1M: number;
  outputPer1M: number;
  contextWindow: number;
};

const MODEL_PRICING: Record<PlaygroundModelId, ModelPricing> = {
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
  "gpt-4o": {
    inputPer1M: 5,
    outputPer1M: 15,
    contextWindow: 128000,
  },
};

export type ModelCatalogEntry = {
  id: PlaygroundModelId;
  label: string;
  speed: "Fast" | "Balanced" | "Deep";
  quality: "Great" | "Excellent" | "Flagship";
  /** Short tagline for pricing row */
  pricingNote: string;
};

export const MODEL_CATALOG: Record<PlaygroundModelId, ModelCatalogEntry> = {
  "gpt-4.1-mini": {
    id: "gpt-4.1-mini",
    label: "GPT-4.1 mini",
    speed: "Fast",
    quality: "Great",
    pricingNote: "Lowest $/M · best for iteration",
  },
  "gpt-4.1": {
    id: "gpt-4.1",
    label: "GPT-4.1",
    speed: "Balanced",
    quality: "Excellent",
    pricingNote: "Strong reasoning · mid cost",
  },
  "gpt-4o": {
    id: "gpt-4o",
    label: "GPT-4o",
    speed: "Deep",
    quality: "Flagship",
    pricingNote: "Premium quality · higher $/M",
  },
};

export function isPlaygroundModelId(value: string): value is PlaygroundModelId {
  return (PLAYGROUND_MODEL_IDS as readonly string[]).includes(value);
}

export function resolvePlaygroundModel(modelOverride?: string | null): PlaygroundModelId {
  const preferred =
    modelOverride?.trim() ||
    (typeof process !== "undefined" && process.env.OPENAI_MODEL) ||
    DEFAULT_PLAYGROUND_MODEL;
  if (isPlaygroundModelId(preferred)) {
    return preferred;
  }
  return DEFAULT_PLAYGROUND_MODEL;
}

export function getModelPricing(modelName: string): ModelPricing {
  if (isPlaygroundModelId(modelName)) {
    return MODEL_PRICING[modelName];
  }
  return MODEL_PRICING[DEFAULT_PLAYGROUND_MODEL];
}
