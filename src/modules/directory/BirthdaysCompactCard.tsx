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
      <Card pastel="pink" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-white text-pink-500 shadow-2xs flex items-center justify-center shrink-0">
              <Cake className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 leading-tight truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {/* 미리 만들어 둔 화면에 지난달이 남지 않도록 월은 휴대폰에서 계산된 뒤 표시 */}
          {ready && (
            <Badge tone="whiteSoft" className="tabular-nums text-rose-600">
              {currentMonth}월
              {isAuthenticated && birthdays.length > 0
                ? ` · ${birthdays.length}명`
                : ""}
            </Badge>
          )}
        </div>

        {!ready || loading ? (
          <div className="h-16 rounded-xl bg-white/70 animate-pulse" />
        ) : !isAuthenticated ? (
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="w-full text-left relative rounded-xl border border-pink-200/60 bg-white/80 p-3 overflow-hidden cursor-pointer hover:bg-white transition-colors"
          >
            <div
              aria-hidden="true"
              className="grid grid-cols-3 sm:grid-cols-4 gap-2 opacity-30 select-none pointer-events-none"
            >
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className={[
                    "rounded-lg bg-pink-50/80 border border-pink-200/50 px-2 py-2 text-center space-y-1",
                    slot === 4 ? "hidden sm:block" : "",
                  ].join(" ")}
                >
                  <div className="h-2.5 w-10 mx-auto rounded-full bg-pink-200" />
                  <div className="h-2 w-8 mx-auto rounded-full bg-rose-100" />
                </div>
              ))}
            </div>

            <div className="absolute inset-0 flex items-center justify-center bg-white/75 backdrop-blur-[1px] px-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 text-center break-keep">
                <Lock className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                <span>교인 인증 후 이번 달 생일 성도를 확인할 수 있습니다</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </div>
            </div>
          </button>
        ) : birthdays.length === 0 ? (
          <div className="rounded-xl bg-white/85 border border-pink-200/50 px-3 py-4 text-center text-xs text-slate-600">
            이번 달({currentMonth}월) 양력 생일 성도가 없습니다.
          </div>
        ) : (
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
                      "rounded-xl border px-2 py-2 text-center transition-all active:scale-[0.98] cursor-pointer min-w-0",
                      isToday
                        ? "bg-white border-rose-300 shadow-xs ring-1 ring-rose-200"
                        : "bg-white/95 border-pink-200/60 hover:bg-white hover:border-pink-300",
                    ].join(" ")}
                  >
                    <p className="text-xs font-bold text-slate-800 truncate leading-tight">
                      {row.name}
                    </p>
                    <p className="text-xs font-semibold text-rose-500 tabular-nums mt-0.5 leading-none">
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
                className="w-full min-h-9 rounded-xl bg-white/90 hover:bg-white border border-pink-200/70 text-xs font-bold text-pink-800 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                {expanded ? (
                  <>
                    <span>접기</span>
                    <ChevronUp className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <span>전체 보기 ({birthdays.length}명)</span>
                    <ChevronDown className="w-4 h-4" />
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
