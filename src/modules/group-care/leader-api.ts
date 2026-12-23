import type { SupabaseClient } from "@supabase/supabase-js";
import type { YoramPrayerTarget } from "@/lib/types";

export interface LeaderProfile {
  id: string;
  email: string;
  displayName: string;
  role: string;
  extraRoles: string[];
  leaderGroupId: string | null;
  isPastor: boolean;
  isLeader: boolean;
}

export interface LeaderCellGroup {
  id: string;
  name: string;
  leaderName: string;
}

export interface LeaderRosterMember {
  id: string;
  name: string;
  role: string;
  phone: string;
  status: string;
  cellGroupId: string;
  previousGroupId: string;
  birthDate: string;
  birthCalendar: string;
}

export interface LeaderReportRow {
  id: string;
  date: string;
  groupId: string;
  memberId?: string;
  kind: "absence" | "prayer";
  text: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupPrayerRow {
  id: string;
  member_id: string;
  member_name: string;
  group_id: string | null;
  target: YoramPrayerTarget;
  content: string;
  is_read_by_leader: boolean;
  created_at: string;
}

/** 로컬 날짜(YYYY-MM-DD) 포맷 */
function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** 최근 N주의 주일 날짜 목록 반환 (최신 주일 먼저, 오늘이 주일이면 오늘 포함) */
export function getRecentSundays(count = 8): string[] {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayOfWeek = base.getDay(); // 0 = Sunday
  base.setDate(base.getDate() - dayOfWeek);

  const list: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() - i * 7);
    list.push(toYmd(d));
  }
  return list;
}

export function buildLeaderReportId(input: {
  kind: "absence" | "prayer";
  date: string;
  groupId: string;
  memberId?: string;
}): string {
  return `lr-${input.kind}-${input.date}-${
    input.kind === "absence" ? input.memberId ?? input.groupId : input.groupId
  }`;
}

export async function loadLeaderProfile(
  client: SupabaseClient,
  userId: string
): Promise<LeaderProfile | null> {
  const { data, error } = await client
    .from("profiles")
    .select("id, email, display_name, role, extra_roles, leader_group_id")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) return null;

  const role = String(data.role ?? "pending");
  const extraRoles = Array.isArray(data.extra_roles)
    ? data.extra_roles.map(String)
    : [];
  const isPastor = role === "pastor";
  const isLeader =
    role !== "pending" && (role === "leader" || extraRoles.includes("leader"));

  return {
    id: String(data.id),
    email: String(data.email ?? ""),
    displayName:
      String(data.display_name ?? "").trim() ||
      String(data.email ?? "").split("@")[0] ||
      "리더",
    role,
    extraRoles,
    leaderGroupId: data.leader_group_id ? String(data.leader_group_id) : null,
    isPastor,
    isLeader,
  };
}

export async function loadLeaderGroups(
  client: SupabaseClient
): Promise<LeaderCellGroup[]> {
  const { data, error } = await client.from("cell_groups").select("id, data");
  if (error || !Array.isArray(data)) return [];

  return data
    .map((row) => {
      const d = (row.data ?? {}) as Record<string, unknown>;
      return {
        id: String(row.id),
        name: typeof d.name === "string" && d.name.trim() ? d.name.trim() : String(row.id),
        leaderName: typeof d.leaderName === "string" ? d.leaderName.trim() : "",
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));
}

/**
 * 담당 소그룹 명단 로드 (church-admin install.sql RLS 100% 호환)
 * - 불러오지 못하면 예외를 던짐 (빈 명단으로 보이지 않게)
 * - pastor: members 테이블 직접 조회
 * - leader: leader_roster() SECURITY DEFINER RPC 사용 (members 직접 SELECT 불가)
 */
export async function loadGroupRoster(
  client: SupabaseClient,
  profile: LeaderProfile,
  groupId: string
): Promise<{
  activeMembers: LeaderRosterMember[];
  absentees: LeaderRosterMember[];
}> {
  let rawList: LeaderRosterMember[] = [];

  if (profile.isPastor) {
    const { data, error } = await client
      .from("members")
      .select("id, name, cell_group_id, status, data");

    if (error) throw error;
    if (Array.isArray(data)) {
      rawList = data.map((row) => {
        const d = (row.data ?? {}) as Record<string, unknown>;
        return {
          id: String(row.id),
          name: String(row.name ?? ""),
          role: typeof d.role === "string" ? d.role : "",
          phone: typeof d.phone === "string" ? d.phone : "",
          status: String(row.status ?? ""),
          cellGroupId: String(row.cell_group_id ?? ""),
          previousGroupId:
            typeof d.previousGroupId === "string" ? d.previousGroupId : "",
          birthDate: typeof d.birthDate === "string" ? d.birthDate : "",
          birthCalendar:
            typeof d.birthCalendar === "string" ? d.birthCalendar : "양력",
        };
      });
    }
  } else {
    const { data, error } = await client.rpc("leader_roster");
    if (error) throw error;
    if (Array.isArray(data)) {
      rawList = data.map((item: Record<string, unknown>) => ({
        id: String(item.id ?? ""),
        name: String(item.name ?? ""),
        role: typeof item.role === "string" ? item.role : "",
        phone: typeof item.phone === "string" ? item.phone : "",
        status: String(item.status ?? ""),
        cellGroupId: String(item.cellGroupId ?? ""),
        previousGroupId:
          typeof item.previousGroupId === "string" ? item.previousGroupId : "",
        birthDate: typeof item.birthDate === "string" ? item.birthDate : "",
        birthCalendar:
          typeof item.birthCalendar === "string" ? item.birthCalendar : "양력",
      }));
    }
  }

  const activeMembers = rawList
    .filter(
      (m) =>
        m.cellGroupId === groupId &&
        (m.status === "출석" || m.status === "새가족")
    )
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));

  const absentees = rawList
    .filter((m) => m.status === "장결자" && m.previousGroupId === groupId)
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));

  return { activeMembers, absentees };
}

