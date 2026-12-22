import { getSupabaseClient } from "./supabase";
import {
  DEFAULT_YORAM_CARDS,
  DEFAULT_YORAM_PUBLIC_SETTINGS,
  type YoramBootstrapData,
  type YoramBulletin,
  type YoramCard,
  type YoramPublicSettings,
  type YoramYoutubeChannel,
} from "./types";

const DEFAULT_CHURCH_NAME = "모바일 교회 요람";
const DEFAULT_GROUP_LABEL = "목장";

function normalizeYoutubeChannels(raw: unknown): YoramYoutubeChannel[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item, idx) => ({
      id: typeof item.id === "string" && item.id ? item.id : `yt-${idx}`,
      title: typeof item.title === "string" ? item.title : "",
      subtitle: typeof item.subtitle === "string" ? item.subtitle : "",
      url: typeof item.url === "string" ? item.url : "",
      icon: typeof item.icon === "string" ? item.icon : "youtube",
      enabled: typeof item.enabled === "boolean" ? item.enabled : true,
      sort_order: typeof item.sort_order === "number" ? item.sort_order : idx * 10,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);
}

function normalizeSettings(raw: Record<string, unknown> | null): YoramPublicSettings {
  if (!raw) return DEFAULT_YORAM_PUBLIC_SETTINGS;

  const layout =
    raw.youtube_layout === "row" ||
    raw.youtube_layout === "grid2" ||
    raw.youtube_layout === "auto"
      ? raw.youtube_layout
      : "auto";

  const bulletinSource =
    raw.bulletin_source === "direct_upload" ? "direct_upload" : "google_drive";

  return {
    id: typeof raw.id === "number" ? raw.id : 1,
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : true,
    notice_banner_enabled: Boolean(raw.notice_banner_enabled),
    notice_banner_text:
      typeof raw.notice_banner_text === "string" ? raw.notice_banner_text : "",
    youtube_layout: layout,
    youtube_channels: normalizeYoutubeChannels(raw.youtube_channels),
    bulletin_source: bulletinSource,
    bulletin_drive_folder_id:
      typeof raw.bulletin_drive_folder_id === "string"
        ? raw.bulletin_drive_folder_id
        : "",
    bulletin_split_spread: Boolean(raw.bulletin_split_spread),
    bulletin_keep_weeks:
      typeof raw.bulletin_keep_weeks === "number" && raw.bulletin_keep_weeks >= 1
        ? raw.bulletin_keep_weeks
        : 5,
    bible_reading_url_template:
      typeof raw.bible_reading_url_template === "string" &&
      raw.bible_reading_url_template.trim()
        ? raw.bible_reading_url_template
        : DEFAULT_YORAM_PUBLIC_SETTINGS.bible_reading_url_template,
    bible_audio_url:
      typeof raw.bible_audio_url === "string" && raw.bible_audio_url.trim()
        ? raw.bible_audio_url
        : DEFAULT_YORAM_PUBLIC_SETTINGS.bible_audio_url,
    bible_plan_enabled:
      typeof raw.bible_plan_enabled === "boolean" ? raw.bible_plan_enabled : true,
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
    offering_note: typeof raw.offering_note === "string" ? raw.offering_note : "",
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : undefined,
  };
}

/**
 * 공개 설정(yoram_public_settings), 카드(yoram_cards), 교회명을 로드합니다.
 * - Supabase 미연결 또는 yoram_addon.sql 미적용 시에도 깨지지 않고 안전한 범용 폴백을 반환합니다.
 */
