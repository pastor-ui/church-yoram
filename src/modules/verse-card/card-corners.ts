/**
 * 종이 말씀카드를 찍은 사진에서 카드의 네 모서리를 찾습니다. (모두 폰 안에서 계산)
 * 또렷한 곧은 선들을 모은 뒤, 네 변이 가장 잘 들어맞는 사각형을 고릅니다.
 */

import type { CardPhotoEdit } from "@/lib/verse-idb";
import type { Point } from "./card-view";

export type Corners = CardPhotoEdit["corners"];

export const FULL_CORNERS: Corners = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

/** 네모를 찾을 때 쓰는 작은 사진과, 찾은 변을 바짝 맞출 때 쓰는 사진의 긴 변(px) */
export const CORNER_WORK_SIZE = 480;
export const CORNER_FINE_SIZE = 960;

/** 이보다 밝기·색 차이가 크면 모두 똑같이 또렷한 경계로 봅니다 */
const EDGE_FULL = 48;
const EDGE_MIN = 7;
/** 어두운 곳의 작은 차이도 밝은 곳만큼 또렷하게 봅니다 (작을수록 더 크게 키움) */
const DARK_LIFT = 60;
const MAX_LINES = 18;

/**
 * 네 변을 고를 때의 점수. 여러 바탕에 놓인 카드 사진 230장(만든 사진 포함)으로 맞춘 값입니다.
 * 카드가 사진 밖으로 나갔으면 사진 테두리를 한 변으로 봅니다. (두 변까지)
 */
const BORDER_SCORE = 0.225;
const MAX_BORDERS = 2;
const MIN_AREA = 0.12;
const MIN_SCORE = 0.22;
/** 다른 테두리로 바꿔 볼 수 있게 함께 돌려주는 네모의 수 */
const MAX_SHAPES = 5;

/** 테두리 바로 안쪽의 나란한 경계를 찾을 거리(카드의 짧은 변 대비)와, 있어야 할 또렷함 */
const TIGHTEN_REACH = 0.035;
const TIGHTEN_SCORE = 0.28;
/** 찾은 선에서 이만큼(px) 떨어진 곳까지 실제 경계로 맞춥니다 */
const REFINE_REACH = 4;

interface Edges {
  w: number;
  h: number;
  /** 경계의 또렷함 0~1 */
  strength: Float32Array;
  /** 경계의 가장 또렷한 줄이면 1 */
  ridge: Uint8Array;
  /** 경계에 수직인 방향 */
  nx: Float32Array;
  ny: Float32Array;
}

/** x·cos + y·sin = rho 로 적은 선 */
interface Line {
  cos: number;
  sin: number;
  rho: number;
  border: boolean;
  /** 선을 따라 한 칸씩 더한 또렷함 (앞에서부터의 합) */
  sums: Float32Array;
}

function blur3(src: Float32Array, w: number, h: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      tmp[i] =
        (src[i - (x > 0 ? 1 : 0)] + 2 * src[i] + src[i + (x < w - 1 ? 1 : 0)]) /
        4;
    }
  }
  for (let y = 0; y < h; y++) {
    const up = y > 0 ? w : 0;
    const down = y < h - 1 ? w : 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      out[i] = (tmp[i - up] + 2 * tmp[i] + tmp[i + down]) / 4;
    }
  }
  return out;
}

