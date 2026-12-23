"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Camera,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { BottomSheet, Button } from "@/design-system";
import { saveVerseCard, type StoredVerseCard } from "@/lib/verse-idb";
import { sanitizeExternalUrl } from "@/lib/types";

export interface VerseQrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (record: StoredVerseCard) => void;
  onPickGallery: () => void;
  /** QR이 없는 종이 카드를 사진으로 찍기 */
  onTakePhoto: () => void;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header.match(/data:([^;]+);base64/i);
  const mime = mimeMatch?.[1] || "image/png";
  const binary = atob(base64 || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function VerseQrScannerModal({
  open,
  onClose,
  onSaved,
  onPickGallery,
  onTakePhoto,
}: VerseQrScannerModalProps) {
  const regionId = useId().replace(/:/g, "");
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const processingRef = useRef(false);

  const [cameraState, setCameraState] = useState<
    "idle" | "starting" | "scanning" | "error"
  >("idle");
  const [cameraError, setCameraError] = useState("");
  const [fetching, setFetching] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const [showManualInput, setShowManualInput] = useState(false);
  const [fallbackState, setFallbackState] = useState<{
    url: string;
    message: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const stopScanner = useCallback(async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (!inst) return;
    try {
      await inst.stop();
    } catch {
      // already stopped
    }
    try {
      inst.clear();
    } catch {
      // ignore
    }
  }, []);

  const processQrUrl = useCallback(
    async (rawText: string) => {
      if (processingRef.current) return;
      const safeUrl = sanitizeExternalUrl(rawText);
      if (!safeUrl) {
        setErrorMsg("웹 주소(http/https)가 담긴 QR 코드만 인식할 수 있습니다.");
        return;
      }

      processingRef.current = true;
      await stopScanner();
      setCameraState("idle");
      setFetching(true);
      setErrorMsg("");
      setFallbackState(null);

      try {
        const res = await fetch("/api/verse-qr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: safeUrl }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          imageDataUrl?: string;
          sourceUrl?: string;
          manualFallback?: boolean;
          message?: string;
        };

        if (data.ok && data.imageDataUrl) {
          const blob = dataUrlToBlob(data.imageDataUrl);
          const saved = await saveVerseCard({
            imageBlob: blob,
            source: "qr",
            sourceUrl: data.sourceUrl || safeUrl,
          });
          onSaved(saved);
          onClose();
          return;
        }

        // 자동 추출 제한 시 막히지 않는 수동 저장→불러오기 안전장치
        if (data.manualFallback) {
          setFallbackState({
            url: sanitizeExternalUrl(data.sourceUrl) || safeUrl,
            message:
              data.message ||
              "이 페이지는 자동 추출이 제한되어 있습니다. QR 페이지를 열어 이미지를 저장한 뒤 불러와 주세요.",
          });
        } else {
          setErrorMsg(
            data.message || "QR 주소에서 말씀카드를 가져오지 못했습니다."
          );
        }
      } catch {
        setFallbackState({
          url: safeUrl,
          message:
            "네트워크 상태를 확인하거나, 아래 버튼으로 QR 페이지를 직접 열어 이미지를 저장해 주세요.",
        });
      } finally {
        setFetching(false);
        processingRef.current = false;
      }
    },
    [onClose, onSaved, stopScanner]
  );

  const startScanner = useCallback(async () => {
    setCameraError("");
    setErrorMsg("");
    setFallbackState(null);
    setCameraState("starting");

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      await stopScanner();

      const container = document.getElementById(`qr-reader-${regionId}`);
      if (!container) {
        setCameraState("error");
        setCameraError("카메라 화면을 준비하지 못했습니다.");
        return;
      }

      const scanner = new Html5Qrcode(`qr-reader-${regionId}`, {
        verbose: false,
      });
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          aspectRatio: 1,
        },
        (decodedText) => {
          void processQrUrl(decodedText);
        },
        () => {
          // 프레임 미인식은 무시
        }
      );

      setCameraState("scanning");
    } catch {
      setCameraState("error");
      setCameraError(
        "카메라 권한이 필요하거나 지원되지 않는 환경입니다. 외부 브라우저(크롬/사파리)에서 다시 시도하거나 갤러리에서 불러와 주세요."
      );
    }
  }, [processQrUrl, regionId, stopScanner]);

  useEffect(() => {
    if (!open) {
      void stopScanner();
      setCameraState("idle");
      setFallbackState(null);
      setErrorMsg("");
      setManualUrl("");
      setShowManualInput(false);
      return;
    }

    const timer = setTimeout(() => {
      void startScanner();
    }, 150);

    return () => {
      clearTimeout(timer);
      void stopScanner();
    };
  }, [open, startScanner, stopScanner]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void processQrUrl(manualUrl);
  };

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        void stopScanner();
        onClose();
      }}
      title="말씀카드 QR 찍기"
      subtitle="인쇄된 말씀카드의 QR 코드를 사각형 안에 비춰 주세요."
    >
      <div className="space-y-4">
        {/* 자동 추출 불가 시 안전장치 패널 */}
        {fallbackState ? (
          <div className="rounded-2xl bg-ground border border-line p-4 space-y-3">
            <p className="text-sm font-medium text-primary leading-relaxed break-keep">
              {fallbackState.message}
            </p>
            <div className="space-y-2">
              <a
                href={fallbackState.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-13 rounded-2xl px-4 py-2 text-base font-bold bg-primary text-white inline-flex items-center justify-center gap-1.5 text-center active:scale-[0.97] transition-transform"
              >
                <span>QR 웹페이지 열기 (길게 눌러 이미지 저장)</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
              <Button
                variant="secondary"
                size="primary"
                fullWidth
                onClick={() => {
                  onClose();
                  onPickGallery();
                }}
              >
                <ImageIcon className="w-4 h-4" />
                <span>사진에서 고르기</span>
              </Button>
            </div>
          </div>
        ) : fetching ? (
          <div className="rounded-2xl bg-ground border border-line py-10 px-4 text-center space-y-2.5">
            <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto" />
            <p className="text-sm font-semibold text-primary">
              말씀카드 이미지를 안전하게 가져오는 중입니다…
            </p>
            <p className="text-sm text-sub">
              가져온 말씀카드는 내 스마트폰에만 저장됩니다.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* 카메라 스캐너 영역 */}
            <div className="relative overflow-hidden rounded-2xl bg-ink border border-line aspect-square max-h-[300px] mx-auto flex items-center justify-center">
              <div
                id={`qr-reader-${regionId}`}
                className="w-full h-full [&>video]:object-cover"
              />
              {cameraState === "starting" && (
                <div className="absolute inset-0 bg-ink/80 flex flex-col items-center justify-center gap-2 text-white">
                  <Loader2 className="w-7 h-7 animate-spin text-primary" />
                  <p className="text-sm font-medium">카메라를 켜는 중입니다…</p>
                </div>
              )}
              {cameraState === "error" && (
                <div className="absolute inset-0 bg-ground p-5 flex flex-col items-center justify-center text-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-line text-sub flex items-center justify-center">
                    <Camera className="w-5 h-5" />
                  </div>
                  <p className="text-sm text-sub leading-relaxed">
                    {cameraError}
                  </p>
                  <Button
                    variant="outline"
                    size="secondary"
                    onClick={() => void startScanner()}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>카메라 다시 시도</span>
                  </Button>
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-danger-soft border border-danger-line/40 px-3.5 py-2.5 text-sm text-danger">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        {/* 갤러리 대체 + QR 주소 직접 입력 토글 */}
        <div className="pt-1 border-t border-line space-y-2.5">
          {!fallbackState && (
            <>
              <Button
                variant="secondary"
                size="primary"
                fullWidth
                onClick={() => {
                  void stopScanner();
                  onClose();
                  onTakePhoto();
                }}
              >
                <Camera className="w-4 h-4" />
                <span>QR이 없는 카드 찍기</span>
              </Button>
              <Button
                variant="secondary"
                size="primary"
                fullWidth
                onClick={() => {
                  void stopScanner();
                  onClose();
                  onPickGallery();
                }}
              >
                <ImageIcon className="w-4 h-4" />
                <span>사진에서 고르기 (갤러리)</span>
              </Button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowManualInput((v) => !v)}
            className="w-full py-1.5 text-sm text-sub inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>
              {showManualInput
                ? "QR 주소 직접 입력 닫기"
                : "카메라가 안 될 때 QR 주소 직접 붙여넣기"}
            </span>
          </button>

          {showManualInput && (
            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <input
                type="url"
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder="https://..."
                required
                className="flex-1 min-w-0 h-9 rounded-lg border border-line bg-white px-3 text-sm text-deep focus:outline-none focus:border-primary"
              />
              <Button
                type="submit"
                size="secondary"
                variant="primary"
              >
                가져오기
              </Button>
            </form>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
