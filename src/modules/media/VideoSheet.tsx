"use client";

import React, { useRef, useState } from "react";
import { ChevronRight, Play } from "lucide-react";
import { BottomSheet } from "@/design-system";
import type { YoutubeVideo } from "@/app/api/youtube/feed/route";
import { getVideoDateLabel } from "./video-date";

export interface VideoSheetProps {
  title: string;
  /** 채널이나 재생목록 전체를 여는 주소 */
  listUrl: string;
  /** 최근 영상부터 */
  videos: YoutubeVideo[];
  onClose: () => void;
}

/** 요람 안에서 영상을 보는 창: 위에서 재생하고, 아래에서 다른 영상을 고릅니다. */
export function VideoSheet({
  title,
  listUrl,
  videos,
  onClose,
}: VideoSheetProps) {
  const [playing, setPlaying] = useState(videos[0]);
  const topRef = useRef<HTMLDivElement>(null);

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={title}
      footer={
        <a
          href={listUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-13 rounded-2xl bg-ground px-4 text-base font-bold flex items-center justify-center gap-1 active:scale-[0.98] transition-transform"
        >
          유튜브에서 전체 목록 보기
          <ChevronRight className="w-5 h-5" />
        </a>
      }
    >
      <div ref={topRef} />
      <div className="sticky -top-4 z-10 -mx-5 -mt-4 bg-white pb-3">
        {/* 영상을 바꿀 때 key로 새로 만들어야 뒤로 가기 기록이 늘지 않습니다 */}
        <iframe
          key={playing.videoId}
          src={`https://www.youtube-nocookie.com/embed/${playing.videoId}?autoplay=1&playsinline=1&rel=0&hl=ko`}
          title={playing.title}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="block w-full aspect-video bg-ink"
        />
      </div>

      <p className="text-lg font-bold leading-snug wrap-anywhere">
        {playing.title}
      </p>
      <p className="mt-0.5 text-sm text-sub">{getVideoDateLabel(playing)}</p>

      {videos.length > 1 && (
        <>
          <h3 className="mt-5 mb-2 text-base font-bold">최근 영상</h3>
          <ul className="space-y-1.5">
            {videos.map((video) => {
              const isPlaying = video.videoId === playing.videoId;
              return (
                <li key={video.videoId}>
                  <button
                    type="button"
                    onClick={() => {
                      setPlaying(video);
                      topRef.current?.scrollIntoView({ block: "end" });
                    }}
                    aria-current={isPlaying}
                    className={`w-full rounded-[16px] p-2 flex items-center gap-3 text-left active:scale-[0.98] transition-transform ${isPlaying ? "bg-cream text-ink" : "active:bg-ground"}`}
                  >
                    <span className="relative w-28 shrink-0 aspect-video rounded-[10px] overflow-hidden bg-sky">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={video.thumbnailUrl}
                        alt=""
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      {isPlaying && (
                        <span className="absolute inset-0 bg-ink/55 text-white flex items-center justify-center">
                          <Play className="w-5 h-5 fill-white" />
                        </span>
                      )}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="line-clamp-2 text-base font-semibold leading-snug wrap-anywhere">
                        {video.title}
                      </span>
                      <span
                        className={`block text-sm ${isPlaying ? "font-bold" : "text-sub"}`}
                      >
                        {isPlaying ? "지금 보는 영상" : getVideoDateLabel(video)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </BottomSheet>
  );
}