/** 밝기와 두 가지 색 차이 가운데 가장 크게 바뀌는 쪽으로 경계를 찾습니다. */
function findEdges(image: ImageData): Edges {
  const { data, width: w, height: h } = image;
  const size = w * h;
  const planes = [0, 1, 2].map(() => new Float32Array(size));
  for (let i = 0; i < size; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    planes[0][i] = 0.3 * r + 0.59 * g + 0.11 * b;
    planes[1][i] = r - g;
    planes[2][i] = (r + g) / 2 - b;
  }

  const soft = blur3(blur3(blur3(planes[0], w, h), w, h), w, h);
  const strength = new Float32Array(size);
  const nx = new Float32Array(size);
  const ny = new Float32Array(size);
  for (const plane of planes) {
    const p = blur3(blur3(plane, w, h), w, h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx =
          (p[i - w + 1] + 2 * p[i + 1] + p[i + w + 1] -
            p[i - w - 1] - 2 * p[i - 1] - p[i + w - 1]) / 4;
        const gy =
          (p[i + w - 1] + 2 * p[i + w] + p[i + w + 1] -
            p[i - w - 1] - 2 * p[i - w] - p[i - w + 1]) / 4;
        const m = Math.hypot(gx, gy);
        if (m > strength[i]) {
          strength[i] = m;
          nx[i] = gx / m;
          ny[i] = gy / m;
        }
      }
    }
  }
  for (let i = 0; i < size; i++) {
    strength[i] *= (200 + DARK_LIFT) / (soft[i] + DARK_LIFT);
    strength[i] =
      strength[i] < EDGE_MIN ? 0 : Math.min(1, strength[i] / EDGE_FULL);
  }

  const ridge = new Uint8Array(size);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (strength[i] === 0) continue;
      const side = Math.round(ny[i]) * w + Math.round(nx[i]);
      if (strength[i] >= strength[i + side] && strength[i] >= strength[i - side]) {
        ridge[i] = 1;
      }
    }
  }
  return { w, h, strength, ridge, nx, ny };
}

/** 선 위(양옆 2px까지)에서 방향이 맞는 경계를 따라 더해 갑니다. 세로선은 y, 가로선은 x 순서입니다. */
function measureLine(
  edges: Edges,
  cos: number,
  sin: number,
  rho: number,
  steep: boolean
): Float32Array {
  const { w, h, strength, nx, ny } = edges;
  const length = steep ? h : w;
  const sums = new Float32Array(length + 1);
  for (let t = 0; t < length; t++) {
    const across = steep ? (rho - t * sin) / cos : (rho - t * cos) / sin;
    let best = 0;
    for (let d = -2; d <= 2; d++) {
      const c = Math.round(across + d);
      const x = steep ? c : t;
      const y = steep ? t : c;
      if (x < 0 || x >= w || y < 0 || y >= h) continue;
      const i = y * w + x;
      const align = Math.abs(nx[i] * cos + ny[i] * sin);
      if (align > 0.92) best = Math.max(best, strength[i]);
    }
    sums[t + 1] = sums[t] + Math.sqrt(best);
  }
  return sums;
}

/** 곧게 이어진 경계를 세로선·가로선으로 나눠 또렷한 것부터 돌려줍니다. */
function findLines(edges: Edges, steep: boolean): Line[] {
  const { w, h, strength, ridge, nx, ny } = edges;
  const REACH = 30;
  const angles = 2 * REACH + 1;
  const offset = Math.ceil(Math.hypot(w, h));
  const span = 2 * offset + 1;
  const votes = new Float32Array(angles * span);
  const base = steep ? 0 : 90;
  const cosines = new Float32Array(angles);
  const sines = new Float32Array(angles);
  for (let a = 0; a < angles; a++) {
    const rad = ((base + a - REACH) * Math.PI) / 180;
    cosines[a] = Math.cos(rad);
    sines[a] = Math.sin(rad);
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!ridge[i]) continue;
      let gx = nx[i];
      let gy = ny[i];
      if (steep ? gx < 0 : gy < 0) {
        gx = -gx;
        gy = -gy;
      }
      const angle = (Math.atan2(gy, gx) * 180) / Math.PI - base;
      const from = Math.max(0, Math.round(angle) - 3 + REACH);
      const to = Math.min(angles - 1, Math.round(angle) + 3 + REACH);
      const vote = Math.sqrt(strength[i]);
      for (let a = from; a <= to; a++) {
        const rho = Math.round(x * cosines[a] + y * sines[a]) + offset;
        votes[a * span + rho] += vote;
      }
    }
  }

  const lines: Line[] = [];
  const shortest = (steep ? h : w) * 0.12;
  while (lines.length < MAX_LINES) {
    let peak = 0;
    for (let i = 1; i < votes.length; i++) if (votes[i] > votes[peak]) peak = i;
    if (votes[peak] < shortest) break;
    const a = Math.floor(peak / span);
    const r = peak % span;
    lines.push({
      cos: cosines[a],
      sin: sines[a],
      rho: r - offset,
      border: false,
      sums: measureLine(edges, cosines[a], sines[a], r - offset, steep),
    });
    for (let da = -4; da <= 4; da++) {
      if (a + da < 0 || a + da >= angles) continue;
      // 가운데를 축으로 조금 기운 같은 선까지 함께 지웁니다
      const cx = w / 2;
      const cy = h / 2;
      const shift =
        cx * (cosines[a + da] - cosines[a]) + cy * (sines[a + da] - sines[a]);
      for (let dr = -4; dr <= 4; dr++) {
        const rho = Math.round(r + shift + dr);
        if (rho >= 0 && rho < span) votes[(a + da) * span + rho] = 0;
      }
    }
  }
  return lines;
}

