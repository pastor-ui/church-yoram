"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpenCheck,
  ChevronLeft,
  Home,
  UserCircle,
  Users,
} from "lucide-react";
import { useFontScale } from "./FontScaleContext";
import { ChurchMark, HeaderWave } from "./illustrations";
import { KakaoBrowserBanner } from "./KakaoBrowserBanner";
import { LinkPending } from "./LinkPending";

export interface AppShellProps {
  isHome?: boolean;
  churchName?: string;
  title?: string;
  backHref?: string;
  /** 여백과 물결 없이 화면 끝까지 채우는 화면(홈·요람·성경체크)에서 켭니다. */
  flush?: boolean;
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
  flush = false,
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
    <div className="max-w-[480px] mx-auto min-h-dvh bg-ground text-deep flex flex-col">
      <header className="sticky top-0 z-30 min-h-15 py-1.5 pl-1 pr-3 bg-deep text-white flex items-center gap-1 shrink-0">
        {isHome ? (
          <Link
            href="/"
            className="flex-1 min-w-0 min-h-12 pl-3 flex items-center gap-2.5"
          >
            <ChurchMark className="w-8 h-8 shrink-0" />
            <span className="font-bold text-lg truncate">{churchName}</span>
          </Link>
        ) : (
          <>
            <button
              type="button"
              onClick={handleBack}
              aria-label="뒤로 가기"
              className="w-12 h-12 flex items-center justify-center shrink-0 active:scale-90 transition-transform"
            >
              <ChevronLeft className="w-7 h-7" strokeWidth={2.4} />
            </button>
            <h1 className="flex-1 min-w-0 font-bold text-lg truncate">
              {title}
            </h1>
          </>
        )}

        <button
          type="button"
          onClick={toggle}
          aria-pressed={isLarge}
          aria-label={isLarge ? "기본 글씨로 바꾸기" : "큰 글씨로 바꾸기"}
          className={[
            "shrink-0 min-h-11 rounded-full px-3.5 text-sm font-bold whitespace-nowrap active:scale-95 transition-transform",
            isLarge ? "bg-sun text-ink" : "bg-white/15 text-white",
          ].join(" ")}
        >
          {isLarge ? "가+ 켜짐" : "가+ 크게"}
        </button>
      </header>

      <KakaoBrowserBanner />

      <main className="flex-1 pb-28">
        {flush ? (
          children
        ) : (
          <>
            <HeaderWave className="block h-6 -mt-px" />
            <div className="px-4 pt-2">{children}</div>
          </>
        )}
      </main>

      <nav
        aria-label="주요 메뉴"
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-30 bg-white border-t border-line pb-safe"
      >
        <div className="px-1.5 pb-1 grid grid-cols-4">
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
                aria-current={isActive ? "page" : undefined}
                className={[
                  "min-h-15 min-w-0 flex flex-col items-center justify-center gap-0.5 select-none active:scale-95 transition-transform",
                  isActive ? "text-deep font-bold" : "text-sub font-medium",
                ].join(" ")}
              >
                <span
                  className={[
                    "w-13 h-7.5 rounded-full flex items-center justify-center",
                    isActive ? "bg-sun text-ink" : "",
                  ].join(" ")}
                >
                  <LinkPending className="w-6 h-6 shrink-0">
                    <Icon
                      className="w-6 h-6 shrink-0"
                      strokeWidth={isActive ? 2.3 : 1.9}
                    />
                  </LinkPending>
                </span>
                <span className="text-[0.78rem] leading-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
