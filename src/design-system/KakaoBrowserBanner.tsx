"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, X } from "lucide-react";
import { Button } from "./Button";
import { BottomSheet } from "./BottomSheet";

const DISMISS_KEY = "yoram-kakao-banner-dismissed";

export function KakaoBrowserBanner() {
  const [visible, setVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ua = navigator.userAgent || "";
    const isKakao = /KAKAOTALK/i.test(ua);
    if (!isKakao) return;

    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // ignore
    }

    setIsIOS(/iPhone|iPad|iPod/i.test(ua));
    setVisible(true);
  }, []);

  const handleDismiss = () => {
    setVisible(false);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleOpenExternal = () => {
    if (typeof window === "undefined") return;
    const currentUrl = window.location.href;

    if (isIOS) {
      // iOS는 사파리 열기 안내 시트 표시 (카카오 외부 열기 스킴 보조 제공)
      setIosGuideOpen(true);
      return;
    }

    // 안드로이드: Chrome Intent 스킴으로 외부 브라우저 즉시 실행
    const isHttps = currentUrl.startsWith("https://");
    const scheme = isHttps ? "https" : "http";
    const stripped = currentUrl.replace(/^https?:\/\//i, "");
    const intentUrl = `intent://${stripped}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(currentUrl)};end`;
    window.location.href = intentUrl;
  };

  const handleTryKakaoExternalScheme = () => {
    if (typeof window === "undefined") return;
    window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(window.location.href)}`;
  };

  const handleCopyLink = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignored
    }
  };

  if (!visible) return null;

  return (
    <>
      <div className="bg-amber-50 border-b border-amber-200/80 px-4 py-2.5">
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-amber-950 leading-relaxed">
              말씀카드 보관과 QR 스캔을 위해 외부 브라우저(크롬/사파리)로 열어
              주세요.
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Button
                size="compact"
                variant="primary"
                onClick={handleOpenExternal}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>외부 브라우저로 열기</span>
              </Button>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="배너 닫기"
            className="p-1.5 -mr-1 text-amber-800/70 hover:text-amber-950 rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <BottomSheet
        open={iosGuideOpen}
        onClose={() => setIosGuideOpen(false)}
        title="아이폰 Safari(사파리)로 열기"
        subtitle="카카오톡 안에서는 말씀카드 저장과 QR 카메라가 제한될 수 있어요."
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-teal-50/70 border border-teal-200/70 p-3.5 space-y-2 text-sm text-slate-800">
            <p className="font-semibold text-teal-900">
              방법 1. 바로 Safari로 열기
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              아래 버튼을 누르면 Safari 브라우저로 바로 이동합니다.
            </p>
            <Button
              size="secondary"
              variant="primary"
              fullWidth
              onClick={handleTryKakaoExternalScheme}
            >
              <ExternalLink className="w-4 h-4" />
              <span>Safari로 바로 열기</span>
            </Button>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2 text-xs text-slate-700 leading-relaxed">
            <p className="font-semibold text-slate-900 text-sm">
              방법 2. 우측 하단 메뉴로 열기
            </p>
            <ol className="list-decimal pl-4 space-y-1">
              <li>
                카카오톡 화면 오른쪽 아래의{" "}
                <strong className="text-slate-900">점 세 개(···)</strong> 또는{" "}
                <strong className="text-slate-900">공유 아이콘</strong>을
                눌러주세요.
              </li>
              <li>
                <strong className="text-slate-900">
                  &ldquo;다른 브라우저로 열기&rdquo;
                </strong>{" "}
                또는{" "}
                <strong className="text-slate-900">
                  &ldquo;Safari로 열기&rdquo;
                </strong>
                를 선택해 주세요.
              </li>
            </ol>
          </div>

          <Button
            size="secondary"
            variant="outline"
            fullWidth
            onClick={handleCopyLink}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-teal-700" />
                <span>주소가 복사되었습니다</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>현재 페이지 주소 복사하기</span>
              </>
            )}
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
