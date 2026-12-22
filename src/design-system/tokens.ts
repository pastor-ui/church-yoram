/**
 * 전 페이지 강제 통일 디자인 토큰 (DESIGN_SYSTEM.md 준수)
 * - 모든 모듈은 임의 색상/높이를 사용하지 않고 이 토큰과 공통 컴포넌트만 사용합니다.
 */

export const DS_TOKENS = {
  container: "max-w-[480px] mx-auto min-h-dvh bg-slate-50",
  card: "rounded-2xl bg-white border border-slate-200/80 shadow-xs p-4",
  slimCard:
    "rounded-2xl bg-white border border-slate-200/80 shadow-xs px-3.5 py-2.5",
  headerHeight: "h-14",
  bottomNavHeight: "h-16",
} as const;

export type SoftTone = "teal" | "slate" | "amber" | "rose" | "sky";

export const SOFT_TONE_CLASSES: Record<
  SoftTone,
  { bg: string; text: string; border: string; iconBg: string }
> = {
  teal: {
    bg: "bg-teal-50",
    text: "text-teal-800",
    border: "border-teal-200/70",
    iconBg: "bg-teal-50 text-teal-700",
  },
  slate: {
    bg: "bg-slate-100",
    text: "text-slate-700",
    border: "border-slate-200/80",
    iconBg: "bg-slate-100 text-slate-600",
  },
  amber: {
    bg: "bg-amber-50",
    text: "text-amber-900",
    border: "border-amber-200/80",
    iconBg: "bg-amber-50 text-amber-700",
  },
  rose: {
    bg: "bg-rose-50",
    text: "text-rose-800",
    border: "border-rose-200/70",
    iconBg: "bg-rose-50 text-rose-700",
  },
  sky: {
    bg: "bg-sky-50",
    text: "text-sky-800",
    border: "border-sky-200/70",
    iconBg: "bg-sky-50 text-sky-700",
  },
};
