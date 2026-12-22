/**
 * 스마트폰 9:19.5 비율(1170 × 2535) 배경화면 실시간 합성 유틸리티
 * - 상단 시계·날짜 영역(약 22%)에 자연스러운 배경 여백을 확보합니다.
 */

const WALLPAPER_WIDTH = 1170;
const WALLPAPER_HEIGHT = 2535;
const CLOCK_SAFE_RATIO = 0.22; // 상단 22% 시계·날짜 공간 확보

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

function sampleEdgeColors(img: HTMLImageElement): {
  topColor: string;
  bottomColor: string;
} {
  try {
    const probe = document.createElement("canvas");
    probe.width = 24;
    probe.height = 24;
    const pctx = probe.getContext("2d");
    if (!pctx) {
      return { topColor: "#f1f5f9", bottomColor: "#e2e8f0" };
    }
    pctx.drawImage(img, 0, 0, 24, 24);
    const topData = pctx.getImageData(0, 0, 24, 3).data;
    const bottomData = pctx.getImageData(0, 21, 24, 3).data;

    const avg = (data: Uint8ClampedArray) => {
      let r = 0;
      let g = 0;
      let b = 0;
      const count = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
      }
      // 너무 어둡거나 탁하지 않게 은은한 밝기 보정
      const sr = Math.round((r / count) * 0.85 + 245 * 0.15);
      const sg = Math.round((g / count) * 0.85 + 248 * 0.15);
      const sb = Math.round((b / count) * 0.85 + 250 * 0.15);
      return `rgb(${sr}, ${sg}, ${sb})`;
    };

    return {
      topColor: avg(topData),
      bottomColor: avg(bottomData),
    };
  } catch {
    return { topColor: "#f0fdfa", bottomColor: "#e2e8f0" };
  }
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

  // 1) 이미지 색감을 반영한 자연스러운 세로 그라데이션 배경
  const { topColor, bottomColor } = sampleEdgeColors(img);
  const bgGrad = ctx.createLinearGradient(0, 0, 0, WALLPAPER_HEIGHT);
  bgGrad.addColorStop(0, topColor);
  bgGrad.addColorStop(0.55, topColor);
  bgGrad.addColorStop(1, bottomColor);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, WALLPAPER_WIDTH, WALLPAPER_HEIGHT);

  // 상단 시계 영역이 깔끔히 읽히도록 미세한 소프트 베일 추가
  const topVeil = ctx.createLinearGradient(
    0,
    0,
    0,
    WALLPAPER_HEIGHT * (CLOCK_SAFE_RATIO + 0.08)
  );
  topVeil.addColorStop(0, "rgba(255, 255, 255, 0.28)");
  topVeil.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = topVeil;
  ctx.fillRect(
    0,
    0,
    WALLPAPER_WIDTH,
    WALLPAPER_HEIGHT * (CLOCK_SAFE_RATIO + 0.08)
  );

  // 2) 말씀카드 배치 영역 계산 (상단 22% 비우고 하단 7% 여백)
  const topSafeY = Math.round(WALLPAPER_HEIGHT * CLOCK_SAFE_RATIO);
  const bottomMargin = Math.round(WALLPAPER_HEIGHT * 0.07);
  const horizontalMargin = 72;

  const availW = WALLPAPER_WIDTH - horizontalMargin * 2;
  const availH = WALLPAPER_HEIGHT - topSafeY - bottomMargin;

  const scale = Math.min(availW / img.width, availH / img.height);
  const drawW = Math.round(img.width * scale);
  const drawH = Math.round(img.height * scale);
  const drawX = Math.round((WALLPAPER_WIDTH - drawW) / 2);
  const drawY = Math.round(topSafeY + (availH - drawH) * 0.35);

  // 3) 카드 그림자 & 라운드 클리핑 렌더링
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.16)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 18;
  drawRoundedRectPath(ctx, drawX, drawY, drawW, drawH, 42);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, drawX, drawY, drawW, drawH, 42);
  ctx.clip();
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();

  // 은은한 테두리 마감
  ctx.save();
  drawRoundedRectPath(ctx, drawX, drawY, drawW, drawH, 42);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
  ctx.lineWidth = 4;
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
