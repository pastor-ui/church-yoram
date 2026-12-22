import {
  DEFAULT_BIBLE_AUDIO_URL,
  DEFAULT_BIBLE_READING_URL_TEMPLATE,
  sanitizeExternalUrl,
} from "@/lib/types";

export type BibleTestament = "OT" | "NT";

export interface BibleBook {
  /** DB chapter_key 접두사 (예: GEN, EXO, 1SA, REV) */
  code: string;
  /** 대한성서공회 korbibReadpage.php {book} 3자리 영문 소문자 코드 */
  bskoreaCode: string;
  /** 한글 정식 명칭 */
  name: string;
  /** 한글 약칭 */
  shortName: string;
  /** 구약(OT) / 신약(NT) */
  testament: BibleTestament;
  /** 전체 장 수 */
  chapters: number;
}

/**
 * 성경 66권 (구약 39권 929장 + 신약 27권 260장 = 총 1,189장)
 * - bskoreaCode는 대한성서공회(bskorea.or.kr) 표준 3자리 소문자 코드와 100% 일치
 */
export const BIBLE_BOOKS: readonly BibleBook[] = [
  // 구약 39권 (929장)
  { code: "GEN", bskoreaCode: "gen", name: "창세기", shortName: "창", testament: "OT", chapters: 50 },
  { code: "EXO", bskoreaCode: "exo", name: "출애굽기", shortName: "출", testament: "OT", chapters: 40 },
  { code: "LEV", bskoreaCode: "lev", name: "레위기", shortName: "레", testament: "OT", chapters: 27 },
  { code: "NUM", bskoreaCode: "num", name: "민수기", shortName: "민", testament: "OT", chapters: 36 },
  { code: "DEU", bskoreaCode: "deu", name: "신명기", shortName: "신", testament: "OT", chapters: 34 },
  { code: "JOS", bskoreaCode: "jos", name: "여호수아", shortName: "수", testament: "OT", chapters: 24 },
  { code: "JDG", bskoreaCode: "jdg", name: "사사기", shortName: "삿", testament: "OT", chapters: 21 },
  { code: "RUT", bskoreaCode: "rut", name: "룻기", shortName: "룻", testament: "OT", chapters: 4 },
  { code: "1SA", bskoreaCode: "1sa", name: "사무엘상", shortName: "삼상", testament: "OT", chapters: 31 },
  { code: "2SA", bskoreaCode: "2sa", name: "사무엘하", shortName: "삼하", testament: "OT", chapters: 24 },
  { code: "1KI", bskoreaCode: "1ki", name: "열왕기상", shortName: "왕상", testament: "OT", chapters: 22 },
  { code: "2KI", bskoreaCode: "2ki", name: "열왕기하", shortName: "왕하", testament: "OT", chapters: 25 },
  { code: "1CH", bskoreaCode: "1ch", name: "역대상", shortName: "대상", testament: "OT", chapters: 29 },
  { code: "2CH", bskoreaCode: "2ch", name: "역대하", shortName: "대하", testament: "OT", chapters: 36 },
  { code: "EZR", bskoreaCode: "ezr", name: "에스라", shortName: "스", testament: "OT", chapters: 10 },
  { code: "NEH", bskoreaCode: "neh", name: "느헤미야", shortName: "느", testament: "OT", chapters: 13 },
  { code: "EST", bskoreaCode: "est", name: "에스더", shortName: "에", testament: "OT", chapters: 10 },
  { code: "JOB", bskoreaCode: "job", name: "욥기", shortName: "욥", testament: "OT", chapters: 42 },
  { code: "PSA", bskoreaCode: "psa", name: "시편", shortName: "시", testament: "OT", chapters: 150 },
  { code: "PRO", bskoreaCode: "pro", name: "잠언", shortName: "잠", testament: "OT", chapters: 31 },
  { code: "ECC", bskoreaCode: "ecc", name: "전도서", shortName: "전", testament: "OT", chapters: 12 },
  { code: "SNG", bskoreaCode: "sng", name: "아가", shortName: "아", testament: "OT", chapters: 8 },
  { code: "ISA", bskoreaCode: "isa", name: "이사야", shortName: "사", testament: "OT", chapters: 66 },
  { code: "JER", bskoreaCode: "jer", name: "예레미야", shortName: "렘", testament: "OT", chapters: 52 },
  { code: "LAM", bskoreaCode: "lam", name: "예레미야애가", shortName: "애", testament: "OT", chapters: 5 },
  { code: "EZK", bskoreaCode: "ezk", name: "에스겔", shortName: "겔", testament: "OT", chapters: 48 },
  { code: "DAN", bskoreaCode: "dan", name: "다니엘", shortName: "단", testament: "OT", chapters: 12 },
  { code: "HOS", bskoreaCode: "hos", name: "호세아", shortName: "호", testament: "OT", chapters: 14 },
  { code: "JOL", bskoreaCode: "jol", name: "요엘", shortName: "욜", testament: "OT", chapters: 3 },
  { code: "AMO", bskoreaCode: "amo", name: "아모스", shortName: "암", testament: "OT", chapters: 9 },
  { code: "OBA", bskoreaCode: "oba", name: "오바댜", shortName: "옵", testament: "OT", chapters: 1 },
  { code: "JON", bskoreaCode: "jon", name: "요나", shortName: "욘", testament: "OT", chapters: 4 },
  { code: "MIC", bskoreaCode: "mic", name: "미가", shortName: "미", testament: "OT", chapters: 7 },
  { code: "NAM", bskoreaCode: "nam", name: "나훔", shortName: "나", testament: "OT", chapters: 3 },
  { code: "HAB", bskoreaCode: "hab", name: "하박국", shortName: "합", testament: "OT", chapters: 3 },
  { code: "ZEP", bskoreaCode: "zep", name: "스바냐", shortName: "습", testament: "OT", chapters: 3 },
  { code: "HAG", bskoreaCode: "hag", name: "학개", shortName: "학", testament: "OT", chapters: 2 },
  { code: "ZEC", bskoreaCode: "zec", name: "스가랴", shortName: "슥", testament: "OT", chapters: 14 },
  { code: "MAL", bskoreaCode: "mal", name: "말라기", shortName: "말", testament: "OT", chapters: 4 },

  // 신약 27권 (260장)
  { code: "MAT", bskoreaCode: "mat", name: "마태복음", shortName: "마", testament: "NT", chapters: 28 },
  { code: "MRK", bskoreaCode: "mrk", name: "마가복음", shortName: "막", testament: "NT", chapters: 16 },
  { code: "LUK", bskoreaCode: "luk", name: "누가복음", shortName: "눅", testament: "NT", chapters: 24 },
  { code: "JHN", bskoreaCode: "jhn", name: "요한복음", shortName: "요", testament: "NT", chapters: 21 },
  { code: "ACT", bskoreaCode: "act", name: "사도행전", shortName: "행", testament: "NT", chapters: 28 },
  { code: "ROM", bskoreaCode: "rom", name: "로마서", shortName: "롬", testament: "NT", chapters: 16 },
  { code: "1CO", bskoreaCode: "1co", name: "고린도전서", shortName: "고전", testament: "NT", chapters: 16 },
  { code: "2CO", bskoreaCode: "2co", name: "고린도후서", shortName: "고후", testament: "NT", chapters: 13 },
  { code: "GAL", bskoreaCode: "gal", name: "갈라디아서", shortName: "갈", testament: "NT", chapters: 6 },
  { code: "EPH", bskoreaCode: "eph", name: "에베소서", shortName: "엡", testament: "NT", chapters: 6 },
  { code: "PHP", bskoreaCode: "php", name: "빌립보서", shortName: "빌", testament: "NT", chapters: 4 },
  { code: "COL", bskoreaCode: "col", name: "골로새서", shortName: "골", testament: "NT", chapters: 4 },
  { code: "1TH", bskoreaCode: "1th", name: "데살로니가전서", shortName: "살전", testament: "NT", chapters: 5 },
  { code: "2TH", bskoreaCode: "2th", name: "데살로니가후서", shortName: "살후", testament: "NT", chapters: 3 },
  { code: "1TI", bskoreaCode: "1ti", name: "디모데전서", shortName: "딤전", testament: "NT", chapters: 6 },
  { code: "2TI", bskoreaCode: "2ti", name: "디모데후서", shortName: "딤후", testament: "NT", chapters: 4 },
  { code: "TIT", bskoreaCode: "tit", name: "디도서", shortName: "딛", testament: "NT", chapters: 3 },
  { code: "PHM", bskoreaCode: "phm", name: "빌레몬서", shortName: "몬", testament: "NT", chapters: 1 },
  { code: "HEB", bskoreaCode: "heb", name: "히브리서", shortName: "히", testament: "NT", chapters: 13 },
  { code: "JAS", bskoreaCode: "jas", name: "야고보서", shortName: "약", testament: "NT", chapters: 5 },
  { code: "1PE", bskoreaCode: "1pe", name: "베드로전서", shortName: "벧전", testament: "NT", chapters: 5 },
  { code: "2PE", bskoreaCode: "2pe", name: "베드로후서", shortName: "벧후", testament: "NT", chapters: 3 },
  { code: "1JN", bskoreaCode: "1jn", name: "요한일서", shortName: "요일", testament: "NT", chapters: 5 },
  { code: "2JN", bskoreaCode: "2jn", name: "요한이서", shortName: "요이", testament: "NT", chapters: 1 },
  { code: "3JN", bskoreaCode: "3jn", name: "요한삼서", shortName: "요삼", testament: "NT", chapters: 1 },
  { code: "JUD", bskoreaCode: "jud", name: "유다서", shortName: "유", testament: "NT", chapters: 1 },
  { code: "REV", bskoreaCode: "rev", name: "요한계시록", shortName: "계", testament: "NT", chapters: 22 },
] as const;

