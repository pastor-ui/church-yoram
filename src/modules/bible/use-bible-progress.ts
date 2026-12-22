"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  YoramBibleProgressRow,
  YoramToggleBibleResponse,
} from "@/lib/types";
import { useYoramAuth } from "@/modules/auth";

interface Progress {
  token: string;
  keys: ReadonlySet<string>;
  /** 서버 기록을 한 번이라도 받았는지 */
  loaded: boolean;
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

/** 내가 읽은 장 기록. 홈의 오늘 말씀과 성경체크 화면이 함께 씁니다. */
export function useBibleProgress(onError: (message: string) => void) {
  const { token, isAuthenticated } = useYoramAuth();
  const [state, setState] = useState(latest);

  const current = token && state?.token === token ? state : null;
  const checkedKeys = current?.keys ?? EMPTY;

  const apply = useCallback(
    (
      update: (keys: ReadonlySet<string>) => ReadonlySet<string>,
      fromServer = false
    ) => {
      if (!token) return;
      const base = latest?.token === token ? latest : null;
      latest = {
        token,
        keys: update(base?.keys ?? EMPTY),
        loaded: fromServer || base?.loaded === true,
      };
      setState(latest);
    },
    [token]
  );

  useEffect(() => {
    if (!isAuthenticated || !token) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let active = true;
    if (latest && latest.token !== token) recentTaps.clear();
    const savedBeforeRequest = new Set(
      [...recentTaps.values()].filter((tap) => tap.saved)
    );
    void Promise.resolve(
      supabase.rpc("yoram_get_bible_progress", { p_token: token })
    ).then(({ data, error }) => {
      if (!active || error || !Array.isArray(data)) return;
      const rows = data as YoramBibleProgressRow[];
      const keys = new Set(rows.map((r) => String(r.chapter_key)));
      apply(() => mergeRecentTaps(keys, savedBeforeRequest), true);
    });

    return () => {
      active = false;
    };
  }, [isAuthenticated, token, apply]);

  const toggleChapters = useCallback(
    async (keys: string[], checked: boolean) => {
      if (keys.length === 0 || !token) return;
      const supabase = getSupabaseClient();
      if (!supabase) {
        onError("DB 연결이 설정되지 않아 저장할 수 없습니다.");
        return;
      }

      const before = latest?.token === token ? latest.keys : EMPTY;
      const changed = keys.filter((k) => before.has(k) !== checked);
      apply((prev) => withKeys(prev, changed, checked));
      for (const key of changed) recentTaps.set(key, { checked, saved: false });

      let message = "";
      try {
        const { data, error } = await supabase.rpc(
          "yoram_toggle_bible_chapters",
          { p_token: token, p_chapter_keys: keys, p_checked: checked }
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
    [token, apply, onError]
  );

  return { checkedKeys, loaded: current?.loaded === true, toggleChapters };
}
