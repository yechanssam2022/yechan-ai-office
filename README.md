# 🏢 쌤작업실 X 느린학습자 배움연구소 — 8층 빌딩

따뜻한 3D 미니어처 디오라마로 지은 **8층 AI 비서실**입니다.
예찬쌤의 피클 비서 6명과 달붕이(총괄), 그리고 뮤즈·클로드·지피티가 층마다 일합니다.

- **빌드 도구 없이** 바로 동작하는 ES Module + Three.js + Supabase 앱
- 아이폰 사파리 · 홈 화면(PWA) · PC 모두 대응
- **1F 카페와 8F 스카이라운지 자료실은 링크만 있으면 누구나** 3D로 둘러보고 방명록·자료신청을 남길 수 있어요
- **2F~7F는 3D 구경은 자유, 업무·일정·채팅 데이터는 예찬쌤 로그인 후에만** 열립니다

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
| **예찬쌤 로그인** | 1F~8F 모든 기능 — 비서 채팅·업무·일정·블로그·할 일·소장실 지시·급식·푸시·자료실 등록 |

- 2F~7F의 업무 화면은 로그인하지 않으면 **「🔒 보안 구역 · 예찬쌤 전용」 카드**로 잠깁니다.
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
| 2F~7F가 🔒 | 방문객 상태. `🔐 예찬쌤 로그인` |
| 4F/5F 답이 없음 | PC 브리지가 꺼져 있음 → `bridge/README.md` |
| 3D가 안 보임 | CDN 차단/오프라인 → 오른쪽 패널 기능은 그대로 동작 |

---

© 예찬쌤 · 느린학습자 배움연구소 · 쌤작업실(@setstudioo)
