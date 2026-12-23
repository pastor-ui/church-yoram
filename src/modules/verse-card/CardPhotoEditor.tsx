"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Loader2,
  Moon,
  Palette,
  RotateCcw,
  Scan,
  Sun,
  Wand2,
} from "lucide-react";
import { BottomSheet, Button, useBackToClose } from "@/design-system";
import type { CardPhotoEdit, VerseCardSource } from "@/lib/verse-idb";
import { FULL_CORNERS, type Corners } from "./card-corners";
import {
  isUntouched,
  isWholePhoto,
  renderCard,
  UNTOUCHED,
} from "./card-photo";
import { MAX_BRIGHT } from "./card-tone";
import { CornerPicker } from "./CornerPicker";

/** 다듬는 중인 사진 */
export interface CardDraft {
  /** 사진을 새로 고를 때마다 달라지는 번호 */
  id: number;
  photo: HTMLCanvasElement;
  original: Blob;
  source: VerseCardSource;
  edit: CardPhotoEdit;
  /** 사진에서 자동으로 찾은 카드 테두리들. 그럴듯한 것부터 */
  shapes: Corners[];
  /** 테두리를 찾지 못해 모서리부터 손으로 맞춰야 하는지 */
  needsCorners: boolean;
}

export interface CardPhotoEditorProps {
  draft: CardDraft;
  onClose: () => void;
  onRetake: () => void;
  onSave: (edit: CardPhotoEdit) => Promise<void>;
}

const PREVIEW_SIZE = 900;
/** 두 칸짜리 단추: 글씨를 크게 해도 그림과 글자가 함께 들어가도록 */
const TOOL = "!px-2 [&>svg]:shrink-0";

/** 테두리를 찾지 못했을 때, 손으로 맞추기 쉽도록 조금 안쪽에서 시작합니다 */
const START_CORNERS: Corners = [
  { x: 0.1, y: 0.1 },
  { x: 0.9, y: 0.1 },
  { x: 0.9, y: 0.9 },
  { x: 0.1, y: 0.9 },
];

/** 찍은 말씀카드 사진을 확인하고, 모서리와 밝기를 손으로 고칩니다. */
export function CardPhotoEditor({
  draft,
  onClose,
  onRetake,
  onSave,
}: CardPhotoEditorProps) {
  const { photo, original, shapes, needsCorners } = draft;
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const [edit, setEdit] = useState(draft.edit);
  // 모서리를 맞추는 동안의 네 점. null이면 결과를 보는 중입니다
  const [picking, setPicking] = useState<Corners | null>(
    needsCorners ? START_CORNERS : null
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const [photoUrl, setPhotoUrl] = useState("");

  useEffect(() => {
    const url = URL.createObjectURL(original);
    setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [original]);

  useBackToClose(picking !== null, () => setPicking(null));

  useEffect(() => {
    const canvas = previewRef.current;
    if (picking || !canvas) return;
    const card = renderCard(photo, edit, PREVIEW_SIZE);
    canvas.width = card.width;
    canvas.height = card.height;
    canvas.getContext("2d")?.drawImage(card, 0, 0);
  }, [photo, edit, picking]);

  const change = (next: Partial<CardPhotoEdit>) => {
    setNotice("");
    setEdit((prev) => ({ ...prev, ...next }));
  };

  const untouched = isUntouched(edit);

  const handleAuto = () => {
    change({ corners: shapes[0] ?? FULL_CORNERS, color: true, bright: 0 });
    if (shapes.length === 0) setNotice("테두리를 찾지 못해 색만 다듬었습니다.");
  };

  /** 겹쳐 놓은 카드처럼 테두리가 여럿이면, 누를 때마다 다음 테두리를 보여 줍니다 */
  const handleNextShape = () =>
    setPicking(shapes[(shapes.indexOf(picking ?? edit.corners) + 1) % shapes.length]);

  const handleSave = async () => {
    setSaving(true);
    setNotice("");
    try {
      await onSave(edit);
    } catch {
      setNotice("담지 못했습니다. 크롬이나 사파리로 열어 다시 해 주세요.");
      setSaving(false);
    }
  };

  const message = notice && (
    <p role="status" className="text-center text-sm font-semibold text-deep">
      {notice}
    </p>
  );

  if (picking) {
    return (
      <BottomSheet
        key="corners"
        open
        onClose={onClose}
        title="카드 모서리 맞추기"
        subtitle={
          needsCorners
            ? "테두리를 찾지 못했습니다. 노란 점을 카드의 네 모서리로 옮겨 주세요."
            : "노란 점을 카드의 네 모서리로 옮겨 주세요."
        }
        footer={
          <Button
            fullWidth
            onClick={() => {
              change({ corners: picking });
              setPicking(null);
            }}
          >
            다 맞췄어요
          </Button>
        }
      >
        <div className="space-y-4">
          {photoUrl && (
            <CornerPicker
              photoUrl={photoUrl}
              ratio={photo.height / photo.width}
              corners={picking}
              onChange={setPicking}
            />
          )}
          {message}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              className={TOOL}
              disabled={shapes.length === 0}
              onClick={handleNextShape}
            >
              <Wand2 className="w-5 h-5" />
              다른 테두리
            </Button>
            <Button
              variant="secondary"
              className={TOOL}
              onClick={() => setPicking(FULL_CORNERS)}
            >
              <Scan className="w-5 h-5" />
              사진 전체
            </Button>
          </div>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      key="result"
      open
      onClose={onClose}
      title="이대로 담을까요?"
      subtitle="고칠 곳이 있으면 아래 단추를 누르세요."
      footer={
        <Button fullWidth disabled={saving} onClick={() => void handleSave()}>
          {saving && <Loader2 className="w-5 h-5 animate-spin" />}
          {saving ? "담는 중…" : "이대로 담기"}
        </Button>
      }
    >
      <div className="space-y-4">
        <canvas
          ref={previewRef}
          role="img"
          aria-label="다듬은 말씀카드"
          className="block mx-auto max-w-full max-h-[36dvh] rounded-[14px] ring-1 ring-line"
        />
        {message}
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            className={TOOL}
            disabled={edit.bright <= -MAX_BRIGHT}
            onClick={() => change({ bright: edit.bright - 1 })}
          >
            <Moon className="w-5 h-5" />
            어둡게
          </Button>
          <Button
            variant="secondary"
            className={TOOL}
            disabled={edit.bright >= MAX_BRIGHT}
            onClick={() => change({ bright: edit.bright + 1 })}
          >
            <Sun className="w-5 h-5" />
            밝게
          </Button>
          <Button
            variant="secondary"
            className={TOOL}
            onClick={() =>
              setPicking(
                isWholePhoto(edit.corners) ? START_CORNERS : edit.corners
              )
            }
          >
            <Scan className="w-5 h-5" />
            모서리 고치기
          </Button>
          <Button
            variant="secondary"
            className={TOOL}
            onClick={() => change({ color: !edit.color })}
          >
            <Palette className="w-5 h-5" />
            {edit.color ? "원래 색으로" : "색 다듬기"}
          </Button>
          <Button
            variant="outline"
            className={TOOL}
            onClick={() => (untouched ? handleAuto() : change(UNTOUCHED))}
          >
            {untouched ? (
              <Wand2 className="w-5 h-5" />
            ) : (
              <RotateCcw className="w-5 h-5" />
            )}
            {untouched ? "자동 다듬기" : "처음 사진"}
          </Button>
          <Button variant="outline" className={TOOL} onClick={onRetake}>
            <Camera className="w-5 h-5" />
            다시 찍기
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