function borderLine(steep: boolean, at: number): Line {
  return {
    cos: steep ? 1 : 0,
    sin: steep ? 0 : 1,
    rho: at,
    border: true,
    sums: new Float32Array(1),
  };
}

function cross(a: Line, b: Line): Point {
  const det = a.cos * b.sin - a.sin * b.cos;
  return {
    x: (a.rho * b.sin - b.rho * a.sin) / det,
    y: (a.cos * b.rho - b.cos * a.rho) / det,
  };
}

/** 선의 from~to 구간이 얼마나 또렷한지 (0~1) */
function supportBetween(line: Line, from: number, to: number): number {
  const last = line.sums.length - 1;
  const a = Math.min(last, Math.max(0, Math.round(from)));
  const b = Math.min(last, Math.max(0, Math.round(to)));
  return b > a ? (line.sums[b] - line.sums[a]) / (b - a) : 0;
}

/**
 * 한 변의 점수. 끊긴 데 없이 이어질수록 높습니다.
 * 겹쳐 놓은 다른 카드의 변은 중간에 끊기고, 책상 모서리나 무늬는 모서리를 지나서도 이어집니다.
 */
function sideScore(line: Line, from: number, to: number): number {
  if (line.border) return BORDER_SCORE;
  const step = (to - from) / 5;
  let weakest = 1;
  for (let k = 0; k < 5; k++) {
    const start = from + k * step;
    weakest = Math.min(weakest, supportBetween(line, start, start + step));
  }
  const reach = (to - from) * 0.12;
  const beyond = Math.max(
    supportBetween(line, from - reach, from - 3),
    supportBetween(line, to + 3, to + reach)
  );
  return 0.05 * supportBetween(line, from, to) + 0.95 * weakest - 0.03 * beyond;
}

/** 네 모서리가 직각에서 가장 많이 벗어난 정도(도) */
function cornerTilt(corners: Point[]): number {
  let most = 0;
  corners.forEach((p, i) => {
    const a = corners[(i + 3) % 4];
    const b = corners[(i + 1) % 4];
    const turn =
      Math.atan2(a.y - p.y, a.x - p.x) - Math.atan2(b.y - p.y, b.x - p.x);
    most = Math.max(most, (Math.asin(Math.abs(Math.cos(turn))) * 180) / Math.PI);
  });
  return most;
}

/** 점에서 가장 가까운 선 위의 자리 */
function project(line: Line, p: Point): Point {
  const gap = p.x * line.cos + p.y * line.sin - line.rho;
  return { x: p.x - gap * line.cos, y: p.y - gap * line.sin };
}

