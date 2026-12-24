"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import { AppShell, BottomSheet, Button, Card, Toast } from "@/design-system";
import {
  type YoramBootstrapData,
} from "@/lib/types";
import { useFreshConfig } from "@/lib/use-fresh-config";
import { MemberAuthSheet, useYoramAuth } from "@/modules/auth";
import {
  BIBLE_BOOKS,
  getBookChapterKeys,
  TOTAL_NT_CHAPTERS,
  TOTAL_OT_CHAPTERS,
  type BibleTestament,
} from "./bible-books";
import { BookChecklist } from "./BookChecklist";
import { GoalOptions } from "./GoalOptions";
import { ReadingActions } from "./ReadingActions";
import { ReadingCalendar } from "./ReadingCalendar";
import { ReadingRoad } from "./ReadingRoad";
import {
  getPlanDayFor,
  getPlanYear,
  getReadingPlan,
  READING_GOALS,
  type ReadingGoal,
  type ReadingPlanDay,
} from "./reading-plan";
import { useBibleProgress } from "./use-bible-progress";
import { useReadingGoal } from "./use-reading-goal";

// 인증서 글꼴 목록이 길어서, 인증서 창을 열 때 따로 받습니다
const CertificateSheet = dynamic(
  () => import("./CertificateSheet").then((m) => m.CertificateSheet),
  { ssr: false }
);

const PAGE_TITLE = "성경체크";
const WEEKDAYS = "일월화수목금토";

const ROAD_TITLES: Record<ReadingGoal, string> = {
  ALL: "성경 1독",
  OT: "구약 읽기",
  NT: "신약 읽기",
};

const TESTAMENTS: { key: BibleTestament; label: string; total: number }[] = [
  { key: "OT", label: "구약", total: TOTAL_OT_CHAPTERS },
  { key: "NT", label: "신약", total: TOTAL_NT_CHAPTERS },
];

function countRead(
  testament: BibleTestament,
  checkedKeys: ReadonlySet<string>
): number {
  return BIBLE_BOOKS.filter((b) => b.testament === testament)
    .flatMap(getBookChapterKeys)
    .filter((key) => checkedKeys.has(key)).length;
}

export interface BibleCheckViewProps {
  config: YoramBootstrapData;
}

/**
 * 오늘 읽을 말씀은 날짜에 따라 달라지므로, 미리 만들어 둔 화면에는 자리만 두고
 * 휴대폰에서 열린 뒤 오늘 날짜로 그립니다.
 */
