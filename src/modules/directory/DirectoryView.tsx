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

  // 동적 필터 옵션 생성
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
        <Card className="h-44 animate-pulse bg-slate-100" />
      ) : !isAuthenticated ? (
        <MemberAuthCard
          title="교인 요람"
          description="성도님들의 소중한 연락처 보호를 위해 등록된 교인만 간편 인증 후 열람할 수 있습니다."
        />
      ) : (
        <div className="space-y-3">
          {/* 검색바 + 새로고침 + 보기 전환 */}
          <Card slim className="space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`이름·초성(ㄱㅇㅎ)·${groupLabel}·사역팀`}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-teal-600"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="검색어 지우기"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <Button
                variant="outline"
                size="compact"
                onClick={() => void loadData(true)}
                disabled={refreshing}
                aria-label="요람 새로고침"
                className="h-10 px-2.5 shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                <span>새로고침</span>
              </Button>
            </div>

            {/* 카테고리 필터 탭 + 목록/사진첩 토글 */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 min-w-0">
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
                        "h-8 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0",
                        active
                          ? "bg-teal-700 text-white border-teal-700"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50",
                      ].join(" ")}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div
                className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200/80 shrink-0"
                role="group"
                aria-label="보기 형식 전환"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="목록형 보기"
                  className={[
                    "h-7 px-2 rounded-md text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer",
                    viewMode === "list"
                      ? "bg-white text-teal-800 shadow-2xs"
                      : "text-slate-500",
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
                    "h-7 px-2 rounded-md text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer",
                    viewMode === "grid"
                      ? "bg-white text-teal-800 shadow-2xs"
                      : "text-slate-500",
                  ].join(" ")}
                >
                  <Grid3X3 className="w-3.5 h-3.5" />
                  <span>사진첩</span>
                </button>
              </div>
            </div>

            {/* 하위 세부 필터 가로 스크롤 칩 */}
            {activeChips.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 pt-0.5 border-t border-slate-100">
                {activeChips.map((val) => {
                  const active = filterValue === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFilterValue(val)}
                      className={[
                        "h-7 px-2.5 rounded-full text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0",
                        active
                          ? "bg-teal-50 text-teal-800 border-teal-300 font-semibold"
                          : "bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100",
                      ].join(" ")}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* 인원 수 & 캐시 상태 */}
          <div className="flex items-center justify-between px-1 text-xs text-slate-500">
            <span className="tabular-nums font-medium">
              성도 <strong className="text-slate-800">{filteredRows.length}</strong>명
              {rows.length !== filteredRows.length && ` (전체 ${rows.length}명)`}
            </span>
            {updatedLabel && (
              <span className="text-[11px] text-slate-400 tabular-nums">
                기준 시각 {updatedLabel}
              </span>
            )}
          </div>

          {error && (
            <Card className="bg-rose-50 border-rose-200/80 text-xs text-rose-800">
              {error}
            </Card>
          )}

          {loading ? (
            <Card className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-teal-700" />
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
            /* 목록형 보기 */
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
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {item.name}
                          </span>
                          {item.position && (
                            <span className="text-xs text-slate-500 shrink-0">
                              {item.position}
                            </span>
                          )}
                          {item.group_name && (
                            <Badge tone="teal" className="text-[10px] px-2 py-0">
                              {item.group_name}
                            </Badge>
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
                          "w-9 h-9 rounded-lg border flex items-center justify-center transition-colors",
                          digits
                            ? "bg-teal-50 text-teal-700 border-teal-200/80 hover:bg-teal-100"
                            : "bg-slate-50 text-slate-300 border-slate-200 pointer-events-none",
                        ].join(" ")}
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                      <a
                        href={digits ? `sms:${digits}` : undefined}
                        aria-label={`${item.name} 문자보내기`}
                        className={[
                          "w-9 h-9 rounded-lg border flex items-center justify-center transition-colors",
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
            /* 3:4 사진첩 보기 */
            <div className="grid grid-cols-3 gap-2.5">
              {filteredRows.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-xs p-2 space-y-1.5 hover:border-teal-300 active:scale-[0.99] transition-all cursor-pointer min-w-0"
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
                    <p className="text-[11px] text-slate-500 truncate">
                      {item.group_name || "\u00A0"}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 성도 상세 바텀시트 */}
      <MemberDetailSheet
        member={selected}
        allMembers={rows}
        currentMemberId={member?.id}
        groupLabel={groupLabel}
        onClose={() => setSelected(null)}
        onSelectMember={(next) => setSelected(next)}
        onOpenProfileRequest={(phone) => setProfileReqPhone(phone)}
      />

      {/* 본인 연락처 · 사진 수정 요청 시트 */}
      <ProfileRequestSheet
        open={profileReqPhone !== null}
        onClose={() => setProfileReqPhone(null)}
        currentPhone={profileReqPhone ?? ""}
      />
    </AppShell>
  );
}
