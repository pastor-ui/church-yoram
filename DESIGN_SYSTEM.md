# DESIGN_SYSTEM.md — 전 페이지 강제 통일 디자인 규칙

> **필수 원칙**: 모든 페이지와 `src/modules/*` 컴포넌트는 임의 색상, 임의 버튼 높이, 임의 헤더/하단바를 만들지 않고 반드시 `src/design-system/`의 공통 컴포넌트와 토큰만 사용합니다.

---

## 1. 색상 팔레트 (Warm White / Slate + Calm Teal)
`church-admin`의 차분한 시인성 테마와 결을 맞추며, 채도 높은 원색은 배제하고 은은한 파스텔 틴트(`-50`)만 허용합니다.

| 용도 | 토큰 / Tailwind 클래스 | 색상 값 |
|---|---|---|
| 앱 배경 (Surface) | `bg-slate-50` | `#F8FAFC` |
| 카드 배경 (Card) | `bg-white` | `#FFFFFF` |
| 카드 테두리 (Border) | `border-slate-200/80` | `rgba(226, 232, 240, 0.8)` |
| 메인 브랜드 (Primary) | `bg-teal-700` / `text-teal-700` | `#0F766E` |
| 메인 호버 (Primary Hover) | `hover:bg-teal-800` | `#115E59` |
| 메인 파스텔 틴트 (Soft) | `bg-teal-50` / `text-teal-800` | `#F0FDFA` / `#115E59` |
| 본문 기본 텍스트 | `text-slate-900` | `#0F172A` |
| 보조 설명 텍스트 | `text-slate-600` / `text-slate-500` | `#475569` / `#64748B` |
| 안내·경고 파스텔 | `bg-amber-50 text-amber-900 border-amber-200/80` | 은은한 앰버 틴트 |
| 미디어·유튜브 파스텔 | `bg-rose-50 text-rose-700 border-rose-200/70` | 은은한 로즈 틴트 |
| 교제·생일 파스텔 | `bg-sky-50 text-sky-700 border-sky-200/70` | 은은한 스카이 틴트 |

---

## 2. 2단 글자 크기 전역 모드 (`[기본 글씨 | 큰 글씨]`)
- **저장소**: `localStorage` 키 `yoram-font-scale` (`"normal"` | `"large"`).
- **적용 방식**: `<html>` 루트에 `data-font-scale="normal" | "large"` 속성과 CSS 변수(`--yoram-font-base`)를 즉시 반영.
  - **기본 글씨 (`normal`)**: `html { font-size: 16px; }`
  - **큰 글씨 (`large`)**: `html[data-font-scale="large"] { font-size: 19px; }` (어르신 성도도 한눈에 읽히는 약 1.19배 확대)
- **숫자 가독성**: 모든 숫자·날짜·계좌번호·페이지 번호에 `tabular-nums` 고정 (`font-variant-numeric: tabular-nums`).
- **줄바꿈 안전장치**: 모바일 360px~430px 환경에서 버튼·탭바·배지의 텍스트가 세로로 꺾이지 않도록 `whitespace-nowrap` 및 적절한 최소 너비(`min-w-0`) 관리.

---

## 3. 단일 컴포넌트 규격 (`src/design-system/`)
| 컴포넌트 | 규격 | 비고 |
|---|---|---|
| **Button (`primary` / `md`)** | `h-11 rounded-xl px-4 text-sm font-semibold` | 주요 액션 (터치 영역 44px 이상) |
| **Button (`secondary` / `sm`)** | `h-9 rounded-lg px-3 text-xs font-semibold` | 보조 액션 |
| **Button (`compact` / `xs`)** | `h-8 rounded-lg px-2.5 text-xs font-medium` | 헤더 토글·배너·복사 버튼 |
| **Card** | `rounded-2xl bg-white border border-slate-200/80 shadow-xs p-4` | 기본 정보 카드 (`interactive` 옵션 지원) |
| **SlimCard (7~8단 바)** | `rounded-2xl bg-white border border-slate-200/80 shadow-xs px-3.5 py-2.5` | 기존 카드 절반 높이의 슬림 바 |
| **BottomSheet / Modal** | 하단 고정 슬라이드업 시트 (`max-w-[480px] mx-auto rounded-t-3xl`), 상단 핸들 바 + 우측 닫기 버튼 + 백드롭 탭 닫기 | 엄지로 닫기 편한 모바일 표준 |
| **Badge** | `inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap` | `teal`, `slate`, `amber`, `rose`, `sky` 5종 틴트 |

---

## 4. 공통 `AppShell` 레이아웃 규격 (전 페이지 100% 고정)
- **모바일 중앙 컨테이너**: `max-w-[480px] mx-auto min-h-dvh bg-slate-50 shadow-sm` (데스크톱에서 봐도 스마트폰 비율 유지).
- **상단 고정 헤더 (`h-14`, `sticky top-0 z-30`)**:
  - **홈 화면**: 좌측 교회명(`church_settings` 또는 `NEXT_PUBLIC_CHURCH_NAME`) + 우측 `[큰글씨]` 토글 버튼.
  - **서브 페이지**: 좌측 `[← 뒤로]` 버튼 + 페이지 제목 + 우측 `[큰글씨]` 토글 버튼.
- **카카오톡 인앱 브라우저 탈출 배너 (`KakaoBrowserBanner`)**:
  - `User-Agent`에 `KAKAOTALK`이 포함되면 헤더 바로 아래에 자동 노출(닫기 가능).
  - 안내 문구: *"말씀카드 보관과 QR 스캔을 위해 외부 브라우저(크롬/사파리)로 열어 주세요"*
  - 액션: 안드로이드 `intent://` 외부 브라우저 원클릭 실행 + iOS 사파리 열기 안내 모달.
- **하단 고정 4칸 탭바 (`h-16` + `pb-[env(safe-area-inset-bottom)]`, `fixed bottom-0 z-30`)**:
  - 순서 고정: **`홈` (`/`) · `교인요람` (`/directory`) · `성경체크` (`/bible`) · `내정보` (`/settings`)**
  - 활성 상태: `text-teal-700 font-bold` + 상단 미세 인디케이터, 비활성 상태: `text-slate-500`.
