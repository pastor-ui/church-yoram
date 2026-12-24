/** 체험용 교인 명단. 성경 인물 이름으로 지어낸 사람들이고, 전화번호는 실제로 쓰이지 않는 010-0000 번호입니다. */

import type { FaceLook } from "./faces";

/** 체험하는 분이 되어 볼 교인. 인증 화면에도 이 값이 미리 채워집니다. */
export const DEMO_MEMBER_ID = "demo-hanna";
export const DEMO_SIGN_IN = {
  name: "이한나",
  phone: "010-0000-0002",
  birth6: "680415",
  password: "은혜의강가",
};

/** 리더 화면에 들어가 볼 계정 */
export const DEMO_LEADER_ACCOUNTS = [
  {
    id: "demo-account-leader",
    label: "목장 리더로 보기",
    email: "leader@example.com",
    password: "demo-leader",
  },
  {
    id: "demo-account-pastor",
    label: "담임목사로 보기",
    email: "pastor@example.com",
    password: "demo-pastor",
  },
];

export interface DemoPerson {
  id: string;
  name: string;
  position: string;
  groupId: string;
  teams: string[];
  phone: string;
  /** 같은 값끼리 한 가족 */
  family: string;
  /** null이면 사진을 올리지 않은 교인 (이름 첫 글자로 표시) */
  face: FaceLook | null;
  /** 이번 달에서 몇 달 뒤 생일인지와 날짜. 날짜가 "today"면 여는 날이 생일입니다 */
  birth: [monthsAhead: number, day: number | "today"];
  status?: "새가족" | "장결자";
}

export interface DemoGroup {
  id: string;
  name: string;
  leaderName: string;
}

export const DEMO_GROUPS: DemoGroup[] = [
  { id: "demo-group-1", name: "푸른목장", leaderName: "정이삭" },
  { id: "demo-group-2", name: "샘물목장", leaderName: "강아굴라" },
  { id: "demo-group-3", name: "등불목장", leaderName: "최보아스" },
  { id: "demo-group-4", name: "새싹목장", leaderName: "서다윗" },
];

const [PASTURE, SPRING, LAMP, SPROUT] = DEMO_GROUPS.map((g) => g.id);

type Row = Omit<DemoPerson, "id" | "phone"> & { id?: string; noPhone?: true };

