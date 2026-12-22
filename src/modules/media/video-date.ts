import type { YoutubeVideo } from "@/app/api/youtube/feed/route";

function formatUploadMonthDay(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/**
 * 영상 제목에 포함된 실제 예배/게시 날짜(YYYY.MM.DD, YYYY-MM-DD 등)를 우선 추출하고,
 * 없을 때만 RSS 업로드일(publishedAt)을 반환.
 */
export function getVideoDateLabel({
  title: rawTitle,
  publishedAt,
}: Pick<YoutubeVideo, "title" | "publishedAt">): string {
  if (rawTitle) {
    const fullMatch = rawTitle.match(
      /(?:20\d{2}|19\d{2})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})/
    );
    if (fullMatch) {
      const m = Number(fullMatch[1]);
      const d = Number(fullMatch[2]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return `${m}월 ${d}일`;
      }
    }

    const shortMatch = rawTitle.match(
      /(?:^|[\s([\-/|])(2\d)[.\-/](\d{1,2})[.\-/](\d{1,2})(?=$|[\s)\]\-/|.])/
    );
    if (shortMatch) {
      const m = Number(shortMatch[2]);
      const d = Number(shortMatch[3]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return `${m}월 ${d}일`;
      }
    }
  }

  return formatUploadMonthDay(publishedAt);
}
