# PROJECT_MAP.md — 기능·역할별 모듈 구조 지도

> `src/app/` 라우트 파일은 서버 설정 전달 및 모듈 조합만 담당하는 얇은 껍데기로 유지하고, 모든 비즈니스 로직과 UI는 `src/design-system/`, `src/lib/`, `src/modules/`에 분리 배치합니다.

```text
church-yoram/
├─ PLAN.md                          # 전체 기획 · 3단 권한 분리 · 단계별 완료 현황
├─ DESIGN_SYSTEM.md                 # 전 페이지 통일 디자인 규칙
├─ PROJECT_MAP.md                   # 폴더·모듈 구조 지도 (본 문서)
├─ README.md                        # 타 교회용 설치 · Supabase/Drive 연결 · 배포 안내
├─ .env.example                     # 환경변수 템플릿 (실제 비밀키 제외)
├─ public/
│  ├─ manifest.json                 # PWA 홈 화면 설치 매니페스트
│  ├─ pdf.worker.min.mjs            # pdfjs-dist 로컬 워커 (외부 CDN 무의존)
│  └─ icons/                        # 범용 교회 앱 아이콘 (SVG / PNG 192·512)
└─ src/
   ├─ app/                          # Next.js App Router (얇은 라우트 진입점 + 서버 API)
   │  ├─ layout.tsx                 # 루트 레이아웃 (메타데이터 · FontScaleProvider · YoramAuthProvider)
   │  ├─ globals.css                # Tailwind v4 + 2단 글자크기 CSS 변수 + tabular-nums
   │  ├─ page.tsx                   # 홈 (/) → modules/home/HomeView
   │  ├─ verse/page.tsx             # 올 한해의 말씀 (/verse) → modules/verse-card/VerseCardView
   │  ├─ bulletin/page.tsx          # 이번주 주보 (/bulletin) → modules/bulletin/BulletinView
   │  ├─ directory/page.tsx         # 교인 요람 (/directory) → modules/directory/DirectoryView
   │  ├─ bible/page.tsx             # 성경읽기 체크 (/bible) → modules/bible/BibleCheckView
   │  ├─ prayer/page.tsx            # 실시간 기도요청 (/prayer) → modules/prayer/PrayerRequestView
   │  ├─ group-care/page.tsx        # 소그룹 돌봄·출석체크 (/group-care) → modules/group-care/GroupCareView
   │  ├─ settings/page.tsx          # 내정보 & 앱 설정 (/settings) → modules/settings/SettingsView
   │  └─ api/
   │     ├─ verse-qr/route.ts       # QR URL → SSRF 방어 + og:image/메인 이미지 추출·프록시
   │     └─ bulletin/drive/
   │        ├─ route.ts             # Google Drive 폴더 내 최신 주보 PDF/이미지 목록 조회
   │        └─ file/route.ts        # Google Drive 주보 파일 안전 스트림 프록시
   │
   ├─ design-system/                # 전 페이지 공통 UI 규격 (임의 스타일 금지)
   │  ├─ index.ts                   # 공통 export 진입점
   │  ├─ tokens.ts                  # 색상 · 간격 · 타이포그래피 상수
   │  ├─ FontScaleContext.tsx       # [기본 글씨 | 큰 글씨] 전역 상태 + localStorage 연동
   │  ├─ Button.tsx                 # 주요(h-11) / 보조(h-9) / 컴팩트(h-8) 버튼
   │  ├─ Card.tsx                   # 기본 카드 / 슬림 바 카드
   │  ├─ Badge.tsx                  # 파스텔 틴트 배지 5종
   │  ├─ BottomSheet.tsx            # 모바일 엄지 친화 바텀시트/모달
   │  ├─ KakaoBrowserBanner.tsx     # 카카오톡 인앱 브라우저 감지 및 외부 브라우저 탈출 배너
   │  ├─ AppShell.tsx               # 고정 헤더(h-14) + 탈출 배너 + 하단 4칸 탭바(h-16)
   │  └─ IconRenderer.tsx           # yoram_cards.icon 문자열 → Lucide 아이콘 매핑
   │
   ├─ lib/                          # 공용 인프라 · DB · 인증 · 로컬 저장소
   │  ├─ types.ts                   # yoram_public_settings / yoram_cards / yoram_bulletins / 8개 RPC 타입
   │  ├─ supabase.ts                # Supabase anon 클라이언트 + 리더 전용 Auth 클라이언트
   │  ├─ yoram-config.ts            # DB 공개 설정·카드·교회명 로드 + 범용 샘플 폴백
   │  ├─ yoram-auth.ts              # 교인 간편 인증(yoram_verify_member / yoram_validate_session)
   │  └─ verse-idb.ts               # IndexedDB 기반 내 말씀카드 로컬 보관 (서버 용량 0MB)
   │
   └─ modules/                      # 기능·역할별 독립 모듈 (레고 블록 구조)
      ├─ auth/                      # 교인 간편 인증 컨텍스트 · 인증 카드/바텀시트 · 내 정보 수정요청 시트
      ├─ home/                      # 레고형 카드박스 홈 (공지 띠배너 + 8단 배치 + 커스텀 카드)
      ├─ verse-card/                # 올 한해의 말씀 (QR 스캐너 + 갤러리 업로드 + 9:19.5 배경화면 합성)
      ├─ media/                     # 유튜브 채널 유연 배치 (auto / row / grid2)
      ├─ bulletin/                  # 주보 뷰어 (Drive/직접 업로드 + PDF 1페이지 분할 + 2면 반쪽 분할 + 핀치줌)
      ├─ offering-info/             # 헌금 계좌 안내 바텀시트 & 원클릭 계좌번호 복사
      ├─ settings/                  # 인증 상태 · 내 정보 수정요청 · 큰글씨 모드 · 홈 화면 설치 안내
      ├─ directory/                 # 교인 요람(초성검색·6시간 IndexedDB 캐시·목록/3:4 사진첩·가족칩) & 생일 3~4열 카드
      ├─ bible/                     # 성경 66권 1,189장 엔진 · 2027 1독 읽기표 · 밀린 말씀 · 완주 인증서 PNG
      ├─ prayer/                    # 실시간 기도요청 (담임목사님께만 / 목사님+리더) & 로컬 전송 내역
      └─ group-care/                # 리더·교역자 전용 Supabase Auth 로그인 · 주일 출석체크 · 1줄 보고 · 소그룹 기도요청 확인
```
