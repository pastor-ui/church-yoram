"use client";

import React, { useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { BottomSheet, Button } from "@/design-system";
import {
  buildBibleAudioUrl,
  buildBibleReadingUrl,
  parseChapterKey,
} from "./bible-books";
import type { ReadingPlanDay } from "./reading-plan";

/** both: 읽기와 듣기가 한 페이지에 있을 때 */
export type ChapterLinkKind = "read" | "listen" | "both";

const SHEET_TITLES: Record<ChapterLinkKind, string> = {
  read: "읽을 장을 골라 주세요",
  listen: "들을 장을 골라 주세요",
  both: "몇 장을 여시겠어요?",
};

const SOURCE_NAMES: Record<string, string> = {
  "www.bskorea.or.kr": "대한성서공회",
  "prs.app": "공동체성경읽기 드라마바이블",
};

/** 본문과 소리는 저장하지 않고 공식 페이지로 보내므로, 어디로 가는지 알려 줍니다. */
function describeSource(url: string, kind: ChapterLinkKind): string {
  const host = new URL(url).hostname;
  const opens = `${SOURCE_NAMES[host] ?? host} 공식 페이지에서 열립니다.`;
  return host === "prs.app" && kind !== "read"
    ? `${opens} 화면 아래쪽 ▶를 누르면 소리가 납니다.`
    : opens;
}

export interface ChapterLinksSheetProps {
  /** 닫혀 있으면 null */
  kind: ChapterLinkKind | null;
  day: ReadingPlanDay;
  template: string;
  done: boolean;
  onToggle: () => void;
  onClose: () => void;
}

/** 하루에 여러 장을 읽는 날, 장마다 바로 여는 창 */
export function ChapterLinksSheet({
  kind,
  day,
  template,
  done,
  onToggle,
  onClose,
}: ChapterLinksSheetProps) {
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  if (!kind) return null;

  const buildUrl =
    kind === "listen" ? buildBibleAudioUrl : buildBibleReadingUrl;
  const links = day.chapterKeys.flatMap((key) => {
    const parsed = parseChapterKey(key);
    if (!parsed) return [];
    const { book, chapter } = parsed;
    return [
      {
        id: `${kind}:${key}`,
        label: `${book.name} ${chapter}${book.code === "PSA" ? "편" : "장"}`,
        url: buildUrl(template, book.bskoreaCode, chapter),
      },
    ];
  });

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={SHEET_TITLES[kind]}
      subtitle={describeSource(links[0].url, kind)}
    >
      <ul className="space-y-2">
        {links.map((link) => {
          const wasOpened = opened.has(link.id);
          return (
            <li key={link.id}>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpened((prev) => new Set(prev).add(link.id))}
                className="min-h-15 rounded-[18px] bg-ground pl-[18px] pr-3.5 py-2 flex items-center gap-2.5 text-lg font-bold active:scale-[0.98] transition-transform"
              >
                <span className="flex-1">{link.label}</span>
                {wasOpened && (
                  <span className="text-sm font-semibold text-sub inline-flex items-center gap-1">
                    <Check className="w-4 h-4" strokeWidth={3} />
                    열어 봄
                  </span>
                )}
                <ChevronRight className="w-5 h-5 text-sub shrink-0" />
              </a>
            </li>
          );
        })}
      </ul>
      {!done && (
        <Button
          variant="primary"
          size="primary"
          fullWidth
          className="mt-4"
          onClick={() => {
            onClose();
            onToggle();
          }}
        >
          {kind === "listen" ? "다 들었어요" : "다 읽었어요"}
        </Button>
      )}
    </BottomSheet>
  );
}
