import React from "react";
import { DS_TOKENS } from "./tokens";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  slim?: boolean;
  interactive?: boolean;
  noPadding?: boolean;
}

export function Card({
  slim = false,
  interactive = false,
  noPadding = false,
  className = "",
  children,
  ...rest
}: CardProps) {
  const base = noPadding
    ? "rounded-2xl bg-white border border-slate-200/80 shadow-xs"
    : slim
      ? DS_TOKENS.slimCard
      : DS_TOKENS.card;

  return (
    <div
      className={[
        base,
        interactive
          ? "transition-all active:scale-[0.99] hover:border-teal-300/90 hover:shadow-sm cursor-pointer"
          : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}
