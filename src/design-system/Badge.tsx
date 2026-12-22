import React from "react";

export type BadgeTone = "theme" | "sun" | "muted" | "danger";

const TONE_CLASSES: Record<BadgeTone, string> = {
  theme: "bg-ground text-primary",
  sun: "bg-cream text-sun-deep",
  muted: "bg-ground text-sub",
  danger: "bg-danger-soft text-danger",
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

export function Badge({
  tone = "theme",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap leading-tight",
        TONE_CLASSES[tone],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </span>
  );
}
