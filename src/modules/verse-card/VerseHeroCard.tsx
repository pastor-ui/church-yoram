"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Camera,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { Button, Card } from "@/design-system";
import {
  loadVerseCard,
  saveVerseCard,
  type StoredVerseCard,
} from "@/lib/verse-idb";
import { VerseQrScannerModal } from "./VerseQrScannerModal";
import {
  composeWallpaperPng,
  triggerBlobDownload,
} from "./wallpaper-composer";

export interface VerseHeroCardProps {
  title?: string;
  subtitle?: string;
}

export function VerseHeroCard({
  title = "올 한해의 말씀",
  subtitle = "내 스마트폰에 보관하고 언제든 꺼내 묵상해요",
}: VerseHeroCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stored, setStored] = useState<StoredVerseCard | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrOpen, setQrOpen] = useState(false);
  const [savingWallpaper, setSavingWallpaper] = useState(false);
  const [toast, setToast] = useState("");

  const applyRecord = useCallback((record: StoredVerseCard | null) => {
    setStored(record);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return record ? URL.createObjectURL(record.imageBlob) : null;
    });
  }, []);

  useEffect(() => {
    let active = true;
    loadVerseCard()
      .then((rec) => {
        if (active) applyRecord(rec);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applyRecord]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };

  const handleGalleryChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("이미지 파일(JPG, PNG 등)만 불러올 수 있습니다.");
      return;
    }

    try {
      const saved = await saveVerseCard({
        imageBlob: file,
        source: "gallery",
      });
      applyRecord(saved);
      showToast("내 스마트폰에 말씀카드가 저장되었습니다.");
    } catch {
      showToast(
        "말씀카드를 저장하지 못했습니다. 외부 브라우저에서 시도해 주세요."
      );
    }
  };

  const handleQuickWallpaper = async () => {
    if (!stored) return;
    setSavingWallpaper(true);
    try {
      const png = await composeWallpaperPng(stored.imageBlob);
      triggerBlobDownload(png, "올해의_말씀_배경화면.png");
      showToast("배경화면(9:19.5) 이미지가 저장되었습니다.");
    } catch {
      showToast("배경화면 합성에 실패했습니다.");
    } finally {
      setSavingWallpaper(false);
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleGalleryChange(e)}
      />

      <Card pastel="sunshine" className="relative overflow-hidden">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-white text-orange-500 shadow-2xs flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold text-slate-900 leading-tight truncate">
                {title}
              </h2>
              <p className="text-xs text-slate-600 truncate mt-0.5">
                {subtitle}
              </p>
            </div>
          </div>

          {stored && (
            <Link
              href="/verse"
              className="inline-flex items-center gap-0.5 text-xs font-bold text-orange-700 hover:text-orange-800 whitespace-nowrap shrink-0 bg-white/80 rounded-full px-2.5 py-1"
            >
              <span>크게 보기</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {loading ? (
          <div className="h-28 rounded-xl bg-white/70 animate-pulse" />
        ) : stored && previewUrl ? (
          <div className="space-y-3">
            <Link
              href="/verse"
              className="block rounded-2xl overflow-hidden border border-amber-200/60 bg-amber-50/50 active:scale-[0.99] transition-transform"
            >
              {/* 책갈피 비율 말씀카드가 위아래 잘림 없이 또렷하게 보이도록 은은한 블러 배경 프레임 적용 */}
              <div className="relative w-full min-h-[240px] px-4 py-4 flex items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-45 saturate-125"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-white/35"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="저장된 올 한해의 말씀 카드"
                  className="relative z-10 max-h-[380px] max-w-full w-auto h-auto object-contain rounded-xl shadow-md ring-1 ring-white/80"
                />
              </div>
            </Link>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="primary"
                tone="sunshine"
                size="secondary"
                fullWidth
                disabled={savingWallpaper}
                onClick={() => void handleQuickWallpaper()}
              >
                {savingWallpaper ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>배경화면 저장</span>
              </Button>
              <Link
                href="/verse"
                className="min-h-9 rounded-xl px-3 py-1.5 text-xs font-semibold bg-white/90 text-amber-900 border border-amber-200/80 hover:bg-white inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
              >
                <span>상세 · 교체</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-700 leading-relaxed bg-white/80 rounded-xl border border-amber-200/50 px-3.5 py-2.5 break-keep">
              말씀카드의 QR을 찍거나 폰에 저장된 사진을 불러오면 홈 화면에 내
              말씀이 늘 고정됩니다.
            </p>
            <div className="flex flex-col gap-2">
              <Button
                variant="primary"
                tone="sunshine"
                size="primary"
                fullWidth
                onClick={() => setQrOpen(true)}
              >
                <Camera className="w-4 h-4" />
                <span>말씀카드 QR 찍기</span>
              </Button>
              <Button
                variant="outline"
                size="secondary"
                fullWidth
                onClick={() => fileInputRef.current?.click()}
                className="bg-white/90"
              >
                <ImageIcon className="w-4 h-4 text-orange-500" />
                <span>저장된 말씀카드 불러오기</span>
              </Button>
            </div>
          </div>
        )}

        {toast && (
          <div className="mt-2.5 rounded-xl bg-slate-900/90 text-white text-xs px-3 py-2 text-center">
            {toast}
          </div>
        )}
      </Card>

      <VerseQrScannerModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        onSaved={(rec) => {
          applyRecord(rec);
          showToast("QR 말씀카드가 내 폰에 저장되었습니다.");
        }}
        onPickGallery={() => fileInputRef.current?.click()}
      />
    </>
  );
}
