# 🐶 쌤작업실 AI 비서실 v2 — 4탭 포메 파스텔

2027-01-02 승인된 시안 그대로 만든 **메인 화면**입니다. 3D 8층 빌딩 대신 매일 쓰는 것만 4개 탭으로 압축했어요.

| 탭 | 내용 |
| --- | --- |
| **홈 (오늘의 작업실)** | 포메 방 일러스트 + 실제 상태 기반 말풍선 + 상태 칩 4개 + 2×2 파스텔 카드(할 일 바로 체크·다가오는 일정·콘텐츠 숫자·비서실 톡) |
| **할 일 · 일정** | 할 일(`tasks`) 조회·추가·완료 토글·삭제·필터 / 일정(`schedules`) 조회·추가·삭제·월간 미니 달력 / 교무수첩 읽기 전용 연동 설정 |
| **콘텐츠 · 숫자** | 블로그·인스타 스냅샷, 홈페이지 이벤트 집계(권한 없으면 정직한 스냅샷), `blog_daily_stats` 실측 차트, 다음 발행 큐 |
| **비서실 톡** | 총괄(피클) · 글정리 · 학습지 · 4자 단톡방(6F) — 실제 조회·전송·실시간/폴링 갱신 |

## 파일 지도 (v2)
- `index.html` — v2 껍데기(사이드바·상단바·하단 4탭 바)
- `src-v2/` — `app.js`(화면·이벤트), `supabase.js`(인증·데이터), `config.js`(공개 키·스냅샷), `ui.js`, `events.js`, `views/home.js · tasks.js · stats.js · talk.js`, `styles.css`
- `assets-v2/` — 포메 방 일러스트·스티커 4종·로고 (투명 PNG)
- `sw.js` — 서비스 워커 `ai-office-v2.0.0` (네트워크 우선 + 웹 푸시), `manifest.webmanifest` — PWA
- `legacy/` — **기존 8층 3D 빌딩 보존본** (`/legacy/` 로 열림). v1 `src/`·`sw.js`·`manifest`·`icons/` 포함
- 루트의 `math-note/`(차단 유지), `hangul-marble/`, `rooms/`, `meetings/`, `bridge/`, `tools/`, `supabase/` 는 그대로 유지

## 동작 원리
- 로그인: Supabase Auth 이메일(+로그인 링크). 로그인 전에는 데이터를 읽지 않고, RLS(`authenticated`)로 본인만 접근합니다.
- 비서실 톡: 비서 방은 `assistant_messages`, 4자 단톡방은 `room_messages`(`room='6f'`)를 씁니다. 새 메시지는 실시간 구독 + 폴링으로 갱신되고, 비서 방에서 보내면 기존 `ai-chat` Edge Function 이 답장을 남깁니다(무료 등급이라 답장이 늦거나 안 되면 그대로 안내).
- 총괄(피클) 방: `assistants` 에 `role: 'chief'` 행(`77777777-7777-4777-8777-777777777777`)이 있어야 열립니다. 없으면 방 안의 버튼으로 만들 수 있어요.
- 교무수첩 연동: 사이드바/배지 → **교무수첩 읽기 연동** 모달에서 본인 계정 접근 토큰(JWT)을 넣으면 `diary_state` 의 본인 `user_id` 행 **하나만 읽기 전용**으로 가져옵니다. 토큰이 없으면 연동 전 상태 그대로이며 가짜 동기화 표시는 하지 않습니다.
- 홈페이지 숫자(`homepage_events`) 실시간 집계는 비서실 계정에 해당 표 SELECT 권한이 없으면 403 → 스냅샷으로 표시합니다. 실시간으로 바꾸려면 Supabase SQL Editor 에서 아래를 실행합니다.
  ```sql
  grant select on table public.homepage_events to authenticated;
  create policy "authenticated_read" on public.homepage_events for select to authenticated using (true);
  ```
- 블로그 이웃·인스타 팔로워는 공식 API 가 없어 `src-v2/config.js` 의 `snapshots` 에 최신 확인값을 두고 "스냅샷" 이라고 표시합니다.