/** 고른 변(from~to)을 실제 경계에 바짝 맞춥니다. (1도·1px 단위로 찾은 선을 다듬음) */
function refineLine(edges: Edges, line: Line, from: Point, to: Point): Line {
  if (line.border) return line;
  const { w, h, strength, nx, ny } = edges;
  const a = project(line, from);
  const b = project(line, to);
  const steps = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
  let n = 0;
  let sumX = 0;
  let sumY = 0;
  const found: { x: number; y: number; weight: number }[] = [];
  for (let k = Math.round(steps * 0.04); k <= steps * 0.96; k++) {
    const px = a.x + ((b.x - a.x) * k) / steps;
    const py = a.y + ((b.y - a.y) * k) / steps;
    let top = 0;
    let at = 0;
    for (let d = -REFINE_REACH; d <= REFINE_REACH; d++) {
      const x = Math.round(px + d * line.cos);
      const y = Math.round(py + d * line.sin);
      if (x < 0 || x >= w || y < 0 || y >= h) continue;
      const i = y * w + x;
      if (Math.abs(nx[i] * line.cos + ny[i] * line.sin) < 0.92) continue;
      if (strength[i] > top) {
        top = strength[i];
        at = d;
      }
    }
    if (top === 0) continue;
    const x = px + at * line.cos;
    const y = py + at * line.sin;
    found.push({ x, y, weight: top });
    n += top;
    sumX += x * top;
    sumY += y * top;
  }
  if (found.length < steps * 0.3) return line;
  const mx = sumX / n;
  const my = sumY / n;
  let xx = 0;
  let xy = 0;
  let yy = 0;
  for (const p of found) {
    xx += p.weight * (p.x - mx) ** 2;
    xy += p.weight * (p.x - mx) * (p.y - my);
    yy += p.weight * (p.y - my) ** 2;
  }
  const along = 0.5 * Math.atan2(2 * xy, xx - yy);
  let cos = -Math.sin(along);
  let sin = Math.cos(along);
  if (cos * line.cos + sin * line.sin < 0) {
    cos = -cos;
    sin = -sin;
  }
  return { ...line, cos, sin, rho: mx * cos + my * sin };
}

/**
 * 바로 안쪽에 나란한 경계가 하나 더 있으면 그 선으로 옮깁니다.
 * 카드 뭉치를 찍으면 뒤 카드가 가장자리에 가늘게 비어져 나와 있을 때가 많습니다.
 */
function tightenLine(
  edges: Edges,
  line: Line,
  start: Point,
  end: Point,
  center: Point,
  reach: number
): Line {
  if (line.border) return line;
  const a = project(line, start);
  const b = project(line, end);
  const { w, h, strength, ridge, nx, ny } = edges;
  const inward =
    center.x * line.cos + center.y * line.sin > line.rho ? 1 : -1;
  const steps = Math.round(Math.hypot(b.x - a.x, b.y - a.y));

  /** 다섯 토막 가운데 가장 흐린 곳의 또렷함. enough에 못 미치면 바로 그만둡니다 */
  const measure = (da: number, db: number, enough: number): number => {
    let weakest = 1;
    for (let part = 0; part < 5; part++) {
      const from = Math.round(steps * (0.05 + 0.18 * part));
      const to = Math.round(steps * (0.05 + 0.18 * (part + 1)));
      let sum = 0;
      for (let k = from; k < to; k++) {
        const t = k / steps;
        const depth = inward * (da + (db - da) * t);
        let best = 0;
        for (let d = -1; d <= 1; d++) {
          const x = Math.round(a.x + (b.x - a.x) * t + (depth + d) * line.cos);
          const y = Math.round(a.y + (b.y - a.y) * t + (depth + d) * line.sin);
          if (x < 0 || x >= w || y < 0 || y >= h) continue;
          const i = y * w + x;
          if (!ridge[i] || strength[i] <= best) continue;
          if (Math.abs(nx[i] * line.cos + ny[i] * line.sin) > 0.95) {
            best = strength[i];
          }
        }
        sum += Math.sqrt(best);
      }
      weakest = Math.min(weakest, sum / Math.max(1, to - from));
      if (weakest <= enough) return 0;
    }
    return weakest;
  };

  let best = { score: TIGHTEN_SCORE, da: 0, db: 0 };
  for (let da = 3; da <= reach; da++) {
    for (let db = 0; db <= reach; db++) {
      const score = measure(da, db, best.score);
      if (score > best.score) best = { score, da, db };
    }
  }
  if (best.da === 0) return line;
  const move = (p: Point, depth: number) => ({
    x: p.x + inward * depth * line.cos,
    y: p.y + inward * depth * line.sin,
  });
  const from = move(a, best.da);
  const to = move(b, best.db);
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  let cos = -(to.y - from.y) / length;
  let sin = (to.x - from.x) / length;
  if (cos * line.cos + sin * line.sin < 0) {
    cos = -cos;
    sin = -sin;
  }
  return { ...line, cos, sin, rho: from.x * cos + from.y * sin };
}

