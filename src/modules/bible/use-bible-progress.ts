"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  YoramBibleProgressRow,
  YoramToggleBibleResponse,
} from "@/lib/types";
import { useYoramAuth } from "@/modules/auth";

interface Progress {
  /** 누구의 어느 해 기록인지 (연도:인증 토큰) */
  owner: string;
  keys: ReadonlySet<string>;
  /** 서버 기록을 한 번이라도 받았는지 */
  loaded: boolean;
}

/** 한 번에 받는 장 수. DB는 한 요청에 최대 1,000줄까지만 돌려주므로 나누어 받습니다. */
const PAGE_SIZE = 500;

/**
 * 그해의 기록으로 읽고 저장합니다.
 * DB에 연도 칸이 아직 없으면(확장팩 재실행 전) 연도 없이 예전 방식으로 부릅니다.
 */
async function callForYear<
  T extends { error: { code?: string } | null },
>(
  year: number,
  call: (yearArg: { p_year?: number }) => PromiseLike<T>
): Promise<T> {
  const result = await call({ p_year: year });
  return result.error?.code === "PGRST202" ? call({}) : result;
}

/** 그해에 읽은 장 전체(최대 1,189장). 하나라도 못 받으면 null */
async function fetchAllChapterKeys(
  supabase: SupabaseClient,
  token: string,
  year: number
): Promise<Set<string> | null> {
  const keys = new Set<string>();
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await callForYear(year, (yearArg) =>
      supabase
        .rpc("yoram_get_bible_progress", { p_token: token, ...yearArg })
        .order("chapter_key", { ascending: true })
        .range(from, from + PAGE_SIZE - 1)
    );
    if (error || !Array.isArray(data)) return null;
    for (const row of data as YoramBibleProgressRow[]) {
      keys.add(String(row.chapter_key));
    }
    if (data.length < PAGE_SIZE) return keys;
  }
}

interface RecentTap {
  checked: boolean;
  saved: boolean;
}

// 홈과 성경체크를 오갈 때 다시 비었다가 채워지지 않도록 마지막 기록을 기억
let latest: Progress | null = null;

const EMPTY: ReadonlySet<string> = new Set();

/**
 * 방금 누른 장. 기록을 불러오는 중에 누르면, 뒤늦게 도착한 옛 기록이
 * 방금 누른 표시를 지워 버리므로 저장이 끝난 뒤 새로 불러올 때까지 기억합니다.
 */
const recentTaps = new Map<string, RecentTap>();

function mergeRecentTaps(
  keys: Set<string>,
  savedBeforeRequest: ReadonlySet<RecentTap>
): ReadonlySet<string> {
  for (const [key, tap] of recentTaps) {
    if (savedBeforeRequest.has(tap)) recentTaps.delete(key);
    else if (tap.checked) keys.add(key);
    else keys.delete(key);
  }
  return keys;
}

function withKeys(
  base: ReadonlySet<string>,
  keys: string[],
  checked: boolean
): ReadonlySet<string> {
  const next = new Set(base);
  for (const key of keys) {
    if (checked) next.add(key);
    else next.delete(key);
  }
  return next;
}

/** 내가 한 해 동안 읽은 장 기록. 홈의 오늘 말씀과 성경체크 화면이 함께 씁니다. */
export function useBibleProgress(
  year: number,
  onError: (message: string) => void
) {
  const { token, isAuthenticated } = useYoramAuth();
  const [state, setState] = useState(latest);

  const owner = token ? `${year}:${token}` : null;
  const current = owner && state?.owner === owner ? state : null;
  const checkedKeys = current?.keys ?? EMPTY;

  const apply = useCallback(
    (
      update: (keys: ReadonlySet<string>) => ReadonlySet<string>,
      fromServer = false
    ) => {
      if (!owner) return;
      const base = latest?.owner === owner ? latest : null;
      latest = {
        owner,
        keys: update(base?.keys ?? EMPTY),
        loaded: fromServer || base?.loaded === true,
      };
      setState(latest);
    },
    [owner]
  );

  useEffect(() => {
    if (!isAuthenticated || !token) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let active = true;
    if (latest && latest.owner !== owner) recentTaps.clear();
    const savedBeforeRequest = new Set(
      [...recentTaps.values()].filter((tap) => tap.saved)
    );
    void fetchAllChapterKeys(supabase, token, year).then((keys) => {
      if (!active || !keys) return;
      apply(() => mergeRecentTaps(keys, savedBeforeRequest), true);
    });

    return () => {
      active = false;
    };
  }, [isAuthenticated, token, year, owner, apply]);

  const toggleChapters = useCallback(
    async (keys: string[], checked: boolean) => {
      if (keys.length === 0 || !token) return;
      const supabase = getSupabaseClient();
      if (!supabase) {
        onError("DB 연결이 설정되지 않아 저장할 수 없습니다.");
        return;
      }

      const before = latest?.owner === owner ? latest.keys : EMPTY;
      const changed = keys.filter((k) => before.has(k) !== checked);
      apply((prev) => withKeys(prev, changed, checked));
      for (const key of changed) recentTaps.set(key, { checked, saved: false });

      let message = "";
      try {
        const { data, error } = await callForYear(year, (yearArg) =>
          supabase.rpc("yoram_toggle_bible_chapters", {
            p_token: token,
            p_chapter_keys: keys,
            p_checked: checked,
            ...yearArg,
          })
        );
        const res = data as YoramToggleBibleResponse | null;
        if (error || !res?.ok) {
          message =
            res?.message ||
            "기록 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.";
        }
      } catch {
        message = "네트워크 오류로 저장되지 않았습니다.";
      }

      if (message) {
        // 그사이 누른 다른 장은 그대로 두고, 저장하지 못한 장만 되돌립니다
        for (const key of changed) recentTaps.delete(key);
        apply((prev) => withKeys(prev, changed, !checked));
        onError(message);
        return;
      }
      for (const key of changed) {
        if (recentTaps.get(key)?.checked === checked) {
          recentTaps.set(key, { checked, saved: true });
        }
      }
    },
    [token, year, owner, apply, onError]
  );

  return { checkedKeys, loaded: current?.loaded === true, toggleChapters };
}
