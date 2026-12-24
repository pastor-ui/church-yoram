/**
 * 체험용 자료 창구. 요람이 쓰는 Supabase 기능과 같은 모양으로 답하지만,
 * 인터넷으로 아무것도 보내지 않고 이 휴대폰 안에서만 읽고 씁니다.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_YORAM_CARDS } from "@/lib/types";
import { getPlanDayFor, getReadingPlan } from "@/modules/bible/reading-plan";
import {
  demoBulletins,
  demoSettings,
  demoSunday,
} from "./content";
import { drawFace } from "./faces";
import { drawDemoSeal } from "./seal";
import {
  DEMO_GROUPS,
  DEMO_LEADER_ACCOUNTS,
  DEMO_MEMBER_ID,
  DEMO_PEOPLE,
  DEMO_SIGN_IN,
  demoBirth,
  demoGroupName,
  type DemoPerson,
} from "./people";

type Row = Record<string, unknown>;

const RECORDS_KEY = "yoram-demo-records-v1";
const LEADER_KEY = "yoram-demo-leader-v1";
const SESSION_TOKEN = `demo-session-${DEMO_MEMBER_ID}`;

// ---------------------------------------------------------------------
// 이 휴대폰에서 바꾼 내용: 표 이름 → 줄 id → 바뀐 줄(지웠으면 null)
// ---------------------------------------------------------------------

type Changes = Record<string, Record<string, Row | null>>;

let changes: Changes | null = null;

function readChanges(): Changes {
  if (typeof window === "undefined") return {};
  if (!changes) {
    try {
      changes = JSON.parse(
        window.localStorage.getItem(RECORDS_KEY) ?? "{}"
      ) as Changes;
    } catch {
      changes = {};
    }
  }
  return changes;
}

function saveRow(table: string, id: string, row: Row | null) {
  const all = readChanges();
  (all[table] ??= {})[id] = row;
  try {
    window.localStorage.setItem(RECORDS_KEY, JSON.stringify(all));
  } catch {
    // 저장소를 못 쓰면 이번에 열어 둔 동안만 기억합니다
  }
}

function withChanges(table: string, seed: Row[]): Row[] {
  const changed = readChanges()[table];
  if (!changed) return seed;
  const kept = seed.filter((row) => !(String(row.id) in changed));
  return [...kept, ...Object.values(changed).filter((row) => row !== null)];
}

// ---------------------------------------------------------------------
// 처음에 들어 있는 자료
// ---------------------------------------------------------------------

/** 같은 사람 · 같은 날이면 늘 같은 0~99 */
function steadyPercent(text: string): number {
  let hash = 7;
  for (const ch of text) hash = (hash * 31 + ch.charCodeAt(0)) % 9973;
  return hash % 100;
}

function seedAttendance(): Row[] {
  return Array.from({ length: 8 }, (_, week) => demoSunday(week)).flatMap(
    (date) =>
      DEMO_PEOPLE.filter(
        (p) => p.status !== "장결자" && steadyPercent(`${p.id}${date}`) < 82
      ).map((p) => ({
        id: `${date}|${p.id}`,
        att_date: date,
        member_id: p.id,
      }))
  );
}

function seedReports(): Row[] {
  const date = demoSunday(0);
  return DEMO_GROUPS.map((group) => ({
    id: `lr-prayer-${date}-${group.id}`,
    group_id: group.id,
    data: {
      date,
      kind: "prayer",
      text: "새가족이 편안히 자리 잡도록 기도해 주세요",
      authorName: group.leaderName,
    },
  }));
}

