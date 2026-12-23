import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase";
import { lunarDaysInMonth } from "@/lib/lunar";
import type {
  YoramBirthdayRow,
  YoramDirectoryRow,
  YoramLunarBirthdayRow,
} from "@/lib/types";
import {
  clearAll,
  readEntry,
  writeEntry,
  type CacheEntry,
  type MemberPhoto,
} from "./directory-db";
import { resetMemberPhotos } from "./member-photos";

const TTL_MS = 6 * 60 * 60 * 1000; // 6시간 캐시 (Supabase 트래픽 절약)

async function readCache<T>(key: string): Promise<CacheEntry<T> | null> {
  const entry = await readEntry<T>(key);
  return entry && Date.now() - entry.fetchedAt <= TTL_MS ? entry : null;
}

async function writeCache<T>(key: string, data: T[]): Promise<number> {
  const fetchedAt = Date.now();
  // 요람이 꺼져 있으면 서버가 빈 목록을 주므로, 다시 켠 뒤까지 빈 화면이 남지 않게 합니다
  if (data.length > 0) await writeEntry({ key, data, fetchedAt });
  return fetchedAt;
}

export async function clearDirectoryCache(): Promise<void> {
  await Promise.all([clearAll(), resetMemberPhotos()]);
}

/** 음력 생일 성도. DB에 이 기능이 아직 없으면(확장팩 재실행 전) 빈 목록, 못 받으면 null */
async function fetchLunarBirthdays(
  supabase: SupabaseClient,
  token: string
): Promise<YoramLunarBirthdayRow[] | null> {
  const { data, error } = await supabase.rpc("yoram_get_lunar_birthdays", {
    p_token: token,
  });
  if (error) return error.code === "PGRST202" ? [] : null;
  if (!Array.isArray(data)) return [];
  return data.map((r: Record<string, unknown>) => ({
    id: String(r.id ?? ""),
    name: String(r.name ?? ""),
    position: String(r.position ?? ""),
    group_name: String(r.group_name ?? ""),
    birth_month: Number(r.birth_month ?? 0),
    birth_day: Number(r.birth_day ?? 0),
  }));
}

/**
 * 사진을 뺀 교인 명단. 못 받으면 null
 * DB에 이 기능이 아직 없으면(확장팩 재실행 전) 사진까지 모두 담긴 예전 명단을 받습니다.
 */
async function fetchDirectoryRows(
  supabase: SupabaseClient,
  token: string
): Promise<Record<string, unknown>[] | null> {
  let { data, error } = await supabase.rpc("yoram_get_directory_list", {
    p_token: token,
  });
  if (error?.code === "PGRST202") {
    ({ data, error } = await supabase.rpc("yoram_get_directory", {
      p_token: token,
    }));
  }
  if (error) return null;
  return Array.isArray(data) ? data : [];
}

/** 예전 명단에 함께 담겨 온 사진 */
function photosInRows(rows: Record<string, unknown>[]): MemberPhoto[] {
  return rows.flatMap((r) =>
    typeof r.photo_url === "string" && r.photo_url
      ? [{ id: String(r.id ?? ""), url: r.photo_url }]
      : []
  );
}

export async function fetchDirectoryWithCache(
  token: string,
  options?: { forceRefresh?: boolean }
): Promise<{
  rows: YoramDirectoryRow[];
  fetchedAt: number;
  fromCache: boolean;
  error?: string;
}> {
  const cacheKey = "directory:all";
  if (!options?.forceRefresh) {
    const cached = await readCache<YoramDirectoryRow[]>(cacheKey);
    if (cached) {
      return {
        rows: cached.data,
        fetchedAt: cached.fetchedAt,
        fromCache: true,
      };
    }
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      rows: [],
      fetchedAt: Date.now(),
      fromCache: false,
      error: "DB 연결이 설정되지 않았습니다.",
    };
  }

  const [directory, lunarRows] = await Promise.all([
    fetchDirectoryRows(supabase, token),
    fetchLunarBirthdays(supabase, token),
  ]);

  if (!directory) {
    return {
      rows: [],
      fetchedAt: Date.now(),
      fromCache: false,
      error: "요람 명단을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
    };
  }

  const lunarIds = new Set(lunarRows?.map((r) => r.id));
  const rows: YoramDirectoryRow[] = directory.map((r) => ({
    id: String(r.id ?? ""),
    name: String(r.name ?? ""),
    position: String(r.position ?? ""),
    group_id: String(r.group_id ?? ""),
    group_name: String(r.group_name ?? ""),
    team_names: Array.isArray(r.team_names) ? r.team_names.map(String) : [],
    phone: String(r.phone ?? ""),
    has_photo: Boolean(r.has_photo ?? r.photo_url),
    household_name: String(r.household_name ?? ""),
    family_member_ids: Array.isArray(r.family_member_ids)
      ? r.family_member_ids.map(String)
      : [],
    birth_mmdd: typeof r.birth_mmdd === "string" ? r.birth_mmdd : null,
    birth_is_lunar: lunarIds.has(String(r.id ?? "")),
  }));
  await resetMemberPhotos(photosInRows(directory));

  const fetchedAt = lunarRows
    ? await writeCache(cacheKey, rows)
    : Date.now();
  return { rows, fetchedAt, fromCache: false };
}

export async function fetchBirthdaysWithCache(
  token: string,
  year: number,
  month: number,
  options?: { forceRefresh?: boolean }
): Promise<{
  rows: YoramBirthdayRow[];
  fetchedAt: number;
  fromCache: boolean;
}> {
  const cacheKey = `birthdays:${year}-${month}`;
  if (!options?.forceRefresh) {
    const cached = await readCache<YoramBirthdayRow[]>(cacheKey);
    if (cached) {
      return {
        rows: cached.data,
        fetchedAt: cached.fetchedAt,
        fromCache: true,
      };
    }
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return { rows: [], fetchedAt: Date.now(), fromCache: false };
  }

  const [{ data, error }, lunarRows] = await Promise.all([
    supabase.rpc("yoram_get_birthdays", { p_token: token, p_month: month }),
    fetchLunarBirthdays(supabase, token),
  ]);

  if (error || !Array.isArray(data)) {
    return { rows: [], fetchedAt: Date.now(), fromCache: false };
  }

  const solarRows = data.map((r: Record<string, unknown>) => ({
    id: String(r.id ?? ""),
    name: String(r.name ?? ""),
    position: String(r.position ?? ""),
    group_name: String(r.group_name ?? ""),
    birth_day: Number(r.birth_day ?? 0),
  }));
  const solarDayByLunar = lunarDaysInMonth(year, month);
  const lunarThisMonth = (lunarRows ?? []).flatMap((r) => {
    const day = solarDayByLunar.get(`${r.birth_month}-${r.birth_day}`);
    return day === undefined
      ? []
      : [
          {
            id: r.id,
            name: r.name,
            position: r.position,
            group_name: r.group_name,
            birth_day: day,
          },
        ];
  });
  const rows: YoramBirthdayRow[] = [...solarRows, ...lunarThisMonth].sort(
    (a, b) => a.birth_day - b.birth_day || a.name.localeCompare(b.name, "ko")
  );

  const fetchedAt = lunarRows
    ? await writeCache(cacheKey, rows)
    : Date.now();
  return { rows, fetchedAt, fromCache: false };
}