---

## (보존) 기존 8층 3D 빌딩 문서 — 지금은 `legacy/` 경로입니다

# 🏢 쌤작업실 X 느린학습자 배움연구소 — 8층 빌딩

따뜻한 3D 미니어처 디오라마로 지은 **8층 AI 비서실**입니다.
쌤작업실의 피클 비서 6명과 달붕이(총괄), 그리고 뮤즈·클로드·지피티가 층마다 일합니다.

- **빌드 도구 없이** 바로 동작하는 ES Module + Three.js + Supabase 앱
- 아이폰 사파리 · 홈 화면(PWA) · PC 모두 대응
- **1F 카페와 8F 스카이라운지 자료실은 링크만 있으면 누구나** 3D로 둘러보고 방명록·자료신청을 남길 수 있어요
- **2F~7F는 3D 구경은 자유, 업무·일정·채팅 데이터는 쌤작업실 로그인 후에만** 열립니다

---

## 층별 안내

| 층 | 이름 | 하는 일 | 입장 |
| --- | --- | --- | --- |
| **8F** | 📚 스카이라운지 | 베스트셀러 서가 형태의 **공개 자료실** — 표지를 눌러 설명·다운로드 | 누구나 |
| **7F** | 👔 대표실 · 쌤작업실 | 대표(소장) 자리, 송산초 급식 보드·책장·트로피, 결재 대기, **대표님 만남 예약** | 3D 누구나 / 자료는 대표님 |
| **6F** | 🧭 회의실 | 안건 1회 → **피클·뮤즈·클로드·지피티 4자 비교** → 채택 → 역할 분담 | 3D 누구나 / 대화는 대표님 |
| **5F** | ✨ 지피티 | ChatGPT·Codex 전용실 (PC `bridge/codex-bridge.mjs` 연결) | 3D 누구나 / 대화는 대표님 |
| **4F** | 🛠 클로드 | Claude Code 전용실 (PC `bridge/claude-bridge.mjs` 연결) | 3D 누구나 / 대화는 대표님 |
| **3F** | 🎨 뮤즈 | 인스타그램(@setstudioo)·스레드·릴스 콘텐츠 기획 & SNS 성장 | 3D 누구나 / 대화는 대표님 |
| **2F** | 🥒 피클 | 피클 비서 6명 + 달붕이 총괄. 📅 일정관리 부서 / 🧪 느린학습자 배움연구소 두 구역 | 3D 누구나 / 업무는 대표님 |
| **1F** | ☕ 카페 | **공개 방명록** · 📚 자료신청방 · 3D 아바타 산책 | 누구나 |

모든 층에 **소회의실 · 휴게실 · 탕비실**이 있고, 통유리 전망 엘리베이터로 자유롭게 오갑니다.

---

## 1. 지금 바로 미리 보기 (데모 모드)

`src/config.js`의 Supabase 값이 비어 있으면 자동으로 **데모 모드**로 실행됩니다.
(모든 데이터는 그 브라우저의 `localStorage`에만 저장)

```bash
cd yechan-ai-office
python3 -m http.server 8000
# http://localhost:8000  →  데모: 2F 피클 비서실
# http://localhost:8000/?floor=cafe  →  1F 카페(방문객으로 보기)
```

> 데모 모드의 블로그 수치는 화면 미리보기용이며 `추정` 배지로 구분됩니다.

## 2. 보안 경계 (가장 중요)

| 누구 | 할 수 있는 일 |
| --- | --- |
| **비로그인 방문객** | 1F·8F 3D 구경, 1F 방명록 작성·열람, 📚 자료신청, 7F 대표님 만남 예약, 전 층 3D 투어(데이터 패널은 🔒) |
| **쌤작업실 로그인** | 1F~8F 모든 기능 — 비서 채팅·업무·일정·블로그·할 일·소장실 지시·급식·푸시·자료실 등록 |

