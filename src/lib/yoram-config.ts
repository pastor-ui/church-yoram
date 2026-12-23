import { demo } from "./demo";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import {
  DEFAULT_YORAM_CARDS,
  DEFAULT_YORAM_PUBLIC_SETTINGS,
  normalizeTemplateOverlay,
  parseBulletinSplitConfig,
  RETIRED_BIBLE_AUDIO_URL,
  type YoramBootstrapData,
  type YoramBulletin,
  type YoramBulletinCoverSheet,
  type YoramBulletinSplitMode,
  type YoramCard,
  type YoramPublicSettings,
  type YoramYoutubeChannel,
} from "./types";

const DEFAULT_CHURCH_NAME = demo?.churchName ?? "모바일 교회 요람";
const DEFAULT_GROUP_LABEL = "목장";

function normalizeYoutubeChannels(raw: unknown): YoramYoutubeChannel[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object")
    )
    .map((item, idx) => ({
      id: typeof item.id === "string" && item.id ? item.id : `yt-${idx}`,
      title: typeof item.title === "string" ? item.title : "",
      subtitle: typeof item.subtitle === "string" ? item.subtitle : "",
      url: typeof item.url === "string" ? item.url : "",
      icon: typeof item.icon === "string" ? item.icon : "youtube",
      enabled: typeof item.enabled === "boolean" ? item.enabled : true,
      sort_order:
        typeof item.sort_order === "number" ? item.sort_order : idx * 10,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);
}

/** page_urls 컬럼 정규화 (배열 · 단일 URL 문자열 · JSON 문자열 모두 호환) */
export function normalizeBulletinPageUrls(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter(
      (u: unknown): u is string => typeof u === "string" && u.trim() !== ""
    );
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (u: unknown): u is string =>
              typeof u === "string" && u.trim() !== ""
          );
        }
      } catch {
        // fall through
      }
    }
    return [trimmed];
  }
  return [];
}

function normalizeSettings(
  raw: Record<string, unknown> | null,
  bulletinCard?: Pick<YoramCard, "link_url"> | null
): YoramPublicSettings {
  if (!raw) {
    const fallbackSplit = parseBulletinSplitConfig(bulletinCard, false);
    return {
      ...DEFAULT_YORAM_PUBLIC_SETTINGS,
      bulletin_split_mode: fallbackSplit.splitMode,
      bulletin_cover_sheet: fallbackSplit.coverSheet,
      bulletin_template_overlay: fallbackSplit.templateOverlay,
    };
  }

  const layout =
    raw.youtube_layout === "row" ||
    raw.youtube_layout === "grid2" ||
    raw.youtube_layout === "auto"
      ? raw.youtube_layout
      : "auto";

  const bulletinSource =
    raw.bulletin_source === "direct_upload" ? "direct_upload" : "google_drive";

  const legacySplitSpread = Boolean(raw.bulletin_split_spread);
  const parsedFromCard = parseBulletinSplitConfig(
    bulletinCard,
    legacySplitSpread
  );
  const splitMode: YoramBulletinSplitMode =
    raw.bulletin_split_mode === "single" ||
    raw.bulletin_split_mode === "split2" ||
    raw.bulletin_split_mode === "fold3_booklet"
      ? raw.bulletin_split_mode
      : parsedFromCard.splitMode;
  const coverSheet: YoramBulletinCoverSheet =
    raw.bulletin_cover_sheet === 2 || raw.bulletin_cover_sheet === 1
      ? raw.bulletin_cover_sheet
      : parsedFromCard.coverSheet;
  const templateOverlay = raw.bulletin_template_overlay
    ? normalizeTemplateOverlay(raw.bulletin_template_overlay)
    : parsedFromCard.templateOverlay;

  // notice_banner_enabled / notice_enabled 양쪽 호환 보장
  const noticeEnabled = Boolean(
    raw.notice_banner_enabled ?? raw.notice_enabled ?? false
  );
  const noticeTextRaw = raw.notice_banner_text ?? raw.notice_text ?? "";
  const noticeText = typeof noticeTextRaw === "string" ? noticeTextRaw : "";

  return {
    id: typeof raw.id === "number" ? raw.id : 1,
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : true,
    notice_banner_enabled: noticeEnabled,
    notice_banner_text: noticeText,
    youtube_layout: layout,
    youtube_channels: normalizeYoutubeChannels(raw.youtube_channels),
    bulletin_source: bulletinSource,
    bulletin_drive_folder_id:
      typeof raw.bulletin_drive_folder_id === "string"
        ? raw.bulletin_drive_folder_id
        : "",
    bulletin_split_spread: splitMode === "split2" || legacySplitSpread,
    bulletin_split_mode: splitMode,
    bulletin_cover_sheet: coverSheet,
    bulletin_template_overlay: templateOverlay,
    bulletin_keep_weeks:
      typeof raw.bulletin_keep_weeks === "number" &&
      raw.bulletin_keep_weeks >= 1
        ? raw.bulletin_keep_weeks
        : 5,
    bible_reading_url_template:
      typeof raw.bible_reading_url_template === "string" &&
      raw.bible_reading_url_template.trim()
        ? raw.bible_reading_url_template
        : DEFAULT_YORAM_PUBLIC_SETTINGS.bible_reading_url_template,
    bible_audio_url:
      typeof raw.bible_audio_url === "string" &&
      raw.bible_audio_url.trim() &&
      raw.bible_audio_url.trim() !== RETIRED_BIBLE_AUDIO_URL
        ? raw.bible_audio_url
        : DEFAULT_YORAM_PUBLIC_SETTINGS.bible_audio_url,
    bible_plan_enabled:
      typeof raw.bible_plan_enabled === "boolean"
        ? raw.bible_plan_enabled
        : true,
    bible_plan_year:
      typeof raw.bible_plan_year === "number" ? raw.bible_plan_year : 2027,
    homepage_url: typeof raw.homepage_url === "string" ? raw.homepage_url : "",
    offering_bank_name:
      typeof raw.offering_bank_name === "string" ? raw.offering_bank_name : "",
    offering_account_number:
      typeof raw.offering_account_number === "string"
        ? raw.offering_account_number
        : "",
    offering_account_holder:
      typeof raw.offering_account_holder === "string"
        ? raw.offering_account_holder
        : "",
    offering_note:
      typeof raw.offering_note === "string" ? raw.offering_note : "",
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : undefined,
  };
}

