"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import {
  AppShell,
  BottomSheet,
  Button,
  Card,
  Hills,
  NewRoadScene,
  Toast,
} from "@/design-system";
import { useVerseCard } from "./use-verse-card";
import { VerseCardWindow } from "./VerseCardWindow";
import { VerseQrScannerModal } from "./VerseQrScannerModal";
import {
  composeWallpaperPng,
  triggerBlobDownload,
} from "./wallpaper-composer";

/** 한 번 누를 때 옮기는 거리 (카드 높이 대비) */
const MOVE_STEP = 0.05;

export function VerseCardView() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    card: stored,
    imageUrl,
    loading,
    show,
    saveFromGallery,
    remove,
    moveTop,
  } = useVerseCard();
  const [qrOpen, setQrOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [wallpaperLoading, setWallpaperLoading] = useState(false);
  const [wallpaperPreviewUrl, setWallpaperPreviewUrl] = useState<string | null>(
    null
  );
  const [wallpaperBlob, setWallpaperBlob] = useState<Blob | null>(null);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    return () => {
      if (wallpaperPreviewUrl) URL.revokeObjectURL(wallpaperPreviewUrl);
    };
  }, [wallpaperPreviewUrl]);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 3000);
  };

  const handleGalleryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showFeedback("사진 파일만 담을 수 있습니다.");
      return;
    }

    try {
      await saveFromGallery(file);
      showFeedback("말씀카드를 담았습니다.");
    } catch {
      showFeedback("담지 못했습니다. 크롬이나 사파리로 열어 다시 해 주세요.");
    }
  };

  const handlePrepareWallpaper = async () => {
    if (!stored) return;
    setWallpaperLoading(true);
    try {
      const png = await composeWallpaperPng(stored.imageBlob);
      setWallpaperBlob(png);
      setWallpaperPreviewUrl(URL.createObjectURL(png));
    } catch {
      showFeedback("배경화면 이미지 합성에 실패했습니다.");
    } finally {
      setWallpaperLoading(false);
    }
  };

  const handleDownloadWallpaper = () => {
    if (!wallpaperBlob) return;
    triggerBlobDownload(wallpaperBlob, "올해의_말씀_배경화면.png");
    showFeedback("배경화면 사진을 저장했습니다.");
  };

  const handleDelete = async () => {
    try {
      await remove();
      setDeleteConfirmOpen(false);
      showFeedback("말씀카드를 지웠습니다.");
    } catch {
      showFeedback("삭제 중 문제가 발생했습니다.");
    }
  };

  const handleMove = (delta: number) => {
    void moveTop(delta).catch(() =>
      showFeedback("자리를 저장하지 못했습니다. 다시 눌러 주세요.")
    );
  };

  const pickFromGallery = () => fileInputRef.current?.click();

  return (
    <AppShell title="말씀카드">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleGalleryFile(e)}
      />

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

            {stored.look && (
              <Card noPadding className="overflow-hidden">
                <div className="px-[18px] pt-4 pb-3">
                  <h2 className="text-lg font-bold">홈에 보이는 자리</h2>
                  <p className="text-sm text-sub">
                    말씀이 잘려 보이면 아래 단추로 맞춰 주세요.
                  </p>
                </div>
                <VerseCardWindow imageUrl={imageUrl} look={stored.look}>
                  <Hills className="absolute inset-x-0 -bottom-px h-14" />
                </VerseCardWindow>
                <div className="p-3.5 grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => handleMove(-MOVE_STEP)}
                  >
                    <ChevronUp className="w-5 h-5" />
                    위쪽 보기
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleMove(MOVE_STEP)}
                  >
                    <ChevronDown className="w-5 h-5" />
                    아래쪽 보기
                  </Button>
                </div>
              </Card>
            )}

            <Card className="space-y-3">
              <div>
                <h2 className="text-lg font-bold">휴대폰 배경화면으로 쓰기</h2>
                <p className="text-sm text-sub">
                  시계가 말씀을 가리지 않도록 위쪽을 비운 사진을 만들어
                  드립니다.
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
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => setQrOpen(true)}
                >
                  <Camera className="w-5 h-5" />
                  QR 다시 찍기
                </Button>
                <Button variant="secondary" fullWidth onClick={pickFromGallery}>
                  <ImageIcon className="w-5 h-5" />
                  사진에서 고르기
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
                  받은 말씀카드의 QR을 찍거나, 휴대폰에 있는 카드 사진을 골라
                  주세요. 카드는 이 휴대폰에만 보관됩니다.
                </p>
              </div>
              <div className="space-y-2">
                <Button fullWidth onClick={() => setQrOpen(true)}>
                  <Camera className="w-5 h-5" />
                  말씀카드 QR 찍기
                </Button>
                <Button variant="secondary" fullWidth onClick={pickFromGallery}>
                  <ImageIcon className="w-5 h-5" />
                  사진에서 고르기
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>

      <Toast message={feedback} />

      <VerseQrScannerModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        onSaved={(rec) => {
          void show(rec);
          showFeedback("말씀카드를 담았습니다.");
        }}
        onPickGallery={pickFromGallery}
      />

      <BottomSheet
        open={Boolean(wallpaperPreviewUrl)}
        onClose={() => {
          setWallpaperPreviewUrl(null);
          setWallpaperBlob(null);
        }}
        title="배경화면 미리보기"
        subtitle="위쪽은 시계가 놓이는 자리입니다."
        footer={
          <Button
            variant="primary"
            size="primary"
            fullWidth
            onClick={handleDownloadWallpaper}
          >
            <Download className="w-4 h-4" />
            사진 저장하기
          </Button>
        }
      >
        {wallpaperPreviewUrl && (
          <div className="flex flex-col items-center gap-3">
            <div className="relative w-52 aspect-[9/19.5] rounded-[28px] overflow-hidden border-4 border-primary bg-ground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={wallpaperPreviewUrl}
                alt="스마트폰 배경화면 미리보기"
                className="w-full h-full object-cover"
              />
              <div className="pointer-events-none absolute top-5 inset-x-0 text-center">
                <p className="text-xs font-semibold text-sub">
                  시계 영역
                </p>
                <p className="text-xl font-bold text-deep tabular-nums leading-tight">
                  11:00
                </p>
              </div>
            </div>
            <p className="text-sm text-sub text-center leading-relaxed">
              아이폰에서는 저장한 뒤 &lsquo;사진에 저장&rsquo;을 누르거나
              이미지를 길게 눌러 저장할 수 있습니다.
            </p>
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="말씀카드를 지울까요?"
        subtitle="지운 뒤에도 QR이나 사진으로 다시 담을 수 있습니다."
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
