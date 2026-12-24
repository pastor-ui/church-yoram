/**
 * Supabase yoram_addon.sql 및 church-admin 최신 메타 구조 100% 일치 타입 정의
 */

export type YoramYoutubeLayout = "auto" | "row" | "grid2";
export type YoramBulletinSource = "google_drive" | "direct_upload";
export type YoramBulletinSplitMode = "single" | "split2" | "fold3_booklet";
export type YoramBulletinCoverSheet = 1 | 2;
export type YoramCardSection =
  | "hero"
  | "primary"
  | "media"
  | "secondary"
  | "footer";
export type YoramCardVisibility = "public" | "member" | "leader";
export type YoramPrayerTarget = "pastor_only" | "pastor_and_leader";

export interface YoramTemplatePageAdjust {
  /** 가로 이동 (%) : -10.0 ~ +10.0 */
  x: number;
  /** 세로 이동 (%) : -10.0 ~ +10.0 */
  y: number;
  /** 가로 크기 (%) : 85.0 ~ 115.0 */
  scaleX: number;
  /** 세로 크기 (%) : 85.0 ~ 115.0 */
  scaleY: number;
}

export interface YoramTemplateOverlay {
  enabled: boolean;
  page1ImageUrl: string;
  page2ImageUrl: string;
  page1Adjust: YoramTemplatePageAdjust;
  page2Adjust: YoramTemplatePageAdjust;
}

export interface YoramBulletinSplitConfig {
  splitMode: YoramBulletinSplitMode;
  coverSheet: YoramBulletinCoverSheet;
  templateOverlay: YoramTemplateOverlay;
}

export interface YoramYoutubeChannel {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  icon: string;
  enabled: boolean;
  sort_order: number;
}

/** public.yoram_public_settings 뷰 컬럼 + bulletin 분할 메타 통합 타입 */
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
  bulletin_split_mode: YoramBulletinSplitMode;
  bulletin_cover_sheet: YoramBulletinCoverSheet;
  bulletin_template_overlay: YoramTemplateOverlay;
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
// 교인 인증 보안 RPC 8종 시그니처 타입
// =====================================================================

export interface YoramSessionMember {
  id: string;
  name: string;
  position: string;
  group_id: string;
  group_name: string;
}

export interface YoramVerifyMemberResponse {
  ok: boolean;
  token?: string;
  member?: YoramSessionMember;
  message?: string;
  /** 교회 암호가 비어 있거나 틀렸을 때 true */
  password_required?: boolean;
}

export interface YoramValidateSessionResponse {
  ok: boolean;
  member?: YoramSessionMember;
}

export interface YoramDirectoryRow {
  id: string;
  name: string;
  position: string;
  group_id: string;
  group_name: string;
  team_names: string[];
  phone: string;
  /** 사진은 명단에 담지 않고, 화면에 보일 때 따로 받습니다 (directory/member-photos.ts) */
  has_photo: boolean;
  household_name: string;
  family_member_ids: string[];
  birth_mmdd: string | null;
  /** birth_mmdd가 음력 날짜인지 */
  birth_is_lunar?: boolean;
}

export interface YoramBirthdayRow {
  id: string;
  name: string;
  position: string;
  group_name: string;
  /** 이번 달 며칠인지 (음력 생일은 올해 양력 날짜) */
  birth_day: number;
}

export interface YoramLunarBirthdayRow {
  id: string;
  name: string;
  position: string;
  group_name: string;
  birth_month: number;
  birth_day: number;
}

export interface YoramBibleProgressRow {
  chapter_key: string;
  checked_at: string;
}

export interface YoramToggleBibleResponse {
  ok: boolean;
  total_checked?: number;
  message?: string;
}

/** 완독 인증서에 넣을 내용. 그 범위를 다 읽은 교인에게만 옵니다 */
export interface YoramCertificateResponse {
  ok: boolean;
  message?: string;
  pastor_name?: string;
  pastor_title?: string;
  /** 교회 직인 그림 (휴대폰 인증서에 넣도록 켠 교회만) */
  seal?: string | null;
}

export interface YoramSubmitPrayerResponse {
  ok: boolean;
  id?: string;
  message?: string;
}

export interface YoramSubmitProfileRequestResponse {
  ok: boolean;
  id?: string;
  message?: string;
}

/**
 * 공동체성경읽기(드라마바이블) 공식 페이지.
 * 대한성서공회의 허락을 받은 개역개정 본문과 듣기가 장마다 한 화면에 있습니다.
 */
