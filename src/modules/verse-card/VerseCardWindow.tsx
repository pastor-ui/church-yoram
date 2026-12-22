import React from "react";
import type { VerseCardLook } from "@/lib/verse-idb";
import { HERO_RATIO } from "./card-look";

export interface VerseCardWindowProps {
  imageUrl: string | null;
  look?: VerseCardLook;
  children?: React.ReactNode;
}

/** 긴 말씀카드에서 말씀이 적힌 자리를 화면 너비에 맞춰 크게 보여 주는 창 */
export function VerseCardWindow({
  imageUrl,
  look,
  children,
}: VerseCardWindowProps) {
  const isTall = (look?.ratio ?? 2) >= HERO_RATIO;
  return (
    <div
      className="relative w-full overflow-hidden bg-ground"
      style={{ aspectRatio: 1 / HERO_RATIO }}
    >
      {imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt="내 말씀카드"
          className={
            isTall
              ? "absolute inset-x-0 top-0 w-full h-auto max-w-none"
              : "absolute inset-0 w-full h-full object-contain pb-9"
          }
          style={
            isTall
              ? { transform: `translateY(${-(look?.top ?? 0.3) * 100}%)` }
              : undefined
          }
        />
      )}
      {children}
    </div>
  );
}
