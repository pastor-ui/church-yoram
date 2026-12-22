"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Megaphone } from "lucide-react";

export interface NoticeBannerProps {
  text: string;
}

export function NoticeBanner({ text }: NoticeBannerProps) {
  const cleanText = text.trim();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLSpanElement | null>(null);

  const [isOverflowing, setIsOverflowing] = useState(cleanText.length > 25);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const checkOverflow = () => {
      const box = containerRef.current;
      const span = measureRef.current;
      if (!box || !span) return;
      setIsOverflowing(span.scrollWidth > box.clientWidth + 4);
    };

    checkOverflow();

    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(checkOverflow);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [cleanText]);

  if (!cleanText) return null;

  // 어르신도 읽기 편한 느린 흐름 속도 (글자 길이에 비례, 최소 22초)
  const marqueeDurationSec = Math.max(22, Math.round(cleanText.length * 0.45));

  return (
    <button
      type="button"
      onClick={() => setExpanded((v) => !v)}
      aria-expanded={expanded}
      className="w-full text-left rounded-2xl bg-gradient-to-r from-amber-100/90 via-orange-50/90 to-amber-100/80 border border-amber-200/80 px-3.5 py-2.5 shadow-2xs transition-all active:scale-[0.995] cursor-pointer"
    >
      <div className="flex items-start gap-2">
        <span className="w-7 h-7 rounded-lg bg-white/90 text-orange-500 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
          <Megaphone className="w-4 h-4" />
        </span>

        <div className="flex-1 min-w-0">
          {expanded ? (
            <p className="text-sm font-semibold text-amber-950 leading-relaxed whitespace-pre-wrap break-keep">
              {cleanText}
            </p>
          ) : (
            <div
              ref={containerRef}
              className="relative overflow-hidden py-0.5"
              style={
                isOverflowing
                  ? {
                      maskImage:
                        "linear-gradient(to right, transparent, black 12px, black calc(100% - 12px), transparent)",
                      WebkitMaskImage:
                        "linear-gradient(to right, transparent, black 12px, black calc(100% - 12px), transparent)",
                    }
                  : undefined
              }
            >
              {/* 숨김 폭 측정 요소 */}
              <span
                ref={measureRef}
                aria-hidden="true"
                className="invisible absolute whitespace-nowrap text-sm font-semibold pointer-events-none"
              >
                {cleanText}
              </span>

              {isOverflowing ? (
                <div
                  className="yoram-marquee-track text-sm font-semibold text-amber-950"
                  style={
                    {
                      "--marquee-duration": `${marqueeDurationSec}s`,
                    } as React.CSSProperties
                  }
                >
                  <span className="pl-3 pr-10">{cleanText}</span>
                  <span className="pl-3 pr-10" aria-hidden="true">
                    {cleanText}
                  </span>
                </div>
              ) : (
                <p className="text-sm font-semibold text-amber-950 truncate">
                  {cleanText}
                </p>
              )}
            </div>
          )}
        </div>

        {(isOverflowing || expanded) && (
          <span className="shrink-0 inline-flex items-center gap-0.5 text-xs font-bold text-amber-800/85 bg-white/75 rounded-full px-2 py-1 mt-0.5 whitespace-nowrap">
            {expanded ? (
              <>
                <span>접기</span>
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <span>펼침</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </span>
        )}
      </div>
    </button>
  );
}
