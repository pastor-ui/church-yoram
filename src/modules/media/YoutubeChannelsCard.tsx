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

/**
 * 영상 제목에 포함된 실제 예배/게시 날짜(YYYY.MM.DD, YYYY-MM-DD 등)를 우선 추출하고,
 * 없을 때만 RSS 업로드일(publishedAt)을 MM.DD 형식으로 반환.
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
        return `${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}`;
      }
    }

    const shortMatch = rawTitle.match(
      /(?:^|[\s([\-/|])(2\d)[.\-/](\d{1,2})[.\-/](\d{1,2})(?=$|[\s)\]\-/|.])/
    );
    if (shortMatch) {
      const m = Number(shortMatch[2]);
      const d = Number(shortMatch[3]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return `${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}`;
      }
    }
  }

  return formatUploadMonthDay(publishedAt);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * 화면 표시용 유튜브 제목 정리 헬퍼 (원본 데이터·링크 미변경).
 * 반복되는 대괄호 채널 접두어, 정형 예배/묵상 머리말, 날짜 문자열을 덜어내
 * 실제 설교 제목과 본문이 먼저 보이도록 정리하며, 결과가 너무 짧으면 원제목 유지.
 */
function formatDisplayVideoTitle(
  rawTitle: string,
  channelTitle?: string
): string {
  const original = rawTitle.trim();
  if (!original) return "";

  let text = original;

  // 앞·뒤 구분자/날짜/반복 머리말을 단계적으로 정리
  const leadingDateRe =
    /^(?:\(\s*)?(?:(?:20\d{2}|19\d{2})[.\-/년]\s*\d{1,2}[.\-/월]\s*\d{1,2}\s*일?\.?|2\d[.\-/]\d{1,2}[.\-/]\d{1,2}\.?)(?:\s*\([월화수목금토일](?:요일)?\))?(?:\s*\))?(?:\s*[|/\-—–·:])?\s*/;
  const leadingPrefixRe =
    /^(?:날마다\s*솟는\s*샘물|주일\s*(?:낮|오전|오후|저녁|[1-4]부)?\s*예배|수요\s*(?:낮|저녁)?\s*(?:예배|기도회)|금요\s*(?:기도회|성령집회|철야|예배)|새벽\s*(?:기도회|예배))(?:\s*[|/\-—–·:]\s*|\s+)/;
  const channelPrefixRe =
    channelTitle && channelTitle.trim().length >= 2
      ? new RegExp(
          `^${escapeRegExp(channelTitle.trim())}(?:\\s*특강)?\\s*[|/\\-—–·:]\\s*`
        )
      : null;

  for (let i = 0; i < 6; i++) {
    const prev = text;
    text = text.replace(/^[\s|/\-—–·:,]+/, "");
    text = text.replace(/^\[[^\]]{1,30}\]\s*/, "");
    text = text.replace(leadingDateRe, "");
    text = text.replace(leadingPrefixRe, "");
    if (channelPrefixRe) {
      text = text.replace(channelPrefixRe, "");
    }
    if (text === prev) break;
  }

  // 중간·끝부분에 붙은 날짜 문자열 정리 (성경 장:절 표기에는 영향 없음)
  text = text.replace(
    /\s*(?:[|/\-—–·]\s*)?(?:\(\s*)?(?:20\d{2}|19\d{2})[.\-/년]\s*\d{1,2}[.\-/월]\s*\d{1,2}\s*일?\.?(?:\s*\([월화수목금토일](?:요일)?\))?(?:\s*\))?(?=\s*(?:[|/\-—–·]|$))/g,
    " "
  );
  text = text.replace(/\s*\[[^\]]{1,30}\]\s*$/, "");

  // 남은 앞뒤 구분자 및 중복 공백 정돈
  text = text
    .replace(/^[\s|/\-—–·:,]+/, "")
    .replace(/[\s|/\-—–·:,]+$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return text.length >= 4 ? text : original;
}

// 홈으로 돌아올 때 썸네일이 다시 비었다가 채워지지 않도록 마지막 결과를 기억
const latestVideosByKey = new Map<
  string,
  Record<string, YoutubeLatestVideo | null>
