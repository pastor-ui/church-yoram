"use client";

import React, { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import type {
  CardPhotoEdit,
  NewVerseCard,
  StoredVerseCard,
} from "@/lib/verse-idb";
import { CardPhotoEditor, type CardDraft } from "./CardPhotoEditor";
import { FULL_CORNERS } from "./card-corners";
import {
  areaOf,
  detectShapes,
  isUntouched,
  isUpright,
  loadPhoto,
  PHOTO_SIZE,
  renderCard,
  toJpeg,
  UNTOUCHED,
} from "./card-photo";
import { loadSampleCard, type SampleCard } from "./sample-cards";
import { SampleCardSheet } from "./SampleCardSheet";
import { VerseQrScannerModal } from "./VerseQrScannerModal";

export interface CardPickerOptions {
  save: (card: NewVerseCard) => Promise<void>;
  show: (card: StoredVerseCard) => Promise<void>;
  onDone?: () => void;
  onError: (message: string) => void;
}

/** 반듯한 그림 안의 네모가 이보다 넓으면, 카드에 인쇄된 테두리 장식으로 봅니다 */
const FRAME_AREA = 0.7;

let draftCount = 0;

const SAVE_FAILED = "담지 못했습니다. 크롬이나 사파리로 열어 다시 해 주세요.";
const READ_FAILED = "사진을 열지 못했습니다. 다른 사진으로 해 주세요.";

/**
 * 말씀카드를 담는 네 가지 길: QR 찍기 · 종이 카드 찍기 · 사진에서 고르기 · 준비된 카드 고르기.
 * 홈과 말씀카드 화면이 함께 쓰며, sheets를 화면에 한 번 그려 두면 됩니다.
 */
export function useCardPicker({
  save,
  show,
  onDone,
  onError,
}: CardPickerOptions) {
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const [draft, setDraft] = useState<CardDraft | null>(null);

  const takePhoto = () => cameraRef.current?.click();
  const pickPhoto = () => galleryRef.current?.click();

  const handleFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    source: "camera" | "gallery"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onError("사진 파일만 담을 수 있습니다.");
      return;
    }

    setReading(true);
    let failure = READ_FAILED;
    try {
      const photo = await loadPhoto(file);
      const shapes = detectShapes(photo);
      const best = shapes[0];
      const isPicture = source === "gallery" && (!best || isUpright(best));
      if (isPicture && (!best || areaOf(best) > FRAME_AREA)) {
        // 이미 반듯한 카드 그림은 손대지 않고 그대로 담습니다
        failure = SAVE_FAILED;
        await save({ imageBlob: file, source });
        setDraft(null);
        onDone?.();
        return;
      }
      const isLarge = Math.max(photo.width, photo.height) >= PHOTO_SIZE;
      setDraft({
        id: ++draftCount,
        photo,
        original: isLarge ? await toJpeg(photo) : file,
        source,
        shapes,
        edit: { corners: best ?? FULL_CORNERS, color: !isPicture, bright: 0 },
        needsCorners: shapes.length === 0,
      });
    } catch {
      onError(failure);
    } finally {
      setReading(false);
    }
  };

  /** 이미 담은 사진 카드를 다시 다듬습니다. */
  const editPhoto = async (card: StoredVerseCard) => {
    const original = card.photo?.original ?? card.imageBlob;
    setReading(true);
    try {
      const photo = await loadPhoto(original);
      setDraft({
        id: ++draftCount,
        photo,
        original,
        source: card.source,
        shapes: detectShapes(photo),
        edit: card.photo?.edit ?? UNTOUCHED,
        needsCorners: false,
      });
    } catch {
      onError(READ_FAILED);
    } finally {
      setReading(false);
    }
  };

  const handleSave = async (edit: CardPhotoEdit) => {
    if (!draft) return;
    const { photo, original, source } = draft;
    // "담는 중…"이 먼저 보이도록 한 박자 쉬고 큰 사진을 만듭니다
    await new Promise((resolve) => setTimeout(resolve, 30));
    await save({
      imageBlob: isUntouched(edit)
        ? original
        : await toJpeg(renderCard(photo, edit)),
      source,
      photo: { original, edit },
    });
    setDraft(null);
    onDone?.();
  };

  const handleSample = async (card: SampleCard): Promise<boolean> => {
    try {
      await save({ imageBlob: await loadSampleCard(card), source: "sample" });
    } catch {
      return false;
    }
    setSamplesOpen(false);
    onDone?.();
    return true;
  };

  const sheets = (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleFile(e, "camera")}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleFile(e, "gallery")}
      />
      <VerseQrScannerModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        onSaved={(record) => {
          void show(record);
          onDone?.();
        }}
        onPickGallery={pickPhoto}
        onTakePhoto={takePhoto}
      />
      {samplesOpen && (
        <SampleCardSheet
          onClose={() => setSamplesOpen(false)}
          onPick={handleSample}
        />
      )}
      {draft && (
        <CardPhotoEditor
          key={draft.id}
          draft={draft}
          onClose={() => setDraft(null)}
          onRetake={takePhoto}
          onSave={handleSave}
        />
      )}
      {reading && (
        <div
          role="status"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/50"
        >
          <p className="flex items-center gap-2.5 rounded-2xl bg-white px-5 py-4 text-base font-bold text-deep">
            <Loader2 className="w-5 h-5 animate-spin" />
            사진을 살펴보는 중…
          </p>
        </div>
      )}
    </>
  );

  return {
    sheets,
    openQr: () => setQrOpen(true),
    takePhoto,
    pickPhoto,
    openSamples: () => setSamplesOpen(true),
    editPhoto,
  };
}