function seedPrayers(): Row[] {
  const hoursAgo = (hours: number) =>
    new Date(Date.now() - hours * 3_600_000).toISOString();
  const prayer = (name: string, content: string, hours: number, read: boolean) => {
    const person = DEMO_PEOPLE.find((p) => p.name === name);
    return {
      id: `demo-prayer-${name}`,
      member_id: person?.id,
      member_name: name,
      group_id: person?.groupId,
      target: "pastor_and_leader",
      content,
      is_read_by_leader: read,
      created_at: hoursAgo(hours),
    };
  };
  return [
    prayer("홍사라", "무릎 수술을 앞두고 있습니다. 두려움 없이 잘 받도록 기도해 주세요.", 5, false),
    prayer("박사무엘", "새 직장에서 좋은 동료를 만나도록 기도 부탁드립니다.", 52, true),
    prayer("오요한", "졸업 시험을 차분히 준비하도록 기도해 주세요.", 20, false),
    prayer("황나사로", "건강이 회복되어 다시 예배드리게 되어 감사합니다.", 30, false),
    prayer("고마가", "진로를 두고 지혜를 구하고 있습니다.", 11, false),
  ];
}

const chapterRow = (year: unknown, key: string): Row => ({
  id: `${year}:${key}`,
  plan_year: year,
  chapter_key: key,
});

const readChapters = (year: unknown) =>
  readTable("bible_progress").filter((row) => row.plan_year === year);

/**
 * 어제까지의 읽기표를 거의 다 읽고 이틀만 밀린 상태.
 * 신약만으로 바꿔 보아도 비어 보이지 않게, 신약 읽기표에서 지난 장도 함께 넣습니다.
 */
function seedChapters(): Row[] {
  const now = new Date();
  const missed = [3, 8].map((daysAgo) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  });
  const whole = getReadingPlan("ALL", now.getFullYear());
  const today = getPlanDayFor(whole, now).dayOfYear;
  const unread = new Set(
    whole
      .filter((d) => d.dayOfYear >= today || missed.includes(d.shortDate))
      .flatMap((d) => d.chapterKeys)
  );
  const past = [whole, getReadingPlan("NT", now.getFullYear())].flatMap(
    (plan) =>
      plan.filter((d) => d.dayOfYear < today).flatMap((d) => d.chapterKeys)
  );
  return [...new Set(past)]
    .filter((key) => !unread.has(key))
    .map((key) => chapterRow(now.getFullYear(), key));
}

