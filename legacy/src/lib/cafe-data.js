/**
 * 카페 · 스카이라운지 데이터 (공개 방명록 / 자료신청 / 만남 예약 / 자료실)
 * ------------------------------------------------------------
 *  · 익명(비로그인) 방문객도 1F 카페 방명록·자료신청, 7F 만남 예약을 "제출(INSERT)"만 할 수 있어요.
 *  · 열람·관리는 쌤작업실 로그인(authenticated)에서만 됩니다.
 *  · 테이블이 아직 없거나 오프라인이어도 화면이 깨지지 않고, 이 브라우저에만 남기는
 *    '로컬 접수'로 이어집니다.
 */
import { APP_CONFIG } from '../config.js';

const TABLES = {
  guestbook: 'cafe_guestbook',
  requests: 'cafe_material_requests',
  meetings: 'cafe_meeting_requests',
  library: 'library_items',
};

const LOCAL_KEYS = {
  guestbook: 'yechan-office:cafe-guestbook',
  requests: 'yechan-office:cafe-material-requests',
  meetings: 'yechan-office:cafe-meeting-requests',
  library: 'yechan-office:library-items',
};

export function liveUrl() {
  const url = String(APP_CONFIG.supabaseUrl || '').trim().replace(/\/$/, '');
  return /^https:\/\/.+\.supabase\.co$/.test(url) ? url : '';
}

export function isLiveConfigured() {
  return !!liveUrl() && String(APP_CONFIG.supabaseAnonKey || '').length > 30;
}

