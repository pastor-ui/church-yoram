"use client";

import React from "react";
import { ExternalLink, Play, Youtube } from "lucide-react";
import { Badge, Card, IconRenderer } from "@/design-system";
import {
  sanitizeExternalUrl,
  type YoramYoutubeChannel,
  type YoramYoutubeLayout,
} from "@/lib/types";

export interface YoutubeChannelsCardProps {
  title?: string;
  subtitle?: string;
  channels: YoramYoutubeChannel[];
  layout: YoramYoutubeLayout;
}

export function YoutubeChannelsCard({
  title = "유튜브 채널",
  subtitle = "예배 실황과 설교 다시보기",
  channels,
  layout,
}: YoutubeChannelsCardProps) {
  const activeChannels = channels
    .filter((ch) => ch.enabled && sanitizeExternalUrl(ch.url) !== "")
    .sort((a, b) => a.sort_order - b.sort_order);

  const count = activeChannels.length;

  // 레이아웃 모드별 격자 클래스 결정 (360px~430px 모바일 글자 꺾임 방지)
  let gridClass = "grid-cols-2";
  if (layout === "row") {
    if (count === 1) gridClass = "grid-cols-1";
    else if (count === 2) gridClass = "grid-cols-2";
    else if (count === 3) gridClass = "grid-cols-3";
    else gridClass = "grid-cols-4";
  } else if (layout === "grid2") {
    gridClass = count === 1 ? "grid-cols-1" : "grid-cols-2";
  } else {
    // auto: 3개 이하는 1줄, 4개 이상은 380px 미만에서 2열로 자동 전환
    if (count <= 1) gridClass = "grid-cols-1";
    else if (count === 2) gridClass = "grid-cols-2";
    else if (count === 3) gridClass = "grid-cols-3";
    else if (count === 4) gridClass = "grid-cols-2 min-[380px]:grid-cols-4";
    else gridClass = "grid-cols-2";
  }

  const isCompactRow =
    (layout === "row" && count >= 3) ||
    (layout === "auto" && count === 3) ||
    (layout === "auto" && count === 4);

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-700 border border-rose-200/70 flex items-center justify-center shrink-0">
            <Youtube className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 leading-tight truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {count > 0 && <Badge tone="rose">{count}개 채널</Badge>}
      </div>

      {count === 0 ? (
        <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 px-3.5 py-4 text-center">
          <p className="text-xs text-slate-500 leading-relaxed">
            등록된 유튜브 채널이 없습니다.
            <br />
            교회 설정 &gt; 요람 앱 관리에서 채널을 추가하면 바로 표시됩니다.
          </p>
        </div>
      ) : (
        <div className={`grid gap-2 ${gridClass}`}>
          {activeChannels.map((channel) => {
            const safeUrl = sanitizeExternalUrl(channel.url);
            return (
              <a
                key={channel.id}
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={[
                  "group rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-rose-50/60 hover:border-rose-200/90 transition-colors active:scale-[0.99]",
                  isCompactRow
                    ? "flex flex-col items-center justify-center text-center px-2 py-2.5 gap-1.5 min-w-0"
                    : "flex items-center justify-between gap-2 px-3 py-2.5 min-w-0",
                ].join(" ")}
              >
                <div
                  className={
                    isCompactRow
                      ? "flex flex-col items-center gap-1 min-w-0 w-full"
                      : "flex items-center gap-2 min-w-0 flex-1"
                  }
                >
                  <span className="w-7 h-7 rounded-lg bg-white border border-rose-200/60 text-rose-700 flex items-center justify-center shrink-0 shadow-2xs">
                    {channel.icon && channel.icon !== "youtube" ? (
                      <IconRenderer name={channel.icon} className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-rose-600/20" />
                    )}
                  </span>
                  <div className="min-w-0 w-full">
                    <p
                      className={[
                        "font-semibold text-slate-800 group-hover:text-rose-800 truncate",
                        isCompactRow ? "text-xs" : "text-xs",
                      ].join(" ")}
                    >
                      {channel.title || "유튜브 채널"}
                    </p>
                    {!isCompactRow && channel.subtitle && (
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {channel.subtitle}
                      </p>
                    )}
                  </div>
                </div>
                {!isCompactRow && (
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-600 shrink-0" />
                )}
              </a>
            );
          })}
        </div>
      )}
    </Card>
  );
}
