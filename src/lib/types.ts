/**
 * Supabase yoram_addon.sql 100% 일치 스키마 타입 정의
 * - 공개 뷰: yoram_public_settings
 * - 공개 테이블: yoram_cards, yoram_bulletins
 * - 3단계 보안 RPC 8종 시그니처 타입 포함
 */

export type YoramYoutubeLayout = "auto" | "row" | "grid2";
export type YoramBulletinSource = "google_drive" | "direct_upload";
export type YoramCardSection =
  | "hero"
  | "primary"
  | "media"
  | "secondary"
  | "footer";
export type YoramCardVisibility = "public" | "member" | "leader";
export type YoramPrayerTarget = "pastor_only" | "pastor_and_leader";

export interface YoramYoutubeChannel {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  icon: string;
  enabled: boolean;
  sort_order: number;
}

/** public.yoram_public_settings 뷰 컬럼과 1:1 일치 */
export interface YoramPublicSettings {
  id: number;
  enabled: boolean;
  notice_banner_enabled: boolean;
  notice_banner_text: string;
  youtube_layout: YoramYoutubeLayout;
  youtube_channels: YoramYoutubeChannel[];
  bulletin_source: YoramBulletinSource;
  bulletin_drive_folder_id: string;
  bulletin_split_spread: boolean;
  bulletin_keep_weeks: number;
  bible_reading_url_template: string;
  bible_audio_url: string;
  bible_plan_enabled: boolean;
  bible_plan_year: number;
  homepage_url: string;
  offering_bank_name: string;
  offering_account_number: string;
  offering_account_holder: string;
  offering_note: string;
  updated_at?: string;
}

/** public.yoram_cards 테이블 컬럼과 1:1 일치 */
export interface YoramCard {
  id: string;
  card_key: string;
  title: string;
  subtitle: string;
  icon: string;
  section: YoramCardSection;
  visibility: YoramCardVisibility;
  link_url: string;
  enabled: boolean;
  sort_order: number;
  updated_at?: string;
}

/** public.yoram_bulletins 테이블 컬럼과 1:1 일치 */
export interface YoramBulletin {
  id: string;
  bulletin_date: string; // YYYY-MM-DD
  title: string;
  page_urls: string[];
  created_at: string;
}

/** 홈·공통 페이지 초기화 데이터 */
export interface YoramBootstrapData {
  churchName: string;
  groupLabel: string;
  settings: YoramPublicSettings;
  cards: YoramCard[];
  isFallback: boolean;
}

// =====================================================================
// 3단계 교인 인증 보안 RPC 8종 시그니처 타입 (yoram_addon.sql 5절 일치)
// =====================================================================

export interface YoramSessionMember {
  id: string;
  name: string;
  position: string;
  group_id: string;
  group_name: string;
}

/** 1) yoram_verify_member(p_name, p_phone, p_birth6) */
export interface YoramVerifyMemberResponse {
  ok: boolean;
  token?: string;
  member?: YoramSessionMember;
  message?: string;
}

/** 2) yoram_validate_session(p_token) */
export interface YoramValidateSessionResponse {
  ok: boolean;
  member?: YoramSessionMember;
}

/** 3) yoram_get_directory(p_token) */
export interface YoramDirectoryRow {
  id: string;
  name: string;
  position: string;
  group_id: string;
  group_name: string;
  team_names: string[];
  phone: string;
  photo_url: string | null;
  household_name: string;
  family_member_ids: string[];
  birth_mmdd: string | null;
}

/** 4) yoram_get_birthdays(p_token, p_month) */
export interface YoramBirthdayRow {
  id: string;
  name: string;
  position: string;
  group_name: string;
  birth_day: number;
}

/** 5) yoram_get_bible_progress(p_token) */
export interface YoramBibleProgressRow {
  chapter_key: string;
  checked_at: string;
}

/** 6) yoram_toggle_bible_chapters(p_token, p_chapter_keys, p_checked) */
export interface YoramToggleBibleResponse {
  ok: boolean;
  total_checked?: number;
  message?: string;
}

/** 7) yoram_submit_prayer(p_token, p_target, p_content) */
export interface YoramSubmitPrayerResponse {
  ok: boolean;
  id?: string;
  message?: string;
}

/** 8) yoram_submit_profile_request(p_token, p_phone, p_photo_url, p_note) */
export interface YoramSubmitProfileRequestResponse {
  ok: boolean;
  id?: string;
  message?: string;
}

export const DEFAULT_BIBLE_READING_URL_TEMPLATE =
  "https://www.bskorea.or.kr/bible/korbibReadpage.php?version=GAE&book={book}&chap={chap}";

