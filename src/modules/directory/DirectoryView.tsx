"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Grid3X3,
  List,
  Loader2,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { AppShell, Badge, Button, Card } from "@/design-system";
import type { YoramDirectoryRow } from "@/lib/types";
import { formatPhoneAuto, normalizePhoneDigits } from "@/lib/yoram-auth";
import {
  MemberAuthCard,
  ProfileRequestSheet,
  useYoramAuth,
} from "@/modules/auth";
import { fetchDirectoryWithCache } from "./directory-cache";
import { matchesKoreanQuery } from "./korean-search";
import {
  MemberDetailSheet,
  MemberInitialAvatar,
} from "./MemberDetailSheet";

type FilterCategory = "all" | "group" | "position" | "team";
type ViewMode = "list" | "grid";

export interface DirectoryViewProps {
  groupLabel?: string;
}

export function DirectoryView({ groupLabel = "목장" }: DirectoryViewProps) {
  const { token, member, isAuthenticated, ready } = useYoramAuth();

  const [rows, setRows] = useState<YoramDirectoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);

  const [query, setQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<FilterCategory>("all");
  const [filterValue, setFilterValue] = useState<string>("");
  const [viewMode, setViewMode] = useState<ViewMode>("list");

  const [selected, setSelected] = useState<YoramDirectoryRow | null>(null);
  const [profileReqPhone, setProfileReqPhone] = useState<string | null>(null);

  const loadData = useCallback(
    async (forceRefresh = false) => {
      if (!token) return;
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const res = await fetchDirectoryWithCache(token, { forceRefresh });
        if (res.error) {
          setError(res.error);
        } else {
          setRows(res.rows);
          setFetchedAt(res.fetchedAt);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    if (isAuthenticated && token) {
      void loadData(false);
    }
  }, [isAuthenticated, token, loadData]);

  const filterOptions = useMemo(() => {
    const groups = new Set<string>();
    const positions = new Set<string>();
    const teams = new Set<string>();

    for (const r of rows) {
      if (r.group_name.trim()) groups.add(r.group_name.trim());
      if (r.position.trim()) positions.add(r.position.trim());
      for (const t of r.team_names) {
        if (t.trim()) teams.add(t.trim());
      }
    }

    return {
      group: Array.from(groups).sort((a, b) => a.localeCompare(b, "ko")),
      position: Array.from(positions).sort((a, b) => a.localeCompare(b, "ko")),
      team: Array.from(teams).sort((a, b) => a.localeCompare(b, "ko")),
    };
  }, [rows]);

  const activeChips =
    filterCategory === "all" ? [] : filterOptions[filterCategory];

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (filterCategory === "group" && filterValue) {
        if (r.group_name !== filterValue) return false;
      } else if (filterCategory === "position" && filterValue) {
        if (r.position !== filterValue) return false;
      } else if (filterCategory === "team" && filterValue) {
        if (!r.team_names.includes(filterValue)) return false;
      }

      if (!query.trim()) return true;
      return (
        matchesKoreanQuery(r.name, query) ||
        matchesKoreanQuery(r.group_name, query) ||
        matchesKoreanQuery(r.position, query) ||
        r.team_names.some((t) => matchesKoreanQuery(t, query))
      );
    });
  }, [rows, filterCategory, filterValue, query]);

  const handleCategoryChange = (cat: FilterCategory) => {
    setFilterCategory(cat);
    if (cat === "all") {
      setFilterValue("");
    } else {
      const opts = filterOptions[cat];
      setFilterValue(opts[0] || "");
    }
  };

  const updatedLabel = fetchedAt
    ? new Date(fetchedAt).toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <AppShell title="교인 요람" backHref="/">
      {!ready ? (
        <Card className="h-44 animate-pulse bg-emerald-50/50" />
      ) : !isAuthenticated ? (
        <MemberAuthCard
          title="교인 요람"
          description="성도님들의 소중한 연락처 보호를 위해 등록된 교인만 간편 인증 후 열람할 수 있습니다."
          pastel="mint"
          tone="mint"
        />
      ) : (
        <div className="space-y-3">
          {/* 리프 민트 검색 · 필터 카드 */}
          <Card pastel="mint" slim className="space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-emerald-600/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`이름·초성(ㄱㅇㅎ)·${groupLabel}·사역팀`}
                  className="w-full min-h-10 rounded-xl border border-emerald-200/80 bg-white pl-9 pr-8 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="검색어 지우기"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <Button
                variant="outline"
                size="compact"
                onClick={() => void loadData(true)}
                disabled={refreshing}
                aria-label="요람 새로고침"
                className="min-h-10 px-2.5 shrink-0 bg-white border-emerald-200/80"
              >
                <RefreshCw
                  className={`w-4 h-4 text-emerald-700 ${refreshing ? "animate-spin" : ""}`}
                />
                <span>새로고침</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 min-w-0">
                {(
                  [
                    { key: "all", label: "전체" },
                    { key: "group", label: `${groupLabel}별` },
                    { key: "position", label: "직분별" },
                    { key: "team", label: "사역팀별" },
                  ] as const
                ).map((item) => {
                  const active = filterCategory === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleCategoryChange(item.key)}
                      className={[
                        "min-h-8 px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer",
                        active
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                          : "bg-white/90 text-slate-700 border-emerald-200/70 hover:bg-white",
                      ].join(" ")}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div
                className="inline-flex rounded-xl bg-white/80 p-0.5 border border-emerald-200/70 shrink-0"
                role="group"
                aria-label="보기 형식 전환"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="목록형 보기"
                  className={[
                    "min-h-8 px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer",
                    viewMode === "list"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600",
                  ].join(" ")}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>목록</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="3:4 사진첩 보기"
                  className={[
                    "min-h-8 px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer",
                    viewMode === "grid"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600",
                  ].join(" ")}
                >
                  <Grid3X3 className="w-3.5 h-3.5" />
                  <span>사진첩</span>
                </button>
              </div>
            </div>

            {activeChips.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-emerald-200/50">
                {activeChips.map((val) => {
                  const active = filterValue === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFilterValue(val)}
                      className={[
                        "min-h-8 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer",
                        active
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white/90 text-emerald-900 border-emerald-200/70 hover:bg-white",
                      ].join(" ")}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <div className="flex items-center justify-between px-1 text-xs text-slate-600">
            <span className="tabular-nums font-medium">
              성도 <strong className="text-slate-900">{filteredRows.length}</strong>명
              {rows.length !== filteredRows.length && ` (전체 ${rows.length}명)`}
            </span>
            {updatedLabel && (
              <span className="text-xs text-slate-400 tabular-nums">
                기준 {updatedLabel}
              </span>
            )}
          </div>

          {error && (
            <Card pastel="coral" className="text-xs text-rose-800">
              {error}
            </Card>
          )}

          {loading ? (
            <Card className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              <p className="text-xs">교인 요람을 불러오는 중입니다…</p>
            </Card>
          ) : filteredRows.length === 0 ? (
            <Card className="py-10 text-center space-y-2">
              <Users className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                일치하는 성도가 없습니다
              </p>
              <p className="text-xs text-slate-500">
                검색어나 필터 조건을 변경해 보세요.
              </p>
            </Card>
          ) : viewMode === "list" ? (
            <div className="space-y-2">
              {filteredRows.map((item) => {
                const digits = normalizePhoneDigits(item.phone);
                const phoneText = digits ? formatPhoneAuto(digits) : "";
                return (
                  <Card
                    key={item.id}
                    slim
                    className="flex items-center justify-between gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => setSelected(item)}
                      className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <MemberInitialAvatar
                        name={item.name}
                        photoUrl={item.photo_url}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="text-base font-bold text-slate-900 truncate">
                            {item.name}
                          </span>
                          {item.position && (
                            <span className="text-xs text-slate-600 shrink-0">
                              {item.position}
                            </span>
                          )}
                          {item.group_name && (
                            <Badge tone="mint">{item.group_name}</Badge>
                          )}
                        </div>
                        {phoneText && (
                          <p className="text-xs text-slate-500 tabular-nums mt-0.5 truncate">
                            {phoneText}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={digits ? `tel:${digits}` : undefined}
                        aria-label={`${item.name} 전화걸기`}
                        className={[
                          "w-10 h-10 rounded-xl border flex items-center justify-center transition-colors",
                          digits
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100"
                            : "bg-slate-50 text-slate-300 border-slate-200 pointer-events-none",
                        ].join(" ")}
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                      <a
                        href={digits ? `sms:${digits}` : undefined}
                        aria-label={`${item.name} 문자보내기`}
                        className={[
                          "w-10 h-10 rounded-xl border flex items-center justify-center transition-colors",
                          digits
                            ? "bg-sky-50 text-sky-700 border-sky-200/80 hover:bg-sky-100"
                            : "bg-slate-50 text-slate-300 border-slate-200 pointer-events-none",
                        ].join(" ")}
                      >
                        <MessageSquare className="w-4 h-4" />
                      </a>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {filteredRows.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className="text-left rounded-2xl bg-white border border-amber-100/90 shadow-xs p-2 space-y-1.5 hover:border-emerald-300 active:scale-[0.99] transition-all cursor-pointer min-w-0"
                >
                  <MemberInitialAvatar
                    name={item.name}
                    photoUrl={item.photo_url}
                    size="portrait"
                  />
                  <div className="px-0.5 min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {item.name}
                      {item.position ? (
                        <span className="font-normal text-slate-500 ml-0.5">
                          {item.position}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {item.group_name || "\u00A0"}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <MemberDetailSheet
        member={selected}
        allMembers={rows}
        currentMemberId={member?.id}
        groupLabel={groupLabel}
        onClose={() => setSelected(null)}
        onSelectMember={(next) => setSelected(next)}
        onOpenProfileRequest={(phone) => setProfileReqPhone(phone)}
      />

      <ProfileRequestSheet
        open={profileReqPhone !== null}
        onClose={() => setProfileReqPhone(null)}
        currentPhone={profileReqPhone ?? ""}
      />
    </AppShell>
  );
}