export const TOTAL_OT_CHAPTERS = 929;
export const TOTAL_NT_CHAPTERS = 260;
export const TOTAL_BIBLE_CHAPTERS = 1189;

export const BIBLE_BOOK_BY_CODE: ReadonlyMap<string, BibleBook> = new Map(
  BIBLE_BOOKS.map((b) => [b.code, b])
);

export function makeChapterKey(bookCode: string, chapter: number): string {
  return `${bookCode}-${chapter}`;
}

export function parseChapterKey(
  key: string
): { book: BibleBook; chapter: number } | null {
  const idx = key.lastIndexOf("-");
  if (idx <= 0) return null;
  const code = key.slice(0, idx);
  const chap = Number.parseInt(key.slice(idx + 1), 10);
  const book = BIBLE_BOOK_BY_CODE.get(code);
  if (!book || Number.isNaN(chap) || chap < 1 || chap > book.chapters) {
    return null;
  }
  return { book, chapter: chap };
}

export function getBookChapterKeys(book: BibleBook): string[] {
  const keys: string[] = [];
  for (let c = 1; c <= book.chapters; c++) {
    keys.push(makeChapterKey(book.code, c));
  }
  return keys;
}

function fillChapterUrl(
  template: string,
  bookCode: string,
  chapter: number
): string {
  return sanitizeExternalUrl(
    template
      .trim()
      .replace(/\{book\}/g, encodeURIComponent(bookCode))
      .replace(/\{chap\}/g, String(chapter))
  );
}

