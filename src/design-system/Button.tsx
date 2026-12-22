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
  primary: "bg-primary text-white",
  secondary: "bg-ground text-deep",
  outline: "bg-white text-deep ring-1 ring-inset ring-line",
  ghost: "bg-transparent text-sub",
  danger: "bg-danger-soft text-danger",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  primary: "min-h-13 rounded-2xl px-4 py-2 text-base font-bold",
  secondary: "min-h-11 rounded-[14px] px-3.5 py-1.5 text-sm font-bold",
  compact: "min-h-10 rounded-xl px-3 py-1 text-sm font-semibold",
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
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none transition-transform duration-100 cursor-pointer",
        "active:scale-[0.97] active:brightness-95 disabled:opacity-50 disabled:pointer-events-none",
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
