/** 말씀카드를 이 휴대폰 화면 크기에 꽉 찬 배경화면 사진으로 만듭니다. (폰 안에서 처리) */

import type { CardView } from "./card-view";

const MIN_WIDTH = 1080;
const MAX_WIDTH = 1440;

/** 이 휴대폰 화면의 실제 점 개수 (늘 세로로 세운 모양) */
export function getScreenSize(): { width: number; height: number } {
  const short = Math.min(window.screen.width, window.screen.height);
  const long = Math.max(window.screen.width, window.screen.height);
  const width = Math.round(
    Math.min(
      MAX_WIDTH,
      Math.max(MIN_WIDTH, short * (window.devicePixelRatio || 1))
    )
  );
  // 펼친 폴드폰이나 태블릿에서도 휴대폰에 쓸 만한 긴 모양을 유지합니다
  return { width, height: Math.round(width * Math.max(16 / 9, long / short)) };
}

/** 카드를 아주 작게 그렸다가 늘려, 어느 브라우저에서나 같은 흐린 바탕을 만듭니다. */
function drawSoftBackground(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement
) {
  const { width, height } = ctx.canvas;
  const small = document.createElement("canvas");
  small.width = 9;
  small.height = 18;
  small.getContext("2d")?.drawImage(img, 0, 0, small.width, small.height);
  ctx.drawImage(small, 1, 1, 7, 16, 0, 0, width, height);
}

export async function composeWallpaper(
  imageBlob: Blob,
  view: CardView,
  { width, height }: { width: number; height: number }
): Promise<Blob> {
  const url = URL.createObjectURL(imageBlob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas unavailable");
    ctx.imageSmoothingQuality = "high";

    const cardWidth = width * view.zoom;
    const cardHeight = (cardWidth * img.naturalHeight) / img.naturalWidth;
    if (view.left < 0 || view.top < 0) drawSoftBackground(ctx, img);
    ctx.drawImage(
      img,
      -view.left * cardWidth,
      -view.top * cardHeight,
      cardWidth,
      cardHeight
    );

    return await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("사진을 만들지 못했습니다.")),
        "image/jpeg",
        0.95
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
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