>();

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
    // auto: 1개는 1열, 2개 이상(특히 3~4개 코너)은 썸네일이 선명한 2열 격자
    gridClass = count <= 1 ? "grid-cols-1" : "grid-cols-2";
  }

  const isRowCompact = layout === "row" && count >= 3;
  const isTwoColGrid =
    (layout === "grid2" || layout === "auto") && count >= 2;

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
        <div
          className={`grid ${isRowCompact ? "gap-1.5" : "gap-2.5"} ${gridClass}`}
        >
          {activeChannels.map((channel, idx) => {
            const listUrl = sanitizeExternalUrl(channel.url);
            const latest = videosByUrl[listUrl] ?? null;
            const dateLabel = latest
              ? extractDisplayDate(latest.title, latest.publishedAt)
              : "";
            const displayTitle = latest
              ? formatDisplayVideoTitle(latest.title, channel.title) ||
                channel.subtitle ||
                channel.title
              : "";
            const isWideHorizontal =
              isTwoColGrid && count >= 3 && count % 2 === 1 && idx === count - 1;

            if (isWideHorizontal) {
              return (
                <div
                  key={channel.id}
                  className="col-span-2 rounded-2xl bg-white/95 border border-rose-200/55 shadow-2xs overflow-hidden min-w-0"
                >
                  {latest ? (
                    <div className="p-2.5 flex items-stretch gap-3 min-w-0">
                      <a
                        href={latest.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group w-[44%] shrink-0 self-center"
                      >
                        <div className="relative aspect-video w-full rounded-xl bg-rose-50/70 overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={latest.thumbnailUrl}
                            alt={displayTitle || channel.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/60 text-white shadow-xs flex items-center justify-center"
                          >
                            <Play className="w-3 h-3 fill-white ml-0.5" />
                          </span>
                        </div>
                      </a>

                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5 py-0.5">
                        <a
                          href={latest.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group block min-w-0"
                        >
                          <div className="flex items-center justify-between gap-1.5 min-w-0">
                            <span className="text-xs font-bold text-rose-600 truncate leading-tight">
                              {channel.title || "유튜브"}
                            </span>
                            {dateLabel && (
                              <span className="text-xs font-medium text-slate-400 tabular-nums shrink-0 leading-tight">
                                {dateLabel}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm font-bold text-slate-800 group-hover:text-rose-700 line-clamp-2 leading-snug break-keep">
                            {displayTitle}
                          </p>
                        </a>

                        <a
                          href={listUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-end gap-0.5 text-xs font-semibold text-rose-600 hover:text-rose-700 transition-colors self-end"
                        >
                          <span>전체 목록</span>
                          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 flex items-center justify-between gap-3 min-w-0">
                      <a
                        href={listUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-center gap-2.5 flex-1 min-w-0"
                      >
                        <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                          {channel.icon && channel.icon !== "youtube" ? (
                            <IconRenderer
                              name={channel.icon}
                              className="w-4 h-4"
                            />
                          ) : (
                            <Play className="w-4 h-4 fill-rose-500/20" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 group-hover:text-rose-700 truncate">
                            {channel.title || "유튜브 채널"}
                          </p>
                          {channel.subtitle && (
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {channel.subtitle}
                            </p>
                          )}
                        </div>
                      </a>
                      <a
                        href={listUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 inline-flex items-center gap-0.5 text-xs font-semibold text-rose-600 hover:text-rose-700 whitespace-nowrap"
                      >
                        <span>전체 목록</span>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </div>
                  )}
                </div>
              );
            }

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
                    {/* 16:9 썸네일: 얼굴·글자를 가리지 않도록 우측 하단 작은 재생 아이콘만 배치 */}
                    <div className="relative aspect-video w-full bg-rose-50/70 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={latest.thumbnailUrl}
                        alt={displayTitle || channel.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                      <span
                        aria-hidden="true"
                        className={
                          isRowCompact
                            ? "absolute bottom-1 right-1 w-5 h-5 rounded-full bg-slate-900/60 text-white shadow-xs flex items-center justify-center"
                            : "absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/60 text-white shadow-xs flex items-center justify-center"
                        }
                      >
                        <Play
                          className={
                            isRowCompact
                              ? "w-2.5 h-2.5 fill-white ml-0.5"
                              : "w-3 h-3 fill-white ml-0.5"
                          }
                        />
                      </span>
                    </div>

                    {/* 썸네일 아래 텍스트 영역: 1줄(채널명 + 날짜) / 2~3줄(정리된 설교 제목) */}
                    <div
                      className={
                        isRowCompact
                          ? "px-1.5 pt-1.5 pb-1.5"
                          : "px-2.5 pt-2 pb-2"
                      }
                    >
                      <div className="flex items-center justify-between gap-1 min-w-0">
                        <span className="text-xs font-bold text-rose-600 truncate leading-tight">
                          {channel.title || "유튜브"}
                        </span>
                        {dateLabel && (
                          <span className="text-xs font-medium text-slate-400 tabular-nums shrink-0 leading-tight">
                            {dateLabel}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-bold text-slate-800 group-hover:text-rose-700 line-clamp-2 leading-snug break-keep">
                        {displayTitle}
                      </p>
                    </div>
                  </a>
                ) : (
                  /* RSS 미수신 시 깔끔한 기본 링크 카드 폴백 */
                  <a
                    href={listUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group flex-1 flex flex-col justify-between gap-2 min-w-0 hover:bg-rose-50/40 transition-colors ${
                      isRowCompact ? "p-2" : "p-3"
                    }`}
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
                  className={
                    isRowCompact
                      ? "px-1.5 py-1.5 border-t border-rose-100/80 bg-rose-50/35 hover:bg-rose-50 text-xs font-semibold text-rose-700 flex items-center justify-between gap-0.5 transition-colors"
                      : "px-2.5 py-1.5 border-t border-rose-100/80 bg-rose-50/35 hover:bg-rose-50 text-xs font-semibold text-rose-700 flex items-center justify-between gap-1 transition-colors"
                  }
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
