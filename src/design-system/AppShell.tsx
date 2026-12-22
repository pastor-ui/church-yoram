"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpenCheck,
  Church,
  Home,
  UserCircle,
  Users,
} from "lucide-react";
import { useFontScale } from "./FontScaleContext";
import { Button } from "./Button";
import { KakaoBrowserBanner } from "./KakaoBrowserBanner";
import { LinkPending } from "./LinkPending";

export interface AppShellProps {
  isHome?: boolean;
  churchName?: string;
  title?: string;
  backHref?: string;
  children: React.ReactNode;
}

const BOTTOM_TABS = [
  {
    href: "/",
    label: "홈",
    icon: Home,
    activeText: "text-orange-600",
    activeBar: "bg-orange-500",
    activeIconBg: "bg-orange-50",
  },
  {
    href: "/directory",
    label: "교인요람",
    icon: Users,
    activeText: "text-emerald-600",
    activeBar: "bg-emerald-500",
    activeIconBg: "bg-emerald-50",
  },
  {
    href: "/bible",
    label: "성경체크",
    icon: BookOpenCheck,
    activeText: "text-sky-600",
    activeBar: "bg-sky-500",
    activeIconBg: "bg-sky-50",
  },
  {
    href: "/settings",
    label: "내정보",
    icon: UserCircle,
    activeText: "text-violet-600",
    activeBar: "bg-violet-500",
    activeIconBg: "bg-violet-50",
  },
] as const;

export function AppShell({
  isHome = false,
  churchName = "모바일 교회 요람",
  title = "",
  backHref = "/",
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isLarge, toggle } = useFontScale();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(backHref);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FBF6EC]">
      <div className="max-w-[480px] mx-auto min-h-dvh bg-gradient-to-b from-amber-50/70 via-[#FFFDF7] to-[#FFFDF7] flex flex-col relative shadow-xs">
        {/* 상단 고정 헤더 (아침 햇살 크림 글래스) */}
        <header className="sticky top-0 z-30 min-h-14 py-2 bg-[#FFFDF7]/90 backdrop-blur-md border-b border-amber-100/80 px-3.5 flex items-center justify-between gap-2 shrink-0">
          {isHome ? (
            <Link
              href="/"
              className="flex items-center gap-2 min-w-0 text-slate-900"
            >
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-400 to-rose-400 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Church className="w-4 h-4" />
              </span>
              <span className="font-extrabold text-base tracking-tight truncate">
                {churchName}
              </span>
            </Link>
          ) : (
            <div className="flex items-center gap-1 min-w-0">
              <Button
                variant="ghost"
                size="compact"
                onClick={handleBack}
                aria-label="뒤로 가기"
                className="-ml-1.5 px-2 text-slate-700"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>뒤로</span>
              </Button>
              <h1 className="font-bold text-base text-slate-900 truncate">
                {title}
              </h1>
            </div>
          )}

          {/* 우측 슬림 알약 글씨 확대 토글 (가+ 더크게 / 가+ 더크게 ON) */}
          <button
            type="button"
            onClick={toggle}
            aria-pressed={isLarge}
            aria-label={isLarge ? "기본 글씨로 전환" : "더 큰 글씨로 전환"}
            className={[
              "shrink-0 rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap border transition-all cursor-pointer active:scale-95",
              isLarge
                ? "bg-orange-500 text-white border-orange-500 shadow-xs"
                : "bg-amber-50/90 text-amber-800 border-amber-200/80 hover:bg-amber-100/80",
            ].join(" ")}
          >
            {isLarge ? "가+ 더크게 ON" : "가+ 더크게"}
          </button>
        </header>

        {/* 카카오톡 인앱 브라우저 탈출 배너 */}
        <KakaoBrowserBanner />

        {/* 메인 콘텐츠 영역 */}
        <main className="flex-1 px-4 pt-3.5 pb-28">{children}</main>

        {/* 하단 고정 4칸 탭바 (탭별 고유 상큼 파스텔 활성 포인트) */}
        <nav
          aria-label="주요 메뉴"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-30 bg-white/95 backdrop-blur-md border-t border-amber-100/90 pb-safe shadow-[0_-2px_10px_rgba(180,140,80,0.06)]"
        >
          <div className="min-h-16 py-1.5 grid grid-cols-4">
            {BOTTOM_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive =
                tab.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(tab.href);

              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={[
                    "relative flex flex-col items-center justify-center gap-0.5 px-1 transition-all duration-100 active:scale-95 active:brightness-90 select-none min-w-0",
                    isActive
                      ? `${tab.activeText} font-bold`
                      : "text-slate-500 hover:text-slate-700 font-medium",
                  ].join(" ")}
                >
                  {isActive && (
                    <span
                      className={`absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full ${tab.activeBar}`}
                    />
                  )}
                  <span
                    className={[
                      "w-8 h-7 rounded-xl flex items-center justify-center transition-colors",
                      isActive ? tab.activeIconBg : "bg-transparent",
                    ].join(" ")}
                  >
                    <LinkPending className="w-5 h-5 shrink-0">
                      <Icon
                        className="w-5 h-5 shrink-0"
                        strokeWidth={isActive ? 2.4 : 1.9}
                      />
                    </LinkPending>
                  </span>
                  <span className="text-[0.72rem] leading-tight whitespace-nowrap truncate max-w-full">
                    {tab.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
