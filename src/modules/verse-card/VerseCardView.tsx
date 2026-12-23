"use client";

import React, { useState } from "react";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Hand,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  QrCode,
  RotateCcw,
  Wand2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  AppShell,
  BottomSheet,
  Button,
  Card,
  Hills,
  NewRoadScene,
  Toast,
  useBackToClose,
} from "@/design-system";
import { findWallpaperPlace, HERO_RATIO } from "./card-look";
import { moveView, type CardView, type PlacedCard } from "./card-view";
import { useCardPicker } from "./use-card-picker";
import { useVerseCard } from "./use-verse-card";
import { VerseCardWindow } from "./VerseCardWindow";
import {
  composeWallpaper,
  getScreenSize,
  triggerBlobDownload,
} from "./wallpaper-composer";

/** 단추를 한 번 누를 때 옮기는 거리(창 너비 대비)와 키우는 배율 */
const MOVE_STEP = 0.12;
const ZOOM_STEP = 1.15;

export function VerseCardView() {
  const {
    card: stored,
    imageUrl,
    loading,
    show,
    save,
    remove,
    adjust,
    resetPlace,
  } = useVerseCard();
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [wallpaperLoading, setWallpaperLoading] = useState(false);
  const [wallpaper, setWallpaper] = useState<{
    card: PlacedCard;
    screen: { width: number; height: number };
  } | null>(null);
  const [feedback, setFeedback] = useState("");

  useBackToClose(placing, () => setPlacing(false));

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 3000);
  };

  const picker = useCardPicker({
    save,
    show,
    onDone: () => showFeedback("말씀카드를 담았습니다."),
    onError: showFeedback,
  });

  const handlePrepareWallpaper = async () => {
    if (!stored) return;
    setWallpaperLoading(true);
    try {
      const screen = getScreenSize();
      const card = await findWallpaperPlace(
        stored.imageBlob,
        screen.height / screen.width
      );
      setWallpaper({ card, screen });
    } catch {
      showFeedback("배경화면을 만들지 못했습니다.");
    } finally {
      setWallpaperLoading(false);
    }
  };

  const handleSaveWallpaper = async () => {
    if (!stored || !wallpaper) return;
    setWallpaperLoading(true);
    try {
      triggerBlobDownload(
        await composeWallpaper(
          stored.imageBlob,
          wallpaper.card,
          wallpaper.screen
        ),
        "올해의_말씀_배경화면.jpg"
      );
      showFeedback("배경화면 사진을 저장했습니다.");
    } catch {
      showFeedback("사진을 저장하지 못했습니다. 다시 눌러 주세요.");
    } finally {
      setWallpaperLoading(false);
    }
  };

  const moveWallpaper = (move: (view: CardView) => CardView) =>
    setWallpaper(
      (prev) =>
        prev && { ...prev, card: { ...prev.card, ...move(prev.card) } }
    );

  const handleDelete = async () => {
    try {
      await remove();
      setDeleteConfirmOpen(false);
      showFeedback("말씀카드를 지웠습니다.");
    } catch {
      showFeedback("삭제 중 문제가 발생했습니다.");
    }
  };

  /** 단추로 맞추기: 창 가운데를 기준으로 옮기거나 키웁니다 */
  const nudge = (down: number, scale = 1) => {
    const ratio = stored?.look?.ratio;
    if (!ratio) return;
    const from = { x: 0.5, y: HERO_RATIO / 2 };
    adjust((view) =>
      moveView(view, ratio, HERO_RATIO, {
        from,
        to: { x: from.x, y: from.y - down },
        scale,
      })
    );
  };

  return (
    <AppShell title="말씀카드">
      <div className="space-y-3">
        {loading ? (
          <Card className="h-[60dvh] animate-pulse" />
        ) : stored && imageUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt="내 말씀카드"
              className="block mx-auto max-h-[76dvh] max-w-full rounded-[18px]"
            />
            {stored.source !== "qr" && stored.source !== "sample" && (
              <Button
                variant="outline"
                fullWidth
                onClick={() => void picker.editPhoto(stored)}
              >
                <Wand2 className="w-5 h-5" />
                사진 다듬기
              </Button>
            )}

            {stored.look && (
              <Card noPadding className="overflow-hidden">
                <div className="px-[18px] pt-4 pb-3">
                  <h2 className="text-lg font-bold">홈에 보이는 자리</h2>
                  <p className="text-sm text-sub">
                    {placing
                      ? "손가락으로 움직이고, 두 손가락으로 키우거나 줄이세요."
                      : "말씀이 잘 보이도록 손으로 맞출 수 있습니다."}
                  </p>
                </div>
                <VerseCardWindow
                  imageUrl={imageUrl}
                  card={stored.look}
                  onMove={placing ? adjust : undefined}
                >
                  <Hills className="absolute inset-x-0 -bottom-px h-14 pointer-events-none" />
                  {placing && (
                    <div className="absolute inset-0 border-4 border-sun pointer-events-none" />
                  )}
                </VerseCardWindow>
                {placing ? (
                  <div className="p-3.5 grid grid-cols-2 gap-2">
                    <Button variant="secondary" onClick={() => nudge(-MOVE_STEP)}>
                      <ChevronUp className="w-5 h-5" />
                      위쪽 보기
                    </Button>
                    <Button variant="secondary" onClick={() => nudge(MOVE_STEP)}>
                      <ChevronDown className="w-5 h-5" />
                      아래쪽 보기
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => nudge(0, 1 / ZOOM_STEP)}
                    >
                      <ZoomOut className="w-5 h-5" />
                      작게
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => nudge(0, ZOOM_STEP)}
                    >
                      <ZoomIn className="w-5 h-5" />
                      크게
                    </Button>
                    <Button variant="outline" onClick={() => void resetPlace()}>
                      <RotateCcw className="w-5 h-5" />
                      처음대로
                    </Button>
                    <Button onClick={() => setPlacing(false)}>
                      다 맞췄어요
                    </Button>
                  </div>
                ) : (
                  <div className="p-3.5">
                    <Button
                      variant="secondary"
                      fullWidth
                      onClick={() => setPlacing(true)}
                    >
                      <Hand className="w-5 h-5" />
                      손으로 맞추기
                    </Button>
                  </div>
                )}
              </Card>
            )}

            <Card className="space-y-3">
              <div>
                <h2 className="text-lg font-bold">휴대폰 배경화면으로 쓰기</h2>
                <p className="text-sm text-sub">
                  말씀카드를 이 휴대폰 화면에 꽉 차게 맞춰 저장합니다.
                </p>
              </div>
              <Button
                fullWidth
                disabled={wallpaperLoading}
                onClick={() => void handlePrepareWallpaper()}
              >
                {wallpaperLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Download className="w-5 h-5" />
                )}
                {wallpaperLoading ? "만드는 중…" : "배경화면 만들기"}
              </Button>
            </Card>

            <Card className="space-y-3">
              <div>
                <h2 className="text-lg font-bold">카드 바꾸기</h2>
                <p className="text-sm text-sub">
                  카드는 이 휴대폰에만 보관됩니다. 새 카드를 담으면 지금 카드와
                  바뀝니다.
                </p>
              </div>
              <div className="space-y-2">
                <Button variant="secondary" fullWidth onClick={picker.openQr}>
                  <QrCode className="w-5 h-5" />
                  QR 다시 찍기
                </Button>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={picker.takePhoto}
                >
                  <Camera className="w-5 h-5" />
                  종이 카드 찍기
                </Button>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={picker.pickPhoto}
                >
                  <ImageIcon className="w-5 h-5" />
                  사진에서 고르기
                </Button>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={picker.openSamples}
                >
                  <LayoutGrid className="w-5 h-5" />
                  준비된 카드 고르기
                </Button>
                <Button
                  variant="danger"
                  fullWidth
                  onClick={() => setDeleteConfirmOpen(true)}
                >
                  카드 지우기
                </Button>
              </div>
            </Card>
          </>
        ) : (
          <Card noPadding className="overflow-hidden">
            <NewRoadScene className="block w-full h-56" />
            <div className="p-5 space-y-4">
              <div>
                <h2 className="text-xl font-bold leading-snug">
                  아직 담아 둔 말씀카드가 없습니다
                </h2>
                <p className="mt-1 text-base text-sub">
                  받은 말씀카드의 QR을 찍어 주세요. QR이 없는 카드는 앞면을
                  사진으로 찍거나, 휴대폰에 있는 사진을 고르면 됩니다. 받은 카드가
                  없으면 준비된 카드에서 고르세요. 카드는 이 휴대폰에만
                  보관됩니다.
                </p>
              </div>
              <div className="space-y-2">
                <Button fullWidth onClick={picker.openQr}>
                  <QrCode className="w-5 h-5" />
                  말씀카드 QR 찍기
                </Button>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={picker.takePhoto}
                >
                  <Camera className="w-5 h-5" />
                  종이 카드 찍기
                </Button>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={picker.pickPhoto}
                >
                  <ImageIcon className="w-5 h-5" />
                  사진에서 고르기
                </Button>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={picker.openSamples}
                >
                  <LayoutGrid className="w-5 h-5" />
                  준비된 카드 고르기
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>

      <Toast message={feedback} />

      {picker.sheets}

      <BottomSheet
        open={wallpaper !== null}
        onClose={() => setWallpaper(null)}
        title="배경화면 미리보기"
        subtitle="손가락으로 움직이거나 키울 수 있습니다."
        footer={
          <Button
            fullWidth
            disabled={wallpaperLoading}
            onClick={() => void handleSaveWallpaper()}
          >
            <Download className="w-5 h-5" />
            사진 저장하기
          </Button>
        }
      >
        {wallpaper && (
          <div
            className="mx-auto"
            style={{
              width: `calc(min(54dvh, 88dvh - 16rem) * ${wallpaper.screen.width / wallpaper.screen.height})`,
            }}
          >
            <VerseCardWindow
              imageUrl={imageUrl}
              card={wallpaper.card}
              frameRatio={wallpaper.screen.height / wallpaper.screen.width}
              onMove={moveWallpaper}
              className="rounded-[24px] ring-4 ring-deep"
            />
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="말씀카드를 지울까요?"
        subtitle="지운 뒤에도 언제든 다시 담을 수 있습니다."
      >
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="primary"
            fullWidth
            onClick={() => setDeleteConfirmOpen(false)}
          >
            취소
          </Button>
          <Button
            variant="danger"
            size="primary"
            fullWidth
            onClick={() => void handleDelete()}
          >
            지우기
          </Button>
        </div>
      </BottomSheet>
    </AppShell>
  );
}
