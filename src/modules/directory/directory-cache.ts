import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase";
import { lunarDaysInMonth } from "@/lib/lunar";
import type {
  YoramBirthdayRow,
  YoramDirectoryRow,
  YoramLunarBirthdayRow,
} from "@/lib/types";

const CACHE_DB_NAME = "church-yoram-directory-cache-v1";
const CACHE_DB_VERSION = 1;
const CACHE_STORE = "entries";
const TTL_MS = 6 * 60 * 60 * 1000; // 6시간 캐시 (Supabase 트래픽 절약)

interface CacheEntry<T> {
  key: string;
  data: T;
  fetchedAt: number;
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(CACHE_DB_NAME, CACHE_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CACHE_STORE)) {
          db.createObjectStore(CACHE_STORE, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readCache<T>(key: string): Promise<CacheEntry<T> | null> {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CACHE_STORE, "readonly");
      const req = tx.objectStore(CACHE_STORE).get(key);
      req.onsuccess = () => {
        db.close();
        const entry = req.result as CacheEntry<T> | undefined;
        if (!entry) {
          resolve(null);
          return;
        }
        if (Date.now() - entry.fetchedAt > TTL_MS) {
          resolve(null);
          return;
        }
        resolve(entry);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeCache<T>(key: string, data: T[]): Promise<number> {
  const fetchedAt = Date.now();
  // 요람이 꺼져 있으면 서버가 빈 목록을 주므로, 다시 켠 뒤까지 빈 화면이 남지 않게 합니다
  if (data.length === 0) return fetchedAt;
  const db = await openCacheDb();
  if (!db) return fetchedAt;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CACHE_STORE, "readwrite");
      tx.objectStore(CACHE_STORE).put({ key, data, fetchedAt });
      tx.oncomplete = () => {
        db.close();
        resolve(fetchedAt);
      };
      tx.onerror = () => {
        db.close();
        resolve(fetchedAt);
      };
    } catch {
      db.close();
      resolve(fetchedAt);
    }
  });
}

export async function clearDirectoryCache(): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CACHE_STORE, "readwrite");
      tx.objectStore(CACHE_STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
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

  const [{ data, error }, lunarRows] = await Promise.all([
    supabase.rpc("yoram_get_directory", { p_token: token }),
    fetchLunarBirthdays(supabase, token),
  ]);

  if (error) {
    return {
      rows: [],
      fetchedAt: Date.now(),
      fromCache: false,
      error: "요람 명단을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
    };
  }

  const lunarIds = new Set(lunarRows?.map((r) => r.id));
  const rows: YoramDirectoryRow[] = Array.isArray(data)
    ? data.map((r: Record<string, unknown>) => ({
        id: String(r.id ?? ""),
        name: String(r.name ?? ""),
        position: String(r.position ?? ""),
        group_id: String(r.group_id ?? ""),
        group_name: String(r.group_name ?? ""),
        team_names: Array.isArray(r.team_names)
          ? r.team_names.map(String)
          : [],
        phone: String(r.phone ?? ""),
        photo_url: typeof r.photo_url === "string" ? r.photo_url : null,
        household_name: String(r.household_name ?? ""),
        family_member_ids: Array.isArray(r.family_member_ids)
          ? r.family_member_ids.map(String)
          : [],
        birth_mmdd: typeof r.birth_mmdd === "string" ? r.birth_mmdd : null,
        birth_is_lunar: lunarIds.has(String(r.id ?? "")),
      }))
    : [];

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
