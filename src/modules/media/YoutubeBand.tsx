"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Play } from "lucide-react";
import { IconRenderer, WaveTop } from "@/design-system";
import {
  sanitizeExternalUrl,
  type YoramYoutubeChannel,
  type YoramYoutubeLayout,
} from "@/lib/types";
import type { YoutubeVideo } from "@/app/api/youtube/feed/route";
import { getVideoDateLabel } from "./video-date";
import { VideoSheet } from "./VideoSheet";

export interface YoutubeBandProps {
  title: string;
  channels: YoramYoutubeChannel[];
  layout: YoramYoutubeLayout;
}

// 홈으로 돌아올 때 썸네일이 다시 비었다가 채워지지 않도록 마지막 결과를 기억
const videosByKey = new Map<string, Record<string, YoutubeVideo[]>>();

/** 유튜브 띠: 누르면 요람 안에서 최신 영상이 재생됩니다. */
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
    Record<string, YoutubeVideo[]>
  >(() => videosByKey.get(urlsKey) ?? {});
  const [openChannel, setOpenChannel] = useState<YoramYoutubeChannel | null>(
    null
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
            videos?: Record<string, YoutubeVideo[]>;
          } | null
        ) => {
          if (!data?.videos) return;
          videosByKey.set(urlsKey, data.videos);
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
          const latest = videosByUrl[listUrl]?.[0];
          const date = latest ? getVideoDateLabel(latest) : "";
          const isLastAlone =
            columns === 2 &&
            activeChannels.length % 2 === 1 &&
            idx === activeChannels.length - 1;
          const cardClass = [
            "rounded-[18px] bg-white text-deep text-left overflow-hidden active:scale-[0.97] transition-transform",
            isLastAlone ? "col-span-2 grid grid-cols-2 items-center" : "block",
          ].join(" ");

          const content = (
            <>
              <span className="relative block aspect-video bg-sky">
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
              </span>
              <span
                className={`min-h-14 py-2 flex flex-col justify-center ${isCompact ? "px-2" : "px-3"}`}
              >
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
            </>
          );

          return latest ? (
            <button
              key={channel.id}
              type="button"
              onClick={() => setOpenChannel(channel)}
              aria-label={`${channel.title} 최신 영상: ${latest.title}`}
              className={cardClass}
            >
              {content}
            </button>
          ) : (
            // 영상 목록을 받지 못하면 유튜브로 바로 보냅니다
            <a
              key={channel.id}
              href={listUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cardClass}
            >
              {content}
            </a>
          );
        })}
      </div>

      {openChannel && (
        <VideoSheet
          title={openChannel.title || title}
          listUrl={sanitizeExternalUrl(openChannel.url)}
          videos={videosByUrl[sanitizeExternalUrl(openChannel.url)]}
          onClose={() => setOpenChannel(null)}
        />
      )}
    </section>
  );
}
