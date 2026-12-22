# PROJECT_MAP.md — 기능·역할별 모듈 구조 지도

> `src/app/` 라우트 파일은 서버 설정 전달 및 모듈 조합만 담당하는 얇은 껍데기로 유지하고, 모든 비즈니스 로직과 UI는 `src/design-system/`, `src/lib/`, `src/modules/`에 분리 배치합니다.

```text
church-yoram/
├─ PLAN.md                          # 전체 기획 · 3단 권한 분리 · 리뉴얼 기능 요약
├─ DESIGN_SYSTEM.md                 # 아침 햇살 크림 + 상큼 멀티 파스텔 디자인 규칙
├─ PROJECT_MAP.md                   # 폴더·모듈 구조 지도 (본 문서)
├─ README.md                        # 타 교회용 설치 · Vercel 원클릭 배포 · 라이선스 안내
├─ LICENSE                          # 비영리 교회 무료 사용 / 상업 재판매 금지 라이선스
├─ .env.example                     # 환경변수 템플릿 (실제 비밀키 제외)
├─ public/
│  ├─ manifest.json                 # PWA 홈 화면 설치 매니페스트 (#FFFDF7 크림 테마)
│  ├─ pdfjs/                        # pdfjs-dist 로컬 정적 자산 (pdf.worker.min.mjs · cmaps · standard_fonts)
│  └─ icons/                        # 범용 교회 앱 아이콘 (SVG / PNG 192·512)
└─ src/
   ├─ app/                          # Next.js App Router (얇은 라우트 진입점 + 서버 API)
   │  ├─ layout.tsx                 # 루트 레이아웃 (메타데이터 · FontScaleProvider · YoramAuthProvider)
   │  ├─ globals.css                # Tailwind v4 + 1단계 상향 rem 폰트(17.5px/20px) + 마키 애니메이션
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
   │     ├─ youtube/feed/route.ts   # 유튜브 무료 Atom RSS 프록시 (재생목록·채널·핸들 자동 판별, 30분 캐시)
   │     └─ bulletin/
   │        ├─ overlay/route.ts     # 주보 기본 바탕 이미지(templateOverlay) 동일 출처 안전 프록시 (CORS 차단 해제)
   │        └─ drive/
   │           ├─ route.ts          # Google Drive 주보 PDF + 다중 이미지 주간 묶음 조회
   │           └─ file/route.ts     # Google Drive 주보 파일 안전 검증(%PDF-) 및 버퍼 프록시
   │
   ├─ design-system/                # 전 페이지 공통 UI 규격 (아침 햇살 크림 + 멀티 파스텔)
   │  ├─ index.ts                   # 공통 export 진입점
   │  ├─ tokens.ts                  # 멀티 파스텔 테마(sunshine/mint/sky/coral/lavender/apricot/pink/aqua/cream)
   │  ├─ FontScaleContext.tsx       # [기본 글씨(17.5px) | 더 큰 글씨(20px)] 전역 상태 + localStorage 연동
   │  ├─ Button.tsx                 # 페이지별 파스텔 tone 지원 버튼 (min-h-11 / min-h-9 / min-h-8)
   │  ├─ Card.tsx                   # 기본 웜 화이트 + 파스텔 테마 카드 / 슬림 바 카드
   │  ├─ Badge.tsx                  # 멀티 파스텔 & 반투명 화이트 알약(whiteSoft) 배지
   │  ├─ BottomSheet.tsx            # 크림 바탕 모바일 엄지 친화 바텀시트/모달
   │  ├─ KakaoBrowserBanner.tsx     # 카카오톡 인앱 브라우저 감지 및 외부 브라우저 탈출 배너
   │  ├─ AppShell.tsx               # 크림 글래스 헤더(가+ 더크게 알약) + 4색 활성 하단 탭바
   │  ├─ LinkPending.tsx            # 링크를 누른 뒤 화면이 늦어질 때 보여 주는 회전 표시
   │  └─ IconRenderer.tsx           # yoram_cards.icon 문자열 → Lucide 아이콘 매핑
   │
   ├─ lib/                          # 공용 인프라 · DB · 인증 · 로컬 저장소
   │  ├─ types.ts                   # yoram_public_settings / splitMode·coverSheet·templateOverlay 메타 / 8개 RPC 타입
   │  ├─ supabase.ts                # Supabase anon 클라이언트 + 리더 전용 Auth 클라이언트
   │  ├─ yoram-config.ts            # DB 공개 설정·카드·주보 분할 메타·공지 배너 로드 (페이지용은 실패 시 직전 화면 유지)
   │  ├─ use-fresh-config.ts        # 미리 만든 화면을 보여 준 뒤 최신 설정으로 바꾸는 훅
   │  ├─ yoram-auth.ts              # 교인 간편 인증(yoram_verify_member / yoram_validate_session)
   │  └─ verse-idb.ts               # IndexedDB 기반 내 말씀카드 로컬 보관 (서버 용량 0MB)
   │
   └─ modules/                      # 기능·역할별 독립 모듈 (레고 블록 구조)
      ├─ auth/                      # 교인 간편 인증 컨텍스트 · 파스텔 인증 카드/시트 · 내 정보 수정요청 시트
      ├─ home/                      # 멀티 파스텔 8단 홈 + 스마트 공지 띠배너(NoticeBanner 마키+펼침)
      ├─ verse-card/                # 올 한해의 말씀 (햇살 앰버 테마 · QR 스캐너 · 9:19.5 배경화면 합성)
      ├─ media/                     # 유튜브 채널 (피치 코랄 테마 · RSS 최신 16:9 썸네일/제목/날짜 + 전체 목록)
      ├─ bulletin/                  # 주보 뷰어 (소프트 라벤더 · PDF 바탕 multiply 자동 합성 · 바탕 ON/OFF · 3면 책자순 6쪽 분할 · 핀치줌)
      ├─ offering-info/             # 헌금 계좌 안내 바텀시트 & 원클릭 계좌번호 복사
      ├─ settings/                  # 웜 크림 테마 · 인증 이름/직분/소그룹 표시 · 2단 글씨 · 홈 화면 설치 안내
      ├─ directory/                 # 리프 민트 요람(초성검색·6시간 캐시·목록/사진첩·가족칩) & 블라썸 핑크 생일 카드
      ├─ bible/                     # 스카이 블루 성경체크(1,189장·2027 1독표·시작전 미리보기·6×2월 그리드·완주 인증서)
      ├─ prayer/                    # 애프리콧 오렌지 실시간 기도요청 (담임목사님께만 / 목사님+리더)
      └─ group-care/                # 아쿠아 민트 리더·교역자 전용 출석체크 · 1줄 보고 · 소그룹 기도요청 확인
```
