"use client";

import { motion } from "framer-motion";
import type { TokenChunk } from "@/lib/tokenizer";

type TokenDisplayProps = {
  tokens: TokenChunk[];
};

export function TokenDisplay({ tokens }: TokenDisplayProps) {
  return (
    <div className="max-h-40 overflow-y-auto rounded-xl border border-zinc-800 bg-black p-3 shadow-inner">
      {tokens.length === 0 ? (
        <p className="text-sm text-zinc-500">
          Tokenized output will appear here as you type.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {tokens.map((token, index) => (
            <motion.span
              initial={{ opacity: 0, scale: 0.96, y: 2 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              whileHover={{
                scale: 1.03,
                y: -1,
                boxShadow: "0 0 0 1px rgb(63 63 70)",
              }}
              key={`${token.id}-${index}`}
              className="cursor-default rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-100 shadow-sm"
              title={`Token #${(index + 1).toString()} · ID ${token.id.toString()}`}
            >
              {token.text.trim() || "␠"}
            </motion.span>
          ))}
        </div>
      )}
    </div>
  );
}
