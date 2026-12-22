"use client";

import React from "react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "primary" | "secondary" | "compact";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-teal-700 text-white hover:bg-teal-800 active:bg-teal-900 border border-transparent shadow-xs",
  secondary:
    "bg-teal-50 text-teal-800 hover:bg-teal-100/80 active:bg-teal-100 border border-teal-200/80",
  outline:
    "bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 border border-slate-200/90",
  ghost:
    "bg-transparent text-slate-600 hover:bg-slate-100 active:bg-slate-200/70 border border-transparent",
  danger:
    "bg-rose-50 text-rose-700 hover:bg-rose-100/80 active:bg-rose-100 border border-rose-200/80",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  primary: "h-11 rounded-xl px-4 text-sm font-semibold",
  secondary: "h-9 rounded-lg px-3 text-xs font-semibold",
  compact: "h-8 rounded-lg px-2.5 text-xs font-medium",
};

export function Button({
  variant = "primary",
  size = "primary",
  fullWidth = false,
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none transition-colors cursor-pointer",
        "disabled:opacity-50 disabled:pointer-events-none",
        VARIANT_CLASSES[variant],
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
