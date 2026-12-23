/**
 * 말씀카드 사진 한 장에서 홈 화면에 필요한 두 가지를 찾습니다. (모두 폰 안에서 계산)
 * 1. 말씀이 적힌 자리: 카드마다 위치가 달라, 줄 간격이 고른 글줄 묶음을 찾습니다.
 * 2. 카드의 대표 색: 화면 전체의 색상(hue)과 진하기로 씁니다.
 */

import type { VerseCardLook } from "@/lib/verse-idb";
import { clamp, clampView, type PlacedCard } from "./card-view";

/** 홈에 보이는 창의 세로/가로 비율과, 아래쪽 물결에 가려지는 만큼 */
export const HERO_RATIO = 384 / 390;
const HERO_HIDDEN = 46 / 390;

const WORK_WIDTH = 390;
/** 이보다 점수가 낮으면 글줄이 아니라 무늬일 가능성이 큽니다 */
const MIN_SCORE = 110;

const DEFAULT_HUE = 183;
const DEFAULT_CHROMA = 0.88;

interface Glyph {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  size: number;
  contrast: number;
}

interface TextLine {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  cy: number;
  size: number;
  count: number;
  contrast: number;
}

interface TextBlock {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  lineCount: number;
  score: number;
}

function boxBlur(
  src: Float32Array,
  w: number,
  h: number,
  r: number
): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const span = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += src[row + clamp(x, 0, w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / span;
      sum +=
        src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[clamp(y, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / span;
      sum +=
        tmp[Math.min(h - 1, y + r + 1) * w + x] -
        tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/** 배경보다 또렷한 점들을 이어 글자 조각으로 묶습니다. */
function findGlyphs(
  diff: Float32Array,
  mask: Uint8Array,
  w: number,
  h: number
): Glyph[] {
  const seen = new Uint8Array(mask.length);
  const queue = new Int32Array(mask.length);
  const glyphs: Glyph[] = [];

  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    seen[start] = 1;
    const g: Glyph = { x0: w, x1: 0, y0: h, y1: 0, size: 0, contrast: 0 };

    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p / w) | 0;
      g.size++;
      g.contrast += diff[p];
      g.x0 = Math.min(g.x0, x);
      g.x1 = Math.max(g.x1, x);
      g.y0 = Math.min(g.y0, y);
      g.y1 = Math.max(g.y1, y);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
          const n = ny * w + nx;
          if (mask[n] && !seen[n]) {
            seen[n] = 1;
            queue[tail++] = n;
          }
        }
      }
    }

    const height = g.y1 - g.y0 + 1;
    const width = g.x1 - g.x0 + 1;
    if (
      height >= 5 &&
      height <= 26 &&
      width <= 150 &&
      g.size >= 8 &&
      g.x0 > 4 &&
      g.x1 < w - 5
    ) {
      g.contrast /= g.size;
      glyphs.push(g);
    }
  }
  return glyphs;
}

function joinLines(glyphs: Glyph[]): TextLine[] {
  const lines: TextLine[] = [];
  for (const g of [...glyphs].sort((a, b) => a.x0 - b.x0)) {
    const cy = (g.y0 + g.y1) / 2;
    let hit: TextLine | null = null;
    for (const l of lines) {
      const near = g.x0 - l.x1 <= 16 && Math.abs(cy - l.cy) <= 7;
      if (near && (!hit || l.x1 > hit.x1)) hit = l;
    }
    if (!hit) {
      lines.push({ ...g, cy, count: 1 });
      continue;
    }
    const size = hit.size + g.size;
    hit.cy = (hit.cy * hit.size + cy * g.size) / size;
    hit.contrast = (hit.contrast * hit.size + g.contrast * g.size) / size;
    hit.size = size;
    hit.count++;
    hit.x1 = Math.max(hit.x1, g.x1);
    hit.y0 = Math.min(hit.y0, g.y0);
    hit.y1 = Math.max(hit.y1, g.y1);
  }
  return lines
    .filter((l) => {
      const height = l.y1 - l.y0 + 1;
      return (
        l.x1 - l.x0 >= 33 && height >= 10 && height <= 26 && l.count >= 3
      );
    })
    .sort((a, b) => a.cy - b.cy);
}

