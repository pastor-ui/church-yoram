"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button, Card } from "@/design-system";
import type {
  YoramBulletinCoverSheet,
  YoramBulletinSplitMode,
  YoramTemplateOverlay,
  YoramTemplatePageAdjust,
} from "@/lib/types";

export type BulletinViewerSource =
  | { kind: "pdf"; url: string }
  | { kind: "images"; urls: string[] };

/** 주보 원본 한 장 (바탕 이미지가 있으면 합성된 결과) */
interface RenderedSheet {
  src: string;
  width: number;
  height: number;
}

interface DisplaySlide {
  src: string;
  label: string;
  isBlobUrl: boolean;
}

interface ViewerErrorState {
  title: string;
  detail: string;
}

export interface BulletinCanvasViewerProps {
  source: BulletinViewerSource;
  defaultSplitMode: YoramBulletinSplitMode;
  defaultCoverSheet: YoramBulletinCoverSheet;
  templateOverlay?: YoramTemplateOverlay;
}

function hasPdfSignature(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.byteLength, 16);
  for (let i = 0; i <= limit - 5; i++) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 &&
      bytes[i + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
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

/**
 * 동일 출처 프록시(/api/bulletin/overlay?slot=page1|page2)에서 바탕 이미지를 Blob으로 안전 로드
 * - 외부 도메인 CORS Tainted Canvas(SecurityError)를 원천 차단합니다.
 */
async function loadOverlayImageFromSameOrigin(
  slot: "page1" | "page2"
): Promise<HTMLImageElement | null> {
  let blobUrl = "";
  try {
    const res = await fetch(`/api/bulletin/overlay?slot=${slot}`, {
      method: "GET",
      cache: "force-cache",
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith("image/") || blob.size === 0) return null;

    blobUrl = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("바탕 이미지 디코딩 실패"));
      el.src = blobUrl;
    });
    URL.revokeObjectURL(blobUrl);
    return img;
  } catch {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    return null;
  }
}

function canvasToJpegBlobUrl(
  canvas: HTMLCanvasElement,
  quality = 0.93
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(URL.createObjectURL(blob));
        else reject(new Error("캔버스 이미지 변환 실패"));
      },
      "image/jpeg",
      quality
    );
  });
}

/**
 * 주보 기본 바탕 이미지 위에 PDF 캔버스를 multiply 블렌딩으로 합성
 * - 동일 출처 프록시(/api/bulletin/overlay) + 이중 try/catch로 어떤 오류에도 PDF 원본 표시를 보장합니다.
 */
async function compositePdfWithTemplate(
  pdfCanvas: HTMLCanvasElement,
  slot: "page1" | "page2",
  adjust: YoramTemplatePageAdjust
): Promise<{ blobUrl: string; width: number; height: number } | null> {
  try {
    const templateImg = await loadOverlayImageFromSameOrigin(slot);
    if (!templateImg) return null;

    const tplW = templateImg.naturalWidth || templateImg.width;
    const tplH = templateImg.naturalHeight || templateImg.height;
    if (tplW <= 0 || tplH <= 0) return null;

    const outW = Math.max(pdfCanvas.width, tplW);
    const outH = Math.max(1, Math.round(outW * (tplH / tplW)));

    const outCanvas = document.createElement("canvas");
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext("2d");
    if (!ctx) return null;

    // 1) 순백 배경 + 바탕 이미지
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(templateImg, 0, 0, outW, outH);

    // 2) multiply 모드로 PDF 글자 레이어 합성 (church-admin 보정 공식 100% 일치)
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    const dw = outW * (adjust.scaleX / 100);
    const dh = outH * (adjust.scaleY / 100);
    const dx = (outW - dw) / 2 + (adjust.x / 100) * outW;
    const dy = (outH - dh) / 2 + (adjust.y / 100) * outH;
    ctx.drawImage(
      pdfCanvas,
      0,
      0,
      pdfCanvas.width,
      pdfCanvas.height,
      dx,
      dy,
      dw,
      dh
    );
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";

    const blobUrl = await canvasToJpegBlobUrl(outCanvas, 0.93);
    return { blobUrl, width: outW, height: outH };
  } catch {
    return null;
  }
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
  return canvasToJpegBlobUrl(canvas, 0.93);
}

