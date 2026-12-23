/** 체험 모드에서 쓰는 것을 한데 모은 곳. 앱에서는 이 파일 대신 "@/lib/demo"의 demo를 씁니다. */

import type { YoramAuthSession } from "@/lib/yoram-auth";
import { demoSession } from "./client";
import { DEMO_VERSE_CARDS } from "./content";

export { demoClient as client } from "./client";
export { demoVideos as videosFor, DEMO_VERSE_CARDS as verseCards } from "./content";
export {
  DEMO_LEADER_ACCOUNTS as leaderAccounts,
  DEMO_SIGN_IN as signIn,
} from "./people";

export const churchName = "체험교회";

const STARTED_KEY = "yoram-demo-started-v1";
const CARD_KEY = "yoram-demo-card-v1";

/** 처음 한 번만 true. 그 뒤로 인증을 풀거나 카드를 지우면 지운 대로 둡니다. */
function isFirstTime(key: string): boolean {
  try {
    if (window.localStorage.getItem(key)) return false;
    window.localStorage.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}

/** 처음 연 휴대폰이면 교인 인증과 읽을 범위가 정해진 상태로 시작합니다. */
export function firstSession(): YoramAuthSession | null {
  if (!isFirstTime(STARTED_KEY)) return null;
  window.localStorage.setItem(
    "yoram-bible-goal",
    `${new Date().getFullYear()}:ALL`
  );
  return { ...demoSession(), verifiedAt: new Date().toISOString() };
}

/** 처음 연 휴대폰이면 홈에 담아 둘 말씀카드 사진 */
export async function firstVerseCard(): Promise<Blob | null> {
  return isFirstTime(CARD_KEY)
    ? loadVerseCardImage(DEMO_VERSE_CARDS[0].url)
    : null;
}

export async function loadVerseCardImage(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("체험용 말씀카드를 불러오지 못했습니다.");
  return res.blob();
}

/** 이 휴대폰에 남은 체험 기록을 모두 지웁니다. */
export async function reset(): Promise<void> {
  for (const key of Object.keys(window.localStorage)) {
    if (key.startsWith("yoram-")) window.localStorage.removeItem(key);
  }
  const databases = [
    "church-yoram-verse-db",
    "church-yoram-directory-cache-v1",
  ];
  await Promise.all(
    databases.map(
      (name) =>
        new Promise<void>((resolve) => {
          const request = window.indexedDB.deleteDatabase(name);
          request.onsuccess = () => resolve();
          request.onerror = () => resolve();
          request.onblocked = () => resolve();
        })
    )
  );
}
