"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  ExternalLink,
  Globe,
  Landmark,
  Settings,
} from "lucide-react";
import {
  AppShell,
  Badge,
  BottomSheet,
  Card,
  CUSTOM_CARD_PASTEL_CYCLE,
  IconRenderer,
  LinkPending,
  PASTEL_CARD_CLASSES,
} from "@/design-system";
import {
  BUILTIN_CARD_KEYS,
  sanitizeExternalUrl,
  type YoramBootstrapData,
  type YoramCard,
} from "@/lib/types";
import { useFreshConfig } from "@/lib/use-fresh-config";
import { VerseHeroCard } from "@/modules/verse-card";
import { YoutubeChannelsCard } from "@/modules/media";
import { OfferingInfoSheet } from "@/modules/offering-info";
import { BirthdaysCompactCard } from "@/modules/directory";
import { NoticeBanner } from "./NoticeBanner";

export interface HomeViewProps {
  data: YoramBootstrapData;
}

function getDynamicGroupCareTitle(card: YoramCard, groupLabel: string): string {
  const raw = card.title.trim();
  if (!raw) return `${groupLabel} 돌봄·출석체크`;
  if (groupLabel && groupLabel !== "목장" && raw.includes("목장")) {
    return raw.replace(/목장/g, groupLabel);
  }
  return raw;
}

