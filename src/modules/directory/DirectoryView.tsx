"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Grid2X2, List, Phone, RefreshCw, Search, X } from "lucide-react";
import { AppShell, Button, Card } from "@/design-system";
import type { YoramDirectoryRow } from "@/lib/types";
import { normalizePhoneDigits } from "@/lib/yoram-auth";
import {
  MemberAuthCard,
  ProfileRequestSheet,
  useYoramAuth,
} from "@/modules/auth";
import { fetchDirectoryWithCache } from "./directory-cache";
import { extractChosung, matchesKoreanQuery } from "./korean-search";
import {
  MemberDetailSheet,
  MemberInitialAvatar,
} from "./MemberDetailSheet";

const PAGE_TITLE = "교인요람";

type FilterCategory = "all" | "group" | "position" | "team";
type ViewMode = "list" | "grid";

interface DirectorySection {
  title: string;
  rows: YoramDirectoryRow[];
}

/** 직분별로 볼 때의 순서. "부목사"처럼 앞에 말이 붙은 직분은 같은 자리에 둡니다. */
const POSITION_ORDER = [
  "목사",
  "사모",
  "강도사",
  "전도사",
  "장로",
  "안수집사",
  "시무집사",
  "권사",
  "서리집사",
  "집사",
  "성도",
  "청년",
  "학생",
  "어린이",
];

/** 묶음의 차례: 직분은 정해진 순서, 나머지는 가나다순, "소속 없음" 같은 묶음은 맨 아래 */
function compareTitles(
  a: string,
  b: string,
  category: FilterCategory
): number {
  const rank = (title: string) => {
    if (title.endsWith("없음")) return POSITION_ORDER.length + 1;
    if (category !== "position") return 0;
    const index = POSITION_ORDER.findIndex((name) => title.endsWith(name));
    return index === -1 ? POSITION_ORDER.length : index;
  };
  // 같은 직분이면 은퇴한 분들의 묶음을 바로 뒤에 둡니다 (장로 → 은퇴장로)
  const retired = (title: string) =>
    category === "position" && title.startsWith("은퇴") ? 1 : 0;
  return (
    rank(a) - rank(b) || retired(a) - retired(b) || a.localeCompare(b, "ko")
  );
}

