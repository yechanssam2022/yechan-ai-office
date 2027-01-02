/**
 * 쌤작업실 AI 비서실 v2 — 메인 앱
 * 4탭: 홈 · 할 일·일정 · 콘텐츠·숫자 · 비서실 톡
 * 로그인(Supabase Auth) 후에만 비서실 DB(RLS: authenticated)를 읽고 씁니다.
 */
import { APP_CONFIG } from './config.js';
import * as api from './supabase.js';
import {
  escapeHtml, icon, toast, openModal, confirmDialog, uuid,
  todayKeyKST, headerDate, shortDate, hmLabel, mdLabel, clockLabel,
} from './ui.js';
import { renderHome, todoAssistant, openTodoCount, pendingQueueCount } from './views/home.js';
import { renderTasks } from './views/tasks.js';
import { renderStats } from './views/stats.js';
import { renderTalk, talkRooms, messagesHtml } from './views/talk.js';

const TABS = {
  home: { label: '홈 · 대표실', head: '대표실 · 비서실', icon: 'home' },
  tasks: { label: '할 일 · 일정', head: '할 일 · 일정', icon: 'todo' },
  stats: { label: '콘텐츠 · 숫자', head: '콘텐츠 · 숫자', icon: 'chart' },
  talk: { label: '비서실 톡', head: '비서실 톡', icon: 'chat' },
};

const DIARY_LS_KEY = 'office-v2:diary-link';

const state = {
  session: null,
  loading: true,
  loadError: null,
  tab: 'home',
  assistants: [],
  tasks: [],
  schedules: [],
  stats: null,
  lastUpdated: null,
  filters: { tasks: '전체' },
  cal: { y: 2027, m: 1, selected: '' },
  drafts: { taskTitle: '', taskDue: '', evTitle: '', evDate: '', evTime: '', evMemo: '' },
  evBusy: false,
  diary: { mode: 'key', key: '', token: '', status: 'off', events: [], todos: [], updatedAt: null, refreshedAt: null, error: '', refreshing: false, uiMode: 'key' },
  talk: {
    previews: {}, previewsLoaded: false, activeRoom: null,
    messages: {}, loaded: {}, loadingRoom: false, sending: false,
    aiPending: null, notice: null, draft: '',
  },
  pendingRender: false,
};

let entering = false;
let renderedTab = null;
let diaryModalClose = null;
let timers = [];
let realtimeUnsub = null;
let coreRefreshTimer = null;
let talkRefreshTimer = null;

/* ── 부팅 ────────────────────────────────────────────────── */

function boot() {
  initDates();
  bindGlobalEvents();
  registerServiceWorker();
  updateChrome();

  api.getSession().then(async (session) => {
    removeBootSplash();
    if (session) await enterApp(session);
    else showLogin();
  }).catch((err) => {
    removeBootSplash();
    showLogin('연결을 준비하지 못했어요: ' + (err && err.message ? err.message : '알 수 없는 오류'));
  });

  api.onAuthChange((event, session) => {
    if (event === 'SIGNED_OUT' && state.session) leaveApp();
    else if (event === 'SIGNED_IN' && session && !state.session) enterApp(session);
  });
}

function removeBootSplash() {
  const splash = document.getElementById('boot-splash');
  if (splash) splash.remove();
}

function initDates() {
  const today = todayKeyKST();
  state.cal = { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)), selected: today };
  state.drafts.taskDue = today;
  state.drafts.evDate = today;
}

/* ── 로그인 화면 ─────────────────────────────────────────── */

function showLogin(preMessage) {
  state.session = null;
  stopTimers();
  if (realtimeUnsub) { try { realtimeUnsub(); } catch (_) { /* noop */ } realtimeUnsub = null; }
  const app = document.getElementById('app');
  const root = document.getElementById('login-root');
  if (app) app.hidden = true;
  if (!root) return;
  root.hidden = false;
  root.innerHTML =
    '<div class="login-wrap">' +
      '<div class="login-card">' +
        '<img class="login-logo" src="./assets-v2/logo-pome.png" alt="" width="64" height="64">' +
        '<div class="login-brand"><b>쌤작업실</b><span>AI 비서실</span></div>' +
        '<p class="login-lead">로그인하면 오늘의 할 일 · 일정 · 숫자 · 비서 대화를<br>한곳에서 볼 수 있어요.</p>' +
        '<form class="login-form" data-form="login" novalidate>' +
          '<label class="login-field"><span>이메일</span><input id="login-email" type="email" autocomplete="username" placeholder="이메일 주소" inputmode="email"></label>' +
          '<label class="login-field"><span>비밀번호</span><input id="login-pw" type="password" autocomplete="current-password" placeholder="비밀번호"></label>' +
          '<p class="login-err" id="login-err" role="alert">' + escapeHtml(preMessage || '') + '</p>' +
          '<button type="submit" class="login-btn primary" id="login-submit">로그인</button>' +
          '<button type="button" class="login-btn ghost" id="login-magic" data-action="magic-link">로그인 링크 받기</button>' +
        '</form>' +
        '<p class="login-note">쌤작업실 전용 · Supabase Auth로 안전하게 로그인해요.</p>' +
        '<p class="login-foot">느린학습자 배움연구소</p>' +
      '</div>' +
    '</div>';
}

function loginMessage(text) {
  const el = document.getElementById('login-err');
  if (el) el.textContent = text || '';
}

function setLoginBusy(busy, label) {
  const submit = document.getElementById('login-submit');
  const magic = document.getElementById('login-magic');
  if (submit) { submit.disabled = busy; submit.textContent = busy ? (label || '로그인 중…') : '로그인'; }
  if (magic) magic.disabled = busy;
}

async function doLogin() {
  const emailEl = document.getElementById('login-email');
  const pwEl = document.getElementById('login-pw');
  const email = String((emailEl && emailEl.value) || '').trim();
  const pw = String((pwEl && pwEl.value) || '');
  if (!email) { loginMessage('이메일을 입력해 주세요.'); return; }
  if (!pw) { loginMessage('비밀번호를 입력하거나 로그인 링크를 받아 주세요.'); return; }
  loginMessage('');
  setLoginBusy(true, '로그인 중…');
  try {
    const data = await api.signInWithPassword(email, pw);
    if (data && data.session) await enterApp(data.session);
    else setLoginBusy(false);
  } catch (err) {
    loginMessage(err.message || '로그인하지 못했어요.');
    setLoginBusy(false);
  }
}

async function doMagicLink() {
  const emailEl = document.getElementById('login-email');
  const email = String((emailEl && emailEl.value) || '').trim();
  if (!email) { loginMessage('이메일을 입력해 주세요.'); return; }
  loginMessage('');
  const btn = document.getElementById('login-magic');
  if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }
  try {
    await api.sendMagicLink(email);
    loginMessage('로그인 링크를 보냈어요. 메일함을 확인해 주세요.');
    toast('로그인 링크를 보냈어요. 메일함을 확인해 주세요.', 'success', 3600);
  } catch (err) {
    loginMessage(err.message || '링크를 보내지 못했어요.');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '로그인 링크 받기'; }
  }
}

/* ── 로그인 후 ───────────────────────────────────────────── */

