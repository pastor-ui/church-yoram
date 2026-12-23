/** 체험용 교인 사진. 실제 인물 사진 대신 3:4 크기의 얼굴 그림을 그립니다. */

export interface FaceLook {
  hair: "short" | "side" | "thin" | "bowl" | "bob" | "long" | "perm" | "bun";
  tone: "black" | "brown" | "gray" | "white";
  wear: "suit" | "navy" | "green" | "rose" | "plum" | "cream" | "yellow";
  glasses?: boolean;
  senior?: boolean;
  child?: boolean;
}

const HAIR = { black: "#2f2724", brown: "#5b3d2b", gray: "#8d8a86", white: "#d9d6d0" };

const WEAR = {
  suit: "#2f3b4c",
  navy: "#3d5a80",
  green: "#5b8a72",
  rose: "#d98a86",
  plum: "#8a5a7a",
  cream: "#efe0c2",
  yellow: "#e9b44c",
};

/** 뒷배경: [벽, 아래쪽 빛] */
const WALLS: [string, string][] = [
  ["#cfe3ec", "#e8f2f6"],
  ["#d9e8d4", "#eef5ea"],
  ["#f0ddcb", "#f9efe4"],
  ["#dcd8ec", "#eeecf6"],
];

const SKINS = ["#f6cfae", "#f1c39f", "#f9d9bd"];

const BACK_HAIR: Partial<Record<FaceLook["hair"], string>> = {
  bob: '<path d="M78 158C74 86 108 60 150 60s76 26 72 98l4 62c-14 16-34 18-48 12h-56c-14 6-34 4-48-12Z"/>',
  long: '<path d="M80 158C76 84 110 58 150 58s74 26 70 100l10 122c-16 20-46 22-58 8h-44c-12 14-42 12-58-8Z"/>',
  perm: '<path d="M150 50c24-6 44 6 52 24 20 10 28 32 20 50 10 18 4 42-14 50-8 18-26 24-40 16h-36c-14 8-32 2-40-16-18-8-24-32-14-50-8-18 0-40 20-50 8-18 28-30 52-24Z"/>',
  bun: '<circle cx="150" cy="52" r="26"/><path d="M84 160C80 90 112 68 150 68s70 22 66 92c-6 18-18 26-28 28h-76c-10-2-22-10-28-28Z"/>',
};

const FRONT_HAIR: Record<FaceLook["hair"], string> = {
  short:
    '<path d="M88 146c-10-54 20-86 64-86s72 32 60 86c-4-20-10-30-20-38-26 8-60 8-86-4-10 10-14 22-18 42Z"/>',
  side:
    '<path d="M88 148c-12-58 22-88 66-88 42 0 70 34 58 88-4-22-10-32-18-42-30 2-54-6-70-22-10 22-28 36-36 64Z"/>',
  thin:
    '<path d="M88 152c-8-28-4-52 12-66-2 20-4 40-12 66ZM212 152c8-28 4-52-12-66 2 20 4 40 12 66ZM104 84c26-22 68-22 92 0-28-10-62-10-92 0Z"/>',
  bowl:
    '<path d="M86 156c-10-66 22-96 64-96s74 30 64 96c-4-10-6-18-8-26-34 8-78 8-112 0-2 8-4 16-8 26Z"/>',
  bob:
    '<path d="M88 166c-10-68 20-100 62-100s72 32 62 100c-6-24-16-40-30-50-26 6-46 0-62-14-6 22-22 38-32 64Z"/>',
  long:
    '<path d="M88 170c-10-72 20-106 62-106s72 34 62 106c-4-30-20-60-60-82-36 18-58 48-64 82Z"/>',
  perm:
    '<path d="M90 140c-6-20 2-40 18-48 10-16 34-22 50-14 20-4 40 8 44 26 10 10 12 24 6 36-10-6-18-14-22-24-14 8-28 6-38-2-12 10-28 10-38 2-4 12-12 20-20 24Z"/>',
  bun: '<path d="M90 156c-8-60 20-86 60-86s68 26 60 86c-8-26-28-46-60-50-32 4-52 24-60 50Z"/>',
};

