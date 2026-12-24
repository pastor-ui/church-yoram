# PROJECT_MAP.md — 기능·역할별 모듈 구조 지도

> `src/app/` 라우트 파일은 서버 설정 전달 및 모듈 조합만 담당하는 얇은 껍데기로 유지하고, 모든 비즈니스 로직과 UI는 `src/design-system/`, `src/lib/`, `src/modules/`에 분리 배치합니다.

```text
church-yoram/
├─ PLAN.md                          # 전체 기획 · 3단 권한 분리 · 리뉴얼 기능 요약
├─ DESIGN_SYSTEM.md                 # 디자인 규칙 (말씀카드 색 · 글씨 · 컴포넌트)
├─ PROJECT_MAP.md                   # 폴더·모듈 구조 지도 (본 문서)
├─ scripts/update-from-upstream.sh  # 새 버전 반영 (자동으로 받기를 켠 교회의 GitHub 가 실행. 켜는 단추는 교적 앱에 있음)
├─ docs/install/                    # 안내서(README)에 쓰는 설치 화면 그림
├─ README.md                        # 타 교회용 설치 · Vercel 원클릭 배포 · 라이선스 안내
├─ LICENSE                          # 비영리 교회 무료 사용 / 상업 재판매 금지 라이선스
├─ .env.example                     # 환경변수 템플릿 (실제 비밀키 제외)
├─ public/
│  ├─ manifest.json                 # PWA 홈 화면 설치 매니페스트
│  ├─ pdfjs/                        # pdfjs-dist 로컬 정적 자산 (pdf.worker.min.mjs · cmaps · standard_fonts)
│  ├─ cards/                        # 준비된 말씀카드 8장 (small/은 고르는 화면용)
│  ├─ demo/                         # 체험용 주보 그림
│  └─ icons/                        # 범용 교회 앱 아이콘 (SVG / PNG 192·512)
└─ src/
   ├─ app/                          # Next.js App Router (얇은 라우트 진입점 + 서버 API)
   │  ├─ layout.tsx                 # 루트 레이아웃 (메타데이터 · 글꼴 · 첫 화면 전에 글씨 크기와 카드 색 적용)
   │  ├─ globals.css                # 색 이름 · 말씀카드 색 계산 · rem 글씨(17.5px/20px) · 공지 흐름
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
   ├─ design-system/                # 전 페이지 공통 UI 규격 (DESIGN_SYSTEM.md)
   │  ├─ index.ts                   # 공통 export 진입점
   │  ├─ card-theme.ts              # 말씀카드 색(색상 · 진하기)을 화면에 입히고 기억
   │  ├─ illustrations.tsx          # 언덕 · 길 · 물결 · 양 · 메뉴 그림
   │  ├─ FontScaleContext.tsx       # [기본(17.5px) | 크게(20px)] 전역 상태 + localStorage 연동
   │  ├─ AppShell.tsx               # 머리글(가+ 크게) + 하단 메뉴 4칸
   │  ├─ Card.tsx · Button.tsx · Badge.tsx
   │  ├─ BottomSheet.tsx            # 아래에서 올라오는 창
   │  ├─ Toast.tsx                  # 하단 메뉴 위에 잠깐 뜨는 안내
   │  ├─ KakaoBrowserBanner.tsx     # 카카오톡 인앱 브라우저 감지 및 외부 브라우저 탈출 배너
   │  ├─ LinkPending.tsx            # 링크를 누른 뒤 화면이 늦어질 때 보여 주는 회전 표시
   │  └─ IconRenderer.tsx           # yoram_cards.icon 문자열 → Lucide 아이콘 매핑
   │
   ├─ lib/                          # 공용 인프라 · DB · 인증 · 로컬 저장소
   │  ├─ types.ts                   # yoram_public_settings / splitMode·coverSheet·templateOverlay 메타 / 9개 RPC 타입
   │  ├─ supabase.ts                # Supabase anon 클라이언트 + 리더 전용 Auth 클라이언트
   │  ├─ yoram-config.ts            # DB 공개 설정·카드·주보 분할 메타·공지 배너 로드 (페이지용은 실패 시 직전 화면 유지)
   │  ├─ use-fresh-config.ts        # 미리 만든 화면을 보여 준 뒤 최신 설정으로 바꾸는 훅
   │  ├─ yoram-auth.ts              # 교인 간편 인증(yoram_verify_member · 교회 암호가 있으면 yoram_verify_member_with_password / yoram_validate_session)
   │  ├─ install-prompt.ts          # 브라우저의 "홈 화면에 추가" 신호를 화면이 뜨기 전에 받아 보관 (use-install-prompt.ts 훅으로 사용)
   │  ├─ lunar.ts                   # 음력 생일이 이번 달 양력 며칠인지 계산
   │  ├─ verse-idb.ts               # 내 말씀카드와 홈 자리 · 색을 폰에만 보관 (IndexedDB)
   │  └─ demo/                      # 체험 모드 (NEXT_PUBLIC_YORAM_DEMO=1 일 때만 앱에 들어감)
   │     ├─ index.ts                # 켜졌을 때만 kit를 불러오는 demo (꺼지면 null)
   │     ├─ kit.ts                  # 처음 연 휴대폰 준비 · 되돌리기
   │     ├─ client.ts               # Supabase와 같은 모양으로 답하는 휴대폰 안의 자료 창구
   │     └─ people.ts · faces.ts · seal.ts · content.ts  # 지어낸 교인 · 얼굴 그림 · 직인 · 설정과 주보
   │
   └─ modules/                      # 기능·역할별 독립 모듈 (레고 블록 구조)
      ├─ auth/                      # 교인 간편 인증 컨텍스트 · 인증 카드/시트 · 내 정보 수정요청 시트
      ├─ home/                      # 홈 순서와 배치(HomeView) + 공지(NoticeBanner)
      ├─ verse-card/                # 홈 맨 위 말씀카드 · /verse · 손으로 자리 맞추기(card-view) · QR 스캐너 · 배경화면
      │  ├─ sample-cards.ts         # 준비된 말씀카드 목록 (저작권 규칙은 파일 맨 위)
      │  ├─ card-look.ts            # 카드 사진에서 말씀 자리와 색 찾기 (폰 안에서만 계산)
      │  ├─ card-corners.ts         # 찍은 사진에서 종이 카드의 네 모서리 찾기
      │  ├─ card-tone.ts            # 찍은 사진의 그늘 · 불빛 색 걷어 내기와 밝기
      │  ├─ card-photo.ts           # 사진 읽기 · 반듯하게 펴기 · 다듬은 카드 그리기
      │  ├─ CardPhotoEditor.tsx     # 찍은 카드 확인 · 밝기와 색 · 처음 사진으로 (모서리 옮기기는 CornerPicker)
      │  ├─ use-card-picker.tsx     # 카드를 담는 세 가지 길 (QR · 종이 카드 찍기 · 사진에서 고르기)
      │  └─ use-verse-card.ts       # 카드 불러오기 · 담기 · 지우기 · 홈 자리 옮기기
      ├─ media/                     # 유튜브 띠(YoutubeBand) & 요람 안에서 보는 창(VideoSheet) · 화면 가득 보기(VideoPlayer)
      ├─ bulletin/                  # 주보 뷰어 (PDF 바탕 multiply 자동 합성 · 최근 두 주 · 3면 책자순 6쪽 분할 · 핀치줌)
      ├─ offering-info/             # 헌금 계좌 안내 · 계좌번호 복사
      ├─ settings/                  # 내정보 · 글자 크기 · 홈 화면 설치 안내
      ├─ directory/                 # 교인요람(초성검색 · 묶어 보기 · 사진첩 · 가족) & 홈 생일 띠(BirthdaysBand)
      ├─ bible/                     # 성경체크
      │  ├─ reading-plan.ts         # 전체 · 구약만 · 신약만 읽기표 계산
      │  ├─ use-reading-goal.ts     # 올해 읽을 범위 (폰에 기억)
      │  ├─ use-bible-progress.ts   # 읽은 장 기록 (홈과 성경체크가 함께 사용)
      │  ├─ TodayReadingCard.tsx    # 홈의 오늘 말씀 카드
      │  ├─ certificate-generator.ts # 완독 인증서 그리기 (교적 앱과 같은 파일 · 바탕 그림은 public/certificates/)
      │  ├─ certificate-signature.ts # 인증서에 넣을 담임목사 이름과 직인 받기
      │  └─ BibleCheckView.tsx      # ReadingRoad(길) · ReadingCalendar(달력) · BookChecklist(책별) · CertificateSheet(인증서)
      ├─ demo/                      # 체험용 요람 맨 위 띠와 안내 창 (DemoBar)
      ├─ prayer/                    # 실시간 기도요청 (담임목사님께만 / 목사님과 리더)
      └─ group-care/                # 리더·교역자 전용 출석체크 · 1줄 보고 · 소그룹 기도요청 확인
```
