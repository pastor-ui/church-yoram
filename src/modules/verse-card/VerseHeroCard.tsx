"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Hills, LinkPending, NewRoadScene } from "@/design-system";
import { useYoramAuth } from "@/modules/auth";
import { useCardPicker } from "./use-card-picker";
import { useVerseCard } from "./use-verse-card";
import { VerseCardWindow } from "./VerseCardWindow";

export interface VerseHeroCardProps {
  title: string;
}

/** 홈 맨 위: 내 말씀카드. 카드가 없으면 담는 방법을 안내합니다. */
export function VerseHeroCard({ title }: VerseHeroCardProps) {
  const { member } = useYoramAuth();
  const { card, imageUrl, loading, show, save } = useVerseCard();
  const [error, setError] = useState("");
  const picker = useCardPicker({ save, show, onError: setError });

  const greeting = member
    ? `${member.name} ${member.position || "성도"}님`
    : "";

  if (loading || card) {
    return (
      <section aria-label={title}>
        <Link href="/verse" className="block" aria-label="말씀카드 크게 보기">
          <VerseCardWindow imageUrl={imageUrl} card={card?.look}>
            <Hills className="absolute inset-x-0 -bottom-px h-14" />
          </VerseCardWindow>
        </Link>
        <div className="px-4 pt-0.5 pb-3.5 min-h-14 flex items-center gap-2.5">
          <p className="flex-1 min-w-0 text-base font-semibold leading-snug">
            {greeting && <span className="block">{greeting},</span>}
            {title}
          </p>
          <Link
            href="/verse"
            className="min-h-11 px-4 rounded-full bg-deep text-white text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.97] transition-transform"
          >
            <LinkPending className="w-4 h-4">{null}</LinkPending>
            카드 보기
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section aria-label={title} className="relative">
      <NewRoadScene className="absolute inset-0 w-full h-full" />
      <div className="relative px-5 pt-7 pb-52">
        {greeting && <p className="text-base font-semibold">{greeting}</p>}
        <h1 className="mt-1 text-[1.45rem] leading-snug font-bold">
          {title}<br />
          여기에 담아 두세요
        </h1>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={picker.openQr}
            className="min-h-13 px-5 rounded-2xl bg-deep text-white text-base font-bold active:scale-[0.97] transition-transform"
          >
            말씀카드 QR 찍기
          </button>
          <button
            type="button"
            onClick={() => {
              setError("");
              picker.takePhoto();
            }}
            className="min-h-13 px-4 rounded-2xl bg-white text-base font-bold active:scale-[0.97] transition-transform"
          >
            종이 카드 찍기
          </button>
          <button
            type="button"
            onClick={() => {
              setError("");
              picker.pickPhoto();
            }}
            className="min-h-13 px-4 rounded-2xl bg-white text-base font-bold active:scale-[0.97] transition-transform"
          >
            사진에서 고르기
          </button>
          <button
            type="button"
            onClick={() => {
              setError("");
              picker.openSamples();
            }}
            className="min-h-13 px-4 rounded-2xl bg-white text-base font-bold active:scale-[0.97] transition-transform"
          >
            준비된 카드 고르기
          </button>
        </div>
        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-danger-soft text-danger px-3.5 py-2.5 text-sm font-semibold"
          >
            {error}
          </p>
        )}
      </div>

      {picker.sheets}
    </section>
  );
}