async function enterApp(session) {
  if (entering) { state.session = session; return; }
  if (state.session) { state.session = session; return; }
  entering = true;
  try {
    state.session = session;
    state.loading = true;
    state.loadError = null;
    const root = document.getElementById('login-root');
    const app = document.getElementById('app');
    if (root) { root.hidden = true; root.innerHTML = ''; }
    if (app) app.hidden = false;

    applyDeepLink();
    renderedTab = null;
    render();
    await loadAll();
    startTimers();
    subscribeRealtime();
    onEntered();
  } finally {
    entering = false;
  }
}

async function onEntered() {
  loadStats();
  restoreDiaryLink();
  loadTalkPreviews();
  if (state.tab === 'talk') onTalkOpened(state.talk.activeRoom);
}

function leaveApp() {
  stopTimers();
  if (realtimeUnsub) { try { realtimeUnsub(); } catch (_) { /* noop */ } realtimeUnsub = null; }
  state.session = null;
  state.loading = true; state.loadError = null;
  state.assistants = []; state.tasks = []; state.schedules = [];
  state.stats = null; state.lastUpdated = null;
  state.tab = 'home';
  state.talk = { previews: {}, previewsLoaded: false, activeRoom: null, messages: {}, loaded: {}, loadingRoom: false, sending: false, aiPending: null, notice: null, draft: '' };
  showLogin();
}

async function loadAll() {
  state.loading = true;
  state.loadError = null;
  render();
  try {
    const core = await api.fetchCore();
    state.assistants = core.assistants;
    state.tasks = core.tasks;
    state.schedules = core.schedules;
    state.lastUpdated = new Date().toISOString();
    state.loading = false;
  } catch (err) {
    state.loading = false;
    state.loadError = (err && err.message) || '데이터를 불러오지 못했어요.';
  }
  render();
}

async function refreshCoreSilent() {
  if (!state.session || document.visibilityState === 'hidden') return;
  try {
    const res = await api.fetchTasksAndSchedules();
    state.tasks = res.tasks;
    state.schedules = res.schedules;
    state.lastUpdated = new Date().toISOString();
    renderSoon();
  } catch (_) { /* 다음 주기에 다시 */ }
}

/* ── 콘텐츠 · 숫자 ───────────────────────────────────────── */

async function loadStats() {
  const prev = state.stats || {};
  state.stats = Object.assign({}, prev, { loading: true });
  renderSoon();
  const snap = APP_CONFIG.snapshots;
  try {
    const [statsRes, homeRes] = await Promise.all([api.fetchStatsData(), api.fetchHomepageLive()]);
    state.stats = {
      loading: false,
      error: null,
      updatedAt: new Date().toISOString(),
      statsLive: true,
      stats: statsRes.stats,
      postsCount: statsRes.postsCount,
      recs: statsRes.recs,
      homepage: homeRes.ok
        ? { visits: homeRes.visits, todayVisits: homeRes.todayVisits, resourceClicks: homeRes.resourceClicks, totalEvents: homeRes.totalEvents, live: true, fetchedAt: homeRes.fetchedAt }
        : { visits: snap.homepage.visits, todayVisits: snap.homepage.todayVisits, resourceClicks: snap.homepage.resourceClicks, totalEvents: snap.homepage.totalEvents, live: false, asOf: snap.homepage.asOf, errorStatus: homeRes.status || 0 },
    };
  } catch (err) {
    state.stats = Object.assign({}, prev, {
      loading: false,
      error: (err && err.message) || '숫자를 불러오지 못했어요.',
      updatedAt: prev.updatedAt || null,
      statsLive: Boolean(prev.statsLive && prev.stats && prev.stats.length),
      stats: prev.stats || [],
      postsCount: typeof prev.postsCount === 'number' ? prev.postsCount : null,
      recs: prev.recs || [],
      homepage: prev.homepage || { visits: snap.homepage.visits, todayVisits: snap.homepage.todayVisits, resourceClicks: snap.homepage.resourceClicks, totalEvents: snap.homepage.totalEvents, live: false, asOf: snap.homepage.asOf, errorStatus: 0 },
    });
  }
  renderSoon();
}

/* ── 교무수첩 읽기 전용 연동 ─────────────────────────────── */

