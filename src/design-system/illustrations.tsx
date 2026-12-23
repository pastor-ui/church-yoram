import React from "react";

/**
 * 화면에 쓰는 그림 모음. 글자가 없는 장식이라 모두 aria-hidden 입니다.
 * 말씀카드 색을 따르는 부분은 var(--y-*), 늘 같은 색은 var(--color-*) 를 씁니다.
 */

interface ArtProps {
  className?: string;
}

function Art({
  viewBox,
  className,
  stretch = false,
  children,
}: ArtProps & {
  viewBox: string;
  stretch?: boolean;
  children: React.ReactNode;
}) {
  return (
    <svg
      viewBox={viewBox}
      aria-hidden="true"
      className={className}
      preserveAspectRatio={stretch ? "none" : undefined}
    >
      {children}
    </svg>
  );
}

/** 사진 아래를 덮는 두 겹 언덕 */
export function Hills({ className = "" }: ArtProps) {
  return (
    <Art viewBox="0 0 390 56" stretch className={`w-full ${className}`}>
      <path
        d="M0 30C60 4 128 8 196 26S330 40 390 14V57H0Z"
        fill="var(--y-soft)"
      />
      <path
        d="M0 44C70 22 140 30 206 42S340 52 390 32V57H0Z"
        fill="var(--y-ground)"
      />
    </Art>
  );
}

/** 색 띠의 위쪽 물결. 띠마다 따로 있어서 메뉴를 꺼도 모양이 깨지지 않습니다. */
export function WaveTop({
  className = "",
  backColor,
}: ArtProps & { backColor?: string }) {
  return (
    <Art viewBox="0 0 390 40" stretch className={`w-full h-10 ${className}`}>
      {backColor && (
        <path
          d="M0 14C52 0 96 2 146 12S246 24 296 14 362 4 390 10V41H0Z"
          fill={backColor}
        />
      )}
      <path
        d="M0 30C52 14 96 16 146 26S246 38 296 28 362 18 390 24V41H0Z"
        fill="currentColor"
      />
    </Art>
  );
}

/** 머리글 아래쪽 물결 */
export function HeaderWave({ className = "" }: ArtProps) {
  return (
    <Art viewBox="0 0 390 34" stretch className={`w-full ${className}`}>
      <path d="M0 0H390V8C330 26 262 24 196 14S60 2 0 16Z" fill="var(--y-mid)" />
      <path d="M0 0H390V2C330 18 262 16 196 8S60 -2 0 8Z" fill="var(--y-deep)" />
    </Art>
  );
}

/** 말씀카드가 없을 때의 첫 풍경: 언덕 사이로 난 새 길 */
export function NewRoadScene({ className }: ArtProps) {
  return (
    <svg
      viewBox="0 0 390 430"
      aria-hidden="true"
      preserveAspectRatio="xMidYMax slice"
      className={className}
    >
      <rect width="390" height="430" fill="var(--y-sky)" />
      <circle cx="306" cy="238" r="40" fill="var(--color-sun)" />
      <path
        d="M0 262C44 236 82 232 124 248S206 274 262 248 344 224 390 242V430H0Z"
        fill="var(--y-soft)"
        opacity=".7"
      />
      <path
        d="M0 300C60 272 112 278 166 294S290 300 390 272V430H0Z"
        fill="var(--y-soft)"
      />
      <path
        d="M0 344C70 324 128 332 196 330S330 306 390 312V430H0Z"
        fill="var(--y-mid)"
      />
      <path
        d="M288 285C308 292 332 298 328 311 322 328 236 328 200 347 162 368 156 390 164 410 168 420 174 426 176 432L222 432C220 420 206 412 206 398 206 376 228 362 264 351 306 338 346 326 344 308 342 293 310 288 289 284Z"
        fill="var(--color-cream)"
      />
      <g fill="var(--y-deep)">
        <rect x="55" y="362" width="4" height="20" />
        <ellipse cx="57" cy="348" rx="13" ry="21" />
        <rect x="81" y="374" width="4" height="16" />
        <ellipse cx="83" cy="363" rx="10" ry="16" />
      </g>
      <path
        d="M0 418C70 402 140 406 206 418S340 426 390 408V431H0Z"
        fill="var(--y-ground)"
      />
    </svg>
  );
}

