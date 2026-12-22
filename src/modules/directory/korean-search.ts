const CHOSUNG_LIST = [
  "ㄱ",
  "ㄲ",
  "ㄴ",
  "ㄷ",
  "ㄸ",
  "ㄹ",
  "ㅁ",
  "ㅂ",
  "ㅃ",
  "ㅅ",
  "ㅆ",
  "ㅇ",
  "ㅈ",
  "ㅉ",
  "ㅊ",
  "ㅋ",
  "ㅌ",
  "ㅍ",
  "ㅎ",
] as const;

const CHOSUNG_SET = new Set<string>(CHOSUNG_LIST);

export function extractChosung(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const idx = Math.floor((code - 0xac00) / 588);
      out += CHOSUNG_LIST[idx] ?? ch;
    } else {
      out += ch.toLowerCase();
    }
  }
  return out;
}

export function isChosungOnlyQuery(query: string): boolean {
  const compact = query.replace(/\s+/g, "");
  if (!compact) return false;
  for (const ch of compact) {
    if (!CHOSUNG_SET.has(ch)) return false;
  }
  return true;
}

export function matchesKoreanQuery(target: string, rawQuery: string): boolean {
  const q = rawQuery.replace(/\s+/g, "").toLowerCase();
  if (!q) return true;

  const normalized = target.replace(/\s+/g, "").toLowerCase();
  if (normalized.includes(q)) return true;

  if (isChosungOnlyQuery(q)) {
    const targetChosung = extractChosung(normalized);
    return targetChosung.includes(q);
  }

  return false;
}