function readDiaryLink() {
  try {
    const raw = localStorage.getItem(DIARY_LS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) { return null; }
}

function saveDiaryLink(obj) {
  try {
    if (obj) localStorage.setItem(DIARY_LS_KEY, JSON.stringify(obj));
    else localStorage.removeItem(DIARY_LS_KEY);
  } catch (_) { /* 저장 공간 없음 */ }
}

/** 저장된 연동 설정 → { mode:'key', key } | { mode:'jwt', token } (예전 { token } 도 JWT로 읽는다) */
function diaryLinkOf(saved) {
  if (!saved || typeof saved !== 'object') return null;
  if (saved.mode === 'key' && saved.key) return { mode: 'key', key: String(saved.key) };
  if (saved.mode === 'jwt' && saved.token) return { mode: 'jwt', token: String(saved.token) };
  if (saved.key) return { mode: 'key', key: String(saved.key) };
  if (saved.token) return { mode: 'jwt', token: String(saved.token) };
  return null;
}

function diaryCreds() {
  const d = state.diary;
  if (d.mode === 'jwt') return d.token ? { mode: 'jwt', token: d.token } : null;
  return d.key ? { mode: 'key', key: d.key } : null;
}

function callDiary(cred) {
  if (!cred) return Promise.resolve({ ok: false, error: 'token_format' });
  return cred.mode === 'jwt' ? api.fetchDiaryState(cred.token) : api.fetchDiaryFeed(cred.key);
}

function diaryErrorText(code) {
  const c = String(code == null ? '' : code);
  if (c === 'invalid_or_disabled') return '연동 키가 맞지 않거나 교무수첩에서 연동이 꺼져 있어요. 교무수첩 설정 → 비서실 읽기 전용 연동에서 키를 확인하거나 다시 켜 주세요.';
  if (c === 'encrypted') return '교무수첩이 종단간 암호화(잠금) 상태라 비서실에서는 읽을 수 없어요. 교무수첩에서 암호화를 끄면 일정·할 일 읽기 연동을 쓸 수 있어요.';
  if (c === 'no_data') return '교무수첩에 저장된 내용이 아직 없어요. 교무수첩에 일정이나 할 일을 저장한 뒤 지금 새로고침해 주세요.';
  if (c === 'not_ready' || c === 'http_404') return '교무수첩에 새 읽기 연동(SQL)이 아직 반영되지 않았어요. 교무수첩 Supabase SQL Editor에서 migration-v32-office-readonly.sql을 한 번 실행해 주세요.';
  if (c === 'unauthorized' || c === '401' || c === '403') return '권한이 없어요. 잠시 뒤 다시 시도하거나 교무수첩에서 연동 키를 새로 발급해 주세요.';
  if (c === 'token_format') return '연동 키 형식이 올바르지 않아요. 교무수첩에서 복사한 64자리 연동 키 전체를 붙여넣어 주세요.';
  if (c === 'network') return '인터넷 연결을 확인해 주세요.';
  if (c === 'bad_response') return '교무수첩 응답을 읽지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  if (c === 'no_row') return '이 계정의 교무수첩 내용을 찾지 못했어요. 교무수첩에 한 번 이상 저장했는지 확인해 주세요.';
  if (c === 'user_mismatch') return '다른 계정의 데이터라 읽지 않았어요.';
  return '연결을 확인하지 못했어요 (' + c + ').';
}

function setDiaryConnected(res) {
  state.diary.status = 'connected';
  state.diary.events = Array.isArray(res.events) ? res.events : [];
  state.diary.todos = Array.isArray(res.todos) ? res.todos : [];
  state.diary.updatedAt = res.updatedAt || null;
  state.diary.refreshedAt = new Date().toISOString();
  state.diary.error = '';
}

function resetDiary(partial) {
  state.diary = Object.assign({
    mode: 'key', key: '', token: '', status: 'off', events: [], todos: [],
    updatedAt: null, refreshedAt: null, error: '', refreshing: false, uiMode: 'key',
  }, partial || {});
}

async function restoreDiaryLink() {
  const cred = diaryLinkOf(readDiaryLink());
  if (!cred) { if (state.diary.status !== 'off') resetDiary(); updateChrome(); return; }
  state.diary.mode = cred.mode;
  state.diary.key = cred.key || '';
  state.diary.token = cred.token || '';
  state.diary.status = 'checking';
  state.diary.refreshing = true;
  updateChrome();
  const res = await callDiary(cred);
  state.diary.refreshing = false;
  if (res.ok) {
    setDiaryConnected(res);
  } else {
    state.diary.status = 'error';
    state.diary.error = res.error || 'unknown';
    state.diary.events = [];
    state.diary.todos = [];
  }
  renderSoon();
}

/**
 * 교무수첩에서 다시 읽기. manual=true(지금 새로고침 버튼)면 결과를 토스트로 알려 준다.
 * · 끄기·재발급·암호화처럼 확실히 못 읽는 오류면 status='error' 로 바꿔 목록을 비운다.
 * · 일시적인 네트워크 오류면 보고 있던 목록을 그대로 두고 stale 표시만 남긴다.
 */
async function refreshDiarySilent(manual) {
  const cred = diaryCreds();
  if (!cred || state.diary.refreshing) return null;
  if (!manual && state.diary.status !== 'connected') return null;
  state.diary.refreshing = true;
  updateChrome();
  rerenderDiaryModal();
  const res = await callDiary(cred);
  state.diary.refreshing = false;
  if (res.ok) {
    setDiaryConnected(res);
    if (manual) toast('교무수첩에서 다시 불러왔어요 · 일정 ' + state.diary.events.length + '건 · 할 일 ' + state.diary.todos.length + '건', 'success', 3000);
  } else {
    const code = String(res.error || 'unknown');
    const fatal = ['invalid_or_disabled', 'encrypted', 'no_data', 'not_ready', 'http_404', 'unauthorized', 'token_format'].includes(code);
    if (fatal) {
      state.diary.status = 'error';
      state.diary.error = code;
      state.diary.events = [];
      state.diary.todos = [];
      if (manual) toast(diaryErrorText(code), 'error', 3800);
    } else {
      state.diary.error = code;
      if (manual) toast('지금 새로고침하지 못했어요: ' + diaryErrorText(code), 'error', 3400);
    }
  }
  renderSoon();
  rerenderDiaryModal();
  return res;
}

let diaryModalBody = null;

function rerenderDiaryModal() {
  if (!diaryModalBody || !document.body.contains(diaryModalBody)) return;
  diaryModalBody.innerHTML = diaryModalHtml();
}

function diaryModalHtml() {
  const d = state.diary;
  const st = d.status;
  const mode = d.uiMode === 'jwt' ? 'jwt' : 'key';
  const bannerCls = st === 'connected' ? 'ok' : st === 'error' ? 'warn' : 'off';
  let banner = '';
  if (st === 'connected') {
    banner = '연결됨 · 교무수첩 일정 ' + d.events.length + '건 · 할 일 ' + d.todos.length + '건을 읽기 전용으로 함께 보여 주고 있어요.'
      + (d.updatedAt ? ' (교무수첩 저장 ' + escapeHtml(mdLabel(d.updatedAt)) + ' ' + escapeHtml(hmLabel(d.updatedAt)) + ')' : '')
      + (d.refreshedAt ? ' · 마지막 확인 ' + escapeHtml(hmLabel(d.refreshedAt)) : '');
  } else if (st === 'error') {
    banner = '연결을 확인하지 못했어요: ' + diaryErrorText(d.error);
  } else if (st === 'checking') {
    banner = '저장된 연동 키로 연결을 확인하고 있어요…';
  } else {
    banner = '연동 전이에요. 지금은 비서실 일정·할 일만 보여 주고 있어요.';
  }
  const hasCred = !!(d.key || d.token);
  const refreshBtn = hasCred
    ? '<button type="button" class="btn ghost" data-action="diary-refresh"' + (d.refreshing ? ' disabled' : '') + '>' + (d.refreshing ? '새로고침 중…' : '지금 새로고침') + '</button>'
    : '';
  const offBtn = hasCred ? '<button type="button" class="btn ghost" data-action="diary-off">연동 해제</button>' : '';
  const intro = mode === 'key'
    ? '<div class="notice-card">' +
        '<strong>교무수첩 연동 키로 연결해요 — 한 번만 넣으면 계속</strong>' +
        '<ol class="notice-steps">' +
          '<li><a href="' + escapeHtml(APP_CONFIG.diary.appUrl) + '" target="_blank" rel="noopener noreferrer">교무수첩 열기 ↗</a> → 본인 Google 계정으로 로그인해요.</li>' +
          '<li>설정 → <b>비서실 읽기 전용 연동 (일정 · 할 일)</b>에서 연동을 켜고 <b>연동 키 복사</b>를 눌러요.</li>' +
          '<li>복사한 64자리 키를 아래에 붙여넣고 <b>연결 확인</b>을 누르면 끝이에요. (만료 없음 · 교무수첩에서 끄거나 재발급하면 바로 멈춰요)</li>' +
        '</ol>' +
      '</div>'
    : '<div class="notice-card">' +
        '<strong>접근 토큰(JWT)으로 연결 — 1시간 만료</strong>' +
        '<ul class="notice-list">' +
          '<li>교무수첩에 로그인한 브라우저의 <b>접근 토큰(JWT)</b>을 붙여넣는 예전 방식이에요. 토큰은 약 1시간 뒤 만료되어 다시 넣어야 해요.</li>' +
          '<li>계속 쓰려면 위의 <b>교무수첩 연동 키(무만료)</b> 방식을 권해요. 이 방식은 일정만 읽고 할 일은 가져오지 않아요.</li>' +
        '</ul>' +
      '</div>';
  const inputHtml = mode === 'key'
    ? '<input id="diary-key" type="password" placeholder="교무수첩 연동 키 (64자리)" autocomplete="off" spellcheck="false">'
    : '<input id="diary-token" type="password" placeholder="교무수첩 접근 토큰 (JWT · 1시간 만료)" autocomplete="off" spellcheck="false">';
  const modeSwitch = mode === 'key'
    ? '<div class="diary-alt"><button type="button" class="diary-alt-btn" data-action="diary-mode" data-mode="jwt">고급 · 1시간 만료 접근 토큰(JWT)으로 연결</button></div>'
    : '<div class="diary-alt"><button type="button" class="diary-alt-btn" data-action="diary-mode" data-mode="key">← 교무수첩 연동 키(무만료)로 연결</button></div>';
  return '<div class="diary-status ' + bannerCls + '">' + icon(st === 'connected' ? 'check' : 'link') + '<span>' + escapeHtml(banner) + '</span></div>' +
    intro +
    '<form class="diary-form" data-form="diary" data-mode="' + mode + '" autocomplete="off">' +
      inputHtml +
      '<button type="submit" class="btn primary">연결 확인</button>' +
      refreshBtn + offBtn +
    '</form>' +
    '<div class="diary-msg" id="diary-msg" role="alert"></div>' +
    modeSwitch +
    '<div class="notice-card">' +
      '<strong>읽기 전용 · 내 계정만</strong>' +
      '<ul class="notice-list">' +
        '<li>교무수첩에서 <b>이 계정의 일정과 할 일만</b> 가져와요. 학생 명부·IEP·회의록·관찰·출결·필기·프로필은 가져오지 않아요.</li>' +
        '<li>비서실에서는 <b>읽기만</b> 해요. 교무수첩의 일정·할 일을 쓰거나 고치거나 지우지 않아요.</li>' +
        '<li>키는 <b>이 브라우저(localStorage)에만</b> 저장되고, 언제든 <b>연동 해제</b>할 수 있어요.</li>' +
      '</ul>' +
    '</div>' +
    '<p class="diary-foot">비서실 일정(schedules)과 할 일(tasks)에 교무수첩 항목을 합쳐 보여 줘요. 교무수첩 항목에는 <b>교무수첩 배지</b>가 붙고 비서실에서 체크·삭제할 수 없어요.</p>';
}

function openDiaryModal() {
  state.diary.uiMode = state.diary.mode === 'jwt' && state.diary.token ? 'jwt' : 'key';
  const modal = openModal({
    title: '교무수첩 읽기 연동',
    subtitle: '내 계정 일정·할 일만, 읽기 전용으로 가져와요.',
    wide: true,
    content: diaryModalHtml(),
    footer: '<span class="meta-line">읽기 전용 · 다른 계정 데이터 접근 없음</span><div class="foot-right"><button type="button" class="btn ghost" data-modal-close>닫기</button></div>',
  });
  diaryModalBody = modal.body;
  diaryModalClose = modal.close;
  return modal;
}

function closeDiaryModal() {
  if (diaryModalBody) diaryModalBody = null;
  if (diaryModalClose) { const close = diaryModalClose; diaryModalClose = null; close(); }
}

async function submitDiaryForm(form) {
  const mode = form.getAttribute('data-mode') === 'jwt' ? 'jwt' : 'key';
  const input = form.querySelector(mode === 'jwt' ? '#diary-token' : '#diary-key');
  const msg = document.getElementById('diary-msg');
  const rawInput = String((input && input.value) || '').trim();
  const value = mode === 'jwt' ? rawInput : rawInput.replace(/\s+/g, '');
  if (!value) {
    if (msg) { msg.textContent = mode === 'jwt' ? '접근 토큰을 붙여넣어 주세요.' : '연동 키를 붙여넣어 주세요.'; msg.className = 'diary-msg is-error'; }
    return;
  }
  const btn = form.querySelector('button[type="submit"]');
  if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
  if (msg) { msg.textContent = ''; msg.className = 'diary-msg'; }
  const cred = mode === 'jwt' ? { mode: 'jwt', token: value } : { mode: 'key', key: value };
  const res = await callDiary(cred);
  if (btn) { btn.disabled = false; btn.textContent = '연결 확인'; }
  if (res.ok) {
    saveDiaryLink(cred);
    state.diary.mode = cred.mode;
    state.diary.key = cred.key || '';
    state.diary.token = cred.token || '';
    state.diary.refreshing = false;
    setDiaryConnected(res);
    closeDiaryModal();
    toast(mode === 'jwt'
      ? ('교무수첩 일정 ' + state.diary.events.length + '건을 읽기 전용으로 연결했어요.')
      : ('교무수첩 일정 ' + state.diary.events.length + '건 · 할 일 ' + state.diary.todos.length + '건을 읽기 전용으로 연결했어요.'), 'success', 3400);
    render();
  } else {
    if (msg) { msg.textContent = diaryErrorText(res.error); msg.className = 'diary-msg is-error'; }
  }
}

function disconnectDiary() {
  saveDiaryLink(null);
  resetDiary();
  closeDiaryModal();
  toast('교무수첩 연동을 해제했어요.', 'info');
  render();
}

/* ── 탭 전환 · 딥링크 ───────────────────────────────────── */

function applyDeepLink() {
  try {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (tab && TABS[tab]) {
      state.tab = tab;
      const room = params.get('room');
      if (tab === 'talk' && room) state.talk.activeRoom = room;
    }
  } catch (_) { /* noop */ }
}

function switchTab(tab, opts = {}) {
  if (!TABS[tab]) return;
  state.tab = tab;
  if (opts.room) {
    state.talk.activeRoom = opts.room;
    state.talk.notice = null;
    state.talk.draft = '';
  } else if (tab === 'talk' && opts.fromNav) {
    state.talk.notice = null;
  }
  try {
    const url = new URL(window.location.href);
    if (tab === 'home') url.searchParams.delete('tab'); else url.searchParams.set('tab', tab);
    if (tab === 'talk' && state.talk.activeRoom) url.searchParams.set('room', state.talk.activeRoom); else url.searchParams.delete('room');
    window.history.replaceState(null, '', url.toString());
  } catch (_) { /* noop */ }
  render();
  if (tab === 'talk') onTalkOpened(opts.room);
  if (tab === 'stats' && !state.stats) loadStats();
}

/* ── 비서실 톡 ───────────────────────────────────────────── */

function roomByKey(key) {
  return talkRooms(state).find((r) => r.key === key) || null;
}

function previewText(content) {
  return String(content || '').replace(/\s+/g, ' ').trim().slice(0, 70);
}

async function loadTalkPreviews(opts = {}) {
  const rooms = talkRooms(state);
  const before = JSON.stringify(state.talk.previews);
  await Promise.all(rooms.map(async (room) => {
    try {
      if (room.kind === 'group') {
        const list = await api.fetchGroupMessages(1);
        const m = list[list.length - 1];
        state.talk.previews[room.key] = m ? { text: previewText(m.content), created_at: m.created_at } : null;
      } else if (room.assistant) {
        const list = await api.fetchAssistantMessages(room.assistant.id, 1);
        const m = list[list.length - 1];
        state.talk.previews[room.key] = m ? { text: previewText(m.content), created_at: m.created_at } : null;
      } else {
        state.talk.previews[room.key] = null;
      }
    } catch (_) { /* 미리보기는 실패해도 화면은 유지 */ }
  }));
  state.talk.previewsLoaded = true;
  const changed = before !== JSON.stringify(state.talk.previews);
  if (state.tab === 'talk' && changed) renderSoon();
  else if (state.tab === 'home' && changed) renderSoon();
}

async function onTalkOpened(roomKey) {
  if (!state.talk.previewsLoaded) loadTalkPreviews();
  const isDesktop = window.matchMedia('(min-width: 900px)').matches;
  let key = roomKey || state.talk.activeRoom;
  if (!key && isDesktop) key = 'chief';
  if (key) await openRoom(key);
  else render();
}

async function openRoom(key) {
  const room = roomByKey(key);
  if (!room) return;
  state.talk.activeRoom = key;
  state.talk.notice = null;
  state.talk.draft = '';
  render();
  await loadRoomMessages(key);
  scrollTalkToBottom(true);
}

async function loadRoomMessages(key, opts = {}) {
  const room = roomByKey(key);
  if (!room) return;
  if (room.kind === 'assistant' && !room.assistant) {
    state.talk.loaded[key] = true;
    if (!opts.silent) render();
    return;
  }
  try {
    const list = room.kind === 'group'
      ? await api.fetchGroupMessages(120)
      : await api.fetchAssistantMessages(room.assistant.id, 80);
    const prev = state.talk.messages[key];
    const changed = !prev || JSON.stringify(prev) !== JSON.stringify(list);
    state.talk.messages[key] = list;
    state.talk.loaded[key] = true;
    if (list.length) {
      const last = list[list.length - 1];
      state.talk.previews[key] = { text: previewText(last.content), created_at: last.created_at };
    }
    if (opts.silent) {
      if (changed && state.tab === 'talk' && state.talk.activeRoom === key) updateTalkMessages();
      return;
    }
    render();
  } catch (err) {
    state.talk.loaded[key] = true;
    if (!opts.silent) {
      state.talk.notice = { room: key, kind: 'error', text: '대화를 불러오지 못했어요: ' + ((err && err.message) || '') };
      render();
    }
  }
}

function scrollTalkToBottom(force) {
  if (state.tab !== 'talk') return;
  const box = document.getElementById('talk-messages');
  if (!box) return;
  if (force || box.scrollHeight - box.scrollTop - box.clientHeight < 160) {
    box.scrollTop = box.scrollHeight;
  }
}

function updateTalkMessages() {
  if (state.tab !== 'talk') return;
  const key = state.talk.activeRoom;
  if (!key) return;
  const room = roomByKey(key);
  const box = document.getElementById('talk-messages');
  if (!room || !box) return;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
  box.innerHTML = messagesHtml(state, room);
  if (nearBottom) box.scrollTop = box.scrollHeight;
}

function updateTalkView() {
  // 전체 재렌더 없이 채팅 영역/입력 상태만 갱신
  updateTalkMessages();
  const input = document.getElementById('talk-input');
  if (input && input.value !== (state.talk.draft || '')) input.value = state.talk.draft || '';
  const send = document.getElementById('talk-send');
  if (send) send.disabled = Boolean(state.talk.sending) || !String(state.talk.draft || '').trim();
}

async function reloadRoomAfterSend(key) {
  const room = roomByKey(key);
  if (!room) return;
  if (room.kind === 'assistant' && !room.assistant) return;
  const list = room.kind === 'group'
    ? await api.fetchGroupMessages(120)
    : await api.fetchAssistantMessages(room.assistant.id, 80);
  state.talk.messages[key] = list;
  state.talk.loaded[key] = true;
  if (list.length) {
    const last = list[list.length - 1];
    state.talk.previews[key] = { text: previewText(last.content), created_at: last.created_at };
  }
}

async function sendTalkMessage() {
  const key = state.talk.activeRoom;
  if (!key) return;
  const room = roomByKey(key);
  if (!room) return;
  const text = String(state.talk.draft || '').trim();
  if (!text) return;
  if (state.talk.sending) return;
  if (room.kind === 'assistant' && !room.assistant) return;

  state.talk.sending = true;
  state.talk.notice = null;
  state.talk.draft = '';
  const tempId = 'temp-' + uuid();
  const temp = room.kind === 'group'
    ? { id: tempId, room: APP_CONFIG.groupRoom, speaker: '쌤작업실', role: 'owner', kind: 'message', content: text, created_at: new Date().toISOString(), pending: true }
    : { id: tempId, assistant_id: room.assistant.id, sender: 'user', content: text, created_at: new Date().toISOString(), pending: true };
  state.talk.messages[key] = (state.talk.messages[key] || []).concat([temp]);
  render();
  scrollTalkToBottom(true);

  try {
    if (room.kind === 'group') {
      await api.insertGroupMessage(text);
      await reloadRoomAfterSend(key);
      state.talk.sending = false;
      render();
      scrollTalkToBottom(true);
      return;
    }
    await api.insertAssistantMessage(room.assistant.id, text);
    await reloadRoomAfterSend(key);
    state.talk.sending = false;
    state.talk.aiPending = key;
    render();
    scrollTalkToBottom(true);

    const history = (state.talk.messages[key] || []).slice(-8).map((m) => ({ sender: m.sender, content: m.content }));
    const res = await api.askAiChat({
      assistant_id: room.assistant.id,
      role: room.assistant.role || room.role,
      assistant_name: room.assistant.name || room.title,
      message: text,
      history,
    });
    state.talk.aiPending = null;
    if (res && res.ok) {
      await reloadRoomAfterSend(key);
    } else {
      state.talk.notice = {
        room: key, kind: 'info',
        text: '메시지는 저장됐어요. 실시간 AI 답장은 지금 연결되지 않았어요 (' + ((res && res.error) || '응답 없음') + '). 총괄(피클)이 확인하면 답을 남겨요.',
      };
    }
    render();
    scrollTalkToBottom(true);
  } catch (err) {
    state.talk.messages[key] = (state.talk.messages[key] || []).filter((m) => m.id !== tempId);
    state.talk.draft = text;
    state.talk.sending = false;
    state.talk.aiPending = null;
    state.talk.notice = { room: key, kind: 'error', text: '보내지 못했어요: ' + ((err && err.message) || '알 수 없는 오류') };
    toast('메시지를 보내지 못했어요.', 'error');
    render();
  }
}

async function createChiefRoom() {
  try {
    const row = await api.createChiefAssistant();
    if (!state.assistants.some((a) => a.id === row.id)) state.assistants.push(row);
    toast('총괄 비서 채널을 만들었어요.', 'success');
    const key = state.talk.activeRoom;
    render();
    if (key) await loadRoomMessages(key);
  } catch (err) {
    toast('채널을 만들지 못했어요: ' + ((err && err.message) || ''), 'error');
  }
}

/* ── 할 일 · 일정 동작 ──────────────────────────────────── */

async function toggleTask(id) {
  const task = state.tasks.find((t) => String(t.id) === String(id));
  if (!task) return;
  if (String(id).startsWith('temp-')) return;
  const prev = task.status;
  const next = prev === '완료' ? '대기' : '완료';
  const nowIso = new Date().toISOString();
  task.status = next; // 낙관적 반영
  task.updated_at = nowIso;
  render();
  try {
    const updated = await api.updateTask(id, { status: next, updated_at: nowIso });
    const idx = state.tasks.findIndex((t) => String(t.id) === String(id));
    if (idx >= 0) state.tasks[idx] = updated;
    toast(next === '완료' ? '할 일을 완료했어요 ✓' : '다시 할 일로 되돌렸어요.', next === '완료' ? 'success' : 'info');
  } catch (err) {
    task.status = prev; // 오류 롤백
    toast('상태를 바꾸지 못했어요: ' + ((err && err.message) || ''), 'error');
  }
  render();
}

async function addTask() {
  const title = String(state.drafts.taskTitle || '').trim();
  const due = String(state.drafts.taskDue || '').trim();
  if (!title) { toast('할 일을 적어 주세요.'); return; }
  const assistant = todoAssistant(state);
  if (!assistant) { toast('해야할일 비서가 비서실에 없어요.', 'error'); return; }
  const tempId = 'temp-' + uuid();
  const nowIso = new Date().toISOString();
  const temp = {
    id: tempId, assistant_id: assistant.id, title, description: '', status: '대기', result_summary: '',
    result_data: due ? { due_date: due } : {}, created_at: nowIso, updated_at: nowIso, pending: true,
  };
  state.tasks.unshift(temp); // 낙관적 추가
  state.drafts.taskTitle = '';
  render();
  try {
    const saved = await api.insertTask({ assistant_id: assistant.id, title, due_date: due });
    const idx = state.tasks.findIndex((t) => t.id === tempId);
    if (idx >= 0) state.tasks[idx] = saved; else state.tasks.unshift(saved);
    toast('할 일을 추가했어요.', 'success');
  } catch (err) {
    state.tasks = state.tasks.filter((t) => t.id !== tempId);
    state.drafts.taskTitle = title;
    toast('할 일을 추가하지 못했어요: ' + ((err && err.message) || ''), 'error');
  }
  render();
}

async function removeTask(id) {
  const task = state.tasks.find((t) => String(t.id) === String(id));
  if (!task) return;
  const yes = await confirmDialog({ title: '할 일 삭제', message: '「' + task.title + '」 할 일을 지울까요?', confirmText: '삭제', danger: true });
  if (!yes) return;
  if (String(id).startsWith('temp-')) return;
  const idx = state.tasks.indexOf(task);
  state.tasks.splice(idx, 1); // 낙관적 삭제
  render();
  try {
    await api.deleteTask(id);
    toast('할 일을 지웠어요.', 'info');
  } catch (err) {
    state.tasks.splice(Math.min(idx, state.tasks.length), 0, task); // 오류 롤백
    toast('할 일을 지우지 못했어요: ' + ((err && err.message) || ''), 'error');
    render();
  }
}

async function addEvent() {
  if (state.evBusy) return;
  const title = String(state.drafts.evTitle || '').trim();
  const date = String(state.drafts.evDate || '').trim();
  const time = String(state.drafts.evTime || '').trim();
  const memo = String(state.drafts.evMemo || '').trim();
  if (!title) { toast('일정 제목을 적어 주세요.'); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('날짜를 골라 주세요.'); return; }
  state.evBusy = true;
  render();
  try {
    const saved = await api.insertSchedule({ title, date, time, memo });
    state.schedules = (state.schedules || []).concat([saved]).sort((a, b) => String(a.start_at).localeCompare(String(b.start_at)));
    state.drafts.evTitle = ''; state.drafts.evMemo = ''; state.drafts.evTime = '';
    state.cal.selected = date;
    state.cal.y = Number(date.slice(0, 4)); state.cal.m = Number(date.slice(5, 7));
    toast('일정을 추가했어요.', 'success');
  } catch (err) {
    toast('일정을 추가하지 못했어요: ' + ((err && err.message) || ''), 'error');
  }
  state.evBusy = false;
  render();
}

async function removeEvent(id) {
  const row = (state.schedules || []).find((s) => String(s.id) === String(id));
  if (!row) return;
  const yes = await confirmDialog({ title: '일정 삭제', message: '「' + row.title + '」 일정을 비서실 DB에서 지울까요?', confirmText: '삭제', danger: true });
  if (!yes) return;
  const idx = state.schedules.indexOf(row);
  state.schedules.splice(idx, 1);
  render();
  try {
    await api.deleteSchedule(id);
    toast('일정을 지웠어요.', 'info');
  } catch (err) {
    state.schedules.splice(Math.min(idx, state.schedules.length), 0, row);
    toast('일정을 지우지 못했어요: ' + ((err && err.message) || ''), 'error');
    render();
  }
}

function calShift(delta) {
  let y = state.cal.y;
  let m = state.cal.m + delta;
  if (m < 1) { m = 12; y -= 1; }
  if (m > 12) { m = 1; y += 1; }
  const today = todayKeyKST();
  const ty = Number(today.slice(0, 4));
  const tm = Number(today.slice(5, 7));
  const selected = (y === ty && m === tm) ? today : y + '-' + String(m).padStart(2, '0') + '-01';
  state.cal = { y, m, selected };
  render();
}

/* ── 알림 설정(웹 푸시) ─────────────────────────────────── */

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function permissionLabel() {
  if (!('Notification' in window)) return '이 브라우저는 알림을 지원하지 않아요';
  if (Notification.permission === 'granted') return '허용됨';
  if (Notification.permission === 'denied') return '차단됨 (설정에서 변경 필요)';
  return '아직 허용하지 않음';
}

function openPushModal() {
  const supported = 'Notification' in window;
  const hasSW = 'serviceWorker' in navigator;
  const hasPush = 'PushManager' in window;
  const vapid = String(APP_CONFIG.vapidPublicKey || '').trim();
  const modal = openModal({
    title: '알림 설정',
    subtitle: '일정과 보고서를 놓치지 않도록 알려 드릴게요.',
    wide: true,
    content:
      '<div class="notify-status">' +
        '<div><span>알림 권한</span><strong>' + escapeHtml(permissionLabel()) + '</strong></div>' +
        '<div><span>홈 화면 앱</span><strong>' + (isStandalone() ? '설치됨' : '브라우저 탭') + '</strong></div>' +
        '<div><span>푸시 구독</span><strong>' + (hasPush ? (vapid ? '등록 가능' : '서버 키 필요') : '지원 안 함') + '</strong></div>' +
      '</div>' +
      '<div class="notice-card">' +
        '<strong>아이폰에서 알림 받기 (iOS 16.4 이상)</strong>' +
        '<ol class="notice-steps">' +
          '<li>사파리에서 이 페이지를 연 뒤 <b>공유</b>를 눌러 <b>홈 화면에 추가</b>를 골라요.</li>' +
          '<li>홈 화면의 <b>쌤작업실</b> 아이콘으로 다시 열고, 여기서 <b>알림 허용하기</b>를 눌러요.</li>' +
          '<li><b>이 기기 푸시 구독 등록</b>을 누르면 앱을 닫아 둔 때도 알림을 받을 수 있어요.</li>' +
        '</ol>' +
      '</div>' +
      '<div class="notify-actions">' +
        '<button type="button" class="btn primary" id="push-permission"' + (supported && Notification.permission === 'granted' ? ' disabled' : '') + '>알림 허용하기</button>' +
        '<button type="button" class="btn ghost" id="push-test">테스트 알림</button>' +
        (vapid && hasPush ? '<button type="button" class="btn accent" id="push-subscribe">이 기기 푸시 구독 등록</button>' : '') +
      '</div>' +
      '<p class="meta-line">알림은 기기 설정에서 언제든 끌 수 있어요.</p>',
    footer: '<span class="meta-line">기존 비서실과 같은 push_subscriptions 표를 써요.</span><div class="foot-right"><button type="button" class="btn ghost" data-modal-close>닫기</button></div>',
  });

  const permBtn = modal.body.querySelector('#push-permission');
  if (permBtn) permBtn.addEventListener('click', async () => {
    if (!supported) { toast('이 브라우저는 알림을 지원하지 않아요.', 'error'); return; }
    try {
      const result = await Notification.requestPermission();
      toast(result === 'granted' ? '알림을 허용했어요.' : '알림이 허용되지 않았어요.', result === 'granted' ? 'success' : 'error');
      modal.close(); openPushModal();
    } catch (err) { toast('권한을 요청하지 못했어요: ' + err.message, 'error'); }
  });

  modal.body.querySelector('#push-test').addEventListener('click', async () => {
    if (!supported || Notification.permission !== 'granted') { toast('먼저 알림을 허용해 주세요.', 'error'); return; }
    try {
      if (hasSW) {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification('쌤작업실 AI 비서실 테스트 알림', { body: '이렇게 일정과 보고서를 알려 드릴게요.', icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: 'office-v2-test' });
      } else {
        new Notification('쌤작업실 AI 비서실 테스트 알림', { body: '이렇게 일정과 보고서를 알려 드릴게요.' });
      }
      toast('테스트 알림을 보냈어요.', 'success');
    } catch (err) { toast('알림을 보내지 못했어요: ' + err.message, 'error'); }
  });

  const subBtn = modal.body.querySelector('#push-subscribe');
  if (subBtn) subBtn.addEventListener('click', async () => {
    if (!hasSW || !hasPush) { toast('이 브라우저는 푸시 구독을 지원하지 않아요.', 'error'); return; }
    if (Notification.permission !== 'granted') { toast('먼저 알림을 허용해 주세요.', 'error'); return; }
    subBtn.disabled = true;
    try {
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      const subscription = existing || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapid) });
      await api.savePushSubscription(subscription);
      toast('이 기기를 푸시 구독으로 등록했어요.', 'success');
      modal.close();
    } catch (err) {
      toast('구독 등록에 실패했어요: ' + err.message, 'error');
    } finally { subBtn.disabled = false; }
  });
}

