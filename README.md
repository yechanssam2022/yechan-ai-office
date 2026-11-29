# 🏢 예찬쌤의 AI 비서실

일정관리 비서(**📅 일정관리 비서**)와 블로그 관리 비서(**📊 블로그 관리 비서**)가
귀여운 3D 미니어처 사무실에서 함께 일하는 웹 앱입니다.

- **빌드 도구 없이** 바로 동작하는 ES Module + Three.js + Supabase 앱
- 아이폰 사파리 · 홈 화면(PWA) · PC 모두 대응하는 반응형 화면
- Supabase를 연결하기 전에도 **데모 모드**로 3D 사무실과 모든 기능을 미리 볼 수 있음

---

## 1. 지금 바로 미리 보기 (데모 모드)

`src/config.js`에 Supabase 정보가 비어 있으면 자동으로 **데모 모드**로 실행됩니다.
상단에 `연결 대기 (데모 모드)` 배지가 보이고, 모든 데이터는 그 브라우저의
`localStorage`에만 저장됩니다.

로컬에서 확인하려면 (ES Module은 `file://`에서 동작하지 않습니다):

```bash
cd yechan-ai-office
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 열기
```

> 데모 모드의 11/28 확정 수치(조회수 268 등) 외의 과거 값은 **화면 미리보기용 추정치**이며
> 실제 블로그 수치가 아닙니다. 화면에서도 `추정` 배지로 구분됩니다.

## 2. 파일 구성

```
yechan-ai-office/
├── index.html                 # 화면 뼈대 + Three.js importmap
├── manifest.webmanifest       # PWA(홈 화면 추가) 설정
├── sw.js                      # 서비스 워커(오프라인 캐시 + 웹 푸시 수신)
├── supabase/
│   └── schema.sql             # 표·RLS·Realtime·초기 데이터 (SQL Editor에서 실행)
├── icons/                     # 앱 아이콘 (192/512/maskable/apple-touch)
└── src/
    ├── config.js              # ⚙️ Supabase URL·anon key·블로그 이름 설정
    ├── styles.css             # 전체 스타일 (따뜻한 우드/크림 톤)
    ├── office3d.js            # 3D 미니어처 사무실 (책상·캐릭터·상태 애니메이션)
    ├── app.js                 # 화면 전환·실시간 동기화·알림
    ├── assistants/
    │   └── registry.js        # 비서 역할(일정/블로그/일반) 정의
    ├── lib/
    │   ├── store.js           # Supabase(실시간) / 데모(localStorage) 저장소
    │   ├── date-parser.js     # 한국어 자연어 일정 파서
    │   ├── blog-stats.js      # 일별·주별·월별 집계, 주간 보고서, 중복 검사
    │   ├── schedule-utils.js  # 반복 일정 전개(일정 뷰·알림 공용)
    │   └── ui.js              # 모달·토스트·배지 등 공통 UI
    └── views/
        ├── chat.js            # 개별 비서 채팅
        ├── board.js           # 업무 기록/상태 보드
        ├── schedule.js        # 일정 비서 전용 뷰
        ├── blog.js            # 블로그 비서 전용 뷰
        ├── manage.js          # 비서 관리/추가 모달
        └── notifications.js   # 알림 설정 모달
```

## 3. Supabase 연결 (실시간 DB로 전환)

