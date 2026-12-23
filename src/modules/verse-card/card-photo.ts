/**
 * 찍은 말씀카드 사진을 반듯한 카드 한 장으로 만듭니다. (모두 폰 안에서 계산)
 * 사진 읽기 → 네 모서리로 펴기 → 밝기와 색 다듬기
 */

import type { CardPhotoEdit } from "@/lib/verse-idb";
import {
  CORNER_FINE_SIZE,
  CORNER_WORK_SIZE,
  findCardShapes,
  FULL_CORNERS,
  type Corners,
} from "./card-corners";
import { applyTone, measureTone, PLAIN_TONE } from "./card-tone";
import type { Point } from "./card-view";

/** 보관하는 사진과 카드의 긴 변(px). 휴대폰 화면을 채우기에 넉넉한 크기입니다 */
export const PHOTO_SIZE = 2400;
const TONE_SIZE = 320;
const JPEG_QUALITY = 0.92;
/** 자동으로 찾은 모서리는 이만큼 안쪽으로 들여, 뒤 배경이 가늘게 남지 않게 합니다 */
const INSET = 0.005;

/** 사진 그대로: 자르지도, 색을 다듬지도 않음 */
export const UNTOUCHED: CardPhotoEdit = {
  corners: FULL_CORNERS,
  color: false,
  bright: 0,
};

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas unavailable");
  return { canvas, ctx };
}

function shrink(source: HTMLCanvasElement, longest: number): HTMLCanvasElement {
  const scale = longest / Math.max(source.width, source.height);
  if (scale >= 1) return source;
  const { canvas, ctx } = makeCanvas(source.width * scale, source.height * scale);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function readPixels(canvas: HTMLCanvasElement): ImageData {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/** 사진을 읽어 알맞은 크기로 줄입니다. 옆으로 누운 사진은 브라우저가 바로 세워 줍니다. */
export async function loadPhoto(blob: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(
      1,
      PHOTO_SIZE / Math.max(img.naturalWidth, img.naturalHeight)
    );
    const { canvas, ctx } = makeCanvas(
      img.naturalWidth * scale,
      img.naturalHeight * scale
    );
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("사진을 만들지 못했습니다.")),
      "image/jpeg",
      JPEG_QUALITY
    );
  });
}

/** 사진에서 카드로 보이는 네모들을 그럴듯한 것부터 찾습니다. 없으면 빈 배열 */
export function detectShapes(photo: HTMLCanvasElement): Corners[] {
  const fine = shrink(photo, CORNER_FINE_SIZE);
  const shapes = findCardShapes(
    readPixels(shrink(fine, CORNER_WORK_SIZE)),
    readPixels(fine)
  );
  return shapes.map((corners) => {
    const cx = corners.reduce((sum, p) => sum + p.x, 0) / 4;
    const cy = corners.reduce((sum, p) => sum + p.y, 0) / 4;
    return corners.map((p) => ({
      x: p.x + (cx - p.x) * INSET * 2,
      y: p.y + (cy - p.y) * INSET * 2,
    })) as Corners;
  });
}

/** 네 모서리를 그대로 두고 자른 것과 같은지 */
export function isWholePhoto(corners: Corners): boolean {
  return corners.every(
    (p, i) =>
      Math.abs(p.x - FULL_CORNERS[i].x) < 0.001 &&
      Math.abs(p.y - FULL_CORNERS[i].y) < 0.001
  );
}

/** 찍은 사진이 아니라 화면을 저장한 그림처럼, 네모가 조금도 기울지 않았는지 */
export function isUpright([tl, tr, br, bl]: Corners): boolean {
  return [tl.y - tr.y, bl.y - br.y, tl.x - bl.x, tr.x - br.x].every(
    (gap) => Math.abs(gap) < 0.003
  );
}

export function areaOf(corners: Corners): number {
  return Math.abs(
    corners.reduce((sum, p, i) => {
      const next = corners[(i + 1) % 4];
      return sum + p.x * next.y - next.x * p.y;
    }, 0) / 2
  );
}