export function HomeView({ data }: HomeViewProps) {
  const { churchName, groupLabel, settings, cards, isFallback } =
    useFreshConfig(data);
  const [offeringOpen, setOfferingOpen] = useState(false);
  const [homepageEmptyOpen, setHomepageEmptyOpen] = useState(false);

  if (!settings.enabled) {
    return (
      <AppShell isHome churchName={churchName}>
        <Card pastel="cream" className="py-12 text-center space-y-2.5 mt-4">
          <h1 className="text-lg font-bold text-slate-900">
            모바일 요람 서비스 준비 중입니다
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            현재 교회 관리자가 요람 서비스를 잠시 정비하고 있습니다.
            <br />
            잠시 후 다시 방문해 주세요.
          </p>
        </Card>
      </AppShell>
    );
  }

  const enabledCards = cards
    .filter((c) => c.enabled)
    .sort((a, b) => a.sort_order - b.sort_order);

  const cardByKey = new Map<string, YoramCard>();
  for (const c of enabledCards) {
    cardByKey.set(c.card_key, c);
  }

  const customCards = enabledCards.filter(
    (c) => !BUILTIN_CARD_KEYS.has(c.card_key)
  );

  const verseCard = cardByKey.get("verse_card");
  const directoryCard = cardByKey.get("directory");
  const bibleCard = cardByKey.get("bible_check");
  const youtubeCard = cardByKey.get("youtube");
  const bulletinCard = cardByKey.get("bulletin");
  const prayerCard = cardByKey.get("prayer");
  const birthdaysCard = cardByKey.get("birthdays");
  const groupCareCard = cardByKey.get("group_care");
  const homepageCard = cardByKey.get("homepage");
  const offeringCard = cardByKey.get("offering");

  const showNotice =
    settings.notice_banner_enabled && settings.notice_banner_text.trim() !== "";

  const homepageUrl = sanitizeExternalUrl(
    homepageCard?.link_url || settings.homepage_url
  );

  const row2Cards = [directoryCard, bibleCard].filter(Boolean) as YoramCard[];
  const row4Cards = [bulletinCard, prayerCard].filter(Boolean) as YoramCard[];
  const row7Count = (homepageCard ? 1 : 0) + (offeringCard ? 1 : 0);

  return (
    <AppShell isHome churchName={churchName}>
      <div className="space-y-3.5">
        {/* 상단 1줄 주간 공지 띠배너 (느린 흐름 + 터치 펼침) */}
        {showNotice && <NoticeBanner text={settings.notice_banner_text} />}

        {/* 1단: 올 한해의 말씀 (아침 햇살 레몬·살구 크림 대표 카드) */}
        {verseCard && (
          <VerseHeroCard
            title={verseCard.title}
            subtitle={verseCard.subtitle}
          />
        )}

        {/* 2단: 교인 요람(리프 민트) / 성경읽기 체크(스카이 블루) */}
        {row2Cards.length > 0 && (
          <div
            className={
              row2Cards.length === 2
                ? "grid grid-cols-2 gap-2.5"
                : "grid grid-cols-1"
            }
          >
            {directoryCard && (
              <Link href="/directory" className="block min-w-0">
                <Card
                  pastel="mint"
                  interactive
                  className="h-full flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="w-10 h-10 rounded-xl bg-white text-emerald-600 shadow-2xs flex items-center justify-center shrink-0">
                      <IconRenderer
                        name={directoryCard.icon || "users"}
                        className="w-5 h-5"
                      />
                    </span>
                    <LinkPending className="w-4 h-4 text-emerald-600/70 shrink-0">
                      <ChevronRight className="w-4 h-4 text-emerald-600/70 shrink-0" />
                    </LinkPending>
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-slate-900 leading-snug break-keep">
                      {directoryCard.title}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-snug break-keep">
                      {directoryCard.subtitle || "성도 연락처와 소속 확인"}
                    </p>
                  </div>
                </Card>
              </Link>
            )}

            {bibleCard && (
              <Link href="/bible" className="block min-w-0">
                <Card
                  pastel="sky"
                  interactive
                  className="h-full flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="w-10 h-10 rounded-xl bg-white text-sky-600 shadow-2xs flex items-center justify-center shrink-0">
                      <IconRenderer
                        name={bibleCard.icon || "book-check"}
                        className="w-5 h-5"
                      />
                    </span>
                    <LinkPending className="w-4 h-4 text-sky-600/70 shrink-0">
                      <ChevronRight className="w-4 h-4 text-sky-600/70 shrink-0" />
                    </LinkPending>
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-slate-900 leading-snug break-keep">
                      {bibleCard.title}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-snug break-keep">
                      {bibleCard.subtitle || "매일 말씀 읽기와 1독 진도"}
                    </p>
                  </div>
                </Card>
              </Link>
            )}
          </div>
        )}

        {/* 3단: 유튜브 채널 (피치 코랄 + RSS 최신 영상 썸네일 자동 표시) */}
        {youtubeCard && (
          <YoutubeChannelsCard
            title={youtubeCard.title}
            subtitle={youtubeCard.subtitle}
            channels={settings.youtube_channels}
            layout={settings.youtube_layout}
          />
        )}

        {/* 4단: 이번주 주보(소프트 라벤더) / 실시간 기도요청(애프리콧 오렌지) */}
        {row4Cards.length > 0 && (
          <div
            className={
              row4Cards.length === 2
                ? "grid grid-cols-2 gap-2.5"
                : "grid grid-cols-1"
            }
          >
            {bulletinCard && (
              <Link href="/bulletin" className="block min-w-0">
                <Card
                  pastel="lavender"
                  interactive
                  className="h-full flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="w-10 h-10 rounded-xl bg-white text-violet-600 shadow-2xs flex items-center justify-center shrink-0">
                      <IconRenderer
                        name={bulletinCard.icon || "file-text"}
                        className="w-5 h-5"
                      />
                    </span>
                    <LinkPending className="w-4 h-4 text-violet-600/70 shrink-0">
                      <ChevronRight className="w-4 h-4 text-violet-600/70 shrink-0" />
                    </LinkPending>
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-slate-900 leading-snug break-keep">
                      {bulletinCard.title}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-snug break-keep">
                      {bulletinCard.subtitle || "주일 예배 순서와 교회 소식"}
                    </p>
                  </div>
                </Card>
              </Link>
            )}

            {prayerCard && (
              <Link href="/prayer" className="block min-w-0">
                <Card
                  pastel="apricot"
                  interactive
                  className="h-full flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="w-10 h-10 rounded-xl bg-white text-orange-500 shadow-2xs flex items-center justify-center shrink-0">
                      <IconRenderer
                        name={prayerCard.icon || "heart-handshake"}
                        className="w-5 h-5"
                      />
                    </span>
                    <LinkPending className="w-4 h-4 text-orange-500/70 shrink-0">
                      <Badge tone="whiteSoft">인증</Badge>
                    </LinkPending>
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-slate-900 leading-snug break-keep">
                      {prayerCard.title}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-snug break-keep">
                      {prayerCard.subtitle || "목사님과 리더에게 기도 부탁"}
                    </p>
                  </div>
                </Card>
              </Link>
            )}
          </div>
        )}

        {/* 5단: 이번 달 생일 성도 (블라썸 핑크 + 3~4명 1줄 컴팩트 칩) */}
        {birthdaysCard && (
          <BirthdaysCompactCard
            title={birthdaysCard.title}
            subtitle={birthdaysCard.subtitle}
            groupLabel={groupLabel}
          />
        )}

        {/* 6단: 소그룹 돌봄 · 출석체크 (아쿠아 민트 + 은은한 리더 알약 배지) */}
        {groupCareCard && (
          <Link href="/group-care" className="block">
            <Card
              pastel="aqua"
              interactive
              className="flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-white text-cyan-600 shadow-2xs flex items-center justify-center shrink-0">
                  <IconRenderer
                    name={groupCareCard.icon || "clipboard-check"}
                    className="w-5 h-5"
                  />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-base font-bold text-slate-900 break-keep">
                      {getDynamicGroupCareTitle(groupCareCard, groupLabel)}
                    </h2>
                    <Badge tone="whiteSoft">리더</Badge>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 truncate">
                    {groupCareCard.subtitle || "리더 전용 출석·돌봄 관리"}
                  </p>
                </div>
              </div>
              <LinkPending className="w-4 h-4 text-cyan-700/70 shrink-0">
                <ChevronRight className="w-4 h-4 text-cyan-700/70 shrink-0" />
              </LinkPending>
            </Card>
          </Link>
        )}

        {/* 커스텀 외부 링크 카드 (멀티 파스텔 자동 순환 배정) */}
        {customCards.length > 0 && (
          <div className="space-y-2.5">
            {customCards.map((card, idx) => {
              const safeUrl = sanitizeExternalUrl(card.link_url);
              if (!safeUrl) return null;
              const pastelTheme =
                CUSTOM_CARD_PASTEL_CYCLE[idx % CUSTOM_CARD_PASTEL_CYCLE.length];
              const themeStyle = PASTEL_CARD_CLASSES[pastelTheme];

              return (
                <a
                  key={card.id}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block"
                >
                  <Card
                    pastel={pastelTheme}
                    interactive
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${themeStyle.iconBox}`}
                      >
                        <IconRenderer
                          name={card.icon || "sparkles"}
                          className="w-5 h-5"
                        />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-slate-900 truncate">
                          {card.title}
                        </h2>
                        {card.subtitle && (
                          <p className="text-xs text-slate-600 truncate mt-0.5">
                            {card.subtitle}
                          </p>
                        )}
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-slate-500 shrink-0" />
                  </Card>
                </a>
              );
            })}
          </div>
        )}

        {/* 7단: 홈페이지 / 헌금 계좌 (웜 화이트 슬림 2열 바 + 파스텔 원형 아이콘) */}
        {row7Count > 0 && (
          <div
            className={
              row7Count === 2 ? "grid grid-cols-2 gap-2.5" : "grid grid-cols-1"
            }
          >
            {homepageCard &&
              (homepageUrl ? (
                <a
                  href={homepageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block min-w-0"
                >
                  <Card
                    slim
                    interactive
                    className="flex items-center justify-between gap-2 min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                        <Globe className="w-4 h-4" />
                      </span>
                      <span className="text-sm font-bold text-slate-800 truncate">
                        {homepageCard.title || "홈페이지"}
                      </span>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Card>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setHomepageEmptyOpen(true)}
                  className="text-left min-w-0"
                >
                  <Card
                    slim
                    interactive
                    className="flex items-center justify-between gap-2 min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                        <Globe className="w-4 h-4" />
                      </span>
                      <span className="text-sm font-bold text-slate-800 truncate">
                        {homepageCard.title || "홈페이지"}
                      </span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Card>
                </button>
              ))}

            {offeringCard && (
              <button
                type="button"
                onClick={() => setOfferingOpen(true)}
                className="text-left min-w-0"
              >
                <Card
                  slim
                  interactive
                  className="flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <Landmark className="w-4 h-4" />
                    </span>
                    <span className="text-sm font-bold text-slate-800 truncate">
                      {offeringCard.title || "헌금 계좌"}
                    </span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </Card>
              </button>
            )}
          </div>
        )}

        {/* 8단: 앱 설정 (웜 화이트 슬림 바) */}
        <Link href="/settings" className="block">
          <Card
            slim
            interactive
            className="flex items-center justify-between gap-2 text-slate-700"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                <Settings className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-slate-700 truncate">
                앱 설정 · 글자 크기 · 홈 화면 설치
              </span>
            </div>
            <LinkPending className="w-4 h-4 text-slate-400 shrink-0">
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </LinkPending>
          </Card>
        </Link>

        {isFallback && (
          <p className="text-xs text-slate-400 text-center pt-1">
            미리보기 모드 · Supabase 연결 시 교회 정보가 자동 반영됩니다
          </p>
        )}
      </div>

      {/* 헌금 계좌 안내 바텀시트 */}
      <OfferingInfoSheet
        open={offeringOpen}
        onClose={() => setOfferingOpen(false)}
        bankName={settings.offering_bank_name}
        accountNumber={settings.offering_account_number}
        accountHolder={settings.offering_account_holder}
        note={settings.offering_note}
      />

      {/* 홈페이지 미등록 안내 바텀시트 */}
      <BottomSheet
        open={homepageEmptyOpen}
        onClose={() => setHomepageEmptyOpen(false)}
        title="교회 홈페이지 안내"
        subtitle="홈페이지 주소가 아직 등록되지 않았습니다."
      >
        <p className="text-sm text-slate-600 leading-relaxed">
          관리자 화면의{" "}
          <strong className="text-slate-800">교회 설정 &gt; 요람 앱 관리</strong>
          에서 교회 홈페이지 주소를 입력하면 바로 이동할 수 있습니다.
        </p>
      </BottomSheet>
    </AppShell>
  );
}