- 2F~7F의 업무 화면은 로그인하지 않으면 **「🔒 보안 구역 · 쌤작업실 전용」 카드**로 잠깁니다.
- 방문객에게는 `assistants`·`tasks`·`schedules`·`assistant_messages` 데이터를 **아예 불러오지 않습니다**.
- 실시간 LIVE/DONE 카드도 대표님에게만 보입니다(1F·8F에서는 공개 안내만).
- 로그인 세션은 기기에 유지되어 층을 옮길 때 다시 묻지 않습니다.

## 3. Supabase 준비 (한 번만)

1. Supabase 프로젝트 → **SQL Editor**에서 `supabase/schema.sql` 실행 (기존 표)
2. 이어서 **`supabase/cafe_guestbook.sql` 실행** — 카페·자료실·회의실 표와 RLS 정책이 생깁니다.
   - `cafe_guestbook` : 누구나 읽기/쓰기
   - `cafe_material_requests` : 방문객은 **제출만**, 열람·관리는 대표님만
   - `cafe_meeting_requests` : 방문객은 **예약만**, 열람·관리는 대표님만
   - `library_items` : 누구나 읽기, 올리기·수정은 대표님만
   - `room_messages` : 3F/4F/5F/6F 대화·회의록 (대표님만)
3. `src/config.js`에 URL·anon(공개) 키 입력 → **service_role(비밀) 키는 절대 넣지 않습니다.**

> 표를 아직 만들지 않아도 1F 카페·7F 예약·8F 자료실 화면은 **깨지지 않고** 이 기기에 먼저 보관하며 안내 문구를 보여 줍니다.

## 4. PC 브리지 (선택 · 추가 과금 없음)

집 PC의 **Claude Code(Pro 구독)** / **Codex** CLI가 4F·5F·6F 메시지에 자동으로 답합니다.
자세한 설치·실행은 **[`bridge/README.md`](bridge/README.md)** 를 보세요.

```powershell
$env:SUPABASE_URL="https://xxxx.supabase.co"
$env:SUPABASE_ANON_KEY="sb_publishable_..."
$env:OWNER_EMAIL="yechanssam2022@gmail.com"
$env:OWNER_PASSWORD="..."
node bridge/claude-bridge.mjs     # 4F 클로드 + 6F 회의실
node bridge/codex-bridge.mjs      # 5F 지피티 + 6F 회의실
```

PC가 꺼져 있으면 6F 비교는 `ai-chat`(Gemini)이, 그것도 안 되면 역할별 **초안**이 대신합니다.

## 5. 파일 구성

```
yechan-ai-office/
├── index.html                 # 화면 뼈대 + Three.js importmap
├── manifest.webmanifest       # PWA(홈 화면 추가)
├── sw.js                      # 서비스 워커(오프라인 캐시 + 푸시)
├── supabase/
│   ├── schema.sql             # 기존 표·RLS·초기 데이터
│   ├── cafe_guestbook.sql     # 카페·자료실·회의실 표 + RLS  ← 새로 실행
│   └── functions/ai-chat/     # Gemini 답변 함수
├── bridge/                    # PC 브리지 (Claude Code · Codex)
│   ├── bridge-core.mjs        # 공통(로그인·폴링·CLI 호출)
│   ├── claude-bridge.mjs      # 4F + 6F
│   ├── codex-bridge.mjs       # 5F + 6F
│   └── README.md
└── src/
    ├── config.js              # ⚙️ Supabase URL·anon key·캐릭터 스타일
    ├── floors.js              # 8층 메타(이름·공개 여부·설명)
    ├── app.js                 # 앱 부팅·층 이동·보안 경계·LIVE/DONE
    ├── office3d.js            # 8층 디오라마 장면(층 빌더·엘리베이터·아바타)
    ├── three/
    │   ├── diorama.js         # 클레이 재질·가구·소품·마스코트
    │   └── nav.js             # 격자 A* 길찾기(가구 회피)
    ├── lib/
    │   ├── store.js           # 데모/실시간 저장소
    │   ├── cafe-data.js       # 방명록·자료신청·만남예약·자료실
    │   ├── room-chat.js       # 층별 대화방
    │   ├── agenda.js          # 4자 비교·역할 분담·회의록
    │   └── avatar.js          # 캐릭터 스타일(마스코트 종류)
    └── views/
        ├── cafe.js            # 1F 카페(방명록·자료신청·아바타)
        ├── library.js         # 8F 자료실 서가
        ├── room.js            # 3F/4F/5F 전용실 채팅
        ├── meeting.js         # 6F 4자 비교 & 채택
        ├── ceo.js             # 7F 대표실(결재·급식·만남 예약)
        └── requests.js        # 2F 학습지 비서 · 카페 자료신청 관리
```

