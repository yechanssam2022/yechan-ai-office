/**
 * 데이터 저장소
 * ------------------------------------------------------------
 *  - LiveStore  : Supabase 연결 시 (실시간 Realtime 구독)
 *  - DemoStore  : Supabase 설정 전 (localStorage에 저장, 화면 미리보기)
 *
 * 두 저장소는 같은 인터페이스를 사용하므로 화면 코드는 모드를 몰라도 됩니다.
 */
import { APP_CONFIG } from '../config.js';

export const TABLES = [
  'assistants',
  'tasks',
  'assistant_messages',
  'schedules',
  'blog_daily_stats',
  'blog_posts',
  'blog_topic_recommendations',
  'push_subscriptions',
];

const PRIMARY_KEYS = {
  assistants: 'id',
  tasks: 'id',
  assistant_messages: 'id',
  schedules: 'id',
  blog_daily_stats: 'stat_date',
  blog_posts: 'id',
  blog_topic_recommendations: 'id',
  push_subscriptions: 'id',
};

const ORDER_BY = {
  assistants: { column: 'created_at', ascending: true },
  tasks: { column: 'created_at', ascending: false },
  assistant_messages: { column: 'created_at', ascending: true },
  schedules: { column: 'start_at', ascending: true },
  blog_daily_stats: { column: 'stat_date', ascending: true },
  blog_posts: { column: 'views', ascending: false },
  blog_topic_recommendations: { column: 'created_at', ascending: false },
  push_subscriptions: { column: 'created_at', ascending: false },
};

export function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function emptyState() {
  const state = {};
  TABLES.forEach((t) => { state[t] = []; });
  return state;
}

function sortRows(table, rows) {
  const order = ORDER_BY[table];
  const sorted = clone(rows);
  sorted.sort((a, b) => {
    const av = a[order.column];
    const bv = b[order.column];
    if (av === bv) return 0;
    if (av === null || av === undefined) return 1;
    if (bv === null || bv === undefined) return -1;
    return order.ascending ? (av > bv ? 1 : -1) : (av < bv ? 1 : -1);
  });
  return sorted;
}

/* ────────────────────────────────────────────────────────────
 * 데모 데이터
 * ──────────────────────────────────────────────────────────── */

const SCHEDULE_ASSISTANT_ID = '11111111-1111-4111-8111-111111111111';
const BLOG_ASSISTANT_ID = '22222222-2222-4222-8222-222222222222';

export const DEMO_IDS = {
  schedule: SCHEDULE_ASSISTANT_ID,
  blog: BLOG_ASSISTANT_ID,
};