/** 나누어 보는 기준에 따른 묶음 이름. 사역팀은 여러 곳에 속할 수 있습니다. */
function sectionTitles(
  row: YoramDirectoryRow,
  category: FilterCategory
): string[] {
  if (category === "group") return [row.group_name.trim() || "소속 없음"];
  if (category === "position") return [row.position.trim() || "직분 없음"];
  if (category === "team") {
    const teams = row.team_names.map((t) => t.trim()).filter(Boolean);
    return teams.length > 0 ? teams : ["팀 없음"];
  }
  return [extractChosung(row.name.trim()).slice(0, 1).toUpperCase() || "기타"];
}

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
      position: Array.from(positions).sort((a, b) =>
        compareTitles(a, b, "position")
      ),
      team: Array.from(teams).sort((a, b) => a.localeCompare(b, "ko")),
    };
  }, [rows]);

  const activeChips =
    filterCategory === "all" ? [] : filterOptions[filterCategory];

  const filteredRows = useMemo(
    () =>
      rows.filter((r) => {
        if (
          filterValue &&
          !sectionTitles(r, filterCategory).includes(filterValue)
        ) {
          return false;
        }
        if (!query.trim()) return true;
        return (
          matchesKoreanQuery(r.name, query) ||
          matchesKoreanQuery(r.group_name, query) ||
          matchesKoreanQuery(r.position, query) ||
          r.team_names.some((t) => matchesKoreanQuery(t, query))
        );
      }),
    [rows, filterCategory, filterValue, query]
  );

  const sections = useMemo(() => {
    const byTitle = new Map<string, YoramDirectoryRow[]>();
    for (const row of filteredRows) {
      for (const title of sectionTitles(row, filterCategory)) {
        if (filterValue && title !== filterValue) continue;
        byTitle.set(title, [...(byTitle.get(title) ?? []), row]);
      }
    }
    return Array.from(byTitle, ([title, list]): DirectorySection => ({
      title,
      rows: list,
    })).sort((x, y) => compareTitles(x.title, y.title, filterCategory));
  }, [filteredRows, filterCategory, filterValue]);

  const handleCategoryChange = (cat: FilterCategory) => {
    setFilterCategory(cat);
    setFilterValue("");
  };

  const updatedLabel = fetchedAt
    ? new Date(fetchedAt).toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  if (!ready || !isAuthenticated) {
    return (
      <AppShell title={PAGE_TITLE}>
        {ready ? (
          <MemberAuthCard
            title={PAGE_TITLE}
            description="성도님들의 연락처를 지키기 위해, 등록된 교인만 인증한 뒤 볼 수 있습니다."
          />
        ) : (
          <Card className="h-44 animate-pulse" />
        )}
      </AppShell>
    );
  }

  const categories: { key: FilterCategory; label: string }[] = [
    { key: "all", label: "전체" },
    { key: "group", label: `${groupLabel}별` },
    { key: "position", label: "직분별" },
    { key: "team", label: "팀별" },
  ];
  const ViewIcon = viewMode === "list" ? Grid2X2 : List;

  return (
    <AppShell title={PAGE_TITLE} flush>
      <section className="relative bg-deep text-white px-4 pt-1 pb-10">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 text-sub pointer-events-none"
          />
          <input
            type="text"
            enterKeyHint="search"
            aria-label="성도 찾기"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름이나 초성 (ㄱㅇㅎ)"
            className="w-full h-14 rounded-[18px] bg-white text-ink pl-13 pr-13 text-lg font-semibold placeholder:text-sub placeholder:font-medium"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="검색어 지우기"
              className="absolute right-1 top-1 w-12 h-12 flex items-center justify-center text-sub"
            >
              <X className="w-6 h-6" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="나누어 보기"
          className="mt-3 grid grid-cols-4 gap-1.5"
        >
          {categories.map((item) => {
            const active = filterCategory === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => handleCategoryChange(item.key)}
                className={`min-w-0 min-h-11 rounded-[14px] px-1 text-base font-bold leading-tight active:scale-[0.96] transition-transform ${
                  active ? "bg-sun text-ink" : "bg-white/15 text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <svg
          viewBox="0 0 390 34"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-x-0 -bottom-px w-full h-8.5"
        >
          <path
            d="M0 14C60 0 128 2 196 12S330 24 390 6V35H0Z"
            fill="var(--y-mid)"
          />
          <path
            d="M0 26C70 10 140 14 206 24S340 34 390 18V35H0Z"
            fill="var(--y-ground)"
          />
        </svg>
      </section>

      <div className="px-4 pt-1">
        {activeChips.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {["", ...activeChips].map((value) => {
              const active = filterValue === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilterValue(value)}
                  className={`min-h-11 rounded-full px-4 text-base font-semibold active:scale-[0.96] transition-transform ${
                    active ? "bg-primary text-white" : "bg-white text-deep"
                  }`}
                >
                  {value || "모두"}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2">
          <p className="flex-1 min-w-0 text-base font-semibold text-sub">
            성도 {filteredRows.length}명
          </p>
          <Button
            variant="outline"
            size="secondary"
            onClick={() => setViewMode(viewMode === "list" ? "grid" : "list")}
          >
            <ViewIcon className="w-5 h-5" />
            {viewMode === "list" ? "사진첩으로" : "목록으로"}
          </Button>
        </div>

        {error && (
          <Card tone="danger" slim className="mt-3 text-base font-semibold">
            {error}
          </Card>
        )}

        {loading ? (
          <div className="mt-3 space-y-3" aria-label="요람을 불러오는 중">
            <div className="h-60 rounded-[22px] bg-white animate-pulse" />
            <div className="h-60 rounded-[22px] bg-white animate-pulse" />
          </div>
        ) : filteredRows.length === 0 && !error ? (
          <Card className="mt-3 py-9 text-center">
            <p className="text-lg font-bold">찾는 성도가 없습니다</p>
            <p className="mt-1 text-base text-sub">
              이름이나 초성을 다시 확인해 주세요.
            </p>
          </Card>
        ) : (
          sections.map((section) => (
            <section key={section.title}>
              <h2 className="mx-1 mt-3.5 mb-2 text-base font-bold">
                {section.title}{" "}
                <span className="font-medium text-sub">
                  {section.rows.length}명
                </span>
              </h2>
              {viewMode === "list" ? (
                <Card
                  noPadding
                  className="overflow-hidden divide-y divide-line"
                >
                  {section.rows.map((row) => (
                    <DirectoryListRow
                      key={row.id}
                      row={row}
                      onSelect={() => setSelected(row)}
                    />
                  ))}
                </Card>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {section.rows.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => setSelected(row)}
                      className="min-w-0 rounded-[18px] bg-white overflow-hidden pb-2.5 text-center active:scale-[0.97] transition-transform"
                    >
                      <MemberInitialAvatar
                        id={row.id}
                        name={row.name}
                        hasPhoto={row.has_photo}
                        size="album"
                      />
                      <span className="block mt-2 px-1 text-lg font-bold leading-tight truncate">
                        {row.name}
                      </span>
                      <span className="block px-1 text-sm text-sub truncate">
                        {row.position || row.group_name || "\u00A0"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          ))
        )}

        {updatedLabel && (
          <div className="mt-5 flex items-center justify-center gap-3 text-sm text-sub">
            {updatedLabel}에 받은 명단
            <Button
              variant="outline"
              size="secondary"
                onClick={() => void loadData(true)}
              disabled={refreshing}
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
              />
              새로 받기
            </Button>
          </div>
        )}
      </div>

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

function DirectoryListRow({
  row,
  onSelect,
}: {
  row: YoramDirectoryRow;
  onSelect: () => void;
}) {
  const digits = normalizePhoneDigits(row.phone);
  const belongs = [row.group_name, ...row.team_names]
    .map((v) => v.trim())
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="pr-3 flex items-center gap-1">
      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 min-h-[78px] py-2.5 pl-3.5 flex items-center gap-3.5 text-left active:bg-ground"
      >
        <MemberInitialAvatar
          id={row.id}
          name={row.name}
          hasPhoto={row.has_photo}
        />
        <span className="flex-1 min-w-0">
          <span className="block text-[1.15rem] font-bold leading-snug">
            {row.name}{" "}
            <span className="text-base font-medium">{row.position}</span>
          </span>
          {belongs && (
            <span className="block text-sm text-sub truncate">{belongs}</span>
          )}
        </span>
      </button>
      {digits && (
        <a
          href={`tel:${digits}`}
          aria-label={`${row.name}님께 전화`}
          className="w-12.5 h-12.5 rounded-full bg-ground text-primary flex items-center justify-center shrink-0 active:scale-90 transition-transform"
        >
          <Phone className="w-6 h-6 fill-current" strokeWidth={0} />
        </a>
      )}
    </div>
  );
}
