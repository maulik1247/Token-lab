import { Tiktoken } from "js-tiktoken/lite";
import cl100k_base from "js-tiktoken/ranks/cl100k_base";

export type TokenChunk = {
  id: number;
  text: string;
};

let encoder: Tiktoken | null = null;

function getEncoder() {
  if (!encoder) {
    encoder = new Tiktoken(cl100k_base);
  }
  return encoder;
}

export function tokenizeText(text: string): TokenChunk[] {
  if (!text.trim()) {
    return [];
  }

  const activeEncoder = getEncoder();
  const tokenIds = activeEncoder.encode(text);

  return tokenIds.map((id) => ({
    id,
    text: activeEncoder.decode([id]),
  }));
}

export function countTokens(text: string) {
  return tokenizeText(text).length;
}
