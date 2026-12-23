"use client";

import React, { useRef } from "react";
import { HERO_RATIO } from "./card-look";
import {
  clampView,
  moveView,
  type CardView,
  type PlacedCard,
  type Point,
} from "./card-view";

export interface VerseCardWindowProps {
  imageUrl: string | null;
  card?: Partial<PlacedCard>;
  /** 창의 세로/가로 비율 */
  frameRatio?: number;
  /** 있으면 한 손가락으로 움직이고, 두 손가락으로 키우거나 줄일 수 있습니다 */
  onMove?: (move: (view: CardView) => CardView) => void;
  className?: string;
  children?: React.ReactNode;
}

/** 손가락들의 가운데와 벌어진 거리 */
function measure(points: Point[]) {
  const [a, b = a] = points;
  return {
    center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    spread: Math.hypot(a.x - b.x, a.y - b.y),
  };
}

/** 말씀카드에서 정해 둔 자리를 보여 주는 창 */
export function VerseCardWindow({
  imageUrl,
  card,
  frameRatio = HERO_RATIO,
  onMove,
  className = "",
  children,
}: VerseCardWindowProps) {
  const fingers = useRef(new Map<number, Point>());

  const ratio = card?.ratio ?? 2;
  const view = clampView(
    { left: card?.left ?? 0, top: card?.top ?? 0.3, zoom: card?.zoom ?? 1 },
    ratio,
    frameRatio
  );
  const hasGap = view.left < 0 || view.top < 0;

  const locate = (e: React.PointerEvent<HTMLDivElement>): Point => {
    const box = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - box.left) / box.width,
      y: (e.clientY - box.top) / box.width,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (fingers.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, locate(e));
  };

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onMove || !fingers.current.has(e.pointerId)) return;
    const before = measure([...fingers.current.values()]);
    fingers.current.set(e.pointerId, locate(e));
    const after = measure([...fingers.current.values()]);
    onMove((current) =>
      moveView(current, ratio, frameRatio, {
        from: before.center,
        to: after.center,
        scale: before.spread > 0 ? after.spread / before.spread : 1,
      })
    );
  };

  const handleUp = (e: React.PointerEvent<HTMLDivElement>) => {
    fingers.current.delete(e.pointerId);
  };

  return (
    <div
      className={`relative w-full overflow-hidden bg-ground ${onMove ? "touch-none select-none" : ""} ${className}`}
      style={{ aspectRatio: 1 / frameRatio }}
      onPointerDown={onMove && handleDown}
      onPointerMove={onMove && handleMove}
      onPointerUp={onMove && handleUp}
      onPointerCancel={onMove && handleUp}
    >
      {imageUrl && hasGap && (
        // 카드를 줄여 생긴 빈자리는 같은 카드를 흐리게 깔아 채웁니다
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl pointer-events-none"
        />
      )}
      {imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt="내 말씀카드"
          draggable={false}
          className="absolute left-0 top-0 w-full h-auto max-w-none origin-top-left pointer-events-none"
          style={{
            transform: `scale(${view.zoom}) translate(${-view.left * 100}%, ${-view.top * 100}%)`,
          }}
        />
      )}
      {children}
    </div>
  );
}