function key(date) {
  const d = new Date(date);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function at(date, hours, minutes) {
  const d = new Date(date);
  d.setHours(hours, minutes || 0, 0, 0);
  return d.toISOString();
}

function demoStats(now) {
  const rows = [];
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  // 최근 32일(4일 전까지): 데모 미리보기용 추정치 (실제 수치 아님)
  for (let i = 32; i >= 4; i -= 1) {
    const d = new Date(today.getTime() - i * 86400000);
    const seed = (d.getDate() * 37 + d.getMonth() * 53 + 11) % 97;
    const trend = Math.round((32 - i) * 2.1);
    const views = 55 + Math.round(seed * 1.15) + trend;
    const visits = Math.round(views * 0.56);
    const unique = Math.round(views * 0.54);
    rows.push({
      stat_date: key(d),
      views,
      visits,
      unique_visitors: unique,
      search_inflow: Math.max(0, Math.round(views * 0.05)),
      main_inflow: Math.max(0, Math.round(views * 0.02)),
      data_source: 'estimated',
      notes: '데모 모드 예시 추정치 (실제 수치 아님)',
      created_at: new Date().toISOString(),
    });
  }

  const push = (row) => {
    const index = rows.findIndex((r) => r.stat_date === row.stat_date);
    if (index >= 0) rows[index] = row;
    else rows.push(row);
  };

  // 11/28 화면의 증가분·증가율(268 / +163 / +155.2%)에서 역산한 전일 값
  push({
    stat_date: '2026-11-27',
    views: 105, visits: 64, unique_visitors: 60, search_inflow: 13, main_inflow: 6,
    data_source: 'actual',
    notes: '11/28 화면의 증가분·증가율(268 / +163 / +155.2%)에서 역산한 전일 값',
    created_at: new Date().toISOString(),
  });

  // 크리에이터 어드바이저 일별 확정 데이터
  push({
    stat_date: '2026-11-28',
    views: 268, visits: 153, unique_visitors: 149, search_inflow: 16, main_inflow: 1,
    data_source: 'actual',
    notes: '크리에이터 어드바이저 일별 확정 데이터 (2026-11-30 03:42 확인)',
    created_at: new Date().toISOString(),
  });

  return rows.sort((a, b) => a.stat_date.localeCompare(b.stat_date));
}

function demoPosts() {
  const syncedAt = '2026-11-30T03:42:00+09:00';
  return [
    ['경계선지능 아이, 계산은 하는데 수학 문장제는 왜 어려울까요? 문장제 지도법 5단계', '수학', 5],
    ['느린학습자 특징 7가지, 읽기·쓰기·수학 기초학력에서 이렇게 나타나요', '기초학력', 3],
    ['난독증부터 기초학력까지, 느린학습자 배움연구소를 시작하다.', '연구소 소개', 2],
    ['난독증, 이것만은 오해하지 마세요 (오해와 진실 6가지)', '난독증', 1],
    ['느린학습자(경계선 지능) 기초학력 지도 연수 안내: 읽기·쓰기·수학', '연수 안내', 1],
    ['받아쓰기만 자꾸 틀리는 아이, 무의미단어 검사로 원인 찾기', '쓰기', 1],
    ['느린 학습자, 반복학습만으로 부족한 이유｜명시적 교수와 안내된 연습', '교수법', 1],
    ['경계선 지능 뜻과 특징, 우리 아이도 해당할까? 선별 체크리스트', '경계선 지능', 1],
    ['책은 잘 읽는데 내용을 이해하지 못하는 아이, 초등 문해력 어떻게 키울까요?', '읽기', 1],
  ].map(([title, category, views], index) => ({
    id: 'post-' + String(index + 1).padStart(2, '0'),
    post_url: null,
    title,
    category,
    published_date: null,
    views,
    inflow_keywords: [],
    last_synced_at: syncedAt,
    notes: '크리에이터 어드바이저 실시간 조회수 순위(2026-11-30 03:42)',
  }));
}

function demoData(now) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const iso = new Date().toISOString();
  const tomorrow = new Date(today.getTime() + 86400000);
  const inThree = new Date(today.getTime() + 3 * 86400000);
  const yesterday = new Date(today.getTime() - 86400000);

  return {
    assistants: [
      {
        id: SCHEDULE_ASSISTANT_ID,
        name: '일정관리 비서',
        role: 'schedule',
        emoji: '📅',
        color: '#e08a5b',
        desk_x: -1.6,
        desk_z: -0.55,
        status: '대기',
        status_bubble: '오늘 일정을 정리해 두었어요',
        automation_rules: [
          { id: 'rule-daily', type: 'daily_briefing', enabled: true, time: '07:00' },
          { id: 'rule-remind', type: 'schedule_reminder', enabled: true, minutes_before: 10 },
        ],
        is_active: true,
        created_at: iso,
      },
      {
        id: BLOG_ASSISTANT_ID,
        name: '블로그 관리 비서',
        role: 'blog',
        emoji: '📊',
        color: '#7aa8a0',
        desk_x: 0.65,
        desk_z: 1.85,
        status: '검토 대기',
        status_bubble: '11/28 조회수 268 (+155.2%)',
        automation_rules: [
          { id: 'rule-weekly', type: 'weekly_report', enabled: true, weekday: 0, time: '19:00' },
          { id: 'rule-alert', type: 'blog_alert', enabled: true, threshold_percent: 50 },
        ],
        is_active: true,
        created_at: iso,
      },
    ],
    tasks: [
      {
        id: 'task-001',
        assistant_id: BLOG_ASSISTANT_ID,
        title: '11월 3주차 블로그 운영 보고서',
        description: '11/23~11/29 방문자·조회수 추이와 인기글을 정리해 주세요.',
        status: '검토 대기',
        result_summary: '11/28 조회수 268(+155.2%), 검색 유입 16(+23.1%). 인기글 1위는 "수학 문장제 지도법 5단계"예요.',
        result_data: { views: 268, growth: '+155.2%', source: 'actual' },
        created_at: iso,
        updated_at: iso,
      },
      {
        id: 'task-002',
        assistant_id: BLOG_ASSISTANT_ID,
        title: '12월 첫째 주 추천 주제 3건',
        description: '기존 글과 겹치지 않는 주제로 제안해 주세요.',
        status: '진행 중',
        result_summary: '',
        result_data: {},
        created_at: iso,
        updated_at: iso,
      },
      {
        id: 'task-003',
        assistant_id: SCHEDULE_ASSISTANT_ID,
        title: '이번 주 학부모 상담 일정 정리',
        description: '상담 2건을 일정에 등록하고 10분 전 알림을 걸어 주세요.',
        status: '완료',
        result_summary: '학부모 상담 2건을 등록하고 알림을 설정했어요.',
        result_data: { created: 2, reminders: 2 },
        created_at: iso,
        updated_at: iso,
      },
      {
        id: 'task-004',
        assistant_id: SCHEDULE_ASSISTANT_ID,
        title: '12월 학사일정 초안',
        description: '12월 주요 학사일정을 초안으로 정리해 주세요.',
        status: '대기',
        result_summary: '',
        result_data: {},
        created_at: iso,
        updated_at: iso,
      },
    ],
    assistant_messages: [
      {
        id: 'msg-001', assistant_id: SCHEDULE_ASSISTANT_ID, sender: 'assistant',
        content: '안녕하세요! 일정관리 비서예요. "내일 오후 3시 학부모 상담"처럼 편하게 말해 주시면 일정으로 정리해 둘게요.',
        task_id: null, created_at: iso,
      },
      {
        id: 'msg-002', assistant_id: BLOG_ASSISTANT_ID, sender: 'assistant',
        content: '안녕하세요! 블로그 관리 비서예요. 크리에이터 어드바이저에서 확인한 실제 수치와 추정치를 구분해 기록하고, 주제 추천과 주간 보고서를 맡을게요.',
        task_id: null, created_at: iso,
      },
    ],
    schedules: [
      {
        id: 'sch-001', title: '학부모 상담', start_at: at(today, 15, 0), end_at: at(today, 16, 0),
        location: '3층 상담실', priority: 'high', memo: '[데모 예시] 김○○ 학부모님', recurrence: 'none',
        remind_minutes_before: 30, is_completed: false, notified_at: null, created_at: iso,
      },
      {
        id: 'sch-002', title: '수업 자료 준비', start_at: at(tomorrow, 9, 30), end_at: at(tomorrow, 11, 0),
        location: '교무실', priority: 'medium', memo: '[데모 예시]', recurrence: 'none',
        remind_minutes_before: 10, is_completed: false, notified_at: null, created_at: iso,
      },
      {
        id: 'sch-003', title: '연구소 정기 모임', start_at: at(inThree, 18, 0), end_at: at(inThree, 20, 0),
        location: '느린학습자 배움연구소', priority: 'medium', memo: '[데모 예시]', recurrence: 'weekly',
        remind_minutes_before: 60, is_completed: false, notified_at: null, created_at: iso,
      },
      {
        id: 'sch-004', title: '주간 회의', start_at: at(yesterday, 10, 0), end_at: at(yesterday, 11, 0),
        location: '', priority: 'low', memo: '[데모 예시]', recurrence: 'none',
        remind_minutes_before: null, is_completed: true, notified_at: null, created_at: iso,
      },
      {
        // 여러 날에 걸친 기간 일정 예시 (메모 끝의 [[span:날짜]] 로 종료일을 기억해요)
        id: 'sch-005', title: '기초학력 지도 연수 (5일)',
        start_at: at(new Date(today.getTime() + 4 * 86400000), 9, 0),
        end_at: at(new Date(today.getTime() + 4 * 86400000), 12, 0),
        location: '느린학습자 배움연구소', priority: 'high',
        memo: '[데모 예시] 5일 과정 [[span:' + key(new Date(today.getTime() + 8 * 86400000)) + ']]',
        recurrence: 'none', remind_minutes_before: 30, is_completed: false, notified_at: null, created_at: iso,
      },
    ],
    blog_daily_stats: demoStats(now),
    blog_posts: demoPosts(),
    blog_topic_recommendations: [
      {
        id: 'rec-001',
        topic_title: '수학 문장제에서 자주 막히는 유형 5가지와 가정에서의 지도 팁',
        target_keywords: ['문장제', '수학', '경계선지능'],
        rationale: '실시간 조회수 1위 주제의 후속 편으로 검색 수요가 이어질 가능성이 높아요.',
        status: 'suggested',
        data_basis: 'actual',
        created_at: iso,
      },
      {
        id: 'rec-002',
        topic_title: '받아쓰기 오류 유형별 체크리스트 (학부모용)',
        target_keywords: ['받아쓰기', '무의미단어', '쓰기'],
        rationale: '받아쓰기 관련 글이 꾸준히 조회되고 있어 실용 자료 형태가 잘 맞을 것 같아요.',
        status: 'suggested',
        data_basis: 'actual',
        created_at: iso,
      },
    ],
    push_subscriptions: [],
  };
}