function clothes(look: FaceLook): string {
  const color = WEAR[look.wear];
  const body = `<path d="M24 400c2-74 44-104 96-112h60c52 8 94 38 96 112Z" fill="${color}"/>`;
  if (look.wear === "suit") {
    return `${body}<path d="M118 288l32 58 32-58-14-8h-36Z" fill="#fff"/><path d="M143 306h14l6 60-13 18-13-18Z" fill="#a3483b"/><path d="M118 286l32 62-34 28-22-78ZM182 286l-32 62 34 28 22-78Z" fill="#26303e"/>`;
  }
  if (look.hair === "short" || look.hair === "side" || look.hair === "thin") {
    return `${body}<path d="M112 290l38 36 38-36-16-14h-44Z" fill="#fff"/><path d="M112 290l38 36-20 22-32-52ZM188 290l-38 36 20 22 32-52Z" fill="#fff" stroke="#00000018" stroke-width="2"/>`;
  }
  return `${body}<path d="M112 288c8 26 24 38 38 38s30-12 38-38l-14-10h-48Z" fill="#fff" opacity=".85"/>`;
}

export function drawFace(look: FaceLook, seed: number): string {
  const [wall, light] = WALLS[seed % WALLS.length];
  const skin = SKINS[seed % SKINS.length];
  const hair = HAIR[look.tone];
  const eyeY = look.child ? 172 : 166;
  const smile = look.child
    ? '<path d="M132 204c10 14 26 14 36 0Z" fill="#a8463c"/>'
    : '<path d="M130 204c10 12 30 12 40 0" fill="none" stroke="#a8463c" stroke-width="5" stroke-linecap="round"/>';
  const wrinkles = look.senior
    ? '<path d="M116 200c-4 6-4 10-2 14M184 200c4 6 4 10 2 14M128 118h44" fill="none" stroke="#0000001f" stroke-width="3.5" stroke-linecap="round"/>'
    : "";
  const glasses = look.glasses
    ? `<g fill="#ffffff30" stroke="#3a3f47" stroke-width="4"><rect x="102" y="${eyeY - 16}" width="40" height="32" rx="13"/><rect x="158" y="${eyeY - 16}" width="40" height="32" rx="13"/><path d="M142 ${eyeY - 2}h16" fill="none"/></g>`
    : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400"><rect width="300" height="400" fill="${wall}"/><circle cx="150" cy="190" r="150" fill="${light}"/><g fill="${hair}">${BACK_HAIR[look.hair] ?? ""}</g>${clothes(look)}<path d="M128 232h44v50c-6 16-38 16-44 0Z" fill="${skin}"/><path d="M128 246c12 12 32 12 44 0v12c-12 10-32 10-44 0Z" fill="#00000014"/><circle cx="87" cy="166" r="13" fill="${skin}"/><circle cx="213" cy="166" r="13" fill="${skin}"/><path d="M88 150c0-42 24-66 62-66s62 24 62 66c0 56-28 92-62 92s-62-36-62-92Z" fill="${skin}"/><g fill="#ef8f7a" opacity=".35"><circle cx="108" cy="192" r="13"/><circle cx="192" cy="192" r="13"/></g><g fill="#2b2320"><circle cx="122" cy="${eyeY}" r="6.5"/><circle cx="178" cy="${eyeY}" r="6.5"/></g><path d="M110 ${eyeY - 20}c8-6 16-6 23-2M190 ${eyeY - 20}c-8-6-16-6-23-2" fill="none" stroke="${look.tone === "white" ? "#a9a49c" : hair}" stroke-width="5" stroke-linecap="round"/><path d="M150 ${eyeY + 8}c-3 10-4 14 2 16" fill="none" stroke="#00000026" stroke-width="4" stroke-linecap="round"/>${smile}${wrinkles}<g fill="${hair}">${FRONT_HAIR[look.hair]}</g>${glasses}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
