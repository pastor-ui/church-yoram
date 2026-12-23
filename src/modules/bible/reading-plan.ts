import {
  BIBLE_BOOKS,
  formatChapterRangeLabel,
  makeChapterKey,
  parseChapterKey,
  TOTAL_BIBLE_CHAPTERS,
  TOTAL_NT_CHAPTERS,
  TOTAL_OT_CHAPTERS,
  type BibleTestament,
} from "./bible-books";

/** 올해 작정한 범위: 성경 전체 / 구약만 / 신약만 */
export type ReadingGoal = "ALL" | "OT" | "NT";

export const READING_GOALS: Record<
  ReadingGoal,
  { label: string; pace: string; totalChapters: number }
> = {
  ALL: {
    label: "성경 전체",
    pace: "하루 3~4장",
    totalChapters: TOTAL_BIBLE_CHAPTERS,
  },
  OT: { label: "구약만", pace: "하루 2~3장", totalChapters: TOTAL_OT_CHAPTERS },
  NT: {
    label: "신약만",
    pace: "월~금 하루 1장",
    totalChapters: TOTAL_NT_CHAPTERS,
  },
};

export interface ReadingPlanDay {
  /** 1 ~ 365 */
  dayOfYear: number;
  /** 1 ~ 12 */
  month: number;
  /** 1 ~ 31 */
  day: number;
  /** "MM-DD" (예: "01-01", "10-05", "10-06", "12-31") */
  mmdd: string;
  /** "1/1" 형식 짧은 날짜 */
  shortDate: string;
  /** 구약(OT) / 신약(NT) */
  testament: BibleTestament;
  /** 해당 날짜에 배정된 장 키 배열 (예: ["GEN-1", "GEN-2", "GEN-3"]). 쉬는 날은 빈 배열 */
  chapterKeys: string[];
  /** 읽기 쉬운 범위 라벨 (예: "창세기 1~3장") */
  label: string;
  /** 첫 장 링크용 책 코드·장 번호 */
  firstBookBskoreaCode: string;
  firstChapter: number;
}

const MONTH_DAYS_NON_LEAP = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

function buildAllChaptersForTestament(testament: BibleTestament): string[] {
  const list: string[] = [];
  for (const book of BIBLE_BOOKS) {
    if (book.testament !== testament) continue;
    for (let ch = 1; ch <= book.chapters; ch++) {
      list.push(makeChapterKey(book.code, ch));
    }
  }
  return list;
}

/**
 * 정수 chaptersCount를 daysCount일에 균등 배분 (Bresenham 정수 분배)
 * - 항상 floor(avg) 또는 ceil(avg)로만 고르게 배분됩니다.
 */
function distributeCountsEvenly(
  totalChapters: number,
  totalDays: number
): number[] {
  const counts: number[] = [];
  let prev = 0;
  for (let i = 1; i <= totalDays; i++) {
    const curr = Math.round((i * totalChapters) / totalDays);
    counts.push(curr - prev);
    prev = curr;
  }
  return counts;
}

/** 전체 1독: 구약 278일(1/1 창세기 1~3장 → 10/5 말라기 1~4장) + 신약 87일(10/6 → 12/31) */
function wholeBibleCounts(): number[] {
  return [
    3,
    ...distributeCountsEvenly(929 - 3 - 4, 276),
    4,
    4,
    ...distributeCountsEvenly(260 - 4 - 4, 85),
    4,
  ];
}

/** 신약만: 260장이라 월~금 하루 1장이면 52주에 맞고, 토·일은 쉬거나 밀린 말씀을 읽습니다. */
function weekdayCounts(dates: { month: number; day: number }[], year: number) {
  let left = TOTAL_NT_CHAPTERS;
  let lastReadingDay = 0;
  const counts = dates.map(({ month, day }, idx) => {
    const weekday = new Date(year, month - 1, day).getDay();
    if (weekday === 0 || weekday === 6 || left === 0) return 0;
    left -= 1;
    lastReadingDay = idx;
    return 1;
  });
  // 2/29 이 평일인 해에는 하루가 모자라므로 남은 장을 마지막 날에 함께 읽습니다
  counts[lastReadingDay] += left;
  return counts;
}

function buildReadingPlan(goal: ReadingGoal, year: number): ReadingPlanDay[] {
  const allDates: { month: number; day: number }[] = [];
  for (let m = 1; m <= 12; m++) {
    const daysInMonth = MONTH_DAYS_NON_LEAP[m - 1];
    for (let d = 1; d <= daysInMonth; d++) {
      allDates.push({ month: m, day: d });
    }
  }

  const chapters = [
    ...(goal === "NT" ? [] : buildAllChaptersForTestament("OT")),
    ...(goal === "OT" ? [] : buildAllChaptersForTestament("NT")),
  ];
  const counts =
    goal === "ALL"
      ? wholeBibleCounts()
      : goal === "OT"
        ? distributeCountsEvenly(chapters.length, allDates.length)
        : weekdayCounts(allDates, year);

  let cursor = 0;
  return allDates.map(({ month, day }, idx) => {
    const slice = chapters.slice(cursor, cursor + counts[idx]);
    cursor += counts[idx];

    const first = slice.length > 0 ? parseChapterKey(slice[0]) : null;
    const mm = String(month).padStart(2, "0");
    const dd = String(day).padStart(2, "0");

    return {
      dayOfYear: idx + 1,
      month,
      day,
      mmdd: `${mm}-${dd}`,
      shortDate: `${month}/${day}`,
      testament: first?.book.testament ?? (goal === "NT" ? "NT" : "OT"),
      chapterKeys: slice,
      label: formatChapterRangeLabel(slice),
      firstBookBskoreaCode: first?.book.bskoreaCode ?? "gen",
      firstChapter: first?.chapter ?? 1,
    };
  });
}

const planCache = new Map<string, readonly ReadingPlanDay[]>();

/** 작정한 범위와 연도에 맞는 365일 읽기표 */
export function getReadingPlan(
  goal: ReadingGoal,
  year: number
): readonly ReadingPlanDay[] {
  const key = `${goal}-${year}`;
  let plan = planCache.get(key);
  if (!plan) {
    plan = buildReadingPlan(goal, year);
    planCache.set(key, plan);
  }
  return plan;
}

/**
 * 지금 읽는 해. 교적 앱에서 정한 시작 연도가 되기 전에는 시작 연도를 미리 보여 주고,
 * 그 뒤로는 새해가 될 때마다 저절로 그해로 넘어갑니다.
 */
export function getPlanYear(startYear: number, now: Date): number {
  return Math.max(startYear || 2027, now.getFullYear());
}

/** 오늘 날짜(로컬 기준)에 해당하는 읽기표 일자 반환 (2/29는 2/28로 봅니다) */
export function getPlanDayFor(
  plan: readonly ReadingPlanDay[],
  date: Date
): ReadingPlanDay {
  const m = date.getMonth() + 1;
  const d = m === 2 && date.getDate() === 29 ? 28 : date.getDate();
  return plan.find((item) => item.month === m && item.day === d) ?? plan[0];
}