async function doLogout() {
  const yes = await confirmDialog({ title: '로그아웃', message: '이 기기에서 로그아웃할까요?', confirmText: '로그아웃' });
  if (!yes) return;
  try { await api.signOut(); } catch (_) { /* 세션 정리는 아래에서 */ }
  leaveApp();
}

/* ── 렌더 ───────────────────────────────────────────────── */

function isEditingInView() {
  const view = document.getElementById('view');
  const el = document.activeElement;
  if (!view || !el || !view.contains(el)) return false;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName === 'INPUT') {
    const type = String(el.type || 'text').toLowerCase();
    return ['text', 'email', 'password', 'search', 'url', 'tel', 'number'].includes(type);
  }
  return false;
}

function renderSoon(force) {
  if (state.pendingRender && !force) return;
  if (!force && isEditingInView()) { state.pendingRender = true; updateChrome(); return; }
  render();
}

function viewHtml() {
  if (state.tab === 'tasks') return renderTasks(state);
  if (state.tab === 'stats') return renderStats(state);
  if (state.tab === 'talk') return renderTalk(state);
  return renderHome(state);
}

function render() {
  if (!state.session) return;
  state.pendingRender = false;
  updateChrome();
  const view = document.getElementById('view');
  if (!view) return;

  const prevTab = renderedTab;
  const tabChanged = prevTab !== state.tab;
  const prevScrollTop = view.scrollTop;
  const prevWinY = window.scrollY;
  let talkScroll = null;
  const prevBox = document.getElementById('talk-messages');
  if (prevBox) {
    const panel = prevBox.closest('.chat-panel');
    talkScroll = {
      room: panel ? panel.getAttribute('data-room') : '',
      top: prevBox.scrollTop,
      nearBottom: prevBox.scrollHeight - prevBox.scrollTop - prevBox.clientHeight < 160,
      height: prevBox.scrollHeight,
    };
  }

  view.className = 'view ' + (state.tab === 'home' ? 'home-view' : state.tab === 'talk' ? 'talk-view page-view' : 'page-view');
  view.innerHTML = viewHtml();
  renderedTab = state.tab;

  if (state.tab === 'home') {
    view.scrollTop = 0;
    if (tabChanged) window.scrollTo(0, 0);
  } else if (state.tab === 'talk') {
    const box = document.getElementById('talk-messages');
    if (box && talkScroll && talkScroll.room === state.talk.activeRoom) {
      box.scrollTop = talkScroll.nearBottom ? box.scrollHeight : Math.min(talkScroll.top, Math.max(0, box.scrollHeight - box.clientHeight));
    } else if (box && tabChanged) {
      box.scrollTop = box.scrollHeight;
    }
  } else {
    if (tabChanged) {
      view.scrollTop = 0;
      window.scrollTo(0, 0);
    } else {
      view.scrollTop = prevScrollTop;
      window.scrollTo(0, prevWinY);
    }
  }
}

