"use client";

import React, { useState } from "react";
import type { YoramPublicSettings } from "@/lib/types";
import {
  buildBibleAudioUrl,
  buildBibleReadingUrl,
  opensByChapter,
} from "./bible-books";
import { ChapterLinksSheet, type ChapterLinkKind } from "./ChapterLinksSheet";
import type { ReadingPlanDay } from "./reading-plan";

const PRESS = "transition-transform duration-100 active:scale-[0.97]";
const LINK_CLASS = `flex-[1_1_62px] min-h-13 rounded-2xl bg-ground text-base font-bold inline-flex items-center justify-center ${PRESS}`;

export interface ReadingActionsProps {
  day: ReadingPlanDay;
  done: boolean;
  settings: YoramPublicSettings;
  onToggle: () => void;
}

/** 읽음 체크 · 읽기 · 듣기 (홈과 성경체크가 함께 씁니다) */
export function ReadingActions({
  day,
  done,
  settings,
  onToggle,
}: ReadingActionsProps) {
  const [sheet, setSheet] = useState<ChapterLinkKind | null>(null);

  const readingTemplate = settings.bible_reading_url_template.trim();
  const audioTemplate = settings.bible_audio_url.trim();
  const read = {
    kind: "read" as ChapterLinkKind,
    text: "읽기",
    template: readingTemplate,
    buildUrl: buildBibleReadingUrl,
  };
  const listen = {
    kind: "listen" as ChapterLinkKind,
    text: "듣기",
    template: audioTemplate,
    buildUrl: buildBibleAudioUrl,
  };
  const actions =
    readingTemplate === audioTemplate
      ? [{ ...read, kind: "both" as ChapterLinkKind, text: "읽기 · 듣기" }]
      : [read, listen];

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={done}
        className={`flex-[1.7_1_118px] min-h-13 rounded-2xl text-lg font-bold ${PRESS} ${
          done ? "bg-sun text-ink" : "bg-primary text-white"
        }`}
      >
        {done ? "읽었어요" : "읽음 체크"}
      </button>
      {actions.map(({ kind, text, template, buildUrl }) =>
        day.chapterKeys.length > 1 && opensByChapter(template) ? (
          <button
            key={kind}
            type="button"
            onClick={() => setSheet(kind)}
            aria-label={`${day.label} ${text}`}
            className={LINK_CLASS}
          >
            {text}
          </button>
        ) : (
          <a
            key={kind}
            href={buildUrl(
              template,
              day.firstBookBskoreaCode,
              day.firstChapter
            )}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${day.label} ${text}`}
            className={LINK_CLASS}
          >
            {text}
          </a>
        )
      )}
      <ChapterLinksSheet
        kind={sheet}
        day={day}
        template={sheet === "listen" ? audioTemplate : readingTemplate}
        done={done}
        onToggle={onToggle}
        onClose={() => setSheet(null)}
      />
    </div>
  );
}
