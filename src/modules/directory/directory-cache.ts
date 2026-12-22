import { getSupabaseClient } from "@/lib/supabase";
import type { YoramBirthdayRow, YoramDirectoryRow } from "@/lib/types";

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

async function writeCache<T>(key: string, data: T): Promise<number> {
  const fetchedAt = Date.now();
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

  const { data, error } = await supabase.rpc("yoram_get_directory", {
    p_token: token,
  });

  if (error) {
    return {
      rows: [],
      fetchedAt: Date.now(),
      fromCache: false,
      error: "요람 명단을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
    };
  }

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
      }))
    : [];

  const fetchedAt = await writeCache(cacheKey, rows);
  return { rows, fetchedAt, fromCache: false };
}

export async function fetchBirthdaysWithCache(
  token: string,
  month: number,
  options?: { forceRefresh?: boolean }
): Promise<{
  rows: YoramBirthdayRow[];
  fetchedAt: number;
  fromCache: boolean;
}> {
  const cacheKey = `birthdays:${month}`;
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

  const { data, error } = await supabase.rpc("yoram_get_birthdays", {
    p_token: token,
    p_month: month,
  });

  if (error || !Array.isArray(data)) {
    return { rows: [], fetchedAt: Date.now(), fromCache: false };
  }

  const rows: YoramBirthdayRow[] = data.map((r: Record<string, unknown>) => ({
    id: String(r.id ?? ""),
    name: String(r.name ?? ""),
    position: String(r.position ?? ""),
    group_name: String(r.group_name ?? ""),
    birth_day: Number(r.birth_day ?? 0),
  }));

  const fetchedAt = await writeCache(cacheKey, rows);
  return { rows, fetchedAt, fromCache: false };
}
