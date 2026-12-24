import { getSupabaseClient } from "./supabase";
import type {
  YoramSessionMember,
  YoramValidateSessionResponse,
  YoramVerifyMemberResponse,
} from "./types";

const SESSION_STORAGE_KEY = "yoram-member-session-v1";
export const DIRECTORY_CACHE_STORAGE_KEY = "yoram-directory-cache-v1";
export const BIRTHDAYS_CACHE_STORAGE_KEY = "yoram-birthdays-cache-v1";

export interface YoramAuthSession {
  token: string;
  member: YoramSessionMember;
  verifiedAt: string;
}

export function normalizePhoneDigits(raw: string): string {
  return raw.replace(/[^0-9]/g, "");
}

export function formatPhoneAuto(raw: string): string {
  const digits = normalizePhoneDigits(raw).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

export function normalizeBirth6(raw: string): string {
  return raw.replace(/[^0-9]/g, "").slice(0, 6);
}

export function readStoredSession(): YoramAuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<YoramAuthSession>;
    if (
      typeof parsed?.token === "string" &&
      parsed.token.length >= 16 &&
      parsed.member &&
      typeof parsed.member.id === "string" &&
      typeof parsed.member.name === "string"
    ) {
      return {
        token: parsed.token,
        member: {
          id: parsed.member.id,
          name: parsed.member.name,
          position: String(parsed.member.position ?? ""),
          group_id: String(parsed.member.group_id ?? ""),
          group_name: String(parsed.member.group_name ?? ""),
        },
        verifiedAt:
          typeof parsed.verifiedAt === "string"
            ? parsed.verifiedAt
            : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: YoramAuthSession) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore private browsing quota errors
  }
}

export function clearStoredSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    window.localStorage.removeItem(DIRECTORY_CACHE_STORAGE_KEY);
    window.localStorage.removeItem(BIRTHDAYS_CACHE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * 처음 인증할 때 교회 암호를 묻는 교회인지 확인합니다.
 * 읽지 못했거나 확장팩이 예전 버전이면 false이고, 그때는 인증을 눌렀을 때 서버의 답을 보고 암호 칸을 보여 줍니다.
 */
export async function fetchPasswordRequired(): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  // 예전 확장팩에는 없는 칸이라 이름으로 고르면 오류가 나므로 모두 읽습니다
  const { data } = await supabase
    .from("yoram_public_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  return data?.church_password_required === true;
}

export interface MemberSignInParams {
  name: string;
  phone: string;
  birth6: string;
  /** 교회 암호 칸이 보일 때만 보냅니다 */
  password?: string;
}

export type MemberSignInFailure = {
  ok: false;
  message: string;
  passwordRequired?: boolean;
};

export async function verifyMemberAccount(
  params: MemberSignInParams
): Promise<{ ok: true; session: YoramAuthSession } | MemberSignInFailure> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      message:
        "현재 DB 연결 설정이 되어 있지 않습니다. 관리자에게 문의해 주세요.",
    };
  }

  const name = params.name.replace(/\s+/g, "").trim();
  const phone = normalizePhoneDigits(params.phone);
  const birth6 = normalizeBirth6(params.birth6);

  if (!name) {
    return { ok: false, message: "성함을 입력해 주세요." };
  }
  if (phone.length < 8) {
    return { ok: false, message: "휴대폰 번호를 정확히 입력해 주세요." };
  }
  if (birth6.length !== 6) {
    return {
      ok: false,
      message: "생년월일 6자리(예: 850315)를 입력해 주세요.",
    };
  }

  try {
    const identity = { p_name: name, p_phone: phone, p_birth6: birth6 };
    const { data, error } =
      params.password === undefined
        ? await supabase.rpc("yoram_verify_member", identity)
        : await supabase.rpc("yoram_verify_member_with_password", {
            ...identity,
            p_password: params.password,
          });

    if (error) {
      return {
        ok: false,
        message:
          "교인 인증 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      };
    }

    const res = data as YoramVerifyMemberResponse | null;
    if (!res?.ok || !res.token || !res.member) {
      if (res?.password_required && params.password === undefined) {
        return {
          ok: false,
          passwordRequired: true,
          message: "교회 암호도 적어 주세요.",
        };
      }
      return {
        ok: false,
        message:
          res?.message ||
          "등록된 교인 정보와 일치하지 않습니다. 교회 사무실에 문의해 주세요.",
      };
    }

    const session: YoramAuthSession = {
      token: res.token,
      member: {
        id: String(res.member.id),
        name: String(res.member.name),
        position: String(res.member.position ?? ""),
        group_id: String(res.member.group_id ?? ""),
        group_name: String(res.member.group_name ?? ""),
      },
      verifiedAt: new Date().toISOString(),
    };

    writeStoredSession(session);
    return { ok: true, session };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류가 발생했습니다. 인터넷 연결을 확인해 주세요.",
    };
  }
}

export async function validateMemberSession(token: string): Promise<
  | { status: "valid"; member: YoramSessionMember }
  | { status: "invalid" }
  /** 교회에서 요람을 잠시 꺼 둠. 인증은 그대로 두었다가 다시 켜지면 이어서 씁니다. */
  | { status: "paused" }
  | { status: "offline" }
> {
  const supabase = getSupabaseClient();
  if (!supabase) return { status: "offline" };

  try {
    const { data, error } = await supabase.rpc("yoram_validate_session", {
      p_token: token,
    });
    if (error) return { status: "offline" };

    const res = data as YoramValidateSessionResponse | null;
    if (!res?.ok || !res.member) {
      // 요람이 꺼져 있을 때도 서버는 같은 답을 주므로, 인증을 지우기 전에 확인합니다
      const settings = await supabase
        .from("yoram_public_settings")
        .select("enabled")
        .eq("id", 1)
        .maybeSingle();
      if (settings.error) return { status: "offline" };
      return { status: settings.data?.enabled === false ? "paused" : "invalid" };
    }

    return {
      status: "valid",
      member: {
        id: String(res.member.id),
        name: String(res.member.name),
        position: String(res.member.position ?? ""),
        group_id: String(res.member.group_id ?? ""),
        group_name: String(res.member.group_name ?? ""),
      },
    };
  } catch {
    return { status: "offline" };
  }
}
