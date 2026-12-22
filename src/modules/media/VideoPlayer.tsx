"use client";

import React, { useEffect, useRef, useState } from "react";
import { Maximize2, X } from "lucide-react";
import { useBackToClose } from "@/design-system";
import type { YoutubeVideo } from "@/app/api/youtube/feed/route";

/** 화면 방향 고정은 일부 휴대폰(안드로이드)에만 있어서 타입에 빠져 있습니다. */
type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape") => Promise<void>;
};

/**
 * 재생 창과 "화면 가득 보기".
 *
 * 설치한 요람은 세로로 고정되어 있어, 유튜브의 확대 표시를 눌러도 영상이 눕지 않습니다.
 * 그래서 전체 화면이 되면(유튜브의 확대 표시로 켜도) 화면을 가로로 돌립니다.
 * 화면을 돌릴 수 없는 휴대폰(아이폰 등)에서는 영상을 옆으로 눕혀 채웁니다.
 */
export function VideoPlayer({ video }: { video: YoutubeVideo }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [isFull, setIsFull] = useState(false);

  useEffect(() => {
    const handleChange = () => {
      const orientation = window.screen.orientation as
        | LockableOrientation
        | undefined;
      if (document.fullscreenElement) {
        orientation?.lock?.("landscape").catch(() => {
          // 돌릴 수 없으면 아래의 세로 화면용 모양(portrait:)으로 채웁니다
        });
      } else {
        orientation?.unlock?.();
        setIsFull(false);
      }
    };
    document.addEventListener("fullscreenchange", handleChange);
    return () => document.removeEventListener("fullscreenchange", handleChange);
  }, []);

  const enterFull = () => {
    setIsFull(true);
    frameRef.current
      ?.requestFullscreen?.({ navigationUI: "hide" })
      .catch(() => {
        // 전체 화면 기능이 없으면 요람 화면 안에서 가득 채웁니다
      });
  };

  const exitFull = () => {
    setIsFull(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  };

  useBackToClose(isFull, exitFull);

  // 크기를 바꿀 때 영상이 처음부터 다시 나오지 않도록 태그 구조는 그대로 두고 모양만 바꿉니다
  return (
    <>
      <div
        ref={frameRef}
        className={
          isFull ? "fixed inset-0 z-60 bg-black" : "aspect-video bg-ink"
        }
      >
        <div
          className={
            isFull
              ? "absolute flex justify-center landscape:inset-0 portrait:left-1/2 portrait:top-1/2 portrait:w-[100dvh] portrait:h-[100dvw] portrait:-translate-1/2 portrait:rotate-90"
              : "h-full"
          }
        >
          {/* 영상을 바꿀 때 key로 새로 만들어야 뒤로 가기 기록이 늘지 않습니다 */}
          <iframe
            key={video.videoId}
            src={`https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1&playsinline=1&rel=0&hl=ko`}
            title={video.title}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className={
              isFull ? "h-full aspect-video max-w-full" : "block w-full h-full"
            }
          />
          {isFull && (
            <button
              type="button"
              onClick={exitFull}
              aria-label="작은 화면으로"
              className="absolute right-2.5 top-2.5 w-12 h-12 rounded-full bg-white/20 text-white flex items-center justify-center active:bg-white/40"
            >
              <X className="w-7 h-7" />
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={enterFull}
        className="mx-5 mt-3 min-h-12 rounded-2xl bg-primary text-white text-base font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
      >
        <Maximize2 className="w-5 h-5" />
        화면 가득 보기
      </button>
    </>
  );
}
