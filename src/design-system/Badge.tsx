import React from "react";
import { SOFT_TONE_CLASSES, type SoftTone } from "./tokens";

export interface BadgeProps {
  tone?: SoftTone;
  children: React.ReactNode;
  className?: string;
}

export function Badge({
  tone = "teal",
  children,
  className = "",
}: BadgeProps) {
  const t = SOFT_TONE_CLASSES[tone];
  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap leading-tight",
        t.bg,
        t.text,
        t.border,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </span>
  );
}