/** 고른 주일에 출석한 구성원. 불러오지 못하면 예외를 던짐 (모두 결석으로 보이지 않게) */
export async function loadSundayAttendanceForMembers(
  client: SupabaseClient,
  date: string,
  memberIds: string[]
): Promise<Set<string>> {
  if (memberIds.length === 0) return new Set();

  const { data, error } = await client
    .from("sunday_attendance")
    .select("member_id")
    .eq("att_date", date)
    .in("member_id", memberIds);

  if (error) throw error;
  return new Set(data.map((r) => String(r.member_id)));
}

export async function setSundayAttendanceRow(
  client: SupabaseClient,
  date: string,
  memberId: string,
  present: boolean
): Promise<{ ok: boolean; error?: string }> {
  const rowId = `${date}|${memberId}`;
  if (present) {
    const { error } = await client.from("sunday_attendance").upsert(
      {
        id: rowId,
        att_date: date,
        member_id: memberId,
      },
      { onConflict: "id" }
    );
    return error ? { ok: false, error: error.message } : { ok: true };
  }

  const { error } = await client
    .from("sunday_attendance")
    .delete()
    .eq("id", rowId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** 고른 주일의 한 줄 보고. 불러오지 못하면 예외를 던짐 */
export async function loadLeaderReportsForDate(
  client: SupabaseClient,
  groupId: string,
  date: string
): Promise<LeaderReportRow[]> {
  const { data, error } = await client
    .from("leader_reports")
    .select("id, group_id, data")
    .eq("group_id", groupId);

  if (error) throw error;

  const out: LeaderReportRow[] = [];
  for (const row of data) {
    const d = (row.data ?? {}) as Record<string, unknown>;
    if (d.date !== date) continue;
    if (d.kind !== "absence" && d.kind !== "prayer") continue;
    out.push({
      id: String(row.id),
      date: String(d.date),
      groupId: String(row.group_id),
      memberId: typeof d.memberId === "string" ? d.memberId : undefined,
      kind: d.kind,
      text: typeof d.text === "string" ? d.text : "",
      authorName: typeof d.authorName === "string" ? d.authorName : "",
      createdAt: typeof d.createdAt === "string" ? d.createdAt : "",
      updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : "",
    });
  }
  return out;
}

export async function saveLeaderReportRow(
  client: SupabaseClient,
  input: {
    kind: "absence" | "prayer";
    date: string;
    groupId: string;
    memberId?: string;
    text: string;
    authorName: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  const id = buildLeaderReportId(input);
  const trimmed = input.text.replace(/\s+/g, " ").trim();

  if (!trimmed) {
    const { error } = await client.from("leader_reports").delete().eq("id", id);
    return error ? { ok: false, error: error.message } : { ok: true };
  }

  const nowIso = new Date().toISOString();
  const payload: LeaderReportRow = {
    id,
    date: input.date,
    groupId: input.groupId,
    ...(input.kind === "absence" && input.memberId
      ? { memberId: input.memberId }
      : {}),
    kind: input.kind,
    text: trimmed,
    authorName: input.authorName,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const { error } = await client.from("leader_reports").upsert(
    {
      id,
      group_id: input.groupId,
      data: payload,
    },
    { onConflict: "id" }
  );
  return error ? { ok: false, error: error.message } : { ok: true };
}

/**
 * 우리 소그룹 실시간 기도요청 조회
 * - pastor_only는 DB RLS 및 화면 쿼리 양쪽에서 절대 노출하지 않음 (target = 'pastor_and_leader' 고정)
 */
export async function loadGroupPrayers(
  client: SupabaseClient,
  groupId: string
): Promise<GroupPrayerRow[]> {
  const { data, error } = await client
    .from("yoram_prayer_requests")
    .select(
      "id, member_id, member_name, group_id, target, content, is_read_by_leader, created_at"
    )
    .eq("group_id", groupId)
    .eq("target", "pastor_and_leader")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error || !Array.isArray(data)) return [];
  return data.map((r) => ({
    id: String(r.id),
    member_id: String(r.member_id ?? ""),
    member_name: String(r.member_name ?? ""),
    group_id: r.group_id ? String(r.group_id) : null,
    target: "pastor_and_leader",
    content: String(r.content ?? ""),
    is_read_by_leader: Boolean(r.is_read_by_leader),
    created_at: String(r.created_at ?? ""),
  }));
}

export async function markGroupPrayerReadByLeader(
  client: SupabaseClient,
  prayerId: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await client
    .from("yoram_prayer_requests")
    .update({ is_read_by_leader: true })
    .eq("id", prayerId);

  return error ? { ok: false, error: error.message } : { ok: true };
}