/**
 * 한 변을 여덟 토막으로 나눠, 가장 많이 끊긴 토막에 경계가 얼마나 남아 있는지 (0~1)
 * 뒤 카드의 변은 앞 카드에 가려진 데서 끊기므로, 비슷한 네모 가운데 앞 카드를 가려냅니다.
 */
function unbrokenness(edges: Edges, line: Line, a: Point, b: Point): number {
  if (line.border) return 0.5;
  const { w, h, ridge, nx, ny } = edges;
  const steps = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
  let weakest = 1;
  for (let part = 0; part < 8; part++) {
    const from = Math.round(steps * (0.02 + 0.12 * part));
    const to = Math.round(steps * (0.02 + 0.12 * (part + 1)));
    let hits = 0;
    for (let k = from; k < to; k++) {
      const px = a.x + ((b.x - a.x) * k) / steps;
      const py = a.y + ((b.y - a.y) * k) / steps;
      for (let d = -2; d <= 2; d++) {
        const x = Math.round(px + d * line.cos);
        const y = Math.round(py + d * line.sin);
        if (x < 0 || x >= w || y < 0 || y >= h) continue;
        const i = y * w + x;
        const align = Math.abs(nx[i] * line.cos + ny[i] * line.sin);
        if (ridge[i] && align > 0.93) {
          hits++;
          break;
        }
      }
    }
    weakest = Math.min(weakest, hits / Math.max(1, to - from));
  }
  return weakest;
}

interface Shape {
  score: number;
  sides: [left: Line, right: Line, top: Line, bottom: Line];
  corners: [Point, Point, Point, Point];
}

/** 점수가 높은 것부터, 서로 뚜렷이 다른 네모만 남깁니다. */
function pickShapes(shapes: Shape[], w: number, h: number): Shape[] {
  const apart = 0.045 * Math.hypot(w, h);
  const picked: Shape[] = [];
  shapes.sort((a, b) => b.score - a.score);
  for (const shape of shapes) {
    const isNew = picked.every((other) =>
      other.corners.some(
        (p, i) =>
          Math.hypot(p.x - shape.corners[i].x, p.y - shape.corners[i].y) > apart
      )
    );
    if (isNew) picked.push(shape);
    if (picked.length === MAX_SHAPES) break;
  }
  return picked;
}

/**
 * 사진에서 카드로 보이는 네모를 찾아 가장 그럴듯한 것부터 돌려줍니다.
 * 카드가 겹쳐 있으면 뒤 카드의 테두리가 섞인 네모도 함께 나옵니다. 없으면 빈 배열
 * fine은 같은 사진을 더 크게 줄인 것으로, 변을 바짝 맞출 때만 씁니다.
 */
