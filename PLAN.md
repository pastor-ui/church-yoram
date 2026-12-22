# PLAN.md — 성도용 모바일 요람 웹앱 (`church-yoram`) 기획 및 설계도

## 1. 프로젝트 개요
- **목적**: 기존 교회 교적·재정 관리 앱(`church-admin`)과 동일한 **Supabase DB를 공유**하되, 일반 성도가 스마트폰에서 가볍고 안전하게 사용하는 **독립 모바일 요람 PWA 웹앱**.
- **보안·권한 분리 원칙 (3단 분리 구조)**:
  1. **공개 영역 (비로그인 즉시 이용)**:
     - `yoram_public_settings`(API 키 제외 공개 뷰), `yoram_cards`, `yoram_bulletins`만 `anon` 권한으로 조회.
     - 올 한해의 말씀(성도 폰 로컬 IndexedDB 저장, 서버 용량 0MB), 유튜브 채널, 이번주 주보, 홈페이지, 헌금 계좌 안내, 성경읽기/성경듣기 공식 링크, 앱 설정(큰 글씨·홈 화면 설치 안내).
  2. **교인 인증 영역 (간편 인증 + Security Definer RPC 전용)**:
     - `public.members`, `pastoral_notes`, `member_identities`, 재정 테이블 원본은 일반 성도에게 **절대 직접 노출하지 않음**.
     - `yoram_verify_member(이름, 휴대폰, 생년월일 6자리)` → 90일 세션 토큰(`yoram_sessions`) 발급 → 8개 보안 RPC(`yoram_validate_session`, `yoram_get_directory`, `yoram_get_birthdays`, `yoram_get_bible_progress`, `yoram_toggle_bible_chapters`, `yoram_submit_prayer`, `yoram_submit_profile_request`)로만 최소 정보 접근.
  3. **리더·교역자 영역 (`/group-care`, Supabase Auth 전용)**:
     - 출석 쓰기 권한 보안을 위해 기존 `church-admin` 이메일·비밀번호 계정으로 별도 로그인(`profiles` 역할 `pastor`/`leader` 확인).
     - `sunday_attendance`, `leader_reports`, `leader_roster()`, `yoram_prayer_requests(target = 'pastor_and_leader')`를 `church-admin`과 100% 동일 스키마로 실시간 공유.
- **범용 배포판 원칙**:
  - 특정 교회명, 전화번호, 계좌번호, 실제 유튜브 URL, 비밀키를 코드에 하드코딩하지 않음.
  - 모든 교회별 정보는 Supabase DB(`yoram_public_settings`, `yoram_cards`, `church_settings`) 또는 환경변수(`.env.local`)에서 동적 로드.

---

## 2. 레고형 카드박스 엔진 (`yoram_cards`)
- 관리자(`church-admin`)가 `yoram_cards` 테이블의 `enabled`, `sort_order`, `title`, `subtitle`, `link_url`을 변경하면 요람 홈 화면에 즉시 반영.
- **확정된 8단 배치 흐름**:
  1. **상단 1줄 주간 공지 띠배너**: `notice_banner_enabled = true`이고 문구가 있을 때만 표시.
  2. **1단 — 올 한해의 말씀 (Hero)**: 미등록 시 QR 스캔(우선) + 갤러리 불러오기 안내, 등록 후 내 말씀카드 썸네일 고정 표시 + 9:19.5 배경화면 맞춤 저장.
  3. **2단 — 교인 요람 / 성경읽기 체크 (2열 핵심 카드)**: `/directory`, `/bible` 연결.
  4. **3단 — 유튜브 채널 (Media)**: `youtube_channels`(enabled=true) 목록을 `youtube_layout`(`auto` | `row` | `grid2`) 설정에 맞춰 유연 렌더링.
  5. **4단 — 이번주 주보 / 실시간 기도요청 (2열 카드)**: 주보는 `/bulletin` 즉시 열람, 기도요청은 `/prayer` 연결.
  6. **5단 — 이번 달 생일 성도 (컴팩트 카드)**: 인증 시 1줄 3~4명(`grid-cols-3 sm:grid-cols-4`) 미니 칩(이름 + `MM.DD`) 일순 표시, 12명 초과 시 접기/펼치기, 클릭 시 축하 전화·문자 상세 시트 연동.
  7. **6단 — 소그룹 돌봄·출석체크 (Leader)**: DB 소그룹 호칭 및 카드 제목 동적 반영, `/group-care` 연결.
  8. **7단 — 홈페이지 / 헌금 계좌 (슬림 2열 바)**: 기존 카드 절반 높이, 홈페이지는 새 창, 헌금 계좌는 바텀시트 + 원클릭 계좌번호 복사.
  9. **8단 — 앱 설정 + 커스텀 외부 링크 카드**: 관리자가 새로 추가한 외부 링크 카드(`link_url` 보유) 자동 렌더링.

---

## 3. 단계별 개발 현황
| 단계 | 범위 | 상태 |
|---|---|---|
| **1단계 (기반)** | Next.js 초기화(포트 3001), 설계 문서 3종, `src/design-system/` 통일 UI & `AppShell`, `src/modules/` 모듈 구조 | 완료 |
| **2단계 (공개 기능)** | 레고형 홈, 올 한해의 말씀(QR·갤러리·IndexedDB·9:19.5 배경화면), 유튜브 유연 배치, 주보 뷰어(구글 드라이브/직접 업로드·1페이지 분할·2면 반쪽 분할·핀치줌), 헌금 계좌, 앱 설정 | 완료 |
| **3단계 (인증·연동 본체)** | 교인 간편 인증(90일 세션), 교인 요람(초성검색·6시간 캐시·목록/3:4 사진첩·가족칩·내 정보 수정요청), 이번 달 생일 3~4열 실데이터 연동, 성경읽기 체크(66권 1,189장·2027 1독표·밀린 말씀·완주 인증서 PNG), 실시간 기도요청, 리더 전용 소그룹 돌봄·출석체크 | 완료 |