function updateChrome() {
  const meta = TABS[state.tab] || TABS.home;
  const topDate = document.getElementById('topbar-date');
  if (topDate) topDate.textContent = headerDate();
  const bbDate = document.getElementById('bb-date');
  if (bbDate) bbDate.textContent = shortDate();
  const tbTitle = document.getElementById('tb-title');
  if (tbTitle) tbTitle.textContent = meta.head || meta.label;
  const tbClock = document.getElementById('tb-clock');
  if (tbClock) tbClock.textContent = clockLabel();
  document.querySelectorAll('.nav-item[data-tab]').forEach((el) => el.classList.toggle('active', el.getAttribute('data-tab') === state.tab));
  document.querySelectorAll('.tab[data-tab]').forEach((el) => el.classList.toggle('active', el.getAttribute('data-tab') === state.tab));

  const signedIn = Boolean(state.session);
  const openCount = signedIn && state.tasks ? openTodoCount(state) : 0;
  const pending = signedIn && state.tasks ? pendingQueueCount(state) : 0;
  const navCnt = document.getElementById('nav-task-cnt');
  if (navCnt) { navCnt.textContent = String(openCount); navCnt.hidden = !openCount; }
  const sideOpen = document.getElementById('side-open-cnt');
  if (sideOpen) sideOpen.textContent = openCount + '건';
  const badge = document.getElementById('tb-pending');
  if (badge) {
    badge.hidden = !pending;
    badge.innerHTML = icon('shield') + '확인 대기 ' + pending + '건';
    badge.setAttribute('aria-label', '확인 대기 ' + pending + '건 — 콘텐츠 · 숫자로 이동');
  }
  const talkDot = document.getElementById('nav-talk-dot');
  if (talkDot) talkDot.hidden = state.tab === 'talk';

  const sync = document.getElementById('sync-card');
  if (sync) {
    const d = state.diary;
    const st = d.status;
    let chip = '';
    let desc = '일정 · 할 일 읽기 전용';
    if (st === 'connected') {
      chip = '<span class="ok"><i></i>연결됨</span>';
      desc = '일정 ' + (d.events || []).length + ' · 할 일 ' + (d.todos || []).length + ' 읽기 전용';
    } else if (st === 'checking') {
      chip = '<span class="wait"><i></i>확인 중</span>';
    } else if (st === 'error') {
      chip = '<span class="bad"><i></i>확인 필요</span>';
      desc = '눌러서 연동 다시 설정';
    } else {
      chip = '<span class="off"><i></i>연동 전</span>';
    }
    sync.classList.toggle('is-on', st === 'connected');
    sync.innerHTML = '<div class="st"><span class="sic">' + icon('link') + '</span><b>교무수첩 연동</b>' + chip + '</div>' +
      '<p>' + escapeHtml(desc) + '</p>';
    sync.setAttribute('aria-label', '교무수첩 읽기 연동 설정 — ' + desc);
  }
  document.title = state.tab === 'home' ? '쌤작업실 AI 비서실' : meta.label + ' · 쌤작업실 AI 비서실';
}

