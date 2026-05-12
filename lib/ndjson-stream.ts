"use client";

export type NdjsonStreamLine =
  | { type: "delta"; text: string }
  | {
      type: "done";
      model: string;
      pricing: {
        inputPer1M: number;
        outputPer1M: number;
        contextWindow: number;
      };
      latencyMs: number;
      usage: {
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
      };
    }
  | { type: "error"; message: string };

export async function consumeNdjsonStream(
  response: Response,
  onLine: (line: NdjsonStreamLine) => void,
  signal?: AbortSignal,
) {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Missing response body.");
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (!signal?.aborted) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        continue;
      }
      try {
        onLine(JSON.parse(line) as NdjsonStreamLine);
      } catch {
        onLine({
          type: "error",
          message: "Failed to parse model stream.",
        });
      }
    }
  }

  if (buffer.trim()) {
    try {
      onLine(JSON.parse(buffer.trim()) as NdjsonStreamLine);
    } catch {
      /* ignore trailing garbage */
    }
  }
}
