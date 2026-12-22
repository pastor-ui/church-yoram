import React from "react";
import { PASTEL_CARD_CLASSES, type PastelCardTheme } from "./tokens";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  slim?: boolean;
  interactive?: boolean;
  noPadding?: boolean;
  pastel?: PastelCardTheme;
}

export function Card({
  slim = false,
  interactive = false,
  noPadding = false,
  pastel = "white",
  className = "",
  children,
  ...rest
}: CardProps) {
  const theme = PASTEL_CARD_CLASSES[pastel];
  const pad = noPadding ? "" : slim ? "px-3.5 py-2.5" : "p-4";

  return (
    <div
      className={[
        "rounded-2xl border shadow-xs",
        theme.surface,
        pad,
        interactive
          ? "transition-all duration-100 active:scale-[0.97] active:brightness-95 hover:shadow-sm cursor-pointer"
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
