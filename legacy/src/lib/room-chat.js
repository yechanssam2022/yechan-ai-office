/**
 * 층별 대화방 (3F 뮤즈 · 4F 클로드 · 5F 지피티 · 6F 회의실 · 7F 대표실)
 * ------------------------------------------------------------
 *  · room_messages 테이블(로그인한 대표님) 또는 이 브라우저(로컬)에 쌓입니다.
 *  · 4F/5F/6F는 PC의 Claude/Codex 브리지가 새 메시지를 읽어 자동으로 답합니다.
 *  · 테이블이 없어도 로컬 기록으로 이어지고 화면은 깨지지 않습니다.
 */
import { APP_CONFIG } from '../config.js';

const LOCAL_PREFIX = 'yechan-office:room:';

function baseUrl() {
  const url = String(APP_CONFIG.supabaseUrl || '').trim().replace(/\/$/, '');
  return /^https:\/\/.+\.supabase\.co$/.test(url) ? url : '';
}

function localList(room) {
  try {
    const raw = localStorage.getItem(LOCAL_PREFIX + room);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (err) {
    return [];
  }
}

function localPush(room, row) {
  const list = localList(room);
  const value = Object.assign({
    id: 'local-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    room,
    created_at: new Date().toISOString(),
    local: true,
  }, row);
  list.push(value);
  try { localStorage.setItem(LOCAL_PREFIX + room, JSON.stringify(list.slice(-180))); } catch (err) { /* 저장 공간 없음 */ }
  return value;
}

export function localRows(room) {
  return localList(room);
}

export async function listRoom(room, opts = {}) {
  const token = opts.token || '';
  const local = localList(room);
  const base = baseUrl();
  if (!base || !token) return { ok: true, rows: local, local: true };
  try {
    const res = await fetch(base + '/rest/v1/room_messages?select=*&room=eq.' + encodeURIComponent(room) + '&order=created_at.asc&limit=' + Number(opts.limit || 150), {
      headers: {
        apikey: APP_CONFIG.supabaseAnonKey,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
    });
    const data = await res.json().catch(() => null);
    if (res.ok && Array.isArray(data)) {
      return { ok: true, rows: data.concat(local), local: false };
    }
    const missing = res.status === 404 || (data && (data.code === 'PGRST205' || data.code === '42P01'));
    return { ok: local.length > 0, rows: local, local: true, missing, error: data && data.message };
  } catch (err) {
    return { ok: local.length > 0, rows: local, local: true, offline: true, error: String(err && err.message ? err.message : err) };
  }
}

export async function sendRoom(room, message, opts = {}) {
  const row = {
    room,
    speaker: String(message.speaker || '쌤작업실').slice(0, 40),
    role: String(message.role || '').slice(0, 30),
    kind: String(message.kind || 'message').slice(0, 20),
    content: String(message.content || '').slice(0, 4000),
    session_id: message.sessionId || null,
  };
  if (!row.content.trim()) return { ok: false, error: '내용이 비어 있어요.' };
  const saved = localPush(room, row);
  const base = baseUrl();
  const token = opts.token || '';
  if (!base || !token) return { ok: true, row: saved, local: true };
  try {
    const res = await fetch(base + '/rest/v1/room_messages', {
      method: 'POST',
      headers: {
        apikey: APP_CONFIG.supabaseAnonKey,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(row),
    });
    if (res.ok) return { ok: true, row: saved };
    const data = await res.json().catch(() => null);
    return { ok: true, row: saved, local: true, error: data && data.message };
  } catch (err) {
    return { ok: true, row: saved, local: true, error: String(err && err.message ? err.message : err) };
  }
}

export function lastBridgeTime(rows) {
  const bridge = (rows || []).filter((r) => /브리지|bridge/i.test(r.role || '') || /^(클로드|지피티)$/.test(r.speaker || ''));
  if (!bridge.length) return null;
  return bridge[bridge.length - 1].created_at || null;
}
