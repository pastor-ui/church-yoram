"use client";

import { useCallback, useEffect, useState } from "react";
import { applyCardTheme } from "@/design-system";
import {
  deleteVerseCard,
  loadVerseCard,
  saveVerseCard,
  saveVerseCardLook,
  type StoredVerseCard,
} from "@/lib/verse-idb";
import { analyzeVerseCard, clampHeroTop } from "./card-look";

interface CardState {
  card: StoredVerseCard | null;
  imageUrl: string | null;
}

// 다른 화면에 다녀와도 카드가 다시 깜빡이며 뜨지 않도록 마지막 카드를 기억
let latest: CardState | null = null;

function remember(card: StoredVerseCard | null): CardState {
  if (latest && latest.card?.imageBlob === card?.imageBlob) {
    latest = { card, imageUrl: latest.imageUrl };
    return latest;
  }
  if (latest?.imageUrl) URL.revokeObjectURL(latest.imageUrl);
  latest = {
    card,
    imageUrl: card ? URL.createObjectURL(card.imageBlob) : null,
  };
  return latest;
}

/** 폰에 보관한 말씀카드와, 그 카드에 맞춘 홈 자리·화면 색을 함께 다룹니다. */
export function useVerseCard() {
  const [state, setState] = useState<CardState | null>(latest);
  const card = state?.card ?? null;

  const show = useCallback(async (record: StoredVerseCard | null) => {
    let next = record;
    if (record && !record.look) {
      try {
        const look = await analyzeVerseCard(record.imageBlob);
        next = { ...record, look };
        void saveVerseCardLook(record, look).catch(() => {});
      } catch {
        // 분석하지 못한 사진은 가운데를 보여 주고 기본 색을 씁니다
      }
    }
    setState(remember(next));
    applyCardTheme(next?.look ?? null);
  }, []);

  useEffect(() => {
    if (latest) return;
    let active = true;
    void loadVerseCard().then((record) => {
      if (active) void show(record);
    });
    return () => {
      active = false;
    };
  }, [show]);

  const saveFromGallery = useCallback(
    async (file: File) => {
      await show(await saveVerseCard({ imageBlob: file, source: "gallery" }));
    },
    [show]
  );

  const remove = useCallback(async () => {
    await deleteVerseCard();
    await show(null);
  }, [show]);

  /** 홈에 보이는 자리를 카드의 위쪽(-) 또는 아래쪽(+)으로 옮깁니다. */
  const moveTop = useCallback(
    async (delta: number) => {
      if (!card?.look) return;
      const { look } = card;
      const top = clampHeroTop(look.top + delta, look.ratio);
      setState(remember(await saveVerseCardLook(card, { ...look, top })));
    },
    [card]
  );

  return {
    card,
    imageUrl: state?.imageUrl ?? null,
    loading: state === null,
    show,
    saveFromGallery,
    remove,
    moveTop,
  };
}
