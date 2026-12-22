"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Loader2,
  Maximize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button, Card } from "@/design-system";
import type {
  YoramBulletinCoverSheet,
  YoramBulletinSplitMode,
} from "@/lib/types";

export type BulletinViewerSource =
  | { kind: "pdf"; url: string }
  | { kind: "images"; urls: string[] };

interface RenderedSheet {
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
  defaultSplitMode: YoramBulletinSplitMode;
  defaultCoverSheet: YoramBulletinCoverSheet;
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

async function cropHorizontalPanel(
  img: HTMLImageElement,
  sx: number,
  sw: number
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sw));
  canvas.height = Math.max(1, img.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, sx, 0, sw, img.height, 0, 0, canvas.width, canvas.height);

  return new Promise<string>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(URL.createObjectURL(blob));
        else reject(new Error("Blob creation failed"));
      },
      "image/jpeg",
      0.93
    );
  });
}

async function sliceSheetIntoPanels(
  sheet: RenderedSheet,
  panelCount: 2 | 3
): Promise<string[] | null> {
  try {
    const img = await loadImage(sheet.src);
    const urls: string[] = [];
    for (let i = 0; i < panelCount; i++) {
      const sx = Math.floor((img.width * i) / panelCount);
      const ex =
        i === panelCount - 1
          ? img.width
          : Math.floor((img.width * (i + 1)) / panelCount);
      urls.push(await cropHorizontalPanel(img, sx, ex - sx));
    }
    return urls;
  } catch {
    return null;
  }
}

