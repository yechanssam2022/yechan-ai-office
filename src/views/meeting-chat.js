/**
 * 6F 회의실 — 💬 4자 단톡방 (카카오톡 스타일 통합 채팅창)
 * ------------------------------------------------------------
 *  · 대표님(오른쪽 노란 말풍선) + 피클·느림표·클로드·지피티(왼쪽 프로필 말풍선)가
 *    한 방에서 대화하는 카톡 단톡방 화면입니다.
 *  · 저장소: Supabase `room_messages` 표를 그대로 씁니다.
 *    - 표의 `room` 열은 check 제약으로 '3f'~'7f'만 허용하므로,
 *      화면의 논리 방 이름 `room_key = '6f-meeting'` 은 표의 `room = '6f'` 로 매핑됩니다.
 *      (PC 브리지 · 4자 비교 회의록과 같은 방을 쓰기 때문에 서로의 말이 바로 보입니다.)
 *  · 로그인 전/오프라인에서는 이 브라우저(localStorage `yechan-office:room:6f-meeting`)에
 *    쌓이고, 로그인하면 5초마다 room_messages 를 다시 읽어 다른 AI의 답을 바로 그립니다.
 *  · 스타일은 이 모듈이 문서에 한 번만 주입합니다(styles.css 를 건드리지 않습니다).
 */
import { APP_CONFIG } from '../config.js';
import { escapeHtml, toast } from '../lib/ui.js';

const TALK_KEY = '6f-meeting';          // 화면·로컬 기록에서 쓰는 방 이름
const DB_ROOM = '6f';                   // room_messages.room (check 제약: 3f~7f)
const LOCAL_KEY = 'yechan-office:room:' + TALK_KEY;
const POLL_MS = 5000;
const STYLE_ID = 'meeting-chat-style';

/* ── 참여자 정의 (카톡 프로필·색상) ─────────────────────────── */
export const TALK_PARTICIPANTS = [
  { key: 'user', name: '대표님', emoji: '👑', note: '쌤작업실' },
  { key: 'pickle', name: '피클', emoji: '🥒', note: '현장·실무' },
  { key: 'muse', name: '느림표', emoji: '🐢', note: '인스타·릴스' },
  { key: 'claude', name: '클로드', emoji: '💻', note: '구조·검증' },
  { key: 'gpt', name: '지피티', emoji: '📊', note: '자료·자동화' },
];

export function participantOf(key) {
  return TALK_PARTICIPANTS.find((p) => p.key === key) || null;
}

/* ── 저장소 ─────────────────────────────────────────────────── */

function baseUrl() {
  const url = String((APP_CONFIG && APP_CONFIG.supabaseUrl) || '').trim().replace(/\/$/, '');
  return /^https:\/\/.+\.supabase\.co$/.test(url) ? url : '';
}

function anonKey() {
  return String((APP_CONFIG && APP_CONFIG.supabaseAnonKey) || '');
}

function readLocal() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (err) {
    return [];
  }
}

function writeLocal(list) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(-200))); } catch (err) { /* 저장 공간 없음 */ }
}

function localRow(row) {
  return Object.assign({
    id: 'local-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    room: TALK_KEY,
    created_at: new Date().toISOString(),
    local: true,
  }, row);
}

function fingerprint(row) {
  const at = new Date(row.created_at || 0).getTime();
  const bucket = Number.isNaN(at) ? 0 : Math.round(at / 120000);
  return [row.speaker || '', row.kind || '', String(row.content || '').slice(0, 200), bucket].join('\u0001');
}