/** 교회 설정에 저장한 교회 이름 (yoram_addon.sql 이 예전 버전이면 빈 글자) */
function readChurchName(raw: Record<string, unknown> | null): string {
  return typeof raw?.church_name === "string" ? raw.church_name.trim() : "";
}

function buildFallbackConfig(): YoramBootstrapData {
  return {
    churchName: process.env.NEXT_PUBLIC_CHURCH_NAME?.trim() || DEFAULT_CHURCH_NAME,
    groupLabel: DEFAULT_GROUP_LABEL,
    settings: DEFAULT_YORAM_PUBLIC_SETTINGS,
    cards: DEFAULT_YORAM_CARDS,
    isFallback: true,
  };
}

/**
 * 공개 설정(yoram_public_settings)과 카드(yoram_cards)를 DB에서 한 번에 읽습니다.
 * - 둘 중 하나라도 읽지 못하면 null을 돌려주고, 대체 화면을 쓸지는 호출하는 쪽이 정합니다.
 */
export async function fetchYoramConfig(): Promise<YoramBootstrapData | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const [settingsRes, cardsRes] = await Promise.all([
      supabase
        .from("yoram_public_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle(),
      supabase
        .from("yoram_cards")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("card_key", { ascending: true }),
    ]);

    if (settingsRes.error || cardsRes.error || !Array.isArray(cardsRes.data)) {
      return null;
    }

    const allCards = cardsRes.data as YoramCard[];

    // bulletin 카드가 홈에서 꺼져 있더라도 /bulletin 페이지에서 분할 메타(splitMode · coverSheet)를 읽을 수 있게 전체 목록에서 조회
    const bulletinCard = allCards.find((c) => c.card_key === "bulletin");

    // 소그룹 호칭은 "○○ 돌봄" 카드 제목에서 가져옵니다.
    const groupCard = allCards.find((c) => c.card_key === "group_care");
    const groupLabel =
      groupCard?.title.match(/^([가-힣A-Za-z0-9]+)\s*돌봄/)?.[1] ??
      DEFAULT_GROUP_LABEL;

    return {
      churchName:
        process.env.NEXT_PUBLIC_CHURCH_NAME?.trim() ||
        readChurchName(settingsRes.data) ||
        DEFAULT_CHURCH_NAME,
      groupLabel,
      settings: normalizeSettings(
        settingsRes.data as Record<string, unknown> | null,
        bulletinCard
      ),
      cards: allCards.filter((c) => c.enabled),
      isFallback: false,
    };
  } catch {
    return null;
  }
}

/** API 라우트용: DB를 읽지 못하면 기본값으로 대신합니다. */
export async function loadYoramConfig(): Promise<YoramBootstrapData> {
  return (await fetchYoramConfig()) ?? buildFallbackConfig();
}

/**
 * 미리 만들어 두는 페이지(revalidate)용.
 * - 페이지를 갱신하다가 DB를 읽지 못하면 오류를 던집니다. 그래야 Next.js가 기본값 화면을 저장하지 않고 직전의 정상 화면을 계속 보여 줍니다.
 * - 처음 빌드할 때는 직전 화면이 없으므로 기본값으로 만들고, 다음 갱신 때 채웁니다.
 */
export async function loadYoramConfigForPage(): Promise<YoramBootstrapData> {
  const config = await fetchYoramConfig();
  if (config) return config;
  if (isSupabaseConfigured() && !isBuildPhase()) {
    throw new Error("요람 설정을 읽지 못해 직전 화면을 유지합니다.");
  }
  return buildFallbackConfig();
}

function isBuildPhase(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

/**
 * 직접 업로드 모드용 최근 주보 목록(yoram_bulletins). 읽지 못하면 null을 돌려줍니다.
 */
export async function fetchDirectBulletins(
  limitCount = 5
): Promise<YoramBulletin[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from("yoram_bulletins")
      .select("id, bulletin_date, title, page_urls, created_at")
      .order("bulletin_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(Math.max(1, Math.min(limitCount, 52)));

    if (error || !Array.isArray(data)) return null;
    return data.map((row) => ({
      id: String(row.id),
      bulletin_date: String(row.bulletin_date),
      title: typeof row.title === "string" ? row.title : "",
      page_urls: normalizeBulletinPageUrls(row.page_urls),
      created_at: String(row.created_at),
    }));
  } catch {
    return null;
  }
}

/** 미리 만들어 두는 주보 페이지용. 오류 처리 방식은 loadYoramConfigForPage와 같습니다. */
export async function loadDirectBulletinsForPage(
  limitCount = 5
): Promise<YoramBulletin[]> {
  const bulletins = await fetchDirectBulletins(limitCount);
  if (bulletins) return bulletins;
  if (isSupabaseConfigured() && !isBuildPhase()) {
    throw new Error("주보 목록을 읽지 못해 직전 화면을 유지합니다.");
  }
  return [];
}
