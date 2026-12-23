"use client";

import { useCallback, useEffect, useState } from "react";
import { applyCardTheme } from "@/design-system";
import { demo } from "@/lib/demo";
import {
  deleteVerseCard,
  loadVerseCard,
  saveVerseCard,
  saveVerseCardLook,
  type StoredVerseCard,
} from "@/lib/verse-idb";
import { analyzeVerseCard } from "./card-look";
import type { CardView } from "./card-view";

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

// 손가락이 움직이는 동안에는 저장하지 않고, 멈춘 뒤 한 번만 저장합니다
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function saveLookSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const card = latest?.card;
    if (card?.look) void saveVerseCardLook(card, card.look).catch(() => {});
  }, 400);
}

/** 폰에 보관한 말씀카드와, 그 카드에 맞춘 홈 자리·화면 색을 함께 다룹니다. */
export function useVerseCard() {
  const [state, setState] = useState<CardState | null>(latest);
  const card = state?.card ?? null;

  const show = useCallback(async (record: StoredVerseCard | null) => {
    clearTimeout(saveTimer);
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
    void loadVerseCard().then(async (record) => {
      const demoImage = await demo?.firstVerseCard().catch(() => null);
      const card = demoImage
        ? await saveVerseCard({
            imageBlob: demoImage,
            source: "gallery",
          }).catch(() => record)
        : record;
      if (active) void show(card);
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

  /** 홈에 보이는 자리를 옮기거나, 카드를 키우고 줄입니다. */
  const adjust = useCallback((move: (view: CardView) => CardView) => {
    const current = latest?.card;
    if (!current?.look) return;
    const { left = 0, top, zoom = 1 } = current.look;
    const look = { ...current.look, ...move({ left, top, zoom }) };
    setState(remember({ ...current, look }));
    saveLookSoon();
  }, []);

  /** 손으로 맞춘 자리를 지우고, 말씀이 적힌 자리를 다시 찾습니다. */
  const resetPlace = useCallback(async () => {
    const current = latest?.card;
    if (current) await show({ ...current, look: undefined });
  }, [show]);

  return {
    card,
    imageUrl: state?.imageUrl ?? null,
    loading: state === null,
    show,
    saveFromGallery,
    remove,
    adjust,
    resetPlace,
  };
}