/** 왼쪽·오른쪽·가운데 가운데 하나라도 맞춰 적힌 줄인지 */
function isAligned(a: TextLine, b: TextLine): boolean {
  return (
    Math.min(
      Math.abs(a.x0 - b.x0),
      Math.abs(a.x1 - b.x1),
      Math.abs((a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2)
    ) <= 9
  );
}

/** 간격이 고른 줄 묶음을 찾고, 놓친 윗줄·아랫줄과 장절까지 넓힙니다. */
function groupLines(lines: TextLine[], gain: number): TextBlock[] {
  const blocks: TextBlock[] = [];
  const heightOf = (l: TextLine) => l.y1 - l.y0 + 1;

  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const step = lines[j].cy - lines[i].cy;
      if (step < 22) continue;
      if (step > 54) break;
      if (
        Math.abs(heightOf(lines[i]) - heightOf(lines[j])) > 8 ||
        !isAligned(lines[i], lines[j])
      ) {
        continue;
      }

      const group = [lines[i], lines[j]];
      for (let k = j + 1; k < lines.length; k++) {
        const gap = lines[k].cy - group[group.length - 1].cy;
        if (Math.abs(gap - step) <= 4 && isAligned(lines[i], lines[k])) {
          group.push(lines[k]);
        }
      }

      const n = group.length;
      const contrast = group.reduce((s, l) => s + l.contrast, 0) / n;
      const height = group.reduce((s, l) => s + heightOf(l), 0) / n;
      const belongs = (l: TextLine, min: number) =>
        l.contrast > contrast * min && group.some((o) => isAligned(l, o));

      let first = group[0];
      let last = group[n - 1];
      for (const l of [...lines].reverse()) {
        const gap = first.cy - l.cy;
        if (Math.abs(gap - step) <= 6 && belongs(l, 0.55)) first = l;
      }
      for (const l of lines) {
        const gap = l.cy - last.cy;
        if (Math.abs(gap - step) <= 6 && belongs(l, 0.55)) last = l;
      }
      const reference = lines.find((l) => {
        const gap = l.cy - last.cy;
        return gap > step * 1.1 && gap < step * 2.1 && belongs(l, 0.4);
      });

      const all = [...group, first, last, ...(reference ? [reference] : [])];
      blocks.push({
        x0: Math.min(...all.map((l) => l.x0)),
        x1: Math.max(...all.map((l) => l.x1)),
        y0: Math.min(first.y0, group[0].y0),
        y1: Math.max(last.y1, reference?.y1 ?? 0),
        lineCount: n,
        score:
          (Math.min(n, 6) * Math.min(contrast * gain, 70) * height) / 16,
      });
    }
  }
  return blocks;
}

/** 말씀 글줄 묶음의 자리 (작업 크기 기준 px). 찾지 못하면 null */
export function findVerseBlock(image: ImageData): TextBlock | null {
  const { data, width: w, height: h } = image;
  const gray = new Float32Array(w * h);
  for (let i = 0; i < gray.length; i++) {
    gray[i] =
      0.35 * data[i * 4] + 0.5 * data[i * 4 + 1] + 0.15 * data[i * 4 + 2];
  }
  const around = boxBlur(gray, w, h, 12);

  // 또렷한 글씨부터, 종이 결이 심한 사진용으로 조금씩 흐리게 하며 찾습니다
  const passes = [
    { blur: 0, point: 14, area: 8, gain: 1 },
    { blur: 1, point: 9, area: 6, gain: 1.35 },
    { blur: 2, point: 6, area: 4, gain: 1.9 },
  ];

  const blocks: TextBlock[] = [];
  for (const pass of passes) {
    const tone = pass.blur ? boxBlur(gray, w, h, pass.blur) : gray;
    for (const polarity of [1, -1]) {
      const diff = new Float32Array(gray.length);
      for (let i = 0; i < diff.length; i++) {
        diff[i] = Math.max(0, polarity * (tone[i] - around[i]));
      }
      const area = boxBlur(diff, w, h, 1);
      const mask = new Uint8Array(gray.length);
      for (let i = 0; i < mask.length; i++) {
        mask[i] = diff[i] > pass.point && area[i] > pass.area ? 1 : 0;
      }
      blocks.push(
        ...groupLines(joinLines(findGlyphs(diff, mask, w, h)), pass.gain)
      );
    }
  }

  blocks.sort((a, b) => b.score - a.score);
  const best = blocks[0];
  if (!best || best.score < MIN_SCORE) return null;

  // 한글 말씀 아래에 영어가 함께 적힌 카드는 위쪽 묶음을 고릅니다
  return (
    blocks.find(
      (b) =>
        b.lineCount >= 3 &&
        b.score > best.score * 0.7 &&
        b.y1 < best.y0 &&
        best.y0 - b.y1 < 110
    ) ?? best
  );
}

