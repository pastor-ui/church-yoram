"use client";

import React from "react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "primary" | "secondary" | "compact";

export type ButtonTone =
  | "sunshine"
  | "mint"
  | "sky"
  | "coral"
  | "lavender"
  | "apricot"
  | "aqua";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  tone?: ButtonTone;
  fullWidth?: boolean;
}

const PRIMARY_TONE_CLASSES: Record<ButtonTone, string> = {
  sunshine:
    "bg-gradient-to-r from-orange-500 to-rose-500 text-white hover:from-orange-600 hover:to-rose-600 border border-transparent shadow-sm",
  mint: "bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800 border border-transparent shadow-xs",
  sky: "bg-sky-600 text-white hover:bg-sky-700 active:bg-sky-800 border border-transparent shadow-xs",
  coral:
    "bg-rose-500 text-white hover:bg-rose-600 active:bg-rose-700 border border-transparent shadow-xs",
  lavender:
    "bg-violet-600 text-white hover:bg-violet-700 active:bg-violet-800 border border-transparent shadow-xs",
  apricot:
    "bg-orange-500 text-white hover:bg-orange-600 active:bg-orange-700 border border-transparent shadow-xs",
  aqua: "bg-cyan-600 text-white hover:bg-cyan-700 active:bg-cyan-800 border border-transparent shadow-xs",
};

const SECONDARY_TONE_CLASSES: Record<ButtonTone, string> = {
  sunshine:
    "bg-amber-50 text-amber-900 hover:bg-amber-100/80 border border-amber-200/80",
  mint: "bg-emerald-50 text-emerald-800 hover:bg-emerald-100/80 border border-emerald-200/80",
  sky: "bg-sky-50 text-sky-800 hover:bg-sky-100/80 border border-sky-200/80",
  coral:
    "bg-rose-50 text-rose-800 hover:bg-rose-100/80 border border-rose-200/80",
  lavender:
    "bg-violet-50 text-violet-800 hover:bg-violet-100/80 border border-violet-200/80",
  apricot:
    "bg-orange-50 text-orange-900 hover:bg-orange-100/80 border border-orange-200/80",
  aqua: "bg-cyan-50 text-cyan-900 hover:bg-cyan-100/80 border border-cyan-200/80",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  primary: "min-h-11 rounded-xl px-4 py-2 text-sm font-semibold",
  secondary: "min-h-9 rounded-xl px-3 py-1.5 text-xs font-semibold",
  compact: "min-h-8 rounded-lg px-2.5 py-1 text-xs font-medium",
};

export function Button({
  variant = "primary",
  size = "primary",
  tone = "sunshine",
  fullWidth = false,
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  let variantClass = "";
  if (variant === "primary") {
    variantClass = PRIMARY_TONE_CLASSES[tone];
  } else if (variant === "secondary") {
    variantClass = SECONDARY_TONE_CLASSES[tone];
  } else if (variant === "outline") {
    variantClass =
      "bg-white text-slate-700 hover:bg-amber-50/50 active:bg-amber-50 border border-amber-200/70";
  } else if (variant === "ghost") {
    variantClass =
      "bg-transparent text-slate-600 hover:bg-amber-50/70 active:bg-amber-100/60 border border-transparent";
  } else {
    variantClass =
      "bg-rose-50 text-rose-700 hover:bg-rose-100/80 active:bg-rose-100 border border-rose-200/80";
  }

  return (
    <button
      type={type}
      className={[
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none transition-all duration-100 cursor-pointer",
        "active:scale-[0.97] active:brightness-95 disabled:opacity-50 disabled:pointer-events-none",
        variantClass,
        SIZE_CLASSES[size],
        fullWidth ? "w-full" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </button>
  );
}
