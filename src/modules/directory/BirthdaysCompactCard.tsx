"use client";

import React, { useEffect, useState } from "react";
import {
  Cake,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Lock,
} from "lucide-react";
import { Badge, Card } from "@/design-system";
import type { YoramBirthdayRow, YoramDirectoryRow } from "@/lib/types";
import { MemberAuthSheet, useYoramAuth } from "@/modules/auth";
import {
  fetchBirthdaysWithCache,
  fetchDirectoryWithCache,
} from "./directory-cache";
import { MemberDetailSheet } from "./MemberDetailSheet";

export interface BirthdaysCompactCardProps {
  title?: string;
  subtitle?: string;
  groupLabel?: string;
}

const INITIAL_VISIBLE_THRESHOLD = 12;
const COLLAPSED_SHOW_COUNT = 8;

export function BirthdaysCompactCard({
  title = "이번 달 생일 성도",
  subtitle = "함께 축하하고 축복해요",
  groupLabel = "목장",
}: BirthdaysCompactCardProps) {
  const { token, member, isAuthenticated, ready } = useYoramAuth();
  const currentMonth = new Date().getMonth() + 1;
  const monthStr = String(currentMonth).padStart(2, "0");

  const [birthdays, setBirthdays] = useState<YoramBirthdayRow[]>([]);
  const [directoryRows, setDirectoryRows] = useState<YoramDirectoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [selectedMember, setSelectedMember] =
    useState<YoramDirectoryRow | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setBirthdays([]);
      return;
    }

    let active = true;
    setLoading(true);

    void Promise.all([
      fetchBirthdaysWithCache(token, currentMonth),
      fetchDirectoryWithCache(token),
    ])
      .then(([bRes, dRes]) => {
        if (!active) return;
        setBirthdays(bRes.rows);
        setDirectoryRows(dRes.rows);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, token, currentMonth]);

  const handleChipClick = (row: YoramBirthdayRow) => {
    const found = directoryRows.find((m) => m.id === row.id);
    if (found) {
      setSelectedMember(found);
      return;
    }
    // 디렉터리 미로드 상태에서도 생일 성도 기본 정보 시트 즉시 표시
    setSelectedMember({
      id: row.id,
      name: row.name,
      position: row.position,
      group_id: "",
      group_name: row.group_name,
      team_names: [],
      phone: "",
      photo_url: null,
      household_name: "",
      family_member_ids: [],
      birth_mmdd: `${monthStr}-${String(row.birth_day).padStart(2, "0")}`,
    });
  };

  const canCollapse = birthdays.length > INITIAL_VISIBLE_THRESHOLD;
  const visibleList =
    canCollapse && !expanded
      ? birthdays.slice(0, COLLAPSED_SHOW_COUNT)
      : birthdays;

  return (
    <>
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 border border-sky-200/70 flex items-center justify-center shrink-0">
              <Cake className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 leading-tight truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <Badge tone="sky" className="tabular-nums">
            {currentMonth}월{isAuthenticated && birthdays.length > 0 ? ` · ${birthdays.length}명` : ""}
          </Badge>
        </div>

        {!ready || loading ? (
          <div className="h-16 rounded-xl bg-slate-100/80 animate-pulse" />
        ) : !isAuthenticated ? (
          /* 비로그인 잠금 표시 → 클릭 시 간편 인증 시트 바로 열기 */
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="w-full text-left relative rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 overflow-hidden cursor-pointer hover:border-teal-300 transition-colors"
          >
            <div
              aria-hidden="true"
              className="grid grid-cols-3 sm:grid-cols-4 gap-2 opacity-35 select-none pointer-events-none"
            >
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className={[
                    "rounded-lg bg-white border border-slate-200/80 px-2 py-2 text-center space-y-1",
                    slot === 4 ? "hidden sm:block" : "",
                  ].join(" ")}
                >
                  <div className="h-2.5 w-10 mx-auto rounded-full bg-slate-200" />
                  <div className="h-2 w-8 mx-auto rounded-full bg-sky-100" />
                </div>
              ))}
            </div>

            <div className="absolute inset-0 flex items-center justify-center bg-slate-50/75 backdrop-blur-[1px] px-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 text-center">
                <Lock className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>교인 인증 후 이번 달 생일 성도를 확인할 수 있습니다</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </div>
            </div>
          </button>
        ) : birthdays.length === 0 ? (
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-4 text-center text-xs text-slate-500">
            이번 달({currentMonth}월) 양력 생일 성도가 없습니다.
          </div>
        ) : (
          /* 인증 완료: 1줄 3~4명 컴팩트 격자 (이름 + MM.DD) */
          <div className="space-y-2">
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {visibleList.map((row) => {
                const dayStr = String(row.birth_day).padStart(2, "0");
                const isToday = new Date().getDate() === row.birth_day;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => handleChipClick(row)}
                    className={[
                      "rounded-xl border px-2 py-2 text-center transition-colors active:scale-[0.98] cursor-pointer min-w-0",
                      isToday
                        ? "bg-sky-50 border-sky-300 text-sky-900"
                        : "bg-slate-50/80 border-slate-200/80 hover:bg-sky-50/60 hover:border-sky-200 text-slate-800",
                    ].join(" ")}
                  >
                    <p className="text-xs font-bold truncate leading-tight">
                      {row.name}
                    </p>
                    <p className="text-[11px] font-medium text-sky-700 tabular-nums mt-0.5 leading-none">
                      {monthStr}.{dayStr}
                      {isToday ? " 오늘" : ""}
                    </p>
                  </button>
                );
              })}
            </div>

            {canCollapse && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="w-full h-8 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-xs font-semibold text-slate-600 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                {expanded ? (
                  <>
                    <span>접기</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>전체 보기 ({birthdays.length}명)</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </Card>

      <MemberAuthSheet
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        title="이번 달 생일 성도 확인"
        subtitle="교인 간편 인증을 완료하면 생일 성도 명단과 축하 연락 기능을 이용할 수 있습니다."
      />

      <MemberDetailSheet
        member={selectedMember}
        allMembers={directoryRows}
        currentMemberId={member?.id}
        groupLabel={groupLabel}
        onClose={() => setSelectedMember(null)}
        onSelectMember={(next) => setSelectedMember(next)}
      />
    </>
  );
}