function leaderRosterRow(p: DemoPerson) {
  const { month, day } = demoBirth(p);
  const away = p.status === "장결자";
  return {
    id: p.id,
    name: p.name,
    role: p.position,
    phone: p.phone,
    status: p.status ?? "출석",
    cellGroupId: away ? "" : p.groupId,
    previousGroupId: away ? p.groupId : "",
    birthDate: `1980-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    birthCalendar: "양력",
  };
}

const TABLES: Record<string, () => Row[]> = {
  yoram_public_settings: () => [
    { ...demoSettings(), church_password_required: true },
  ],
  yoram_cards: () => DEFAULT_YORAM_CARDS.map((card) => ({ ...card })),
  yoram_bulletins: () => demoBulletins().map((b) => ({ ...b })),
  profiles: () => [
    {
      id: DEMO_LEADER_ACCOUNTS[0].id,
      email: DEMO_LEADER_ACCOUNTS[0].email,
      display_name: DEMO_GROUPS[0].leaderName,
      role: "leader",
      extra_roles: [],
      leader_group_id: DEMO_GROUPS[0].id,
    },
    {
      id: DEMO_LEADER_ACCOUNTS[1].id,
      email: DEMO_LEADER_ACCOUNTS[1].email,
      display_name: DEMO_PEOPLE[0].name,
      role: "pastor",
      extra_roles: [],
      leader_group_id: DEMO_GROUPS[0].id,
    },
  ],
  cell_groups: () =>
    DEMO_GROUPS.map(({ id, name, leaderName }) => ({
      id,
      data: { name, leaderName },
    })),
  members: () =>
    DEMO_PEOPLE.map(leaderRosterRow).map((data) => ({
      id: data.id,
      name: data.name,
      cell_group_id: data.cellGroupId,
      status: data.status,
      data,
    })),
  sunday_attendance: seedAttendance,
  leader_reports: seedReports,
  yoram_prayer_requests: seedPrayers,
  bible_progress: seedChapters,
};

// ---------------------------------------------------------------------
// 요람이 부르는 기능 (yoram_addon.sql 의 함수와 같은 이름 · 같은 답)
// ---------------------------------------------------------------------

function memberCard(p: DemoPerson) {
  return {
    id: p.id,
    name: p.name,
    position: p.position,
    group_id: p.groupId,
    group_name: demoGroupName(p.groupId),
  };
}

function demoMember() {
  return DEMO_PEOPLE.find((p) => p.id === DEMO_MEMBER_ID)!;
}

export function demoSession() {
  return { token: SESSION_TOKEN, member: memberCard(demoMember()) };
}

const digitsOf = (value: unknown) => String(value ?? "").replace(/\D/g, "");

const RPC: Record<string, (args: Row) => unknown> = {
  yoram_verify_member: () => ({ ok: false, password_required: true }),

  yoram_verify_member_with_password: (args) => {
    const matches =
      args.p_name === DEMO_SIGN_IN.name &&
      digitsOf(args.p_phone) === digitsOf(DEMO_SIGN_IN.phone) &&
      args.p_birth6 === DEMO_SIGN_IN.birth6 &&
      String(args.p_password).replace(/\s/g, "") === DEMO_SIGN_IN.password;
    return matches
      ? { ok: true, ...demoSession() }
      : {
          ok: false,
          message:
            "체험용에서는 처음에 채워져 있던 내용으로만 들어갈 수 있습니다.",
        };
  },

  yoram_validate_session: (args) =>
    args.p_token === SESSION_TOKEN
      ? { ok: true, member: memberCard(demoMember()) }
      : { ok: false },

  yoram_get_directory_list: () =>
    DEMO_PEOPLE.map((p) => {
      const { month, day } = demoBirth(p);
      return {
        ...memberCard(p),
        team_names: p.teams,
        phone: p.phone,
        has_photo: Boolean(p.face),
        household_name: p.family,
        family_member_ids: DEMO_PEOPLE.filter(
          (other) => other.family === p.family && other.id !== p.id
        ).map((other) => other.id),
        birth_mmdd: `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      };
    }),

  yoram_get_photos: (args) =>
    DEMO_PEOPLE.flatMap((p, i) =>
      p.face && (args.p_ids as string[]).includes(p.id)
        ? [{ id: p.id, photo_url: drawFace(p.face, i) }]
        : []
    ),

  yoram_get_birthdays: (args) =>
    DEMO_PEOPLE.filter((p) => demoBirth(p).month === args.p_month).map((p) => ({
      ...memberCard(p),
      birth_day: demoBirth(p).day,
    })),

  yoram_get_lunar_birthdays: () => [],

  yoram_get_bible_progress: (args) => readChapters(args.p_year),

  yoram_toggle_bible_chapters: (args) => {
    for (const key of args.p_chapter_keys as string[]) {
      const row = chapterRow(args.p_year, key);
      saveRow("bible_progress", String(row.id), args.p_checked ? row : null);
    }
    return { ok: true, total_checked: readChapters(args.p_year).length };
  },

  yoram_get_certificate: () => ({
    ok: true,
    pastor_name: DEMO_PEOPLE.find((p) => p.position === "목사")?.name,
    pastor_title: "담임목사",
    seal: drawDemoSeal(),
  }),

  yoram_submit_prayer: (args) => {
    const member = demoMember();
    const id = `demo-prayer-${Date.now()}`;
    saveRow("yoram_prayer_requests", id, {
      id,
      member_id: member.id,
      member_name: member.name,
      group_id: member.groupId,
      target: args.p_target,
      content: args.p_content,
      is_read_by_leader: false,
      created_at: new Date().toISOString(),
    });
    return { ok: true, id };
  },

  yoram_submit_profile_request: () => ({
    ok: true,
    id: `demo-request-${Date.now()}`,
  }),

  leader_roster: () => DEMO_PEOPLE.map(leaderRosterRow),
};

