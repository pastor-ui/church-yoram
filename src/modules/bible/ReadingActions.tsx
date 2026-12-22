import React from "react";
import {
  DEFAULT_BIBLE_AUDIO_URL,
  sanitizeExternalUrl,
  type YoramPublicSettings,
} from "@/lib/types";
import { buildBibleReadingUrl } from "./bible-books";
import type { ReadingPlanDay } from "./reading-plan";

const PRESS = "transition-transform duration-100 active:scale-[0.97]";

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
  const linkClass = `flex-[1_1_62px] min-h-13 rounded-2xl bg-ground text-base font-bold inline-flex items-center justify-center ${PRESS}`;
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
      <a
        href={buildBibleReadingUrl(
          settings.bible_reading_url_template,
          day.firstBookBskoreaCode,
          day.firstChapter
        )}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${day.label} 성경읽기`}
        className={linkClass}
      >
        읽기
      </a>
      <a
        href={
          sanitizeExternalUrl(settings.bible_audio_url) ||
          DEFAULT_BIBLE_AUDIO_URL
        }
        target="_blank"
        rel="noopener noreferrer"
        aria-label="성경듣기"
        className={linkClass}
      >
        듣기
      </a>
    </div>
  );
}
