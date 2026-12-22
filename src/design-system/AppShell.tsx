"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpenCheck,
  Church,
  Home,
  Type,
  UserCircle,
  Users,
} from "lucide-react";
import { useFontScale } from "./FontScaleContext";
import { Button } from "./Button";
import { KakaoBrowserBanner } from "./KakaoBrowserBanner";

export interface AppShellProps {
  /** 홈 화면 여부 (true: 좌측 교회명, false: 좌측 뒤로가기 + 페이지 제목) */
  isHome?: boolean;
  /** 홈 화면 좌측에 표시할 교회명 */
  churchName?: string;
  /** 서브 페이지 제목 */
  title?: string;
  /** 서브 페이지 뒤로가기 기본 경로 (브라우저 히스토리가 없을 때) */
  backHref?: string;
  /** 메인 콘텐츠 */
  children: React.ReactNode;
}

const BOTTOM_TABS = [
  { href: "/", label: "홈", icon: Home },
  { href: "/directory", label: "교인요람", icon: Users },
  { href: "/bible", label: "성경체크", icon: BookOpenCheck },
  { href: "/settings", label: "내정보", icon: UserCircle },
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
    <div className="min-h-dvh bg-slate-100/80">
      <div className="max-w-[480px] mx-auto min-h-dvh bg-slate-50 flex flex-col relative shadow-xs">
        {/* 상단 고정 헤더 (h-14, 전 페이지 동일 위치) */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur border-b border-slate-200/80 px-3.5 flex items-center justify-between gap-2 shrink-0">
          {isHome ? (
            <Link
              href="/"
              className="flex items-center gap-2 min-w-0 text-slate-900"
            >
              <span className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Church className="w-4 h-4" />
              </span>
              <span className="font-bold text-base tracking-tight truncate">
                {churchName}
              </span>
            </Link>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0">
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

          {/* 우측 고정 [큰글씨] 토글 */}
          <Button
            variant={isLarge ? "primary" : "secondary"}
            size="compact"
            onClick={toggle}
            aria-pressed={isLarge}
            aria-label={isLarge ? "기본 글씨로 전환" : "큰 글씨로 전환"}
            className="shrink-0"
          >
            <Type className="w-3.5 h-3.5" />
            <span>{isLarge ? "큰글씨 ON" : "큰글씨"}</span>
          </Button>
        </header>

        {/* 카카오톡 인앱 브라우저 탈출 배너 */}
        <KakaoBrowserBanner />

        {/* 메인 콘텐츠 영역 */}
        <main className="flex-1 px-4 pt-3.5 pb-24">{children}</main>

        {/* 하단 고정 4칸 탭바 (h-16 + safe-area-inset-bottom) */}
        <nav
          aria-label="주요 메뉴"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-30 bg-white/95 backdrop-blur border-t border-slate-200/80 pb-safe"
        >
          <div className="h-16 grid grid-cols-4">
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
                    "relative flex flex-col items-center justify-center gap-1 transition-colors select-none",
                    isActive
                      ? "text-teal-700 font-bold"
                      : "text-slate-500 hover:text-slate-700 font-medium",
                  ].join(" ")}
                >
                  {isActive && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-teal-700" />
                  )}
                  <Icon
                    className="w-5 h-5 shrink-0"
                    strokeWidth={isActive ? 2.4 : 1.9}
                  />
                  <span className="text-[11px] leading-none whitespace-nowrap">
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