export const DEFAULT_BIBLE_AUDIO_URL = "https://www.youtube.com/@dramabible";

export const DEFAULT_YORAM_PUBLIC_SETTINGS: YoramPublicSettings = {
  id: 1,
  enabled: true,
  notice_banner_enabled: false,
  notice_banner_text: "",
  youtube_layout: "auto",
  youtube_channels: [],
  bulletin_source: "google_drive",
  bulletin_drive_folder_id: "",
  bulletin_split_spread: false,
  bulletin_keep_weeks: 5,
  bible_reading_url_template: DEFAULT_BIBLE_READING_URL_TEMPLATE,
  bible_audio_url: DEFAULT_BIBLE_AUDIO_URL,
  bible_plan_enabled: true,
  bible_plan_year: 2027,
  homepage_url: "",
  offering_bank_name: "",
  offering_account_number: "",
  offering_account_holder: "",
  offering_note: "",
};

export const BUILTIN_CARD_KEYS = new Set([
  "verse_card",
  "directory",
  "bible_check",
  "youtube",
  "bulletin",
  "prayer",
  "birthdays",
  "group_care",
  "homepage",
  "offering",
]);

export const DEFAULT_YORAM_CARDS: YoramCard[] = [
  {
    id: "seed-verse_card",
    card_key: "verse_card",
    title: "올 한해의 말씀",
    subtitle: "올해의 표어와 말씀 묵상",
    icon: "book-open",
    section: "hero",
    visibility: "public",
    link_url: "",
    enabled: true,
    sort_order: 10,
  },
  {
    id: "seed-directory",
    card_key: "directory",
    title: "교인 요람",
    subtitle: "성도 연락처와 소속 확인",
    icon: "users",
    section: "primary",
    visibility: "member",
    link_url: "",
    enabled: true,
    sort_order: 20,
  },
  {
    id: "seed-bible_check",
    card_key: "bible_check",
    title: "성경읽기 체크",
    subtitle: "매일 말씀 읽기와 1독 진도",
    icon: "book-check",
    section: "primary",
    visibility: "member",
    link_url: "",
    enabled: true,
    sort_order: 30,
  },
  {
    id: "seed-youtube",
    card_key: "youtube",
    title: "유튜브 채널",
    subtitle: "예배 실황과 설교 다시보기",
    icon: "youtube",
    section: "media",
    visibility: "public",
    link_url: "",
    enabled: true,
    sort_order: 40,
  },
  {
    id: "seed-bulletin",
    card_key: "bulletin",
    title: "이번주 주보",
    subtitle: "주일 예배 순서와 교회 소식",
    icon: "file-text",
    section: "media",
    visibility: "public",
    link_url: "",
    enabled: true,
    sort_order: 50,
  },
  {
    id: "seed-prayer",
    card_key: "prayer",
    title: "실시간 기도요청",
    subtitle: "목사님과 리더에게 기도 부탁",
    icon: "heart-handshake",
    section: "secondary",
    visibility: "member",
    link_url: "",
    enabled: true,
    sort_order: 60,
  },
  {
    id: "seed-birthdays",
    card_key: "birthdays",
    title: "이번 달 생일 성도",
    subtitle: "함께 축하하고 축복해요",
    icon: "cake",
    section: "secondary",
    visibility: "member",
    link_url: "",
    enabled: true,
    sort_order: 70,
  },
  {
    id: "seed-group_care",
    card_key: "group_care",
    title: "목장 돌봄·출석체크",
    subtitle: "리더 전용 출석·돌봄 관리",
    icon: "clipboard-check",
    section: "secondary",
    visibility: "leader",
    link_url: "",
    enabled: true,
    sort_order: 80,
  },
  {
    id: "seed-homepage",
    card_key: "homepage",
    title: "홈페이지",
    subtitle: "교회 공식 홈페이지 바로가기",
    icon: "globe",
    section: "footer",
    visibility: "public",
    link_url: "",
    enabled: true,
    sort_order: 90,
  },
  {
    id: "seed-offering",
    card_key: "offering",
    title: "헌금 계좌",
    subtitle: "온라인 헌금 계좌 안내",
    icon: "landmark",
    section: "footer",
    visibility: "public",
    link_url: "",
    enabled: true,
    sort_order: 100,
  },
];

/** 구글 드라이브 공유 링크 또는 폴더 ID에서 순수 폴더 ID 추출 */
export function extractGoogleDriveFolderId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (folderMatch?.[1]) return folderMatch[1];
  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idParamMatch?.[1]) return idParamMatch[1];
  return trimmed;
}

/** 안전한 외부 URL 검증 (http/https만 허용) */
export function sanitizeExternalUrl(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}
