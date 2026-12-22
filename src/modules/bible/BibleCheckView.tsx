"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Headphones,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { AppShell, Badge, BottomSheet, Button, Card } from "@/design-system";
import { getSupabaseClient } from "@/lib/supabase";
import {
  DEFAULT_BIBLE_AUDIO_URL,
  sanitizeExternalUrl,
  type YoramBibleProgressRow,
  type YoramBootstrapData,
  type YoramToggleBibleResponse,
} from "@/lib/types";
import { useFreshConfig } from "@/lib/use-fresh-config";
import { MemberAuthSheet, useYoramAuth } from "@/modules/auth";
import {
  BIBLE_BOOKS,
  buildBibleReadingUrl,
  getBookChapterKeys,
  makeChapterKey,
  TOTAL_BIBLE_CHAPTERS,
  TOTAL_NT_CHAPTERS,
  TOTAL_OT_CHAPTERS,
  type BibleBook,
} from "./bible-books";
import {
  getTodayPlanDay,
  READING_PLAN_2027,
  type ReadingPlanDay,
} from "./reading-plan-2027";
import {
  downloadBlobAsFile,
  generateBibleCertificatePng,
  type CertificateScope,
} from "./certificate-generator";

type BibleTab = "plan" | "all" | "ot" | "nt";

export interface BibleCheckViewProps {
  config: YoramBootstrapData;
}

/**
 * 오늘 읽을 말씀은 날짜에 따라 달라지므로, 미리 만들어 둔 화면에는 자리만 두고
 * 휴대폰에서 열린 뒤 오늘 날짜로 그립니다.
 */
export function BibleCheckView({ config }: BibleCheckViewProps) {
  const { ready } = useYoramAuth();
  const freshConfig = useFreshConfig(config);

  if (!ready) {
    return (
      <AppShell title="성경읽기 체크" backHref="/">
        <div className="space-y-3.5" aria-hidden="true">
          <div className="h-44 rounded-2xl bg-sky-100/60 animate-pulse" />
          <div className="h-48 rounded-2xl bg-white/80 animate-pulse" />
          <div className="h-64 rounded-2xl bg-white/80 animate-pulse" />
        </div>
      </AppShell>
    );
  }

  return <BibleCheckContent config={freshConfig} />;
}

