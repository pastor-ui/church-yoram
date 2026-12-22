# PLAN.md — 성도용 모바일 요람 웹앱 (`church-yoram`) 기획 및 설계도

## 1. 프로젝트 개요
- **목적**: 기존 교회 교적·재정 관리 앱(`church-admin`)과 동일한 **Supabase DB를 공유**하되, 일반 성도가 스마트폰에서 매일 반갑게 여는 **독립 모바일 요람 PWA 웹앱**.
- **디자인 철학**: 관리자 교적 앱의 사무적 톤을 완전히 벗어난 **`아침 햇살 크림(#FFFDF7) + 메뉴별 상큼 멀티 파스텔`** 디자인과 **1단계 전면 상향된 큼직한 글자 크기(기본 `17.5px` / 더크게 `20px`)** 적용.
- **보안·권한 3단 분리**:
  1. **공개 영역**: `yoram_public_settings`, `yoram_cards`, `yoram_bulletins`만 `anon` 조회 + 유튜브 무료 Atom RSS 피드 서버 프록시(`/api/youtube/feed`) + 구글 드라이브 주보 프록시(`/api/bulletin/drive`).
  2. **교인 인증 영역**: `yoram_verify_member(이름, 휴대폰, 생년월일 6자리)` → 90일 세션 토큰 → 8개 `SECURITY DEFINER` RPC 전용 접근.
  3. **리더·교역자 영역 (`/group-care`)**: `church-admin` Supabase Auth 계정 로그인 후 `sunday_attendance`, `leader_reports`, `leader_roster()`, `yoram_prayer_requests(target='pastor_and_leader')` 실시간 연동.

---

## 2. 핵심 구현 기능
1. **레고형 8단 멀티 파스텔 홈 + 스마트 공지 띠배너**:
   - 공지 문구가 짧으면 고정 표시, 1줄을 넘으면 어르신도 읽기 편한 느린 전광판 흐름(Marquee) 자동 적용, 터치 시 전체 문구 펼침/접기 지원.
   - 관리자가 추가한 커스텀 외부 링크 카드도 파스텔 팔레트 순환 배정으로 자동 렌더링.
2. **올 한해의 말씀 (`/verse`)**: QR 스캔(SSRF 방어 프록시 + 수동 저장 안전장치) / 갤러리 업로드 → 성도 폰 `IndexedDB` 로컬 보관(서버 용량 0MB) → 9:19.5(`1170×2535`) 배경화면 PNG 합성.
3. **유튜브 최신 영상·썸네일 자동 업데이트 (`/api/youtube/feed`)**:
   - 유료 API 키 없이 유튜브 공식 Atom RSS(재생목록 `playlist_id` · 채널 `channel_id` · 핸들 `/@...` 자동 판별, 30분 캐시)로 최신 영상 16:9 썸네일·제목·날짜 자동 표시 + 전체 목록 바로가기.
4. **3면 접지 주보 책자순 6쪽 분할 & 바탕 이미지 자동 합성 뷰어 (`/bulletin`)**:
   - `church-admin`의 `yoram_cards('bulletin').link_url` JSON 메타(`splitMode`: `single` | `split2` | `fold3_booklet`, `coverSheet`: `1` | `2`, `templateOverlay`: `enabled` · `page1ImageUrl` · `page2ImageUrl` · `page1Adjust` · `page2Adjust`)와 다중 이미지 주보 URL 100% 연동.
   - PDF 주보에 등록된 1·2쪽 바탕 이미지를 Canvas `multiply` 블렌딩으로 자동 합성(이미지 주보는 중복 합성 방지, 로드 실패 시 원본 PDF 안전 폴백)한 뒤 3면 책자순 6쪽(`1쪽 표지=겉지 우 → 2~4쪽=속지 좌·중·우 → 5~6쪽=겉지 좌·중`)으로 분할 표시.
   - 뷰어 상단 `[한 면씩 보기 | 원본 펼침]`, `[바탕 ON / OFF (고대비)]`, `[겉지·속지 전환]`, 핀치줌 지원.
5. **교인 요람 & 이번 달 생일 3~4열 (`/directory`)**: 초성 검색(`ㄱㅇㅎ`), 6시간 IndexedDB 캐시, 목록형/3:4 사진첩 전환, 가족 구성원 칩 연결, 내 연락처·사진 수정 요청(300px JPEG 자동 압축).
6. **성경읽기 체크 (`/bible`)**: 66권 1,189장 양방향 4탭 + 2027 1독 읽기표(연도 시작 전 미리보기/밀린 말씀 0일 보호) + 6칸×2줄 월 그리드 + 말줄임 없는 본문 + `성경읽기`/`성경듣기` 공식 링크 + 완주 인증서 PNG 저장.
7. **실시간 기도요청 (`/prayer`) & 리더 돌봄·출석체크 (`/group-care`)**: `church-admin`과 실시간 DB 동기화.

---

## 3. 화면 속도 규칙
- **화면은 미리 만들어 둡니다.** 페이지는 `export const revalidate = 300`으로 5분마다 새로 만들고, `force-dynamic`은 쓰지 않습니다. 누를 때마다 서버와 DB를 기다리게 되고 `<Link>`의 미리 받기도 꺼지기 때문입니다.
- **관리자가 바꾼 내용은 휴대폰에서 바로 확인합니다.** 홈·주보·성경체크는 `useFreshConfig`로 화면을 먼저 보여 준 뒤 최신 설정을 읽어 바꿉니다(1분 안에는 다시 읽지 않음).
- **DB가 잠시 멈춰도 마지막 정상 화면을 유지합니다.** 페이지는 `loadYoramConfigForPage`를 써서, 읽지 못하면 기본값 화면으로 덮어쓰지 않습니다.
- **날짜에 따라 달라지는 내용은 휴대폰에서 그립니다.** 미리 만들어 둔 화면에 어제 날짜가 남지 않도록 `useYoramAuth().ready` 이후에 표시합니다.
- **누르면 바로 반응을 보입니다.** 카드·버튼은 눌림 효과를 유지하고, 새 화면으로 가는 링크에는 `LinkPending`을 넣어 늦어질 때 회전 표시를 보여 줍니다.
- **Vercel 함수 지역은 DB와 같은 곳(서울 `icn1`)으로 맞춥니다.** 저장소가 아니라 Vercel 프로젝트의 Settings > Functions에서 정합니다.
