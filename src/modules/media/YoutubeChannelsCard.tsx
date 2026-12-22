"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ChevronRight, ExternalLink, Play, Youtube } from "lucide-react";
import { Card, IconRenderer } from "@/design-system";
import {
  sanitizeExternalUrl,
  type YoramYoutubeChannel,
  type YoramYoutubeLayout,
} from "@/lib/types";
import type { YoutubeLatestVideo } from "@/app/api/youtube/feed/route";

export interface YoutubeChannelsCardProps {
  title?: string;
  subtitle?: string;
  channels: YoramYoutubeChannel[];
  layout: YoramYoutubeLayout;
}

function formatUploadMonthDay(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${mm}.${dd}`;
}

export function YoutubeChannelsCard({
  title = "유튜브 채널",
  subtitle = "예배 실황과 최신 설교 영상",
  channels,
  layout,
}: YoutubeChannelsCardProps) {
  const activeChannels = useMemo(
    () =>
      channels
        .filter((ch) => ch.enabled && sanitizeExternalUrl(ch.url) !== "")
        .sort((a, b) => a.sort_order - b.sort_order),
    [channels]
  );

  const [videosByUrl, setVideosByUrl] = useState<
    Record<string, YoutubeLatestVideo | null>
  >({});

  const urlsKey = useMemo(
    () => activeChannels.map((c) => sanitizeExternalUrl(c.url)).join("|"),
    [activeChannels]
  );

  useEffect(() => {
    if (!urlsKey) return;
    let cancelled = false;
    const urls = urlsKey.split("|").filter(Boolean);

    void fetch("/api/youtube/feed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ urls }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            ok?: boolean;
            videos?: Record<string, YoutubeLatestVideo | null>;
          } | null
        ) => {
          if (!cancelled && data?.videos) {
            setVideosByUrl(data.videos);
          }
        }
      )
      .catch(() => {
        // 피드 실패 시 기본 링크 카드로 조용히 폴백
      });

    return () => {
      cancelled = true;
    };
  }, [urlsKey]);

  const count = activeChannels.length;

  // 썸네일 가독성을 살린 유연 배치 (4개 코너일 때 auto는 깔끔한 2열 격자)
  let gridClass = "grid-cols-2";
  if (layout === "row") {
    if (count === 1) gridClass = "grid-cols-1";
    else if (count === 2) gridClass = "grid-cols-2";
    else if (count === 3) gridClass = "grid-cols-3";
    else gridClass = "grid-cols-2 min-[420px]:grid-cols-4";
  } else if (layout === "grid2") {
    gridClass = count === 1 ? "grid-cols-1" : "grid-cols-2";
  } else {
    // auto: 1개는 1열, 2개 이상(특히 4개 코너)은 썸네일이 선명한 2열 격자
    gridClass = count <= 1 ? "grid-cols-1" : "grid-cols-2";
  }

  return (
    <Card pastel="coral" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-white text-rose-500 shadow-2xs flex items-center justify-center shrink-0">
            <Youtube className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 leading-tight truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-600 mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>
      </div>

      {count === 0 ? (
        <div className="rounded-xl bg-white/80 border border-dashed border-rose-200 px-3.5 py-4 text-center">
          <p className="text-xs text-slate-600 leading-relaxed">
            등록된 유튜브 채널이 없습니다.
            <br />
            교회 설정 &gt; 요람 앱 관리에서 채널을 추가하면 최신 영상이 자동
            표시됩니다.
          </p>
        </div>
      ) : (
        <div className={`grid gap-2.5 ${gridClass}`}>
          {activeChannels.map((channel) => {
            const listUrl = sanitizeExternalUrl(channel.url);
            const latest = videosByUrl[listUrl] ?? null;
            const dateLabel = latest
              ? formatUploadMonthDay(latest.publishedAt)
              : "";

            return (
              <div
                key={channel.id}
                className="rounded-2xl bg-white/95 border border-rose-200/55 shadow-2xs overflow-hidden flex flex-col justify-between min-w-0"
              >
                {latest ? (
                  <a
                    href={latest.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block flex-1 min-w-0"
                  >
                    {/* 16:9 썸네일 + 중앙 재생 아이콘 + 코너명 배지 + 업로드 날짜 */}
                    <div className="relative aspect-video w-full bg-rose-100/60 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={latest.thumbnailUrl}
                        alt={latest.title || channel.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                      <div className="absolute inset-0 bg-slate-900/15 flex items-center justify-center">
                        <span className="w-9 h-9 rounded-full bg-rose-500/90 text-white shadow-sm flex items-center justify-center">
                          <Play className="w-4 h-4 fill-white ml-0.5" />
                        </span>
                      </div>

                      <span className="absolute top-1.5 left-1.5 max-w-[78%] truncate rounded-full bg-white/92 px-2 py-0.5 text-xs font-bold text-rose-700 shadow-2xs">
                        {channel.title || "유튜브"}
                      </span>

                      {dateLabel && (
                        <span className="absolute bottom-1.5 right-1.5 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums leading-none">
                          {dateLabel}
                        </span>
                      )}
                    </div>

                    <div className="px-2.5 pt-2 pb-1.5">
                      <p className="text-xs font-bold text-slate-800 group-hover:text-rose-700 line-clamp-2 leading-snug break-keep">
                        {latest.title || channel.subtitle || channel.title}
                      </p>
                    </div>
                  </a>
                ) : (
                  /* RSS 미수신 시 깔끔한 기본 링크 카드 폴백 */
                  <a
                    href={listUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group p-3 flex-1 flex flex-col justify-between gap-2 min-w-0 hover:bg-rose-50/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                        {channel.icon && channel.icon !== "youtube" ? (
                          <IconRenderer
                            name={channel.icon}
                            className="w-4 h-4"
                          />
                        ) : (
                          <Play className="w-4 h-4 fill-rose-500/20" />
                        )}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-500 shrink-0" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 group-hover:text-rose-700 truncate">
                        {channel.title || "유튜브 채널"}
                      </p>
                      {channel.subtitle && (
                        <p className="text-xs text-slate-500 line-clamp-2 mt-0.5 leading-snug">
                          {channel.subtitle}
                        </p>
                      )}
                    </div>
                  </a>
                )}

                {/* 전체 목록 바로가기 하단 바 */}
                <a
                  href={listUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 border-t border-rose-100/80 bg-rose-50/35 hover:bg-rose-50 text-xs font-semibold text-rose-700 flex items-center justify-between gap-1 transition-colors"
                >
                  <span className="truncate">전체 목록</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
