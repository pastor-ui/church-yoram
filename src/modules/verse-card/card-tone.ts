/**
 * 종이 말씀카드를 찍은 사진의 밝기와 색을 다듬습니다. (모두 폰 안에서 계산)
 * 밝은 종이 카드는 그늘과 누런 불빛을 걷어 내고, 어둡거나 비치는 카드는 본래 느낌이
 * 남도록 살짝만 밝힙니다.
 */

import { clamp } from "./card-view";

/** 밝기 단추를 누를 수 있는 단계 (어둡게 -3 ~ 밝게 3) */
export const MAX_BRIGHT = 3;

/** 종이가 이만큼 보여야 불빛 색을 짐작합니다 */
const PAPER_FOR_COLOR = 0.12;
/** 카드의 대부분이 밝은 종이여야 하얗게 밝히고 그늘을 걷어 냅니다 */
const PAPER_FOR_LIGHT = 0.4;
/** 불빛 색은 다 지우지 않고 이만큼만 덜어 냅니다. 크림색 종이가 새하얘지지 않게 */
const COLOR_STRENGTH = 0.7;
const SHADE_STRENGTH = 0.85;
const PAPER_WHITE = 247;

/** 사진 한 장에서 잰 불빛. 작은 사진에서 재어 큰 사진에 그대로 씁니다 */
export interface CardTone {
  /** 빨강·초록·파랑에 곱할 값 */
  gains: [number, number, number];
  black: number;
  scale: number;
  /** 자리마다 다른 밝기 (x·y의 이차식 계수). 고르면 null */
  shade: number[] | null;
}

export const PLAIN_TONE: CardTone = {
  gains: [1, 1, 1],
  black: 0,
  scale: 1,
  shade: null,
};

const luma = (r: number, g: number, b: number) =>
  0.3 * r + 0.59 * g + 0.11 * b;

/** 가로·세로를 -1~1로 본 자리의 이차식 항 */
function shadeTerms(x: number, y: number): number[] {
  return [1, x, y, x * x, x * y, y * y];
}

function shadeAt(shade: number[], x: number, y: number): number {
  return shadeTerms(x, y).reduce((sum, term, i) => sum + term * shade[i], 0);
}

/** 작은 연립방정식 풀기 (가우스 소거) */
function solve(matrix: number[][], values: number[]): number[] | null {
  const n = values.length;
  const rows = matrix.map((row, i) => [...row, values[i]]);
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++) {
      if (Math.abs(rows[r][c]) > Math.abs(rows[pivot][c])) pivot = r;
    }
    if (Math.abs(rows[pivot][c]) < 1e-9) return null;
    [rows[c], rows[pivot]] = [rows[pivot], rows[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = rows[r][c] / rows[c][c];
      for (let i = c; i <= n; i++) rows[r][i] -= k * rows[c][i];
    }
  }
  return rows.map((row, i) => row[n] / row[i]);
}

function percentile(counts: Uint32Array, total: number, at: number): number {
  let sum = 0;
  for (let v = 0; v < counts.length; v++) {
    sum += counts[v];
    if (sum >= total * at) return v;
  }
  return counts.length - 1;
}

function percentilesOf(light: Float32Array, ...at: number[]): number[] {
  const counts = new Uint32Array(512);
  for (const v of light) counts[clamp(Math.round(v), 0, 511)]++;
  return at.map((p) => Math.max(1, percentile(counts, light.length, p)));
}