/** 카드에서 가장 많이 쓰인 색상. 거의 무채색이면 옅은 진하기를 돌려줍니다. */
export function findCardColor(image: ImageData): {
  hue: number;
  chroma: number;
} {
  const bins = new Float32Array(36);
  const chromas = new Float32Array(36);
  const toLinear = (v: number) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const { data } = image;
  let total = 0;

  for (let i = 0; i < data.length; i += 4 * 7) {
    const r = toLinear(data[i] / 255);
    const g = toLinear(data[i + 1] / 255);
    const b = toLinear(data[i + 2] / 255);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const oa = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const ob = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const chroma = Math.hypot(oa, ob);
    total++;
    if (chroma < 0.02) continue;
    const hue = ((Math.atan2(ob, oa) * 180) / Math.PI + 360) % 360;
    const bin = Math.floor(hue / 10) % 36;
    bins[bin] += chroma;
    chromas[bin] += 1;
  }

  const near = (arr: Float32Array, i: number) =>
    arr[(i + 35) % 36] + arr[i] + arr[(i + 1) % 36];
  let peak = 0;
  for (let i = 1; i < 36; i++) if (near(bins, i) > near(bins, peak)) peak = i;

  const weight = near(bins, peak);
  if (total === 0 || weight === 0) {
    return { hue: DEFAULT_HUE, chroma: DEFAULT_CHROMA };
  }
  const offset =
    (bins[(peak + 1) % 36] - bins[(peak + 35) % 36]) / Math.max(weight, 1e-6);
  const hue = (peak * 10 + 5 + offset * 10 + 360) % 360;
  const average = weight / near(chromas, peak);
  return {
    hue: Math.round(hue),
    chroma: Number(clamp(average / 0.085, 0.5, 1.25).toFixed(2)),
  };
}

/** 배경화면에서 말씀 둘레에 남겨 두는 여백 (카드 너비 대비) */
const WALLPAPER_MARGIN = 0.05;

async function readCard(
  blob: Blob
): Promise<{ image: ImageData; ratio: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();

    const ratio = img.naturalHeight / img.naturalWidth;
    const canvas = document.createElement("canvas");
    canvas.width = WORK_WIDTH;
    canvas.height = Math.round(WORK_WIDTH * Math.min(ratio, 4));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("canvas unavailable");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, WORK_WIDTH, Math.round(WORK_WIDTH * ratio));
    return {
      image: ctx.getImageData(0, 0, canvas.width, canvas.height),
      ratio,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 홈에서 말씀이 창 가운데에 오는 자리와, 화면 전체에 쓸 색을 찾습니다. */
export async function analyzeVerseCard(blob: Blob): Promise<VerseCardLook> {
  const { image, ratio } = await readCard(blob);
  const block = findVerseBlock(image);
  const visible = HERO_RATIO - HERO_HIDDEN;
  let top = (ratio - visible) / 2;
  if (block) {
    const y0 = block.y0 / WORK_WIDTH;
    const y1 = block.y1 / WORK_WIDTH;
    top = Math.min((y0 + y1 - visible) / 2, y0 - 0.05);
  }
  return {
    ...clampView({ left: 0, top: top / ratio, zoom: 1 }, ratio, HERO_RATIO),
    ratio,
    ...findCardColor(image),
  };
}

/**
 * 휴대폰 화면을 빈틈없이 채우는 자리.
 * 화면과 비율이 달라 가장자리가 잘리더라도 말씀은 잘리지 않게 옮기고, 그래도 모자라면 줄입니다.
 */
export async function findWallpaperPlace(
  blob: Blob,
  frameRatio: number
): Promise<PlacedCard> {
  const { image, ratio } = await readCard(blob);
  const block = findVerseBlock(image);

  let zoom = Math.max(1, frameRatio / ratio);
  let left = (1 - 1 / zoom) / 2;
  let top = (1 - frameRatio / (zoom * ratio)) / 2;
  if (block) {
    const x0 = block.x0 / WORK_WIDTH - WALLPAPER_MARGIN;
    const x1 = block.x1 / WORK_WIDTH + WALLPAPER_MARGIN;
    const y0 = block.y0 / WORK_WIDTH - WALLPAPER_MARGIN;
    const y1 = block.y1 / WORK_WIDTH + WALLPAPER_MARGIN;
    zoom = Math.min(zoom, 1 / (x1 - x0), frameRatio / (y1 - y0));
    const width = 1 / zoom;
    const height = frameRatio / zoom;
    left = clamp((1 - width) / 2, x1 - width, x0);
    top = clamp((ratio - height) / 2, y1 - height, y0) / ratio;
  }
  return { ...clampView({ left, top, zoom }, ratio, frameRatio), ratio };
}