export function findCardShapes(image: ImageData, fine: ImageData): Corners[] {
  const { width: w, height: h } = image;
  const edges = findEdges(image);
  const verticals = [
    ...findLines(edges, true),
    borderLine(true, 0),
    borderLine(true, w - 1),
  ];
  const horizontals = [
    ...findLines(edges, false),
    borderLine(false, 0),
    borderLine(false, h - 1),
  ];
  const inside = (p: Point) =>
    p.x > -0.03 * w && p.x < 1.03 * w && p.y > -0.03 * h && p.y < 1.03 * h;

  const shapes: Shape[] = [];
  for (const left of verticals) {
    for (const right of verticals) {
      if (left === right) continue;
      for (const top of horizontals) {
        const tl = cross(left, top);
        const tr = cross(right, top);
        if (tr.x - tl.x < 0.2 * w || !inside(tl) || !inside(tr)) continue;
        for (const bottom of horizontals) {
          if (bottom === top) continue;
          const bl = cross(left, bottom);
          const br = cross(right, bottom);
          if (bl.y - tl.y < 0.2 * h || br.y - tr.y < 0.2 * h) continue;
          if (br.x - bl.x < 0.2 * w || !inside(bl) || !inside(br)) continue;
          const borders = [left, right, top, bottom].filter((l) => l.border);
          if (borders.length > MAX_BORDERS) continue;

          const across = (tr.x - tl.x) / (br.x - bl.x);
          const down = (bl.y - tl.y) / (br.y - tr.y);
          const skew = Math.max(across, 1 / across, down, 1 / down);
          if (skew > 1.6) continue;
          const area =
            Math.abs(
              (tr.x - bl.x) * (br.y - tl.y) - (br.x - tl.x) * (tr.y - bl.y)
            ) /
            (2 * w * h);
          if (area < MIN_AREA) continue;

          const sides = [
            sideScore(left, tl.y, bl.y),
            sideScore(right, tr.y, br.y),
            sideScore(top, tl.x, tr.x),
            sideScore(bottom, bl.x, br.x),
          ];
          const mean = sides.reduce((sum, side) => sum + side, 0) / 4;
          const tilt = cornerTilt([tl, tr, br, bl]);
          const score =
            (0.73 * mean + 0.27 * Math.min(...sides)) *
              Math.min(area, 0.56) ** 0.35 -
            0.09 * (skew - 1) -
            0.018 * Math.max(0, tilt - 6);
          if (score < MIN_SCORE) continue;
          shapes.push({
            score,
            sides: [left, right, top, bottom],
            corners: [tl, tr, br, bl],
          });
        }
      }
    }
  }
  if (shapes.length === 0) return [];

  const fineEdges = findEdges(fine);
  const scale = fine.width / w;
  const enlarge = (p: Point) => ({
    x: (p.x + 0.5) * scale - 0.5,
    y: (p.y + 0.5) * scale - 0.5,
  });
  const fitted = pickShapes(shapes, w, h).map(({ score, sides, corners }) => {
    const [tl, tr, br, bl] = corners.map(enlarge);
    const center = {
      x: (tl.x + tr.x + br.x + bl.x) / 4,
      y: (tl.y + tr.y + br.y + bl.y) / 4,
    };
    const reach = TIGHTEN_REACH * Math.min(tr.x - tl.x, bl.y - tl.y);
    const fit = (rough: Line, a: Point, b: Point) => {
      const line = { ...rough, rho: a.x * rough.cos + a.y * rough.sin };
      const near = refineLine(fineEdges, line, a, b);
      const tight = tightenLine(fineEdges, near, a, b, center, reach);
      return refineLine(fineEdges, tight, a, b);
    };
    const left = fit(sides[0], tl, bl);
    const right = fit(sides[1], tr, br);
    const top = fit(sides[2], tl, tr);
    const bottom = fit(sides[3], bl, br);
    const found = [
      cross(left, top),
      cross(right, top),
      cross(right, bottom),
      cross(left, bottom),
    ];
    const clear =
      unbrokenness(fineEdges, left, found[0], found[3]) +
      unbrokenness(fineEdges, right, found[1], found[2]) +
      unbrokenness(fineEdges, top, found[0], found[1]) +
      unbrokenness(fineEdges, bottom, found[3], found[2]);
    return { score: score * (1 + clear / 4), found };
  });
  return fitted
    .sort((a, b) => b.score - a.score)
    .map(
      ({ found }) =>
        found.map((p) => ({
          x: Math.min(1, Math.max(0, p.x / (fine.width - 1))),
          y: Math.min(1, Math.max(0, p.y / (fine.height - 1))),
        })) as Corners
    );
}
