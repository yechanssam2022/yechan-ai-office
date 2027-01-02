/**
 * Supabase 연결 · 인증 · 데이터 읽기/쓰기
 * ------------------------------------------------------------
 * · 공개(publishable) 키 + 로그인 세션으로만 접근합니다. (RLS: authenticated 본인만)
 * · 실제 표 이름은 DB 스키마를 따른다: tasks / schedules / assistants /
 *   assistant_messages / room_messages / blog_daily_stats / blog_posts /
 *   blog_topic_recommendations / push_subscriptions
 */
import { APP_CONFIG } from './config.js';
import { uuid, kstStartOfDay, todayKeyKST } from './ui.js';

let clientPromise = null;

export async function getClient() {
  if (!clientPromise) {
    clientPromise = import('https://esm.sh/@supabase/supabase-js@2').then((module) => {
      const createClient = module.createClient || (module.default && module.default.createClient);
      if (!createClient) throw new Error('Supabase 클라이언트를 불러오지 못했어요.');
      return createClient(APP_CONFIG.supabaseUrl, APP_CONFIG.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    });
  }
  return clientPromise;
}

function friendlyAuthError(error) {
  const msg = String((error && error.message) || error || '');
  if (/Invalid login credentials/i.test(msg)) return '이메일 또는 비밀번호가 맞지 않아요.';
  if (/Email not confirmed/i.test(msg)) return '이메일 확인이 아직 안 됐어요. 메일함을 확인해 주세요.';
  if (/Email address.*invalid|Unable to validate email/i.test(msg)) return '이메일 주소를 다시 확인해 주세요.';
  if (/rate limit|too many/i.test(msg)) return '시도가 너무 잦아요. 잠시 뒤에 다시 시도해 주세요.';
  if (/Failed to fetch|NetworkError|fetch/i.test(msg)) return '인터넷 연결을 확인해 주세요.';
  return msg || '로그인하지 못했어요.';
}

export async function getSession() {
  const client = await getClient();
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return data.session || null;
}

export function onAuthChange(callback) {
  let unsubscribe = null;
  getClient().then((client) => {
    const { data } = client.auth.onAuthStateChange((event, session) => callback(event, session));
    unsubscribe = () => { try { data.subscription.unsubscribe(); } catch (_) { /* noop */ } };
  });
  return () => { if (unsubscribe) unsubscribe(); };
}

export async function signInWithPassword(email, password) {
  const client = await getClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendlyAuthError(error));
  return data;
}

export async function sendMagicLink(email) {
  const client = await getClient();
  const redirect = window.location.href.split('#')[0];
  const { error } = await client.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirect, shouldCreateUser: false },
  });
  if (error) throw new Error(friendlyAuthError(error));
  return true;
}

export async function signOut() {
  const client = await getClient();
  await client.auth.signOut();
}

/* ── 핵심 데이터 (홈 · 할 일 · 일정) ─────────────────────── */

function pickError(results) {
  for (const r of results) {
    if (r && r.error) return r.error;
  }
  return null;
}

export async function fetchCore() {
  const client = await getClient();
  const [assistants, tasks, schedules] = await Promise.all([
    client.from('assistants').select('id,name,role,emoji,color,status,status_bubble,is_active,created_at').order('created_at', { ascending: true }),
    client.from('tasks').select('id,assistant_id,title,description,status,result_summary,result_data,created_at,updated_at').order('created_at', { ascending: false }).limit(300),
    client.from('schedules').select('id,title,start_at,end_at,location,priority,memo,recurrence,is_completed,created_at').order('start_at', { ascending: true }).limit(300),
  ]);
  const error = pickError([assistants, tasks, schedules]);
  if (error) throw new Error(error.message || '데이터를 불러오지 못했어요.');
  return {
    assistants: assistants.data || [],
    tasks: tasks.data || [],
    schedules: schedules.data || [],
  };
}

export async function fetchTasksAndSchedules() {
  const client = await getClient();
  const [tasks, schedules] = await Promise.all([
    client.from('tasks').select('id,assistant_id,title,description,status,result_summary,result_data,created_at,updated_at').order('created_at', { ascending: false }).limit(300),
    client.from('schedules').select('id,title,start_at,end_at,location,priority,memo,recurrence,is_completed,created_at').order('start_at', { ascending: true }).limit(300),
  ]);
  const error = pickError([tasks, schedules]);
  if (error) throw new Error(error.message || '데이터를 새로 불러오지 못했어요.');
  return { tasks: tasks.data || [], schedules: schedules.data || [] };
}

