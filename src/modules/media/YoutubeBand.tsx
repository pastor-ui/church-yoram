"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ChevronRight, Play } from "lucide-react";
import { IconRenderer, WaveTop } from "@/design-system";
import {
  sanitizeExternalUrl,
  type YoramYoutubeChannel,
  type YoramYoutubeLayout,
} from "@/lib/types";
import type { YoutubeLatestVideo } from "@/app/api/youtube/feed/route";

export interface YoutubeBandProps {
  title: string;
  channels: YoramYoutubeChannel[];
  layout: YoramYoutubeLayout;
}

function formatUploadMonthDay(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/**
 * 영상 제목에 포함된 실제 예배/게시 날짜(YYYY.MM.DD, YYYY-MM-DD 등)를 우선 추출하고,
 * 없을 때만 RSS 업로드일(publishedAt)을 반환.
 */
function extractDisplayDate(rawTitle: string, publishedAt: string): string {
  if (rawTitle) {
    const fullMatch = rawTitle.match(
      /(?:20\d{2}|19\d{2})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})/
    );
    if (fullMatch) {
      const m = Number(fullMatch[1]);
      const d = Number(fullMatch[2]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return `${m}월 ${d}일`;
      }
    }

    const shortMatch = rawTitle.match(
      /(?:^|[\s([\-/|])(2\d)[.\-/](\d{1,2})[.\-/](\d{1,2})(?=$|[\s)\]\-/|.])/
    );
    if (shortMatch) {
      const m = Number(shortMatch[2]);
      const d = Number(shortMatch[3]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return `${m}월 ${d}일`;
      }
    }
  }

  return formatUploadMonthDay(publishedAt);
}

// 홈으로 돌아올 때 썸네일이 다시 비었다가 채워지지 않도록 마지막 결과를 기억
const latestVideosByKey = new Map<
  string,
  Record<string, YoutubeLatestVideo | null>
>();

/** 유튜브 띠: 사진을 누르면 최신 영상, 이름을 누르면 전체 목록이 열립니다. */
export function YoutubeBand({ title, channels, layout }: YoutubeBandProps) {
  const activeChannels = useMemo(
    () =>
      channels
        .filter((ch) => ch.enabled && sanitizeExternalUrl(ch.url) !== "")
        .sort((a, b) => a.sort_order - b.sort_order),
    [channels]
  );

  const urlsKey = useMemo(
    () => activeChannels.map((c) => sanitizeExternalUrl(c.url)).join("|"),
    [activeChannels]
  );

  const [videosByUrl, setVideosByUrl] = useState<
    Record<string, YoutubeLatestVideo | null>
  >(() => latestVideosByKey.get(urlsKey) ?? {});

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
          if (!data?.videos) return;
          latestVideosByKey.set(urlsKey, data.videos);
          if (!cancelled) setVideosByUrl(data.videos);
        }
      )
      .catch(() => {
        // 피드 실패 시 기본 링크 카드로 조용히 폴백
      });

    return () => {
      cancelled = true;
    };
  }, [urlsKey]);

  if (activeChannels.length === 0) return null;

  const isCompact = layout === "row" && activeChannels.length === 3;
  const columns = activeChannels.length === 1 ? 1 : isCompact ? 3 : 2;

  return (
    <section
      aria-label={title}
      className="relative mt-16 bg-water text-white px-4 pt-3 pb-7"
    >
      <WaveTop
        className="absolute inset-x-0 -top-[39px] text-water"
        backColor="var(--color-water-light)"
      />
      <h2 className="text-xl font-bold">{title}</h2>
      <div
        className="mt-2.5 grid gap-2.5"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {activeChannels.map((channel, idx) => {
          const listUrl = sanitizeExternalUrl(channel.url);
          const latest = videosByUrl[listUrl] ?? null;
          const date = latest
            ? extractDisplayDate(latest.title, latest.publishedAt)
            : "";
          const isLastAlone =
            columns === 2 &&
            activeChannels.length % 2 === 1 &&
            idx === activeChannels.length - 1;

          return (
            <div
              key={channel.id}
              className={[
                "rounded-[18px] bg-white text-deep overflow-hidden",
                isLastAlone ? "col-span-2 grid grid-cols-2 items-center" : "",
              ].join(" ")}
            >
              <a
                href={latest?.videoUrl ?? listUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={
                  latest
                    ? `${channel.title} 최신 영상: ${latest.title}`
                    : channel.title
                }
                className="relative block aspect-video bg-sky active:brightness-90"
              >
                {latest ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={latest.thumbnailUrl}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-primary">
                    <IconRenderer
                      name={channel.icon || "youtube"}
                      className="w-8 h-8"
                    />
                  </span>
                )}
                <span className="absolute right-2 bottom-2 w-7 h-7 rounded-full bg-ink/80 text-white flex items-center justify-center">
                  <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                </span>
              </a>
              <a
                href={listUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${channel.title} 전체 목록`}
                className={`min-h-14 py-2 flex items-center gap-0.5 active:bg-ground ${isCompact ? "px-2" : "pl-3 pr-1.5"}`}
              >
                <span className="flex-1 min-w-0">
                  <span
                    className={`block font-bold leading-snug ${isCompact ? "text-sm wrap-anywhere" : "text-base"}`}
                  >
                    {channel.title || "유튜브"}
                  </span>
                  {(date || channel.subtitle) && (
                    <span className="block text-sm text-sub leading-snug">
                      {date || channel.subtitle}
                    </span>
                  )}
                </span>
                {!isCompact && (
                  <ChevronRight className="w-5 h-5 text-sub shrink-0" />
                )}
              </a>
            </div>
          );
        })}
      </div>
    </section>
  );
}
