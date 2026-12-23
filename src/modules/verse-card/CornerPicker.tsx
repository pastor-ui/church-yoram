"use client";

import React, { useRef, useState } from "react";
import type { Corners } from "./card-corners";
import { clamp, type Point } from "./card-view";

export interface CornerPickerProps {
  photoUrl: string;
  /** 사진의 세로/가로 비율 */
  ratio: number;
  corners: Corners;
  onChange: (corners: Corners) => void;
}

const NAMES = ["왼쪽 위", "오른쪽 위", "오른쪽 아래", "왼쪽 아래"];
/** 돋보기의 지름(px)과, 돋보기 속 사진의 너비(보이는 사진 대비) */
const LENS_SIZE = 116;
const LENS_ZOOM = 2.6;
const KEY_MOVES: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** 네 점이 안쪽으로 접히지 않은, 어느 정도 큰 네모인지 */
function isUsable(corners: Corners): boolean {
  return corners.every((p, i) => {
    const next = corners[(i + 1) % 4];
    const after = corners[(i + 2) % 4];
    const turn =
      (next.x - p.x) * (after.y - next.y) - (next.y - p.y) * (after.x - next.x);
    return turn > 0.01;
  });
}

/** 사진 위에서 카드의 네 모서리를 손가락으로 맞춥니다. */
export function CornerPicker({
  photoUrl,
  ratio,
  corners,
  onChange,
}: CornerPickerProps) {
  const drag = useRef<{ from: Point; corner: Point } | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(0);

  const move = (index: number, to: Point) => {
    const next = corners.map((p, i) =>
      i === index ? { x: clamp(to.x, 0, 1), y: clamp(to.y, 0, 1) } : p
    ) as Corners;
    if (isUsable(next)) onChange(next);
  };

  const locate = (e: React.PointerEvent): Point => {
    const box = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - box.left) / box.width,
      y: (e.clientY - box.top) / box.height,
    };
  };

  // 손가락에 모서리가 가려지지 않도록, 가까운 모서리를 잡아 움직인 만큼만 옮깁니다
  const handleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (active !== null) return;
    const at = locate(e);
    const far = (p: Point) =>
      Math.hypot(p.x - at.x, (p.y - at.y) * ratio);
    const nearest = corners.reduce(
      (best, p, i) => (far(p) < far(corners[best]) ? i : best),
      0
    );
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { from: at, corner: corners[nearest] };
    setWidth(e.currentTarget.getBoundingClientRect().width);
    setActive(nearest);
  };

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (active === null || !drag.current) return;
    const at = locate(e);
    const { from, corner } = drag.current;
    move(active, { x: corner.x + at.x - from.x, y: corner.y + at.y - from.y });
  };

  const handleUp = () => {
    drag.current = null;
    setActive(null);
  };

  const handleKey = (e: React.KeyboardEvent, index: number) => {
    const step = KEY_MOVES[e.key];
    if (!step) return;
    e.preventDefault();
    const p = corners[index];
    move(index, { x: p.x + step[0] * 0.004, y: p.y + step[1] * 0.004 });
  };

  const outline = corners
    .map((p) => `${p.x * 1000},${p.y * 1000 * ratio}`)
    .join(" L");
  const focus = active === null ? null : corners[active];

  return (
    <div
      className="relative mx-auto touch-none select-none"
      style={{
        aspectRatio: 1 / ratio,
        width: `min(100%, 44dvh * ${1 / ratio})`,
      }}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photoUrl}
        alt="찍은 사진"
        draggable={false}
        className="block w-full h-full rounded-[10px] pointer-events-none"
      />
      <svg
        viewBox={`0 0 1000 ${1000 * ratio}`}
        className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
        aria-hidden="true"
      >
        <path
          d={`M0,0 H1000 V${1000 * ratio} H0 Z M${outline} Z`}
          fillRule="evenodd"
          className="fill-ink/55"
        />
        <path
          d={`M${outline} Z`}
          fill="none"
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
          className="stroke-sun"
        />
      </svg>
      {corners.map((p, i) => (
        <button
          key={NAMES[i]}
          type="button"
          aria-label={`${NAMES[i]} 모서리`}
          onKeyDown={(e) => handleKey(e, i)}
          className={`absolute w-8 h-8 -ml-4 -mt-4 rounded-full border-4 border-white shadow-md ${
            active === i ? "bg-transparent" : "bg-sun"
          }`}
          style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
        />
      ))}
      {focus && (
        <div
          className={`absolute top-2 rounded-full border-4 border-white shadow-lg bg-ink bg-no-repeat pointer-events-none overflow-hidden ${
            focus.x < 0.5 ? "right-2" : "left-2"
          }`}
          style={{
            width: LENS_SIZE,
            height: LENS_SIZE,
            backgroundImage: `url(${photoUrl})`,
            backgroundOrigin: "border-box",
            backgroundSize: `${width * LENS_ZOOM}px ${width * ratio * LENS_ZOOM}px`,
            backgroundPosition: `${LENS_SIZE / 2 - focus.x * width * LENS_ZOOM}px ${LENS_SIZE / 2 - focus.y * width * ratio * LENS_ZOOM}px`,
          }}
          aria-hidden="true"
        >
          <span className="absolute left-1/2 top-0 h-full w-0.5 -ml-px bg-sun" />
          <span className="absolute top-1/2 left-0 w-full h-0.5 -mt-px bg-sun" />
        </div>
      )}
    </div>
  );
}