async function sliceImageIntoPanels(
  src: string,
  panelCount: 2 | 3
): Promise<string[] | null> {
  try {
    const img = await loadImage(src);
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
  templateOverlay,
}: BulletinCanvasViewerProps) {
  const [retryTick, setRetryTick] = useState(0);

  const [sheets, setSheets] = useState<RenderedSheet[]>([]);
  const [slides, setSlides] = useState<DisplaySlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<ViewerErrorState | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);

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

  const overlayEnabledForPdf = Boolean(
    source.kind === "pdf" &&
      templateOverlay?.enabled &&
      (templateOverlay.page1ImageUrl || templateOverlay.page2ImageUrl)
  );

  const overlaySignature = useMemo(() => {
    if (!overlayEnabledForPdf || !templateOverlay) return "off";
    return JSON.stringify({
      p1: templateOverlay.page1ImageUrl,
      p2: templateOverlay.page2ImageUrl,
      a1: templateOverlay.page1Adjust,
      a2: templateOverlay.page2Adjust,
    });
  }, [overlayEnabledForPdf, templateOverlay]);

  const sourceKey = useMemo(
    () =>
      source.kind === "pdf"
        ? `pdf:${source.url}`
        : `img:${source.urls.join("|")}`,
    [source]
  );

  // 1) 원본 시트 로드 (+ PDF이고 templateOverlay 활성화 시 동일 출처 프록시 기반 multiply 합성)
  useEffect(() => {
    let cancelled = false;
    const createdBlobUrls: string[] = [];

    async function loadSheets() {
      setLoading(true);
      setErrorState(null);
      setCurrentIdx(0);
      setScale(1);
      setOffset({ x: 0, y: 0 });

      try {
        // JPG/PNG 이미지 주보에는 바탕 중복 합성 금지
        if (source.kind === "images") {
          const loaded: RenderedSheet[] = [];
          for (const url of source.urls) {
            try {
              const img = await loadImage(url);
              const w = img.naturalWidth || 1000;
              const h = img.naturalHeight || 1400;
              loaded.push({ src: url, width: w, height: h });
            } catch {
              loaded.push({ src: url, width: 1000, height: 1400 });
            }
          }
          if (!cancelled) setSheets(loaded);
          return;
        }

        // 단계 A: PDF 바이트 다운로드 및 HTTP 상태 / %PDF- 시그니처 검증
        let pdfBytes: Uint8Array;
        try {
          const res = await fetch(source.url, {
            method: "GET",
            cache: "no-store",
          });
          if (!res.ok) {
            let serverMsg = "";
            try {
              const errJson = (await res.json()) as { message?: string };
              if (typeof errJson?.message === "string") {
                serverMsg = errJson.message;
              }
            } catch {
              // ignore non-json error body
            }
            if (!cancelled) {
              setErrorState({
                title: "주보 파일을 화면에 표시하지 못했습니다.",
                detail: serverMsg
                  ? `다운로드 오류 (HTTP ${res.status}) · ${serverMsg}`
                  : `다운로드 오류 (HTTP ${res.status})`,
              });
              setSheets([]);
            }
            return;
          }

          pdfBytes = new Uint8Array(await res.arrayBuffer());
          if (!hasPdfSignature(pdfBytes)) {
            if (!cancelled) {
              setErrorState({
                title: "주보 파일을 화면에 표시하지 못했습니다.",
                detail: "잘못된 PDF 응답 (올바른 PDF 파일이 아닙니다)",
              });
              setSheets([]);
            }
            return;
          }
        } catch {
          if (!cancelled) {
            setErrorState({
              title: "주보 파일을 화면에 표시하지 못했습니다.",
              detail: "네트워크 다운로드 오류 (잠시 후 다시 시도해 주세요)",
            });
            setSheets([]);
          }
          return;
        }

        // 단계 B: 로컬 PDF.js 엔진 & 워커(/pdfjs/pdf.worker.min.mjs) + 한글 CMap 로드
        let pdf: PDFDocumentProxy;

        try {
          const pdfjsLib = await import("pdfjs-dist");
          pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";

          const loadingTask = pdfjsLib.getDocument({
            data: pdfBytes,
            cMapUrl: "/pdfjs/cmaps/",
            cMapPacked: true,
            standardFontDataUrl: "/pdfjs/standard_fonts/",
          });
          pdf = await loadingTask.promise;
        } catch {
          if (!cancelled) {
            setErrorState({
              title: "주보 파일을 화면에 표시하지 못했습니다.",
              detail: "PDF 엔진 로드 실패 (아래 원본 PDF 열기로 바로 보실 수 있습니다)",
            });
            setSheets([]);
          }
          return;
        }

        // 단계 C: 페이지별 고해상도 캔버스 렌더 + 선택 바탕 이미지 multiply 합성
        const loaded: RenderedSheet[] = [];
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

          const pdfCanvas = document.createElement("canvas");
          pdfCanvas.width = Math.round(viewport.width);
          pdfCanvas.height = Math.round(viewport.height);
          const ctx = pdfCanvas.getContext("2d");
          if (!ctx) continue;

          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, pdfCanvas.width, pdfCanvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;

          // 바탕 합성이 실패해도 원본 주보는 반드시 보여 줍니다
          const slot = i === 1 ? "page1" : i === 2 ? "page2" : null;
          const hasTemplate =
            overlayEnabledForPdf &&
            slot !== null &&
            Boolean(templateOverlay?.[`${slot}ImageUrl`]);
          const composited =
            hasTemplate && slot && templateOverlay
              ? await compositePdfWithTemplate(
                  pdfCanvas,
                  slot,
                  templateOverlay[`${slot}Adjust`]
                )
              : null;

          const sheet = composited ?? {
            blobUrl: await canvasToJpegBlobUrl(pdfCanvas, 0.93),
            width: pdfCanvas.width,
            height: pdfCanvas.height,
          };
          createdBlobUrls.push(sheet.blobUrl);
          loaded.push({
            src: sheet.blobUrl,
            width: sheet.width,
            height: sheet.height,
          });
        }

        if (!cancelled) {
          if (loaded.length === 0) {
            setErrorState({
              title: "주보 파일을 화면에 표시하지 못했습니다.",
              detail: "PDF 페이지 렌더링 결과가 비어 있습니다",
            });
          }
          setSheets(loaded);
        }
      } catch {
        if (!cancelled) {
          setErrorState({
            title: "주보 파일을 화면에 표시하지 못했습니다.",
            detail: "주보 렌더링 중 예기치 못한 오류가 발생했습니다",
          });
          setSheets([]);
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
  }, [
    source,
    sourceKey,
    defaultSplitMode,
    overlayEnabledForPdf,
    overlaySignature,
    templateOverlay,
    retryTick,
  ]);

  const wideSheetCount = useMemo(
    () => sheets.filter((s) => s.width > s.height * 1.18).length,
    [sheets]
  );

  // 2) 교적 앱에서 정한 접는 방식과 겉지 순서에 맞춰 한 면씩 나눔
  useEffect(() => {
    let cancelled = false;
    const splitBlobUrls: string[] = [];

    async function buildSlides() {
      if (sheets.length === 0) {
        setSlides([]);
        return;
      }

      if (defaultSplitMode === "single" || wideSheetCount === 0) {
        const list = sheets.map((s, idx) => ({
          src: s.src,
          label:
            idx === 0 && defaultSplitMode === "fold3_booklet"
              ? "1쪽 · 표지"
              : `${idx + 1}쪽`,
          isBlobUrl: false,
        }));
        if (!cancelled) {
          setSlides(list);
          setCurrentIdx((prev) => Math.min(prev, Math.max(0, list.length - 1)));
          setScale(1);
          setOffset({ x: 0, y: 0 });
        }
        return;
      }

      const effectiveMode: "split2" | "fold3_booklet" =
        defaultSplitMode === "fold3_booklet" ? "fold3_booklet" : "split2";

      if (effectiveMode === "fold3_booklet") {
        if (sheets.length === 2 && wideSheetCount === 2) {
          const [panelsA, panelsB] = await Promise.all([
            sliceImageIntoPanels(sheets[0].src, 3),
            sliceImageIntoPanels(sheets[1].src, 3),
          ]);

          if (panelsA && panelsB) {
            splitBlobUrls.push(...panelsA, ...panelsB);
            const cover = defaultCoverSheet === 2 ? panelsB : panelsA;
            const inner = defaultCoverSheet === 2 ? panelsA : panelsB;

            // 1쪽(표지): 겉지 우 → 2~4쪽: 속지 좌·중·우 → 5~6쪽: 겉지 좌·중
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
              setCurrentIdx((prev) =>
                Math.min(prev, Math.max(0, ordered.length - 1))
              );
              setScale(1);
              setOffset({ x: 0, y: 0 });
            }
            return;
          }
        }

        const nextSlides: DisplaySlide[] = [];
        for (let i = 0; i < sheets.length; i++) {
          const sheet = sheets[i];
          if (sheet.width > sheet.height * 1.18) {
            const panels = await sliceImageIntoPanels(sheet.src, 3);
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
          setCurrentIdx((prev) =>
            Math.min(prev, Math.max(0, nextSlides.length - 1))
          );
          setScale(1);
          setOffset({ x: 0, y: 0 });
        }
        return;
      }

      const nextSlides: DisplaySlide[] = [];
      for (let i = 0; i < sheets.length; i++) {
        const sheet = sheets[i];
        if (sheet.width > sheet.height * 1.15) {
          const halves = await sliceImageIntoPanels(sheet.src, 2);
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
        setCurrentIdx((prev) =>
          Math.min(prev, Math.max(0, nextSlides.length - 1))
        );
        setScale(1);
        setOffset({ x: 0, y: 0 });
      }
    }

    void buildSlides();

    return () => {
      cancelled = true;
      splitBlobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [sheets, defaultSplitMode, defaultCoverSheet, wideSheetCount]);

  const totalSlides = slides.length;
  const activeSlide = slides[currentIdx] ?? null;
  const isZoomed = scale > 1.05;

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
      state.mode = isZoomed ? "pan" : "swipe";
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
      {/* 주보 캔버스 / 이미지 뷰포트 */}
      <Card
        noPadding
        className="overflow-hidden bg-ground border-line"
      >
        {loading ? (
          <div className="h-[58dvh] flex flex-col items-center justify-center gap-2.5 text-sub">
            <Loader2 className="w-7 h-7 animate-spin text-primary" />
            <p className="text-sm font-medium">
              {overlayEnabledForPdf
                ? "주보 바탕과 글자를 선명하게 합성하는 중입니다…"
                : "주보 페이지를 준비하는 중입니다…"}
            </p>
          </div>
        ) : errorState ? (
          <div className="py-12 px-5 text-center space-y-3.5 bg-white">
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-deep">
                {errorState.title}
              </p>
              <p className="text-sm text-sub leading-relaxed break-keep">
                {errorState.detail}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button
                variant="primary"
                size="secondary"
                onClick={() => setRetryTick((t) => t + 1)}
              >
                <RefreshCw className="w-4 h-4" />
                <span>다시 시도</span>
              </Button>
              {source.kind === "pdf" && (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-9 px-3 py-1.5 rounded-xl text-sm font-bold bg-ground text-primary border border-line inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <span>원본 PDF 새 창으로 열기</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        ) : !activeSlide ? (
          <div className="py-16 px-5 text-center">
            <p className="text-sm text-sub">
              표시할 주보 페이지가 없습니다.
            </p>
          </div>
        ) : (
          <div
            className="relative w-full min-h-[54dvh] max-h-[68dvh] overflow-hidden flex items-center justify-center bg-white select-none"
            style={{ touchAction: isZoomed ? "none" : "pan-y" }}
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
          </div>
        )}
      </Card>

      {activeSlide && !loading && !errorState && (
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="secondary"
            onClick={goPrev}
            disabled={currentIdx <= 0}
            aria-label="이전 쪽"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
          <p className="min-w-14 text-center text-base font-bold whitespace-nowrap">
            {currentIdx + 1} / {totalSlides}
          </p>
          <Button
            variant="secondary"
            size="secondary"
            onClick={goNext}
            disabled={currentIdx >= totalSlides - 1}
            aria-label="다음 쪽"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
          <Button
            variant="secondary"
            size="secondary"
            className="ml-auto"
            onClick={() => (isZoomed ? resetZoom() : setScale(2))}
          >
            {isZoomed ? (
              <ZoomOut className="w-5 h-5" />
            ) : (
              <ZoomIn className="w-5 h-5" />
            )}
            <span>{isZoomed ? "원래대로" : "크게"}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