// ---------------------------------------------------------------------
// Supabase 클라이언트 흉내 (요람이 쓰는 만큼만)
// ---------------------------------------------------------------------

function readTable(table: string): Row[] {
  const seed = TABLES[table];
  if (!seed) throw new Error(`체험 모드에 없는 표입니다: ${table}`);
  return withChanges(table, seed());
}

interface DemoResult {
  data: unknown;
  error: null;
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a ?? "").localeCompare(String(b ?? ""));
}

class DemoQuery implements PromiseLike<DemoResult> {
  private filters: ((row: Row) => boolean)[] = [];
  private sorts: ((a: Row, b: Row) => number)[] = [];
  private from = 0;
  private to = Infinity;
  private single = false;
  private write: ((rows: Row[]) => void) | null = null;

  constructor(private readonly read: () => unknown, private readonly table = "") {}

  select() {
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  in(column: string, values: unknown[]) {
    this.filters.push((row) => values.includes(row[column]));
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    const direction = options?.ascending === false ? -1 : 1;
    this.sorts.push((a, b) => direction * compare(a[column], b[column]));
    return this;
  }

  range(from: number, to: number) {
    this.from = from;
    this.to = to + 1;
    return this;
  }

  limit(count: number) {
    this.to = this.from + count;
    return this;
  }

  maybeSingle() {
    this.single = true;
    return this;
  }

  upsert(row: Row) {
    this.write = () => saveRow(this.table, String(row.id), row);
    return this;
  }

  update(patch: Row) {
    this.write = (rows) => {
      for (const row of rows) {
        saveRow(this.table, String(row.id), { ...row, ...patch });
      }
    };
    return this;
  }

  delete() {
    this.write = (rows) => {
      for (const row of rows) saveRow(this.table, String(row.id), null);
    };
    return this;
  }

  private run(): DemoResult {
    const data = this.read();
    if (!Array.isArray(data)) return { data, error: null };

    const rows = (data as Row[]).filter((row) =>
      this.filters.every((matches) => matches(row))
    );
    if (this.write) {
      this.write(rows);
      return { data: null, error: null };
    }
    rows.sort((a, b) => {
      for (const sort of this.sorts) {
        const result = sort(a, b);
        if (result !== 0) return result;
      }
      return 0;
    });
    return {
      data: this.single ? (rows[0] ?? null) : rows.slice(this.from, this.to),
      error: null,
    };
  }

  then<A = DemoResult, B = never>(
    onDone?: ((value: DemoResult) => A | PromiseLike<A>) | null,
    onError?: ((reason: unknown) => B | PromiseLike<B>) | null
  ): Promise<A | B> {
    return new Promise<DemoResult>((resolve) => resolve(this.run())).then(
      onDone,
      onError
    );
  }
}

const auth = {
  async getSession() {
    const id = window.localStorage.getItem(LEADER_KEY);
    return { data: { session: id ? { user: { id } } : null }, error: null };
  },

  async signInWithPassword(input: { email: string; password: string }) {
    const account = DEMO_LEADER_ACCOUNTS.find(
      (a) => a.email === input.email && a.password === input.password
    );
    if (!account) return { error: { message: "체험용 계정이 아닙니다." } };
    window.localStorage.setItem(LEADER_KEY, account.id);
    return { error: null };
  },

  async signOut() {
    window.localStorage.removeItem(LEADER_KEY);
    return { error: null };
  },
};

export const demoClient = {
  from: (table: string) => new DemoQuery(() => readTable(table), table),
  rpc: (name: string, args: Row = {}) =>
    new DemoQuery(() => {
      const run = RPC[name];
      if (!run) throw new Error(`체험 모드에 없는 기능입니다: ${name}`);
      return run(args);
    }),
  auth,
} as unknown as SupabaseClient;
