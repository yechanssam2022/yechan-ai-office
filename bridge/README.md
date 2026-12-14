# PC 브리지 — Claude Code / Codex와 비서실 대화방 연결

집 PC가 켜져 있는 동안, 이미 쓰고 있는 **Claude Code(Pro 구독)** 또는 **Codex** CLI가
비서실의 대화방을 읽고 스스로 답하게 하는 작은 프로그램입니다.
추가 API 결제는 없습니다. (구독 CLI만 씁니다)

| 스크립트 | 연결되는 방 | 하는 일 |
| --- | --- | --- |
| `bridge/claude-bridge.mjs` | 4F 클로드 · 6F 회의실 | 새 메시지에 구조·검증 관점으로 답, 역할 분담 실행 로그 |
| `bridge/codex-bridge.mjs` | 5F 지피티 · 6F 회의실 | 자료조사·비교·자동화 관점으로 답 |

> PC가 꺼져 있어도 화면은 그대로 쓸 수 있습니다. 6F 회의실의 4자 비교는
> `ai-chat`(Gemini)이, 그것도 안 되면 역할별 **초안**이 대신 채웁니다.

---

## 1. 준비물

1. **Node.js 18 이상** — https://nodejs.org (설치 후 새 PowerShell 창에서 `node -v` 확인)
2. **Claude Code CLI** — PowerShell에서 `claude --version` 이 나오면 준비 완료
   (없으면 `npm install -g @anthropic-ai/claude-code` 후 `claude` 로그인)
3. **Codex CLI(선택)** — `codex --version` 이 나오면 준비 완료
4. **Supabase 값 3개**
   - `SUPABASE_URL` — 예: `https://kpdxrmvclmgyesnzgngp.supabase.co`
   - `SUPABASE_ANON_KEY` — `src/config.js`의 공개(anon) 키와 같은 값
   - 대표님 계정 `OWNER_EMAIL`, `OWNER_PASSWORD`
     (브리지는 **대표님 계정으로 로그인**해 RLS를 통과합니다. anon 키만으로는 개인 방을 읽을 수 없어요.)
5. **표 만들기** — Supabase SQL Editor에서 `supabase/cafe_guestbook.sql`을 한 번 실행
   (`room_messages` 표가 있어야 브리지가 읽고 씁니다)

---

## 2. 실행 (Windows PowerShell)

프로젝트 폴더에서:

```powershell
$env:SUPABASE_URL="https://xxxx.supabase.co"
$env:SUPABASE_ANON_KEY="sb_publishable_..."
$env:OWNER_EMAIL="yechanssam2022@gmail.com"
$env:OWNER_PASSWORD="비밀번호"

node bridge/claude-bridge.mjs
```

Codex까지 켜려면 **창을 하나 더 열고**:

```powershell
$env:SUPABASE_URL="https://xxxx.supabase.co"
$env:SUPABASE_ANON_KEY="sb_publishable_..."
$env:OWNER_EMAIL="yechanssam2022@gmail.com"
$env:OWNER_PASSWORD="비밀번호"

node bridge/codex-bridge.mjs
```

정상이면 이런 줄이 보입니다.

```
[09:00:01] 로그인 완료 · yechanssam2022@gmail.com
[09:00:03] CLI 연결 확인 완료
[09:00:03] 클로드 브리지 시작 · 방: 4f, 6f
```

이제 비서실 4F·5F·6F 방에 글을 남기면 25초 뒤쯤 답이 달립니다.

### 한 번만 점검하기 (테스트)

```powershell
$env:BRIDGE_ONCE="1"     # 한 바퀴만 돌고 종료
node bridge/claude-bridge.mjs
```

CLI 없이 연결만 확인하려면:

```powershell
$env:BRIDGE_DRY_RUN="1"  # CLI 대신 가짜 답변을 올립니다
node bridge/claude-bridge.mjs
```

---

## 3. 설정 값 (모두 선택)

| 환경 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `BRIDGE_ROOMS` | `4f,6f` (클로드) / `5f,6f` (코덱스) | 감시할 방 (`3f`,`4f`,`5f`,`6f`) |
| `ANSWER_AFTER_SECONDS` | `25` | 쌤작업실 메시지에 답하기까지 기다리는 시간 |
| `POLL_SECONDS` | `8` | 새 메시지를 확인하는 주기 |
| `BRIDGE_CLI_TIMEOUT_SECONDS` | `180` | CLI 응답 최대 대기 |
| `CLAUDE_BIN` / `CODEX_BIN` | `claude` / `codex` | CLI 실행 파일 이름·경로 |
| `BRIDGE_ONCE` | (없음) | `1`이면 한 바퀴만 실행 |
| `BRIDGE_DRY_RUN` | (없음) | `1`이면 CLI 없이 흐름만 확인 |

---

## 4. 무엇을 하나요?

- **4F/5F 방**: 쌤작업실 메시지에 아직 답이 없으면, 25초 뒤 각자의 관점으로 답합니다.
- **6F 회의실**: 안건(`question`)이 올라오고 25초 안에 답이 없으면 브리지가 자기 관점 답변(`answer`)을 올립니다.
  (브라우저가 먼저 Gemini로 4개 답변을 만들면 브리지는 조용히 쉽니다.)
- **역할 분담(`assignment`)**: 채택하면 생기는 `[피클 담당] [뮤즈 담당] …` 카드를 읽고,
  바로 할 수 있는 첫 3단계를 `worklog`로 남깁니다.

## 5. 자동 시작 (선택)

Windows 작업 스케줄러 → **기본 작업 만들기** → 트리거 `로그온할 때` → 동작 `프로그램 시작`
→ 프로그램 `powershell.exe`, 인수:

```
-NoProfile -WindowStyle Hidden -Command "cd C:\경로\yechan-ai-office; ...; node bridge/claude-bridge.mjs"
```

비밀번호를 파일에 남기기 싫다면, PowerShell 프로필에 `$env:` 값을 넣지 말고
**사용자 환경 변수**(Windows 설정 → 환경 변수)에 등록해 두는 편이 안전합니다.

## 6. 문제가 생기면

| 증상 | 확인 |
| --- | --- |
| `로그인 실패` | `OWNER_EMAIL`/`OWNER_PASSWORD`, Supabase Authentication → Users에 사용자가 있는지 |
| `room_messages` 관련 404 | `supabase/cafe_guestbook.sql`을 SQL Editor에서 실행 |
| `claude 실행 실패` | 새 PowerShell에서 `claude --version` 확인, 처음이면 `claude` 로 로그인 |
| 답이 안 달림 | 방 이름(`4f`, `5f`, `6f`), `ANSWER_AFTER_SECONDS`, 창이 켜져 있는지 |
| 답이 두 번 달림 | 브라우저 Gemini 답변과 브리지가 겹칠 수 있어요. `ANSWER_AFTER_SECONDS`를 60 이상으로 늘리면 됩니다. |

## 7. 보안

- 브리지는 **대표님 계정으로만** 로그인하고, 그 토큰으로만 표를 읽고 씁니다.
- `service_role`(비밀) 키는 쓰지 않습니다. 웹 코드에도 넣지 않습니다.
- `.env` 파일이나 스크립트에 비밀번호를 저장했다면 그 파일은 공유·커밋하지 마세요.
