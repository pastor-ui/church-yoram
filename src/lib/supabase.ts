import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { demo } from "./demo";

/**
 * 공개 키: 직접 붙여 넣어 설치한 교회는 ANON_KEY,
 * 설치 단추로 만든 교회는 Vercel 이 자동으로 넣어 주는 PUBLISHABLE_KEY 를 씁니다.
 */
const PUBLIC_KEY = (
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  ""
).trim();

let browserAnonClient: SupabaseClient | null = null;
let browserLeaderClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = PUBLIC_KEY;
  if (!url || !key) return false;
  if (
    url.includes("your-project-id") ||
    key.includes("your-supabase-anon-key")
  ) {
    return false;
  }
  return url.startsWith("https://") || url.startsWith("http://");
}

/**
 * Supabase 공개/교인 RPC 전용 anon 클라이언트 반환 (미설정 시 null 반환)
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (demo) return demo.client;
  if (!isSupabaseConfigured()) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = PUBLIC_KEY;

  if (typeof window === "undefined") {
    return createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  if (!browserAnonClient) {
    browserAnonClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return browserAnonClient;
}

/**
 * 목장(소그룹) 리더 · 담임목사 전용 Supabase Auth 세션 클라이언트
 * - church-admin 계정(이메일 + 비밀번호)으로 로그인하고 세션을 안전하게 유지합니다.
 */
export function getLeaderAuthSupabaseClient(): SupabaseClient | null {
  if (demo) return demo.client;
  if (typeof window === "undefined" || !isSupabaseConfigured()) return null;

  if (!browserLeaderClient) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
    const key = PUBLIC_KEY;
    browserLeaderClient = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: "church-yoram-leader-auth-v1",
      },
    });
  }
  return browserLeaderClient;
}
