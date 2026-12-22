import React from "react";
import { SheepShape } from "@/design-system";
import type { ReadingPlanDay } from "./reading-plan";

const START = [30, 288] as const;
/** 길을 이루는 곡선들: [조절점1, 조절점2, 끝점] */
const CURVES = [
  [110, 300, 340, 296, 345, 248],
  [350, 206, 60, 228, 55, 182],
  [50, 144, 330, 176, 322, 134],
  [318, 112, 298, 112, 298, 96],
] as const;

const ROAD_PATH = `M${START.join(" ")}${CURVES.map((c) => `C${c.join(" ")}`).join("")}`;

/** 길을 따라 걸은 거리(0~1)를 그림 위의 자리로 바꾸기 위한 점들 */
const ROAD_POINTS = (() => {
  const points = [{ x: START[0] as number, y: START[1] as number, at: 0 }];
  for (const [x1, y1, x2, y2, x3, y3] of CURVES) {
    const from = points[points.length - 1];
    for (let step = 1; step <= 40; step++) {
      const t = step / 40;
      const u = 1 - t;
      const mix = (a: number, b: number, c: number, d: number) =>
        u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
      const x = mix(from.x, x1, x2, x3);
      const y = mix(from.y, y1, y2, y3);
      const prev = points[points.length - 1];
      points.push({ x, y, at: prev.at + Math.hypot(x - prev.x, y - prev.y) });
    }
  }
  const length = points[points.length - 1].at;
  return points.map((p) => ({ ...p, at: p.at / length }));
})();

function pointAt(ratio: number) {
  return (
    ROAD_POINTS.find((p) => p.at >= ratio) ??
    ROAD_POINTS[ROAD_POINTS.length - 1]
  );
}

const MILESTONE_MONTHS = [3, 6, 9];

export interface ReadingRoadProps {
  title: string;
  readCount: number;
  totalCount: number;
  /** 있으면 3·6·9월까지 읽을 자리에 푯말을 세웁니다 */
  plan?: readonly ReadingPlanDay[];
}

/** 올해 읽은 만큼 양이 교회를 향해 걸어가는 길 */
export function ReadingRoad({
  title,
  readCount,
  totalCount,
  plan,
}: ReadingRoadProps) {
  const ratio = Math.min(1, readCount / totalCount);
  const sheep = pointAt(ratio);

  const milestones = plan
    ? MILESTONE_MONTHS.map((month) => {
        const planned = plan
          .filter((d) => d.month <= month)
          .reduce((sum, d) => sum + d.chapterKeys.length, 0);
        const at = planned / totalCount;
        return { month, passed: ratio >= at, ...pointAt(at) };
      })
    : [];

  return (
    <section aria-label={`${title} 진도`} className="relative overflow-hidden">
      <svg viewBox="0 0 390 318" aria-hidden="true" className="block w-full">
        <rect width="390" height="318" fill="var(--y-sky)" />
        <circle cx="352" cy="44" r="22" fill="var(--color-sun)" />
        <path
          d="M0 128C50 104 110 100 170 108S300 82 390 96V318H0Z"
          fill="var(--y-soft)"
        />
        <path
          d="M0 206C70 172 150 176 220 190S330 196 390 176V318H0Z"
          fill="var(--y-mid)"
          opacity=".55"
        />
        <path
          d="M0 270C80 244 160 254 230 264S340 270 390 250V318H0Z"
          fill="var(--y-mid)"
        />
        <g transform="translate(262 32)" fill="var(--color-leaf)">
          <path d="M10 66V32L36 12 62 32V66Z" fill="#fff" />
          <path
            d="M5 36L36 12 67 36"
            fill="none"
            stroke="var(--color-leaf)"
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <path d="M33.5-12H38.5V14H33.5ZM27-6H45V-1H27ZM27 66V52C27 42 45 42 45 52V66Z" />
        </g>
        <g fill="none" strokeLinecap="round">
          <path d={ROAD_PATH} stroke="var(--color-cream)" strokeWidth="24" />
          <path
            d={ROAD_PATH}
            stroke="#ffb800"
            strokeWidth="12"
            pathLength={100}
            strokeDasharray={`${ratio * 100} 300`}
          />
        </g>
        <g fill="var(--y-deep)">
          <path d="M196 122H199.5V136H196ZM24 230H28V246H24ZM366 196H370V212H366Z" />
          <ellipse cx="197.7" cy="112" rx="9" ry="14" />
          <ellipse cx="26" cy="219" rx="11" ry="17" />
          <ellipse cx="368" cy="184" rx="11" ry="18" />
        </g>
        {milestones.map((m) => (
          <g key={m.month} transform={`translate(${m.x} ${m.y})`}>
            <rect
              x="-21"
              y="-13"
              width="42"
              height="26"
              rx="13"
              fill={m.passed ? "var(--color-sun)" : "#fff"}
              stroke={m.passed ? "var(--color-sun)" : "var(--y-deep)"}
              strokeWidth="3"
            />
            <text
              y="5"
              textAnchor="middle"
              fontSize="14"
              fontWeight="700"
              fill="var(--color-ink)"
            >
              {m.month}월
            </text>
          </g>
        ))}
        <g transform={`translate(${sheep.x - 25} ${sheep.y - 39}) scale(.5)`}>
          <SheepShape />
        </g>
      </svg>

      <div className="absolute left-[18px] top-3.5">
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-[2rem] leading-tight font-bold tracking-tight">
          {(ratio * 100).toFixed(1)}%
        </p>
        <p className="text-sm font-semibold">
          {totalCount.toLocaleString()}장 중 {readCount.toLocaleString()}장
        </p>
      </div>
    </section>
  );
}