/* ── 실시간 · 주기 갱신 ─────────────────────────────────── */

function subscribeRealtime() {
  if (realtimeUnsub) return;
  api.subscribeTables(['tasks', 'schedules', 'assistant_messages', 'room_messages'], (table) => {
    if (table === 'tasks' || table === 'schedules') {
      clearTimeout(coreRefreshTimer);
      coreRefreshTimer = setTimeout(refreshCoreSilent, 500);
    } else {
      clearTimeout(talkRefreshTimer);
      talkRefreshTimer = setTimeout(refreshTalkFromServer, 500);
    }
  }).then((unsub) => { realtimeUnsub = unsub; }).catch(() => { /* 폴링이 대신 */ });
}

async function refreshTalkFromServer() {
  if (!state.session) return;
  const key = state.tab === 'talk' ? state.talk.activeRoom : null;
  loadTalkPreviews({ silent: true });
  if (key) await loadRoomMessages(key, { silent: true });
}

function startTimers() {
  stopTimers();
  timers.push(setInterval(() => { refreshCoreSilent(); }, 30000));
  timers.push(setInterval(() => {
    if (!state.session || document.hidden) return;
    if (state.tab === 'talk' && state.talk.activeRoom) loadRoomMessages(state.talk.activeRoom, { silent: true });
  }, 5000));
  timers.push(setInterval(() => {
    if (!state.session || document.hidden) return;
    if (state.tab === 'talk' || state.tab === 'home') loadTalkPreviews({ silent: true });
  }, 15000));
  timers.push(setInterval(() => { updateChrome(); }, 60000));
  /* 교무수첩 읽기 연동 — 5분마다 조용히 다시 읽어 최신 일정·할 일을 유지 */
  timers.push(setInterval(() => {
    if (!state.session || document.hidden) return;
    refreshDiarySilent();
  }, 300000));
}

