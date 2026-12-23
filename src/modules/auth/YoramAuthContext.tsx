"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { demo } from "@/lib/demo";
import type { YoramSessionMember } from "@/lib/types";
import {
  clearStoredSession,
  readStoredSession,
  validateMemberSession,
  verifyMemberAccount,
  writeStoredSession,
  type YoramAuthSession,
} from "@/lib/yoram-auth";
import { clearDirectoryCache } from "@/modules/directory/directory-cache";

/** 열어 둔 화면으로 돌아왔을 때 인증을 다시 확인하는 간격 */
const RECHECK_MS = 10 * 60 * 1000;

interface YoramAuthContextValue {
  session: YoramAuthSession | null;
  member: YoramSessionMember | null;
  token: string | null;
  ready: boolean;
  isAuthenticated: boolean;
  authSheetOpen: boolean;
  openAuthSheet: () => void;
  closeAuthSheet: () => void;
  login: (params: {
    name: string;
    phone: string;
    birth6: string;
  }) => Promise<{ ok: true } | { ok: false; message: string }>;
  logout: () => void;
}

const YoramAuthContext = createContext<YoramAuthContextValue>({
  session: null,
  member: null,
  token: null,
  ready: false,
  isAuthenticated: false,
  authSheetOpen: false,
  openAuthSheet: () => {},
  closeAuthSheet: () => {},
  login: async () => ({ ok: false, message: "초기화되지 않았습니다." }),
  logout: () => {},
});

export function YoramAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, setSession] = useState<YoramAuthSession | null>(null);
  const [ready, setReady] = useState(false);
  const [authSheetOpen, setAuthSheetOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let paused = false;
    let checkedAt = 0;

    const validate = async (stored: YoramAuthSession) => {
      checkedAt = Date.now();
      const result = await validateMemberSession(stored.token);
      // 확인하는 동안 인증을 해제했거나 다시 인증했으면 그 상태를 따릅니다
      if (!active || readStoredSession()?.token !== stored.token) return;
      paused = result.status === "paused";
      if (result.status === "invalid" || result.status === "paused") {
        if (result.status === "invalid") clearStoredSession();
        void clearDirectoryCache();
        setSession(null);
      } else if (result.status === "valid") {
        const refreshed: YoramAuthSession = {
          ...stored,
          member: result.member,
        };
        writeStoredSession(refreshed);
        setSession(refreshed);
      }
    };

    const demoSession = demo?.firstSession();
    if (demoSession) writeStoredSession(demoSession);

    // 낙관적 복원 후 서버 세션 조용히 검증
    const stored = readStoredSession();
    if (stored) {
      setSession(stored);
      void validate(stored);
    }
    setReady(true);

    // 닫지 않고 둔 화면도 다시 돌아왔을 때 확인합니다. 교회에서 이 휴대폰의 인증을 끊었으면
    // 여기서 풀리고, 요람이 꺼져 있었으면 켜졌는지 봅니다
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (!paused && Date.now() - checkedAt < RECHECK_MS) return;
      const kept = readStoredSession();
      if (kept) void validate(kept);
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const login = useCallback(
    async (params: { name: string; phone: string; birth6: string }) => {
      const result = await verifyMemberAccount(params);
      if (!result.ok) {
        return { ok: false as const, message: result.message };
      }
      setSession(result.session);
      setAuthSheetOpen(false);
      return { ok: true as const };
    },
    []
  );

  const logout = useCallback(() => {
    clearStoredSession();
    void clearDirectoryCache();
    setSession(null);
  }, []);

  return (
    <YoramAuthContext.Provider
      value={{
        session,
        member: session?.member ?? null,
        token: session?.token ?? null,
        ready,
        isAuthenticated: Boolean(session?.token && session?.member),
        authSheetOpen,
        openAuthSheet: () => setAuthSheetOpen(true),
        closeAuthSheet: () => setAuthSheetOpen(false),
        login,
        logout,
      }}
    >
      {children}
    </YoramAuthContext.Provider>
  );
}

export function useYoramAuth() {
  return useContext(YoramAuthContext);
}
