"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { Card } from "@/design-system";
import type { YoramPublicSettings } from "@/lib/types";
import { MemberAuthSheet, useYoramAuth } from "@/modules/auth";
import { ReadingActions } from "./ReadingActions";
import { getPlanDayFor, getPlanYear, getReadingPlan } from "./reading-plan";
import { useBibleProgress } from "./use-bible-progress";
import { useReadingGoal } from "./use-reading-goal";

export interface TodayReadingCardProps {
  title: string;
  settings: YoramPublicSettings;
}

const WEEKDAYS = "일월화수목금토";
/** 일~토 돌이 길 위에 놓이는 높이(px) */
const STONE_TOPS = [16, 5, 23, 36, 19, 5, 13];

/** 홈의 성경 읽기: 오늘 말씀과 이번 주에 읽은 날 */
export function TodayReadingCard({ title, settings }: TodayReadingCardProps) {
  const { ready } = useYoramAuth();

  // 오늘 날짜는 휴대폰에서 정해지므로, 미리 만들어 둔 화면에는 자리만 둡니다
  if (!ready) return <Card className="h-[17rem] animate-pulse" />;
  if (settings.bible_plan_enabled === false) {
    return (
      <Link
        href="/bible"
        className="block active:scale-[0.97] transition-transform"
      >
        <Card className="min-h-16 flex items-center justify-between gap-3">
          <span className="text-xl font-bold">{title}</span>
          <ChevronRight className="w-6 h-6 text-sub shrink-0" />
        </Card>
      </Link>
    );
  }
  return <TodayReading title={title} settings={settings} />;
}

function TodayReading({ title, settings }: TodayReadingCardProps) {
  const { isAuthenticated } = useYoramAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [error, setError] = useState("");

  const now = new Date();
  const planYear = getPlanYear(settings.bible_plan_year, now);
  const { checkedKeys, toggleChapters } = useBibleProgress(planYear, setError);
  const { goal, loaded: goalLoaded } = useReadingGoal(planYear);
  const plan = getReadingPlan(goal ?? "ALL", planYear);
  const notStarted = now.getFullYear() < planYear;
  const day = notStarted ? plan[0] : getPlanDayFor(plan, now);
  const isDone = (keys: string[]) =>
    keys.length > 0 && keys.every((k) => checkedKeys.has(k));
  const done = isDone(day.chapterKeys);

  const week = [...WEEKDAYS].map((name, i) => {
    const date = new Date(now);
    date.setDate(now.getDate() - now.getDay() + i);
    const keys =
      date.getFullYear() === now.getFullYear()
        ? getPlanDayFor(plan, date).chapterKeys
        : [];
    return {
      name,
      isToday: i === now.getDay(),
      isRest: keys.length === 0,
      done: isDone(keys),
    };
  });

  return (
    <Card>
      <Link href="/bible" className="block active:opacity-70">
        <span className="flex items-center justify-between gap-2 text-sub">
          <span className="text-base font-semibold truncate">{title}</span>
          <span className="flex items-center text-sm whitespace-nowrap">
            {notStarted
              ? `${planYear}년 첫날`
              : `${day.month}월 ${day.day}일 ${WEEKDAYS[now.getDay()]}`}
            <ChevronRight className="w-5 h-5" />
          </span>
        </span>
        <span className="block text-[1.5rem] leading-snug font-bold tracking-tight">
          {day.label || "오늘은 쉬는 날입니다"}
        </span>
      </Link>

      {notStarted ? (
        <p className="mt-1 mb-3.5 text-base text-sub">
          1월 1일부터 함께 읽기 시작합니다
        </p>
      ) : (
        <div className="relative h-[92px] mt-2 mb-1.5 -mx-1">
          <svg
            viewBox="0 0 322 64"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-x-0 top-0 w-full h-16"
          >
            <path
              d="M-4 46C45 14 75 14 110 36S170 58 205 36 280 16 326 40"
              fill="none"
              stroke="var(--color-road)"
              strokeWidth="26"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {week.map((d, i) => (
            <span
              key={d.name}
              className={`absolute w-8 -ml-4 flex flex-col items-center gap-0.5 text-sm leading-tight ${d.isToday ? "font-bold" : ""}`}
              style={{ left: `${7 + i * 14.33}%`, top: STONE_TOPS[i] }}
            >
              <span
                className={[
                  "w-8 h-8 rounded-full border-3 flex items-center justify-center",
                  d.done
                    ? "bg-sun border-sun text-ink"
                    : d.isToday
                      ? "bg-white border-primary"
                      : d.isRest
                        ? "border-transparent"
                        : "bg-white border-[#d9cda4]",
                ].join(" ")}
              >
                {d.done && <Check className="w-4.5 h-4.5" strokeWidth={3.2} />}
              </span>
              {d.name}
              {d.done && <span className="sr-only">읽음</span>}
            </span>
          ))}
        </div>
      )}

      {day.chapterKeys.length > 0 && (
        <ReadingActions
          day={day}
          done={done}
          settings={settings}
          onToggle={() => {
            if (!isAuthenticated) {
              setAuthOpen(true);
              return;
            }
            setError("");
            void toggleChapters(day.chapterKeys, !done);
          }}
        />
      )}
      {goalLoaded && !goal && (
        <Link
          href="/bible"
          className="mt-2.5 min-h-12 rounded-2xl bg-cream text-ink px-4 py-2 flex items-center gap-2 text-base font-semibold active:brightness-95"
        >
          <span className="flex-1">올해 읽을 범위 정하기</span>
          <ChevronRight className="w-5 h-5 shrink-0" />
        </Link>
      )}
      {error && (
        <p role="alert" className="mt-2.5 text-sm font-semibold text-danger">
          {error}
        </p>
      )}

      <MemberAuthSheet open={authOpen} onClose={() => setAuthOpen(false)} />
    </Card>
  );
}
