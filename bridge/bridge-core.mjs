/**
 * AI 비서실 · PC 브리지 공통 모듈
 * ------------------------------------------------------------
 *  PC에서 도는 Claude Code / Codex CLI를 Supabase 대화방과 연결합니다.
 *  · 대표님 계정으로 로그인해 room_messages 를 읽고/쓰기 (RLS 통과)
 *  · 쌤작업실 메시지에 아직 답이 없으면 CLI로 답을 만들어 올립니다.
 *  · 6F 회의실 안건(question)에 답이 없으면 이 브리지가 자기 관점 답변을 올립니다.
 *  · 6F 역할 분담(assignment)은 실행 로그(worklog)로 남깁니다.
 *
 *  추가 API 과금 없음: 이미 쓰고 있는 Claude Pro / ChatGPT 구독 CLI만 사용합니다.
 */
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const env = process.env;

export const config = {
  supabaseUrl: String(env.SUPABASE_URL || env.SUPABASE_PROJECT_URL || '').replace(/\/$/, ''),
  anonKey: String(env.SUPABASE_ANON_KEY || env.SUPABASE_KEY || ''),
  email: String(env.OWNER_EMAIL || ''),
  password: String(env.OWNER_PASSWORD || ''),
  answerAfterMs: Number(env.ANSWER_AFTER_SECONDS || 25) * 1000,
  pollMs: Number(env.POLL_SECONDS || 8) * 1000,
  once: env.BRIDGE_ONCE === '1',
  dryRun: env.BRIDGE_DRY_RUN === '1',
  cliTimeoutMs: Number(env.BRIDGE_CLI_TIMEOUT_SECONDS || 180) * 1000,
};

let accessToken = '';
let userId = '';

export function log(...args) {
  const time = new Date().toLocaleTimeString('ko-KR', { hour12: false });
  console.log('[' + time + ']', ...args);
}

export function assertConfig(required = ['supabaseUrl', 'anonKey', 'email', 'password']) {
  const missing = required.filter((key) => !config[key]);
  if (missing.length) {
    console.error('\n환경 변수가 없어요: ' + missing.join(', '));
    console.error('bridge/README.md의 예시처럼 .env 값을 먼저 채워 주세요.\n');
    process.exit(1);
  }
}

async function api(path, options = {}) {
  const url = config.supabaseUrl + path;
  const headers = Object.assign({
    apikey: config.anonKey,
    Authorization: 'Bearer ' + (accessToken || config.anonKey),
    'Content-Type': 'application/json',
  }, options.headers || {});
  const res = await fetch(url, Object.assign({}, options, { headers }));
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (err) { data = text; }
  if (!res.ok) {
    const message = data && typeof data === 'object' ? (data.message || data.hint || JSON.stringify(data)) : text;
    throw new Error('HTTP ' + res.status + ' · ' + message);
  }
  return data;
}

export async function signIn() {
  const res = await fetch(config.supabaseUrl + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: config.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: config.email, password: config.password }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || !data.access_token) {
    throw new Error('로그인 실패: ' + (data && (data.error_description || data.msg || data.message) || 'HTTP ' + res.status));
  }
  accessToken = data.access_token;
  userId = data.user && data.user.id;
  log('로그인 완료 ·', data.user && data.user.email);
  return data;
}

export async function fetchMessages(room, limit = 30) {
  const rows = await api('/rest/v1/room_messages?select=*&room=eq.' + encodeURIComponent(room) + '&order=created_at.desc&limit=' + limit);
  return Array.isArray(rows) ? rows.reverse() : [];
}

export async function postMessage(room, message) {
  const row = {
    room,
    speaker: String(message.speaker || '쌤작업실').slice(0, 40),
    role: String(message.role || '').slice(0, 30),
    kind: String(message.kind || 'message').slice(0, 20),
    content: String(message.content || '').slice(0, 4000),
    session_id: message.sessionId || null,
  };
  if (config.dryRun) {
    log('(dry-run) 올릴 메시지:', JSON.stringify(row).slice(0, 200));
    return row;
  }
  await api('/rest/v1/room_messages', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(row),
  });
  return row;
}

/** CLI 호출 (Claude Code · Codex) — stdin 파이프 전달로 Windows 인자 분리 원천 방지 */
export function runCli(kind, prompt) {
  const isWin = process.platform === 'win32';
  const bin = kind === 'codex' ? (env.CODEX_BIN || 'codex') : (env.CLAUDE_BIN || 'claude');
  // codex와 claude 모두 인자로 긴 문자열을 넘기면 Windows cmd(shell: true)에서 잘리므로,
  // 인자는 플래그만 넘기고 프롬프트 전체는 stdin으로 안전하게 흘려보냅니다.
  const isCodex = kind === 'codex';
  const args = isCodex
    ? ['exec', '--skip-git-repo-check', '-']
    : ['-p', '--output-format', 'text'];
  if (config.dryRun) {
    return Promise.resolve('[dry-run] ' + prompt.slice(0, 120) + ' …');
  }
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['pipe', 'pipe', 'pipe'], shell: isWin });
    let out = '';
    let errOut = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(bin + ' 응답이 ' + Math.round(config.cliTimeoutMs / 1000) + '초를 넘어 중단했어요.'));
    }, config.cliTimeoutMs);
    if (child.stdin) {
      child.stdin.write(String(prompt || ''), 'utf8');
      child.stdin.end();
    }
    child.stdout.on('data', (chunk) => { out += chunk.toString(); });
    child.stderr.on('data', (chunk) => { errOut += chunk.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(new Error(bin + ' 실행 실패: ' + err.message));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0 && !out.trim()) {
        reject(new Error(bin + ' 종료 코드 ' + code + '\n' + errOut.slice(0, 300)));
        return;
      }
      resolve(out.trim());
    });
  });
}