function stopTimers() {
  timers.forEach((id) => clearInterval(id));
  timers = [];
  clearTimeout(coreRefreshTimer);
  clearTimeout(talkRefreshTimer);
}

/* ── 이벤트 위임 ────────────────────────────────────────── */

function bindGlobalEvents() {
  document.addEventListener('click', handleClick);
  document.addEventListener('change', handleChange);
  document.addEventListener('input', handleInput);
  document.addEventListener('submit', handleSubmit);
  document.addEventListener('keydown', handleKeydown);
  document.addEventListener('focusout', () => {
    if (state.pendingRender) setTimeout(() => { if (state.pendingRender && !isEditingInView()) render(); }, 60);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !state.session) return;
    refreshCoreSilent();
    refreshDiarySilent();
    if (state.tab === 'talk' && state.talk.activeRoom) loadRoomMessages(state.talk.activeRoom, { silent: true });
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
      document.documentElement.style.setProperty('--vvh', Math.round(window.visualViewport.height) + 'px');
      scrollTalkToBottom(false);
    });
  }
}

function handleClick(event) {
  const navEl = event.target.closest ? event.target.closest('.nav-item[data-tab], .tab[data-tab]') : null;
  if (navEl) {
    switchTab(navEl.getAttribute('data-tab'), { fromNav: true });
    return;
  }
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  const action = el.getAttribute('data-action');
  switch (action) {
    case 'go-tab':
      event.stopPropagation();
      switchTab(el.getAttribute('data-tab'));
      break;
    case 'open-room':
      event.stopPropagation();
      if (state.tab === 'talk') openRoom(el.getAttribute('data-room'));
      else switchTab('talk', { room: el.getAttribute('data-room') });
      break;
    case 'filter-task':
      state.filters.tasks = el.getAttribute('data-filter') || '전체';
      render();
      break;
    case 'delete-task':
      event.stopPropagation();
      removeTask(el.getAttribute('data-id'));
      break;
    case 'delete-event':
      event.stopPropagation();
      removeEvent(el.getAttribute('data-id'));
      break;
    case 'cal-prev': calShift(-1); break;
    case 'cal-next': calShift(1); break;
    case 'cal-today': {
      const today = todayKeyKST();
      state.cal = { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)), selected: today };
      render();
      break;
    }
    case 'cal-day': {
      const day = el.getAttribute('data-day');
      if (day) { state.cal.selected = day; render(); }
      break;
    }
    case 'open-open-tasks':
      state.filters.tasks = '미완료';
      switchTab('tasks');
      break;
    case 'open-diory':
      event.stopPropagation();
      openDiaryModal();
      break;
    case 'diary-off':
      disconnectDiary();
      break;
    case 'diary-refresh':
      event.stopPropagation();
      refreshDiarySilent(true);
      break;
    case 'diary-mode':
      state.diary.uiMode = el.getAttribute('data-mode') === 'jwt' ? 'jwt' : 'key';
      rerenderDiaryModal();
      break;
    case 'refresh-stats':
      loadStats();
      break;
    case 'retry-load':
      loadAll();
      break;
    case 'close-room':
      state.talk.activeRoom = null;
      state.talk.notice = null;
      state.talk.draft = '';
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('room');
        window.history.replaceState(null, '', url.toString());
      } catch (_) { /* noop */ }
      render();
      break;
    case 'reload-room':
      if (state.talk.activeRoom) loadRoomMessages(state.talk.activeRoom);
      break;
    case 'create-chief':
      createChiefRoom();
      break;
    case 'open-push':
      openPushModal();
      break;
    case 'logout':
      doLogout();
      break;
    case 'magic-link':
      doMagicLink();
      break;
    default:
      break;
  }
}