/** 원격(room_messages) + 이 브라우저 기록을 합칩니다. 같은 말이 두 번 보이지 않게 지문으로 걸러요. */
function mergeRows(remote, local) {
  const out = [];
  const seen = new Set();
  const push = (row) => {
    if (!row) return;
    const fp = fingerprint(row);
    if (seen.has(fp)) return;
    seen.add(fp);
    out.push(row);
  };
  (remote || []).forEach(push);
  (local || []).forEach(push);
  out.sort((a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime());
  return out;
}

async function fetchRemote(token) {
  const base = baseUrl();
  if (!base || !token) return { ok: false, skipped: true, rows: [] };
  try {
    const res = await fetch(base + '/rest/v1/room_messages?select=*&room=eq.' + encodeURIComponent(DB_ROOM)
      + '&order=created_at.asc&limit=200', {
      headers: {
        apikey: anonKey(),
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
    });
    const data = await res.json().catch(() => null);
    if (res.ok && Array.isArray(data)) return { ok: true, rows: data };
    return { ok: false, rows: [], status: res.status, error: data && (data.message || data.hint) };
  } catch (err) {
    return { ok: false, rows: [], offline: true, error: String(err && err.message ? err.message : err) };
  }
}

async function postRemote(row, token) {
  const base = baseUrl();
  if (!base || !token) return { ok: false, skipped: true };
  try {
    const res = await fetch(base + '/rest/v1/room_messages', {
      method: 'POST',
      headers: {
        apikey: anonKey(),
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(row),
    });
    if (res.ok) return { ok: true };
    const data = await res.json().catch(() => null);
    return { ok: false, status: res.status, error: data && (data.message || data.hint) };
  } catch (err) {
    return { ok: false, offline: true, error: String(err && err.message ? err.message : err) };
  }
}

/* ── 말한 사람 판별 (sender · role · speaker 어느 쪽이 와도) ──── */

const SENDER_ALIASES = {
  user: 'user', owner: 'user', '대표': 'user', '대표님': 'user', '쌤작업실': 'user',
  pickle: 'pickle', '피클': 'pickle',
  muse: 'muse', '뮤즈': 'muse', '느림표': 'muse', 'bridge-muse': 'muse',
  claude: 'claude', '클로드': 'claude', 'bridge-claude': 'claude',
  gpt: 'gpt', '지피티': 'gpt', 'chatgpt': 'gpt', 'codex': 'gpt', 'bridge-codex': 'gpt',
};

export function senderOf(row) {
  const explicit = SENDER_ALIASES[String(row.sender || '').trim().toLowerCase()];
  if (explicit) return explicit;
  const role = String(row.role || '').trim().toLowerCase();
  if (SENDER_ALIASES[role]) return SENDER_ALIASES[role];
  if (/bridge/i.test(role)) {
    if (/muse/i.test(role)) return 'muse';
    if (/codex/i.test(role)) return 'gpt';
    return 'claude';
  }
  const name = String(row.speaker || '').replace(/^@/, '').trim();
  if (!name || name === '쌤작업실' || name === '대표님') return 'user';
  if (name.indexOf('피클') >= 0) return 'pickle';
  if (name.indexOf('느림표') >= 0 || name.indexOf('뮤즈') >= 0) return 'muse';
  if (name.indexOf('클로드') >= 0) return 'claude';
  if (name.indexOf('지피티') >= 0 || /gpt|codex|chatgpt/i.test(name)) return 'gpt';
  return 'etc';
}

const KIND_TAG = {
  question: '안건',
  answer: '답변',
  assignment: '역할 분담',
  worklog: '실행 로그',
};

/* ── 시간 표기 (카톡처럼 "오후 2:03") ───────────────────────── */

export function timeLabel(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  const ampm = h < 12 ? '오전' : '오후';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return ampm + ' ' + hour12 + ':' + String(d.getMinutes()).padStart(2, '0');
}

function dayLabel(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const week = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + week + '요일';
}

function dayKeyOf(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

/* ── 스타일 (한 번만 주입) ──────────────────────────────────── */

const CSS = `
.mc-shell { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; border-radius: 18px; overflow: hidden;
  border: 1px solid #b9cfdd; background: #bdd4e3; box-shadow: 0 10px 26px rgba(66, 92, 112, 0.16); }
.mc-head { flex: 0 0 auto; padding: 9px 11px 8px; background: linear-gradient(180deg, #f7fbfe, #eaf3f9); border-bottom: 1px solid #c6dae6; }
.mc-head-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.mc-title { font-size: 13px; font-weight: 800; color: #24404f; letter-spacing: -0.02em; }
.mc-live { font-size: 9.5px; font-weight: 700; color: #2f7d72; background: #e2f2ec; border: 1px solid #c5e5da; border-radius: 999px; padding: 2px 7px; white-space: nowrap; }
.mc-live.off { color: #8a6a2a; background: #fbf0da; border-color: #eed9b0; }
.mc-live.bad { color: #a34b38; background: #fbe7e0; border-color: #f2cfc4; }
.mc-badges { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
.mc-badge { display: inline-flex; align-items: center; gap: 3px; padding: 3px 8px; border-radius: 999px; font-size: 9.5px; font-weight: 800;
  background: #fff; border: 1px solid #d3e2ec; color: #3d5a6a; }
.mc-badge.user { background: #fff6c9; border-color: #f2dd7f; color: #6b5a05; }
.mc-badge.pickle { background: #e6f8f0; border-color: #bde8d6; color: #10724f; }
.mc-badge.muse { background: #e9f6e5; border-color: #c3e3b8; color: #2c6b32; }
.mc-badge.claude { background: #fdeee6; border-color: #f3cfbc; color: #8a4526; }
.mc-badge.gpt { background: #e5f3fa; border-color: #bcdff0; color: #16607e; }
.mc-badge i { font-style: normal; }

.mc-feed { flex: 1 1 auto; min-height: 160px; overflow-y: auto; overscroll-behavior: contain; padding: 12px 10px 14px;
  display: flex; flex-direction: column; gap: 9px;
  background:
    radial-gradient(circle at 12% 6%, rgba(255,255,255,0.55), transparent 42%),
    radial-gradient(circle at 88% 94%, rgba(255,255,255,0.4), transparent 46%),
    linear-gradient(180deg, #c9dfeb 0%, #b7d0e0 100%); }
.mc-day { align-self: center; margin: 2px 0 4px; padding: 4px 12px; border-radius: 999px; font-size: 9.5px; font-weight: 700;
  color: #45616f; background: rgba(255, 255, 255, 0.72); border: 1px solid rgba(255, 255, 255, 0.9); }
.mc-empty { margin: auto; text-align: center; padding: 16px 14px; border-radius: 16px; background: rgba(255,255,255,0.86);
  border: 1px solid rgba(255,255,255,0.95); box-shadow: 0 8px 20px rgba(66, 92, 112, 0.12); max-width: 320px; }
.mc-empty-emoji { font-size: 26px; line-height: 1; }
.mc-empty p { margin: 8px 0 0; font-size: 11.5px; line-height: 1.6; color: #3d5a6a; font-weight: 700; }

.mc-row { display: flex; gap: 7px; align-items: flex-start; max-width: 92%; }
.mc-row.me { align-self: flex-end; }
.mc-row.etc { --pc: #7d858d; --pb: #ffffff; --pborder: #e2e6ea; --ptag: #eef1f4; }
.mc-row.s-pickle { --pc: #1f8f68; --pb: #ffffff; --pborder: #cdeee0; --ptag: #e7f7f0; }
.mc-row.s-muse { --pc: #358a4b; --pb: #ffffff; --pborder: #d2ebcd; --ptag: #ebf7e8; }
.mc-row.s-claude { --pc: #b25f3c; --pb: #fffdfb; --pborder: #f2d5c6; --ptag: #fdeee6; }
.mc-row.s-gpt { --pc: #2a7c98; --pb: #ffffff; --pborder: #cbe6f2; --ptag: #e6f4fa; }
.mc-avatar { flex: 0 0 auto; width: 34px; height: 34px; border-radius: 13px; display: grid; place-items: center; font-size: 17px;
  background: #fff; border: 1px solid var(--pborder, #dfe7ec); box-shadow: 0 2px 6px rgba(66, 92, 112, 0.14); }
.mc-row.s-pickle .mc-avatar { background: linear-gradient(160deg, #d9f7ea, #a9e7cf); }
.mc-row.s-muse .mc-avatar { background: linear-gradient(160deg, #e2f6da, #b6e3a6); }
.mc-row.s-claude .mc-avatar { background: linear-gradient(160deg, #fde8dc, #f6c4a9); }
.mc-row.s-gpt .mc-avatar { background: linear-gradient(160deg, #ddf1fa, #aedcf0); }
.mc-avatar.ghost { visibility: hidden; }
.mc-body { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.mc-name { font-size: 9.5px; font-weight: 800; color: var(--pc, #5c6b75); }
.mc-name b { font-weight: 800; }
.mc-name em { font-style: normal; font-weight: 600; color: #788a95; margin-left: 3px; }
.mc-line { display: flex; align-items: flex-end; gap: 5px; }
.mc-row.me .mc-line { justify-content: flex-end; }
.mc-bubble { position: relative; max-width: 380px; padding: 8px 11px 9px; font-size: 12px; line-height: 1.6; color: #22313a;
  word-break: break-word; white-space: pre-wrap; background: var(--pb, #fff); border: 1px solid var(--pborder, #dfe7ec);
  border-radius: 4px 14px 14px 14px; box-shadow: 0 2px 6px rgba(66, 92, 112, 0.1); }
.mc-row.me .mc-bubble { background: #fee500; border-color: #f2d900; border-radius: 14px 4px 14px 14px; color: #2b2410;
  box-shadow: 0 2px 8px rgba(120, 100, 0, 0.18); }
.mc-tag { display: block; width: fit-content; margin: 0 0 4px; padding: 1px 6px; border-radius: 6px; font-size: 8.5px; font-weight: 800;
  color: var(--pc, #5c6b75); background: var(--ptag, #eef2f4); }
.mc-row.me .mc-tag { color: #7a6508; background: rgba(255, 255, 255, 0.6); }
.mc-time { flex: 0 0 auto; align-self: flex-end; margin-bottom: 2px; font-size: 8.5px; line-height: 1.2; color: #55707f; white-space: nowrap; }
.mc-system { align-self: center; max-width: 88%; margin: 2px 0; padding: 6px 12px; border-radius: 999px; font-size: 10px; font-weight: 700;
  text-align: center; line-height: 1.5; color: #37624a; background: rgba(255, 255, 255, 0.82); border: 1px solid #cfe6d8; }

.mc-composer { flex: 0 0 auto; display: flex; gap: 7px; align-items: flex-end; padding: 8px 9px;
  background: #f7fbfe; border-top: 1px solid #c6dae6; }
.mc-input { flex: 1; min-height: 38px; max-height: 104px; resize: none; padding: 9px 11px; font-size: 12px; line-height: 1.45;
  border-radius: 12px; border: 1px solid #cbdde8; background: #fff; color: #22313a; outline: none; }
.mc-input:focus { border-color: #8fc0d8; box-shadow: 0 0 0 3px rgba(143, 192, 216, 0.22); }
.mc-send { flex: 0 0 auto; height: 38px; min-width: 58px; padding: 0 13px; border-radius: 12px; border: 1px solid #e0cc00;
  background: linear-gradient(180deg, #ffec46, #fee500); color: #3a3202; font-size: 12px; font-weight: 800; }
.mc-send:hover { filter: brightness(1.03); }
.mc-send:active { transform: translateY(1px); }
.mc-send[disabled] { opacity: 0.55; cursor: default; }
.mc-hint { flex: 0 0 auto; margin: 0; padding: 0 10px 7px; font-size: 8.5px; color: #6d8593; background: #f7fbfe; text-align: right; }

.meeting-switch { display: flex; flex: 0 0 auto; gap: 5px; padding: 2px 2px 8px; }
.meeting-tab { flex: 1 1 0; border: 1px solid #e7d6c3; background: #fffaf3; color: #6d5a4a; padding: 8px 6px;
  border-radius: 12px; font-size: 11.5px; font-weight: 800; letter-spacing: -0.02em; }
.meeting-tab:hover { background: #fff4e6; }
.meeting-tab.active { background: var(--accent-soft, #fbe7db); border-color: #efcbb6; color: var(--accent-dark, #b85f37); }
.meeting-tab[data-meeting-tab="chat"].active { background: linear-gradient(180deg, #ffef7a, #fee500); border-color: #eed75c; color: #4a3d00; }
.meeting-view.mc-mode { display: flex; flex-direction: column; height: 100%; min-height: 0; padding: 6px 3px 8px; }
.meeting-view.mc-mode .meeting-tab-host { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
@media (max-width: 980px) {
  .mc-bubble { max-width: 72vw; font-size: 13px; }
  .mc-input { font-size: 15px; }
  .mc-feed { min-height: 120px; }
  .mc-hint { display: none; }
  .mc-name { font-size: 10px; }
  .mc-time { font-size: 9px; }
}
`;

export function ensureMeetingChatStyle() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

/* ── 화면 ───────────────────────────────────────────────────── */

export function createMeetingChat(app) {
  ensureMeetingChatStyle();
  const el = document.createElement('div');
  el.className = 'mc-shell';
  el.setAttribute('data-meeting-chat', TALK_KEY);

  const state = {
    loading: true,
    rows: [],
    sending: false,
    live: 'off',      // on(원격 연결) · off(이 브라우저만) · bad(연결 지연)
    signature: '',
  };
  let timer = null;
  let pollBusy = false;
  let mounted = false;

  function token() { return app && app.token ? app.token() : ''; }

  function shellHtml() {
    return '<header class="mc-head">' +
        '<div class="mc-head-top">' +
          '<span class="mc-title">💬 6F 4자 단톡방</span>' +
          '<span class="mc-live off" data-mc-live>이 브라우저에 저장 중</span>' +
        '</div>' +
        '<div class="mc-badges">' + TALK_PARTICIPANTS.map((p) =>
          '<span class="mc-badge ' + p.key + '"><i>' + p.emoji + '</i>' + escapeHtml(p.name) + '</span>').join('') +
        '</div>' +
      '</header>' +
      '<div class="mc-feed" data-mc-feed role="log" aria-live="polite" aria-label="6F 4자 단톡방 대화"></div>' +
      '<form class="mc-composer" data-mc-form>' +
        '<textarea class="mc-input" data-mc-input rows="1" maxlength="2000" ' +
          'placeholder="대표님, 4자 단톡방에 메시지 보내기" aria-label="메시지 입력"></textarea>' +
        '<button type="submit" class="mc-send" data-mc-send>전송</button>' +
      '</form>' +
      '<p class="mc-hint">Enter 전송 · Shift+Enter 줄바꿈 · 5초마다 새 메시지를 확인해요</p>';
  }

  function feedHtml() {
    if (state.loading) {
      return '<div class="mc-empty"><div class="mc-empty-emoji">💬</div><p>대화를 불러오는 중이에요…</p></div>';
    }
    const rows = state.rows || [];
    if (!rows.length) {
      return '<div class="mc-empty"><div class="mc-empty-emoji">💬</div>' +
        '<p>6F 4자 단톡방이 열렸어요. 대표님이 먼저 말씀을 시작해 보세요!</p></div>';
    }
    const parts = [];
    let lastDay = '';
    let prevSender = '';
    let prevAt = 0;
    rows.forEach((row) => {
      const at = new Date(row.created_at || 0).getTime();
      const day = dayKeyOf(row.created_at);
      if (day && day !== lastDay) {
        parts.push('<div class="mc-day">' + escapeHtml(dayLabel(row.created_at)) + '</div>');
        lastDay = day;
        prevSender = '';
      }
      if (row.kind === 'adopt') {
        parts.push('<div class="mc-system">' + escapeHtml(row.content || '') + '</div>');
        prevSender = '';
        return;
      }
      const who = senderOf(row);
      const sameSender = who === prevSender && Math.abs(at - prevAt) < 120000;
      prevSender = who;
      prevAt = at;
      parts.push(rowHtml(row, who, sameSender));
    });
    return parts.join('');
  }

  function rowHtml(row, who, sameSender) {
    const person = participantOf(who);
    const name = person ? person.name : (String(row.speaker || '참여자').replace(/^@/, '') || '참여자');
    const emoji = person ? person.emoji : '🙂';
    const note = person && person.note ? person.note : '';
    const tag = KIND_TAG[row.kind] ? '<span class="mc-tag">' + escapeHtml(KIND_TAG[row.kind]) + '</span>' : '';
    const text = escapeHtml(row.content || '').replace(/\n/g, '<br>');
    const time = timeLabel(row.created_at);
    const mine = who === 'user';
    if (mine) {
      return '<div class="mc-row me s-user">' +
          '<div class="mc-line">' +
            '<time class="mc-time">' + escapeHtml(time) + '</time>' +
            '<div class="mc-bubble">' + tag + text + '</div>' +
          '</div>' +
        '</div>';
    }
    return '<div class="mc-row them ' + (person ? 's-' + who : 'etc') + '">' +
        (sameSender ? '<div class="mc-avatar ghost" aria-hidden="true"></div>'
          : '<div class="mc-avatar" aria-hidden="true">' + emoji + '</div>') +
        '<div class="mc-body">' +
          (sameSender ? '' : '<span class="mc-name"><b>' + escapeHtml(name) + '</b>' + (note ? '<em>' + escapeHtml(note) + '</em>' : '') + '</span>') +
          '<div class="mc-line">' +
            '<div class="mc-bubble">' + tag + text + '</div>' +
            '<time class="mc-time">' + escapeHtml(time) + '</time>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function liveHtml() {
    if (state.live === 'on') return { cls: 'mc-live', text: '🟢 실시간 연결' };
    if (state.live === 'bad') return { cls: 'mc-live bad', text: '🟠 연결 지연 · 다시 확인 중' };
    return { cls: 'mc-live off', text: '🟡 이 브라우저에만 저장' };
  }

  function paintFeed(forceBottom) {
    const feed = el.querySelector('[data-mc-feed]');
    if (!feed) return;
    const nearBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 90;
    const signature = state.loading ? 'loading' : state.rows.map((r) => r.id || fingerprint(r)).join('|');
    const changed = signature !== state.signature;
    if (changed) {
      state.signature = signature;
      feed.innerHTML = feedHtml();
    }
    const live = el.querySelector('[data-mc-live]');
    if (live) {
      const info = liveHtml();
      live.className = info.cls;
      live.textContent = info.text;
    }
    if (forceBottom || nearBottom) feed.scrollTop = feed.scrollHeight;
  }

  async function refresh(forceBottom) {
    if (pollBusy) return state.rows;
    pollBusy = true;
    const tok = token();
    const remote = tok ? await fetchRemote(tok) : { ok: false, skipped: true, rows: [] };
    const local = readLocal();
    state.rows = mergeRows(remote.rows || [], local);
    state.loading = false;
    if (remote.ok) state.live = 'on';
    else state.live = remote.skipped ? 'off' : 'bad';
    paintFeed(!!forceBottom);
    pollBusy = false;
    return state.rows;
  }

  function autoGrow(input) {
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 104) + 'px';
  }

  async function send(text) {
    const content = String(text || '').trim();
    if (!content || state.sending) return;
    const row = {
      room: DB_ROOM,
      speaker: '쌤작업실',
      role: 'owner',
      kind: 'message',
      content: content.slice(0, 2000),
      session_id: null,
    };
    state.sending = true;
    const btn = el.querySelector('[data-mc-send]');
    if (btn) { btn.disabled = true; btn.textContent = '…'; }
    // 화면에는 바로 보여 주고, 원격 저장이 되면 이 브라우저 사본은 지워 중복을 막습니다.
    const staged = localRow(row);
    const list = readLocal();
    list.push(staged);
    writeLocal(list);
    state.rows = mergeRows((state.rows || []).filter((r) => !r.local), readLocal());
    state.signature = '';
    paintFeed(true);

    const res = await postRemote(row, token());
    if (res.ok) {
      const rest = readLocal().filter((r) => r.id !== staged.id && fingerprint(r) !== fingerprint(staged));
      writeLocal(rest);
    } else if (!res.skipped) {
      toast('지금은 저장 연결이 안 되어 이 브라우저에 남겼어요. 로그인하면 새 메시지를 함께 봐요.', 'error');
    }
    state.sending = false;
    if (btn) { btn.disabled = false; btn.textContent = '전송'; }
    const input = el.querySelector('[data-mc-input]');
    if (input) { input.value = ''; autoGrow(input); input.focus(); }
    await refresh(true);
  }

  function bind() {
    const form = el.querySelector('[data-mc-form]');
    const input = el.querySelector('[data-mc-input]');
    if (input) {
      input.addEventListener('input', () => autoGrow(input));
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
          event.preventDefault();
          send(input.value);
        }
      });
    }
    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        send(input ? input.value : '');
      });
    }
  }

  return {
    el,
    mount(root) {
      if (!el.firstChild) {
        el.innerHTML = shellHtml();
        bind();
      }
      root.appendChild(el);
      mounted = true;
      state.signature = '';
      paintFeed(true);
      refresh(true);
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        if (mounted && typeof document !== 'undefined' && document.visibilityState === 'visible') refresh(false);
      }, POLL_MS);
    },
    refresh(forceBottom) {
      if (!mounted) return Promise.resolve([]);
      return refresh(forceBottom);
    },
    focusInput() {
      const input = el.querySelector('[data-mc-input]');
      if (input) input.focus();
    },
    destroy() {
      mounted = false;
      if (timer) clearInterval(timer);
      timer = null;
      if (el.parentNode) el.parentNode.removeChild(el);
    },
    get rows() { return state.rows; },
  };
}

export const MEETING_CHAT_KEY = TALK_KEY;
export const MEETING_CHAT_DB_ROOM = DB_ROOM;
export const MEETING_CHAT_LOCAL_KEY = LOCAL_KEY;
