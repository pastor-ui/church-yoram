"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  ClipboardCheck,
  Crown,
  HandHeart,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Phone,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";
import { AppShell, Badge, Button, Card } from "@/design-system";
import { getLeaderAuthSupabaseClient } from "@/lib/supabase";
import { formatPhoneAuto, normalizePhoneDigits } from "@/lib/yoram-auth";
import {
  getRecentSundays,
  loadGroupPrayers,
  loadGroupRoster,
  loadLeaderGroups,
  loadLeaderProfile,
  loadLeaderReportsForDate,
  loadSundayAttendanceForMembers,
  markGroupPrayerReadByLeader,
  saveLeaderReportRow,
  setSundayAttendanceRow,
  type GroupPrayerRow,
  type LeaderCellGroup,
  type LeaderProfile,
  type LeaderReportRow,
  type LeaderRosterMember,
} from "./leader-api";

function formatShortSunday(ymd: string): string {
  const [, m, d] = ymd.split("-");
  return `${m}.${d}`;
}

function formatPrayerTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${mm}.${dd} ${hh}:${mi}`;
}

function OneLineReportInput({
  value,
  placeholder,
  onSave,
}: {
  value: string;
  placeholder: string;
  onSave: (nextText: string) => Promise<boolean>;
}) {
  const [text, setText] = useState(value);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    setText(value);
  }, [value]);

  const commit = async () => {
    const normalized = text.replace(/\s+/g, " ").trim();
    if (normalized === value.trim()) return;
    setSaving(true);
    try {
      const ok = await onSave(normalized);
      if (ok) {
        setSavedFlash(true);
        setTimeout(() => setSavedFlash(false), 1800);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative">
      <input
        type="text"
        maxLength={80}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void commit();
            (e.target as HTMLInputElement).blur();
          }
        }}
        placeholder={placeholder}
        className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white pl-3 pr-16 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
      />
      {saving ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700 absolute right-3 top-1/2 -translate-y-1/2" />
      ) : savedFlash ? (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-teal-700 inline-flex items-center gap-0.5">
          <Check className="w-3 h-3" />
          저장됨
        </span>
      ) : value.trim() ? (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
          보고됨
        </span>
      ) : null}
    </div>
  );
}

export interface GroupCareViewProps {
  groupLabel?: string;
}

export function GroupCareView({ groupLabel = "목장" }: GroupCareViewProps) {
  const title = `${groupLabel} 돌봄 · 출석체크`;
  const sundays = useMemo(() => getRecentSundays(8), []);

  // Auth 상태
  const [authChecking, setAuthChecking] = useState(true);
  const [profile, setProfile] = useState<LeaderProfile | null>(null);
  const [unauthorizedMsg, setUnauthorizedMsg] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");

  // 소그룹 & 출석 상태
  const [groups, setGroups] = useState<LeaderCellGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>(sundays[0]);
  const [activeMembers, setActiveMembers] = useState<LeaderRosterMember[]>([]);
  const [absentees, setAbsentees] = useState<LeaderRosterMember[]>([]);
  const [presentIds, setPresentIds] = useState<Set<string>>(new Set());
  const [reports, setReports] = useState<LeaderReportRow[]>([]);
  const [prayers, setPrayers] = useState<GroupPrayerRow[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [busyPrayerId, setBusyPrayerId] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  }, []);

  const hydrateLeaderSession = useCallback(async () => {
    const client = getLeaderAuthSupabaseClient();
    if (!client) {
      setAuthChecking(false);
      return;
    }

    setAuthChecking(true);
    setUnauthorizedMsg("");

    try {
      const {
        data: { session },
      } = await client.auth.getSession();

      if (!session?.user) {
        setProfile(null);
        setGroups([]);
        setSelectedGroupId("");
        return;
      }

      const loadedProfile = await loadLeaderProfile(client, session.user.id);
      if (
        !loadedProfile ||
        (!loadedProfile.isPastor && !loadedProfile.isLeader)
      ) {
        setProfile(null);
        setUnauthorizedMsg(
          "이 계정은 담임목사 또는 소그룹 리더 권한이 없습니다. 관리자 앱에서 권한을 확인해 주세요."
        );
        return;
      }

      setProfile(loadedProfile);
      const loadedGroups = await loadLeaderGroups(client);
      setGroups(loadedGroups);

      const defaultGroupId =
        loadedProfile.leaderGroupId &&
        loadedGroups.some((g) => g.id === loadedProfile.leaderGroupId)
          ? loadedProfile.leaderGroupId
          : loadedGroups[0]?.id || "";
      setSelectedGroupId(defaultGroupId);
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    void hydrateLeaderSession();
  }, [hydrateLeaderSession]);

  // 소그룹 또는 날짜 변경 시 명단·출석·보고·기도요청 로드
  const loadGroupWorkspace = useCallback(async () => {
    const client = getLeaderAuthSupabaseClient();
    if (!client || !profile || !selectedGroupId) return;

    setDataLoading(true);
    try {
      const [{ activeMembers: active, absentees: abs }, rep, prs] =
        await Promise.all([
          loadGroupRoster(client, profile, selectedGroupId),
          loadLeaderReportsForDate(client, selectedGroupId, selectedDate),
          loadGroupPrayers(client, selectedGroupId),
        ]);

      const groupObj = groups.find((g) => g.id === selectedGroupId);
      const sortedActive = [...active].sort((a, b) => {
        const al = a.name === groupObj?.leaderName ? 0 : 1;
        const bl = b.name === groupObj?.leaderName ? 0 : 1;
        if (al !== bl) return al - bl;
        return a.name.localeCompare(b.name, "ko");
      });

      const allIds = [...sortedActive, ...abs].map((m) => m.id);
      const present = await loadSundayAttendanceForMembers(
        client,
        selectedDate,
        allIds
      );

      setActiveMembers(sortedActive);
      setAbsentees(abs);
      setPresentIds(present);
      setReports(rep);
      setPrayers(prs);
    } finally {
      setDataLoading(false);
    }
  }, [profile, selectedGroupId, selectedDate, groups]);

  useEffect(() => {
    if (profile && selectedGroupId) {
      void loadGroupWorkspace();
    }
  }, [profile, selectedGroupId, selectedDate, loadGroupWorkspace]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getLeaderAuthSupabaseClient();
    if (!client) {
      setLoginError("DB 연결이 설정되지 않았습니다.");
      return;
    }

    setLoginError("");
    setUnauthorizedMsg("");
    setLoginBusy(true);
    try {
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setLoginError(
          "이메일 또는 비밀번호가 올바르지 않습니다. 관리자 앱(church-admin) 계정을 입력해 주세요."
        );
        return;
      }
      setPassword("");
      await hydrateLeaderSession();
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSignOut = async () => {
    const client = getLeaderAuthSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setProfile(null);
    setGroups([]);
    setSelectedGroupId("");
    setUnauthorizedMsg("");
  };

  const handleToggleAttendance = async (memberId: string) => {
    const client = getLeaderAuthSupabaseClient();
    if (!client) return;

    const nextPresent = !presentIds.has(memberId);
    // 낙관적 업데이트
    setPresentIds((prev) => {
      const next = new Set(prev);
      if (nextPresent) next.add(memberId);
      else next.delete(memberId);
      return next;
    });

    const res = await setSundayAttendanceRow(
      client,
      selectedDate,
      memberId,
      nextPresent
    );

    if (!res.ok) {
      // 롤백
      setPresentIds((prev) => {
        const next = new Set(prev);
        if (nextPresent) next.delete(memberId);
        else next.add(memberId);
        return next;
      });
      showToast("출석 저장에 실패했습니다. 권한이나 네트워크를 확인해 주세요.");
    }
  };

  const handleSaveReport = async (params: {
    kind: "absence" | "prayer";
    memberId?: string;
    text: string;
  }): Promise<boolean> => {
    const client = getLeaderAuthSupabaseClient();
    if (!client || !profile || !selectedGroupId) return false;

    const res = await saveLeaderReportRow(client, {
      kind: params.kind,
      date: selectedDate,
      groupId: selectedGroupId,
      memberId: params.memberId,
      text: params.text,
      authorName: profile.displayName,
    });

    if (!res.ok) {
      showToast("보고 내용을 저장하지 못했습니다.");
      return false;
    }

    const refreshed = await loadLeaderReportsForDate(
      client,
      selectedGroupId,
      selectedDate
    );
    setReports(refreshed);
    return true;
  };

  const handleConfirmPrayer = async (prayerId: string) => {
    const client = getLeaderAuthSupabaseClient();
    if (!client || busyPrayerId) return;

    setBusyPrayerId(prayerId);
    try {
      const res = await markGroupPrayerReadByLeader(client, prayerId);
      if (res.ok) {
        setPrayers((prev) =>
          prev.map((p) =>
            p.id === prayerId ? { ...p, is_read_by_leader: true } : p
          )
        );
        showToast("기도요청을 확인 완료 처리했습니다.");
      } else {
        showToast("확인 처리에 실패했습니다.");
      }
    } finally {
      setBusyPrayerId(null);
    }
  };

  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? null;
  const activePresentCount = activeMembers.filter((m) =>
    presentIds.has(m.id)
  ).length;
  const absenteePresentCount = absentees.filter((m) =>
    presentIds.has(m.id)
  ).length;

  const groupPrayerReport =
    reports.find((r) => r.kind === "prayer")?.text ?? "";
  const absenceByMember = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of reports) {
      if (r.kind === "absence" && r.memberId) {
        map.set(r.memberId, r.text);
      }
    }
    return map;
  }, [reports]);

  const unreadPrayers = prayers.filter((p) => !p.is_read_by_leader);

  return (
    <AppShell title={title} backHref="/">
      {authChecking ? (
        <Card className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-teal-700" />
          <p className="text-xs">리더 인증 상태를 확인하는 중입니다…</p>
        </Card>
      ) : !profile ? (
        /* 리더 / 담임목사 전용 Supabase Auth 로그인 화면 */
        <div className="space-y-4">
          {unauthorizedMsg && (
            <Card className="bg-rose-50 border-rose-200/80 space-y-2.5">
              <div className="flex items-start gap-2 text-rose-900">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
                <p className="text-xs font-medium leading-relaxed">
                  {unauthorizedMsg}
                </p>
              </div>
              <Button
                variant="outline"
                size="secondary"
                onClick={() => void handleSignOut()}
              >
                다른 계정으로 로그인
              </Button>
            </Card>
          )}

          <Card className="bg-gradient-to-br from-amber-50/50 via-white to-white border-amber-200/80 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 border border-amber-200/80 flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900">
                    {groupLabel} 리더 · 교역자 로그인
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    출석 저장 보안을 위해 기존 교적 관리 앱 계정(이메일 ·
                    비밀번호)으로 로그인해 주세요.
                  </p>
                </div>
              </div>
              <Badge tone="amber">
                <Lock className="w-3 h-3" />
                <span>리더 전용</span>
              </Badge>
            </div>

            <form onSubmit={(e) => void handleLogin(e)} className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="leader-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  이메일
                </label>
                <input
                  id="leader-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="leader@example.com"
                  autoComplete="email"
                  required
                  className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="leader-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  비밀번호
                </label>
                <input
                  id="leader-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="비밀번호 입력"
                  autoComplete="current-password"
                  required
                  className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
                />
              </div>

              {loginError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200/80 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{loginError}</span>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="primary"
                fullWidth
                disabled={loginBusy}
              >
                {loginBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>로그인 확인 중…</span>
                  </>
                ) : (
                  <span>리더 계정으로 로그인</span>
                )}
              </Button>
            </form>
          </Card>
        </div>
      ) : (
        /* 로그인 완료: 리더 돌봄 · 출석체크 워크스페이스 */
        <div className="space-y-3.5">
          {toast && (
            <div className="rounded-xl bg-slate-900/90 text-white text-xs px-3.5 py-2.5 text-center">
              {toast}
            </div>
          )}

          {/* 상단 리더 계정 & 소그룹 선택 */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Badge tone={profile.isPastor ? "teal" : "amber"}>
                    {profile.isPastor ? "담임목사" : `${groupLabel} 리더`}
                  </Badge>
                  <span className="text-sm font-bold text-slate-900 truncate">
                    {profile.displayName}
                  </span>
                </div>
                {activeGroup && (
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {activeGroup.name}
                    {activeGroup.leaderName
                      ? ` · 리더 ${activeGroup.leaderName}`
                      : ""}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="compact"
                  onClick={() => void loadGroupWorkspace()}
                  disabled={dataLoading}
                  aria-label="새로고침"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${dataLoading ? "animate-spin" : ""}`}
                  />
                </Button>
                <Button
                  variant="outline"
                  size="compact"
                  onClick={() => void handleSignOut()}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>로그아웃</span>
                </Button>
              </div>
            </div>

            {/* 담임목사일 경우 전체 소그룹 선택 드롭다운 */}
            {profile.isPastor && groups.length > 0 && (
              <div className="space-y-1">
                <label
                  htmlFor="pastor-group-select"
                  className="block text-xs font-semibold text-slate-600"
                >
                  {groupLabel} 선택
                </label>
                <select
                  id="pastor-group-select"
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-teal-600"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                      {g.leaderName ? ` (${g.leaderName})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* 주일 날짜 선택 칩 */}
            <div className="space-y-1.5 pt-1 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">주일 날짜</span>
                <div className="flex items-center gap-1.5">
                  <Badge tone="teal" className="tabular-nums">
                    출석 {activePresentCount} / {activeMembers.length}명
                  </Badge>
                  {absenteePresentCount > 0 && (
                    <Badge tone="amber" className="tabular-nums">
                      +장결 {absenteePresentCount}
                    </Badge>
                  )}
                </div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {sundays.map((s, idx) => {
                  const active = selectedDate === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedDate(s)}
                      className={[
                        "h-8 px-3 rounded-lg text-xs font-bold tabular-nums whitespace-nowrap border transition-colors cursor-pointer shrink-0",
                        active
                          ? "bg-teal-700 text-white border-teal-700"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100",
                      ].join(" ")}
                    >
                      {formatShortSunday(s)}
                      {idx === 0 ? " 이번주" : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          {!selectedGroupId ? (
            <Card className="py-10 text-center space-y-2">
              <Users className="w-7 h-7 text-amber-600 mx-auto" />
              <p className="text-sm font-bold text-slate-900">
                담당 {groupLabel}이 지정되지 않았습니다
              </p>
              <p className="text-xs text-slate-500">
                관리자 앱의 사용자·권한 관리에서 담당 {groupLabel}을 지정해
                주세요.
              </p>
            </Card>
          ) : (
            <>
              {/* 1. 우리 소그룹 실시간 기도요청 (pastor_and_leader만 노출) */}
              <Card className="space-y-3 border-teal-200/80 bg-teal-50/30">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <HandHeart className="w-4 h-4 text-teal-700 shrink-0" />
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      우리 {groupLabel} 실시간 기도요청
                    </h3>
                  </div>
                  <Badge tone={unreadPrayers.length > 0 ? "teal" : "slate"}>
                    미확인 {unreadPrayers.length}건
                  </Badge>
                </div>

                {prayers.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-2">
                    도착한 {groupLabel} 기도요청이 아직 없습니다.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {prayers.map((item) => (
                      <li
                        key={item.id}
                        className={[
                          "rounded-xl border p-3 space-y-2",
                          item.is_read_by_leader
                            ? "bg-white/70 border-slate-200/70"
                            : "bg-white border-teal-300 shadow-2xs",
                        ].join(" ")}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">
                              {item.member_name || "성도"}
                            </span>
                            <span className="text-[11px] text-slate-400 tabular-nums">
                              {formatPrayerTime(item.created_at)}
                            </span>
                          </div>
                          {item.is_read_by_leader ? (
                            <Badge tone="slate">확인됨</Badge>
                          ) : (
                            <Button
                              variant="primary"
                              size="compact"
                              disabled={busyPrayerId === item.id}
                              onClick={() => void handleConfirmPrayer(item.id)}
                            >
                              {busyPrayerId === item.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Check className="w-3 h-3" />
                              )}
                              <span>확인 완료</span>
                            </Button>
                          )}
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                          {item.content}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              {/* 2. 소그룹 1줄 돌봄/기도제목 보고 */}
              <Card className="space-y-2">
                <p className="text-xs font-bold text-teal-900">
                  {formatShortSunday(selectedDate)} {groupLabel} 한 줄 돌봄 ·
                  기도제목 보고
                </p>
                <OneLineReportInput
                  key={`prayer-${selectedGroupId}-${selectedDate}`}
                  value={groupPrayerReport}
                  placeholder={`예) 이번 주 ${groupLabel} 모임 은혜, 성도님 건강 회복`}
                  onSave={(text) =>
                    handleSaveReport({ kind: "prayer", text })
                  }
                />
                <p className="text-[11px] text-slate-400">
                  입력 후 Enter 또는 바깥을 터치하면 담임목사님 화면에 즉시
                  반영됩니다.
                </p>
              </Card>

              {/* 3. 활동 목원 주일 출석 원클릭 체크 + 빠른 연락 + 결석 사유 1줄 */}
              <Card noPadding className="overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    활동 구성원 출석 체크 ({activeMembers.length}명)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    이름을 눌러 출석 체크
                  </span>
                </div>

                {dataLoading ? (
                  <div className="py-10 flex items-center justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-teal-700" />
                  </div>
                ) : activeMembers.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    등록된 활동 구성원이 없습니다.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {activeMembers.map((m) => {
                      const present = presentIds.has(m.id);
                      const digits = normalizePhoneDigits(m.phone);
                      const phoneDisplay = digits ? formatPhoneAuto(digits) : "";
                      const isGroupLeader = m.name === activeGroup?.leaderName;

                      return (
                        <li key={m.id} className="p-3 space-y-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleAttendance(m.id)}
                              aria-pressed={present}
                              className={[
                                "flex-1 min-w-0 flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer",
                                present
                                  ? "bg-teal-50/80 border-teal-400"
                                  : "bg-white border-slate-200 hover:bg-slate-50",
                              ].join(" ")}
                            >
                              <span
                                className={[
                                  "w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors",
                                  present
                                    ? "bg-teal-700 border-teal-700 text-white"
                                    : "bg-white border-slate-300 text-transparent",
                                ].join(" ")}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="text-sm font-bold text-slate-900 truncate">
                                    {m.name}
                                  </span>
                                  {isGroupLeader && (
                                    <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                  )}
                                  {m.role && (
                                    <span className="text-xs text-slate-500 shrink-0">
                                      {m.role}
                                    </span>
                                  )}
                                </div>
                                {phoneDisplay && (
                                  <p className="text-xs text-slate-500 tabular-nums truncate">
                                    {phoneDisplay}
                                  </p>
                                )}
                              </div>
                            </button>

                            {/* 빠른 전화 · 문자 */}
                            <div className="flex items-center gap-1 shrink-0">
                              <a
                                href={digits ? `tel:${digits}` : undefined}
                                aria-label={`${m.name} 전화`}
                                className={[
                                  "w-9 h-9 rounded-lg border flex items-center justify-center",
                                  digits
                                    ? "bg-teal-50 text-teal-700 border-teal-200/80"
                                    : "bg-slate-50 text-slate-300 border-slate-200 pointer-events-none",
                                ].join(" ")}
                              >
                                <Phone className="w-4 h-4" />
                              </a>
                              <a
                                href={digits ? `sms:${digits}` : undefined}
                                aria-label={`${m.name} 문자`}
                                className={[
                                  "w-9 h-9 rounded-lg border flex items-center justify-center",
                                  digits
                                    ? "bg-sky-50 text-sky-700 border-sky-200/80"
                                    : "bg-slate-50 text-slate-300 border-slate-200 pointer-events-none",
                                ].join(" ")}
                              >
                                <MessageSquare className="w-4 h-4" />
                              </a>
                            </div>
                          </div>

                          {/* 결석 시 1줄 사유 보고 */}
                          {!present && (
                            <OneLineReportInput
                              key={`abs-${selectedDate}-${m.id}`}
                              value={absenceByMember.get(m.id) ?? ""}
                              placeholder={`${m.name} 결석 사유 한 줄 (예: 출장, 감기, 연락 예정)`}
                              onSave={(text) =>
                                handleSaveReport({
                                  kind: "absence",
                                  memberId: m.id,
                                  text,
                                })
                              }
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* 4. 장결자 별도 구역 (출석률 분모 제외) */}
                {absentees.length > 0 && (
                  <div className="border-t border-dashed border-amber-200 bg-amber-50/40 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-amber-900">
                        장결자 {absentees.length}명
                      </span>
                      <span className="text-[11px] text-amber-800/80">
                        돌봄 챙김 · 출석률 분모 제외
                      </span>
                    </div>

                    <ul className="space-y-2">
                      {absentees.map((m) => {
                        const present = presentIds.has(m.id);
                        const digits = normalizePhoneDigits(m.phone);
                        return (
                          <li key={m.id} className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleAttendance(m.id)}
                              aria-pressed={present}
                              className={[
                                "flex-1 min-w-0 flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer",
                                present
                                  ? "bg-amber-100/80 border-amber-400"
                                  : "bg-white/90 border-amber-200 hover:bg-amber-50",
                              ].join(" ")}
                            >
                              <span
                                className={[
                                  "w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0",
                                  present
                                    ? "bg-amber-600 border-amber-600 text-white"
                                    : "bg-white border-amber-300 text-transparent",
                                ].join(" ")}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0 flex items-center gap-1.5">
                                <span className="text-sm font-bold text-amber-950 truncate">
                                  {m.name}
                                </span>
                                <Badge tone="amber" className="text-[10px] px-1.5 py-0">
                                  장결
                                </Badge>
                                {m.role && (
                                  <span className="text-xs text-amber-800/80 shrink-0">
                                    {m.role}
                                  </span>
                                )}
                              </div>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              <a
                                href={digits ? `tel:${digits}` : undefined}
                                aria-label={`${m.name} 전화`}
                                className={[
                                  "w-9 h-9 rounded-lg border flex items-center justify-center",
                                  digits
                                    ? "bg-teal-50 text-teal-700 border-teal-200/80"
                                    : "bg-slate-50 text-slate-300 border-slate-200 pointer-events-none",
                                ].join(" ")}
                              >
                                <Phone className="w-4 h-4" />
                              </a>
                              <a
                                href={digits ? `sms:${digits}` : undefined}
                                aria-label={`${m.name} 문자`}
                                className={[
                                  "w-9 h-9 rounded-lg border flex items-center justify-center",
                                  digits
                                    ? "bg-sky-50 text-sky-700 border-sky-200/80"
                                    : "bg-slate-50 text-slate-300 border-slate-200 pointer-events-none",
                                ].join(" ")}
                              >
                                <MessageSquare className="w-4 h-4" />
                              </a>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}
    </AppShell>
  );
}