export function PeopleArt({ className }: ArtProps) {
  return (
    <Art viewBox="0 0 134 76" className={className}>
      <circle cx="30" cy="30" r="13" fill="var(--color-sun)" />
      <path d="M8 76C8 56 17 47 30 47S52 56 52 76Z" fill="var(--color-sun)" />
      <circle cx="104" cy="30" r="13" fill="var(--color-water-light)" />
      <path
        d="M82 76C82 56 91 47 104 47S126 56 126 76Z"
        fill="var(--color-water-light)"
      />
      <circle cx="67" cy="20" r="16" fill="var(--color-leaf)" />
      <path d="M40 76C40 52 51 40 67 40S94 52 94 76Z" fill="var(--color-leaf)" />
    </Art>
  );
}

export function BulletinArt({ className }: ArtProps) {
  return (
    <Art viewBox="0 0 60 68" className={className}>
      <path d="M4 8L30 2V62L4 66Z" fill="#A3D0C6" />
      <path d="M30 2L56 8V66L30 62Z" fill="var(--color-leaf)" />
      <path d="M41 18H46V44H41ZM36 25H51V30H36Z" fill="#fff" />
      <path
        d="M10 20L24 17M10 29L24 27M10 38L24 36M10 47L20 46"
        stroke="#2A7D6E"
        strokeWidth="2.5"
      />
    </Art>
  );
}

export function PrayerArt({ className }: ArtProps) {
  return (
    <Art viewBox="0 0 64 68" className={className}>
      <path d="M4 22L32 4 60 22V62H4Z" fill="#E8664A" />
      <path d="M12 12H52V44H12Z" fill="var(--color-cream)" />
      <path
        d="M29.5 16H34.5V38H29.5ZM23 21.5H41V26.5H23Z"
        fill="var(--color-leaf)"
      />
      <path d="M4 24L32 46 60 24V64H4Z" fill="#F08A70" />
    </Art>
  );
}

export function CakeArt({ className }: ArtProps) {
  return (
    <Art viewBox="0 0 56 60" className={className}>
      <path
        d="M28 2C33 9 32 14 28 15 24 14 23 9 28 2Z"
        fill="var(--color-sun)"
      />
      <rect
        x="26"
        y="16"
        width="4"
        height="12"
        fill="var(--color-water-light)"
      />
      <rect x="8" y="28" width="40" height="28" rx="6" fill="#E8664A" />
      <path
        d="M8 34C8 28 12 28 14 28H42C44 28 48 28 48 34 48 42 41 42 41 36 41 44 32 44 32 36 32 46 22 46 22 36 22 44 14 44 14 36 14 42 8 42 8 34Z"
        fill="#fff"
      />
      <rect
        x="2"
        y="54"
        width="52"
        height="5"
        rx="2.5"
        fill="var(--color-ink)"
      />
    </Art>
  );
}