export function BulletinCanvasViewer({
  source,
  defaultSplitMode,
  defaultCoverSheet,
}: BulletinCanvasViewerProps) {
  // 한 면씩 보기(true) vs 원본 펼침(false)
  const [singlePageView, setSinglePageView] = useState(
    defaultSplitMode !== "single"
  );
  const [coverSheet, setCoverSheet] =
    useState<YoramBulletinCoverSheet>(defaultCoverSheet);

  const [rawSheets, setRawSheets] = useState<RenderedSheet[]>([]);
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
    setSinglePageView(defaultSplitMode !== "single");
    setCoverSheet(defaultCoverSheet);
  }, [defaultSplitMode, defaultCoverSheet]);

  const sourceKey = useMemo(
    () =>
      source.kind === "pdf"
        ? `pdf:${source.url}`
        : `img:${source.urls.join("|")}`,
    [source]
  );

  // 1) 원본 시트 로드 (PDF는 3면 분할 시에도 선명하게 고해상도 렌더)
  useEffect(() => {
    let cancelled = false;
    const createdBlobUrls: string[] = [];

    async function loadSheets() {
      setLoading(true);
      setError("");
      setCurrentIdx(0);
      setScale(1);
      setOffset({ x: 0, y: 0 });

      try {
        if (source.kind === "images") {
          const sheets: RenderedSheet[] = [];
          for (const url of source.urls) {
            try {
              const img = await loadImage(url);
              sheets.push({
                src: url,
                width: img.naturalWidth || 1000,
                height: img.naturalHeight || 1400,
                isBlobUrl: false,
              });
            } catch {
              sheets.push({
                src: url,
                width: 1000,
                height: 1400,
                isBlobUrl: false,
              });
            }
          }
          if (!cancelled) setRawSheets(sheets);
          return;
        }

        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjsLib.getDocument({
          url: source.url,
          withCredentials: false,
        });
        const pdf = await loadingTask.promise;
        const sheets: RenderedSheet[] = [];

        // 3면 분할 시 3등분 후에도 글씨가 선명하도록 충분한 가로 해상도 확보
        const targetWidth =
          defaultSplitMode === "fold3_booklet"
            ? 2700
            : defaultSplitMode === "split2"
              ? 2100
              : 1600;

        for (let i = 1; i <= pdf.numPages; i++) {
          if (cancelled) break;
          const page = await pdf.getPage(i);
          const baseViewport = page.getViewport({ scale: 1 });
          const targetScale = Math.min(
            3.0,
            Math.max(1.5, targetWidth / Math.max(1, baseViewport.width))
          );
          const viewport = page.getViewport({ scale: targetScale });

          const canvas = document.createElement("canvas");
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;

          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;

          const blobUrl = await new Promise<string>((resolve, reject) => {
            canvas.toBlob(
              (blob) => {
                if (blob) resolve(URL.createObjectURL(blob));
                else reject(new Error("PDF 페이지 변환 실패"));
              },
              "image/jpeg",
              0.93
            );
          });

          createdBlobUrls.push(blobUrl);
          sheets.push({
            src: blobUrl,
            width: canvas.width,
            height: canvas.height,
            isBlobUrl: true,
          });
        }

        if (!cancelled) setRawSheets(sheets);
      } catch {
        if (!cancelled) {
          setError(
            "주보 파일을 화면에 표시하지 못했습니다. 잠시 후 다시 시도해 주세요."
          );
          setRawSheets([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadSheets();

    return () => {
      cancelled = true;
      createdBlobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [source, sourceKey, defaultSplitMode]);

  // 가로 펼침 시트 감지 (직접 업로드에서 이미 세로 6장으로 분할된 경우와 원본 2장 구분)
  const wideSheetCount = useMemo(
    () => rawSheets.filter((s) => s.width > s.height * 1.18).length,
    [rawSheets]
  );

  // 2장 가로 3면 접지 주보 여부 (겉지·속지 전환 버튼 표시 기준)
  const isTwoSheetFold3 =
    defaultSplitMode === "fold3_booklet" &&
    rawSheets.length === 2 &&
    wideSheetCount === 2;

  // 사용자가 [한 면씩 보기 | 원본 펼침] 전환할 수 있는지 여부
  const canToggleSplit = wideSheetCount > 0;

  // 2) 선택된 보기 방식 + coverSheet에 맞춰 슬라이드 조립
  useEffect(() => {
    let cancelled = false;
    const splitBlobUrls: string[] = [];

    async function buildSlides() {
      if (rawSheets.length === 0) {
        setSlides([]);
        return;
      }

      // 원본 펼침 모드이거나 분할할 가로 시트가 없는 경우(이미 분할된 세로 6쪽 등)
      if (!singlePageView || wideSheetCount === 0) {
        const list = rawSheets.map((s, idx) => ({
          src: s.src,
          label:
            !singlePageView && wideSheetCount > 0
              ? `원본 ${idx + 1}장`
              : idx === 0 && defaultSplitMode === "fold3_booklet"
                ? "1쪽 (표지)"
                : `${idx + 1}쪽`,
          isBlobUrl: false,
        }));
        if (!cancelled) {
          setSlides(list);
          setCurrentIdx(0);
          setScale(1);
          setOffset({ x: 0, y: 0 });
        }
        return;
      }

      // 실제 적용할 분할 모드 (single 설정에서도 사용자가 [한 면씩 보기]를 누르면 2분할)
      const effectiveMode: "split2" | "fold3_booklet" =
        defaultSplitMode === "fold3_booklet" ? "fold3_booklet" : "split2";

      if (effectiveMode === "fold3_booklet") {
        // 3면 접지 2장(겉지 + 속지) → 실제 책자 읽기 순서 6쪽 완벽 재정렬
        if (rawSheets.length === 2 && wideSheetCount === 2) {
          const [panelsA, panelsB] = await Promise.all([
            sliceSheetIntoPanels(rawSheets[0], 3),
            sliceSheetIntoPanels(rawSheets[1], 3),
          ]);

          if (panelsA && panelsB) {
            splitBlobUrls.push(...panelsA, ...panelsB);
            const cover = coverSheet === 2 ? panelsB : panelsA;
            const inner = coverSheet === 2 ? panelsA : panelsB;

            // 1쪽(표지): 겉지 우측 → 2~4쪽: 속지 좌·중·우 → 5~6쪽: 겉지 좌·중
            const ordered: DisplaySlide[] = [
              { src: cover[2], label: "1쪽 · 표지", isBlobUrl: true },
              { src: inner[0], label: "2쪽", isBlobUrl: true },
              { src: inner[1], label: "3쪽", isBlobUrl: true },
              { src: inner[2], label: "4쪽", isBlobUrl: true },
              { src: cover[0], label: "5쪽", isBlobUrl: true },
              { src: cover[1], label: "6쪽", isBlobUrl: true },
            ];

            if (!cancelled) {
              setSlides(ordered);
              setCurrentIdx(0);
              setScale(1);
              setOffset({ x: 0, y: 0 });
            }
            return;
          }
        }

        // 1장 또는 3장 이상인 경우: 가로 시트마다 좌·중·우 3분할
        const nextSlides: DisplaySlide[] = [];
        for (let i = 0; i < rawSheets.length; i++) {
          const sheet = rawSheets[i];
          if (sheet.width > sheet.height * 1.18) {
            const panels = await sliceSheetIntoPanels(sheet, 3);
            if (panels) {
              splitBlobUrls.push(...panels);
              nextSlides.push(
                { src: panels[0], label: `${nextSlides.length + 1}쪽`, isBlobUrl: true },
                { src: panels[1], label: `${nextSlides.length + 2}쪽`, isBlobUrl: true },
                { src: panels[2], label: `${nextSlides.length + 3}쪽`, isBlobUrl: true }
              );
              continue;
            }
          }
          nextSlides.push({
            src: sheet.src,
            label: `${nextSlides.length + 1}쪽`,
            isBlobUrl: false,
          });
        }

        if (!cancelled) {
          setSlides(nextSlides);
          setCurrentIdx(0);
          setScale(1);
          setOffset({ x: 0, y: 0 });
        }
        return;
      }

      // 2면 반쪽 분할 (좌 → 우)
      const nextSlides: DisplaySlide[] = [];
      for (let i = 0; i < rawSheets.length; i++) {
        const sheet = rawSheets[i];
        if (sheet.width > sheet.height * 1.15) {
          const halves = await sliceSheetIntoPanels(sheet, 2);
          if (halves) {
            splitBlobUrls.push(...halves);
            nextSlides.push(
              { src: halves[0], label: `${i + 1}-좌`, isBlobUrl: true },
              { src: halves[1], label: `${i + 1}-우`, isBlobUrl: true }
            );
            continue;
          }
        }
        nextSlides.push({
          src: sheet.src,
          label: `${i + 1}쪽`,
          isBlobUrl: false,
        });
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
  }, [rawSheets, singlePageView, defaultSplitMode, coverSheet, wideSheetCount]);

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
        if (scale > 1.1) resetZoom();
        else setScale(2);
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
        y: Math.max(
          -maxShift * 1.4,
          Math.min(maxShift * 1.4, state.origY + dy)
        ),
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
      {/* 상단 뷰어 툴바: [한 면씩 보기 | 원본 펼침] + [겉지·속지 전환] + 확대 컨트롤 */}
      <Card slim className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {canToggleSplit ? (
            <div
              className="inline-flex rounded-xl bg-violet-50/90 p-0.5 border border-violet-200/70"
              role="group"
              aria-label="주보 보기 방식"
            >
              <button
                type="button"
                onClick={() => setSinglePageView(true)}
                className={[
                  "min-h-8 px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer",
                  singlePageView
                    ? "bg-white text-violet-800 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900",
                ].join(" ")}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>한 면씩 보기</span>
              </button>
              <button
                type="button"
                onClick={() => setSinglePageView(false)}
                className={[
                  "min-h-8 px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer",
                  !singlePageView
                    ? "bg-white text-violet-800 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900",
                ].join(" ")}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>원본 펼침</span>
              </button>
            </div>
          ) : (
            <span className="text-xs font-bold text-violet-800 inline-flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5" />
              <span>한 면씩 보기</span>
            </span>
          )}

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="compact"
              onClick={() => adjustZoom(-0.35)}
              disabled={scale <= 1}
              aria-label="축소"
              className="px-2"
            >
              <ZoomOut className="w-4 h-4" />
            </Button>
            <span className="text-xs font-bold text-slate-700 tabular-nums min-w-[3rem] text-center">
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
              <ZoomIn className="w-4 h-4" />
            </Button>
            {scale > 1.02 && (
              <Button
                variant="ghost"
                size="compact"
                onClick={resetZoom}
                aria-label="배율 초기화"
                className="px-2"
              >
                <RotateCcw className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>

        {/* 3면 2장 주보일 때 원클릭 겉지·속지 전환 */}
        {isTwoSheetFold3 && singlePageView && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-amber-100/80">
            <span className="text-xs text-slate-600">
              3면 접지 책자순 ({coverSheet === 1 ? "1장째 겉지" : "2장째 겉지"})
            </span>
            <Button
              variant="secondary"
              tone="lavender"
              size="compact"
              onClick={() => setCoverSheet((prev) => (prev === 1 ? 2 : 1))}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>겉지·속지 전환</span>
            </Button>
          </div>
        )}
      </Card>

      {/* 주보 캔버스 / 이미지 뷰포트 */}
      <Card noPadding className="overflow-hidden bg-violet-50/40 border-violet-200/60">
        {loading ? (
          <div className="h-[58dvh] flex flex-col items-center justify-center gap-2.5 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-violet-600" />
            <p className="text-xs font-medium">주보 페이지를 준비하는 중입니다…</p>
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
            className="relative w-full min-h-[54dvh] max-h-[68dvh] overflow-hidden flex items-center justify-center bg-white select-none"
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

            <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full bg-slate-900/75 text-white px-2.5 py-1 text-xs font-medium tabular-nums inline-flex items-center gap-1">
              <Maximize2 className="w-3 h-3" />
              <span>{activeSlide.label}</span>
            </span>
          </div>
        )}
      </Card>

      {/* 하단 페이지 넘김 네비게이션 */}
      {totalSlides > 0 && (
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="secondary"
            tone="lavender"
            size="secondary"
            onClick={goPrev}
            disabled={currentIdx <= 0}
            className="flex-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>이전</span>
          </Button>
          <div className="px-3 text-sm font-extrabold text-violet-900 tabular-nums whitespace-nowrap">
            {currentIdx + 1} / {totalSlides}
          </div>
          <Button
            variant="secondary"
            tone="lavender"
            size="secondary"
            onClick={goNext}
            disabled={currentIdx >= totalSlides - 1}
            className="flex-1"
          >
            <span>다음</span>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
