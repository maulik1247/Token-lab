"use client";

import { motion } from "framer-motion";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MODEL_CATALOG,
  PLAYGROUND_MODEL_IDS,
  type PlaygroundModelId,
} from "@/lib/model-catalog";
import { cn } from "@/lib/utils";

type PlaygroundModelSelectProps = {
  value: PlaygroundModelId;
  onChange: (value: PlaygroundModelId) => void;
};

export function PlaygroundModelSelect({ value, onChange }: PlaygroundModelSelectProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="w-full max-w-[min(100%,280px)] sm:max-w-[280px]"
    >
      <Select
        value={value}
        onValueChange={(next) => {
          if (next === value) {
            return;
          }
          onChange(next as PlaygroundModelId);
        }}
      >
        <SelectTrigger
          className={cn(
            "h-10 w-full rounded-md border border-zinc-800 bg-zinc-950 px-4 py-2 text-sm font-medium text-zinc-50 shadow-sm",
            "hover:border-zinc-700 hover:bg-zinc-900",
            "focus-visible:border-zinc-500 focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-0 focus-visible:outline-none",
            "data-[placeholder]:text-zinc-500",
            "[&_svg]:shrink-0 [&_svg]:text-zinc-500",
          )}
        >
          <SelectValue placeholder="Select model" />
        </SelectTrigger>
        <SelectContent className="z-[100] border border-zinc-800 bg-zinc-950 text-zinc-50 shadow-lg">
          <SelectGroup>
            <SelectLabel className="px-2 py-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              Models
            </SelectLabel>
            {PLAYGROUND_MODEL_IDS.map((id) => {
              const meta = MODEL_CATALOG[id];
              return (
                <SelectItem
                  key={id}
                  value={id}
                  textValue={meta.label}
                  className={cn(
                    "cursor-pointer rounded-sm py-2 pl-8 pr-3 text-sm text-zinc-50",
                    "focus:bg-zinc-900 data-[highlighted]:bg-zinc-900 data-[highlighted]:text-zinc-50",
                  )}
                >
                  {meta.label}
                </SelectItem>
              );
            })}
          </SelectGroup>
        </SelectContent>
      </Select>
    </motion.div>
  );
}
