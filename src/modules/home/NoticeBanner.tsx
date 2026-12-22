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
      className="w-full min-h-12 text-left rounded-2xl bg-cream text-ink px-3.5 py-2 active:brightness-95 cursor-pointer"
    >
      <div className={`flex gap-2.5 ${expanded ? "items-start" : "items-center"}`}>
        <Megaphone className="w-5 h-5 text-sun-deep shrink-0" />

        <div className="flex-1 min-w-0">
          {expanded ? (
            <p className="text-base font-semibold text-ink leading-relaxed whitespace-pre-wrap break-keep">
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
                className="invisible absolute whitespace-nowrap text-base font-semibold pointer-events-none"
              >
                {cleanText}
              </span>

              {isOverflowing ? (
                <div
                  className="yoram-marquee-track text-base font-semibold text-ink"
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
                <p className="text-base font-semibold text-ink truncate">
                  {cleanText}
                </p>
              )}
            </div>
          )}
        </div>

        {(isOverflowing || expanded) && (
          <span className="shrink-0 inline-flex items-center gap-0.5 text-sm font-bold text-sun-deep whitespace-nowrap">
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
