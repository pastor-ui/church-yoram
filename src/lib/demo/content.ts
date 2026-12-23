/** 체험용 요람 설정 · 메뉴 · 주보 · 영상 · 말씀카드 */

import type { YoutubeVideo } from "@/app/api/youtube/feed/route";
import {
  DEFAULT_YORAM_PUBLIC_SETTINGS,
  type YoramBulletin,
  type YoramPublicSettings,
} from "@/lib/types";

export function toYmd(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** 가장 가까운 지난 주일(오늘이 주일이면 오늘)에서 몇 주 전 */
export function demoSunday(weeksAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay() - weeksAgo * 7);
  return toYmd(d);
}

// 바이블프로젝트 한국어 공식 채널. 안내한 주소: https://bibleproject.com/Korean/
const BIBLE_PROJECT = "https://www.youtube.com/@BibleProjectKorean";

interface DemoChannel {
  title: string;
  url: string;
  videos: [videoId: string, title: string][];
}

const DEMO_CHANNELS: DemoChannel[] = [
  {
    title: "성경 개요",
    url: `${BIBLE_PROJECT}/videos`,
    videos: [
      ["dLv2ndgXrbo", "창세기 1~11장 개요"],
      ["p4Oh-rbc9rE", "창세기 12~50장 개요"],
      ["amAZ8ewil7g", "시편 개요"],
      ["szex2l67GwQ", "누가복음 1~9장 개요"],
      ["FJ2cCWKxgfM", "누가복음 10~24장 개요"],
    ],
  },
  {
    title: "예수님 이야기",
    url: `${BIBLE_PROJECT}/playlists`,
    videos: [
      ["-GV3YZHoN3Y", "누가복음 1~2장: 예수님의 탄생"],
      ["DwG1uabmv7Y", "누가복음 3~9장: 예수님의 세례"],
      ["RwMU7GkmJzE", "누가복음 9~19장: 탕자의 비유"],
      ["eeF2-OSO4YI", "누가복음 19~23장: 예수님의 십자가"],
      ["Q7EBk_CSm3g", "누가복음 24장: 예수님의 부활"],
    ],
  },
  {
    title: "성경 낱말 묵상",
    url: BIBLE_PROJECT,
    videos: [
      ["mrdFoGSWN1g", "샬롬: 평화"],
      ["kPxiBf3uTE4", "야할: 소망"],
      ["4G4pi_NC29Y", "아가페: 사랑"],
    ],
  },
];

/** 유튜브 목록 서버가 멈춰도 체험 화면이 비지 않도록, 고른 영상을 그대로 돌려줍니다. */
export function demoVideos(url: string): YoutubeVideo[] {
  const channel = DEMO_CHANNELS.find((c) => c.url === url);
  return (channel?.videos ?? []).map(([videoId, title]) => ({
    videoId,
    title,
    publishedAt: "",
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
  }));
}

export function demoSettings(): YoramPublicSettings {
  return {
    ...DEFAULT_YORAM_PUBLIC_SETTINGS,
    notice_banner_enabled: true,
    notice_banner_text:
      "이번 주일 예배 후 온 교우가 함께 식사합니다. 처음 오신 분도 편하게 함께해 주세요.",
    youtube_layout: "auto",
    youtube_channels: DEMO_CHANNELS.map((channel, i) => ({
      id: `demo-yt-${i + 1}`,
      title: channel.title,
      subtitle: "바이블프로젝트",
      url: channel.url,
      icon: "youtube",
      enabled: true,
      sort_order: (i + 1) * 10,
    })),
    bulletin_source: "direct_upload",
    bulletin_split_mode: "fold3_booklet",
    // 읽기표가 늘 진행 중으로 보이도록 여는 해를 씁니다
    bible_plan_year: new Date().getFullYear(),
    offering_bank_name: "체험은행",
    offering_account_number: "000-0000-0000-00",
    offering_account_holder: "체험교회",
    offering_note: "체험용으로 지어낸 계좌입니다. 실제로 보내실 수 없습니다.",
  };
}

export function demoBulletins(): YoramBulletin[] {
  return [0, 1].map((weeksAgo) => {
    const date = demoSunday(weeksAgo);
    const file = `/demo/bulletin-${weeksAgo + 1}`;
    return {
      id: `demo-bulletin-${date}`,
      bulletin_date: date,
      title: "",
      page_urls: [`${file}-outer.webp`, `${file}-inner.webp`],
      created_at: `${date}T00:00:00.000Z`,
    };
  });
}

export const DEMO_VERSE_CARDS = [
  { url: "/demo/card-green.jpg", label: "시편 23:1" },
  { url: "/demo/card-blue.jpg", label: "시편 121:2" },
  { url: "/demo/card-rose.jpg", label: "빌립보서 4:13" },
];
