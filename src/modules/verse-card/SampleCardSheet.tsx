"use client";

import React, { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { BottomSheet, Button } from "@/design-system";
import {
  SAMPLE_CARDS,
  sampleThumbnail,
  type SampleCard,
} from "./sample-cards";

export interface SampleCardSheetProps {
  onClose: () => void;
  /** 담지 못하면 false. 창은 그대로 두고 다시 누를 수 있게 합니다 */
  onPick: (card: SampleCard) => Promise<boolean>;
}

/** 앱에 준비된 말씀카드 가운데 한 장을 고르는 창 */
export function SampleCardSheet({ onClose, onPick }: SampleCardSheetProps) {
  const [picked, setPicked] = useState<SampleCard | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleSave = async () => {
    if (!picked) return;
    setSaving(true);
    setFailed(false);
    if (await onPick(picked)) return;
    setSaving(false);
    setFailed(true);
  };

  return (
    <BottomSheet
      open
      onClose={onClose}
      title="준비된 말씀카드"
      subtitle="카드를 누르고 아래 단추로 담으세요."
      footer={
        <>
          {failed && (
            <p role="alert" className="mb-2 text-sm font-semibold text-danger">
              담지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.
            </p>
          )}
          <Button
            fullWidth
            disabled={!picked || saving}
            onClick={() => void handleSave()}
          >
            {saving && <Loader2 className="w-5 h-5 animate-spin" />}
            {saving
              ? "담는 중…"
              : picked
                ? `${picked.reference} 담기`
                : "카드를 골라 주세요"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        {SAMPLE_CARDS.map((card) => {
          const selected = picked?.id === card.id;
          return (
            <button
              key={card.id}
              type="button"
              aria-pressed={selected}
              disabled={saving}
              onClick={() => setPicked(card)}
              className="text-center text-sm font-semibold active:scale-[0.97] transition-transform"
            >
              <span
                className={`relative block overflow-hidden rounded-[18px] ${
                  selected ? "ring-4 ring-primary" : ""
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sampleThumbnail(card)}
                  alt={card.verse}
                  loading="lazy"
                  className="block w-full aspect-[3/4] bg-ground object-cover object-[50%_36%]"
                />
                {selected && (
                  <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white">
                    <Check className="w-5 h-5" />
                  </span>
                )}
              </span>
              <span className="mt-1.5 block">{card.reference}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-sub">
        성경 본문: 대한성서공회 개역한글판 (개역개정판과 같은 구절)
      </p>
    </BottomSheet>
  );
}