/** 반듯하게 편 카드에서 불빛의 색과 밝기를 잽니다. */
export function measureTone(image: ImageData): CardTone {
  const { data, width: w, height: h } = image;
  const size = w * h;
  const light = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    light[i] = luma(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  }
  const [bright] = percentilesOf(light, 0.97);

  // 밝고 색이 옅은 점을 종이로 봅니다
  const paper = new Uint8Array(size);
  let count = 0;
  const sum = [0, 0, 0];
  for (let i = 0; i < size; i++) {
    const rgb = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    const most = Math.max(...rgb);
    // 전등 아래에서는 흰 종이도 누렇게 찍히므로, 누런 쪽은 더 진해도 종이로 봅니다
    const warm = rgb[0] >= rgb[1] && rgb[1] >= rgb[2];
    const tint = (most - Math.min(...rgb)) / Math.max(most, 1);
    if (light[i] < bright * 0.52 || tint > (warm ? 0.38 : 0.22)) continue;
    paper[i] = 1;
    count++;
    rgb.forEach((v, c) => (sum[c] += v));
  }
  const share = count / size;

  let gains: CardTone["gains"] = [1, 1, 1];
  if (share >= PAPER_FOR_COLOR) {
    const target = luma(sum[0], sum[1], sum[2]);
    const raw = sum.map((v) =>
      clamp((target / Math.max(v, 1)) ** COLOR_STRENGTH, 0.82, 1.3)
    );
    const keep = target / luma(sum[0] * raw[0], sum[1] * raw[1], sum[2] * raw[2]);
    gains = [raw[0] * keep, raw[1] * keep, raw[2] * keep];
  }

  const isPaperCard = share >= PAPER_FOR_LIGHT;
  const shade = isPaperCard ? measureShade(light, paper, w, h) : null;
  if (shade) {
    for (let i = 0; i < size; i++) {
      const x = ((i % w) / w) * 2 - 1;
      const y = (Math.floor(i / w) / h) * 2 - 1;
      light[i] /= shadeAt(shade, x, y);
    }
  }

  const [low, middle, high] = percentilesOf(light, 0.01, 0.5, 0.98);
  if (!isPaperCard) {
    const black = Math.min(low * 0.35, 18);
    return {
      gains,
      black,
      scale: clamp(Math.min(238, high * 1.25) / (high - black), 1, 1.3),
      shade: null,
    };
  }

  // 빈 종이가 넓은 카드는 종이를 하얗게, 그림이 가득한 카드는 가장 밝은 곳만 하얗게 합니다
  let even = 0;
  for (const v of light) if (Math.abs(v - middle) < middle * 0.05) even++;
  const plain = clamp((even / size - 0.3) / 0.25, 0, 1);
  const white = high - plain * Math.max(0, high - Math.max(middle, high * 0.9));
  const black = Math.min(low * 0.45, 20 + 10 * plain);
  return {
    gains,
    black,
    scale: clamp(PAPER_WHITE / (white - black), 1, 1.5 + 0.7 * plain),
    shade,
  };
}

/** 종이의 밝기가 자리마다 어떻게 달라지는지 완만한 면으로 맞춥니다. */
function measureShade(
  light: Float32Array,
  paper: Uint8Array,
  w: number,
  h: number
): number[] | null {
  let shade: number[] | null = null;
  // 두 번째에는 첫 면보다 많이 어두운 점(글씨 둘레, 옅은 그림)을 빼고 다시 맞춥니다
  for (let pass = 0; pass < 2; pass++) {
    const matrix = Array.from({ length: 6 }, () => new Array<number>(6).fill(0));
    const values = new Array<number>(6).fill(0);
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const i = y * w + x;
        if (!paper[i]) continue;
        const terms = shadeTerms((x / w) * 2 - 1, (y / h) * 2 - 1);
        if (shade) {
          const expected = terms.reduce((s, t, k) => s + t * shade![k], 0);
          if (light[i] < expected * 0.92) continue;
        }
        for (let r = 0; r < 6; r++) {
          values[r] += terms[r] * light[i];
          for (let c = 0; c < 6; c++) matrix[r][c] += terms[r] * terms[c];
        }
      }
    }
    shade = solve(matrix, values);
    if (!shade) return null;
  }
  if (!shade) return null;

  // 가장 밝은 자리를 1로 보고, 나머지를 그만큼 밝힙니다
  let most = 0;
  const steps = [-1, -0.5, 0, 0.5, 1];
  for (const y of steps) {
    for (const x of steps) most = Math.max(most, shadeAt(shade, x, y));
  }
  if (most <= 0) return null;
  const scaled = shade.map((v) => (v / most) * SHADE_STRENGTH);
  scaled[0] += 1 - SHADE_STRENGTH;
  const darkest = Math.min(
    ...steps.flatMap((y) => steps.map((x) => shadeAt(scaled, x, y)))
  );
  return darkest > 0.35 ? scaled : null;
}

/** 잰 불빛을 걷어 내고, 손으로 고른 밝기를 더합니다. 넘겨받은 사진을 바로 고칩니다. */
export function applyTone(
  image: ImageData,
  tone: CardTone,
  bright: number
): void {
  const { data, width: w, height: h } = image;
  const gamma = 1.3 ** -bright;
  const curve = new Uint8ClampedArray(1024);
  for (let v = 0; v < curve.length; v++) {
    const lit = Math.max(0, v - tone.black) * tone.scale;
    curve[v] = 255 * Math.min(1, lit / 255) ** gamma;
  }
  for (let y = 0; y < h; y++) {
    const dy = (y / h) * 2 - 1;
    // 한 줄 안에서는 x의 이차식이므로 계수를 미리 묶어 둡니다
    const s = tone.shade;
    const c0 = s ? s[0] + s[2] * dy + s[5] * dy * dy : 1;
    const c1 = s ? s[1] + s[4] * dy : 0;
    const c2 = s ? s[3] : 0;
    for (let x = 0; x < w; x++) {
      const dx = (x / w) * 2 - 1;
      const lift = 1 / (c0 + dx * (c1 + dx * c2));
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const v = data[i + c] * tone.gains[c] * lift;
        data[i + c] = curve[Math.min(1023, Math.round(v))];
      }
    }
  }
}
