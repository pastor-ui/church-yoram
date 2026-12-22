"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import {
  AccountArt,
  AppShell,
  BottomSheet,
  BulletinArt,
  Card,
  HouseArt,
  IconRenderer,
  LinkPending,
  PeopleArt,
  PrayerArt,
  SettingsArt,
  SheepArt,
} from "@/design-system";
import {
  BUILTIN_CARD_KEYS,
  sanitizeExternalUrl,
  type YoramBootstrapData,
  type YoramCard,
} from "@/lib/types";
import { useFreshConfig } from "@/lib/use-fresh-config";
import { TodayReadingCard } from "@/modules/bible";
import { BirthdaysBand } from "@/modules/directory";
import { YoutubeBand } from "@/modules/media";
import { OfferingInfoSheet } from "@/modules/offering-info";
import { VerseHeroCard } from "@/modules/verse-card";
import { NoticeBanner } from "./NoticeBanner";

export interface HomeViewProps {
  data: YoramBootstrapData;
}

const PRESS = "transition-transform duration-100 active:scale-[0.97]";

function getDynamicGroupCareTitle(card: YoramCard, groupLabel: string): string {
  const raw = card.title.trim();
  if (!raw) return `${groupLabel} 돌봄·출석체크`;
  if (groupLabel && groupLabel !== "목장" && raw.includes("목장")) {
    return raw.replace(/목장/g, groupLabel);
  }
  return raw;
}

function PictureCard({
  href,
  title,
  subtitle,
  art,
}: {
  href: string;
  title: string;
  subtitle: string;
  art: React.ReactNode;
}) {
  return (
    <Link href={href} className={`block min-w-0 ${PRESS}`}>
      <Card className="h-full flex flex-col gap-2.5">
        <span className="flex items-start justify-between">
          {art}
          <LinkPending className="w-5 h-5 text-sub">{null}</LinkPending>
        </span>
        <span>
          <span className="block text-lg font-bold leading-snug">{title}</span>
          {subtitle && (
            <span className="block text-sm text-sub leading-snug">
              {subtitle}
            </span>
          )}
        </span>
      </Card>
    </Link>
  );
}

const TILE_CLASS = `w-full min-h-24 rounded-[18px] bg-white px-1 py-3 flex flex-col items-center justify-center gap-1.5 text-sm font-bold text-center leading-tight ${PRESS}`;

