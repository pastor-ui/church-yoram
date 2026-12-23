/**
 * 체험 모드: 다른 교회에 링크로 보여 주는 견본 요람입니다.
 * - NEXT_PUBLIC_YORAM_DEMO=1 로 따로 배포한 주소에서만 켜집니다. 꺼져 있으면 demo는 null이고, 견본 자료는 앱에 들어가지 않습니다.
 * - 켜져 있으면 Supabase 주소와 키가 있어도 쓰지 않으므로 실제 교인 자료와 이어지지 않습니다.
 * - 화면에서 누르고 적은 내용은 그 휴대폰에만 남습니다.
 */
export const demo =
  process.env.NEXT_PUBLIC_YORAM_DEMO === "1"
    ? (require("./kit") as typeof import("./kit"))
    : null;
