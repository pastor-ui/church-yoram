"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Loader2,
  Maximize2,
  RotateCcw,
  Square,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button, Card } from "@/design-system";

export type BulletinViewerSource =
  | { kind: "pdf"; url: string }
  | { kind: "images"; urls: string[] };

interface RenderedPage {
  src: string;
  width: number;
  height: number;
  isBlobUrl: boolean;
}

interface DisplaySlide {
  src: string;
  label: string;
  isBlobUrl: boolean;
}

export interface BulletinCanvasViewerProps {
  source: BulletinViewerSource;
  defaultSplitSpread: boolean;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("이미지를 불러오지 못했습니다."));
    img.src = url;
  });
}

async function sliceHorizontalSpread(
  page: RenderedPage,
  pageNumber: number
): Promise<DisplaySlide[]> {
  // 가로 비율이 1.15배 초과인 펼침면만 좌·우 반쪽 분할 (세로 표지는 원본 유지)
  if (page.width <= page.height * 1.15) {
    return [
      {
        src: page.src,
        label: `${pageNumber}면`,
        isBlobUrl: false,
      },
    ];
  }

  try {
    const img = await loadImage(page.src);
    const halfW = Math.floor(img.width / 2);
    const h = img.height;

    const makeHalf = async (sx: number): Promise<string> => {
      const canvas = document.createElement("canvas");
      canvas.width = halfW;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");
      ctx.drawImage(img, sx, 0, halfW, h, 0, 0, halfW, h);
      return await new Promise<string>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(URL.createObjectURL(blob));
            else reject(new Error("Blob creation failed"));
          },
          "image/jpeg",
          0.92
        );
      });
    };

    const [leftUrl, rightUrl] = await Promise.all([
      makeHalf(0),
      makeHalf(halfW),
    ]);

    return [
      { src: leftUrl, label: `${pageNumber}-좌`, isBlobUrl: true },
      { src: rightUrl, label: `${pageNumber}-우`, isBlobUrl: true },
    ];
  } catch {
    // CORS 등으로 캔버스 분할이 불가할 때는 원본 안전 표시
    return [{ src: page.src, label: `${pageNumber}면`, isBlobUrl: false }];
  }
}

