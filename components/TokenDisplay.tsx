"use client";

import type { TokenChunk } from "@/lib/tokenizer";

type TokenDisplayProps = {
  tokens: TokenChunk[];
  isDark?: boolean;
};

export function TokenDisplay({ tokens, isDark = true }: TokenDisplayProps) {
  const containerClass = isDark
    ? "border-zinc-800 bg-black"
    : "border-zinc-300 bg-zinc-50";
  const chipClass = isDark
    ? "border-zinc-700 bg-zinc-900 text-zinc-100"
    : "border-zinc-300 bg-white text-zinc-900";

  return (
    <div className={`max-h-36 overflow-y-auto rounded-xl border p-3 ${containerClass}`}>
      {tokens.length === 0 ? (
        <p className="text-sm text-zinc-500">Tokenized output will appear here.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {tokens.map((token, index) => (
            <span
              key={`${token.id}-${index}`}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium shadow-sm ${chipClass}`}
              title={`Token #${index + 1} | ID: ${token.id}`}
            >
              {token.text.trim() || "␠"}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