1. [supabase.com](https://supabase.com) → GitHub 계정으로 로그인 → **New Project**
   - 이름 예: `yechan-ai-office`, 지역 **Northeast Asia (Seoul)**
2. **SQL Editor**에서 `supabase/schema.sql` 전체를 붙여 넣고 실행합니다.
   - 표 8개, RLS 정책, Realtime 발행, 비서 2명과 11/28 확정 데이터가 함께 만들어집니다.
   - 다시 실행해도 기존 데이터는 지워지지 않습니다(`on conflict do nothing`).
3. **Project Settings → API**에서 복사:
   - `Project URL` → `src/config.js`의 `supabaseUrl`
   - `anon public key` → `src/config.js`의 `supabaseAnonKey`
4. **Authentication → Users → Add user**로 본인 이메일을 만들고,
   **Authentication → Providers → Email**을 켭니다.
   - 이 앱은 `로그인 링크(매직링크)`와 `비밀번호` 로그인을 모두 지원합니다.
   - 공개 회원가입은 꺼 두세요(`shouldCreateUser: false`). 비서실은 **한 사람의 데이터**입니다.
5. 앱을 새로 열면 `실시간 DB 연결됨` 배지가 표시되고, 모든 기기에서 같은 데이터가 보입니다.

> **보안**: 표는 모두 RLS가 켜져 있고 `authenticated` 역할만 읽고 쓸 수 있습니다.
> 로그인하지 않은 공개 접근은 회수됩니다. `anon` 키는 공개되어도 되는 키지만,
> `service_role` 키는 **절대 웹 코드에 넣지 마세요**.
> 특정 이메일 한 명만 허용하려면 `schema.sql` 맨 아래의 주석 처리된 정책을 사용하세요.

### 피클과의 역할 나누기

이 웹 앱은 **비서실의 사무실·기록·화면**입니다. 실제 업무 수행(일정 해석, 블로그 통계 수집,
주제 추천, 보고서 작성)은 피클이 맡고, 결과를 Supabase에 기록하면 앱이 실시간으로 보여 줍니다.

- 비서의 답장: 피클이 `assistant_messages`에 기록
- 업무 진행/완료: 피클이 `tasks.status`와 `result_summary`를 갱신 → 3D 캐릭터 움직임도 함께 바뀜
- 자동화 규칙(`automation_rules`): 비서실에 저장되고, 실제 실행은 피클의 예약 작업이 담당
- 블로그 통계: 네이버는 공식 통계 API가 없어 피클이 크리에이터 어드바이저 화면에서 확인한 값을
  `actual`, 확인하지 못한 값을 `estimated`로 기록

## 4. 배포 (고정 주소)

GitHub Pages 기준:

1. 이 폴더를 저장소(`yechan-ai-office`)에 올립니다.
2. 저장소 **Settings → Pages → Build and deployment**
   - Source: `Deploy from a branch`
   - Branch: `main` / 폴더: `/ (root)`
3. `https://<아이디>.github.io/yechan-ai-office/` 주소가 생깁니다.
4. Supabase **Authentication → URL Configuration**의 `Site URL`과
   `Redirect URLs`에 이 주소를 추가해야 매직링크 로그인이 완료됩니다.

`file://`로 열면 서비스 워커·모듈·로그인이 동작하지 않으니 반드시 http(s)로 여세요.

## 5. 아이폰 알림 (홈 화면 앱)

1. 사파리에서 비서실 주소를 엽니다.
2. **공유 → 홈 화면에 추가**
3. 홈 화면의 **AI 비서실** 아이콘으로 다시 엽니다.
4. 상단 🔔 → **알림 허용하기**

- iOS 16.4 이상에서만 웹 푸시가 동작하며, **홈 화면에 추가한 앱에서만** 알림이 옵니다.
- 앱을 완전히 닫은 상태의 푸시 발송에는 서버 키(VAPID)와 발송 서버가 필요합니다.
  `src/config.js`의 `vapidPublicKey`가 채워지면 **이 기기 푸시 구독 등록** 버튼이 나타납니다.
  (구독 정보는 `push_subscriptions`에 저장됩니다. 발송은 피클의 예약 작업이 맡습니다.)
- 그 전에도 **앱을 열어 둔 동안**에는 일정 알림 시각에 브라우저 알림과 토스트가 뜹니다.
- 아이폰 설정 → 알림 → AI 비서실에서 언제든 끌 수 있습니다.

## 6. 사용 안내

### 비서 추가·수정·비활성

- 상단 **+ 새 비서 추가**: 이름·이모지·역할·색상·책상 위치·자동화 규칙 설정
- ⚙️ **비서 관리**: 수정, 비활성화(비서실에서 잠시 내리기), 복구
- **비활성화해도 업무·메시지 기록은 삭제되지 않습니다.** 3D 사무실에서만 사라지고 언제든 복구됩니다.
- 역할에 `일정관리`/`블로그 관리`를 고르면 해당 전용 탭(일정/블로그)이 자동으로 생깁니다.
- 새 역할(교육자료 관리, 학교업무, SNS 분석 등)은 `일반 업무`로 추가하면 채팅·업무 보드로 바로 쓸 수 있습니다.
  전용 화면이 필요해지면 `src/assistants/registry.js`에 종류를 추가하면 됩니다.

### 일정

- 문장으로 입력: `내일 오후 3시 학부모 상담 30분 전`
  `다음주 화요일 4시 30분 수업 준비`, `매주 월요일 9시 주간 회의`,
  `12/5 저녁 7시 연구소 모임 2시간`, `장소: 3층 회의실`
- 해석 결과를 먼저 보여 주고, **이대로 저장** 또는 **수정해서 저장**을 고릅니다.
- 반복 일정은 시리즈 전체가 같은 완료 상태를 공유합니다(한 번 완료하면 시리즈 전체 완료).
- 알림은 앱을 열어 둔 동안 동작하며, 알림 시각은 `notified_at`에 기록됩니다.

### 블로그

- **대시보드**: 최근 확정일 KPI, 일별/주별/월별 추이, 실제/추정 배지
- **인기글**: 크리에이터 어드바이저 실시간 조회수 순위, 직접 기록 추가
- **추천 주제**: 기존 게시글·추천 이력과 제목이 겹치면 저장을 막습니다(유사도 70% 기준)
- **주간 보고서**: 월~일 기준으로 자동 집계된 지난주 보고서 아카이브, 복사 버튼
- 순방문자는 일별 값을 합산할 수 없어 **기간 내 일별 최대값**으로 표시합니다.

## 7. 데이터 표

| 표 | 내용 |
| --- | --- |
| `assistants` | 비서(이름·역할·이모지·색·책상 위치·상태·말풍선·자동화 규칙·활성 여부) |
| `tasks` | 업무 카드(상태 4단계, 결과 요약, 결과 JSON) |
| `assistant_messages` | 비서별 채팅 메시지(user/assistant, 업무 연결) |
| `schedules` | 일정(반복, 우선순위, 알림, 완료, 알림 발송 시각) |
| `blog_daily_stats` | 일별 조회수·방문·순방문·유입(actual/estimated) |
| `blog_posts` | 게시글과 조회수, 동기화 시각, 유입 키워드 |
| `blog_topic_recommendations` | 추천 주제 이력(중복 방지용, 상태 4단계) |
| `push_subscriptions` | 웹 푸시 구독 기기 |

## 8. 확인한 것 / 남은 것

**확인 완료**

- 모든 JS 문법 검사(esprima), HTML 구조 검사, CSS 괄호 검사, manifest JSON 검사
- 데모 저장소 생성·저장·수정·삭제(QuickJS)
- 한국어 날짜 파서 12개 문장 테스트
- 블로그 집계(일/주/월)·주간 보고서·중복 검사 테스트
- jsdom 화면 테스트 43개: 채팅 전송, 업무 상태 변경, 자연어 일정 저장, KPI/차트,
  인기글, 추천 주제 중복 차단, 주간 보고서, 비서 추가·비활성(기록 보존), 알림 모달
- 3D 장면 테스트 19개: 책상·캐릭터 생성, 데스크 위치, 클릭 선택, 4가지 상태 애니메이션,
  비서 추가/비활성 반영, 정리(dispose)

검증에 쓴 스크립트는 `tools/`에 있습니다(선택 실행: `pip install quickjs` / Pillow).
`tools/test_parser.py`, `tools/test_blog_stats.py`는 각각 자연어 파서와 블로그 집계를 검사하고,
`tools/make_icons.py`는 앱 아이콘을 다시 만듭니다.

**실제 환경에서 확인할 것**

- WebGL 실제 렌더링(밝기·그림자·모바일 성능)은 배포 후 눈으로 확인이 필요합니다.
- Supabase 프로젝트에 `schema.sql`을 실행한 뒤 로그인·실시간 동기화 확인.
- iOS 홈 화면 설치 후 알림 권한·수신 확인.
- 3D 렌더링이 무거우면 `src/office3d.js`의 `shadowMap` 해상도나 `setPixelRatio` 상한을 낮추면 됩니다.

## 9. 참고

- Three.js 0.170.0 (unpkg CDN), Supabase JS 2 (esm.sh CDN)
- 서비스 워커는 앱 파일을 캐시합니다. 코드를 수정해 배포할 때는 `sw.js`의 `VERSION`을 올려 주세요.
- 무료 Supabase는 일정 기간 요청이 없으면 일시 정지될 수 있습니다. 매일 아침 브리핑 같은
  예약 작업이 돌면 계속 깨어 있습니다.
