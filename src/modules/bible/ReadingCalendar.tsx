import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/design-system";
import type { ReadingPlanDay } from "./reading-plan";

export interface ReadingCalendarProps {
  plan: readonly ReadingPlanDay[];
  year: number;
  month: number;
  onMonthChange: (month: number) => void;
  selectedDay: ReadingPlanDay;
  onSelectDay: (day: ReadingPlanDay) => void;
  isRead: (day: ReadingPlanDay) => boolean;
  isMissed: (day: ReadingPlanDay) => boolean;
}

const LEGEND = [
  { label: "읽은 날", dot: "bg-sun" },
  { label: "밀린 날", dot: "border-3 border-danger-line" },
  { label: "고른 날", dot: "border-3 border-deep" },
];

/** 한 달 읽기표: 날짜를 누르면 그날 말씀이 위 카드에 나옵니다 */
export function ReadingCalendar({
  plan,
  year,
  month,
  onMonthChange,
  selectedDay,
  onSelectDay,
  isRead,
  isMissed,
}: ReadingCalendarProps) {
  const days = plan.filter((d) => d.month === month);
  const leadingBlanks = new Date(year, month - 1, 1).getDay();
  const arrowClass =
    "w-12 h-12 rounded-full bg-ground flex items-center justify-center active:scale-90 transition-transform disabled:opacity-35";

  return (
    <Card className="px-3.5!">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="지난달"
          disabled={month === 1}
          onClick={() => onMonthChange(month - 1)}
          className={arrowClass}
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h2 className="text-xl font-bold">{month}월 읽기표</h2>
        <button
          type="button"
          aria-label="다음 달"
          disabled={month === 12}
          onClick={() => onMonthChange(month + 1)}
          className={arrowClass}
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>

      <div
        aria-hidden="true"
        className="mt-2.5 grid grid-cols-7 text-center text-sm font-semibold text-sub"
      >
        {[..."일월화수목금토"].map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-y-1 justify-items-center">
        {days.map((day, i) => {
          const read = isRead(day);
          const missed = isMissed(day);
          const selected = day.dayOfYear === selectedDay.dayOfYear;
          const rest = day.chapterKeys.length === 0;
          return (
            <button
              key={day.mmdd}
              type="button"
              aria-pressed={selected}
              aria-label={`${day.month}월 ${day.day}일 ${day.label || "쉬는 날"}${read ? " 읽음" : missed ? " 밀림" : ""}`}
              onClick={() => onSelectDay(day)}
              style={i === 0 ? { gridColumnStart: leadingBlanks + 1 } : undefined}
              className={[
                "w-full max-w-10.5 aspect-square rounded-full border-3 text-base flex items-center justify-center",
                read ? "bg-sun text-ink font-bold" : "",
                missed ? "text-danger" : rest ? "text-sub/60" : "",
                selected
                  ? "border-deep font-bold"
                  : missed
                    ? "border-danger-line"
                    : "border-transparent",
              ].join(" ")}
            >
              {day.day}
            </button>
          );
        })}
      </div>

      <div className="mt-3.5 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-sm font-semibold text-sub">
        {LEGEND.map((item) => (
          <span key={item.label} className="flex items-center gap-1.5">
            <span className={`w-4 h-4 rounded-full ${item.dot}`} />
            {item.label}
          </span>
        ))}
      </div>
    </Card>
  );
}