function localList(key) {
  try {
    const raw = localStorage.getItem(LOCAL_KEYS[key]);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (err) {
    return [];
  }
}

function localSave(key, list) {
  try {
    localStorage.setItem(LOCAL_KEYS[key], JSON.stringify(list.slice(-200)));
  } catch (err) {
    // 저장 공간이 없으면 이번 화면에서만 유지
  }
}

function localPush(key, row) {
  const list = localList(key);
  const value = Object.assign({ id: 'local-' + Date.now() + '-' + Math.floor(Math.random() * 1000), created_at: new Date().toISOString(), local: true }, row);
  list.push(value);
  localSave(key, list);
  return value;
}

async function rest(path, options = {}) {
  const base = liveUrl();
  if (!base) return { ok: false, missing: false, offline: true, error: '연결 정보 없음' };
  try {
    const res = await fetch(base + '/rest/v1/' + path, options);
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (err) { data = text; }
    const code = data && typeof data === 'object' ? data.code : null;
    const message = data && typeof data === 'object' ? (data.message || data.hint || '') : '';
    const missing = res.status === 404 || code === '42P01' || code === 'PGRST205'
      || /does not exist|not find the table|schema cache/i.test(String(message));
    return {
      ok: res.ok,
      status: res.status,
      data,
      missing,
      error: res.ok ? null : (message || data && data.error || ('HTTP ' + res.status)),
    };
  } catch (err) {
    return { ok: false, missing: false, offline: true, error: String(err && err.message ? err.message : err) };
  }
}

function anonHeaders(returnMode = 'minimal') {
  return {
    apikey: APP_CONFIG.supabaseAnonKey,
    Authorization: 'Bearer ' + APP_CONFIG.supabaseAnonKey,
    'Content-Type': 'application/json',
    Prefer: 'return=' + returnMode,
  };
}

function userHeaders(token, returnMode = 'representation') {
  return {
    apikey: APP_CONFIG.supabaseAnonKey,
    Authorization: 'Bearer ' + token,
    'Content-Type': 'application/json',
    Prefer: 'return=' + returnMode,
  };
}

function clean(value, max) {
  return String(value === null || value === undefined ? '' : value).trim().slice(0, max);
}

/* ── 1F 카페 방명록 (공개 읽기·쓰기) ───────────────────────── */

export async function listGuestbook(limit = 40) {
  const local = localList('guestbook');
  if (!isLiveConfigured()) return { ok: true, rows: local.slice().reverse(), missing: false, local: true };
  const res = await rest(TABLES.guestbook + '?select=id,name,message,created_at&order=created_at.desc&limit=' + Number(limit), {
    headers: anonHeaders('representation'),
  });
  if (res.ok && Array.isArray(res.data)) {
    return { ok: true, rows: res.data.concat(local.slice().reverse()), missing: false };
  }
  return { ok: local.length > 0, rows: local.slice().reverse(), missing: res.missing, error: res.error, offline: res.offline };
}

export async function addGuestbook(input) {
  const row = {
    name: clean(input.name, 24),
    message: clean(input.message, 200),
  };
  if (!row.name || !row.message) return { ok: false, error: '이름과 한마디를 모두 적어 주세요.' };
  const saved = localPush('guestbook', row);
  if (!isLiveConfigured()) return { ok: true, local: true, row: saved };
  const res = await rest(TABLES.guestbook, {
    method: 'POST',
    headers: anonHeaders('minimal'),
    body: JSON.stringify(row),
  });
  if (res.ok) return { ok: true, row: saved };
  return {
    ok: true,
    local: true,
    missing: res.missing,
    error: res.error,
    row: saved,
  };
}

/* ── 1F 카페 자료신청 (anon: INSERT만 · 열람은 대표님) ─────── */

export async function addMaterialRequest(input) {
  const row = {
    name: clean(input.name, 30),
    child_age: clean(input.childAge, 30),
    child_note: clean(input.childNote, 200),
    topic: clean(input.topic, 120),
    detail: clean(input.detail, 1200),
    contact: clean(input.contact, 80),
    status: '대기',
  };
  if (!row.name || !row.topic) return { ok: false, error: '이름(닉네임)과 원하는 학습지 주제를 적어 주세요.' };
  const saved = localPush('requests', row);
  if (!isLiveConfigured()) return { ok: true, local: true, row: saved };
  const res = await rest(TABLES.requests, {
    method: 'POST',
    headers: anonHeaders('minimal'),
    body: JSON.stringify(row),
  });
  if (res.ok) return { ok: true, row: saved };
  return { ok: true, local: true, missing: res.missing, error: res.error, row: saved };
}

export async function listMaterialRequests(token) {
  const local = localList('requests');
  if (!token) return { ok: false, locked: true, rows: [] };
  const res = await rest(TABLES.requests + '?select=*&order=created_at.desc&limit=200', { headers: userHeaders(token) });
  if (res.ok && Array.isArray(res.data)) return { ok: true, rows: res.data.concat(local), missing: false };
  return { ok: false, rows: local, missing: res.missing, error: res.error, offline: res.offline };
}

export async function updateMaterialRequest(id, patch, token) {
  if (!token) return { ok: false, error: '로그인이 필요해요.' };
  if (String(id).indexOf('local-') === 0) {
    const list = localList('requests');
    const idx = list.findIndex((r) => String(r.id) === String(id));
    if (idx >= 0) {
      list[idx] = Object.assign({}, list[idx], patch);
      localSave('requests', list);
    }
    return { ok: true, local: true };
  }
  const res = await rest(TABLES.requests + '?id=eq.' + encodeURIComponent(id), {
    method: 'PATCH',
    headers: userHeaders('minimal'),
    body: JSON.stringify(patch),
  });
  return { ok: res.ok, error: res.error, missing: res.missing };
}

/* ── 7F 대표실 만남 예약 (anon: INSERT만) ──────────────────── */

export async function addMeetingRequest(input) {
  const row = {
    name: clean(input.name, 30),
    contact: clean(input.contact, 80),
    meet_at: clean(input.meetAt, 40),
    agenda: clean(input.agenda, 1000),
    status: '대기',
  };
  if (!row.name || !row.meetAt) return { ok: false, error: '이름과 만남 날짜·시간을 적어 주세요.' };
  const saved = localPush('meetings', row);
  if (!isLiveConfigured()) return { ok: true, local: true, row: saved };
  const res = await rest(TABLES.meetings, {
    method: 'POST',
    headers: anonHeaders('minimal'),
    body: JSON.stringify(row),
  });
  if (res.ok) return { ok: true, row: saved };
  return { ok: true, local: true, missing: res.missing, error: res.error, row: saved };
}

export async function listMeetingRequests(token) {
  const local = localList('meetings');
  if (!token) return { ok: false, locked: true, rows: [] };
  const res = await rest(TABLES.meetings + '?select=*&order=meet_at.asc&limit=200', { headers: userHeaders(token) });
  if (res.ok && Array.isArray(res.data)) return { ok: true, rows: res.data.concat(local), missing: false };
  return { ok: false, rows: local, missing: res.missing, error: res.error, offline: res.offline };
}

export async function updateMeetingRequest(id, patch, token) {
  if (!token) return { ok: false, error: '로그인이 필요해요.' };
  if (String(id).indexOf('local-') === 0) {
    const list = localList('meetings');
    const idx = list.findIndex((r) => String(r.id) === String(id));
    if (idx >= 0) {
      list[idx] = Object.assign({}, list[idx], patch);
      localSave('meetings', list);
    }
    return { ok: true, local: true };
  }
  const res = await rest(TABLES.meetings + '?id=eq.' + encodeURIComponent(id), {
    method: 'PATCH',
    headers: userHeaders('minimal'),
    body: JSON.stringify(patch),
  });
  return { ok: res.ok, error: res.error, missing: res.missing };
}

/* ── 8F 스카이라운지 자료실 (공개 읽기 · 대표님 쓰기) ─────── */

export async function listLibraryItems() {
  const local = localList('library');
  if (!isLiveConfigured()) return { ok: true, rows: local.slice(0, 40), missing: false, local: true };
  const res = await rest(TABLES.library + '?select=*&order=created_at.desc&limit=40', { headers: anonHeaders('representation') });
  if (res.ok && Array.isArray(res.data)) return { ok: true, rows: res.data.concat(local), missing: false };
  return { ok: local.length > 0, rows: local, missing: res.missing, error: res.error, offline: res.offline };
}

export async function saveLibraryItem(input, token) {
  const row = {
    title: clean(input.title, 120),
    subtitle: clean(input.subtitle, 80),
    description: clean(input.description, 1200),
    kind: clean(input.kind, 40) || '학습지',
    link_url: clean(input.linkUrl, 500),
    cover_url: clean(input.coverUrl, 500),
    emoji: clean(input.emoji, 8) || '📚',
    tags: clean(input.tags, 200),
  };
  if (!row.title || !row.link_url) return { ok: false, error: '제목과 파일·링크 주소를 넣어 주세요.' };
  if (!token) {
    const saved = localPush('library', row);
    return { ok: true, local: true, row: saved };
  }
  const res = await rest(TABLES.library, {
    method: 'POST',
    headers: userHeaders('minimal'),
    body: JSON.stringify(row),
  });
  if (res.ok) return { ok: true };
  const saved = localPush('library', row);
  return { ok: true, local: true, error: res.error, missing: res.missing, row: saved };
}

export async function removeLibraryItem(id, token) {
  if (String(id).indexOf('local-') === 0) {
    const list = localList('library').filter((r) => String(r.id) !== String(id));
    localSave('library', list);
    return { ok: true, local: true };
  }
  if (!token) return { ok: false, error: '로그인이 필요해요.' };
  const res = await rest(TABLES.library + '?id=eq.' + encodeURIComponent(id), {
    method: 'DELETE',
    headers: userHeaders('minimal'),
  });
  return { ok: res.ok, error: res.error };
}

export function guestCount() {
  return localList('guestbook').length;
}
