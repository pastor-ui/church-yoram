/**
 * 아침 햇살 크림 + 상큼 멀티 파스텔 디자인 토큰 (DESIGN_SYSTEM.md 준수)
 * - 관리자 교적 앱(church-admin)과 완전히 차별화된 따뜻하고 상큼한 성도용 톤
 */

export const DS_TOKENS = {
  container:
    "max-w-[480px] mx-auto min-h-dvh bg-gradient-to-b from-amber-50/70 via-[#FFFDF7] to-[#FFFDF7]",
  card: "rounded-2xl bg-white border border-amber-100/90 shadow-xs p-4",
  slimCard:
    "rounded-2xl bg-white border border-amber-100/90 shadow-xs px-3.5 py-2.5",
  headerHeight: "min-h-14",
  bottomNavHeight: "min-h-16",
} as const;

export type SoftTone =
  | "sunshine"
  | "mint"
  | "sky"
  | "coral"
  | "lavender"
  | "apricot"
  | "pink"
  | "aqua"
  | "cream"
  | "slate"
  | "whiteSoft"
  // 기존 호환 별칭
  | "teal"
  | "amber"
  | "rose";

export type PastelCardTheme =
  | "white"
  | "sunshine"
  | "mint"
  | "sky"
  | "coral"
  | "lavender"
  | "apricot"
  | "pink"
  | "aqua"
  | "cream";

export const PASTEL_CARD_CLASSES: Record<
  PastelCardTheme,
  {
    surface: string;
    iconBox: string;
    accentText: string;
  }
> = {
  white: {
    surface: "bg-white border-amber-100/90",
    iconBox: "bg-amber-50 text-amber-600",
    accentText: "text-slate-800",
  },
  sunshine: {
    surface:
      "bg-gradient-to-br from-amber-50 via-orange-50/75 to-yellow-50/85 border-amber-200/60",
    iconBox: "bg-white text-orange-500 shadow-2xs",
    accentText: "text-amber-900",
  },
  mint: {
    surface: "bg-emerald-50/85 border-emerald-200/50",
    iconBox: "bg-white text-emerald-600 shadow-2xs",
    accentText: "text-emerald-900",
  },
  sky: {
    surface: "bg-sky-50/90 border-sky-200/55",
    iconBox: "bg-white text-sky-600 shadow-2xs",
    accentText: "text-sky-900",
  },
  coral: {
    surface: "bg-rose-50/80 border-rose-200/50",
    iconBox: "bg-white text-rose-500 shadow-2xs",
    accentText: "text-rose-900",
  },
  lavender: {
    surface: "bg-violet-50/85 border-violet-200/55",
    iconBox: "bg-white text-violet-600 shadow-2xs",
    accentText: "text-violet-900",
  },
  apricot: {
    surface: "bg-orange-50/85 border-orange-200/55",
    iconBox: "bg-white text-orange-500 shadow-2xs",
    accentText: "text-orange-900",
  },
  pink: {
    surface: "bg-pink-50/80 border-pink-200/50",
    iconBox: "bg-white text-pink-500 shadow-2xs",
    accentText: "text-pink-900",
  },
  aqua: {
    surface: "bg-cyan-50/80 border-cyan-200/55",
    iconBox: "bg-white text-cyan-600 shadow-2xs",
    accentText: "text-cyan-900",
  },
  cream: {
    surface: "bg-[#FFFBF0] border-amber-200/60",
    iconBox: "bg-white text-amber-600 shadow-2xs",
    accentText: "text-amber-950",
  },
};

/** 관리자가 커스텀 외부 링크 카드를 추가할 때 순서대로 자동 배정되는 파스텔 사이클 */
export const CUSTOM_CARD_PASTEL_CYCLE: readonly PastelCardTheme[] = [
  "mint",
  "sky",
  "lavender",
  "apricot",
  "pink",
  "aqua",
  "sunshine",
  "coral",
];

export const SOFT_TONE_CLASSES: Record<
  SoftTone,
  { bg: string; text: string; border: string; iconBg: string }
> = {
  sunshine: {
    bg: "bg-amber-50",
    text: "text-amber-900",
    border: "border-amber-200/70",
    iconBg: "bg-amber-50 text-amber-600",
  },
  mint: {
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200/70",
    iconBg: "bg-emerald-50 text-emerald-600",
  },
  sky: {
    bg: "bg-sky-50",
    text: "text-sky-800",
    border: "border-sky-200/70",
    iconBg: "bg-sky-50 text-sky-600",
  },
  coral: {
    bg: "bg-rose-50",
    text: "text-rose-800",
    border: "border-rose-200/70",
    iconBg: "bg-rose-50 text-rose-500",
  },
  lavender: {
    bg: "bg-violet-50",
    text: "text-violet-800",
    border: "border-violet-200/70",
    iconBg: "bg-violet-50 text-violet-600",
  },
  apricot: {
    bg: "bg-orange-50",
    text: "text-orange-900",
    border: "border-orange-200/70",
    iconBg: "bg-orange-50 text-orange-500",
  },
  pink: {
    bg: "bg-pink-50",
    text: "text-pink-800",
    border: "border-pink-200/70",
    iconBg: "bg-pink-50 text-pink-500",
  },
  aqua: {
    bg: "bg-cyan-50",
    text: "text-cyan-900",
    border: "border-cyan-200/70",
    iconBg: "bg-cyan-50 text-cyan-600",
  },
  cream: {
    bg: "bg-amber-50/70",
    text: "text-amber-950",
    border: "border-amber-200/60",
    iconBg: "bg-amber-50 text-amber-700",
  },
  slate: {
    bg: "bg-slate-100/90",
    text: "text-slate-700",
    border: "border-slate-200/80",
    iconBg: "bg-slate-100 text-slate-600",
  },
  whiteSoft: {
    bg: "bg-white/85",
    text: "text-slate-700",
    border: "border-slate-200/60",
    iconBg: "bg-white text-slate-700",
  },
  // 기존 호환 매핑
  teal: {
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200/70",
    iconBg: "bg-emerald-50 text-emerald-600",
  },
  amber: {
    bg: "bg-amber-50",
    text: "text-amber-900",
    border: "border-amber-200/80",
    iconBg: "bg-amber-50 text-amber-600",
  },
  rose: {
    bg: "bg-rose-50",
    text: "text-rose-800",
    border: "border-rose-200/70",
    iconBg: "bg-rose-50 text-rose-500",
  },
};
