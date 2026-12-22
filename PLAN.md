# PLAN.md — 성도용 모바일 요람 웹앱 (`church-yoram`) 기획 및 설계도

## 1. 프로젝트 개요
- **목적**: 기존 교회 교적·재정 관리 앱(`church-admin`)과 동일한 **Supabase DB를 공유**하되, 일반 성도가 스마트폰에서 매일 반갑게 여는 **독립 모바일 요람 PWA 웹앱**.
- **디자인 철학**: 성도가 담은 **말씀카드의 색을 따라 바뀌는 화면**, 언덕과 길 그림, 큰 글씨(기본 `17.5px` / 크게 `20px`). 자세한 규칙은 [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).
- **보안·권한 3단 분리**:
  1. **공개 영역**: `yoram_public_settings`, `yoram_cards`, `yoram_bulletins`만 `anon` 조회 + 유튜브 무료 Atom RSS 피드 서버 프록시(`/api/youtube/feed`) + 구글 드라이브 주보 프록시(`/api/bulletin/drive`).
  2. **교인 인증 영역**: `yoram_verify_member(이름, 휴대폰, 생년월일 6자리)` → 90일 세션 토큰 → 8개 `SECURITY DEFINER` RPC 전용 접근.
  3. **리더·교역자 영역 (`/group-care`)**: `church-admin` Supabase Auth 계정 로그인 후 `sunday_attendance`, `leader_reports`, `leader_roster()`, `yoram_prayer_requests(target='pastor_and_leader')` 실시간 연동.

---

## 2. 핵심 구현 기능
1. **홈**: 말씀카드 → 공지 → 오늘의 성경 읽기 → 교인 요람 → 유튜브 → 주보 · 기도요청 → 생일 → 리더 페이지 → 홈페이지 · 헌금 계좌 · 설정 순서.
   - 메뉴 이름은 `church-admin`의 요람 앱 관리에서 바꾼 제목(`yoram_cards.title`)을 그대로 씁니다. 메뉴를 꺼도 나머지 모양이 이어집니다.
   - 공지가 한 줄을 넘으면 천천히 흐르고, 누르면 전체를 펼칩니다.
   - 관리자가 추가한 외부 링크 카드는 리더 페이지 아래에 흰 카드로 나옵니다.
2. **말씀카드 (`/verse`)**: QR 스캔(SSRF 방어 프록시 + 수동 저장 안전장치) / 사진에서 고르기 → 성도 폰 `IndexedDB`에만 보관(서버 용량 0MB) → 9:19.5(`1170×2535`) 배경화면 PNG 합성.
   - 카드마다 말씀이 적힌 자리가 달라서, 사진에서 글줄이 모인 곳을 찾아(`card-look.ts`) 홈에는 그 자리를 크게 보여 줍니다. 잘못 찾으면 `위쪽 보기 / 아래쪽 보기`로 맞추고 폰에 기억합니다.
   - 분석은 폰 안에서만 하며 카드 사진을 서버로 보내지 않습니다.
3. **유튜브 최신 영상·썸네일 자동 업데이트 (`/api/youtube/feed`)**:
   - 유료 API 키 없이 유튜브 공식 Atom RSS(재생목록 `playlist_id` · 채널 `channel_id` · 핸들 `/@...` 자동 판별, 30분 캐시)로 최신 영상 16:9 썸네일·제목·날짜 자동 표시 + 전체 목록 바로가기.
4. **3면 접지 주보 책자순 6쪽 분할 & 바탕 이미지 자동 합성 뷰어 (`/bulletin`)**:
   - `church-admin`의 `yoram_cards('bulletin').link_url` JSON 메타(`splitMode`: `single` | `split2` | `fold3_booklet`, `coverSheet`: `1` | `2`, `templateOverlay`: `enabled` · `page1ImageUrl` · `page2ImageUrl` · `page1Adjust` · `page2Adjust`)와 다중 이미지 주보 URL 100% 연동.
   - PDF 주보에 등록된 1·2쪽 바탕 이미지를 Canvas `multiply` 블렌딩으로 자동 합성(이미지 주보는 중복 합성 방지, 로드 실패 시 원본 PDF 안전 폴백)한 뒤 3면 책자순 6쪽(`1쪽 표지=겉지 우 → 2~4쪽=속지 좌·중·우 → 5~6쪽=겉지 좌·중`)으로 분할 표시.
   - 뷰어 상단 `[한 면씩 보기 | 원본 펼침]`, `[바탕 ON / OFF (고대비)]`, `[겉지·속지 전환]`, 핀치줌 지원.
5. **교인요람 (`/directory`) & 이번 달 생일**: 초성 검색(`ㄱㅇㅎ`), 전체 · 소그룹별 · 직분별 · 팀별 묶어 보기, 6시간 IndexedDB 캐시, 목록/사진첩 전환, 가족 구성원 칩 연결, 내 연락처·사진 수정 요청(300px JPEG 자동 압축).
6. **성경체크 (`/bible`)**: 처음 열 때 올해 읽을 범위를 고릅니다.
   - 성경 전체 1,189장(하루 3~4장) / 구약만 929장(하루 2~3장) / 신약만 260장(월~금 하루 1장, 토 · 주일은 쉬거나 밀린 말씀). 읽기표는 `reading-plan.ts`가 범위와 연도로 계산합니다.
   - 읽은 장은 서버에 장마다 저장하고(`yoram_toggle_bible_chapters`), 고른 범위는 폰에만 기억합니다(`yoram-bible-goal`). 범위를 바꿔도 읽은 기록은 그대로입니다.
   - 길 그림 진도, 달력(읽은 날 · 밀린 날), 책별 · 장별 체크, 성경읽기 · 듣기 링크, 완주 인증서 PNG. 읽기표의 해가 되기 전에는 1월 1일을 미리 보여 주고 밀린 말씀을 세지 않습니다.
7. **실시간 기도요청 (`/prayer`) & 리더 돌봄·출석체크 (`/group-care`)**: `church-admin`과 실시간 DB 동기화.

---

## 3. 화면 속도 규칙
- **화면은 미리 만들어 둡니다.** 페이지는 `export const revalidate = 300`으로 5분마다 새로 만들고, `force-dynamic`은 쓰지 않습니다. 누를 때마다 서버와 DB를 기다리게 되고 `<Link>`의 미리 받기도 꺼지기 때문입니다.
- **관리자가 바꾼 내용은 휴대폰에서 바로 확인합니다.** 홈·주보·성경체크는 `useFreshConfig`로 화면을 먼저 보여 준 뒤 최신 설정을 읽어 바꿉니다(1분 안에는 다시 읽지 않음).
- **DB가 잠시 멈춰도 마지막 정상 화면을 유지합니다.** 페이지는 `loadYoramConfigForPage`를 써서, 읽지 못하면 기본값 화면으로 덮어쓰지 않습니다.
- **날짜에 따라 달라지는 내용은 휴대폰에서 그립니다.** 미리 만들어 둔 화면에 어제 날짜가 남지 않도록 `useYoramAuth().ready` 이후에 표시합니다.
- **누르면 바로 반응을 보입니다.** 카드·버튼은 눌림 효과를 유지하고, 새 화면으로 가는 링크에는 `LinkPending`을 넣어 늦어질 때 회전 표시를 보여 줍니다.
- **Vercel 함수 지역은 DB와 같은 곳(서울 `icn1`)으로 맞춥니다.** 저장소가 아니라 Vercel 프로젝트의 Settings > Functions에서 정합니다.