const PRS_CHAPTER_URL_TEMPLATE = "https://prs.app/ko/bible/{book}.{chap}.nkrv";

export const DEFAULT_BIBLE_READING_URL_TEMPLATE = PRS_CHAPTER_URL_TEMPLATE;
export const DEFAULT_BIBLE_AUDIO_URL = PRS_CHAPTER_URL_TEMPLATE;

/** 예전 기본값. 없는 유튜브 채널이라, 저장되어 있으면 새 기본값으로 바꿔 씁니다. */
export const RETIRED_BIBLE_AUDIO_URL = "https://www.youtube.com/@dramabible";

export const DEFAULT_TEMPLATE_PAGE_ADJUST: YoramTemplatePageAdjust = {
  x: 0,
  y: 0,
  scaleX: 100,
  scaleY: 100,
};

export const DEFAULT_TEMPLATE_OVERLAY: YoramTemplateOverlay = {
  enabled: false,
  page1ImageUrl: "",
  page2ImageUrl: "",
  page1Adjust: { ...DEFAULT_TEMPLATE_PAGE_ADJUST },
  page2Adjust: { ...DEFAULT_TEMPLATE_PAGE_ADJUST },
};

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
  bulletin_split_mode: "single",
  bulletin_cover_sheet: 1,
  bulletin_template_overlay: {
    ...DEFAULT_TEMPLATE_OVERLAY,
    page1Adjust: { ...DEFAULT_TEMPLATE_PAGE_ADJUST },
    page2Adjust: { ...DEFAULT_TEMPLATE_PAGE_ADJUST },
  },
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
    link_url: '{"splitMode":"single","coverSheet":1}',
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

function clampOverlayNumber(
  val: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.min(max, Math.max(min, n)) * 10) / 10;
}

export function normalizeTemplatePageAdjust(
  raw: unknown
): YoramTemplatePageAdjust {
  const obj = (
    raw && typeof raw === "object" ? raw : {}
  ) as Partial<YoramTemplatePageAdjust>;
  return {
    x: clampOverlayNumber(obj.x, -10, 10, 0),
    y: clampOverlayNumber(obj.y, -10, 10, 0),
    scaleX: clampOverlayNumber(obj.scaleX, 85, 115, 100),
    scaleY: clampOverlayNumber(obj.scaleY, 85, 115, 100),
  };
}

export function normalizeTemplateOverlay(raw: unknown): YoramTemplateOverlay {
  const obj = (
    raw && typeof raw === "object" ? raw : {}
  ) as Partial<YoramTemplateOverlay>;
  return {
    enabled: obj.enabled === true,
    page1ImageUrl:
      typeof obj.page1ImageUrl === "string" ? obj.page1ImageUrl.trim() : "",
    page2ImageUrl:
      typeof obj.page2ImageUrl === "string" ? obj.page2ImageUrl.trim() : "",
    page1Adjust: normalizeTemplatePageAdjust(obj.page1Adjust),
    page2Adjust: normalizeTemplatePageAdjust(obj.page2Adjust),
  };
}

/**
 * 주보 상세 분할·바탕 합성 설정(splitMode · coverSheet · templateOverlay)을
 * yoram_cards('bulletin').link_url JSON에서 파싱
 * (church-admin 무중단 저장 구조와 100% 동일)
 */
export function parseBulletinSplitConfig(
  bulletinCard: Pick<YoramCard, "link_url"> | null | undefined,
  legacySplitSpread: boolean
): YoramBulletinSplitConfig {
  const raw = (bulletinCard?.link_url ?? "").trim();
  if (raw.startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as Partial<YoramBulletinSplitConfig>;
      const splitMode: YoramBulletinSplitMode =
        parsed.splitMode === "single" ||
        parsed.splitMode === "split2" ||
        parsed.splitMode === "fold3_booklet"
          ? parsed.splitMode
          : legacySplitSpread
            ? "split2"
            : "single";
      const coverSheet: YoramBulletinCoverSheet =
        parsed.coverSheet === 2 ? 2 : 1;
      const templateOverlay = normalizeTemplateOverlay(parsed.templateOverlay);
      return { splitMode, coverSheet, templateOverlay };
    } catch {
      // ignore invalid json and fallback
    }
  }
  return {
    splitMode: legacySplitSpread ? "split2" : "single",
    coverSheet: 1,
    templateOverlay: normalizeTemplateOverlay(null),
  };
}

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
