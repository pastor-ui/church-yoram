"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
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
    const stored = readStoredSession();

    if (!stored) {
      setReady(true);
      return;
    }

    // 낙관적 복원 후 서버 세션 조용히 검증
    setSession(stored);
    setReady(true);

    void validateMemberSession(stored.token).then((result) => {
      if (!active) return;
      if (result.status === "invalid") {
        clearStoredSession();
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
    });

    return () => {
      active = false;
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
