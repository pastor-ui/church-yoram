# DESIGN_SYSTEM.md — 아침 햇살 크림 + 상큼 멀티 파스텔 디자인 규칙

> **필수 원칙**: 관리자 교적 앱(`church-admin`)의 사무적 슬레이트/진청록 분위기와 완전히 차별화된 **따뜻하고 상큼한 성도용 모바일 요람 디자인**을 유지하며, 모든 페이지와 `src/modules/*` 컴포넌트는 반드시 `src/design-system/`의 공통 컴포넌트와 토큰만 사용합니다.

---

## 1. 색상 팔레트 — Morning Sunshine Canvas + Multi-Pastel
| 영역 / 메뉴 | 파스텔 토큰 (`Card pastel="..."`) | 바탕 · 테두리 · 아이콘 포인트 |
|---|---|---|
| 전체 캔버스 (Morning Sunshine) | `#FFFDF7` | 상단 은은한 햇살 그라데이션(`from-amber-50/70 via-[#FFFDF7] to-[#FFFDF7]`), 데스크톱 바깥 배경 `#FBF6EC` |
| **올 한해의 말씀** (대표 카드 / `/verse`) | `sunshine` | `from-amber-50 via-orange-50/75 to-yellow-50/85 border-amber-200/60`, 메인 CTA 코랄-오렌지 그라데이션(`from-orange-500 to-rose-500`) |
| **교인 요람** (`/directory`) | `mint` | 리프 민트 `bg-emerald-50/85 border-emerald-200/50`, 흰 아이콘 박스 `text-emerald-600` |
| **성경읽기 체크** (`/bible`) | `sky` | 스카이 블루 `bg-sky-50/90 border-sky-200/55`, 흰 아이콘 박스 `text-sky-600` |
| **유튜브 채널** (홈 미디어) | `coral` | 피치 코랄 `bg-rose-50/80 border-rose-200/50`, 흰 아이콘 박스 `text-rose-500` |
| **이번주 주보** (`/bulletin`) | `lavender` | 소프트 라벤더 `bg-violet-50/85 border-violet-200/55`, 흰 아이콘 박스 `text-violet-600` |
| **실시간 기도요청** (`/prayer`) | `apricot` | 애프리콧 오렌지 `bg-orange-50/85 border-orange-200/55`, 흰 아이콘 박스 `text-orange-500` |
| **이번 달 생일 성도** (홈 생일) | `pink` | 블라썸 핑크 `bg-pink-50/80 border-pink-200/50`, 생일자 미니 칩 `bg-white/95 border-pink-200/60`, 날짜 `text-rose-500` |
| **소그룹 돌봄·출석체크** (`/group-care`) | `aqua` | 아쿠아 민트 `bg-cyan-50/80 border-cyan-200/55`, 흰 아이콘 박스 `text-cyan-600` |
| **홈페이지 · 헌금 계좌 · 앱 설정** | `white` / `cream` | 웜 화이트 `bg-white border-amber-100/90` + 파스텔 원형 아이콘 |
| **커스텀 외부 링크 카드** | `CUSTOM_CARD_PASTEL_CYCLE` | `mint → sky → lavender → apricot → pink → aqua → sunshine → coral` 자동 순환 |

---

## 2. 1단계 전면 상향된 2단 글자 크기 전역 모드
- **고정 `px` 깨알 폰트 금지**: 전 모듈에서 `text-[10px]`~`text-[12px]` 대신 `rem` 기반(`text-xs`, `text-sm`, `text-base`, `text-lg`)만 사용하여 배율 전환 시 모든 텍스트가 일괄 확대됩니다.
- **저장소**: `localStorage` 키 `yoram-font-scale` (`"normal"` | `"large"`).
- **2단계 배율 (`globals.css`)**:
  - **새 `기본 글씨` (`normal`, 최초 기본값)**: `html { font-size: 17.5px; }` (`109.375%`) — 본문 `17.5px`, 보조 설명·날짜 최소 `14.7px`, 카드 제목 `20px`.
  - **새 `더 큰 글씨` (`large`, 어르신 특대)**: `html[data-font-scale="large"] { font-size: 20px; }` (`125%`) — 본문 `20px`, 보조 설명 `16.8px`, 카드 제목 `22.8px`.
- **가독성 안전장치**: `tabular-nums` 숫자 정렬 고정, `word-break: keep-all`(`break-keep`) 적용, 360px 모바일 화면 가로 넘침 방지.

---

## 3. 단일 컴포넌트 규격 (`src/design-system/`)
- **Button**: 주요 `min-h-11 rounded-xl`, 보조 `min-h-9 rounded-xl`, 컴팩트 `min-h-8 rounded-lg`. 페이지 테마별 `tone`(`sunshine`, `mint`, `sky`, `coral`, `lavender`, `apricot`, `aqua`) 지원.
- **Card**: `rounded-2xl border shadow-xs p-4` (`slim` 옵션 `px-3.5 py-2.5`, `pastel` 테마 지원).
- **Badge**: 홈 카드에는 불필요한 `공개` 배지를 두지 않고, `인증`·`리더`만 은은한 반투명 화이트 알약(`tone="whiteSoft"`)으로 통일.
- **BottomSheet**: `#FFFDF7` 크림 바탕 하단 슬라이드업 시트(`max-w-[480px]`).

---

## 4. 공통 `AppShell` 레이아웃 규격
- **상단 고정 헤더 (`min-h-14`)**: 반투명 크림 글래스(`bg-[#FFFDF7]/90 backdrop-blur-md border-b border-amber-100/80`). 우측 상단에 슬림 알약 토글 버튼(**`가+ 더크게`** / **`가+ 더크게 ON`**) 고정.
- **카카오톡 인앱 브라우저 탈출 배너**: `KAKAOTALK` User-Agent 감지 시 외부 브라우저(크롬/사파리) 이동 안내 노출.
- **하단 고정 4칸 탭바 (`min-h-16` + `pb-safe`)**:
  - **`홈`**(코랄/오렌지) · **`교인요람`**(민트 그린) · **`성경체크`**(스카이 블루) · **`내정보`**(소프트 라벤더) 탭별 고유 활성 포인트 컬러 적용.