export async function loadYoramConfig(): Promise<YoramBootstrapData> {
  const envChurchName = process.env.NEXT_PUBLIC_CHURCH_NAME?.trim();
  const baseChurchName = envChurchName || DEFAULT_CHURCH_NAME;

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      churchName: baseChurchName,
      groupLabel: DEFAULT_GROUP_LABEL,
      settings: DEFAULT_YORAM_PUBLIC_SETTINGS,
      cards: DEFAULT_YORAM_CARDS,
      isFallback: true,
    };
  }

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
        .eq("enabled", true)
        .order("sort_order", { ascending: true })
        .order("card_key", { ascending: true }),
    ]);

    const hasDbError = Boolean(settingsRes.error) && Boolean(cardsRes.error);
    if (hasDbError) {
      return {
        churchName: baseChurchName,
        groupLabel: DEFAULT_GROUP_LABEL,
        settings: DEFAULT_YORAM_PUBLIC_SETTINGS,
        cards: DEFAULT_YORAM_CARDS,
        isFallback: true,
      };
    }

    const settings = settingsRes.error
      ? DEFAULT_YORAM_PUBLIC_SETTINGS
      : normalizeSettings(settingsRes.data as Record<string, unknown> | null);

    const cards: YoramCard[] =
      cardsRes.error || !Array.isArray(cardsRes.data)
        ? DEFAULT_YORAM_CARDS
        : (cardsRes.data as YoramCard[]);

    let churchName = baseChurchName;
    let groupLabel = DEFAULT_GROUP_LABEL;

    // 서버 환경에서만 선택적으로 church_settings 조회 시도 (미존재·권한 제한 시 조용히 폴백)
    if (typeof window === "undefined") {
      try {
        const churchRes = await supabase
          .from("church_settings")
          .select("*")
          .limit(1)
          .maybeSingle();

        if (!churchRes.error && churchRes.data && typeof churchRes.data === "object") {
          const row = churchRes.data as Record<string, unknown>;
          const dbChurchName =
            (typeof row.church_name === "string" && row.church_name.trim()) ||
            (typeof row.name === "string" && row.name.trim()) ||
            "";
          if (dbChurchName) churchName = dbChurchName;

          const dbGroupLabel =
            (typeof row.small_group_label === "string" &&
              row.small_group_label.trim()) ||
            (typeof row.group_label === "string" && row.group_label.trim()) ||
            (typeof row.cell_group_label === "string" &&
              row.cell_group_label.trim()) ||
            "";
          if (dbGroupLabel) groupLabel = dbGroupLabel;
        }
      } catch {
        // church_settings 뷰/테이블이 없는 배포본에서는 정상적으로 기본값 유지
      }
    }

    // yoram_cards 의 group_care 카드 제목에 사용자 지정 소그룹 호칭이 있다면 반영
    const groupCard = cards.find((c) => c.card_key === "group_care");
    if (groupCard && groupLabel === DEFAULT_GROUP_LABEL) {
      const m = groupCard.title.match(/^([가-힣A-Za-z0-9]+)\s*돌봄/);
      if (m?.[1]) groupLabel = m[1];
    }

    return {
      churchName,
      groupLabel,
      settings,
      cards,
      isFallback: false,
    };
  } catch {
    return {
      churchName: baseChurchName,
      groupLabel: DEFAULT_GROUP_LABEL,
      settings: DEFAULT_YORAM_PUBLIC_SETTINGS,
      cards: DEFAULT_YORAM_CARDS,
      isFallback: true,
    };
  }
}

/**
 * 직접 업로드 모드용 최근 주보 목록(yoram_bulletins) 로드
 */
export async function loadDirectBulletins(
  limitCount = 5
): Promise<YoramBulletin[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from("yoram_bulletins")
      .select("id, bulletin_date, title, page_urls, created_at")
      .order("bulletin_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(Math.max(1, Math.min(limitCount, 52)));

    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      id: String(row.id),
      bulletin_date: String(row.bulletin_date),
      title: typeof row.title === "string" ? row.title : "",
      page_urls: Array.isArray(row.page_urls)
        ? row.page_urls.filter((u): u is string => typeof u === "string")
        : [],
      created_at: String(row.created_at),
    }));
  } catch {
    return [];
  }
}
