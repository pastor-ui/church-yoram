"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ArrowLeftRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  ExternalLink,
  Layers,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCcw,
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

interface RenderedSheet {
  /** 원본(흰 바탕) 이미지 URL */
  plainSrc: string;
  plainWidth: number;
  plainHeight: number;
  /** 주보 기본 바탕 이미지(templateOverlay)와 multiply 합성된 이미지 URL (없으면 null) */
  compositedSrc: string | null;
  compositedWidth: number;
  compositedHeight: number;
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
  const [singlePageView, setSinglePageView] = useState(
    defaultSplitMode !== "single"
  );
  const [coverSheet, setCoverSheet] =
    useState<YoramBulletinCoverSheet>(defaultCoverSheet);
  const [overlayOn, setOverlayOn] = useState(true);
  const [retryTick, setRetryTick] = useState(0);

  const [rawSheets, setRawSheets] = useState<RenderedSheet[]>([]);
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

  useEffect(() => {
    setSinglePageView(defaultSplitMode !== "single");
    setCoverSheet(defaultCoverSheet);
  }, [defaultSplitMode, defaultCoverSheet]);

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
          const sheets: RenderedSheet[] = [];
          for (const url of source.urls) {
            try {
              const img = await loadImage(url);
              const w = img.naturalWidth || 1000;
              const h = img.naturalHeight || 1400;
              sheets.push({
                plainSrc: url,
                plainWidth: w,
                plainHeight: h,
                compositedSrc: null,
                compositedWidth: w,
                compositedHeight: h,
              });
            } catch {
              sheets.push({
                plainSrc: url,
                plainWidth: 1000,
                plainHeight: 1400,
                compositedSrc: null,
                compositedWidth: 1000,
                compositedHeight: 1400,
              });
            }
          }
          if (!cancelled) setRawSheets(sheets);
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
              setRawSheets([]);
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
              setRawSheets([]);
            }
            return;
          }
        } catch {
          if (!cancelled) {
            setErrorState({
              title: "주보 파일을 화면에 표시하지 못했습니다.",
              detail: "네트워크 다운로드 오류 (잠시 후 다시 시도해 주세요)",
            });
            setRawSheets([]);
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
            setRawSheets([]);
          }
          return;
        }

        // 단계 C: 페이지별 고해상도 캔버스 렌더 + 선택 바탕 이미지 multiply 합성
        const sheets: RenderedSheet[] = [];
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

          const plainBlobUrl = await canvasToJpegBlobUrl(pdfCanvas, 0.93);
          createdBlobUrls.push(plainBlobUrl);

          let compositedSrc: string | null = null;
          let compositedWidth = pdfCanvas.width;
          let compositedHeight = pdfCanvas.height;

          // 이중 try/catch: 바탕 합성이 실패해도 원본 PDF와 3면 분할은 절대 실패하지 않음
          try {
            if (
              overlayEnabledForPdf &&
              templateOverlay &&
              (i === 1 || i === 2)
            ) {
              const hasTplUrl =
                i === 1
                  ? Boolean(templateOverlay.page1ImageUrl)
                  : Boolean(templateOverlay.page2ImageUrl);
              const adjust =
                i === 1
                  ? templateOverlay.page1Adjust
                  : templateOverlay.page2Adjust;

              if (hasTplUrl) {
                const composited = await compositePdfWithTemplate(
                  pdfCanvas,
                  i === 1 ? "page1" : "page2",
                  adjust
                );
                if (composited) {
                  createdBlobUrls.push(composited.blobUrl);
                  compositedSrc = composited.blobUrl;
                  compositedWidth = composited.width;
                  compositedHeight = composited.height;
                }
              }
            }
          } catch {
            compositedSrc = null;
          }

          sheets.push({
            plainSrc: plainBlobUrl,
            plainWidth: pdfCanvas.width,
            plainHeight: pdfCanvas.height,
            compositedSrc,
            compositedWidth,
            compositedHeight,
          });
        }

        if (!cancelled) {
          if (sheets.length === 0) {
            setErrorState({
              title: "주보 파일을 화면에 표시하지 못했습니다.",
              detail: "PDF 페이지 렌더링 결과가 비어 있습니다",
            });
          }
          setRawSheets(sheets);
        }
      } catch {
        if (!cancelled) {
          setErrorState({
            title: "주보 파일을 화면에 표시하지 못했습니다.",
            detail: "주보 렌더링 중 예기치 못한 오류가 발생했습니다",
          });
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
  }, [
    source,
    sourceKey,
    defaultSplitMode,
    overlayEnabledForPdf,
    overlaySignature,
    templateOverlay,
    retryTick,
  ]);

  const hasCompositedSheet = useMemo(
    () => rawSheets.some((s) => Boolean(s.compositedSrc)),
    [rawSheets]
  );

  const activeSheets = useMemo(
    () =>
      rawSheets.map((s) => {
        const useComp = overlayOn && Boolean(s.compositedSrc);
        return {
          src: useComp && s.compositedSrc ? s.compositedSrc : s.plainSrc,
          width: useComp ? s.compositedWidth : s.plainWidth,
          height: useComp ? s.compositedHeight : s.plainHeight,
        };
      }),
    [rawSheets, overlayOn]
  );

  const wideSheetCount = useMemo(
    () => activeSheets.filter((s) => s.width > s.height * 1.18).length,
    [activeSheets]
  );

  const isTwoSheetFold3 =
    defaultSplitMode === "fold3_booklet" &&
    activeSheets.length === 2 &&
    wideSheetCount === 2;

  const canToggleSplit = wideSheetCount > 0;

  // 2) 선택된 보기 방식 + coverSheet + 바탕 ON/OFF에 맞춰 슬라이드 조립
  useEffect(() => {
    let cancelled = false;
    const splitBlobUrls: string[] = [];

    async function buildSlides() {
      if (activeSheets.length === 0) {
        setSlides([]);
        return;
      }

      if (!singlePageView || wideSheetCount === 0) {
        const list = activeSheets.map((s, idx) => ({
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
          setCurrentIdx((prev) => Math.min(prev, Math.max(0, list.length - 1)));
          setScale(1);
          setOffset({ x: 0, y: 0 });
        }
        return;
      }

      const effectiveMode: "split2" | "fold3_booklet" =
        defaultSplitMode === "fold3_booklet" ? "fold3_booklet" : "split2";

      if (effectiveMode === "fold3_booklet") {
        if (activeSheets.length === 2 && wideSheetCount === 2) {
          const [panelsA, panelsB] = await Promise.all([
            sliceImageIntoPanels(activeSheets[0].src, 3),
            sliceImageIntoPanels(activeSheets[1].src, 3),
          ]);

          if (panelsA && panelsB) {
            splitBlobUrls.push(...panelsA, ...panelsB);
            const cover = coverSheet === 2 ? panelsB : panelsA;
            const inner = coverSheet === 2 ? panelsA : panelsB;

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
        for (let i = 0; i < activeSheets.length; i++) {
          const sheet = activeSheets[i];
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
      for (let i = 0; i < activeSheets.length; i++) {
        const sheet = activeSheets[i];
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
  }, [activeSheets, singlePageView, defaultSplitMode, coverSheet, wideSheetCount]);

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

  const showSecondaryBar =
    hasCompositedSheet || (isTwoSheetFold3 && singlePageView);

  return (
    <div className="space-y-3">
      {/* 상단 뷰어 툴바 */}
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

        {showSecondaryBar && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-amber-100/80">
            <div className="flex flex-wrap items-center gap-1.5">
              {hasCompositedSheet && (
                <button
                  type="button"
                  onClick={() => setOverlayOn((v) => !v)}
                  aria-pressed={overlayOn}
                  className={[
                    "min-h-8 px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 border transition-colors whitespace-nowrap cursor-pointer",
                    overlayOn
                      ? "bg-violet-600 text-white border-violet-600 shadow-2xs"
                      : "bg-white text-slate-700 border-amber-200/80 hover:bg-amber-50/50",
                  ].join(" ")}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{overlayOn ? "바탕 ON" : "바탕 OFF (고대비)"}</span>
                </button>
              )}
              {isTwoSheetFold3 && singlePageView && (
                <span className="text-xs text-slate-500">
                  {coverSheet === 1 ? "1장째 겉지" : "2장째 겉지"}
                </span>
              )}
            </div>

            {isTwoSheetFold3 && singlePageView && (
              <Button
                variant="secondary"
                tone="lavender"
                size="compact"
                onClick={() => setCoverSheet((prev) => (prev === 1 ? 2 : 1))}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>겉지·속지 전환</span>
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* 주보 캔버스 / 이미지 뷰포트 */}
      <Card
        noPadding
        className="overflow-hidden bg-violet-50/40 border-violet-200/60"
      >
        {loading ? (
          <div className="h-[58dvh] flex flex-col items-center justify-center gap-2.5 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-violet-600" />
            <p className="text-xs font-medium">
              {overlayEnabledForPdf
                ? "주보 바탕과 글자를 선명하게 합성하는 중입니다…"
                : "주보 페이지를 준비하는 중입니다…"}
            </p>
          </div>
        ) : errorState ? (
          <div className="py-12 px-5 text-center space-y-3.5 bg-white">
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-slate-900">
                {errorState.title}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed break-keep">
                {errorState.detail}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button
                variant="primary"
                tone="lavender"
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
                  className="min-h-9 px-3 py-1.5 rounded-xl text-xs font-bold bg-violet-50 text-violet-800 border border-violet-200/80 hover:bg-violet-100/80 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <span>원본 PDF 새 창으로 열기</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        ) : !activeSlide ? (
          <div className="py-16 px-5 text-center">
            <p className="text-xs text-slate-500">
              표시할 주보 페이지가 없습니다.
            </p>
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
