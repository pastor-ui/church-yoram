import { getSupabaseClient } from "@/lib/supabase";
import type { YoramCertificateResponse } from "@/lib/types";
import { formatPastorLine, type CertificateScope } from "./certificate-generator";

export interface CertificateSignature {
  pastorLine: string;
  sealUrl: string | null;
}

/**
 * 인증서 아래에 적을 담임목사 이름과 직인.
 * - 서버가 그 범위를 정말 다 읽었는지 한 번 더 확인한 뒤에만 내어 줍니다.
 * - 직인은 교적 앱에서 "휴대폰 인증서에도 직인 넣기"를 켠 교회만 옵니다.
 * - DB에 이 기능이 아직 없으면(확장팩 재실행 전) 교회 이름까지만 적습니다.
 */
export async function fetchCertificateSignature(
  token: string,
  year: number,
  scope: CertificateScope
): Promise<CertificateSignature> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("DB 연결이 설정되지 않았습니다.");

  const { data, error } = await supabase.rpc("yoram_get_certificate", {
    p_token: token,
    p_year: year,
    p_scope: scope,
  });
  if (error?.code === "PGRST202") return { pastorLine: "", sealUrl: null };

  const res = data as YoramCertificateResponse | null;
  if (error || !res?.ok) {
    throw new Error(
      res?.message || "교회 정보를 받지 못했습니다. 잠시 후 다시 눌러 주세요."
    );
  }
  return {
    pastorLine: formatPastorLine(res.pastor_name, res.pastor_title),
    sealUrl: res.seal || null,
  };
}