export function HomeView({ data }: HomeViewProps) {
  const { churchName, groupLabel, settings, cards, isFallback } =
    useFreshConfig(data);
  const [offeringOpen, setOfferingOpen] = useState(false);
  const [homepageEmptyOpen, setHomepageEmptyOpen] = useState(false);

  if (!settings.enabled) {
    return (
      <AppShell isHome churchName={churchName}>
        <Card className="py-12 text-center space-y-2.5">
          <h1 className="text-lg font-bold">모바일 요람 서비스 준비 중입니다</h1>
          <p className="text-sm text-sub">
            교회에서 요람을 잠시 정비하고 있습니다.
            <br />
            잠시 후 다시 열어 주세요.
          </p>
        </Card>
      </AppShell>
    );
  }

  const enabledCards = cards
    .filter((c) => c.enabled)
    .sort((a, b) => a.sort_order - b.sort_order);
  const cardByKey = new Map(enabledCards.map((c) => [c.card_key, c]));
  const customCards = enabledCards.filter(
    (c) =>
      !BUILTIN_CARD_KEYS.has(c.card_key) && sanitizeExternalUrl(c.link_url)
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
  const pairCount = (bulletinCard ? 1 : 0) + (prayerCard ? 1 : 0);
  const tileCount = 1 + (homepageCard ? 1 : 0) + (offeringCard ? 1 : 0);

  return (
    <AppShell isHome flush churchName={churchName}>
      {verseCard && <VerseHeroCard title={verseCard.title} />}

      <div className={`px-4 space-y-3 ${verseCard ? "" : "pt-4"}`}>
        {showNotice && <NoticeBanner text={settings.notice_banner_text} />}

        {bibleCard && (
          <TodayReadingCard title={bibleCard.title} settings={settings} />
        )}

        {directoryCard && (
          <Link href="/directory" className={`block ${PRESS}`}>
            <Card
              noPadding
              className="min-h-20 pl-[18px] pr-3.5 flex items-center gap-3 overflow-hidden"
            >
              <span className="flex-1 min-w-0 py-3.5">
                <span className="block text-xl font-bold leading-snug">
                  {directoryCard.title}
                </span>
                <span className="block text-sm text-sub leading-snug">
                  {directoryCard.subtitle || `이름·${groupLabel}·직분으로 찾기`}
                </span>
              </span>
              <LinkPending className="w-5 h-5 text-sub">{null}</LinkPending>
              <PeopleArt className="w-[78px] shrink-0 self-end" />
            </Card>
          </Link>
        )}
      </div>

      {youtubeCard && (
        <YoutubeBand
          title={youtubeCard.title}
          channels={settings.youtube_channels}
          layout={settings.youtube_layout}
        />
      )}

      {pairCount > 0 && (
        <div
          className={`px-4 pt-4 grid gap-3 ${pairCount === 2 ? "grid-cols-2" : "grid-cols-1"}`}
        >
          {bulletinCard && (
            <PictureCard
              href="/bulletin"
              title={bulletinCard.title}
              subtitle={bulletinCard.subtitle || "예배 순서와 교회 소식"}
              art={<BulletinArt className="w-10" />}
            />
          )}
          {prayerCard && (
            <PictureCard
              href="/prayer"
              title={prayerCard.title}
              subtitle={prayerCard.subtitle || "목사님께, 또는 리더와 함께"}
              art={<PrayerArt className="w-[42px]" />}
            />
          )}
        </div>
      )}

      {birthdaysCard && (
        <BirthdaysBand title={birthdaysCard.title} groupLabel={groupLabel} />
      )}

      <div className="px-4 pt-5 space-y-3">
        {groupCareCard && (
          <Link
            href="/group-care"
            className={`rounded-[22px] bg-deep text-white pl-5 pr-4 min-h-24 flex items-center gap-2.5 ${PRESS}`}
          >
            <span className="flex-1 min-w-0 py-3">
              <span className="block text-xl font-bold leading-snug">
                {getDynamicGroupCareTitle(groupCareCard, groupLabel)}
              </span>
              <span className="block text-sm text-white/85 leading-snug">
                {groupCareCard.subtitle || `${groupLabel} 리더 전용 · 출석 체크`}
              </span>
            </span>
            <LinkPending className="w-5 h-5">{null}</LinkPending>
            <SheepArt className="w-[76px] shrink-0" />
          </Link>
        )}

        {customCards.map((card) => (
          <a
            key={card.id}
            href={sanitizeExternalUrl(card.link_url)}
            target="_blank"
            rel="noopener noreferrer"
            className={`block ${PRESS}`}
          >
            <Card slim className="min-h-16 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-ground text-primary flex items-center justify-center shrink-0">
                <IconRenderer
                  name={card.icon || "sparkles"}
                  className="w-5 h-5"
                />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-base font-bold truncate">
                  {card.title}
                </span>
                {card.subtitle && (
                  <span className="block text-sm text-sub truncate">
                    {card.subtitle}
                  </span>
                )}
              </span>
              <ExternalLink className="w-5 h-5 text-sub shrink-0" />
            </Card>
          </a>
        ))}

        <div
          className="grid gap-2.5"
          style={{
            gridTemplateColumns: `repeat(${tileCount}, minmax(0, 1fr))`,
          }}
        >
          {homepageCard &&
            (homepageUrl ? (
              <a
                href={homepageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={TILE_CLASS}
              >
                <HouseArt className="w-8" />
                {homepageCard.title || "홈페이지"}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setHomepageEmptyOpen(true)}
                className={TILE_CLASS}
              >
                <HouseArt className="w-8" />
                {homepageCard.title || "홈페이지"}
              </button>
            ))}
          {offeringCard && (
            <button
              type="button"
              onClick={() => setOfferingOpen(true)}
              className={TILE_CLASS}
            >
              <AccountArt className="w-8" />
              {offeringCard.title || "헌금 계좌"}
            </button>
          )}
          <Link href="/settings" className={TILE_CLASS}>
            <SettingsArt className="w-8" />
            <span className="inline-flex items-center gap-1">
              설정
              <LinkPending className="w-4 h-4">{null}</LinkPending>
            </span>
          </Link>
        </div>

        {isFallback && (
          <p className="text-xs text-sub text-center pt-1">
            미리보기 모드 · Supabase 연결 시 교회 정보가 자동 반영됩니다
          </p>
        )}
      </div>

      <OfferingInfoSheet
        open={offeringOpen}
        onClose={() => setOfferingOpen(false)}
        bankName={settings.offering_bank_name}
        accountNumber={settings.offering_account_number}
        accountHolder={settings.offering_account_holder}
        note={settings.offering_note}
      />

      <BottomSheet
        open={homepageEmptyOpen}
        onClose={() => setHomepageEmptyOpen(false)}
        title="교회 홈페이지 안내"
        subtitle="홈페이지 주소가 아직 등록되지 않았습니다."
      >
        <p className="text-sm text-sub leading-relaxed">
          관리자 화면의{" "}
          <strong className="text-deep">교회 설정 &gt; 요람 앱 관리</strong>
          에서 교회 홈페이지 주소를 입력하면 바로 이동할 수 있습니다.
        </p>
      </BottomSheet>
    </AppShell>
  );
}
