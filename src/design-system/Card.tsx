import React from "react";

export type CardTone = "white" | "cream" | "danger";

const TONE_CLASSES: Record<CardTone, string> = {
  white: "bg-white text-deep",
  cream: "bg-cream text-ink",
  danger: "bg-danger-soft text-danger",
};

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  slim?: boolean;
  noPadding?: boolean;
  /** 카드는 흰색이 기본이고, 안내는 cream, 오류는 danger 를 씁니다. */
  tone?: CardTone;
}

export function Card({
  slim = false,
  noPadding = false,
  tone = "white",
  className = "",
  children,
  ...rest
}: CardProps) {
  const pad = noPadding ? "" : slim ? "px-4 py-3" : "p-[18px]";

  return (
    <div
      className={["rounded-[22px]", TONE_CLASSES[tone], pad, className]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}
