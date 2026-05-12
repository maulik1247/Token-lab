import OpenAI from "openai";
import {
  DEFAULT_PLAYGROUND_MODEL,
  getModelPricing as getCatalogPricing,
  resolvePlaygroundModel,
} from "@/lib/model-catalog";

export { DEFAULT_PLAYGROUND_MODEL };

let client: OpenAI | null = null;

export { PLAYGROUND_MODEL_IDS, MODEL_CATALOG, type PlaygroundModelId } from "@/lib/model-catalog";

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
  return resolvePlaygroundModel(modelOverride);
}

export function getModelPricing(modelName: string) {
  return getCatalogPricing(modelName);
}
