"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import { CakeArt, WaveTop } from "@/design-system";
import type { YoramBirthdayRow, YoramDirectoryRow } from "@/lib/types";
import { MemberAuthSheet, useYoramAuth } from "@/modules/auth";
import {
  fetchBirthdaysWithCache,
  fetchDirectoryWithCache,
} from "./directory-cache";
import { MemberDetailSheet, MemberInitialAvatar } from "./MemberDetailSheet";

export interface BirthdaysBandProps {
  title: string;
  groupLabel?: string;
}

const COLLAPSED_COUNT = 6;

const WEEKDAYS = "일월화수목금토";

/** 이번 달 생일 띠: 오늘 생일인 분을 크게, 나머지는 빠른 날짜부터 차례로 보여 줍니다. */
export function BirthdaysBand({
  title,
  groupLabel = "목장",
}: BirthdaysBandProps) {
  const { token, member, isAuthenticated, ready } = useYoramAuth();
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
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
      fetchBirthdaysWithCache(token, currentYear, currentMonth),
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
  }, [isAuthenticated, token, currentYear, currentMonth]);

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
      has_photo: false,
      household_name: "",
      family_member_ids: [],
      birth_mmdd: `${monthStr}-${String(row.birth_day).padStart(2, "0")}`,
    });
  };

  const today = now.getDate();
  const todayRows = birthdays.filter((row) => row.birth_day === today);
  const otherRows = birthdays.filter((row) => row.birth_day !== today);
  const canCollapse = otherRows.length > COLLAPSED_COUNT;
  // 접어 둘 때도 날짜 순서는 그대로 두고, 다가올 생일이 가려지지 않는 자리부터 보여 줍니다.
  const pastCount = otherRows.filter((row) => row.birth_day < today).length;
  const collapsedStart = Math.min(
    pastCount,
    Math.max(otherRows.length - COLLAPSED_COUNT, 0)
  );
  const visibleRows =
    canCollapse && !expanded
      ? otherRows.slice(collapsedStart, collapsedStart + COLLAPSED_COUNT)
      : otherRows;
  const withPhoto = new Set(
    directoryRows.filter((m) => m.has_photo).map((m) => m.id)
  );

  return (
    <>
      <section
        aria-label={title}
        className="relative mt-16 bg-sun-band text-ink px-4 pt-2 pb-6"
      >
        <WaveTop className="absolute inset-x-0 -top-[39px] text-sun-band" />
        {/* 미리 만들어 둔 화면에 지난달이 남지 않도록 월은 휴대폰에서 계산된 뒤 표시 */}
        <h2 className="text-xl font-bold">
          {title}
          {ready && (
            <span className="ml-2 text-base font-semibold">
              {currentMonth}월
            </span>
          )}
        </h2>

        <div className="mt-2.5 space-y-2">
          {!ready || loading ? (
            <div className="h-20 rounded-[22px] bg-cream animate-pulse" />
          ) : !isAuthenticated ? (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="w-full min-h-20 rounded-[22px] bg-white px-4 py-3 flex items-center gap-3.5 text-left active:scale-[0.98] transition-transform"
            >
              <CakeArt className="w-11 shrink-0" />
              <span className="flex-1 text-base font-semibold leading-snug">
                교인 인증을 하면 이번 달 생일인 분을 볼 수 있습니다
              </span>
              <ChevronRight className="w-5 h-5 shrink-0" />
            </button>
          ) : birthdays.length === 0 ? (
            <p className="rounded-[22px] bg-cream px-4 py-5 text-base font-semibold text-center">
              이번 달에는 생일인 분이 없습니다
            </p>
          ) : (
            <>
              {todayRows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => handleChipClick(row)}
                  className="w-full rounded-[22px] bg-white p-3.5 flex items-center gap-4 text-left active:scale-[0.98] transition-transform"
                >
                  <span className="relative shrink-0">
                    <span className="block rounded-full border-4 border-sun">
                      <MemberInitialAvatar
                        id={row.id}
                        name={row.name}
                        hasPhoto={withPhoto.has(row.id)}
                        size="xl"
                      />
                    </span>
                    <CakeArt className="absolute -right-2 -bottom-1 w-11" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="inline-block rounded-full bg-danger text-white px-3 py-0.5 text-sm font-bold whitespace-nowrap">
                      오늘 생일
                    </span>
                    <span className="mt-1 block text-xl font-bold leading-snug">
                      {row.name}
                    </span>
                  </span>
                  <ChevronRight className="w-5 h-5 shrink-0" />
                </button>
              ))}

              {visibleRows.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {visibleRows.map((row) => {
                    const isPast = row.birth_day < today;
                    const weekday =
                      WEEKDAYS[
                        new Date(
                          now.getFullYear(),
                          now.getMonth(),
                          row.birth_day
                        ).getDay()
                      ];
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => handleChipClick(row)}
                        className="w-[calc((100%-1rem)/3)] min-w-24 rounded-[18px] bg-white px-1.5 pt-4 pb-1.5 flex flex-col items-center text-center active:scale-[0.97] transition-transform"
                      >
                        <MemberInitialAvatar
                          id={row.id}
                          name={row.name}
                          hasPhoto={withPhoto.has(row.id)}
                          size="lg"
                        />
                        <span
                          className={`relative -mt-2.5 rounded-full border-2 border-white px-2.5 text-base font-bold whitespace-nowrap ${isPast ? "bg-line text-deep" : "bg-danger text-white"}`}
                        >
                          {row.birth_day}일 {weekday}
                        </span>
                        <span className="mt-1.5 max-w-full text-lg font-bold leading-snug truncate">
                          {row.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {canCollapse && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className="w-full min-h-12 rounded-[14px] bg-white/60 text-base font-bold inline-flex items-center justify-center gap-1"
                >
                  {expanded ? "접기" : `모두 보기 (${birthdays.length}명)`}
                  {expanded ? (
                    <ChevronUp className="w-5 h-5" />
                  ) : (
                    <ChevronDown className="w-5 h-5" />
                  )}
                </button>
              )}
            </>
          )}
        </div>
      </section>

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