/* ────────────────────────────────────────────────────────────
 * DemoStore
 * ──────────────────────────────────────────────────────────── */

export class DemoStore {
  constructor(options = {}) {
    this.mode = 'demo';
    this.state = emptyState();
    this.listeners = new Set();
    this.session = { user: { email: 'demo@local' } };
    this.storageKey = options.storageKey || APP_CONFIG.demoStorageKey;
    this.now = options.now ? new Date(options.now) : new Date();
  }

  onEvent(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(type, detail) {
    this.listeners.forEach((fn) => {
      try { fn(type, detail, this); } catch (err) { console.error(err); }
    });
  }

  getState() {
    return this.state;
  }

  async init() {
    let loaded = null;
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) loaded = JSON.parse(raw);
    } catch (err) {
      console.warn('데모 데이터를 불러오지 못했어요.', err);
    }
    if (loaded && loaded.data) {
      TABLES.forEach((t) => { this.state[t] = Array.isArray(loaded.data[t]) ? loaded.data[t] : []; });
    } else {
      this.state = demoData(this.now);
      this.persist();
    }
    return this.state;
  }

  persist() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify({ version: 2, savedAt: new Date().toISOString(), data: this.state }));
    } catch (err) {
      console.warn('데모 데이터를 저장하지 못했어요(저장 공간 부족).', err);
    }
  }

  table(name) {
    return this.state[name];
  }

  pk(table) {
    return PRIMARY_KEYS[table] || 'id';
  }

  async save(table, row) {
    const idKey = this.pk(table);
    const list = this.state[table];
    const value = clone(row);
    if (!value[idKey]) value[idKey] = uuid();
    const index = list.findIndex((item) => String(item[idKey]) === String(value[idKey]));
    if (index >= 0) list[index] = Object.assign({}, list[index], value);
    else list.push(value);
    this.state[table] = sortRows(table, list);
    this.persist();
    this.emit('change', { table });
    return clone(value);
  }

  async patch(table, id, values) {
    const idKey = this.pk(table);
    const list = this.state[table];
    const index = list.findIndex((item) => String(item[idKey]) === String(id));
    if (index < 0) throw new Error('해당 항목을 찾지 못했어요.');
    list[index] = Object.assign({}, list[index], clone(values));
    this.state[table] = sortRows(table, list);
    this.persist();
    this.emit('change', { table });
    return clone(list[index]);
  }

  async remove(table, id) {
    const idKey = this.pk(table);
    this.state[table] = this.state[table].filter((item) => String(item[idKey]) !== String(id));
    this.persist();
    this.emit('change', { table });
  }

  async signInWithOtp() {
    return { demo: true };
  }

  async signInWithPassword() {
    return { demo: true };
  }

  async signOut() {
    return { demo: true };
  }

  async resetDemo() {
    this.state = demoData(this.now);
    this.persist();
    this.emit('change', { table: '*' });
  }
}