export async function fetchAssistants() {
  const client = await getClient();
  const { data, error } = await client.from('assistants').select('id,name,role,emoji,color,status,status_bubble,is_active,created_at').order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

/* ── 할 일 (tasks) ──────────────────────────────────────── */

export async function insertTask({ assistant_id, title, due_date }) {
  const client = await getClient();
  const now = new Date().toISOString();
  const row = {
    id: uuid(),
    assistant_id,
    title,
    description: '',
    status: '대기',
    result_summary: '',
    result_data: due_date ? { due_date } : {},
    created_at: now,
    updated_at: now,
  };
  const { data, error } = await client.from('tasks').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function updateTask(id, values) {
  const client = await getClient();
  const { data, error } = await client.from('tasks').update(values).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteTask(id) {
  const client = await getClient();
  const { error } = await client.from('tasks').delete().eq('id', id);
  if (error) throw error;
}

/* ── 일정 (schedules) ───────────────────────────────────── */

export function scheduleTimes(dateKey, time) {
  const hasTime = /^\d{2}:\d{2}/.test(String(time || ''));
  if (hasTime) {
    const start = new Date(dateKey + 'T' + time.slice(0, 5) + ':00+09:00');
    const end = new Date(start.getTime() + 3600000);
    return { start_at: start.toISOString(), end_at: end.toISOString(), allDay: false };
  }
  const start = new Date(dateKey + 'T00:00:00+09:00');
  const end = new Date(dateKey + 'T23:59:59+09:00');
  return { start_at: start.toISOString(), end_at: end.toISOString(), allDay: true };
}

export async function insertSchedule({ title, date, time, memo }) {
  const client = await getClient();
  const { start_at, end_at } = scheduleTimes(date, time);
  const row = {
    id: uuid(),
    title,
    start_at,
    end_at,
    location: null,
    priority: 'medium',
    memo: memo || '',
    recurrence: 'none',
    is_completed: false,
  };
  const { data, error } = await client.from('schedules').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function deleteSchedule(id) {
  const client = await getClient();
  const { error } = await client.from('schedules').delete().eq('id', id);
  if (error) throw error;
}

/* ── 비서실 톡 ──────────────────────────────────────────── */

export async function fetchAssistantMessages(assistantId, limit = 80) {
  const client = await getClient();
  const { data, error } = await client
    .from('assistant_messages')
    .select('id,assistant_id,sender,content,task_id,created_at')
    .eq('assistant_id', assistantId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).slice().reverse();
}

export async function fetchGroupMessages(limit = 120) {
  const client = await getClient();
  const { data, error } = await client
    .from('room_messages')
    .select('id,room,speaker,role,kind,content,created_at')
    .eq('room', APP_CONFIG.groupRoom)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).slice().reverse();
}

export async function insertAssistantMessage(assistant_id, content) {
  const client = await getClient();
  const row = {
    id: uuid(),
    assistant_id,
    sender: 'user',
    content,
    task_id: null,
    created_at: new Date().toISOString(),
  };
  const { data, error } = await client.from('assistant_messages').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function insertGroupMessage(content) {
  const client = await getClient();
  const row = {
    room: APP_CONFIG.groupRoom,
    speaker: '쌤작업실',
    role: 'owner',
    kind: 'message',
    content,
  };
  const { data, error } = await client.from('room_messages').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function askAiChat({ assistant_id, role, assistant_name, message, history }) {
  const client = await getClient();
  try {
    const { data, error } = await client.functions.invoke('ai-chat', {
      body: { assistant_id, role, assistant_name, message, history },
    });
    if (error) return { ok: false, error: error.message || 'AI 응답을 받지 못했어요.' };
    if (!data || !data.ok) return { ok: false, error: (data && data.error) || 'AI 응답을 받지 못했어요.' };
    return data;
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
}

export async function createChiefAssistant() {
  const client = await getClient();
  const d = APP_CONFIG.chiefAssistantDefaults;
  const row = {
    id: '77777777-7777-4777-8777-777777777777',
    name: d.name,
    role: d.role,
    emoji: d.emoji,
    color: d.color,
    desk_x: 0,
    desk_z: 0,
    status: '대기',
    status_bubble: '총괄 · 오늘 할 일과 일정, 숫자를 한곳에 모아 둘게요',
    automation_rules: { rules: [], avatar: { style: 'glasses_pro' } },
    is_active: true,
  };
  const { data, error } = await client.from('assistants').upsert(row, { onConflict: 'id' }).select().single();
  if (error) throw error;
  return data;
}

/* ── 콘텐츠 · 숫자 ──────────────────────────────────────── */

export async function fetchStatsData() {
  const client = await getClient();
  const [stats, posts, recs] = await Promise.all([
    client.from('blog_daily_stats').select('stat_date,views,visits,unique_visitors,data_source').eq('data_source', 'actual').order('stat_date', { ascending: false }).limit(14),
    client.from('blog_posts').select('id', { count: 'exact', head: true }),
    client.from('blog_topic_recommendations').select('id,topic_title,status,created_at').eq('status', 'suggested').order('created_at', { ascending: false }).limit(4),
  ]);
  const error = pickError([stats, posts, recs]);
  if (error) throw new Error(error.message || '숫자를 불러오지 못했어요.');
  return {
    stats: (stats.data || []).slice().sort((a, b) => String(a.stat_date).localeCompare(String(b.stat_date))),
    postsCount: typeof posts.count === 'number' ? posts.count : null,
    recs: recs.data || [],
  };
}

/** homepage_events 실시간 집계 — 표 읽기 권한이 없으면 403 이 돌아온다(정직하게 실패 반환)
 *  · 권한 없는 계정의 403 이 브라우저 콘솔에 빨간 오류로 찍히지 않도록 Worker 안에서 요청한다.
 *  · 권한이 있으면(GRANT SELECT … TO authenticated) 네 숫자가 실시간으로 돌아온다. */
export async function fetchHomepageLive() {
  const client = await getClient();
  const { data } = await client.auth.getSession();
  const session = data && data.session;
  if (!session) return { ok: false, status: 401, error: '로그인이 필요해요.' };
  const base = APP_CONFIG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/homepage_events';
  const todayStart = encodeURIComponent(kstStartOfDay(todayKeyKST()).toISOString());
  const payload = { base, apikey: APP_CONFIG.supabaseAnonKey, token: session.access_token, todayStart };

  const workerCode =
    'self.onmessage = async (e) => {' +
    '  const { base, apikey, token, todayStart } = e.data;' +
    '  async function headCount(filter) {' +
    '    const url = base + "?select=id&limit=1" + (filter ? "&" + filter : "");' +
    '    const res = await fetch(url, { method: "HEAD", cache: "no-store", headers: { apikey: apikey, Authorization: "Bearer " + token, Prefer: "count=exact", Range: "0-0" } });' +
    '    if (!res.ok) { const err = new Error("HTTP " + res.status); err.status = res.status; throw err; }' +
    '    const range = res.headers.get("content-range") || "";' +
    '    const m = /\\/(\\d+)\\s*$/.exec(range);' +
    '    if (!m) throw new Error("집계 값을 읽지 못했어요.");' +
    '    return Number(m[1]);' +
    '  }' +
    '  try {' +
    '    const [visits, todayVisits, resourceClicks, totalEvents] = await Promise.all([' +
    '      headCount("event_type=eq.visit"),' +
    '      headCount("event_type=eq.visit&created_at=gte." + todayStart),' +
    '      headCount("event_type=eq.resource_click"),' +
    '      headCount(null),' +
    '    ]);' +
    '    self.postMessage({ ok: true, visits, todayVisits, resourceClicks, totalEvents });' +
    '  } catch (err) {' +
    '    self.postMessage({ ok: false, status: err.status || 0, error: String(err.message || err) });' +
    '  }' +
    '};';

  if (typeof Worker === 'undefined' || typeof Blob === 'undefined') {
    return fetchHomepageDirect(payload);
  }
  return new Promise((resolve) => {
    let done = false;
    let url = null;
    let worker = null;
    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { if (worker) worker.terminate(); } catch (_) { /* noop */ }
      try { if (url) URL.revokeObjectURL(url); } catch (_) { /* noop */ }
      resolve(value);
    };
    const timer = setTimeout(() => finish({ ok: false, status: 0, error: 'timeout' }), 15000);
    try {
      url = URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = (ev) => {
        const d = ev.data || {};
        if (d.ok) finish({ ok: true, visits: d.visits, todayVisits: d.todayVisits, resourceClicks: d.resourceClicks, totalEvents: d.totalEvents, fetchedAt: new Date().toISOString() });
        else finish({ ok: false, status: d.status || 0, error: d.error || '집계 실패' });
      };
      worker.onerror = () => finish({ ok: false, status: 0, error: 'worker_error' });
      worker.postMessage(payload);
    } catch (_) {
      finish({ ok: false, status: 0, error: 'worker_unavailable' });
    }
  });
}

async function fetchHomepageDirect(payload) {
  async function headCount(filter) {
    const url = payload.base + '?select=id&limit=1' + (filter ? '&' + filter : '');
    const res = await fetch(url, {
      method: 'HEAD',
      cache: 'no-store',
      headers: {
        apikey: payload.apikey,
        Authorization: 'Bearer ' + payload.token,
        Prefer: 'count=exact',
        Range: '0-0',
      },
    });
    if (!res.ok) {
      const err = new Error('HTTP ' + res.status);
      err.status = res.status;
      throw err;
    }
    const range = res.headers.get('content-range') || '';
    const m = /\/(\d+)\s*$/.exec(range);
    if (!m) throw new Error('집계 값을 읽지 못했어요.');
    return Number(m[1]);
  }
  try {
    const todayStart = payload.todayStart;
    const [visits, todayVisits, resourceClicks, totalEvents] = await Promise.all([
      headCount('event_type=eq.visit'),
      headCount('event_type=eq.visit&created_at=gte.' + todayStart),
      headCount('event_type=eq.resource_click'),
      headCount(null),
    ]);
    return { ok: true, visits, todayVisits, resourceClicks, totalEvents, fetchedAt: new Date().toISOString() };
  } catch (err) {
    return { ok: false, status: err.status || 0, error: String(err.message || err) };
  }
}

/* ── 웹 푸시 구독 ───────────────────────────────────────── */

export async function savePushSubscription(subscription) {
  const client = await getClient();
  const json = subscription.toJSON();
  const keys = json.keys || {};
  const label = /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : 'PC 브라우저';
  const { error } = await client.from('push_subscriptions').upsert({
    endpoint: subscription.endpoint,
    p256dh: keys.p256dh || '',
    auth: keys.auth || '',
    device_label: label,
  }, { onConflict: 'endpoint' });
  if (error) throw error;
}

/* ── 교무수첩 읽기 전용 연동 ────────────────────────────── */

export function decodeJwtSub(token) {
  try {
    const part = String(token || '').split('.')[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '==='.slice((b64.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder('utf-8').decode(bytes);
    const payload = JSON.parse(json);
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch (_) {
    return null;
  }
}

/** 교무수첩 연동 키 형식 — 32바이트 랜덤 hex 64자리(무만료) */
export function isDiaryKeyFormat(value) {
  return /^[0-9a-f]{64}$/.test(String(value || '').trim());
}

function normalizeDiaryEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const title = String(raw.title || raw.name || '').trim();
  const start = String(raw.date || raw.start || raw.startDate || '').slice(0, 10);
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
  const endRaw = String(raw.endDate || raw.end || raw.end_date || '').slice(0, 10);
  const endKey = /^\d{4}-\d{2}-\d{2}$/.test(endRaw) && endRaw >= start ? endRaw : start;
  const allDay = raw.allDay === true;
  const t = String(raw.time || '').slice(0, 5);
  const et = String(raw.endTime || '').slice(0, 5);
  let time = '';
  if (!allDay && /^\d{2}:\d{2}$/.test(t)) time = (/^\d{2}:\d{2}$/.test(et) && et >= t) ? (t + ' ~ ' + et) : t;
  return {
    id: 'diary-' + String(raw.id || (start + '-' + title)),
    kind: 'diary',
    title,
    startKey: start,
    endKey,
    time,
    memo: String(raw.memo || raw.sub || ''),
    cat: String(raw.cat || ''),
    source: 'diary',
  };
}

/** 교무수첩 할 일(todos) → 비서실 할 일(task) 모양으로만 바꾼 읽기 전용 항목 */
function normalizeDiaryTodo(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = String(raw.text || raw.title || '').trim();
  if (!text) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? String(raw.date) : '';
  const tm = String(raw.time || '').slice(0, 5);
  return {
    id: 'diary-todo-' + String(raw.id || (date + '-' + text)),
    kind: 'diary',
    title: text,
    description: '',
    status: raw.done === true ? '완료' : '대기',
    result_summary: '',
    result_data: date ? { due_date: date } : {},
    priority: ['high', 'normal', 'low'].includes(raw.priority) ? raw.priority : 'normal',
    time: /^\d{2}:\d{2}$/.test(tm) ? tm : '',
    created_at: '',
    updated_at: '',
  };
}

function normalizeDiaryList(eventsRaw, todosRaw) {
  const events = (Array.isArray(eventsRaw) ? eventsRaw : []).map(normalizeDiaryEvent).filter(Boolean);
  const todos = (Array.isArray(todosRaw) ? todosRaw : []).map(normalizeDiaryTodo).filter(Boolean);
  return { events, todos };
}

/**
 * 교무수첩(2027 특수교사 웹 교무수첩) 읽기 전용 연동 — 전용 랜덤 연동 키(무만료).
 * · 교무수첩 설정에서 사용자가 직접 켠 연동 키(64자리 hex)로 get_readonly_diary_feed RPC만 호출한다.
 * · RPC는 토큰이 맞고 켜 둔 '단 1명'의 diary_state에서 일정(events)과 할 일(todos)의 허용 필드만 돌려준다.
 *   학생 명부·IEP·회의록·관찰·출결·필기 등은 RPC가 반환하지 않는다.
 * · 읽기(POST RPC)만 한다. 쓰기·수정·삭제는 하지 않는다.
 */
export async function fetchDiaryFeed(keyInput) {
  const key = String(keyInput || '').trim();
  if (!isDiaryKeyFormat(key)) return { ok: false, error: 'token_format' };
  const base = APP_CONFIG.diary.supabaseUrl.replace(/\/$/, '');
  try {
    const res = await fetch(base + '/rest/v1/rpc/get_readonly_diary_feed', {
      method: 'POST',
      headers: {
        apikey: APP_CONFIG.diary.publishableKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ p_token: key }),
      cache: 'no-store',
    });
    if (res.status === 404) {
      const body = await res.json().catch(() => null);
      if (/PGRST202|Could not find the function/i.test(JSON.stringify(body || {}))) return { ok: false, status: 404, error: 'not_ready' };
      return { ok: false, status: 404, error: 'http_404' };
    }
    if (res.status === 401 || res.status === 403) return { ok: false, status: res.status, error: 'unauthorized' };
    if (!res.ok) return { ok: false, status: res.status, error: 'http_' + res.status };
    const data = await res.json().catch(() => null);
    if (!data || typeof data !== 'object') return { ok: false, error: 'bad_response' };
    if (data.ok !== true) return { ok: false, error: String(data.reason || 'invalid_or_disabled') };
    const { events, todos } = normalizeDiaryList(data.events, data.todos);
    return { ok: true, events, todos, updatedAt: data.updatedAt || null };
  } catch (_) {
    return { ok: false, error: 'network' };
  }
}

/**
 * (고급·1시간 만료) 교무수첩 내 계정 일정 읽기 — 접근 토큰(JWT) 방식.
 * · 본인 Google 로그인으로 받은 접근 토큰(JWT)의 sub = 내 user_id 행 하나만 요청한다.
 * · RLS(auth.uid() = user_id)가 막아 주므로 다른 선생님 데이터는 돌아오지 않는다.
 * · 기본은 위의 무만료 연동 키(fetchDiaryFeed)를 쓰고, 이 함수는 예전 토큰 호환용이다.
 */
export async function fetchDiaryState(token) {
  const sub = decodeJwtSub(token);
  if (!sub) return { ok: false, error: 'token_format' };
  const base = APP_CONFIG.diary.supabaseUrl.replace(/\/$/, '');
  try {
    const res = await fetch(
      base + '/rest/v1/diary_state?select=user_id,payload,is_encrypted,updated_at&user_id=eq.' + encodeURIComponent(sub) + '&limit=1',
      {
        headers: {
          apikey: APP_CONFIG.diary.publishableKey,
          Authorization: 'Bearer ' + token,
          Accept: 'application/json',
        },
        cache: 'no-store',
      }
    );
    if (res.status === 401 || res.status === 403) return { ok: false, status: res.status, error: 'unauthorized' };
    if (!res.ok) return { ok: false, status: res.status, error: 'http_' + res.status };
    const rows = await res.json().catch(() => null);
    if (!Array.isArray(rows)) return { ok: false, error: 'bad_response' };
    if (!rows.length) return { ok: false, error: 'no_row' };
    const row = rows[0];
    if (row.user_id !== sub) return { ok: false, error: 'user_mismatch' };
    if (row.is_encrypted) return { ok: false, error: 'encrypted' };
    let payload = row.payload;
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); } catch (_) { payload = null; }
    }
    const list = payload && Array.isArray(payload.events) ? payload.events : [];
    const events = list.map(normalizeDiaryEvent).filter(Boolean);
    return { ok: true, events, todos: [], updatedAt: row.updated_at };
  } catch (_) {
    return { ok: false, error: 'network' };
  }
}

/* ── 실시간 구독 (가능하면) ─────────────────────────────── */

export async function subscribeTables(tables, onTableChange) {
  const client = await getClient();
  const channel = client.channel('office-v2-realtime');
  tables.forEach((table) => {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onTableChange(table));
  });
  channel.subscribe();
  return () => { try { client.removeChannel(channel); } catch (_) { /* noop */ } };
}
