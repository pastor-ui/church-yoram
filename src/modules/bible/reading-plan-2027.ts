import {
  BIBLE_BOOKS,
  formatChapterRangeLabel,
  makeChapterKey,
  parseChapterKey,
  type BibleTestament,
} from "./bible-books";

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
  /** 해당 날짜에 배정된 장 키 배열 (예: ["GEN-1", "GEN-2", "GEN-3"]) */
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

/**
 * 2027 성경 1독 연간 읽기표 (365일 · 66권 1,189장 완전 완독)
 * - 구약 (1/1 ~ 10/5, 총 278일):
 *     1/1 창세기 1~3장(3장) 시작 → 10/5 말라기 1~4장(4장)으로 39권 929장 정확히 완독
 * - 신약 (10/6 ~ 12/31, 총 87일):
 *     10/6 마태복음 1~4장(4장) 시작 → 12/31 요한계시록 19~22장(4장)으로 27권 260장 정확히 완독
 */
function generateReadingPlan2027(): ReadingPlanDay[] {
  const otChapters = buildAllChaptersForTestament("OT"); // 929장
  const ntChapters = buildAllChaptersForTestament("NT"); // 260장

  // 구약 278일 배분: 1일차(3장) + 중간 276일(922장 균등: 3~4장) + 278일차(4장) = 929장
  const otMiddleCounts = distributeCountsEvenly(929 - 3 - 4, 276);
  const otDailyCounts = [3, ...otMiddleCounts, 4];

  // 신약 87일 배분: 1일차(4장) + 중간 85일(252장 균등: 2~3장) + 87일차(4장) = 260장
  const ntMiddleCounts = distributeCountsEvenly(260 - 4 - 4, 85);
  const ntDailyCounts = [4, ...ntMiddleCounts, 4];

  const allDates: { month: number; day: number }[] = [];
  for (let m = 1; m <= 12; m++) {
    const daysInMonth = MONTH_DAYS_NON_LEAP[m - 1];
    for (let d = 1; d <= daysInMonth; d++) {
      allDates.push({ month: m, day: d });
    }
  }

  const plan: ReadingPlanDay[] = [];
  let otCursor = 0;
  let ntCursor = 0;

  for (let idx = 0; idx < allDates.length; idx++) {
    const { month, day } = allDates[idx];
    const isOt = idx < 278;
    let slice: string[];

    if (isOt) {
      const cnt = otDailyCounts[idx];
      slice = otChapters.slice(otCursor, otCursor + cnt);
      otCursor += cnt;
    } else {
      const cnt = ntDailyCounts[idx - 278];
      slice = ntChapters.slice(ntCursor, ntCursor + cnt);
      ntCursor += cnt;
    }

    const first = parseChapterKey(slice[0]);
    const mm = String(month).padStart(2, "0");
    const dd = String(day).padStart(2, "0");

    plan.push({
      dayOfYear: idx + 1,
      month,
      day,
      mmdd: `${mm}-${dd}`,
      shortDate: `${month}/${day}`,
      testament: isOt ? "OT" : "NT",
      chapterKeys: slice,
      label: formatChapterRangeLabel(slice),
      firstBookBskoreaCode: first?.book.bskoreaCode ?? "gen",
      firstChapter: first?.chapter ?? 1,
    });
  }

  return plan;
}

export const READING_PLAN_2027: readonly ReadingPlanDay[] =
  generateReadingPlan2027();

/** 오늘 날짜(로컬 기준)에 해당하는 읽기표 일자 반환 (2/29 윤일인 경우 2/28로 매핑) */
export function getTodayPlanDay(now = new Date()): ReadingPlanDay {
  const m = now.getMonth() + 1;
  const d = m === 2 && now.getDate() === 29 ? 28 : now.getDate();
  const mmdd = `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return (
    READING_PLAN_2027.find((item) => item.mmdd === mmdd) ?? READING_PLAN_2027[0]
  );
}
