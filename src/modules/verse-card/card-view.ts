/**
 * 말씀카드를 창(홈의 창, 배경화면) 안에 놓는 자리 계산.
 * 길이는 창 너비, 카드 안의 위치는 카드 너비·높이를 1로 보고 셉니다.
 */

export interface CardView {
  /** 창의 왼쪽 위 모서리가 카드의 어디인지. 카드가 창보다 작으면 음수입니다. */
  left: number;
  top: number;
  /** 카드 너비가 창 너비와 같을 때를 1로 본 배율 */
  zoom: number;
}

/** 카드의 자리와, 그 카드의 세로/가로 비율 */
export type PlacedCard = CardView & { ratio: number };

export interface Point {
  x: number;
  y: number;
}

const MAX_ZOOM = 4;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 카드가 창보다 크면 빈틈이 생기지 않게, 작으면 가운데에 오게 맞춥니다. */
export function clampView(
  view: CardView,
  ratio: number,
  frameRatio: number
): CardView {
  const zoom = clamp(view.zoom, Math.min(1, frameRatio / ratio), MAX_ZOOM);
  const fit = (start: number, visible: number) =>
    visible >= 1 ? (1 - visible) / 2 : clamp(start, 0, 1 - visible);
  return {
    zoom,
    left: fit(view.left, 1 / zoom),
    top: fit(view.top, frameRatio / (zoom * ratio)),
  };
}

/** from에 있던 카드의 점이 to로 따라오게 옮기고, 그 점을 중심으로 키우거나 줄입니다. */
export function moveView(
  view: CardView,
  ratio: number,
  frameRatio: number,
  { from, to, scale = 1 }: { from: Point; to: Point; scale?: number }
): CardView {
  const { zoom } = clampView(
    { ...view, zoom: view.zoom * scale },
    ratio,
    frameRatio
  );
  return clampView(
    {
      zoom,
      left: view.left + from.x / view.zoom - to.x / zoom,
      top: view.top + (from.y / view.zoom - to.y / zoom) / ratio,
    },
    ratio,
    frameRatio
  );
}