/* ────────────────────────────────────────────────────────────
 * LiveStore (Supabase)
 * ──────────────────────────────────────────────────────────── */

export class LiveStore {
  constructor(url, anonKey) {
    this.mode = 'live';
    this.url = url;
    this.anonKey = anonKey;
    this.state = emptyState();
    this.listeners = new Set();
    this.session = null;
    this.client = null;
    this.channel = null;
    this.reloadTimers = {};
    this.loading = null;
  }

  onEvent(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(type, detail) {
    this.listeners.forEach((fn) => {
      try { fn(type, detail, this); } catch (err) { console.error(err); }
    });
  }

  getState() {
    return this.state;
  }

  pk(table) {
    return PRIMARY_KEYS[table] || 'id';
  }

  async init() {
    const module = await import('https://esm.sh/@supabase/supabase-js@2');
    const createClient = module.createClient || (module.default && module.default.createClient);
    if (!createClient) throw new Error('Supabase 클라이언트를 불러오지 못했어요.');
    this.client = createClient(this.url, this.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    const { data } = await this.client.auth.getSession();
    this.session = data.session || null;
    this.client.auth.onAuthStateChange((event, session) => {
      const hadSession = Boolean(this.session);
      this.session = session;
      this.emit('auth', { event });
      if (session && !hadSession) this.loadAll();
    });
    if (this.session) await this.loadAll();
    return this.state;
  }

  get user() {
    return this.session ? this.session.user : null;
  }

  async loadAll() {
    if (!this.client) return this.state;
    const jobs = TABLES.map(async (table) => {
      const order = ORDER_BY[table];
      const { data, error } = await this.client
        .from(table)
        .select('*')
        .order(order.column, { ascending: order.ascending });
      if (error) {
        console.warn(table + ' 불러오기 실패:', error.message);
        return;
      }
      this.state[table] = data || [];
    });
    await Promise.all(jobs);
    this.subscribeRealtime();
    this.startLivePolling();
    this.emit('data', { scope: 'all' });
    return this.state;
  }

  async reload(table) {
    if (!this.client) return;
    const order = ORDER_BY[table];
    const { data, error } = await this.client
      .from(table)
      .select('*')
      .order(order.column, { ascending: order.ascending });
    if (error) {
      console.warn(table + ' 새로고침 실패:', error.message);
      return;
    }
    const prev = this.state[table] || [];
    const next = data || [];
    if (JSON.stringify(prev) === JSON.stringify(next)) return;
    this.state[table] = next;
    this.emit('change', { table });
  }

  startLivePolling() {
    if (this.pollTimer || typeof window === 'undefined') return;
    this.pollTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!this.client || !this.session) return;
      ['assistant_messages', 'tasks', 'schedules'].forEach((t) => this.reload(t));
    }, 3000);
  }

  scheduleReload(table) {
    clearTimeout(this.reloadTimers[table]);
    this.reloadTimers[table] = setTimeout(() => this.reload(table), 250);
  }

  subscribeRealtime() {
    if (!this.client || this.channel) return;
    this.channel = this.client.channel('ai-office-realtime');
    TABLES.forEach((table) => {
      this.channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        this.scheduleReload(table);
      });
    });
    this.channel.subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn('실시간 연결 상태:', status);
        this.emit('realtime', { status });
      }
    });
  }

  async signInWithOtp(email) {
    if (!this.client) throw new Error('Supabase가 설정되지 않았어요.');
    const redirect = window.location.href.split('#')[0];
    const { error } = await this.client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirect, shouldCreateUser: false },
    });
    if (error) throw error;
    return { sent: true };
  }

  async signInWithPassword(email, password) {
    if (!this.client) throw new Error('Supabase가 설정되지 않았어요.');
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    this.session = data.session;
    await this.loadAll();
    return data;
  }

  async invokeAiChat(payload) {
    if (!this.client || !this.session) return null;
    try {
      const { data, error } = await this.client.functions.invoke('ai-chat', { body: payload });
      if (error || !data || !data.ok) return null;
      await Promise.all([
        this.reload('assistant_messages'),
        this.reload('tasks'),
        this.reload('schedules'),
      ]);
      return data;
    } catch (_) {
      return null;
    }
  }

  async signOut() {
    if (!this.client) return;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    await this.client.auth.signOut();
    this.session = null;
    this.state = emptyState();
    this.emit('auth', { event: 'SIGNED_OUT' });
  }

  async save(table, row) {
    if (!this.client) throw new Error('Supabase가 설정되지 않았어요.');
    if (!this.session) throw new Error('로그인이 필요해요.');
    const idKey = this.pk(table);
    const value = clone(row);
    if (!value[idKey]) value[idKey] = uuid();
    const { data, error } = await this.client.from(table).upsert(value).select().single();
    if (error) throw error;
    this.mergeRow(table, data);
    this.emit('change', { table, source: 'local' });
    return data;
  }

  async patch(table, id, values) {
    if (!this.client) throw new Error('Supabase가 설정되지 않았어요.');
    if (!this.session) throw new Error('로그인이 필요해요.');
    const idKey = this.pk(table);
    const { data, error } = await this.client.from(table).update(values).eq(idKey, id).select().single();
    if (error) throw error;
    this.mergeRow(table, data);
    this.emit('change', { table, source: 'local' });
    return data;
  }

  async remove(table, id) {
    if (!this.client) throw new Error('Supabase가 설정되지 않았어요.');
    if (!this.session) throw new Error('로그인이 필요해요.');
    const idKey = this.pk(table);
    const { error } = await this.client.from(table).delete().eq(idKey, id);
    if (error) throw error;
    this.state[table] = this.state[table].filter((item) => String(item[idKey]) !== String(id));
    this.emit('change', { table, source: 'local' });
  }

  mergeRow(table, row) {
    const idKey = this.pk(table);
    const list = this.state[table].slice();
    const index = list.findIndex((item) => String(item[idKey]) === String(row[idKey]));
    if (index >= 0) list[index] = row;
    else list.push(row);
    this.state[table] = sortRows(table, list);
  }
}

export async function createStore() {
  const url = String(APP_CONFIG.supabaseUrl || '').trim();
  const key = String(APP_CONFIG.supabaseAnonKey || '').trim();
  const configured = /^https:\/\/.+\.supabase\.co\/?$/.test(url) && key.length > 30;
  const store = configured ? new LiveStore(url, key) : new DemoStore();
  await store.init();
  return store;
}