export function isUntouched(edit: CardPhotoEdit): boolean {
  return isWholePhoto(edit.corners) && !edit.color && edit.bright === 0;
}

function distance(a: Point, b: Point, w: number, h: number): number {
  return Math.hypot((a.x - b.x) * w, (a.y - b.y) * h);
}

/** 기울어진 네모를 반듯한 네모로 폅니다. (원근까지 바로잡음) */
export function straighten(
  source: ImageData,
  corners: Corners,
  outW: number,
  outH: number,
  target: ImageData
): void {
  const { data: src, width: w, height: h } = source;
  const [tl, tr, br, bl] = corners.map((p) => ({
    x: p.x * (w - 1),
    y: p.y * (h - 1),
  }));

  // 네모(0~1)의 점 (u, v)가 사진의 어디인지: 투영 변환의 여덟 계수
  const dx1 = tr.x - br.x;
  const dx2 = bl.x - br.x;
  const dx3 = tl.x - tr.x + br.x - bl.x;
  const dy1 = tr.y - br.y;
  const dy2 = bl.y - br.y;
  const dy3 = tl.y - tr.y + br.y - bl.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const k = (dx1 * dy3 - dx3 * dy1) / det;
  const a = tr.x - tl.x + g * tr.x;
  const b = bl.x - tl.x + k * bl.x;
  const d = tr.y - tl.y + g * tr.y;
  const e = bl.y - tl.y + k * bl.y;

  const out = target.data;
  for (let y = 0; y < outH; y++) {
    const v = (y + 0.5) / outH;
    for (let x = 0; x < outW; x++) {
      const u = (x + 0.5) / outW;
      const z = g * u + k * v + 1;
      const px = Math.min(w - 1.001, Math.max(0, (a * u + b * v + tl.x) / z));
      const py = Math.min(h - 1.001, Math.max(0, (d * u + e * v + tl.y) / z));
      const x0 = px | 0;
      const y0 = py | 0;
      const fx = px - x0;
      const fy = py - y0;
      const i = (y0 * w + x0) * 4;
      const below = i + w * 4;
      const o = (y * outW + x) * 4;
      for (let c = 0; c < 3; c++) {
        const top = src[i + c] + (src[i + 4 + c] - src[i + c]) * fx;
        const bottom =
          src[below + c] + (src[below + 4 + c] - src[below + c]) * fx;
        out[o + c] = top + (bottom - top) * fy;
      }
      out[o + 3] = 255;
    }
  }
}

/** 다듬은 결과를 그립니다. longest는 결과의 긴 변(px)이며, 미리보기는 작게 그립니다. */
export function renderCard(
  photo: HTMLCanvasElement,
  edit: CardPhotoEdit,
  longest = PHOTO_SIZE
): HTMLCanvasElement {
  const [tl, tr, br, bl] = edit.corners;
  const { width: pw, height: ph } = photo;
  const wide = (distance(tl, tr, pw, ph) + distance(bl, br, pw, ph)) / 2;
  const tall = (distance(tl, bl, pw, ph) + distance(tr, br, pw, ph)) / 2;
  const scale = Math.min(1, longest / Math.max(wide, tall));
  const { canvas, ctx } = makeCanvas(wide * scale, tall * scale);

  // 크게 줄일 때는 사진부터 줄여야 글씨가 깨지지 않습니다
  const source = shrink(photo, Math.max(pw, ph) * Math.min(1, scale * 1.25));
  let image: ImageData;
  if (isWholePhoto(edit.corners)) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (isUntouched(edit)) return canvas;
    image = readPixels(canvas);
  } else {
    image = ctx.createImageData(canvas.width, canvas.height);
    straighten(
      readPixels(source),
      edit.corners,
      canvas.width,
      canvas.height,
      image
    );
    ctx.putImageData(image, 0, 0);
  }

  if (edit.color || edit.bright !== 0) {
    const tone = edit.color
      ? measureTone(readPixels(shrink(canvas, TONE_SIZE)))
      : PLAIN_TONE;
    applyTone(image, tone, edit.bright);
    ctx.putImageData(image, 0, 0);
  }
  return canvas;
}