export function BulletinCanvasViewer({
  source,
  defaultSplitSpread,
}: BulletinCanvasViewerProps) {
  const [splitSpread, setSplitSpread] = useState(defaultSplitSpread);
  const [rawPages, setRawPages] = useState<RenderedPage[]>([]);
  const [slides, setSlides] = useState<DisplaySlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentIdx, setCurrentIdx] = useState(0);

  // 확대 · 팬(드래그) 상태
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const touchStateRef = useRef<{
    mode: "none" | "pinch" | "pan" | "swipe";
    startDist: number;
    startScale: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    lastTap: number;
  }>({
    mode: "none",
    startDist: 0,
    startScale: 1,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    lastTap: 0,
  });

  useEffect(() => {
    setSplitSpread(defaultSplitSpread);
  }, [defaultSplitSpread]);

  const sourceKey = useMemo(
    () =>
      source.kind === "pdf"
        ? `pdf:${source.url}`
        : `img:${source.urls.join("|")}`,
    [source]
  );

  // 1) 원본 페이지 로드 (PDF → pdfjs-dist 1페이지씩 캔버스 렌더 / 이미지 → 크기 측정)
  useEffect(() => {
    let cancelled = false;
    const createdBlobUrls: string[] = [];

    async function loadPages() {
      setLoading(true);
      setError("");
      setCurrentIdx(0);
      setScale(1);
      setOffset({ x: 0, y: 0 });

      try {
        if (source.kind === "images") {
          const pages: RenderedPage[] = [];
          for (const url of source.urls) {
            try {
              const img = await loadImage(url);
              pages.push({
                src: url,
                width: img.naturalWidth || 1000,
                height: img.naturalHeight || 1400,
                isBlobUrl: false,
              });
            } catch {
              pages.push({
                src: url,
                width: 1000,
                height: 1400,
                isBlobUrl: false,
              });
            }
          }
          if (!cancelled) setRawPages(pages);
          return;
        }

        // PDF 모드 (pdfjs-dist 로컬 워커)
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjsLib.getDocument({
          url: source.url,
          withCredentials: false,
        });
        const pdf = await loadingTask.promise;
        const pages: RenderedPage[] = [];

        for (let i = 1; i <= pdf.numPages; i++) {
          if (cancelled) break;
          const page = await pdf.getPage(i);
          const baseViewport = page.getViewport({ scale: 1 });
          // 스마트폰에서 확대해도 또렷한 고해상도(최대 가로 1800px 기준)
          const targetScale = Math.min(2.4, Math.max(1.5, 1600 / baseViewport.width));
          const viewport = page.getViewport({ scale: targetScale });

          const canvas = document.createElement("canvas");
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;

          await page.render({ canvasContext: ctx, viewport }).promise;

          const blobUrl = await new Promise<string>((resolve, reject) => {
            canvas.toBlob(
              (blob) => {
                if (blob) resolve(URL.createObjectURL(blob));
                else reject(new Error("PDF 페이지 변환 실패"));
              },
              "image/jpeg",
              0.92
            );
          });

          createdBlobUrls.push(blobUrl);
          pages.push({
            src: blobUrl,
            width: canvas.width,
            height: canvas.height,
            isBlobUrl: true,
          });
        }

        if (!cancelled) {
          setRawPages(pages);
        }
      } catch {
        if (!cancelled) {
          setError(
            "주보 파일을 화면에 표시하지 못했습니다. 잠시 후 다시 시도해 주세요."
          );
          setRawPages([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadPages();

    return () => {
      cancelled = true;
      createdBlobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [source, sourceKey]);

  // 2) 반쪽 분할 토글에 따라 표시 슬라이드 생성
  useEffect(() => {
    let cancelled = false;
    const splitBlobUrls: string[] = [];

    async function buildSlides() {
      if (rawPages.length === 0) {
        setSlides([]);
        return;
      }

      if (!splitSpread) {
        setSlides(
          rawPages.map((p, idx) => ({
            src: p.src,
            label: `${idx + 1}면`,
            isBlobUrl: false,
          }))
        );
        setCurrentIdx(0);
        setScale(1);
        setOffset({ x: 0, y: 0 });
        return;
      }

      const nextSlides: DisplaySlide[] = [];
      for (let i = 0; i < rawPages.length; i++) {
        const sliced = await sliceHorizontalSpread(rawPages[i], i + 1);
        for (const s of sliced) {
          if (s.isBlobUrl) splitBlobUrls.push(s.src);
          nextSlides.push(s);
        }
      }

      if (!cancelled) {
        setSlides(nextSlides);
        setCurrentIdx(0);
        setScale(1);
        setOffset({ x: 0, y: 0 });
      }
    }

    void buildSlides();

    return () => {
      cancelled = true;
      splitBlobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [rawPages, splitSpread]);

  const totalSlides = slides.length;
  const activeSlide = slides[currentIdx] ?? null;

  const resetZoom = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const goPrev = useCallback(() => {
    setCurrentIdx((idx) => Math.max(0, idx - 1));
    resetZoom();
  }, [resetZoom]);

  const goNext = useCallback(() => {
    setCurrentIdx((idx) => Math.min(Math.max(0, totalSlides - 1), idx + 1));
    resetZoom();
  }, [resetZoom, totalSlides]);

  const adjustZoom = (delta: number) => {
    setScale((prev) => {
      const next = Math.min(3.2, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  // 터치 제스처: 두 손가락 핀치줌 + 확대 시 드래그 + 기본 배율 시 좌우 스와이프 + 더블탭 줌
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const state = touchStateRef.current;

    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      state.mode = "pinch";
      state.startDist = Math.hypot(dx, dy);
      state.startScale = scale;
      return;
    }

    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - state.lastTap < 280) {
        // 더블 탭 확대/원복
        if (scale > 1.1) {
          resetZoom();
        } else {
          setScale(2);
        }
        state.lastTap = 0;
        state.mode = "none";
        return;
      }
      state.lastTap = now;
      state.startX = e.touches[0].clientX;
      state.startY = e.touches[0].clientY;
      state.origX = offset.x;
      state.origY = offset.y;
      state.mode = scale > 1.05 ? "pan" : "swipe";
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const state = touchStateRef.current;

    if (state.mode === "pinch" && e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (state.startDist > 0) {
        const nextScale = Math.min(
          3.2,
          Math.max(1, state.startScale * (dist / state.startDist))
        );
        setScale(nextScale);
        if (nextScale <= 1.02) setOffset({ x: 0, y: 0 });
      }
      return;
    }

    if (state.mode === "pan" && e.touches.length === 1) {
      const dx = e.touches[0].clientX - state.startX;
      const dy = e.touches[0].clientY - state.startY;
      const maxShift = (scale - 1) * 180;
      setOffset({
        x: Math.max(-maxShift, Math.min(maxShift, state.origX + dx)),
        y: Math.max(-maxShift * 1.4, Math.min(maxShift * 1.4, state.origY + dy)),
      });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const state = touchStateRef.current;
    if (state.mode === "swipe" && e.changedTouches.length === 1) {
      const dx = e.changedTouches[0].clientX - state.startX;
      const dy = e.changedTouches[0].clientY - state.startY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        if (dx < 0 && currentIdx < totalSlides - 1) goNext();
        if (dx > 0 && currentIdx > 0) goPrev();
      }
    }
    state.mode = "none";
  };

  return (
    <div className="space-y-3">
      {/* 상단 뷰어 툴바: [원본 | 반쪽 분할] 토글 + 확대 컨트롤 */}
      <Card slim className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200/80"
          role="group"
          aria-label="주보 보기 방식"
        >
          <button
            type="button"
            onClick={() => setSplitSpread(false)}
            className={[
              "h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer",
              !splitSpread
                ? "bg-white text-teal-800 shadow-2xs"
                : "text-slate-600 hover:text-slate-800",
            ].join(" ")}
          >
            <Square className="w-3 h-3" />
            <span>원본</span>
          </button>
          <button
            type="button"
            onClick={() => setSplitSpread(true)}
            className={[
              "h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer",
              splitSpread
                ? "bg-white text-teal-800 shadow-2xs"
                : "text-slate-600 hover:text-slate-800",
            ].join(" ")}
          >
            <Columns2 className="w-3 h-3" />
            <span>반쪽 분할</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="compact"
            onClick={() => adjustZoom(-0.35)}
            disabled={scale <= 1}
            aria-label="축소"
            className="px-2"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </Button>
          <span className="text-xs font-semibold text-slate-700 tabular-nums w-11 text-center">
            {Math.round(scale * 100)}%
          </span>
          <Button
            variant="outline"
            size="compact"
            onClick={() => adjustZoom(0.35)}
            disabled={scale >= 3.2}
            aria-label="확대"
            className="px-2"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </Button>
          {scale > 1.02 && (
            <Button
              variant="ghost"
              size="compact"
              onClick={resetZoom}
              aria-label="배율 초기화"
              className="px-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </Card>

      {/* 주보 캔버스 / 이미지 뷰포트 */}
      <Card noPadding className="overflow-hidden bg-slate-100/80">
        {loading ? (
          <div className="h-[58dvh] flex flex-col items-center justify-center gap-2.5 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-700" />
            <p className="text-xs font-medium">주보 페이지를 불러오는 중입니다…</p>
          </div>
        ) : error ? (
          <div className="py-16 px-5 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">{error}</p>
          </div>
        ) : !activeSlide ? (
          <div className="py-16 px-5 text-center">
            <p className="text-xs text-slate-500">표시할 주보 페이지가 없습니다.</p>
          </div>
        ) : (
          <div
            className="relative w-full min-h-[54dvh] max-h-[68dvh] overflow-hidden flex items-center justify-center bg-slate-100 select-none"
            style={{ touchAction: scale > 1.05 ? "none" : "pan-y" }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeSlide.src}
              alt={`주보 ${activeSlide.label}`}
              draggable={false}
              className="w-full h-auto max-h-[68dvh] object-contain transition-transform duration-100 ease-out"
              style={{
                transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
              }}
            />

            <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full bg-slate-900/70 text-white px-2.5 py-1 text-[11px] font-medium tabular-nums inline-flex items-center gap-1">
              <Maximize2 className="w-3 h-3" />
              <span>두 손가락 확대 · {activeSlide.label}</span>
            </span>
          </div>
        )}
      </Card>

      {/* 하단 페이지 넘김 네비게이션 */}
      {totalSlides > 0 && (
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="secondary"
            onClick={goPrev}
            disabled={currentIdx <= 0}
            className="flex-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>이전 페이지</span>
          </Button>
          <div className="px-3 text-xs font-bold text-slate-700 tabular-nums whitespace-nowrap">
            {currentIdx + 1} / {totalSlides}
          </div>
          <Button
            variant="outline"
            size="secondary"
            onClick={goNext}
            disabled={currentIdx >= totalSlides - 1}
            className="flex-1"
          >
            <span>다음 페이지</span>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