function getLocalBlogContext() {
  const p = resolve(__dirname, 'blog_context.md');
  if (existsSync(p)) {
    try { return readFileSync(p, 'utf8'); } catch (e) {}
  }
  return '';
}

function personaPrompt(persona, room, message) {
  const blogData = getLocalBlogContext();
  const blogSection = blogData ? ['\n[참고 데이터: 느린학습자 배움연구소 블로그 26편 목록]', blogData.slice(0, 3000), ''].join('\n') : '';

  return [
    '[AI 비서실 · ' + room + ' · ' + persona.name + ']',
    '당신은 쌤작업실(충남 당진 송산초 교사, 느린학습자 배움연구소 @setstudioo 운영)의 ' + persona.name + '입니다.',
    '역할: ' + persona.lens,
    blogSection,
    '쌤작업실의 메시지:',
    message,
    '',
    '답변 규칙: 한국어, 6문장 이내, 바로 실행할 수 있는 구체적 순서·준비물·다음 행동 중심.',
    '모르면 모른다고 말하고, 확인이 필요한 것은 한 가지만 물어보세요.',
  ].join('\n');
}

/**
 * 대화방 한 곳을 한 번 점검합니다.
 *  - 답 없는 쌤작업실 메시지 → CLI 답변
 *  - 답 없는 회의 안건(question) → 내 관점 answer
 *  - 처리 안 된 역할 분담(assignment) → worklog 한 줄
 */
export async function pollRoom(room, persona) {
  let rows;
  try {
    rows = await fetchMessages(room, 40);
  } catch (err) {
    log('[' + room + '] 메시지를 읽지 못했어요:', err.message);
    return 0;
  }
  const now = Date.now();
  const bridgeRoles = ['bridge', 'bridge-claude', 'bridge-codex', 'claude', 'gpt', 'muse', 'pickle'];
  const isBridge = (row) => bridgeRoles.indexOf(row.role) >= 0 || /브리지|클로드|지피티|뮤즈|느림표|피클/.test(row.speaker || '');
  let acted = 0;

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (row.speaker !== '쌤작업실') continue;
    const age = now - new Date(row.created_at).getTime();
    if (age < config.answerAfterMs) continue;
    const later = rows.slice(i + 1);
    const answeredByMe = later.some((r) => r.role === persona.id || (r.speaker && r.speaker.indexOf(persona.name) >= 0));
    if (answeredByMe) continue;

    if (row.kind === 'assignment') {
      const prompt = '[역할 분담 실행] ' + row.content + '\n\n위 역할을 실제로 진행한다고 가정하고, 지금 바로 할 수 있는 첫 3단계와 필요한 준비물을 6줄 이내로 정리해 주세요.';
      try {
        const reply = await runCli(persona.cli || 'claude', prompt);
        await postMessage(room, { speaker: '@' + persona.name, role: persona.id, kind: 'worklog', content: reply || '(빈 응답)', sessionId: row.session_id });
        log('[' + room + '] 역할 분담 실행 로그를 남겼어요.');
        acted += 1;
      } catch (err) {
        log('[' + room + '] 역할 분담 실행 실패:', err.message);
      }
      continue;
    }

    const prompt = personaPrompt(persona, room, row.content);
    try {
      log('[' + room + '] 새 메시지에 답하는 중… "' + String(row.content).slice(0, 40) + '"');
      const reply = await runCli(persona.cli || 'claude', prompt);
      if (!reply || /Not logged in|login/i.test(reply)) {
        log('[' + room + '] 로그인 필요 또는 빈 응답이라 단톡방에 올리지 않습니다.');
        continue;
      }
      const kind = row.kind === 'question' ? 'answer' : 'message';
      await postMessage(room, { speaker: '@' + persona.name, role: persona.id, kind, content: reply, sessionId: row.session_id });
      log('[' + room + '] 답변을 올렸어요.');
      acted += 1;
    } catch (err) {
      log('[' + room + '] 답변 실패:', err.message);
    }
  }
  return acted;
}

export async function loop(rooms, persona) {
  assertConfig();
  try {
    await signIn();
  } catch (err) {
    console.error('\n' + err.message);
    console.error('OWNER_EMAIL / OWNER_PASSWORD(대표님 계정)와 SUPABASE_URL·ANON_KEY를 확인해 주세요.\n');
    process.exit(1);
  }
  log(persona.name + ' 브리지 시작 · 방:', rooms.join(', '), config.dryRun ? '(dry-run)' : '');
  if (!config.dryRun) {
    try {
      await runCli(persona.cli || 'claude', '연결 확인: "준비 완료"라고만 답하세요.');
      log('CLI 연결 확인 완료');
    } catch (err) {
      console.error('\n' + err.message);
      console.error('CLI가 없다면 README의 "CLI 없이 화면만 볼 때"를 참고하세요. (화면은 Gemini 초안으로도 동작합니다)\n');
    }
  }
  let running = true;
  process.on('SIGINT', () => {
    running = false;
    log('브리지를 멈춥니다. (Ctrl+C)');
    process.exit(0);
  });
  while (running) {
    let acted = 0;
    for (let i = 0; i < rooms.length; i += 1) {
      acted += await pollRoom(rooms[i], persona);
    }
    if (config.once) break;
    if (!acted) await new Promise((resolve) => setTimeout(resolve, config.pollMs));
  }
  log('브리지 종료');
}
