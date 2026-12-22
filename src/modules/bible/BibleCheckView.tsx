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
  type YoramPublicSettings,
  type YoramToggleBibleResponse,
} from "@/lib/types";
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
  churchName: string;
  settings: YoramPublicSettings;
}

export function BibleCheckView({ churchName, settings }: BibleCheckViewProps) {
  const { token, member, isAuthenticated } = useYoramAuth();

  const planEnabled = settings.bible_plan_enabled !== false;
  const planYear = settings.bible_plan_year || 2027;
  const audioUrl =
    sanitizeExternalUrl(settings.bible_audio_url) || DEFAULT_BIBLE_AUDIO_URL;

  const todayPlan = useMemo(() => getTodayPlanDay(), []);

  const [activeTab, setActiveTab] = useState<BibleTab>(
    planEnabled ? "plan" : "all"
  );
  const [planFilter, setPlanFilter] = useState<"all" | "missed">("all");
  const [selectedMonth, setSelectedMonth] = useState<number>(todayPlan.month);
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

  // 인증된 성도의 1,189장 진도 로드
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

  // 낙관적 UI 업데이트 + RPC 동기화 (실패 시 자동 롤백)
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

  // 진도 통계 (전체 / 구약 / 신약)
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

  // 오늘 이전 날짜 중 미완료된 밀린 말씀
  const missedPlanDays = useMemo(() => {
    return READING_PLAN_2027.filter(
      (d) => d.dayOfYear < todayPlan.dayOfYear && !isDayComplete(d)
    );
  }, [todayPlan.dayOfYear, isDayComplete]);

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

  const todayComplete = isDayComplete(todayPlan);
  const todayReadingUrl = buildBibleReadingUrl(
    settings.bible_reading_url_template,
    todayPlan.firstBookBskoreaCode,
    todayPlan.firstChapter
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

        {/* 상단 진도율 요약 카드 + 완주 인증서 버튼 */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-slate-900 truncate">
                  {planYear} 성경 1독 진도
                </h2>
                {loadingProgress && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700 shrink-0" />
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                전체 {stats.totalChecked.toLocaleString()} /{" "}
                {TOTAL_BIBLE_CHAPTERS.toLocaleString()}장 (
                {stats.totalPct.toFixed(1)}%)
              </p>
            </div>

            <Button
              variant="secondary"
              size="compact"
              onClick={() => setCertSheetOpen(true)}
            >
              <Award className="w-3.5 h-3.5" />
              <span>완주 인증서</span>
            </Button>
          </div>

          <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-teal-700 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, stats.totalPct)}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-slate-600">구약</span>
              <span className="font-bold text-slate-900">
                {stats.otChecked}/{TOTAL_OT_CHAPTERS}
                <span className="text-teal-700 ml-1">
                  ({stats.otPct.toFixed(0)}%)
                </span>
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-slate-600">신약</span>
              <span className="font-bold text-slate-900">
                {stats.ntChecked}/{TOTAL_NT_CHAPTERS}
                <span className="text-teal-700 ml-1">
                  ({stats.ntPct.toFixed(0)}%)
                </span>
              </span>
            </div>
          </div>

          {!isAuthenticated && (
            <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-xs text-amber-950 flex items-center gap-1.5 min-w-0">
                <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span className="truncate">
                  성경읽기·듣기는 바로 가능, 체크 저장은 교인 인증 필요
                </span>
              </span>
              <Button
                variant="primary"
                size="compact"
                onClick={() => setAuthSheetOpen(true)}
                className="shrink-0"
              >
                인증
              </Button>
            </div>
          )}
        </Card>

        {/* 오늘의 말씀 상단 하이라이트 카드 */}
        {planEnabled && (
          <Card className="bg-gradient-to-br from-teal-50/80 via-white to-white border-teal-200/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Badge tone="teal" className="tabular-nums">
                  <Sparkles className="w-3 h-3" />
                  <span>오늘 {todayPlan.shortDate}</span>
                </Badge>
                <span className="text-xs font-medium text-slate-500">
                  {todayPlan.testament === "OT" ? "구약" : "신약"} ·{" "}
                  {todayPlan.chapterKeys.length}장
                </span>
              </div>
              {todayComplete && <Badge tone="teal">완료 ✓</Badge>}
            </div>

            <p className="text-base font-bold text-slate-900 leading-snug">
              {todayPlan.label}
            </p>

            {/* 공식 버튼 명칭 엄수: '성경읽기' · '성경듣기' */}
            <div className="grid grid-cols-2 gap-2">
              <a
                href={todayReadingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 rounded-lg px-3 text-xs font-semibold bg-white text-teal-800 border border-teal-200/90 hover:bg-teal-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>성경읽기</span>
                <ExternalLink className="w-3 h-3 opacity-70 shrink-0" />
              </a>
              <a
                href={audioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 rounded-lg px-3 text-xs font-semibold bg-white text-slate-700 border border-slate-200/90 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Headphones className="w-3.5 h-3.5 shrink-0" />
                <span>성경듣기</span>
                <ExternalLink className="w-3 h-3 opacity-70 shrink-0" />
              </a>
            </div>

            <Button
              variant={todayComplete ? "secondary" : "primary"}
              size="primary"
              fullWidth
              onClick={() =>
                void toggleChapters(todayPlan.chapterKeys, !todayComplete)
              }
            >
              <Check className="w-4 h-4" />
              <span>
                {todayComplete
                  ? "오늘 분량 읽기 완료됨 (눌러서 취소)"
                  : "오늘 분량 읽기 완료 ✓"}
              </span>
            </Button>
          </Card>
        )}

        {/* 4개 양방향 동기화 탭 */}
        <div
          className={`grid gap-1 rounded-xl bg-slate-200/70 p-1 ${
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
                  "h-9 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                  active
                    ? "bg-white text-teal-800 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900",
                ].join(" ")}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 탭 1: 올해 읽기표 (2027 1독표 + 밀린 말씀 모아보기) */}
        {activeTab === "plan" && planEnabled && (
          <div className="space-y-3">
            {/* 전체 보기 | 밀린 말씀만 (N일) 토글 */}
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={planFilter === "all" ? "primary" : "outline"}
                size="secondary"
                fullWidth
                onClick={() => setPlanFilter("all")}
              >
                <span>전체 보기</span>
              </Button>
              <Button
                variant={planFilter === "missed" ? "primary" : "outline"}
                size="secondary"
                fullWidth
                onClick={() => setPlanFilter("missed")}
              >
                <span className="tabular-nums">
                  밀린 말씀만 ({missedPlanDays.length}일)
                </span>
              </Button>
            </div>

            {/* 월별 빠른 이동 칩 (전체 보기일 때) */}
            {planFilter === "all" && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => {
                  const active = selectedMonth === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMonth(m)}
                      className={[
                        "h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap border tabular-nums cursor-pointer shrink-0 transition-colors",
                        active
                          ? "bg-teal-700 text-white border-teal-700"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50",
                      ].join(" ")}
                    >
                      {m}월
                    </button>
                  );
                })}
              </div>
            )}

            {visiblePlanDays.length === 0 ? (
              <Card className="py-10 text-center space-y-1.5">
                <p className="text-sm font-bold text-teal-800">
                  밀린 말씀이 없습니다!
                </p>
                <p className="text-xs text-slate-500">
                  오늘까지 모든 읽기표 분량을 빠짐없이 완료하셨습니다.
                </p>
              </Card>
            ) : (
              <div className="space-y-2">
                {visiblePlanDays.map((day) => {
                  const done = isDayComplete(day);
                  const isToday = day.dayOfYear === todayPlan.dayOfYear;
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
                        isToday ? "border-teal-400 bg-teal-50/40" : "",
                        done && !isToday ? "bg-slate-50/70" : "",
                      ].join(" ")}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          void toggleChapters(day.chapterKeys, !done)
                        }
                        aria-pressed={done}
                        className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <span
                          className={[
                            "w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors",
                            done
                              ? "bg-teal-700 border-teal-700 text-white"
                              : "bg-white border-slate-300 text-transparent",
                          ].join(" ")}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-teal-800 tabular-nums shrink-0">
                              {day.shortDate}
                            </span>
                            {isToday && (
                              <Badge tone="teal" className="text-[10px] px-1.5 py-0">
                                오늘
                              </Badge>
                            )}
                            {!done && doneInDay > 0 && (
                              <span className="text-[11px] text-slate-400 tabular-nums">
                                ({doneInDay}/{day.chapterKeys.length})
                              </span>
                            )}
                          </div>
                          <p
                            className={[
                              "text-xs font-semibold truncate mt-0.5",
                              done
                                ? "text-slate-400 line-through"
                                : "text-slate-800",
                            ].join(" ")}
                          >
                            {day.label}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={readHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-2.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200/80 hover:bg-teal-100 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>성경읽기</span>
                        </a>
                        <a
                          href={audioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-2 rounded-lg bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>성경듣기</span>
                        </a>
                      </div>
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
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={[
                          "w-7 h-7 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0",
                          allDone
                            ? "bg-teal-700 text-white"
                            : "bg-teal-50 text-teal-800",
                        ].join(" ")}
                      >
                        {book.shortName}
                      </span>
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {book.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={[
                          "text-xs font-bold tabular-nums",
                          allDone ? "text-teal-700" : "text-slate-500",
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
                    <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3 bg-slate-50/40">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={firstReadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-8 px-2.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200/80 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>성경읽기</span>
                          </a>
                          <a
                            href={audioUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-8 px-2.5 rounded-lg bg-white text-slate-700 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Headphones className="w-3.5 h-3.5" />
                            <span>성경듣기</span>
                          </a>
                        </div>

                        <Button
                          variant={allDone ? "outline" : "secondary"}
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
                                "h-10 rounded-xl text-xs font-bold tabular-nums border transition-colors cursor-pointer flex items-center justify-center",
                                checked
                                  ? "bg-teal-700 text-white border-teal-700 shadow-2xs"
                                  : "bg-white text-slate-700 border-slate-200 hover:border-teal-300",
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

      {/* 교인 인증 시트 */}
      <MemberAuthSheet
        open={authSheetOpen}
        onClose={() => setAuthSheetOpen(false)}
        title="성경읽기 진도 저장"
        subtitle="교인 간편 인증을 완료하시면 체크한 장이 안전하게 자동 저장됩니다."
      />

      {/* 완주 인증서 발급 시트 */}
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
                    ? "bg-teal-50/70 border-teal-300"
                    : "bg-slate-50 border-slate-200/80",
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
                  <Badge tone={achieved ? "teal" : "slate"}>
                    {achieved ? "달성 완료" : "진행 중"}
                  </Badge>
                </div>

                <Button
                  variant={achieved ? "primary" : "outline"}
                  size="secondary"
                  fullWidth
                  disabled={!achieved || busy}
                  onClick={() => void handleDownloadCertificate(item.scope)}
                >
                  {busy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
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