export function buildBibleReadingUrl(
  template: string | null | undefined,
  bookCode: string,
  chapter: number
): string {
  return (
    fillChapterUrl(template ?? "", bookCode, chapter) ||
    fillChapterUrl(DEFAULT_BIBLE_READING_URL_TEMPLATE, bookCode, chapter)
  );
}

export function buildBibleAudioUrl(
  template: string | null | undefined,
  bookCode: string,
  chapter: number
): string {
  return (
    fillChapterUrl(template ?? "", bookCode, chapter) ||
    fillChapterUrl(DEFAULT_BIBLE_AUDIO_URL, bookCode, chapter)
  );
}

/** 장마다 다른 주소로 열리는지 (채널 주소 하나만 적어 둔 교회도 있습니다) */
export function opensByChapter(template: string): boolean {
  return template.includes("{chap}");
}

/** 장 키 목록을 읽기 쉬운 한국어 범위(예: "창세기 1~3장", "출애굽기 39~40장 · 레위기 1장")로 변환 */
export function formatChapterRangeLabel(chapterKeys: readonly string[]): string {
  if (chapterKeys.length === 0) return "";
  const groups: { book: BibleBook; start: number; end: number }[] = [];

  for (const key of chapterKeys) {
    const parsed = parseChapterKey(key);
    if (!parsed) continue;
    const last = groups[groups.length - 1];
    if (
      last &&
      last.book.code === parsed.book.code &&
      parsed.chapter === last.end + 1
    ) {
      last.end = parsed.chapter;
    } else {
      groups.push({
        book: parsed.book,
        start: parsed.chapter,
        end: parsed.chapter,
      });
    }
  }

  return groups
    .map((g) =>
      g.start === g.end
        ? `${g.book.name} ${g.start}장`
        : `${g.book.name} ${g.start}~${g.end}장`
    )
    .join(" · ");
}