export function BibleCheckView({ config }: BibleCheckViewProps) {
  const { ready } = useYoramAuth();
  const freshConfig = useFreshConfig(config);
  const planYear = getPlanYear(freshConfig.settings.bible_plan_year, new Date());
  const planEnabled = freshConfig.settings.bible_plan_enabled !== false;
  const { goal, setGoal, loaded } = useReadingGoal(planYear);

  if (!ready || !loaded) {
    return (
      <AppShell title={PAGE_TITLE} flush>
        <div aria-hidden="true">
          <div className="aspect-[390/318] bg-sky" />
          <div className="px-4 pt-3.5 space-y-3">
            <div className="h-44 rounded-[22px] bg-white animate-pulse" />
            <div className="h-80 rounded-[22px] bg-white animate-pulse" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (planEnabled && !goal) {
    return (
      <AppShell title={PAGE_TITLE}>
        <Card className="space-y-4">
          <div>
            <p className="text-base font-semibold text-sub">
              {planYear}년 말씀 작정
            </p>
            <h2 className="text-2xl leading-snug font-bold">
              올해 어디까지 읽으시겠어요?
            </h2>
          </div>
          <GoalOptions selected={null} onSelect={setGoal} />
        </Card>
      </AppShell>
    );
  }

  return (
    <BibleCheckContent
      key={planYear}
      config={freshConfig}
      planYear={planYear}
      planEnabled={planEnabled}
      goal={planEnabled && goal ? goal : "ALL"}
      onGoalChange={setGoal}
    />
  );
}

function BibleCheckContent({
  config: { churchName, settings },
  planYear,
  planEnabled,
  goal,
  onGoalChange,
}: BibleCheckViewProps & {
  planYear: number;
  planEnabled: boolean;
  goal: ReadingGoal;
  onGoalChange: (goal: ReadingGoal) => void;
}) {
  const { member, token, isAuthenticated } = useYoramAuth();
  const [toast, setToast] = useState("");
  const { checkedKeys, loaded, toggleChapters } = useBibleProgress(
    planYear,
    setToast
  );

  const plan = getReadingPlan(goal, planYear);
  const now = new Date();
  // 읽기표의 해가 되기 전에는 1월 1일을 미리 보여 주고, 밀린 말씀은 세지 않습니다
  const notStarted = now.getFullYear() < planYear;
  const today = notStarted ? plan[0] : getPlanDayFor(plan, now);

  const [selectedDate, setSelectedDate] = useState(today.mmdd);
  const [month, setMonth] = useState(today.month);
  const [openTestament, setOpenTestament] = useState<BibleTestament | null>(
    planEnabled ? null : "OT"
  );
  const [authOpen, setAuthOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const counts = useMemo(
    () => ({
      OT: countRead("OT", checkedKeys),
      NT: countRead("NT", checkedKeys),
    }),
    [checkedKeys]
  );

  const hasFinished = TESTAMENTS.some(({ key, total }) => counts[key] >= total);

  const isRead = useCallback(
    (day: ReadingPlanDay) =>
      day.chapterKeys.length > 0 &&
      day.chapterKeys.every((k) => checkedKeys.has(k)),
    [checkedKeys]
  );
  const isMissed = useCallback(
    (day: ReadingPlanDay) =>
      loaded &&
      !notStarted &&
      day.dayOfYear < today.dayOfYear &&
      day.chapterKeys.length > 0 &&
      !isRead(day),
    [loaded, notStarted, today.dayOfYear, isRead]
  );

  const selected = plan.find((d) => d.mmdd === selectedDate) ?? today;
  const isToday = selected.mmdd === today.mmdd;
  const missedDays = plan.filter(isMissed);

  const selectDay = (day: ReadingPlanDay) => {
    setSelectedDate(day.mmdd);
    setMonth(day.month);
  };

  const toggle = (keys: string[], checked: boolean) => {
    if (!isAuthenticated) {
      setAuthOpen(true);
      return;
    }
    void toggleChapters(keys, checked);
  };

  const weekday =
    WEEKDAYS[new Date(planYear, selected.month - 1, selected.day).getDay()];

  return (
    <AppShell title={PAGE_TITLE} flush>
      <ReadingRoad
        title={`${planYear}년 ${ROAD_TITLES[goal]}`}
        readCount={goal === "ALL" ? counts.OT + counts.NT : counts[goal]}
        totalCount={READING_GOALS[goal].totalChapters}
        plan={planEnabled ? plan : undefined}
      />

      <div className="px-4 pt-3.5 space-y-3">
        {!isAuthenticated && (
          <Card tone="cream"
            slim
            className="flex items-center justify-between gap-3"
          >
            <p className="text-base font-semibold leading-snug">
              체크를 저장하려면 교인 인증이 필요합니다
            </p>
            <Button size="secondary" onClick={() => setAuthOpen(true)}>
              인증
            </Button>
          </Card>
        )}

        {planEnabled && (
          <>
            <Card>
              <div className="min-h-9 flex items-center justify-between gap-2.5">
                <h2 className="text-base font-semibold text-sub">
                  {isToday && !notStarted && "오늘 "}
                  {selected.month}월 {selected.day}일 {weekday}
                </h2>
                {!isToday && (
                  <Button
                    variant="secondary"
                    size="secondary"
                    className="-my-1"
                    onClick={() => selectDay(today)}
                  >
                    {notStarted ? "첫날로" : "오늘로"}
                  </Button>
                )}
              </div>
              <p className="text-[1.55rem] leading-snug font-bold tracking-tight">
                {selected.label || "쉬는 날입니다"}
              </p>
              {notStarted && isToday && (
                <p className="mt-0.5 text-base text-sub">
                  1월 1일부터 시작합니다. 미리 둘러보세요.
                </p>
              )}
              {selected.chapterKeys.length > 0 ? (
                <div className="mt-3.5">
                  <ReadingActions
                    day={selected}
                    done={isRead(selected)}
                    settings={settings}
                    onToggle={() =>
                      toggle(selected.chapterKeys, !isRead(selected))
                    }
                  />
                </div>
              ) : (
                <p className="mt-0.5 text-base text-sub">
                  밀린 말씀이 있으면 오늘 읽어도 좋습니다.
                </p>
              )}
            </Card>

            {missedDays.length > 0 && (
              <button
                type="button"
                onClick={() => selectDay(missedDays[0])}
                className="w-full min-h-14 rounded-[18px] bg-danger-soft text-danger pl-[18px] pr-3.5 py-2 flex items-center gap-2 text-left active:scale-[0.97] transition-transform"
              >
                <span className="flex-1 text-base font-bold">
                  밀린 말씀 {missedDays.length}일
                </span>
                <span className="text-sm font-semibold">
                  {missedDays[0].month}월 {missedDays[0].day}일부터
                </span>
                <ChevronRight className="w-5 h-5 shrink-0" />
              </button>
            )}

            <ReadingCalendar
              plan={plan}
              year={planYear}
              month={month}
              onMonthChange={setMonth}
              selectedDay={selected}
              onSelectDay={selectDay}
              isRead={isRead}
              isMissed={isMissed}
            />

            <Card slim className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-sub">올해 읽을 범위</p>
                <p className="text-base font-bold leading-snug">
                  {READING_GOALS[goal].label} · {READING_GOALS[goal].pace}
                </p>
              </div>
              <Button
                variant="secondary"
                size="secondary"
                onClick={() => setGoalOpen(true)}
              >
                바꾸기
              </Button>
            </Card>
          </>
        )}

        <div className="grid grid-cols-2 gap-3">
          {TESTAMENTS.map(({ key, label, total }) => {
            const isOpen = openTestament === key;
            const Chevron = isOpen ? ChevronUp : ChevronDown;
            return (
              <button
                key={key}
                type="button"
                aria-expanded={isOpen}
                aria-label={`${label} 책별로 보기`}
                onClick={() => setOpenTestament(isOpen ? null : key)}
                className="min-w-0 rounded-[22px] bg-white px-4 py-3.5 text-left active:scale-[0.97] transition-transform"
              >
                <span className="flex items-center justify-between text-lg font-bold">
                  {label}
                  <Chevron className="w-5 h-5 text-sub" />
                </span>
                <span className="block text-sm text-sub">
                  {total}장 중 {counts[key]}장
                </span>
                <span className="mt-2 block h-2.5 rounded-full bg-road overflow-hidden">
                  <span
                    className="block h-full rounded-full bg-[#ffb800]"
                    style={{ width: `${(counts[key] / total) * 100}%` }}
                  />
                </span>
              </button>
            );
          })}
        </div>

        {openTestament && (
          <BookChecklist
            key={openTestament}
            testament={openTestament}
            checkedKeys={checkedKeys}
            onToggle={toggle}
            readingUrlTemplate={settings.bible_reading_url_template}
            audioUrlTemplate={settings.bible_audio_url}
          />
        )}

        <button
          type="button"
          onClick={() => setCertOpen(true)}
          className="w-full min-h-15 rounded-[18px] bg-deep text-white pl-[18px] pr-3.5 py-2 flex items-center gap-2.5 text-left active:scale-[0.97] transition-transform"
        >
          <span className="flex-1 text-base font-bold">완독 인증서</span>
          <span className="text-sm text-white/85">
            {hasFinished ? "받으실 수 있어요" : "다 읽으면 받을 수 있어요"}
          </span>
          <ChevronRight className="w-5 h-5 shrink-0" />
        </button>
      </div>

      <Toast message={toast} />

      <MemberAuthSheet
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        title="성경읽기 기록 저장"
        subtitle="교인 인증을 하면 읽은 장이 자동으로 저장됩니다."
      />

      <BottomSheet
        open={goalOpen}
        onClose={() => setGoalOpen(false)}
        title="올해 어디까지 읽으시겠어요?"
      >
        <GoalOptions
          selected={goal}
          onSelect={(next) => {
            onGoalChange(next);
            setGoalOpen(false);
          }}
        />
      </BottomSheet>

      {certOpen && (
        <CertificateSheet
          onClose={() => setCertOpen(false)}
          churchName={churchName}
          member={member}
          token={token}
          planYear={planYear}
          otCount={counts.OT}
          ntCount={counts.NT}
        />
      )}
    </AppShell>
  );
}
