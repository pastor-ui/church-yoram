"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Camera,
  Check,
  Download,
  Image as ImageIcon,
  Loader2,
  Smartphone,
  Trash2,
} from "lucide-react";
import { AppShell, Badge, BottomSheet, Button, Card } from "@/design-system";
import {
  deleteVerseCard,
  loadVerseCard,
  saveVerseCard,
  type StoredVerseCard,
} from "@/lib/verse-idb";
import { VerseQrScannerModal } from "./VerseQrScannerModal";
import {
  composeWallpaperPng,
  triggerBlobDownload,
} from "./wallpaper-composer";

export function VerseCardView() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stored, setStored] = useState<StoredVerseCard | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrOpen, setQrOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [wallpaperLoading, setWallpaperLoading] = useState(false);
  const [wallpaperPreviewUrl, setWallpaperPreviewUrl] = useState<string | null>(
    null
  );
  const [wallpaperBlob, setWallpaperBlob] = useState<Blob | null>(null);
  const [feedback, setFeedback] = useState("");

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
      if (wallpaperPreviewUrl) URL.revokeObjectURL(wallpaperPreviewUrl);
    };
  }, [previewUrl, wallpaperPreviewUrl]);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 3000);
  };

  const handleGalleryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showFeedback("이미지 파일(JPG, PNG 등)만 선택할 수 있습니다.");
      return;
    }

    try {
      const saved = await saveVerseCard({
        imageBlob: file,
        source: "gallery",
      });
      applyRecord(saved);
      showFeedback("새 말씀카드가 스마트폰에 저장되었습니다.");
    } catch {
      showFeedback("말씀카드 저장에 실패했습니다.");
    }
  };

  const handlePrepareWallpaper = async () => {
    if (!stored) return;
    setWallpaperLoading(true);
    try {
      const png = await composeWallpaperPng(stored.imageBlob);
      setWallpaperBlob(png);
      setWallpaperPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(png);
      });
    } catch {
      showFeedback("배경화면 이미지 합성에 실패했습니다.");
    } finally {
      setWallpaperLoading(false);
    }
  };

  const handleDownloadWallpaper = () => {
    if (!wallpaperBlob) return;
    triggerBlobDownload(wallpaperBlob, "올해의_말씀_배경화면.png");
    showFeedback("배경화면(9:19.5) PNG가 다운로드되었습니다.");
  };

  const handleDelete = async () => {
    try {
      await deleteVerseCard();
      applyRecord(null);
      setDeleteConfirmOpen(false);
      showFeedback("저장된 말씀카드가 삭제되었습니다.");
    } catch {
      showFeedback("삭제 중 문제가 발생했습니다.");
    }
  };

  const savedDateLabel = stored?.savedAt
    ? new Date(stored.savedAt).toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";

  return (
    <AppShell title="올 한해의 말씀" backHref="/">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleGalleryFile(e)}
      />

      <div className="space-y-4">
        {feedback && (
          <div className="rounded-2xl bg-teal-50 border border-teal-200/80 px-4 py-2.5 text-xs font-semibold text-teal-900 flex items-center gap-2">
            <Check className="w-4 h-4 text-teal-700 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {loading ? (
          <Card className="h-72 animate-pulse bg-slate-100" />
        ) : stored && previewUrl ? (
          <>
            {/* 저장된 말씀카드 원본 미리보기 */}
            <Card noPadding className="overflow-hidden">
              <div className="bg-slate-100/70 p-3 flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="올 한해의 말씀 카드"
                  className="w-full max-h-[62dvh] object-contain rounded-xl shadow-xs bg-white"
                />
              </div>
              <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Badge tone="teal">
                    {stored.source === "qr" ? "QR 등록" : "갤러리 등록"}
                  </Badge>
                  {savedDateLabel && (
                    <span className="text-xs text-slate-500 truncate tabular-nums">
                      {savedDateLabel}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 whitespace-nowrap">
                  내 폰 로컬 보관
                </span>
              </div>
            </Card>

            {/* 배경화면 맞춤 저장 핵심 CTA */}
            <Card className="space-y-3">
              <div className="flex items-start gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    잠금화면 · 배경화면 맞춤 저장
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    스마트폰 상단 시계와 날짜가 말씀을 가리지 않도록 상단 여백을
                    확보한 고화질 9:19.5(1170×2535) 이미지로 만들어 드립니다.
                  </p>
                </div>
              </div>

              <Button
                variant="primary"
                size="primary"
                fullWidth
                disabled={wallpaperLoading}
                onClick={() => void handlePrepareWallpaper()}
              >
                {wallpaperLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>배경화면 만드는 중…</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>배경화면 맞춤 저장</span>
                  </>
                )}
              </Button>
            </Card>

            {/* 교체 · 삭제 액션 */}
            <Card className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-600">
                말씀카드 관리
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="secondary"
                  fullWidth
                  onClick={() => setQrOpen(true)}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>QR 다시 찍기</span>
                </Button>
                <Button
                  variant="outline"
                  size="secondary"
                  fullWidth
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>갤러리 교체</span>
                </Button>
              </div>
              <Button
                variant="danger"
                size="secondary"
                fullWidth
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>보관된 말씀카드 삭제</span>
              </Button>
            </Card>
          </>
        ) : (
          <Card className="text-center py-8 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-700 mx-auto flex items-center justify-center">
              <BookOpen className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-slate-900">
                아직 등록된 말씀카드가 없어요
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed max-w-[280px] mx-auto">
                인쇄된 말씀카드의 QR을 찍거나 폰 갤러리에서 사진을 불러오면
                교회 서버를 쓰지 않고 내 폰에 안전하게 보관됩니다.
              </p>
            </div>
            <div className="space-y-2 pt-2">
              <Button
                variant="primary"
                size="primary"
                fullWidth
                onClick={() => setQrOpen(true)}
              >
                <Camera className="w-4 h-4" />
                <span>말씀카드 QR 찍기</span>
              </Button>
              <Button
                variant="secondary"
                size="primary"
                fullWidth
                onClick={() => fileInputRef.current?.click()}
              >
                <ImageIcon className="w-4 h-4" />
                <span>저장된 말씀카드 불러오기</span>
              </Button>
            </div>
          </Card>
        )}
      </div>

      {/* QR 스캐너 시트 */}
      <VerseQrScannerModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        onSaved={(rec) => {
          applyRecord(rec);
          showFeedback("QR 말씀카드가 저장되었습니다.");
        }}
        onPickGallery={() => fileInputRef.current?.click()}
      />

      {/* 9:19.5 배경화면 미리보기 & 다운로드 시트 */}
      <BottomSheet
        open={Boolean(wallpaperPreviewUrl)}
        onClose={() => {
          if (wallpaperPreviewUrl) URL.revokeObjectURL(wallpaperPreviewUrl);
          setWallpaperPreviewUrl(null);
          setWallpaperBlob(null);
        }}
        title="9:19.5 배경화면 미리보기"
        subtitle="상단 시계 영역을 비워둔 고화질 PNG(1170×2535)입니다."
        footer={
          <Button
            variant="primary"
            size="primary"
            fullWidth
            onClick={handleDownloadWallpaper}
          >
            <Download className="w-4 h-4" />
            <span>내 폰에 이미지 저장하기</span>
          </Button>
        }
      >
        {wallpaperPreviewUrl && (
          <div className="flex flex-col items-center gap-3">
            <div className="relative w-52 aspect-[9/19.5] rounded-[28px] overflow-hidden border-4 border-slate-800 shadow-lg bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={wallpaperPreviewUrl}
                alt="스마트폰 배경화면 미리보기"
                className="w-full h-full object-cover"
              />
              {/* 잠금화면 시계 위치 가이드 오버레이 */}
              <div className="pointer-events-none absolute top-5 inset-x-0 text-center">
                <p className="text-[10px] font-semibold text-slate-600/70">
                  시계 · 날짜 표시 영역
                </p>
                <p className="text-2xl font-bold text-slate-700/60 tabular-nums leading-tight">
                  11:00
                </p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 text-center leading-relaxed">
              아이폰에서는 다운로드 후 &lsquo;사진에 저장&rsquo;을 누르거나
              이미지를 길게 눌러 저장할 수 있습니다.
            </p>
          </div>
        )}
      </BottomSheet>

      {/* 삭제 확인 시트 */}
      <BottomSheet
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="말씀카드를 삭제할까요?"
        subtitle="삭제 후에도 언제든지 QR이나 갤러리로 다시 등록할 수 있습니다."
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
            삭제하기
          </Button>
        </div>
      </BottomSheet>
    </AppShell>
  );
}