## 6. 화면 사용법

- **층 이동**: 왼쪽 층별 안내(모바일은 위쪽 가로 탭) 또는 3D의 통유리 엘리베이터에 들어가 층 선택
- **3D 시점**: 드래그로 회전, 휠/핀치로 확대
- **카페 산책**: 바닥 클릭 · 방향키/WASD · 폰은 오른쪽 아래 조이스틱
- **공개 링크**: 1F·8F에서 `🔗 1층 카페 링크 복사` → `.../?floor=cafe`
- **모바일 크게 보기**: `⤢ 크게` / `🏢 사무실` 토글
- **종합 달력**: 3D 왼쪽 위 `📅 종합 달력`

## 7. 자주 묻는 것

| 증상 | 확인 |
| --- | --- |
| 상단이 `연결 대기 (데모 모드)` | `src/config.js`에 Supabase URL·anon key가 비어 있음 |
| 방명록에 "장부를 준비 중" | `supabase/cafe_guestbook.sql` 미실행 → SQL Editor에서 실행 |
| 2F~7F가 🔒 | 방문객 상태. `🔐 쌤작업실 로그인` |
| 4F/5F 답이 없음 | PC 브리지가 꺼져 있음 → `bridge/README.md` |
| 3D가 안 보임 | CDN 차단/오프라인 → 오른쪽 패널 기능은 그대로 동작 |

---

© 쌤작업실 · 느린학습자 배움연구소 · 쌤작업실(@setstudioo)

---

## 8. v1.5.0 · 1F 카페 & 8F 라운지 고급화 + 메타버스 놀이

- **1F 카페**: 헤링본 오크 마루 · 웨인스코팅 · 코브 간접조명 · 크림 대리석 바 · 플루티드 오크 카운터 · 에스프레소 머신·그라인더·디저트 쇼케이스·메뉴 보드 · 부클레 라운지 체어 · 아치 거울 · 몬스테라/올리브나무 · 낮잠 고양이 · O·X 퀴즈 키오스크 · 숨은 오브젝트 3개
- **놀이**: 빈 의자·소파 클릭 → 걸어가 앉기 / 바 클릭·`☕ 커피` 버튼 → 커피 들고 가끔 마시기 / 감정 이모지 5종 / 거울 클릭 → 모자·선글라스·가방 꾸미기(저장) / 키오스크 → 오늘의 O·X 퀴즈(정답이면 황금 왕관) / 숨은 오브젝트 → 교육 팁·응원 쪽지
- **방명록**: 새 글을 남기면 3D 방명록 보드에 알록달록 포스트잇으로 붙고, 최신 글에는 금빛 별이 빛나요.
- **8F 스카이라운지**: 원목 슬랫 월 · 서가 간접조명 · 낮/노을/밤 하늘(별·초승달·도시 야경) · 망원경·미니 트로피·응원 우체통 · 부클레 독서석
- **자료실 좋아요**: 표지 상세의 `❤️ 좋아요` → 이 기기에 저장, 좋아요 받은 자료에는 3D 서가 금빛 별 배지
- **비서 인사**: 2F~8F의 비서·느림표를 누르면 고개 끄덕이며 3초간 인사 말풍선
- `sw.js` 캐시 버전 `ai-office-v1.5.0`