const ROWS: Row[] = [
  // 교역자
  { name: "김바울", position: "목사", groupId: "", teams: [], family: "김바울", face: { hair: "side", tone: "gray", wear: "suit", glasses: true }, birth: [5, 12] },
  // 전화번호는 줄 순서대로 붙으므로, 체험하는 분은 두 번째 줄에 둡니다 (DEMO_SIGN_IN)
  { id: DEMO_MEMBER_ID, name: DEMO_SIGN_IN.name, position: "권사", groupId: PASTURE, teams: ["찬양팀", "주방봉사팀"], family: "박엘가나", face: { hair: "perm", tone: "brown", wear: "rose" }, birth: [4, 15] },
  { name: "이루디아", position: "사모", groupId: "", teams: ["교회학교"], family: "김바울", face: { hair: "bob", tone: "brown", wear: "plum" }, birth: [2, 8] },
  { name: "한디모데", position: "전도사", groupId: "", teams: ["교회학교", "찬양팀"], family: "한디모데", face: { hair: "short", tone: "black", wear: "suit" }, birth: [0, 11] },

  // 푸른목장
  { name: "정아브라함", position: "장로", groupId: PASTURE, teams: [], family: "정아브라함", face: { hair: "thin", tone: "white", wear: "suit", senior: true }, birth: [1, 1] },
  { name: "홍사라", position: "권사", groupId: PASTURE, teams: ["찬양팀"], family: "정아브라함", face: { hair: "bun", tone: "gray", wear: "rose", senior: true, glasses: true }, birth: [7, 22] },
  { name: "정이삭", position: "시무집사", groupId: PASTURE, teams: ["방송팀"], family: "정아브라함", face: { hair: "side", tone: "black", wear: "green" }, birth: [11, 13] },
  { name: "문리브가", position: "서리집사", groupId: PASTURE, teams: ["교회학교"], family: "정아브라함", face: { hair: "bob", tone: "brown", wear: "yellow" }, birth: [3, 7] },
  { name: "정에서", position: "학생", groupId: PASTURE, teams: [], family: "정아브라함", face: { hair: "short", tone: "brown", wear: "navy", child: true }, birth: [6, 25] },
  { name: "정야곱", position: "학생", groupId: PASTURE, teams: ["찬양팀"], family: "정아브라함", face: { hair: "bowl", tone: "black", wear: "green", child: true }, birth: [6, 25] },
  { name: "박엘가나", position: "장로", groupId: PASTURE, teams: ["안내팀"], family: "박엘가나", face: { hair: "thin", tone: "gray", wear: "suit", senior: true }, birth: [0, 27] },
  { name: "박사무엘", position: "청년", groupId: PASTURE, teams: ["찬양팀", "방송팀"], family: "박엘가나", face: { hair: "short", tone: "black", wear: "green" }, birth: [3, 21] },
  { name: "조다비다", position: "성도", groupId: PASTURE, teams: [], family: "조다비다", face: null, birth: [1, 17], status: "새가족" },

  // 샘물목장
  { name: "강아굴라", position: "시무집사", groupId: SPRING, teams: ["안내팀", "차량봉사팀"], family: "강아굴라", face: { hair: "short", tone: "gray", wear: "green" }, birth: [8, 14] },
  { name: "윤브리스가", position: "서리집사", groupId: SPRING, teams: ["교회학교"], family: "강아굴라", face: { hair: "bob", tone: "black", wear: "rose", glasses: true }, birth: [0, 6] },
  { name: "오사가랴", position: "장로", groupId: SPRING, teams: [], family: "오사가랴", face: { hair: "thin", tone: "white", wear: "navy", senior: true, glasses: true }, birth: [10, 9] },
  { name: "배엘리사벳", position: "권사", groupId: SPRING, teams: ["주방봉사팀"], family: "오사가랴", face: { hair: "perm", tone: "white", wear: "cream", senior: true }, birth: [5, 24] },
  { name: "오요한", position: "청년", groupId: SPRING, teams: ["찬양팀"], family: "오사가랴", face: { hair: "side", tone: "brown", wear: "yellow" }, birth: [2, 19] },
  { name: "신고넬료", position: "성도", groupId: SPRING, teams: [], family: "신고넬료", face: { hair: "short", tone: "gray", wear: "navy" }, birth: [4, 2] },
  { name: "임에스더", position: "청년", groupId: SPRING, teams: ["방송팀"], family: "임에스더", face: { hair: "long", tone: "black", wear: "plum" }, birth: [0, 19] },

  // 등불목장
  { name: "최보아스", position: "시무집사", groupId: LAMP, teams: ["차량봉사팀"], family: "최보아스", face: { hair: "side", tone: "black", wear: "navy", glasses: true }, birth: [7, 3] },
  { name: "한룻", position: "서리집사", groupId: LAMP, teams: ["주방봉사팀"], family: "최보아스", face: { hair: "long", tone: "brown", wear: "cream" }, birth: [0, "today"] },
  { name: "나오미", position: "권사", groupId: LAMP, teams: [], family: "최보아스", face: { hair: "bun", tone: "white", wear: "plum", senior: true }, birth: [9, 30] },
  { name: "최오벳", position: "어린이", groupId: LAMP, teams: [], family: "최보아스", face: { hair: "bowl", tone: "black", wear: "yellow", child: true }, birth: [6, 5], noPhone: true },
  { name: "황마르다", position: "권사", groupId: LAMP, teams: ["주방봉사팀"], family: "황마르다", face: { hair: "perm", tone: "black", wear: "navy" }, birth: [0, 3] },
  { name: "황마리아", position: "서리집사", groupId: LAMP, teams: ["찬양팀"], family: "황마르다", face: { hair: "long", tone: "brown", wear: "cream" }, birth: [9, 11] },
  { name: "황나사로", position: "성도", groupId: LAMP, teams: [], family: "황마르다", face: null, birth: [4, 20] },

  // 새싹목장
  { name: "서다윗", position: "서리집사", groupId: SPROUT, teams: ["찬양팀"], family: "서다윗", face: { hair: "short", tone: "brown", wear: "cream" }, birth: [10, 28] },
  { name: "권아비가일", position: "서리집사", groupId: SPROUT, teams: ["교회학교"], family: "서다윗", face: { hair: "bob", tone: "black", wear: "green" }, birth: [2, 14] },
  { name: "서솔로몬", position: "어린이", groupId: SPROUT, teams: [], family: "서다윗", face: { hair: "bowl", tone: "brown", wear: "rose", child: true }, birth: [0, 15], noPhone: true },
  { name: "안빌립", position: "성도", groupId: SPROUT, teams: ["차량봉사팀"], family: "안빌립", face: { hair: "side", tone: "black", wear: "yellow", glasses: true }, birth: [8, 8] },
  { name: "송뵈뵈", position: "성도", groupId: SPROUT, teams: ["안내팀"], family: "송뵈뵈", face: { hair: "long", tone: "black", wear: "rose" }, birth: [5, 29] },
  { name: "노누가", position: "성도", groupId: SPROUT, teams: ["방송팀"], family: "노누가", face: { hair: "short", tone: "black", wear: "suit", glasses: true }, birth: [11, 18] },
  { name: "고마가", position: "청년", groupId: SPROUT, teams: ["찬양팀"], family: "고마가", face: null, birth: [1, 26] },
  { name: "유드보라", position: "청년", groupId: SPROUT, teams: ["교회학교"], family: "유드보라", face: { hair: "bun", tone: "brown", wear: "navy" }, birth: [3, 4] },

  // 오래 못 나온 교인: 요람에는 예전 목장으로, 리더 화면에는 따로 나옵니다
  { name: "장요나", position: "성도", groupId: PASTURE, teams: [], family: "장요나", face: null, birth: [7, 16], status: "장결자" },
  { name: "구도마", position: "성도", groupId: LAMP, teams: [], family: "구도마", face: { hair: "side", tone: "gray", wear: "green" }, birth: [9, 5], status: "장결자" },
];

export const DEMO_PEOPLE: DemoPerson[] = ROWS.map(({ noPhone, ...row }, i) => ({
  ...row,
  id: row.id ?? `demo-${String(i + 1).padStart(2, "0")}`,
  phone: noPhone ? "" : `010-0000-${String(i + 1).padStart(4, "0")}`,
}));

/** 여는 날을 기준으로 계산한 생일. 어느 달에 열어도 이번 달 생일과 오늘 생일이 있습니다. */
export function demoBirth(person: DemoPerson): { month: number; day: number } {
  const now = new Date();
  const [monthsAhead, day] = person.birth;
  return {
    month: ((now.getMonth() + monthsAhead) % 12) + 1,
    day: day === "today" ? now.getDate() : Math.min(day, 28),
  };
}

export function demoGroupName(groupId: string): string {
  return DEMO_GROUPS.find((g) => g.id === groupId)?.name ?? "";
}
