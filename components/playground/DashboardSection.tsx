"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type DashboardSectionProps = {
  id?: string;
  eyebrow: string;
  title?: string;
  /** Renders beside the title row (e.g. model picker); description stays under the title only. */
  titleAside?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
  contentClassName?: string;
};

/**
 * Groups dashboard content with a consistent left rule + typography hierarchy.
 */
export function DashboardSection({
  id,
  eyebrow,
  title,
  titleAside,
  description,
  children,
  className,
  contentClassName,
}: DashboardSectionProps) {
  const hasBody = children != null && children !== false;

  const descriptionNode = description ? (
    <div className="max-w-3xl text-sm leading-relaxed text-zinc-500">{description}</div>
  ) : null;

  return (
    <section id={id} className={cn("scroll-mt-6 space-y-5", className)}>
      <header className="border-l-2 border-zinc-500 pl-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
          {eyebrow}
        </p>
        {title && titleAside ? (
          <div className="mt-1.5 flex flex-row items-start justify-between gap-4 sm:gap-6">
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="text-lg font-semibold tracking-tight text-zinc-50">{title}</h2>
              {descriptionNode}
            </div>
            <div className="w-full shrink-0 sm:w-auto sm:max-w-[min(100%,300px)]">
              {titleAside}
            </div>
          </div>
        ) : title ? (
          <>
            <div className="mt-1.5">
              <h2 className="text-lg font-semibold tracking-tight text-zinc-50">{title}</h2>
            </div>
            {description ? <div className="mt-2">{descriptionNode}</div> : null}
          </>
        ) : description ? (
          <div className="mt-2">{descriptionNode}</div>
        ) : null}
      </header>
      {hasBody ? (
        <div className={cn("w-full min-w-0", contentClassName)}>{children}</div>
      ) : null}
    </section>
  );
}
