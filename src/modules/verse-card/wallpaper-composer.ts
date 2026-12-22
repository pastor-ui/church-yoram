/**
 * 스마트폰 9:19.5 비율(1170 × 2535) 배경화면 실시간 합성 유틸리티
 * - 상단 시계·날짜 영역(약 21~22%)을 비워 말씀이 시계에 가리지 않게 배치합니다.
 * - 카드 가장자리에서 추출한 색상 그라데이션 + 부드러운 블러 톤으로 상하좌우 여백을 채워
 *   길쭉한 책갈피 비율 말씀카드도 자연스러운 일체감의 잠금화면 배경으로 합성합니다.
 */

const WALLPAPER_WIDTH = 1170;
const WALLPAPER_HEIGHT = 2535;
const CLOCK_SAFE_RATIO = 0.215; // 상단 약 21.5% 시계·날짜 공간 확보

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("말씀카드 이미지를 읽지 못했습니다."));
    };
    img.src = url;
  });
}

function averagePixels(data: Uint8ClampedArray): RgbColor {
  let r = 0;
  let g = 0;
  let b = 0;
  const count = Math.max(1, data.length / 4);
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  return {
    r: Math.round(r / count),
    g: Math.round(g / count),
    b: Math.round(b / count),
  };
}

function softenColor(c: RgbColor, mixWhite = 0.08): RgbColor {
  return {
    r: Math.round(c.r * (1 - mixWhite) + 250 * mixWhite),
    g: Math.round(c.g * (1 - mixWhite) + 248 * mixWhite),
    b: Math.round(c.b * (1 - mixWhite) + 244 * mixWhite),
  };
}

function toCssRgb(c: RgbColor): string {
  return `rgb(${c.r}, ${c.g}, ${c.b})`;
}

function getLuminance(c: RgbColor): number {
  return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
}

function sampleEdgePalette(img: HTMLImageElement): {
  top: RgbColor;
  mid: RgbColor;
  bottom: RgbColor;
} {
  const fallback: RgbColor = { r: 248, g: 244, b: 236 };
  try {
    const size = 32;
    const probe = document.createElement("canvas");
    probe.width = size;
    probe.height = size;
    const pctx = probe.getContext("2d");
    if (!pctx) {
      return { top: fallback, mid: fallback, bottom: fallback };
    }
    pctx.drawImage(img, 0, 0, size, size);

    const topAvg = averagePixels(pctx.getImageData(0, 0, size, 3).data);
    const bottomAvg = averagePixels(
      pctx.getImageData(0, size - 3, size, 3).data
    );
    const leftAvg = averagePixels(pctx.getImageData(0, 4, 3, size - 8).data);
    const rightAvg = averagePixels(
      pctx.getImageData(size - 3, 4, 3, size - 8).data
    );

    const sideMid: RgbColor = {
      r: Math.round((leftAvg.r + rightAvg.r) / 2),
      g: Math.round((leftAvg.g + rightAvg.g) / 2),
      b: Math.round((leftAvg.b + rightAvg.b) / 2),
    };

    return {
      top: softenColor(topAvg, 0.08),
      mid: softenColor(sideMid, 0.1),
      bottom: softenColor(bottomAvg, 0.08),
    };
  } catch {
    return { top: fallback, mid: fallback, bottom: fallback };
  }
}

/**
 * 모든 모바일 브라우저(iOS Safari 포함)에서 동일하게 작동하는 저해상도 앰비언트 블러 배경 생성
 */
function createSoftAmbientCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const small = document.createElement("canvas");
  small.width = 18;
  small.height = 38;
  const sctx = small.getContext("2d");
  if (sctx) {
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    // 가장자리 톤을 부드럽게 펼치도록 중앙부를 살짝 확대 크롭
    const cropMarginX = img.width * 0.05;
    const cropMarginY = img.height * 0.05;
    sctx.drawImage(
      img,
      cropMarginX,
      cropMarginY,
      Math.max(1, img.width - cropMarginX * 2),
      Math.max(1, img.height - cropMarginY * 2),
      0,
      0,
      small.width,
      small.height
    );
  }
  return small;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export async function composeWallpaperPng(imageBlob: Blob): Promise<Blob> {
  const img = await loadImageFromBlob(imageBlob);
  const canvas = document.createElement("canvas");
  canvas.width = WALLPAPER_WIDTH;
  canvas.height = WALLPAPER_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("배경화면 합성을 위한 캔버스를 초기화하지 못했습니다.");
  }

  // 1) 카드 가장자리 4면에서 추출한 색상으로 자연스러운 그라데이션 바탕 채우기
  const palette = sampleEdgePalette(img);
  const bgGrad = ctx.createLinearGradient(0, 0, 0, WALLPAPER_HEIGHT);
  bgGrad.addColorStop(0, toCssRgb(palette.top));
  bgGrad.addColorStop(0.5, toCssRgb(palette.mid));
  bgGrad.addColorStop(1, toCssRgb(palette.bottom));
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, WALLPAPER_WIDTH, WALLPAPER_HEIGHT);

  // 2) 카드 고유의 질감과 색조가 여백으로 자연스럽게 번지도록 소프트 블러 레이어 합성
  const ambient = createSoftAmbientCanvas(img);
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(ambient, -40, -40, WALLPAPER_WIDTH + 80, WALLPAPER_HEIGHT + 80);
  ctx.restore();

  // 3) 상단 시계·날짜 영역(약 21.5%)이 부드럽게 읽히도록 명도에 맞춘 은은한 베일 적용
  const isLightTop = getLuminance(palette.top) >= 0.52;
  const topVeilHeight = WALLPAPER_HEIGHT * (CLOCK_SAFE_RATIO + 0.08);
  const topVeil = ctx.createLinearGradient(0, 0, 0, topVeilHeight);
  topVeil.addColorStop(
    0,
    isLightTop ? "rgba(255, 255, 255, 0.22)" : "rgba(15, 23, 42, 0.2)"
  );
  topVeil.addColorStop(
    1,
    isLightTop ? "rgba(255, 255, 255, 0)" : "rgba(15, 23, 42, 0)"
  );
  ctx.fillStyle = topVeil;
  ctx.fillRect(0, 0, WALLPAPER_WIDTH, topVeilHeight);

  // 4) 말씀카드 배치 영역 계산 (상단 시계 영역 비우고 하단 5.5% 여백, 길쭉한 책갈피 비율도 잘림 없이 배치)
  const topSafeY = Math.round(WALLPAPER_HEIGHT * CLOCK_SAFE_RATIO);
  const bottomMargin = Math.round(WALLPAPER_HEIGHT * 0.055);
  const horizontalMargin = 64;

  const availW = WALLPAPER_WIDTH - horizontalMargin * 2;
  const availH = WALLPAPER_HEIGHT - topSafeY - bottomMargin;

  const scale = Math.min(availW / img.width, availH / img.height);
  const drawW = Math.round(img.width * scale);
  const drawH = Math.round(img.height * scale);
  const drawX = Math.round((WALLPAPER_WIDTH - drawW) / 2);
  const drawY = Math.round(topSafeY + (availH - drawH) * 0.45);
  const cardRadius = 36;

  // 5) 은은한 그림자 & 라운드 클리핑으로 카드 원본 선명하게 합성
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 16;
  drawRoundedRectPath(ctx, drawX, drawY, drawW, drawH, cardRadius);
  ctx.fillStyle = toCssRgb(palette.mid);
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, drawX, drawY, drawW, drawH, cardRadius);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();

  // 카드 외곽 미세 하이라이트 테두리
  ctx.save();
  drawRoundedRectPath(ctx, drawX, drawY, drawW, drawH, cardRadius);
  ctx.strokeStyle = isLightTop
    ? "rgba(255, 255, 255, 0.55)"
    : "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("PNG 파일 생성에 실패했습니다."));
      },
      "image/png",
      1.0
    );
  });
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
