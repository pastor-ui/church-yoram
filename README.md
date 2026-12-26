# 반석위 모바일 요람 (`church-yoram`)

*성도용 모바일 교회 요람 · 주보 · 올 한해의 말씀 · 성경읽기 체크 PWA 웹앱*

기존 교적·재정 관리 시스템([`church-admin`](https://github.com/pastor-ui/church-admin))과 **같은 Supabase DB를 공유**하면서, 일반 성도가 스마트폰에서 가볍고 안전하게 사용하는 **독립 모바일 요람 웹앱**입니다.  
특정 교회명·연락처·계좌번호·비밀키가 코드에 전혀 들어 있지 않은 범용 배포판으로, 환경변수와 DB 설정만으로 어느 교회에서나 바로 운영할 수 있습니다.

> **"모든 주의 교회들이 행정의 부담을 내려놓고 복음의 일에 정진하길 소망하며 만들었습니다."**
>
> 저장소: [https://github.com/pastor-ui/church-yoram](https://github.com/pastor-ui/church-yoram)

모든 교회와 비영리 목회 현장에서 **무료로 설치하고, 고쳐 쓰고, 나누어 주셔도 좋습니다.** 유료 판매·영리 구독 서비스 등 상업적 용도로는 사용할 수 없으며, 나누실 때는 출처를 남겨 주세요. ([사용 조건과 책임 안내](#사용-조건과-책임-안내))

교적 앱(`church-admin`)을 **설치 단추로 설치한 교회**는 교적 앱의 **교회 설정 > 요람 앱 관리 > 요람 앱 만들기**를 누르면 됩니다. 아래 단추도 같은 곳으로 갑니다.

[![설치하기](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fpastor-ui%2Fchurch-yoram&project-name=church-yoram&repository-name=church-yoram&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22supabase%22%2C%22productSlug%22%3A%22supabase%22%2C%22protocol%22%3A%22storage%22%2C%22allowConnectExistingProduct%22%3Atrue%7D%5D)

1. 이름은 그대로 두고 **Create**를 누릅니다.
2. **Supabase** 옆의 **Add**를 누릅니다.
3. ⚠️ **Existing Database**라고 적힌 줄의 **Connect**를 누릅니다. 교적 앱을 설치할 때 만든 저장소입니다. 새로 만드는 윗줄의 Add는 누르지 마세요. 교적과 이어지지 않습니다.

   <img src="docs/install/1-add.png" width="420" alt="Supabase 옆의 Add 단추"> <img src="docs/install/2-connect.png" width="380" alt="Existing Database 줄의 Connect 단추">

4. **Acknowledge and Continue**를 누릅니다. 교적과 요람이 같은 저장소를 함께 쓴다는 확인입니다.

   <img src="docs/install/3-continue.png" width="380" alt="Acknowledge and Continue 단추">

5. 설정 화면은 **아무것도 바꾸지 말고** **Connect Project**를 누릅니다.

   <img src="docs/install/4-connect-project.png" width="380" alt="Connect Project 단추">

6. 배포가 저절로 시작됩니다. 1~5분 뒤 **Visit**를 누르면 우리 교회 요람이 열립니다. 그 주소를 성도님들께 알려 주시면 됩니다.

> 3번 화면에 "자료가 바뀔 수 있다(may replace current data)"는 영어 안내가 보여도 괜찮습니다. 요람을 설치해도 교적 자료는 그대로입니다.

---

## 주요 기능

### 1. 로그인 없이 바로 쓰는 공개 기능
- **레고형 8단 메인 홈**: `church-admin` 관리자 화면에서 카드 순서·표시 ON/OFF·주간 공지 띠배너·외부 링크 커스텀 카드를 바꾸면 즉시 반영됩니다.
- **올 한해의 말씀**: QR 코드 스캔, 종이 카드 촬영(테두리 · 밝기 · 색 자동 보정) 또는 갤러리에서 불러온 말씀카드, 앱에 준비된 말씀카드 8장 가운데 고른 카드를 성도 스마트폰 내부(`IndexedDB`)에만 보관(교회 서버 용량 0MB)하고, 상단 시계 영역을 비운 **9:19.5 배경화면 PNG**로 저장할 수 있습니다.
- **이번주 주보 뷰어**: 구글 드라이브 폴더 자동 연동과 직접 업로드 모드를 모두 지원하며, PDF 1페이지 넘기기, 두 손가락 핀치줌, 가로 2면 펼침 **반쪽 자동 분할**을 제공합니다.
- **유튜브 채널 · 홈페이지 · 헌금 계좌**: 유튜브 채널 배치(`auto` / `row` / `grid2`) 자동 대응, 헌금 계좌 원클릭 복사.
- **큰 글씨 모드 & 카카오톡 탈출 배너**: `[기본 글씨 | 큰 글씨]` 전역 전환, 카카오톡 인앱 브라우저 감지 시 크롬/사파리 열기 안내.

### 2. 교인 간편 인증 기능 (이름 + 휴대폰 번호 + 생년월일 6자리)
- **교회 암호 (선택)**: 담임목사가 `church-admin`의 `교회 설정 > 요람 앱 관리 > 교인 인증 점검`에서 암호를 정하면 처음 인증할 때 한 번 함께 묻습니다. 정하지 않으면 묻지 않고, 이미 인증한 휴대폰에는 다시 묻지 않습니다.
- **교인 요람 & 이번 달 생일 성도**: 한글 초성 검색(`ㄱㅇㅎ`), 소그룹·직분·사역팀 필터, 목록형/3:4 사진첩 전환, 가족 구성원 칩 연결, 6시간 로컬 캐시로 Supabase 무료 트래픽 절약, 홈 화면 1줄 3~4명 생일 컴팩트 격자.
- **내 연락처 · 사진 수정 요청**: 브라우저에서 300px 웹용 JPEG 자동 압축 후 관리자 승인 대기열로 전송.
- **성경읽기 체크**: 66권 1,189장 개별 체크 + 1독 연간 읽기표(구약 1/1~10/5, 신약 10/6~12/31, 새해마다 새로 시작하고 지난해 기록은 보관) + 밀린 말씀 모아보기 + 오늘 읽을 장으로 바로 열리는 개역개정 `읽기 · 듣기` 공식 링크(공동체성경읽기) + 다 읽으면 받는 완독 인증서(구약 · 신약 · 성경 전체, 담임목사 이름, A4 인쇄). 인증서 그림 속 책장의 본문은 개역한글판(대한성서공회)입니다.
- **실시간 기도요청**: `담임목사님께만` 또는 `목사님 + 소그룹 리더`로 비공개 전달.

### 3. 소그룹 리더 · 교역자 전용 기능 (`/group-care`)
- 보안을 위해 기존 `church-admin` 계정(Supabase Auth 이메일·비밀번호)으로 별도 로그인.
- 우리 소그룹 주일 출석 원클릭 체크(장결자 구분), 결석 사유 및 소그룹 1줄 보고(`church-admin`과 실시간 동기화), 소그룹 실시간 기도요청 확인 완료 처리, 목원 빠른 전화·문자.

---

## 직접 설치하기

교적 앱을 설치 단추로 설치했다면 위 단추만 누르면 됩니다. 아래는 Supabase 값을 직접 붙여 넣어 설치한 교회를 위한 순서입니다.

### ① Supabase 요람 확장팩 SQL 실행
1. 기존 `church-admin`의 `supabase/install.sql`이 적용된 Supabase 프로젝트를 준비합니다.
2. 같은 Supabase 프로젝트의 **SQL Editor**에서 [`yoram_addon.sql`](https://github.com/pastor-ui/church-admin/blob/main/supabase/yoram_addon.sql) 전체를 복사해 실행합니다.
3. 결과에 **"요람 확장팩 설치 완료"**가 표시되면 준비 끝입니다.

### ② Vercel 원클릭 배포
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fpastor-ui%2Fchurch-yoram&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,NEXT_PUBLIC_CHURCH_NAME&envDescription=church-admin%EA%B3%BC%20%EB%8F%99%EC%9D%BC%ED%95%9C%20Supabase%20Project%20URL%2C%20anon%20key%2C%20%EA%B5%90%ED%9A%8C%EB%AA%85%EC%9D%84%20%EC%9E%85%EB%A0%A5%ED%95%B4%20%EC%A3%BC%EC%84%B8%EC%9A%94&envLink=https%3A%2F%2Fgithub.com%2Fpastor-ui%2Fchurch-yoram%23readme&project-name=church-yoram&repository-name=church-yoram)

1. 위 **Deploy** 버튼을 눌러 GitHub 계정으로 로그인합니다.
2. 저장소는 **Private(비공개)**로 생성합니다.
3. 환경변수 3개(구글 드라이브 주보 연동 시 선택 1개 추가)를 입력합니다.
   - `NEXT_PUBLIC_SUPABASE_URL` → `church-admin`과 동일한 Supabase **Project URL**
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` → `church-admin`과 동일한 **anon / Publishable key**
   - `NEXT_PUBLIC_CHURCH_NAME` → 우리 교회 이름 (예: `우리교회`)
   - `GOOGLE_DRIVE_API_KEY` *(선택)* → 구글 드라이브 주보 자동 연동용 서버 전용 API 키
4. **Deploy**를 누르면 성도용 요람 주소(`https://church-yoram-○○.vercel.app`)가 생성됩니다.

> ⚠️ **`secret` 또는 `service_role` 키는 절대 입력하지 마세요.**

### ③ 구글 드라이브 주보 자동 연동 (선택)
1. Google Cloud Console에서 **Google Drive API**를 활성화하고 API 키를 발급해 Vercel 환경변수(또는 로컬 `.env.local`)의 `GOOGLE_DRIVE_API_KEY`에 입력합니다.
2. 구글 드라이브 주보 폴더의 공유 설정을 **「링크가 있는 모든 사용자 - 뷰어」**로 변경합니다.
3. `church-admin`의 **교회 설정 > 요람 앱 관리**에 해당 폴더 공유 링크(또는 폴더 ID)를 저장하면 최신 주보 PDF·이미지가 자동 표시됩니다.
   - `2026년 주보`, `2027년 주보`처럼 **연도로 시작하는 폴더들을 담은 윗폴더**를 연결해도 됩니다. 최근 두 해의 폴더를 찾아 읽으므로 해가 바뀌어도 다시 연결하지 않습니다.

### ④ 체험용 요람 띄우기 (선택)
다른 교회에 보여 줄 견본이 필요하면, 같은 저장소로 Vercel 프로젝트를 **하나 더** 만들고 환경변수를 하나만 넣습니다.
- `NEXT_PUBLIC_YORAM_DEMO` → `1`

지어낸 교인·주보·말씀카드가 들어 있고, 인증 없이 바로 열립니다. 체험용 주소는 Supabase에 연결하지 않으며, 화면에서 적은 내용은 보는 분의 휴대폰에만 남습니다. **실제로 쓰는 요람 프로젝트에는 이 값을 넣지 마세요.**

---

## 새 버전 받기

설치 단추로 설치한 교회는 교적 앱의 **교회 설정 > 교회 정보** 맨 위에서 **요람 앱 켜기**를 한 번 눌러 두면 매주 화요일 새벽에 자동으로 받습니다. 바로 받으려면 내 GitHub 저장소의 **Actions > 새 버전 받기 > Run workflow**를 누릅니다. 코드를 직접 고친 저장소는 건너뜁니다.

---

## 사용 조건과 책임 안내

### 사용 범위
- **무료 사용 · 수정 · 배포 환영**: 모든 교회와 비영리 목회 현장에서 무료로 자유롭게 설치·사용하고, 각 교회 형편에 맞게 수정하거나 같은 조건으로 다른 교회에 나누어 주셔도 좋습니다.
- **상업적 용도 금지**: 본 프로그램이나 수정본을 유료로 판매하거나 영리 목적의 구독 서비스(SaaS)·대행 사업에 사용하는 것은 금지합니다.
- **출처 유지**: 수정·재배포 시 프로그램 이름(`반석위 (BanseokWi)`)과 원 저장소 출처(`https://github.com/pastor-ui/church-yoram`) 및 라이선스 전문을 함께 포함해 주시기 바랍니다.

자세한 내용은 [LICENSE](LICENSE)를 확인해 주세요.

### 면책 조항
각 교회는 자체 클라우드 계정(Supabase·Vercel) 또는 자체 환경에 데이터를 독립적으로 보관·운영하며, 성도 개인정보 보호, 정기 백업 관리 및 운영상 적정성 확인에 대한 법적 책임은 프로그램을 운영하는 해당 교회에 있습니다. 제작자는 무료 배포 소프트웨어 사용 과정에서 발생하는 데이터 손실이나 운영·행정상 문제에 대해 법적 책임을 지지 않으며, 이 소프트웨어는 어떠한 명시적·묵시적 보증 없이 "있는 그대로" 제공됩니다.

---

## 개발자용 로컬 실행 안내

`.env.example`을 `.env.local`로 복사해 키를 입력한 뒤 실행합니다 (`.env.local`은 `.gitignore`에 의해 Git에서 자동 제외됩니다).

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_SUPABASE_PROJECT_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
NEXT_PUBLIC_CHURCH_NAME=우리교회
GOOGLE_DRIVE_API_KEY=
```

```bash
npm install
npm run dev      # http://localhost:3001 (church-admin 포트 3000과 충돌 없음)
npm run build
```

전체 기획은 [PLAN.md](PLAN.md), 디자인 통일 규칙은 [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), 모듈 구조는 [PROJECT_MAP.md](PROJECT_MAP.md)를 참고해 주세요.