function handleChange(event) {
  const t = event.target;
  if (!t || !t.matches) return;
  if (t.id === 'task-due') state.drafts.taskDue = t.value;
  if (t.id === 'event-date') state.drafts.evDate = t.value;
  if (t.id === 'event-time') state.drafts.evTime = t.value;
  if (t.matches('input[data-action="toggle-task"]')) {
    toggleTask(t.getAttribute('data-id'));
  }
}

function autoGrow(el) {
  if (!el) return;
  el.style.height = 'auto';
  const next = Math.min(120, Math.max(24, el.scrollHeight));
  el.style.height = next + 'px';
}

function updateSendButton() {
  const send = document.getElementById('talk-send');
  if (send) send.disabled = Boolean(state.talk.sending) || !String(state.talk.draft || '').trim();
}

function handleInput(event) {
  const t = event.target;
  if (!t || !t.id) return;
  switch (t.id) {
    case 'task-title': state.drafts.taskTitle = t.value; break;
    case 'task-due': state.drafts.taskDue = t.value; break;
    case 'event-title': state.drafts.evTitle = t.value; break;
    case 'event-date': state.drafts.evDate = t.value; break;
    case 'event-time': state.drafts.evTime = t.value; break;
    case 'event-memo': state.drafts.evMemo = t.value; break;
    case 'talk-input':
      state.talk.draft = t.value;
      autoGrow(t);
      updateSendButton();
      break;
    default: break;
  }
}

function handleSubmit(event) {
  const form = event.target.closest ? event.target.closest('form[data-form]') : null;
  if (!form) return;
  event.preventDefault();
  const kind = form.getAttribute('data-form');
  if (kind === 'login') doLogin();
  else if (kind === 'task') addTask();
  else if (kind === 'event') addEvent();
  else if (kind === 'talk') sendTalkMessage();
  else if (kind === 'diary') submitDiaryForm(form);
}

function handleKeydown(event) {
  const t = event.target;
  if (t && t.id === 'talk-input' && event.key === 'Enter' && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
    if (event.isComposing || event.keyCode === 229) return; // 한글 조합 중 Enter 는 전송하지 않음
    event.preventDefault();
    sendTalkMessage();
    return;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    if (t && t.getAttribute && t.getAttribute('role') === 'button' && t.getAttribute('data-action')) {
      event.preventDefault();
      t.click();
    }
  }
}

/* ── 서비스 워커 ────────────────────────────────────────── */

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => { reg.update().catch(() => {}); })
    .catch((err) => console.warn('서비스 워커 등록 실패', err));
}

/* ── 시작 ───────────────────────────────────────────────── */

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