/** 양 한 마리. 다른 그림(<svg>) 안에 넣을 수 있도록 도형만 돌려줍니다. */
export function SheepShape() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M22 62V77M33 65V78M49 65V78M59 61V77"
        stroke="#8a6248"
        strokeWidth="6"
      />
      {/* 몸통 털과 곱슬 */}
      <path
        d="M66.5 48.7A5.9 5.9 0 0 1 59.4 57.9A7.2 7.2 0 0 1 46.1 63A7.8 7.8 0 0 1 30.9 62.4A7 7 0 0 1 18.6 56.3A5.7 5.7 0 0 1 13.1 46.6A5.4 5.4 0 0 1 16.1 36.4A6.6 6.6 0 0 1 26.7 28.9A7.7 7.7 0 0 1 41.5 26.5A7.5 7.5 0 0 1 55.9 30A6.3 6.3 0 0 1 65.2 38.3A5.3 5.3 0 0 1 66.5 48.7Z"
        fill="#fff"
      />
      <path
        d="M22 40a5.5 5.5 0 0 1 10 2M36 52a5.5 5.5 0 0 1 10 2M40 34a5.5 5.5 0 0 1 10 2M20 55a5 5 0 0 1 9 1.5"
        fill="none"
        stroke="#d9d2c4"
        strokeWidth="2.4"
      />
      {/* 귀, 얼굴, 머리털 */}
      <path
        d="M65 30C56 27 52 32 53 36 58 40 64 38 67 35ZM87 30C96 27 100 32 99 36 94 40 88 38 85 35Z"
        fill="#e3b08c"
      />
      <path
        d="M76 21C86 21 88 29 87 38 86 48 82 54 76 54S66 48 65 38C64 29 66 21 76 21Z"
        fill="#f7d3b5"
      />
      <path
        d="M86 23A3 3 0 0 1 81.4 26.7A4.4 4.4 0 0 1 72.8 27.2A3.5 3.5 0 0 1 66.6 24.2A2.2 2.2 0 0 1 67.5 19.9A3.9 3.9 0 0 1 74.8 17.5A4.3 4.3 0 0 1 83 18.9A2.6 2.6 0 0 1 86 23Z"
        fill="#fff"
      />
      {/* 눈, 볼, 코와 입 */}
      <g fill="var(--color-ink)">
        <circle cx="71" cy="36" r="2.3" />
        <circle cx="81" cy="36" r="2.3" />
      </g>
      <g fill="#f2a58e">
        <circle cx="68.5" cy="42" r="2.6" />
        <circle cx="83.5" cy="42" r="2.6" />
      </g>
      <path d="M73.5 43.5H78.5L76 46.3Z" fill="#b06a4e" />
      <path
        d="M76 46V48.5Q74.5 50.5 72.8 48.5M76 48.5Q77.5 50.5 79.2 48.5"
        fill="none"
        stroke="#b06a4e"
        strokeWidth="1.3"
      />
    </g>
  );
}

export function SheepArt({ className }: ArtProps) {
  return (
    <Art viewBox="8 12 94 70" className={className}>
      <SheepShape />
    </Art>
  );
}

export function HouseArt({ className }: ArtProps) {
  return (
    <Art viewBox="0 0 40 36" className={className}>
      <path d="M4 36V16L20 5 36 16V36Z" fill="#A3D0C6" />
      <path
        d="M2 18L20 5 38 18"
        fill="none"
        stroke="var(--color-leaf)"
        strokeWidth="3.5"
      />
      <path d="M16 36V27C16 21 24 21 24 27V36Z" fill="var(--color-leaf)" />
    </Art>
  );
}

export function AccountArt({ className }: ArtProps) {
  return (
    <Art viewBox="0 0 40 36" className={className}>
      <rect
        x="2"
        y="7"
        width="36"
        height="26"
        rx="5"
        fill="var(--color-sun)"
      />
      <path d="M2 13H38V19H2Z" fill="var(--color-sun-deep)" />
      <rect
        x="7"
        y="24"
        width="12"
        height="4"
        rx="2"
        fill="var(--color-sun-deep)"
      />
    </Art>
  );
}

export function SettingsArt({ className }: ArtProps) {
  return (
    <Art viewBox="0 0 40 36" className={className}>
      <g
        fill="none"
        stroke="var(--color-water-light)"
        strokeWidth="3.6"
        strokeLinecap="round"
      >
        <path d="M5 11H20M32 11H35M5 26H8M20 26H35" />
        <circle cx="26" cy="11" r="5" />
        <circle cx="14" cy="26" r="5" />
      </g>
    </Art>
  );
}

/** 교회 이름 앞의 표지 (public/icons/icon.svg 와 같은 모양) */
export function ChurchMark({ className }: ArtProps) {
  return (
    <Art viewBox="0 0 512 512" className={className}>
      <rect width="512" height="512" rx="120" fill="#fff" />
      <g
        fill="none"
        stroke="var(--color-leaf)"
        strokeWidth="30"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M256 96V184M222 132H290M120 264L256 172 392 264" />
        <path d="M156 244V392C156 403 165 412 176 412H336C347 412 356 403 356 392V244" />
        <path d="M224 412V334C224 316 238 302 256 302S288 316 288 334V412" />
      </g>
    </Art>
  );
}