function BibleCheckContent({
  config: { churchName, settings },
}: BibleCheckViewProps) {
  const { token, member, isAuthenticated } = useYoramAuth();

  const planEnabled = settings.bible_plan_enabled !== false;
  const planYear = settings.bible_plan_year || 2027;
  const audioUrl =
    sanitizeExternalUrl(settings.bible_audio_url) || DEFAULT_BIBLE_AUDIO_URL;

  // 연도 시작 전(현재 연도 < 적용 연도) 판정 → 미리보기 모드 + 1월 기본 + 밀린 말씀 0일
  const isBeforePlanYear = useMemo(
    () => new Date().getFullYear() < planYear,
    [planYear]
  );

  const featuredPlanDay = useMemo(
    () => (isBeforePlanYear ? READING_PLAN_2027[0] : getTodayPlanDay()),
    [isBeforePlanYear]
  );

  const [activeTab, setActiveTab] = useState<BibleTab>(
    planEnabled ? "plan" : "all"
  );
  const [planFilter, setPlanFilter] = useState<"all" | "missed">("all");
  const [selectedMonth, setSelectedMonth] = useState<number>(
    isBeforePlanYear ? 1 : featuredPlanDay.month
  );
  const [expandedBookCode, setExpandedBookCode] = useState<string>("GEN");

  const [checkedSet, setCheckedSet] = useState<Set<string>>(new Set());
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [toast, setToast] = useState("");
  const [authSheetOpen, setAuthSheetOpen] = useState(false);
  const [certSheetOpen, setCertSheetOpen] = useState(false);
  const [certBusyScope, setCertBusyScope] = useState<CertificateScope | null>(
    null
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setCheckedSet(new Set());
      return;
    }

    let active = true;
    setLoadingProgress(true);
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoadingProgress(false);
      return;
    }

    void Promise.resolve(
      supabase.rpc("yoram_get_bible_progress", {
        p_token: token,
      })
    )
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !Array.isArray(data)) return;
        const rows = data as YoramBibleProgressRow[];
        setCheckedSet(new Set(rows.map((r) => String(r.chapter_key))));
      })
      .finally(() => {
        if (active) setLoadingProgress(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, token]);

  const toggleChapters = useCallback(
    async (keys: string[], nextChecked: boolean) => {
      if (keys.length === 0) return;

      if (!isAuthenticated || !token) {
        setAuthSheetOpen(true);
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        showToast("DB 연결이 설정되지 않아 저장할 수 없습니다.");
        return;
      }

      let previousSnapshot: Set<string> = new Set();
      setCheckedSet((prev) => {
        previousSnapshot = new Set(prev);
        const next = new Set(prev);
        for (const k of keys) {
          if (nextChecked) next.add(k);
          else next.delete(k);
        }
        return next;
      });

      try {
        const { data, error } = await supabase.rpc(
          "yoram_toggle_bible_chapters",
          {
            p_token: token,
            p_chapter_keys: keys,
            p_checked: nextChecked,
          }
        );

        const res = data as YoramToggleBibleResponse | null;
        if (error || !res?.ok) {
          setCheckedSet(previousSnapshot);
          showToast(
            res?.message || "기록 저장에 실패했습니다. 잠시 후 다시 시도해 주세요."
          );
        }
      } catch {
        setCheckedSet(previousSnapshot);
        showToast("네트워크 오류로 저장되지 않았습니다.");
      }
    },
    [isAuthenticated, token, showToast]
  );

  const stats = useMemo(() => {
    let otChecked = 0;
    let ntChecked = 0;

    for (const book of BIBLE_BOOKS) {
      let count = 0;
      for (let c = 1; c <= book.chapters; c++) {
        if (checkedSet.has(makeChapterKey(book.code, c))) count++;
      }
      if (book.testament === "OT") otChecked += count;
      else ntChecked += count;
    }

    const totalChecked = otChecked + ntChecked;
    return {
      totalChecked,
      otChecked,
      ntChecked,
      totalPct: (totalChecked / TOTAL_BIBLE_CHAPTERS) * 100,
      otPct: (otChecked / TOTAL_OT_CHAPTERS) * 100,
      ntPct: (ntChecked / TOTAL_NT_CHAPTERS) * 100,
    };
  }, [checkedSet]);

  const isDayComplete = useCallback(
    (day: ReadingPlanDay) =>
      day.chapterKeys.length > 0 &&
      day.chapterKeys.every((k) => checkedSet.has(k)),
    [checkedSet]
  );

  // 시작 연도 이전에는 밀린 말씀 0일, 시작 이후에는 오늘 이전 미완료 날짜 집계
  const missedPlanDays = useMemo(() => {
    if (isBeforePlanYear) return [];
    return READING_PLAN_2027.filter(
      (d) => d.dayOfYear < featuredPlanDay.dayOfYear && !isDayComplete(d)
    );
  }, [isBeforePlanYear, featuredPlanDay.dayOfYear, isDayComplete]);

  const visiblePlanDays = useMemo(() => {
    if (planFilter === "missed") return missedPlanDays;
    return READING_PLAN_2027.filter((d) => d.month === selectedMonth);
  }, [planFilter, missedPlanDays, selectedMonth]);

  const visibleBooks: readonly BibleBook[] = useMemo(() => {
    if (activeTab === "ot") {
      return BIBLE_BOOKS.filter((b) => b.testament === "OT");
    }
    if (activeTab === "nt") {
      return BIBLE_BOOKS.filter((b) => b.testament === "NT");
    }
    return BIBLE_BOOKS;
  }, [activeTab]);

  const featuredComplete = isDayComplete(featuredPlanDay);
  const featuredReadingUrl = buildBibleReadingUrl(
    settings.bible_reading_url_template,
    featuredPlanDay.firstBookBskoreaCode,
    featuredPlanDay.firstChapter
  );

  const handleDownloadCertificate = async (scope: CertificateScope) => {
    if (!member) {
      setAuthSheetOpen(true);
      return;
    }
    setCertBusyScope(scope);
    try {
      const todayLabel = new Date().toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
      const blob = await generateBibleCertificatePng({
        churchName,
        memberName: member.name,
        memberPosition: member.position,
        scope,
        planYear,
        completedDateText: todayLabel,
      });
      const scopeName =
        scope === "ALL" ? "성경1독" : scope === "OT" ? "구약완독" : "신약완독";
      downloadBlobAsFile(
        blob,
        `${planYear}_${scopeName}_완주인증서_${member.name}.png`
      );
      showToast("완주 인증서 이미지가 저장되었습니다.");
    } catch {
      showToast("인증서 이미지 생성에 실패했습니다.");
    } finally {
      setCertBusyScope(null);
    }
  };

  const tabs: { key: BibleTab; label: string }[] = planEnabled
    ? [
        { key: "plan", label: "올해 읽기표" },
        { key: "all", label: "성경전체" },
        { key: "ot", label: "구약" },
        { key: "nt", label: "신약" },
      ]
    : [
        { key: "all", label: "성경전체" },
        { key: "ot", label: "구약" },
        { key: "nt", label: "신약" },
      ];

  return (
    <AppShell title="성경읽기 체크" backHref="/">
      <div className="space-y-3.5">
        {toast && (
          <div className="rounded-xl bg-slate-900/90 text-white text-xs px-3.5 py-2.5 text-center">
            {toast}
          </div>
        )}

        {/* 상단 진도율 요약 카드 (스카이 블루 파스텔 테마) */}
        <Card pastel="sky" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-base font-bold text-slate-900 truncate">
                  {planYear} 성경 1독 진도
                </h2>
                {loadingProgress && (
                  <Loader2 className="w-4 h-4 animate-spin text-sky-600 shrink-0" />
                )}
              </div>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                전체 {stats.totalChecked.toLocaleString()} /{" "}
                {TOTAL_BIBLE_CHAPTERS.toLocaleString()}장 (
                {stats.totalPct.toFixed(1)}%)
              </p>
            </div>

            <Button
              variant="secondary"
              tone="sky"
              size="compact"
              onClick={() => setCertSheetOpen(true)}
              className="bg-white/90"
            >
              <Award className="w-3.5 h-3.5" />
              <span>완주 인증서</span>
            </Button>
          </div>

          <div className="w-full h-2.5 rounded-full bg-white/80 overflow-hidden">
            <div
              className="h-full bg-sky-500 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, stats.totalPct)}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white/90 border border-sky-200/60 px-3 py-2 flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-slate-600">구약</span>
              <span className="font-bold text-slate-900">
                {stats.otChecked}/{TOTAL_OT_CHAPTERS}
                <span className="text-sky-700 ml-1">
                  ({stats.otPct.toFixed(0)}%)
                </span>
              </span>
            </div>
            <div className="rounded-xl bg-white/90 border border-sky-200/60 px-3 py-2 flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-slate-600">신약</span>
              <span className="font-bold text-slate-900">
                {stats.ntChecked}/{TOTAL_NT_CHAPTERS}
                <span className="text-sky-700 ml-1">
                  ({stats.ntPct.toFixed(0)}%)
                </span>
              </span>
            </div>
          </div>

          {!isAuthenticated && (
            <div className="rounded-xl bg-white/90 border border-amber-200/80 px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-xs text-amber-950 flex items-center gap-1.5 min-w-0">
                <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="break-keep">
                  성경읽기·듣기는 바로 가능, 체크 저장은 교인 인증 필요
                </span>
              </span>
              <Button
                variant="primary"
                tone="sky"
                size="compact"
                onClick={() => setAuthSheetOpen(true)}
                className="shrink-0"
              >
                인증
              </Button>
            </div>
          )}
        </Card>

        {/* 오늘의 말씀 (또는 시작 전 미리보기) 상단 하이라이트 카드 */}
        {planEnabled && (
          <Card className="bg-white border-sky-200/75 space-y-3">
            {isBeforePlanYear && (
              <div className="rounded-xl bg-amber-50 border border-amber-200/70 px-3 py-2 text-xs font-semibold text-amber-950 leading-relaxed break-keep">
                🌱 {planYear} 성경 1독 시작 전 미리보기 (1월 1일 창세기 1~3장부터
                시작해요!)
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Badge tone="sky" className="tabular-nums">
                  <Sparkles className="w-3 h-3" />
                  <span>
                    {isBeforePlanYear
                      ? `첫날 ${featuredPlanDay.shortDate}`
                      : `오늘 ${featuredPlanDay.shortDate}`}
                  </span>
                </Badge>
                <span className="text-xs font-medium text-slate-500">
                  {featuredPlanDay.testament === "OT" ? "구약" : "신약"} ·{" "}
                  {featuredPlanDay.chapterKeys.length}장
                </span>
              </div>
              {featuredComplete && <Badge tone="mint">완료</Badge>}
            </div>

            <p className="text-lg font-extrabold text-slate-900 leading-snug break-keep">
              {featuredPlanDay.label}
            </p>

            {/* 공식 버튼 명칭 엄수: '성경읽기' · '성경듣기' (대표 성경듣기 버튼은 상단 카드에 배치) */}
            <div className="grid grid-cols-2 gap-2">
              <a
                href={featuredReadingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-10 rounded-xl px-3 py-2 text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200/80 hover:bg-sky-100/80 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>성경읽기</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70 shrink-0" />
              </a>
              <a
                href={audioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-10 rounded-xl px-3 py-2 text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200/80 hover:bg-amber-100/80 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Headphones className="w-4 h-4 shrink-0" />
                <span>성경듣기</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70 shrink-0" />
              </a>
            </div>

            {/* 체크 아이콘 중복 제거 (단일 Check 아이콘) */}
            <Button
              variant={featuredComplete ? "secondary" : "primary"}
              tone="sky"
              size="primary"
              fullWidth
              onClick={() =>
                void toggleChapters(
                  featuredPlanDay.chapterKeys,
                  !featuredComplete
                )
              }
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>
                {featuredComplete
                  ? "오늘 분량 읽기 완료됨 (취소)"
                  : "오늘 분량 읽기 완료"}
              </span>
            </Button>
          </Card>
        )}

        {/* 4개 양방향 동기화 탭 */}
        <div
          className={`grid gap-1 rounded-2xl bg-sky-100/70 p-1 ${
            tabs.length === 4 ? "grid-cols-4" : "grid-cols-3"
          }`}
          role="tablist"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={[
                  "min-h-9 rounded-xl px-1 py-1 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                  active
                    ? "bg-white text-sky-800 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900",
                ].join(" ")}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 탭 1: 올해 읽기표 (6칸 × 2줄 월 선택 + 말줄임 없는 본문 + 깔끔한 성경읽기 버튼) */}
        {activeTab === "plan" && planEnabled && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={planFilter === "all" ? "primary" : "outline"}
                tone="sky"
                size="secondary"
                fullWidth
                onClick={() => setPlanFilter("all")}
              >
                <span>전체 보기</span>
              </Button>
              <Button
                variant={planFilter === "missed" ? "primary" : "outline"}
                tone="sky"
                size="secondary"
                fullWidth
                onClick={() => setPlanFilter("missed")}
              >
                <span className="tabular-nums">
                  밀린 말씀만 ({missedPlanDays.length}일)
                </span>
              </Button>
            </div>

            {/* 스크롤바 없는 6칸 × 2줄 월 선택 그리드 (1~6월 / 7~12월) */}
            {planFilter === "all" && (
              <div className="grid grid-cols-6 gap-1.5">
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => {
                  const active = selectedMonth === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMonth(m)}
                      className={[
                        "min-h-9 rounded-xl text-xs font-bold whitespace-nowrap border tabular-nums cursor-pointer transition-colors",
                        active
                          ? "bg-sky-600 text-white border-sky-600 shadow-2xs"
                          : "bg-white text-slate-700 border-amber-200/70 hover:bg-sky-50/70",
                      ].join(" ")}
                    >
                      {m}월
                    </button>
                  );
                })}
              </div>
            )}

            {visiblePlanDays.length === 0 ? (
              <Card pastel="sky" className="py-10 text-center space-y-1.5">
                <p className="text-base font-bold text-sky-900">
                  밀린 말씀이 없습니다!
                </p>
                <p className="text-xs text-slate-600 break-keep">
                  {isBeforePlanYear
                    ? `${planYear}년 1월 1일부터 성경 1독 읽기표가 시작됩니다.`
                    : "오늘까지 모든 읽기표 분량을 빠짐없이 완료하셨습니다."}
                </p>
              </Card>
            ) : (
              <div className="space-y-2">
                {visiblePlanDays.map((day) => {
                  const done = isDayComplete(day);
                  const isFeatured =
                    !isBeforePlanYear &&
                    day.dayOfYear === featuredPlanDay.dayOfYear;
                  const readHref = buildBibleReadingUrl(
                    settings.bible_reading_url_template,
                    day.firstBookBskoreaCode,
                    day.firstChapter
                  );
                  const doneInDay = day.chapterKeys.filter((k) =>
                    checkedSet.has(k)
                  ).length;

                  return (
                    <Card
                      key={day.mmdd}
                      slim
                      className={[
                        "flex items-center justify-between gap-2.5",
                        isFeatured ? "border-sky-400 bg-sky-50/50" : "",
                        done && !isFeatured ? "bg-amber-50/35" : "",
                      ].join(" ")}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          void toggleChapters(day.chapterKeys, !done)
                        }
                        aria-pressed={done}
                        className="flex-1 min-w-0 flex items-start gap-2.5 text-left cursor-pointer py-0.5"
                      >
                        <span
                          className={[
                            "w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors",
                            done
                              ? "bg-sky-600 border-sky-600 text-white"
                              : "bg-white border-slate-300 text-transparent",
                          ].join(" ")}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-sky-700 tabular-nums shrink-0">
                              {day.shortDate}
                            </span>
                            {isFeatured && (
                              <Badge tone="sky">오늘</Badge>
                            )}
                            {!done && doneInDay > 0 && (
                              <span className="text-xs text-slate-400 tabular-nums">
                                ({doneInDay}/{day.chapterKeys.length})
                              </span>
                            )}
                          </div>
                          {/* 말줄임(...) 제거 → 긴 성경 범위도 2줄까지 온전히 표시 */}
                          <p
                            className={[
                              "text-sm font-bold line-clamp-2 leading-snug break-keep mt-0.5",
                              done
                                ? "text-slate-400 line-through"
                                : "text-slate-800",
                            ].join(" ")}
                          >
                            {day.label}
                          </p>
                        </div>
                      </button>

                      {/* 중복 '성경듣기' 제거 → 우측에 깔끔한 '성경읽기' 버튼만 배치 */}
                      <a
                        href={readHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-9 px-3 py-1.5 rounded-xl bg-sky-50 text-sky-800 border border-sky-200/80 hover:bg-sky-100 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span>성경읽기</span>
                      </a>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 탭 2~4: 성경전체 / 구약 / 신약 (66권 1,189장 개별 체크) */}
        {activeTab !== "plan" && (
          <div className="space-y-2">
            {visibleBooks.map((book) => {
              const allKeys = getBookChapterKeys(book);
              const doneCount = allKeys.filter((k) => checkedSet.has(k)).length;
              const allDone = doneCount === book.chapters;
              const isOpen = expandedBookCode === book.code;
              const firstReadUrl = buildBibleReadingUrl(
                settings.bible_reading_url_template,
                book.bskoreaCode,
                1
              );

              return (
                <Card key={book.code} noPadding className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedBookCode((prev) =>
                        prev === book.code ? "" : book.code
                      )
                    }
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-sky-50/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={[
                          "min-w-8 h-8 px-1.5 rounded-xl text-xs font-bold flex items-center justify-center shrink-0",
                          allDone
                            ? "bg-sky-600 text-white"
                            : "bg-sky-50 text-sky-700",
                        ].join(" ")}
                      >
                        {book.shortName}
                      </span>
                      <span className="text-base font-bold text-slate-900 truncate">
                        {book.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={[
                          "text-xs font-bold tabular-nums",
                          allDone ? "text-sky-700" : "text-slate-500",
                        ].join(" ")}
                      >
                        {doneCount}/{book.chapters}장
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-2.5 border-t border-amber-100/80 space-y-3 bg-sky-50/30">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={firstReadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-8 px-3 py-1 rounded-xl bg-sky-50 text-sky-800 border border-sky-200/80 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>성경읽기</span>
                          </a>
                          <a
                            href={audioUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-8 px-3 py-1 rounded-xl bg-white text-slate-700 border border-amber-200/70 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Headphones className="w-3.5 h-3.5" />
                            <span>성경듣기</span>
                          </a>
                        </div>

                        <Button
                          variant={allDone ? "outline" : "secondary"}
                          tone="sky"
                          size="compact"
                          onClick={() => void toggleChapters(allKeys, !allDone)}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{allDone ? "전체 해제" : "이 책 전체 완료"}</span>
                        </Button>
                      </div>

                      <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                        {allKeys.map((key, idx) => {
                          const chapNum = idx + 1;
                          const checked = checkedSet.has(key);
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() =>
                                void toggleChapters([key], !checked)
                              }
                              aria-pressed={checked}
                              className={[
                                "min-h-10 rounded-xl text-xs font-bold tabular-nums border transition-colors cursor-pointer flex items-center justify-center",
                                checked
                                  ? "bg-sky-600 text-white border-sky-600 shadow-2xs"
                                  : "bg-white text-slate-700 border-sky-200/70 hover:border-sky-400",
                              ].join(" ")}
                            >
                              {chapNum}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <MemberAuthSheet
        open={authSheetOpen}
        onClose={() => setAuthSheetOpen(false)}
        title="성경읽기 진도 저장"
        subtitle="교인 간편 인증을 완료하시면 체크한 장이 안전하게 자동 저장됩니다."
      />

      <BottomSheet
        open={certSheetOpen}
        onClose={() => setCertSheetOpen(false)}
        title={`${planYear} 성경 1독 완주 인증서`}
        subtitle="100% 달성한 과정의 인증서 이미지를 스마트폰에 저장하실 수 있습니다."
      >
        <div className="space-y-3">
          {(
            [
              {
                scope: "ALL" as const,
                label: "성경 전체 1독",
                current: stats.totalChecked,
                total: TOTAL_BIBLE_CHAPTERS,
              },
              {
                scope: "OT" as const,
                label: "구약 성경 완독",
                current: stats.otChecked,
                total: TOTAL_OT_CHAPTERS,
              },
              {
                scope: "NT" as const,
                label: "신약 성경 완독",
                current: stats.ntChecked,
                total: TOTAL_NT_CHAPTERS,
              },
            ] as const
          ).map((item) => {
            const achieved = item.current >= item.total;
            const pct = ((item.current / item.total) * 100).toFixed(1);
            const busy = certBusyScope === item.scope;

            return (
              <div
                key={item.scope}
                className={[
                  "rounded-2xl border p-3.5 space-y-2.5",
                  achieved
                    ? "bg-sky-50/80 border-sky-300"
                    : "bg-white border-amber-100",
                ].join(" ")}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      {item.current.toLocaleString()} /{" "}
                      {item.total.toLocaleString()}장 ({pct}%)
                    </p>
                  </div>
                  <Badge tone={achieved ? "sky" : "slate"}>
                    {achieved ? "달성 완료" : "진행 중"}
                  </Badge>
                </div>

                <Button
                  variant={achieved ? "primary" : "outline"}
                  tone="sky"
                  size="secondary"
                  fullWidth
                  disabled={!achieved || busy}
                  onClick={() => void handleDownloadCertificate(item.scope)}
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {achieved
                      ? "인증서 이미지(PNG) 저장"
                      : `${(item.total - item.current).toLocaleString()}장 남음`}
                  </span>
                </Button>
              </div>
            );
          })}
        </div>
      </BottomSheet>
    </AppShell>
  );
}
