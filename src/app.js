/**
 * AI 비서실 · 8층 빌딩 메인 앱
 * ------------------------------------------------------------
 *  · 1F 카페 · 8F 스카이라운지(공개) 는 누구나 3D로 구경하고 아바타로 걷습니다.
 *  · 2F~7F 는 3D 구경은 누구나, 업무·일정 데이터는 쌤작업실 로그인 후에만 열립니다.
 *  · 기존 기능(비서 채팅·업무·일정·블로그·할 일·소장실·급식·푸시)은 그대로입니다.
 */
import { APP_CONFIG, STATUSES, STATUS_META } from './config.js';
import { FLOORS, floorByNum, DEFAULT_FLOOR_GUEST, DEFAULT_FLOOR_OWNER } from './floors.js';
import { createStore, uuid } from './lib/store.js';
import { viewForRole, roleLabel } from './assistants/registry.js';
import { escapeHtml, toast, openModal } from './lib/ui.js';
import { createChatView } from './views/chat.js';
import { createBoardView, openTaskModal } from './views/board.js';
import { createScheduleView } from './views/schedule.js';
import { createBlogView } from './views/blog.js';
import { createTodoView } from './views/todo.js';
import { openOverviewCalendarModal } from './views/overview-calendar.js';
import { openAssistantManager, openAssistantForm } from './views/manage.js';
import { openDirectorRecommendations } from './views/director.js';
import { openNotificationModal } from './views/notifications.js';
import { createCafeView, AVATAR_KINDS, AVATAR_COLORS } from './views/cafe.js';
import { createLibraryView, openLibraryItemModal } from './views/library.js';
import { pickTodayQuiz, answerQuiz } from './lib/cafe-quiz.js';
import { pickTip } from './lib/cafe-tips.js';
import { likeMapForItems } from './lib/library-likes.js';
import { createRoomView } from './views/room.js';
import { createMeetingView } from './views/meeting.js';
import { createCeoView } from './views/ceo.js';
import { createRequestsView } from './views/requests.js';
import { listMaterialRequests } from './lib/cafe-data.js';
import { formatDateTimeKo } from './lib/date-parser.js';
import { expandSchedules } from './lib/schedule-utils.js';
import { fetchSchoolMeal, dateKeyOf } from './lib/school-meal.js';

const app = {
  state: {},
  store: null,
  selectedId: null,
  activeTab: 'chat',
  drafts: {},
  blogTab: 'dashboard',
  demo: true,
  view: null,
  office: null,
  officeFailed: false,
  meal: null,
  notified: new Set(),
  focus: { active: false, until: null, directive: '', mode: 'work' },
  drawerExpanded: false,
  officeExpanded: false,
  layoutMode: 'split',
  emoteOpen: false,
  floor: 1,
  cafeTab: 'guestbook',
  avatar: null,
  draftAvatar: null,
  skyTime: 'auto',
  pendingRequests: 0,
  liveCollapsed: typeof window !== 'undefined' && window.innerWidth <= 980,
  elevatorOpen: false,
};

const FOCUS_STORAGE_KEY = 'yechan-ai-office:focus-mode';
const AVATAR_KEY = 'yechan-ai-office:cafe-avatar';
const SKY_STORAGE_KEY = 'yechan-ai-office:sky-time';
const FLOOR_KEY = 'yechan-ai-office:last-floor';
const LIVE_KEY = 'yechan-ai-office:live-collapsed';
const LAYOUT_KEY = 'yechan-ai-office:mobile-layout';

const DEPARTMENTS = [
  { id: 'schedule', label: '📅 일정관리 부서', roles: ['schedule', 'school_event', 'todo'] },
  { id: 'lab', label: '🧪 느린학습자 배움연구소', roles: ['blog', 'worksheet', 'writing'] },
];
const DEPT_ORDER = ['schedule', 'school_event', 'todo', 'blog', 'worksheet', 'writing'];

function parseDirectiveMode(text) {
  const s = String(text || '').toLowerCase();
  if (!s.trim()) return 'work';
  const cafeWords = ['카페', '티타임', '티 타임', '커피', '라떼', '아메리카노', '에스프레소', '스타벅스',
    '차 한잔', '차한잔', '한잔', '마시', '브레이크타임', 'coffee', 'cafe', 'latte', 'tea time'];
  const restWords = ['휴게실', '낮잠', '취침', '수면', '휴식', '쉬어', '쉬자', '쉽시다', '쉬는', '충전',
    'rest', 'nap', 'sleep', 'break'];
  if (cafeWords.some((k) => s.indexOf(k) >= 0)) return 'cafe';
  if (restWords.some((k) => s.indexOf(k) >= 0)) return 'rest';
  return 'work';
}

const FOCUS_MODE_META = {
  work: { emoji: '💼', label: '집중 근무', desc: '모든 비서가 각자 책상에서 집중 근무 중이에요' },
  cafe: { emoji: '☕', label: '카페 티타임', desc: '모든 비서가 1F 카페에서 티타임을 즐기는 중이에요' },
  rest: { emoji: '🛋️', label: '휴식', desc: '모든 비서가 휴게실에서 잠시 쉬는 중이에요' },
};
app.FOCUS_MODE_META = FOCUS_MODE_META;
app.parseDirectiveMode = parseDirectiveMode;

const els = {};

/* ── 부팅 ──────────────────────────────────────────────────── */

async function boot() {
  document.title = APP_CONFIG.officeTitle;
  const titleEl = document.querySelector('.brand-text h1');
  if (titleEl) titleEl.textContent = APP_CONFIG.officeTitle;
  cacheElements();
  bindChrome();
  updateConnectionPill();

  try {
    app.store = await createStore();
  } catch (err) {
    console.error(err);
    showFatal('데이터 저장소를 준비하지 못했어요.', err.message + '\nSupabase 설정을 확인하거나, config.js의 연결 정보를 비워 두면 데모 모드로 실행돼요.');
    return;
  }

  app.demo = app.store.mode === 'demo';
  app.state = app.store.getState();
  app.store.onEvent(onStoreEvent);
  app.avatar = readAvatarPref();
  app.skyTime = readSkyPref();
  app.liveCollapsed = readFlag(LIVE_KEY) || window.innerWidth < 620;
  app.layoutMode = readValue(LAYOUT_KEY) || 'split';

  pickDefaultAssistant();
  applyDeepLink();
  app.floor = initialFloor();
  renderFloorRail();
  renderFloorHead();
  renderChrome();
  mountView();
  updateLivePanel();
  applyLayoutMode(app.layoutMode);
  initOffice();
  if (isOwner()) loadTodayMeal();
  loadPendingRequests();
  restoreFocusMode();
  registerServiceWorker();
  startReminderLoop();
  bindMovement();
  bindCafeControls();
  updateConnectionPill();
  maybeOnboard();
  window.addEventListener('resize', debounce(() => { if (app.office) app.office.resize(); }, 150));
}

function cacheElements() {
  els.connectionPill = document.getElementById('connection-pill');
  els.addAssistant = document.getElementById('add-assistant-btn');
  els.directorBtn = document.getElementById('director-btn');
  els.manageAssistants = document.getElementById('manage-assistants-btn');
  els.notifyBtn = document.getElementById('notify-btn');
  els.loginBtn = document.getElementById('login-btn');
  els.overviewCalendar = document.getElementById('overview-calendar-btn');
  els.assistantSelect = document.getElementById('assistant-select');
  els.statusSelect = document.getElementById('status-select');
  els.assistantRole = document.getElementById('assistant-role');
  els.assistantAvatar = document.getElementById('assistant-avatar');
  els.assistantPicker = document.querySelector('.assistant-picker');
  els.statusControl = document.querySelector('.status-control');
  els.floorHead = document.getElementById('floor-head');
  els.tabs = document.getElementById('tabs');
  els.viewRoot = document.getElementById('view-root');
  els.layout = document.querySelector('.layout');
  els.drawerExpand = document.getElementById('drawer-expand-btn');
  els.officeExpand = document.getElementById('office-expand-btn');
  els.office = document.getElementById('office3d');
  els.officeStage = document.getElementById('office-stage');
  els.bubbles = document.getElementById('bubbles');
  els.officeFallback = document.getElementById('office-fallback');
  els.railList = document.getElementById('floor-list');
  els.floorNow = document.getElementById('floor-now');
  els.floorEyebrow = document.getElementById('floor-eyebrow');
  els.floorTitle = document.getElementById('floor-title');
  els.floorSub = document.getElementById('floor-sub');
  els.floorDesc = document.getElementById('floor-desc');
  els.floorState = document.getElementById('floor-state');
  els.livePanel = document.getElementById('live-panel');
  els.elevator = document.getElementById('elevator-overlay');
  els.joystick = document.getElementById('cafe-joystick');
  els.joystickKnob = document.getElementById('cafe-joystick-knob');
  els.emoteBar = document.getElementById('cafe-emote-bar');
  els.emoteToggle = document.getElementById('cafe-emote-toggle');
  els.layoutSwitch = document.getElementById('layout-switch');
  els.skyToggle = document.getElementById('sky-time-toggle');
  els.officeStage = document.getElementById('office-stage');
  els.officeHint = document.getElementById('office-hint');
  els.statusLegend = document.getElementById('status-legend');
  els.cafeLink = document.getElementById('cafe-link-btn');
}

function bindChrome() {
  els.addAssistant.addEventListener('click', () => {
    if (!ensureOwner()) return;
    openAssistantForm(app, null);
  });
  if (els.manageAssistants) els.manageAssistants.addEventListener('click', () => {
    if (!ensureOwner()) return;
    openAssistantManager(app);
  });
  if (els.directorBtn) els.directorBtn.addEventListener('click', () => openDirector());
  if (els.loginBtn) els.loginBtn.addEventListener('click', () => openLoginModal());
  els.notifyBtn.addEventListener('click', () => {
    if (!ensureOwner()) return;
    openNotificationModal(app);
  });
  if (els.overviewCalendar) els.overviewCalendar.addEventListener('click', () => {
    if (!ensureOwner()) return;
    openOverviewCalendarModal(app);
  });
  if (els.cafeLink) els.cafeLink.addEventListener('click', copyCafeLink);
  els.connectionPill.addEventListener('click', () => {
    if (!isOwner()) openLoginModal();
    else openSetupHelp();
  });
  if (els.drawerExpand) els.drawerExpand.addEventListener('click', () => setDrawerExpanded(!app.drawerExpanded));
  if (els.officeExpand) els.officeExpand.addEventListener('click', () => setOfficeExpanded(!app.officeExpanded));
  if (els.emoteToggle) els.emoteToggle.addEventListener('click', () => setEmoteOpen(!app.emoteOpen));
  if (els.layoutSwitch) {
    els.layoutSwitch.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => setLayoutMode(btn.getAttribute('data-layout')));
    });
  }
  els.assistantSelect.addEventListener('change', () => selectAssistant(els.assistantSelect.value));
  els.statusSelect.addEventListener('change', async () => {
    const assistant = selectedAssistant();
    if (!assistant) return;
    try {
      await app.store.patch('assistants', assistant.id, { status: els.statusSelect.value });
      toast('상태를 "' + els.statusSelect.value + '"로 바꿨어요.', 'success');
    } catch (err) {
      toast('상태를 바꾸지 못했어요: ' + err.message, 'error');
    }
  });
  els.bubbles.addEventListener('click', (event) => {
    const bubble = event.target.closest('[data-bubble-id]');
    if (bubble) selectAssistant(bubble.getAttribute('data-bubble-id'));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (isOwner() && (!app.meal || app.meal.loading || app.meal.date !== dateKeyOf(new Date()))) loadTodayMeal();
  });
}

/* ── 인증 · 보안 경계 ──────────────────────────────────────── */

function isOwner() {
  if (app.demo) return true;
  return !!(app.store && app.store.session);
}

function token() {
  return app.store && app.store.session ? app.store.session.access_token : '';
}

function ensureOwner() {
  if (isOwner()) return true;
  openLoginModal();
  return false;
}

function openLoginModal(opts = {}) {
  const modal = openModal({
    title: '🔐 쌤작업실 로그인',
    subtitle: opts.reason || '2F~7F의 업무·일정·채팅은 대표님만 열람할 수 있어요.',
    content:
      '<div class="security-modal-note">3D 비서실 8개 층은 로그인 없이도 구경할 수 있어요. 다만 개인 일정·할 일·채팅·블로그·자료신청 열람은 로그인 후에만 열립니다.</div>' +
      '<form class="form" id="login-form">' +
        '<label class="field"><span>이메일</span><input type="email" name="email" required autocomplete="email" placeholder="yechanssam2022@gmail.com"></label>' +
        '<label class="field"><span>비밀번호</span><input type="password" name="password" autocomplete="current-password" placeholder="매직링크를 쓰면 비워 두세요"></label>' +
        '<div class="auth-actions"><button type="submit" class="btn primary">비밀번호로 로그인</button>' +
        '<button type="button" class="btn ghost" id="send-magic">로그인 링크 받기</button></div>' +
      '</form>' +
      '<p class="auth-note">한 번 로그인한 기기에서는 세션이 유지되어, 층을 옮길 때 다시 묻지 않습니다.</p>' +
      '<button type="button" class="btn ghost small" id="login-help">연결 안내 보기</button>',
    footer: '<span class="meta-line">로그인은 Supabase Auth(공개 anon 키)로 처리됩니다</span><div class="foot-right"><button type="button" class="btn ghost" data-close>닫기</button></div>',
  });
  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);
  modal.body.querySelector('#login-help').addEventListener('click', () => { modal.close(); openSetupHelp(); });
  const form = modal.body.querySelector('#login-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    if (!email) { toast('이메일을 입력해 주세요.'); return; }
    if (!password) { toast('비밀번호를 입력하거나 로그인 링크를 받아 주세요.'); return; }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = '로그인 중…';
    try {
      await app.store.signInWithPassword(email, password);
      modal.close();
      await onSignedIn();
    } catch (err) {
      toast('로그인하지 못했어요: ' + err.message, 'error');
      btn.disabled = false;
      btn.textContent = '비밀번호로 로그인';
    }
  });
  modal.body.querySelector('#send-magic').addEventListener('click', async () => {
    const email = String(new FormData(form).get('email') || '').trim();
    if (!email) { toast('이메일을 입력해 주세요.'); return; }
    try {
      await app.store.signInWithOtp(email);
      toast('로그인 링크를 보냈어요. 메일함을 확인해 주세요.', 'success');
    } catch (err) {
      toast('링크를 보내지 못했어요: ' + err.message, 'error');
    }
  });
  return modal;
}

async function onSignedIn() {
  app.state = app.store.getState();
  optionsRefresh();
  renderFloorRail();
  renderFloorHead();
  renderChrome();
  mountView();
  updateLivePanel();
  loadTodayMeal();
  loadPendingRequests();
  toast('로그인했어요. 모든 층의 업무를 열람할 수 있어요.', 'success');
  if (app.office) {
    app.office.setAssistants(activeAssistants());
    app.office.setLocked(false);
  }
  if (app.floor !== 2) goFloor(2);
}

function optionsRefresh() {
  pickDefaultAssistant();
}

function readValue(key) {
  try { return localStorage.getItem(key); } catch (err) { return null; }
}

function readFlag(key) {
  try { return localStorage.getItem(key) === '1'; } catch (err) { return false; }
}

function writeFlag(key, value) {
  try {
    if (value) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch (err) { /* 저장 공간 없음 */ }
}

/* ── 층 ────────────────────────────────────────────────────── */

function initialFloor() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('floor');
  if (raw) {
    const lower = String(raw).toLowerCase();
    if (lower === 'cafe' || lower === '1') return 1;
    if (lower === 'sky' || lower === 'library' || lower === '8') return 8;
    const n = Number(raw);
    if (n >= 1 && n <= 8) return n;
  }
  if (isOwner()) {
    let saved = 0;
    try { saved = Number(localStorage.getItem(FLOOR_KEY)); } catch (err) { saved = 0; }
    return saved >= 1 && saved <= 8 ? saved : DEFAULT_FLOOR_OWNER;
  }
  return DEFAULT_FLOOR_GUEST;
}

function goFloor(n, opts = {}) {
  const id = Number(n);
  const floor = floorByNum(id);
  if (!floor) return;
  app.floor = id;
  if (isOwner()) { try { localStorage.setItem(FLOOR_KEY, String(id)); } catch (err) { /* 저장 공간 없음 */ } }
  if (!opts.skip3d && app.office) app.office.setFloor(id);
  updateUrlFloor(id);
  renderFloorRail();
  renderFloorHead();
  renderChrome();
  mountView();
  updateLivePanel();
  updateJoystick();
  updateOfficeHint();
}

function updateUrlFloor(n) {
  try {
    const url = new URL(window.location.href);
    const floor = floorByNum(n);
    url.searchParams.set('floor', n === 1 ? 'cafe' : (n === 8 ? 'sky' : String(n)));
    if (!floor) url.searchParams.delete('floor');
    history.replaceState(null, '', url.toString());
  } catch (err) { /* ignore */ }
}

function renderFloorRail() {
  if (!els.railList) return;
  const owner = isOwner();
  els.railList.innerHTML = FLOORS.map((f) => {
    const locked = !f.public && !owner;
    const badge = floorBadge(f.n);
    return '<button type="button" class="floor-btn' + (f.n === app.floor ? ' active' : '') + (locked ? ' locked' : '') + '" data-floor="' + f.n + '" title="' + escapeHtml(f.name + ' · ' + f.sub) + '">' +
      '<span class="fnum">' + escapeHtml(String(f.n)) + 'F</span>' +
      '<span class="ftext"><span class="fname">' + escapeHtml(f.emoji + ' ' + f.name) + '</span><span class="fsub">' + escapeHtml(f.sub) + '</span></span>' +
      (locked ? '<span class="fbadge lock">🔒</span>' : (badge ? '<span class="fbadge">' + escapeHtml(badge) + '</span>' : '')) +
    '</button>';
  }).join('');
  els.railList.querySelectorAll('[data-floor]').forEach((btn) => {
    btn.addEventListener('click', () => goFloor(Number(btn.getAttribute('data-floor'))));
  });
  if (els.floorNow) els.floorNow.textContent = String(app.floor) + 'F';
}

function floorBadge(n) {
  const f = floorByNum(n);
  if (!f) return '';
  if (!f.public && !isOwner()) return '';
  if (n === 2 && app.pendingRequests > 0) return '신청 ' + app.pendingRequests;
  if (n === 2) {
    const busy = activeAssistants().filter((a) => a.status === '진행 중').length;
    return busy ? busy + '명' : '';
  }
  if (n === 7) {
    const approvals = (app.state.tasks || []).filter((t) => t.status === '검토 대기').length;
    return approvals ? '결재 ' + approvals : '';
  }
  if (n === 6) {
    const live = (app.state.tasks || []).filter((t) => t.status === '진행 중').length;
    return live ? live + '건' : '';
  }
  return '';
}

function renderFloorHead() {
  const f = floorByNum(app.floor);
  if (!f) return;
  if (els.floorEyebrow) els.floorEyebrow.textContent = f.n + 'F · ' + String(f.key || '').toUpperCase();
  if (els.floorTitle) els.floorTitle.textContent = f.n + 'F ' + f.name;
  if (els.floorSub) els.floorSub.textContent = f.sub;
  if (els.floorDesc) els.floorDesc.textContent = f.desc;
  if (els.floorState) {
    const owner = isOwner();
    els.floorState.textContent = f.public ? '누구나 입장' : (owner ? '대표님 열람 가능' : '🔒 열람 잠금 · 3D 구경 가능');
    els.floorState.className = 'floor-state' + (f.public ? ' open' : (owner ? ' owner' : ' locked'));
  }
  if (els.cafeLink) els.cafeLink.classList.toggle('hidden', !(f.n === 1 || f.n === 8));
  updateOfficeHint();
}

function updateOfficeHint() {
  if (!els.officeHint) return;
  const text = app.floor === 1 ? '바닥을 눌러 걷기 · 방향키/WASD · 엘리베이터 안에서 층 선택'
    : app.floor === 8 ? '표지를 눌러 자료 보기 · 바닥을 눌러 걷기 · 엘리베이터로 다른 층'
      : '드래그로 회전 · 휠/핀치로 확대 · 엘리베이터로 층 이동';
  els.officeHint.textContent = text;
  if (els.statusLegend) els.statusLegend.classList.toggle('hidden', !(app.floor === 2 && isOwner()));
}

function copyCafeLink() {
  const url = window.location.origin + window.location.pathname + '?floor=cafe';
  const done = () => toast('1층 카페 링크를 복사했어요. 이 주소만 보내면 돼요!', 'success');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
  } else fallbackCopy(url, done);
}

function fallbackCopy(text, done) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    done();
  } catch (err) {
    toast('복사하지 못했어요. 주소창의 ?floor=cafe 주소를 복사해 주세요.', 'error');
  }
}

/* ── 엘리베이터 · 아바타 ───────────────────────────────────── */

function openElevatorPicker() {
  if (app.elevatorOpen || !els.elevator) return;
  if (!app.avatar) return;
  app.elevatorOpen = true;
  els.elevator.innerHTML =
    '<div class="elevator-card">' +
      '<div class="elevator-head"><span>🛗</span><div><strong>어느 층으로 이동할까요?</strong><small>통유리 전망 엘리베이터</small></div>' +
      '<button type="button" class="elevator-close" data-elevator-close>✕</button></div>' +
      '<div class="elevator-grid">' + FLOORS.map((f) =>
        '<button type="button" class="elevator-floor' + (f.n === app.floor ? ' active' : '') + (f.public || isOwner() ? '' : ' locked') + '" data-elevator-floor="' + f.n + '">' +
          '<span class="enum">' + f.n + 'F</span><span class="ename">' + escapeHtml(f.emoji + ' ' + f.name) + '</span>' +
          (f.public || isOwner() ? '' : '<span class="elock">🔒</span>') + '</button>').join('') + '</div>' +
      (isOwner() ? '' : '<p class="elevator-note">2F~7F는 3D 구경은 자유, 업무 열람은 대표님 로그인 후에 열려요.</p>') +
    '</div>';
  els.elevator.classList.remove('hidden');
  // 엘리베이터 층 선택 중에는 감정표현 바·조이스틱을 잠시 숨겨 버튼이 가려지지 않게 합니다
  if (els.officeStage) els.officeStage.classList.add('elevator-open');
  if (app.emoteOpen) setEmoteOpen(false);
  els.elevator.querySelector('[data-elevator-close]').addEventListener('click', closeElevatorPicker);
  els.elevator.querySelectorAll('[data-elevator-floor]').forEach((btn) => {
    btn.addEventListener('click', () => rideToFloor(Number(btn.getAttribute('data-elevator-floor'))));
  });
}

function closeElevatorPicker() {
  app.elevatorOpen = false;
  if (els.officeStage) els.officeStage.classList.remove('elevator-open');
  if (els.elevator) {
    els.elevator.classList.add('hidden');
    els.elevator.innerHTML = '';
  }
}

function rideToFloor(n) {
  closeElevatorPicker();
  if (n === app.floor) return;
  if (app.office && typeof app.office.rideElevator === 'function') {
    app.office.rideElevator(n);
    setTimeout(() => goFloor(n, { skip3d: true }), 700);
  } else {
    goFloor(n);
  }
}

function readAvatarPref() {
  try {
    const raw = localStorage.getItem(AVATAR_KEY);
    const value = raw ? JSON.parse(raw) : null;
    if (!value || !value.name) return null;
    const outfit = value.outfit && typeof value.outfit === 'object' ? {
      hat: ['beret', 'ribbon'].includes(value.outfit.hat) ? value.outfit.hat : 'none',
      glasses: !!value.outfit.glasses,
      bag: ['leather', 'mint'].includes(value.outfit.bag) ? value.outfit.bag : 'none',
    } : null;
    return {
      name: String(value.name).slice(0, 14),
      kind: AVATAR_KINDS.some((k) => k.id === value.kind) ? value.kind : 'bear',
      color: /^#[0-9a-f]{6}$/i.test(value.color || '') ? value.color : '#f6cf82',
      outfit,
    };
  } catch (err) {
    return null;
  }
}

function readSkyPref() {
  try {
    const value = localStorage.getItem(SKY_STORAGE_KEY);
    return ['auto', 'day', 'sunset', 'night'].includes(value) ? value : 'auto';
  } catch (err) {
    return 'auto';
  }
}

function setAvatar(avatar) {
  app.avatar = avatar || null;
  try {
    if (avatar) localStorage.setItem(AVATAR_KEY, JSON.stringify(avatar));
    else localStorage.removeItem(AVATAR_KEY);
  } catch (err) { /* 저장 공간 없음 */ }
  if (app.office && app.office.setMyAvatar) app.office.setMyAvatar(app.avatar);
  if (app.office && app.avatar && app.avatar.outfit && app.office.setAvatarOutfit) app.office.setAvatarOutfit(app.avatar.outfit);
  updateJoystick();
}

function maybeOnboard() {
  if (app.avatar) return;
  openAvatarOnboarding();
}

function openAvatarOnboarding() {
  let draft = { name: '', kind: 'bear', color: '#f6cf82' };
  const kindRow = () => AVATAR_KINDS.map((k) =>
    '<button type="button" class="onboard-kind' + (draft.kind === k.id ? ' active' : '') + '" data-onboard-kind="' + k.id + '">' +
      '<span>' + (k.id === 'duck' ? '🦆' : k.id === 'sprout' ? '🌱' : k.id === 'bunny' ? '🐰' : k.id === 'cat' ? '🐱' : k.id === 'fox' ? '🦊' : '🐻') + '</span>' + k.label + '</button>').join('');
  const colorRow = () => AVATAR_COLORS.map((c) =>
    '<button type="button" class="onboard-color' + (draft.color === c ? ' active' : '') + '" data-onboard-color="' + c + '" style="background:' + c + '"></button>').join('');
  const modal = openModal({
    title: '🙂 AI 비서실에 오신 걸 환영해요',
    subtitle: '닉네임과 클레이 아바타를 고르면 1층 카페 로비에서 바로 걸어 다닐 수 있어요.',
    content:
      '<div class="onboard-card">' +
        '<label class="field"><span>닉네임</span><input id="onboard-name" maxlength="14" placeholder="예: 달붕이, 김선생님" value="' + escapeHtml(draft.name) + '"></label>' +
        '<div class="field"><span>아바타</span><div class="onboard-kinds" id="onboard-kinds">' + kindRow() + '</div></div>' +
        '<div class="field"><span>색</span><div class="onboard-colors" id="onboard-colors">' + colorRow() + '</div></div>' +
        '<p class="onboard-note">1F 카페와 8F 스카이라운지 자료실은 누구나 구경할 수 있어요. 2F~7F의 업무 자료는 대표님 로그인 후에 열립니다.</p>' +
      '</div>',
    footer: '<button type="button" class="btn ghost" data-skip>그냥 둘러보기</button>' +
      '<div class="foot-right">' +
        '<button type="button" class="btn secondary" data-owner-login>🔐 쌤작업실 로그인</button>' +
        '<button type="button" class="btn primary" data-enter>AI 비서실 입장하기</button>' +
      '</div>',
  });
  const nameInput = modal.body.querySelector('#onboard-name');
  nameInput.addEventListener('input', () => { draft.name = nameInput.value; });
  const rebind = () => {
    modal.body.querySelector('#onboard-kinds').innerHTML = kindRow();
    modal.body.querySelector('#onboard-colors').innerHTML = colorRow();
    modal.body.querySelectorAll('[data-onboard-kind]').forEach((btn) => btn.addEventListener('click', () => {
      draft.kind = btn.getAttribute('data-onboard-kind');
      rebind();
    }));
    modal.body.querySelectorAll('[data-onboard-color]').forEach((btn) => btn.addEventListener('click', () => {
      draft.color = btn.getAttribute('data-onboard-color');
      rebind();
    }));
  };
  rebind();
  modal.footer.querySelector('[data-skip]').addEventListener('click', () => modal.close());
  const ownerLoginBtn = modal.footer.querySelector('[data-owner-login]');
  if (ownerLoginBtn) {
    ownerLoginBtn.addEventListener('click', () => {
      modal.close();
      openLoginModal();
    });
  }
  modal.footer.querySelector('[data-enter]').addEventListener('click', () => {
    const name = (nameInput.value || '').trim();
    if (!name) { toast('닉네임을 적어 주세요.', 'error'); nameInput.focus(); return; }
    setAvatar({ name, kind: draft.kind, color: draft.color });
    modal.close();
    toast(name + '님, 1층 카페로 입장했어요! 바닥을 눌러 걸어 보세요.', 'success');
    if (app.floor !== 1) goFloor(1);
    if (app.cafeTab) { app.cafeTab = 'avatar'; mountView(); }
  });
}

function updateJoystick() {
  if (!els.joystick) return;
  const onCafe = !!app.avatar && (app.floor === 1 || app.floor === 8);
  els.joystick.classList.toggle('hidden', !onCafe);
  if (els.emoteBar) {
    els.emoteBar.classList.toggle('hidden', !onCafe);
    if (!onCafe) setEmoteOpen(false);
  }
  if (els.emoteToggle) els.emoteToggle.classList.toggle('hidden', !onCafe);
  if (els.skyToggle) {
    els.skyToggle.classList.toggle('hidden', app.floor !== 8);
    updateSkyButtons();
  }
}

function updateSkyButtons() {
  if (!els.skyToggle) return;
  els.skyToggle.querySelectorAll('[data-sky-time]').forEach((btn) => {
    const on = btn.getAttribute('data-sky-time') === (app.skyTime || 'auto');
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function applySkyTime(mode) {
  app.skyTime = ['auto', 'day', 'sunset', 'night'].includes(mode) ? mode : 'auto';
  try { localStorage.setItem(SKY_STORAGE_KEY, app.skyTime); } catch (err) { /* 저장 공간 없음 */ }
  if (app.office && app.office.setTimeOfDay) app.office.setTimeOfDay(app.skyTime);
  updateSkyButtons();
  updateStageMood();
}

function updateStageMood() {
  if (!els.officeStage) return;
  const resolved = (app.office && app.office.sky && app.office.sky.current) || (app.skyTime === 'auto' ? 'day' : app.skyTime);
  els.officeStage.dataset.sky = resolved;
}

function bindCafeControls() {
  if (els.emoteBar) {
    els.emoteBar.querySelectorAll('[data-cafe-emote]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!app.avatar) { toast('먼저 아바타로 입장해 주세요.', 'info'); return; }
        const emoji = btn.getAttribute('data-cafe-emote') || '👋';
        if (app.office && app.office.emote) app.office.emote(emoji);
        if (emoji === '☕' && app.office && app.office.serveCoffee) app.office.serveCoffee();
        if (window.innerWidth <= 980) setEmoteOpen(false);
      });
    });
  }
  if (els.skyToggle) {
    els.skyToggle.querySelectorAll('[data-sky-time]').forEach((btn) => {
      btn.addEventListener('click', () => applySkyTime(btn.getAttribute('data-sky-time')));
    });
    updateSkyButtons();
  }
}

/* ── 카페 메타버스 액션 (퀴즈 · 쪽지 · 거울 · 자리) ──────────── */

function handleCafeAction(event = {}) {
  if (!event || !event.type) return;
  if (event.type === 'quiz') { openQuizModal(); return; }
  if (event.type === 'hidden') { openTipModal(event); return; }
  if (event.type === 'mirror') { openAvatarDressModal(); return; }
  if (event.type === 'seat') { toast((event.label || '자리') + '에 앉았어요. 바닥을 누르면 일어나요.', 'info'); return; }
  if (event.type === 'coffee') { toast('☕ 커피를 들었어요. 가끔 한 모금 마셔요.', 'success'); return; }
  if (event.type === 'cat') { toast('고양이가 기지개를 켜며 냐옹~ 💖', 'info'); }
}

function openTipModal(event = {}) {
  const tip = pickTip(String(event.id || event.label || 'cafe') + ':' + Date.now() + ':' + Math.random());
  const modal = openModal({
    title: (tip.emoji || event.emoji || '💌') + ' ' + tip.title,
    subtitle: (event.label || '카페에서 찾은 쪽지') + ' · 오늘의 교육 팁',
    content: '<div class="tip-card"><div class="tip-emoji">' + escapeHtml(tip.emoji || '💌') + '</div>' +
      '<div><p>' + escapeHtml(tip.body) + '</p></div></div>' +
      '<p class="meta-line">천천히 읽고, 오늘 한 아이에게 한 번만 써 보세요.</p>',
    footer: '<span class="meta-line">숨은 오브젝트를 누르면 새 쪽지가 나와요</span><div class="foot-right">' +
      '<button type="button" class="btn ghost small" data-another-tip>다른 쪽지</button>' +
      '<button type="button" class="btn primary" data-close>확인</button></div>',
  });
  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);
  const another = modal.footer.querySelector('[data-another-tip]');
  if (another) another.addEventListener('click', () => { modal.close(); openTipModal(event); });
  return modal;
}

function openQuizModal() {
  const quiz = pickTodayQuiz();
  const modal = openModal({
    title: '🎯 오늘의 느린학습자 O·X',
    subtitle: '카페 키오스크 · 기초학력 퀴즈',
    content: '<p class="quiz-question">' + escapeHtml(quiz.question) + '</p>' +
      '<div class="quiz-answers">' +
        '<button type="button" class="quiz-answer o" data-quiz-answer="o">O</button>' +
        '<button type="button" class="quiz-answer x" data-quiz-answer="x">X</button>' +
      '</div>' +
      '<div class="quiz-result-slot"></div>',
    footer: '<span class="meta-line">오늘의 문제 1개 · 현장 교사 눈높이</span><div class="foot-right">' +
      '<button type="button" class="btn primary" data-close>닫기</button></div>',
  });
  const slot = modal.body.querySelector('.quiz-result-slot');
  let answered = false;
  modal.body.querySelectorAll('[data-quiz-answer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (answered) return;
      answered = true;
      const choice = btn.getAttribute('data-quiz-answer') === 'o';
      const result = answerQuiz(quiz, choice);
      slot.innerHTML = '<div class="quiz-result ' + (result.correct ? 'correct' : 'wrong') + '">' +
        '<strong>' + escapeHtml(result.message) + '</strong><p>' + escapeHtml(result.explain) + '</p></div>';
      modal.body.querySelectorAll('[data-quiz-answer]').forEach((b) => { b.disabled = true; });
      if (result.correct) {
        const crowned = app.office && app.office.crownAvatar ? app.office.crownAvatar(10) : false;
        toast(crowned ? '정답! 황금 왕관을 받았어요 👑' : '정답! 아바타로 입장하면 왕관이 씌워져요 👑', 'success');
      } else {
        toast('아쉽지만 괜찮아요. 해설을 읽어 보세요 🌱', 'info');
      }
    });
  });
  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);
  return modal;
}

function saveAvatarOutfit(outfit) {
  if (!app.avatar) return null;
  app.avatar = Object.assign({}, app.avatar, { outfit });
  try { localStorage.setItem(AVATAR_KEY, JSON.stringify(app.avatar)); } catch (err) { /* 저장 공간 없음 */ }
  if (app.office && app.office.setAvatarOutfit) app.office.setAvatarOutfit(outfit);
  return outfit;
}

function openAvatarDressModal() {
  if (!app.avatar) {
    toast('먼저 아바타로 입장하면 거울 앞에서 꾸밀 수 있어요.', 'info');
    app.cafeTab = 'avatar';
    if (app.floor !== 1) goFloor(1); else mountView();
    return null;
  }
  const current = Object.assign({ hat: 'none', glasses: false, bag: 'none' }, app.avatar.outfit || {});
  const groups = [
    { title: '모자', items: [
      { key: 'hat', value: 'none', emoji: '🚫', label: '모자 없음' },
      { key: 'hat', value: 'beret', emoji: '👒', label: '베레모' },
      { key: 'hat', value: 'ribbon', emoji: '🎀', label: '리본' },
    ] },
    { title: '선글라스', items: [
      { key: 'glasses', value: false, emoji: '🚫', label: '선글라스 없음' },
      { key: 'glasses', value: true, emoji: '🕶️', label: '선글라스' },
    ] },
    { title: '가방', items: [
      { key: 'bag', value: 'none', emoji: '🚫', label: '가방 없음' },
      { key: 'bag', value: 'leather', emoji: '🎒', label: '책가방' },
      { key: 'bag', value: 'mint', emoji: '👜', label: '민트 가방' },
    ] },
  ];
  const optionHtml = (o) => {
    const active = o.key === 'glasses' ? (!!current.glasses === (o.value === true)) : (current[o.key] === o.value);
    return '<button type="button" class="outfit-option' + (active ? ' active' : '') + '" data-outfit-key="' + o.key + '" data-outfit-value="' + escapeHtml(String(o.value)) + '">' +
      '<b>' + o.emoji + '</b><span>' + o.label + '</span></button>';
  };
  const grid = () => '<div data-outfit-groups>' + groups.map((g) =>
    '<p class="outfit-note outfit-group-title">' + g.title + '</p><div class="outfit-grid">' + g.items.map(optionHtml).join('') + '</div>'
  ).join('') + '</div>';
  const modal = openModal({
    title: '👒 내 아바타 꾸미기',
    subtitle: '아치형 거울 앞 · 바로 착용되고 저장돼요',
    content: '<p class="outfit-note">모자 · 선글라스 · 가방을 골라 보세요. 거울에 비친 내 모습이 바로 바뀌어요.</p>' + grid() +
      '<p class="outfit-note" data-outfit-state>지금: ' + escapeHtml(current.hat === 'none' ? '모자 없음' : current.hat === 'beret' ? '베레모' : '리본') + ' · ' + (current.glasses ? '선글라스' : '선글라스 없음') + ' · ' + escapeHtml(current.bag === 'none' ? '가방 없음' : current.bag === 'mint' ? '민트 가방' : '책가방') + '</p>',
    footer: '<span class="meta-line">다음에 들어와도 그대로예요</span><div class="foot-right"><button type="button" class="btn primary" data-close>저장하고 닫기</button></div>',
  });
  const gridWrap = modal.body.querySelector('[data-outfit-groups]');
  const state = modal.body.querySelector('[data-outfit-state]');
  const refresh = () => {
    gridWrap.innerHTML = grid();
    state.textContent = '지금: ' + (current.hat === 'none' ? '모자 없음' : current.hat === 'beret' ? '베레모' : '리본') + ' · ' + (current.glasses ? '선글라스' : '선글라스 없음') + ' · ' + (current.bag === 'none' ? '가방 없음' : current.bag === 'mint' ? '민트 가방' : '책가방');
    bindGrid();
  };
  const bindGrid = () => {
    gridWrap.querySelectorAll('[data-outfit-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-outfit-key');
        const raw = btn.getAttribute('data-outfit-value');
        current[key] = key === 'glasses' ? (raw === 'true') : raw;
        saveAvatarOutfit(Object.assign({}, current));
        refresh();
      });
    });
  };
  bindGrid();
  modal.footer.querySelector('[data-close]').addEventListener('click', () => { saveAvatarOutfit(Object.assign({}, current)); modal.close(); toast('꾸민 모습을 저장했어요!', 'success'); });
  return modal;
}

function bindMovement() {
  const keys = new Set();
  const apply = () => {
    if (!app.office || typeof app.office.setJoystick !== 'function') return;
    if (!app.avatar || (app.floor !== 1 && app.floor !== 8)) { app.office.setJoystick(0, 0); return; }
    let x = 0;
    let y = 0;
    if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) x += 1;
    if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) y += 1;
    if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) y -= 1;
    app.office.setJoystick(x, y);
  };
  const typing = (target) => {
    const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
    return tag === 'input' || tag === 'textarea' || (target && target.isContentEditable);
  };
  window.addEventListener('keydown', (event) => {
    if (typing(event.target)) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].indexOf(event.key) < 0) return;
    keys.add(event.key);
    apply();
    if (event.key.indexOf('Arrow') === 0) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (keys.delete(event.key)) apply();
  });
  if (els.joystick && els.joystickKnob) {
    let dragging = false;
    let rect = null;
    const setFrom = (event) => {
      if (!rect) rect = els.joystick.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const len = Math.hypot(dx, dy) || 1;
      const nx = Math.max(-1, Math.min(1, dx / Math.max(1, len)));
      const ny = Math.max(-1, Math.min(1, dy / Math.max(1, len)));
      els.joystickKnob.style.transform = 'translate(' + (nx * 18) + 'px,' + (ny * 18) + 'px)';
      if (app.office) app.office.setJoystick(nx, -ny);
    };
    els.joystick.addEventListener('pointerdown', (event) => {
      dragging = true;
      rect = els.joystick.getBoundingClientRect();
      els.joystick.setPointerCapture(event.pointerId);
      setFrom(event);
    });
    els.joystick.addEventListener('pointermove', (event) => { if (dragging) setFrom(event); });
    const stop = () => {
      dragging = false;
      els.joystickKnob.style.transform = 'translate(0,0)';
      if (app.office) app.office.setJoystick(0, 0);
    };
    els.joystick.addEventListener('pointerup', stop);
    els.joystick.addEventListener('pointercancel', stop);
  }
}

/* ── 모바일 크게 보기 ──────────────────────────────────────── */

function setEmoteOpen(open) {
  app.emoteOpen = !!open;
  if (els.emoteBar) els.emoteBar.classList.toggle('open', app.emoteOpen);
  if (els.emoteToggle) {
    els.emoteToggle.setAttribute('aria-expanded', app.emoteOpen ? 'true' : 'false');
    els.emoteToggle.classList.toggle('active', app.emoteOpen);
    els.emoteToggle.textContent = app.emoteOpen ? '✕' : '😊';
    els.emoteToggle.setAttribute('aria-label', app.emoteOpen ? '감정 표현 닫기' : '감정 표현 열기');
  }
}

function syncLayoutSwitch(mode) {
  if (!els.layoutSwitch) return;
  els.layoutSwitch.querySelectorAll('[data-layout]').forEach((btn) => {
    const on = btn.getAttribute('data-layout') === mode;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function setLayoutMode(mode) {
  const m = ['office', 'split', 'chat'].indexOf(mode) >= 0 ? mode : 'split';
  app.layoutMode = m;
  try { localStorage.setItem(LAYOUT_KEY, m); } catch (err) { /* 저장 공간 없음 */ }
  setOfficeExpanded(m === 'office');
  setDrawerExpanded(m === 'chat');
  syncLayoutSwitch(m);
  if (app.office && typeof app.office.resize === 'function') {
    requestAnimationFrame(() => app.office.resize());
  }
}

function applyLayoutMode(mode) {
  const m = ['office', 'split', 'chat'].indexOf(mode) >= 0 ? mode : 'split';
  app.layoutMode = m;
  if (els.layout) {
    els.layout.classList.toggle('office-expanded', m === 'office');
    els.layout.classList.toggle('drawer-expanded', m === 'chat');
  }
  app.officeExpanded = m === 'office';
  app.drawerExpanded = m === 'chat';
  syncLayoutSwitch(m);
}

function setDrawerExpanded(expanded) {
  app.drawerExpanded = !!expanded;
  app.layoutMode = app.drawerExpanded ? 'chat' : (app.officeExpanded ? 'office' : 'split');
  syncLayoutSwitch(app.layoutMode);
  if (app.drawerExpanded && app.officeExpanded) setOfficeExpanded(false);
  if (els.layout) els.layout.classList.toggle('drawer-expanded', app.drawerExpanded);
  if (!els.drawerExpand) return;
  els.drawerExpand.setAttribute('aria-pressed', app.drawerExpanded ? 'true' : 'false');
  const label = app.drawerExpanded ? '3D 사무실 보기' : '채팅 화면 크게 보기';
  els.drawerExpand.setAttribute('aria-label', label);
  els.drawerExpand.title = label;
  const icon = els.drawerExpand.querySelector('.expand-icon');
  const text = els.drawerExpand.querySelector('.expand-label');
  if (icon) icon.textContent = app.drawerExpanded ? '🏢' : '⤢';
  if (text) text.textContent = app.drawerExpanded ? '사무실' : '크게';
  if (!app.drawerExpanded && app.office && typeof app.office.resize === 'function') {
    requestAnimationFrame(() => app.office.resize());
  }
}

function setOfficeExpanded(expanded) {
  app.officeExpanded = !!expanded;
  app.layoutMode = app.officeExpanded ? 'office' : (app.drawerExpanded ? 'chat' : 'split');
  syncLayoutSwitch(app.layoutMode);
  if (app.officeExpanded && app.drawerExpanded) setDrawerExpanded(false);
  if (els.layout) els.layout.classList.toggle('office-expanded', app.officeExpanded);
  if (els.officeExpand) {
    els.officeExpand.setAttribute('aria-pressed', app.officeExpanded ? 'true' : 'false');
    const label = app.officeExpanded ? '채팅·패널 다시 보기' : '3D 화면 크게 보기';
    els.officeExpand.setAttribute('aria-label', label);
    els.officeExpand.title = label;
    const icon = els.officeExpand.querySelector('.expand-icon');
    const text = els.officeExpand.querySelector('.expand-label');
    if (icon) icon.textContent = app.officeExpanded ? '💬' : '⤢';
    if (text) text.textContent = app.officeExpanded ? '채팅' : '크게';
  }
  if (app.office && typeof app.office.resize === 'function') {
    requestAnimationFrame(() => app.office.resize());
  }
}

function showFatal(title, detail) {
  const root = document.getElementById('view-root');
  if (!root) return;
  root.innerHTML = '<div class="fatal-card"><h2>' + escapeHtml(title) + '</h2><pre>' + escapeHtml(detail || '') + '</pre>' +
    '<button class="btn primary" onclick="location.reload()">다시 시도</button></div>';
}

/* ── 상태/이벤트 ───────────────────────────────────────────── */

function onStoreEvent(type) {
  app.state = app.store.getState();
  if (type === 'auth') {
    updateConnectionPill();
    pickDefaultAssistant();
    renderChrome();
    mountView();
    if (app.office) {
      app.office.setAssistants(activeAssistants());
      app.office.setLocked(!isOwner());
    }
    renderBubbles();
    return;
  }
  if (type === 'realtime') {
    updateConnectionPill();
    return;
  }
  if (type === 'data' || type === 'change') {
    const assistants = activeAssistants();
    if (app.floor === 2) {
      if (!assistants.some((a) => String(a.id) === String(app.selectedId))) {
        pickDefaultAssistant();
        renderChrome();
        mountView();
      } else {
        updateChromeValues();
        if (app.view && app.view.update) app.view.update();
      }
    } else if (app.view && app.view.update) {
      app.view.update();
    }
    if (app.office) app.office.setAssistants(assistants);
    renderBubbles();
    updateConnectionPill();
    renderFloorRail();
    updateLivePanel();
  }
}

function activeAssistants() {
  return (app.state.assistants || []).filter((a) => a.is_active !== false);
}

function staffOrder(list) {
  const rank = (a) => {
    const index = DEPT_ORDER.indexOf(a.role);
    return index < 0 ? 99 : index;
  };
  return list.slice().sort((a, b) => rank(a) - rank(b));
}

function selectedAssistant() {
  return (app.state.assistants || []).find((a) => String(a.id) === String(app.selectedId)) || null;
}

function pickDefaultAssistant() {
  const list = activeAssistants();
  if (!list.length) { app.selectedId = null; return; }
  if (!list.some((a) => String(a.id) === String(app.selectedId))) app.selectedId = list[0].id;
}

function applyDeepLink() {
  const params = new URLSearchParams(window.location.search);
  const tab = params.get('tab');
  if (!tab) return;
  const list = activeAssistants();
  const target = list.find((a) => viewForRole(a.role) === tab);
  if (target) {
    app.selectedId = target.id;
    app.activeTab = tab;
  }
}

function selectAssistant(id) {
  if (!id) return;
  app.selectedId = String(id);
  const assistant = selectedAssistant();
  if (app.office) app.office.select(app.selectedId);
  if (assistant) {
    const roleView = viewForRole(assistant.role);
    if (app.activeTab === 'schedule' && roleView !== 'schedule') app.activeTab = 'chat';
    if (app.activeTab === 'blog' && roleView !== 'blog') app.activeTab = 'chat';
    if (app.activeTab === 'todo' && roleView !== 'todo') app.activeTab = 'chat';
    if (app.activeTab === 'requests') app.activeTab = 'chat';
    if (roleView === 'todo') app.activeTab = 'todo';
  }
  renderChrome();
  mountView();
  renderBubbles();
}

/* ── 화면 뼈대 ─────────────────────────────────────────────── */

function renderChrome() {
  updateConnectionPill();
  const owner = isOwner();
  const onOffice = app.floor === 2 && owner;
  if (els.assistantPicker) els.assistantPicker.classList.toggle('hidden', !onOffice);
  if (els.statusControl) els.statusControl.classList.toggle('hidden', !onOffice);
  if (els.floorHead) {
    const f = floorByNum(app.floor);
    els.floorHead.classList.toggle('hidden', onOffice);
    if (f) {
      els.floorHead.innerHTML = '<span class="floor-head-emoji">' + f.emoji + '</span>' +
        '<div class="floor-head-text"><strong>' + f.n + 'F ' + escapeHtml(f.name) + '</strong>' +
        '<small>' + escapeHtml(f.sub) + '</small></div>';
    }
  }
  if (els.tabs) els.tabs.classList.toggle('hidden', !onOffice);
  els.addAssistant.classList.toggle('hidden', !owner);
  if (els.manageAssistants) els.manageAssistants.classList.toggle('hidden', !owner);
  if (els.notifyBtn) els.notifyBtn.classList.toggle('hidden', !owner);
  if (els.directorBtn) els.directorBtn.classList.toggle('hidden', !owner);
  if (els.loginBtn) els.loginBtn.classList.toggle('hidden', owner);
  if (els.overviewCalendar) els.overviewCalendar.classList.toggle('hidden', !owner);
  if (!onOffice) { updateJoystick(); return; }
  const assistants = activeAssistants();
  els.assistantSelect.innerHTML = assistants.length ? assistantOptions(assistants) : '<option value="">비서 없음</option>';
  if (!assistants.length) {
    els.assistantAvatar.textContent = '🏢';
    els.assistantRole.textContent = '비서를 추가해 주세요';
    els.statusSelect.innerHTML = '';
    els.statusSelect.disabled = true;
    els.tabs.innerHTML = '';
    return;
  }
  els.statusSelect.disabled = false;
  els.statusSelect.innerHTML = STATUSES.map((s) => '<option value="' + s + '">' + s + '</option>').join('');
  els.tabs.innerHTML = '';
  updateChromeValues();
  renderTabs();
}

function assistantOptions(assistants) {
  const groups = DEPARTMENTS.map((dept) => ({
    label: dept.label,
    items: assistants.filter((a) => dept.roles.indexOf(a.role) >= 0),
  }));
  const etc = assistants.filter((a) => DEPARTMENTS.every((d) => d.roles.indexOf(a.role) < 0));
  if (etc.length) groups.push({ label: '✨ 그 밖의 업무', items: etc });
  return groups.filter((g) => g.items.length).map((g) =>
    '<optgroup label="' + escapeHtml(g.label) + '">' + g.items.map((a) =>
      '<option value="' + escapeHtml(a.id) + '"' + (String(a.id) === String(app.selectedId) ? ' selected' : '') + '>' +
      escapeHtml(a.emoji || '🤖') + ' ' + escapeHtml(a.name) + (a.role === 'worksheet' && app.pendingRequests ? '  (' + app.pendingRequests + '건 신청)' : '') +
      '</option>').join('') + '</optgroup>').join('');
}

function deptLabelOf(role) {
  const dept = DEPARTMENTS.find((d) => d.roles.indexOf(role) >= 0);
  return dept ? dept.label.replace(/^[^\s]+\s/, '') : '그 밖의 업무';
}

function updateChromeValues() {
  const assistant = selectedAssistant();
  if (!assistant) return;
  els.assistantAvatar.textContent = assistant.emoji || '🤖';
  els.assistantAvatar.style.background = (assistant.color || '#8f9bd4') + '22';
  els.assistantRole.textContent = deptLabelOf(assistant.role) + ' · ' + roleLabel(assistant.role) + ' · ' + (assistant.status || '대기');
  els.statusSelect.value = assistant.status || '대기';
  if (els.assistantSelect.value !== String(assistant.id)) els.assistantSelect.value = String(assistant.id);
  renderTabs();
}

function tabsFor(assistant) {
  const tabs = [
    { id: 'chat', label: '💬 채팅' },
    { id: 'board', label: '🗂 업무 보드' },
  ];
  const view = viewForRole(assistant.role);
  if (view === 'schedule') tabs.push({ id: 'schedule', label: assistant.role === 'school_event' ? '🏫 학교행사' : '📅 일정' });
  if (view === 'blog') tabs.push({ id: 'blog', label: '📊 블로그' });
  if (view === 'todo') tabs.push({ id: 'todo', label: '✅ 할 일 목록' });
  if (assistant.role === 'worksheet') {
    tabs.push({ id: 'requests', label: '📥 카페 자료신청' + (app.pendingRequests ? ' ' + app.pendingRequests : '') });
  }
  return tabs;
}

function renderTabs() {
  const assistant = selectedAssistant();
  if (!assistant) { els.tabs.innerHTML = ''; return; }
  const tabs = tabsFor(assistant);
  if (!tabs.some((t) => t.id === app.activeTab)) app.activeTab = 'chat';
  els.tabs.innerHTML = tabs.map((t) =>
    '<button type="button" class="tab' + (app.activeTab === t.id ? ' active' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>').join('');
  els.tabs.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      app.activeTab = btn.getAttribute('data-tab');
      renderTabs();
      mountView();
    });
  });
}

function mountView() {
  if (app.view && app.view.destroy) app.view.destroy();
  app.view = null;
  els.viewRoot.innerHTML = '';

  if (app.floor === 1) {
    app.view = createCafeView(app);
    app.view.mount(els.viewRoot);
    return;
  }
  if (app.floor === 8) {
    app.view = createLibraryView(app);
    app.view.mount(els.viewRoot);
    return;
  }
  if (app.floor === 7) {
    app.view = createCeoView(app);
    app.view.mount(els.viewRoot);
    return;
  }
  if (app.floor === 6) {
    if (!isOwner()) { renderSecurityCard(); return; }
    app.view = createMeetingView(app);
    app.view.mount(els.viewRoot);
    return;
  }
  if (app.floor === 3 || app.floor === 4 || app.floor === 5) {
    if (!isOwner()) { renderSecurityCard(); return; }
    app.view = createRoomView(app, app.floor);
    app.view.mount(els.viewRoot);
    return;
  }
  // 2F 피클 — 기존 비서실 화면
  if (!isOwner()) { renderSecurityCard(); return; }
  if (app.floor !== 2) return;
  const assistant = selectedAssistant();
  if (!assistant) {
    els.viewRoot.innerHTML =
      '<div class="empty-state large"><div class="empty-icon">🏢</div>' +
      '<p class="empty-title">아직 비서가 없어요</p>' +
      '<p class="empty-desc">오른쪽 위 "+ 새 비서 추가"로 첫 비서를 맞이해 주세요.</p></div>';
    return;
  }
  if (app.activeTab === 'board') app.view = createBoardView(app);
  else if (app.activeTab === 'schedule') app.view = createScheduleView(app);
  else if (app.activeTab === 'blog') app.view = createBlogView(app);
  else if (app.activeTab === 'todo') app.view = createTodoView(app);
  else if (app.activeTab === 'requests') app.view = createRequestsView(app);
  else app.view = createChatView(app, assistant);
  app.view.mount(els.viewRoot);
}

function renderSecurityCard() {
  const f = floorByNum(app.floor);
  els.viewRoot.innerHTML =
    '<div class="security-card">' +
      '<div class="security-icon">🔒</div>' +
      '<h2>' + escapeHtml(f.n + 'F ' + f.name) + ' · 보안 구역</h2>' +
      '<p class="security-lead">쌤작업실 대표님 로그인 후 열람 가능</p>' +
      '<p class="security-desc">이 층의 3D 공간은 자유롭게 둘러볼 수 있어요. 하지만 일정·할 일·채팅·블로그·자료신청 같은 개인 정보는 로그인한 기기에서만 보입니다.</p>' +
      '<div class="security-actions">' +
        '<button type="button" class="btn primary" data-login>🔐 쌤작업실 로그인</button>' +
        '<button type="button" class="btn ghost" data-goto="1">☕ 1F 카페</button>' +
        '<button type="button" class="btn ghost" data-goto="8">📚 8F 자료실</button>' +
      '</div>' +
      (f.n === 7 ? '<p class="security-note">대표님과의 만남은 7F 대표실 화면에서 예약할 수 있어요.</p>' : '') +
    '</div>';
  els.viewRoot.querySelector('[data-login]').addEventListener('click', () => openLoginModal());
  els.viewRoot.querySelectorAll('[data-goto]').forEach((btn) => btn.addEventListener('click', () => goFloor(Number(btn.getAttribute('data-goto')))));
}

/* ── LIVE / DONE 오버레이 ─────────────────────────────────── */

function updateLivePanel() {
  if (!els.livePanel) return;
  const f = floorByNum(app.floor);
  if (!isOwner()) { els.livePanel.classList.add('hidden'); els.livePanel.innerHTML = ''; return; }
  els.livePanel.classList.remove('hidden');
  if (f.n === 1 || f.n === 8) {
    els.livePanel.className = 'live-panel public';
    els.livePanel.innerHTML = '<div class="live-public">' +
      (f.n === 1 ? '☕ 1F 카페 · 방명록과 자료신청을 받고 있어요' : '📚 8F 스카이라운지 · 누구나 자료를 내려받을 수 있어요') +
      '</div>';
    return;
  }
  els.livePanel.className = 'live-panel' + (app.liveCollapsed ? ' collapsed' : '');
  const tasks = app.state.tasks || [];
  const live = tasks.filter((t) => t.status === '진행 중').slice(0, 4);
  const todayKey = dateKeyOf(new Date());
  const done = tasks.filter((t) => t.status === '완료' && String(t.updated_at || '').slice(0, 10) === todayKey).slice(0, 4);
  const assistants = activeAssistants();
  const nameOf = (id) => {
    const a = assistants.find((x) => String(x.id) === String(id));
    return a ? a.emoji + ' ' + a.name : '🤖 비서';
  };
  const timeOf = (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  els.livePanel.innerHTML =
    '<button type="button" class="live-toggle" data-live-toggle aria-expanded="' + (!app.liveCollapsed) + '">' +
      '<span class="live-dot"></span><strong>LIVE</strong><span class="live-sub">지금 진행 중 ' + live.length + '건</span>' +
      '<span class="live-caret">' + (app.liveCollapsed ? '▸' : '▾') + '</span>' +
    '</button>' +
    '<div class="live-body">' +
      (live.length ? '<ul class="live-list">' + live.map((t) =>
        '<li><span class="live-bullet"></span><div><strong>' + escapeHtml(t.title) + '</strong><small>' + escapeHtml(nameOf(t.assistant_id)) + '</small></div><time>' + escapeHtml(timeOf(t.updated_at || t.created_at)) + '</time></li>').join('') + '</ul>'
        : '<p class="live-empty">지금 진행 중인 작업이 없어요</p>') +
      '<div class="live-divider"><span></span><strong>DONE</strong><span class="live-sub">오늘 한 일 ' + done.length + '건</span></div>' +
      (done.length ? '<ul class="live-list done">' + done.map((t) =>
        '<li><span class="live-bullet done"></span><div><strong>' + escapeHtml(t.title) + '</strong><small>' + escapeHtml(nameOf(t.assistant_id)) + '</small></div><time>' + escapeHtml(timeOf(t.updated_at || t.created_at)) + '</time></li>').join('') + '</ul>'
        : '<p class="live-empty">오늘 완료된 일이 아직 없어요</p>') +
    '</div>';
  const toggle = () => {
    app.liveCollapsed = !app.liveCollapsed;
    writeFlag(LIVE_KEY, app.liveCollapsed);
    updateLivePanel();
  };
  els.livePanel.querySelector('[data-live-toggle]').addEventListener('click', toggle);
}

/* ── 오늘의 급식 ───────────────────────────────────────────── */

let mealRequestId = 0;

async function loadTodayMeal() {
  if (!isOwner()) return null;
  const requestId = ++mealRequestId;
  if (app.office && typeof app.office.setMealMenu === 'function') app.office.setMealMenu({ loading: true });
  let result;
  try {
    result = await fetchSchoolMeal();
  } catch (err) {
    result = { ok: false, hasMeal: false, items: [], emptyMessage: '급식 정보를 불러오지 못했어요', emptyHint: '잠시 뒤 다시 확인해 주세요' };
  }
  if (requestId !== mealRequestId) return app.meal;
  applyMeal(result);
  return result;
}

function applyMeal(meal) {
  app.meal = meal && typeof meal === 'object' ? meal : null;
  if (app.office && typeof app.office.setMealMenu === 'function') app.office.setMealMenu(app.meal);
  if (app.view && app.view.update && app.floor === 7) app.view.update();
  return app.meal;
}

function openMealModal(input) {
  const meal = input || app.meal || {};
  const items = Array.isArray(meal.items) ? meal.items.map((item) => typeof item === 'string' ? item : (item && item.name) || '').filter(Boolean) : [];
  const metaLine = [meal.dateLabel, meal.calories].filter(Boolean).join(' · ');
  let content;
  if (meal.loading || (!items.length && !meal.emptyMessage && !app.meal)) {
    content = '<div class="meal-empty"><strong>급식 메뉴를 불러오는 중이에요…</strong><p>충남 당진 송산초등학교 오늘의 중식</p></div>';
  } else if (items.length) {
    content = '<div class="notice-card meal-summary"><strong>' + escapeHtml(meal.schoolName || '충남 당진 송산초등학교') + ' · ' + escapeHtml(meal.mealType || '중식') + '</strong><p>' + escapeHtml(metaLine) + '</p></div>' +
      '<ul class="meal-list">' + items.map((item) => '<li><span class="meal-dot" aria-hidden="true"></span>' + escapeHtml(item) + '</li>').join('') + '</ul>' +
      '<p class="meta-line">나이스 교육정보 개방 포털 급식 정보</p>';
  } else {
    content = '<div class="meal-empty"><strong>' + escapeHtml(meal.emptyMessage || '오늘은 급식이 없는 날이에요') + '</strong><p>' + escapeHtml(meal.emptyHint || '') + '</p></div>' +
      (metaLine ? '<p class="meta-line">' + escapeHtml(metaLine) + '</p>' : '') +
      '<p class="meta-line">나이스 교육정보 개방 포털 급식 정보</p>';
  }
  const modal = openModal({
    title: '🍱 오늘의 급식',
    subtitle: meal.dateLabel ? meal.dateLabel + ' · 충남 당진 송산초등학교' : '충남 당진 송산초등학교',
    content,
    footer: '<span class="meta-line">급식은 매일 아침 새로 불러와요</span><div class="foot-right">' +
      '<button type="button" class="btn ghost small" data-meal-refresh>새로고침</button>' +
      '<button type="button" class="btn primary" data-close>확인</button></div>',
  });
  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);
  const refresh = modal.footer.querySelector('[data-meal-refresh]');
  if (refresh) refresh.addEventListener('click', async () => {
    refresh.disabled = true;
    refresh.textContent = '불러오는 중…';
    modal.close();
    await loadTodayMeal();
    openMealModal();
  });
  return modal;
}

/* ── 일정 알림 ─────────────────────────────────────────────── */

function startReminderLoop() {
  checkReminders();
  checkFocusExpiry();
  setInterval(() => {
    checkReminders();
    checkFocusExpiry();
  }, 30000);
}

async function checkReminders() {
  if (!app.store || !isOwner()) return;
  const nowMs = Date.now();
  const schedules = app.state.schedules || [];
  if (!schedules.length) return;
  const occurrences = expandSchedules(schedules, new Date(nowMs - 5 * 60000), new Date(nowMs + 8 * 24 * 60 * 60 * 1000));
  for (let i = 0; i < occurrences.length; i += 1) {
    const occ = occurrences[i];
    if (occ.is_completed) continue;
    const remind = occ.remind_minutes_before;
    if (remind === null || remind === undefined) continue;
    const startMs = occ.occurrenceStart.getTime();
    const remindAt = startMs - Number(remind) * 60000;
    if (nowMs < remindAt || nowMs >= startMs + 5 * 60000) continue;
    const cacheKey = occ.id + '|' + occ.occurrenceStart.toISOString();
    if (app.notified.has(cacheKey)) continue;
    app.notified.add(cacheKey);
    notifySchedule({ title: occ.title, start_at: occ.occurrenceStart.toISOString(), location: occ.location, id: occ.id });
    if (!occ.isRecurring && !occ.isSpan) {
      try { await app.store.patch('schedules', occ.id, { notified_at: new Date().toISOString() }); } catch (err) { console.warn(err); }
    }
  }
}

async function notifySchedule(schedule) {
  const title = '🔔 ' + schedule.title;
  const body = formatDateTimeKo(schedule.start_at) + (schedule.location ? ' · ' + schedule.location : '');
  toast(title + ' — ' + body, 'info', 6000);
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const options = { body, icon: './icons/icon-192.png', tag: 'schedule-' + schedule.id };
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      const registration = await navigator.serviceWorker.ready;
      if (registration && registration.showNotification) {
        await registration.showNotification(title, options);
        return;
      }
    }
    new Notification(title, options);
  } catch (err) { console.warn(err); }
}

/* ── 소장실 · 집중 근무 ────────────────────────────────────── */

function openDirector() {
  if (!ensureOwner()) return null;
  return openDirectorRecommendations(app);
}

function readStoredFocusMode() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(FOCUS_STORAGE_KEY) || 'null'); } catch (err) { saved = null; }
  if (!saved || !saved.active) return { active: false, until: null, directive: '', mode: 'work' };
  const until = saved.until ? Number(saved.until) : null;
  if (!until || !Number.isFinite(until) || until <= Date.now()) {
    try { localStorage.removeItem(FOCUS_STORAGE_KEY); } catch (err) { /* 저장소 없음 */ }
    return { active: false, until: null, directive: '', mode: 'work' };
  }
  const directive = String(saved.directive || '');
  const mode = saved.mode === 'cafe' || saved.mode === 'rest' || saved.mode === 'work' ? saved.mode : parseDirectiveMode(directive);
  return { active: true, until, directive, mode };
}

function persistFocusMode() {
  try {
    if (app.focus.active) localStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(app.focus));
    else localStorage.removeItem(FOCUS_STORAGE_KEY);
  } catch (err) { /* 저장 공간 없음 */ }
}

function applyFocusMode(mode) {
  const until = mode && mode.until ? Number(mode.until) : null;
  const requested = !!(mode && mode.active);
  const active = requested && (!until || (Number.isFinite(until) && until > Date.now()));
  const directive = active ? String((mode && mode.directive) || '') : '';
  const requestedMode = mode && (mode.mode === 'cafe' || mode.mode === 'rest' || mode.mode === 'work') ? mode.mode : null;
  app.focus = { active, until: active ? until : null, directive, mode: active ? (requestedMode || parseDirectiveMode(directive)) : 'work' };
  persistFocusMode();
  if (app.office && typeof app.office.setFocusMode === 'function') app.office.setFocusMode(app.focus);
  return app.focus;
}

function focusUntilFromTime(timeText) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(timeText || '').trim());
  if (!match) return null;
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(match[1]), Number(match[2]), 0, 0);
  if (Number.isNaN(target.getTime()) || target.getTime() <= now.getTime()) return null;
  return target.getTime();
}

function startFocusMode(options = {}) {
  const directive = String(options.directive || '').trim();
  if (!directive) return { ok: false, message: '지시 내용을 적어 주세요.' };
  const until = Number(options.until) || focusUntilFromTime(options.time);
  if (!until || until <= Date.now()) return { ok: false, message: '종료 시각이 이미 지나갔어요. 지금보다 뒤 시각을 골라 주세요.' };
  const focus = applyFocusMode({ active: true, until, directive });
  return { ok: true, focus };
}

function stopFocusMode() { return applyFocusMode({ active: false }); }
function checkFocusExpiry() { if (app.focus.active && app.focus.until && Date.now() >= app.focus.until) applyFocusMode({ active: false }); }
function restoreFocusMode() { const stored = readStoredFocusMode(); if (stored.active) applyFocusMode(stored); return app.focus; }

/* ── 3D ────────────────────────────────────────────────────── */

async function initOffice() {
  try {
    // 수수고딕(MongSuSuGothicMW) 폰트 로딩 확실하게 대기 후 3D 시작
    if (document.fonts && document.fonts.load) {
      try {
        await Promise.all([
          document.fonts.load('54px "SuSuGothicMW"'),
          document.fonts.load('bold 54px "SuSuGothicMW"'),
          document.fonts.load('normal 54px "SuSuGothicMW"'),
          document.fonts.ready,
        ]);
      } catch (e) {}
    }
    const module = await import('./office3d.js');
    app.office = new module.OfficeScene(els.office, {
      floor: app.floor,
      onSelect: (id) => {
        const key = id ? String(id) : null;
        app.bubbleVisibleId = key && app.bubbleVisibleId === key ? null : key;
        if (key) selectAssistant(key);
        renderBubbles();
      },
      onProject: (points) => positionBubbles(points),
      onMeal: () => openMealModal(),
      onDirector: () => openDirector(),
      onFocusEnd: () => applyFocusMode({ active: false }),
      onCafePanel: (tab) => {
        app.cafeTab = tab === 'request' ? 'request' : tab === 'library' ? 'guestbook' : 'guestbook';
        if (app.floor !== 1) goFloor(1);
        else mountView();
        if (tab === 'request' && app.view && app.view.update) app.view.update();
      },
      onElevatorCall: () => openElevatorPicker(),
      onResident: (name) => {
        const who = name ? name + ' 비서' : '상주 비서';
        toast(isOwner() ? who + '가 2F에서 함께 일하고 있어요.' : who + '는 2F에서 일하고 있어요. 업무 내용은 대표님 로그인 후에 볼 수 있어요.', 'info');
      },
      onMeetingRequest: () => { if (app.floor !== 7) goFloor(7); setTimeout(openMeetingReserveModal, 250); },
      onLibraryItem: (item) => {
        if (item) openLibraryItemModal(app, item);
        else toast(isOwner() ? '오른쪽 + 자료 올리기 버튼으로 서가에 자료를 등록해 보세요.' : '아직 등록된 자료가 없어요.', 'info');
      },
      onCafeAction: (event) => handleCafeAction(event),
    });
    app.office.setLocked(!isOwner());
    app.office.setAssistants(staffOrder(activeAssistants()));
    app.office.select(app.selectedId);
    if (typeof app.office.setMealMenu === 'function') app.office.setMealMenu(isOwner() ? (app.meal || { loading: true }) : null);
    if (app.focus.active && typeof app.office.setFocusMode === 'function') app.office.setFocusMode(app.focus);
    if (app.floor !== 1 || app.avatar) app.office.setFloor(app.floor, { instant: true });
    if (app.avatar) app.office.setMyAvatar(app.avatar);
    if (app.office.setTimeOfDay) app.office.setTimeOfDay(app.skyTime);
    updateStageMood();
    updateJoystick();
    renderBubbles();
    if (app.floor === 8) refreshLibraryScene();
  } catch (err) {
    console.error('3D 비서실을 불러오지 못했어요.', err);
    app.officeFailed = true;
    if (els.officeFallback) {
      els.officeFallback.classList.remove('hidden');
      els.officeFallback.innerHTML = '<div class="fallback-card"><strong>3D 화면을 불러오지 못했어요</strong>' +
        '<p>인터넷 연결이나 CDN 차단 때문일 수 있어요. 오른쪽 화면에서 모든 기능은 그대로 쓸 수 있어요.</p>' +
        '<div class="fallback-list">' + activeAssistants().map((a) =>
          '<button type="button" data-fallback-assistant="' + escapeHtml(a.id) + '">' + escapeHtml(a.emoji) + ' ' + escapeHtml(a.name) + '</button>').join('') + '</div></div>';
      els.officeFallback.querySelectorAll('[data-fallback-assistant]').forEach((btn) => {
        btn.addEventListener('click', () => selectAssistant(btn.getAttribute('data-fallback-assistant')));
      });
    }
  }
}

function refreshLibraryScene() {
  if (!app.office || !app.office.setLibraryItems) return;
  import('./lib/cafe-data.js').then((mod) => mod.listLibraryItems()).then((res) => {
    const rows = res.rows || [];
    app.office.setLibraryItems(rows);
    if (app.office.setLibraryLikes) app.office.setLibraryLikes(likeMapForItems(rows));
  }).catch(() => {});
}

function renderBubbles() {
  if (!els.bubbles) return;
  const assistants = activeAssistants();
  if (app.officeFailed || app.floor !== 2 || !isOwner()) {
    els.bubbles.innerHTML = '';
    return;
  }
  const existing = new Set(Array.from(els.bubbles.querySelectorAll('[data-bubble-id]')).map((el) => el.getAttribute('data-bubble-id')));
  assistants.forEach((assistant) => {
    const id = String(assistant.id);
    let bubble = els.bubbles.querySelector('[data-bubble-id="' + CSS.escape(id) + '"]');
    const text = assistant.status_bubble || (STATUS_META[assistant.status] ? STATUS_META[assistant.status].bubble : '대기 중이에요');
    const html = '<span class="bubble-name">' + escapeHtml(assistant.emoji || '🤖') + ' ' + escapeHtml(assistant.name) + '</span>' +
      '<span class="bubble-text">' + escapeHtml(text) + '</span>';
    if (!bubble) {
      bubble = document.createElement('button');
      bubble.type = 'button';
      bubble.className = 'speech-bubble';
      bubble.setAttribute('data-bubble-id', id);
      bubble.style.opacity = '0';
      els.bubbles.appendChild(bubble);
    }
    if (bubble.dataset.signature !== html) {
      bubble.innerHTML = html;
      bubble.dataset.signature = html;
    }
    bubble.classList.toggle('selected', String(app.selectedId) === id);
    bubble.classList.toggle('status-done', assistant.status === '완료');
    bubble.classList.toggle('status-review', assistant.status === '검토 대기');
    bubble.classList.toggle('status-working', assistant.status === '진행 중');
    existing.delete(id);
  });
  existing.forEach((id) => {
    const el = els.bubbles.querySelector('[data-bubble-id="' + CSS.escape(id) + '"]');
    if (el) el.remove();
  });
}

function positionBubbles(points) {
  const list = points || [];
  if (!list.length) {
    // 좌표가 없을 때(엘리베이터 이동 중·층 전환)는 말풍선을 모두 숨깁니다
    els.bubbles.querySelectorAll('.speech-bubble').forEach((el) => { el.style.opacity = '0'; });
    return;
  }
  list.forEach((point) => {
    const el = els.bubbles.querySelector('[data-bubble-id="' + CSS.escape(point.id) + '"]');
    if (!el) return;
    if (!point.visible || point.y < 0 || String(point.id) !== String(app.bubbleVisibleId)) {
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
      return;
    }
    el.style.opacity = '1';
    el.style.pointerEvents = 'auto';
    el.style.transform = 'translate(' + point.x + 'px, ' + point.y + 'px) translate(-50%, -100%)';
  });
}

/* ── 자료신청 · 만남 예약 ──────────────────────────────────── */

async function loadPendingRequests() {
  if (!isOwner()) { app.pendingRequests = 0; renderFloorRail(); return; }
  const res = await listMaterialRequests(token());
  app.pendingRequests = (res.rows || []).filter((r) => (r.status || '대기') === '대기').length;
  renderFloorRail();
  if (app.floor === 2) renderChrome();
}

function openRequests() {
  if (!ensureOwner()) return;
  const worksheet = activeAssistants().find((a) => a.role === 'worksheet');
  if (worksheet) {
    app.selectedId = worksheet.id;
    app.activeTab = 'requests';
  } else {
    app.activeTab = 'requests';
  }
  if (app.floor !== 2) goFloor(2);
  else { renderChrome(); mountView(); }
  toast('2F 학습지 비서의 「카페 자료신청 관리」를 열었어요.', 'info');
}

function openMeetingReserveModal() {
  const modal = openModal({
    title: '📅 대표님 만남 사전 예약',
    subtitle: '7F 대표실 · 달붕이 비서 데스크',
    content:
      '<form class="cafe-form" id="reserve-form">' +
        '<div class="cafe-form-row"><label class="field"><span>날짜 · 시간 *</span><input type="datetime-local" name="meetAt" required></label>' +
        '<label class="field"><span>신청자 이름 *</span><input name="name" maxlength="30" required></label></div>' +
        '<label class="field"><span>연락처 (선택)</span><input name="contact" maxlength="80"></label>' +
        '<label class="field"><span>만남 내용</span><textarea name="agenda" rows="3" maxlength="1000" placeholder="예: 강의 문의, 협업 제안, 콘텐츠 제휴 등"></textarea></label>' +
        '<p class="cafe-privacy">연락처는 예약 확인에만 쓰고 공개되지 않아요.</p>' +
      '</form>',
    footer: '<span class="meta-line">대표님만 확인합니다</span><div class="foot-right">' +
      '<button type="button" class="btn ghost" data-close>닫기</button>' +
      '<button type="button" class="btn primary" data-send>📅 예약 보내기</button></div>',
  });
  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);
  modal.footer.querySelector('[data-send]').addEventListener('click', async () => {
    const form = modal.body.querySelector('#reserve-form');
    const data = new FormData(form);
    const payload = {
      name: String(data.get('name') || '').trim(),
      meetAt: String(data.get('meetAt') || '').trim(),
      contact: String(data.get('contact') || '').trim(),
      agenda: String(data.get('agenda') || '').trim(),
    };
    if (!payload.name || !payload.meetAt) { toast('이름과 날짜·시간을 적어 주세요.', 'error'); return; }
    const mod = await import('./lib/cafe-data.js');
    const res = await mod.addMeetingRequest(payload);
    if (!res.ok) { toast(res.error || '예약을 보내지 못했어요.', 'error'); return; }
    modal.close();
    toast('만남 예약을 보냈어요! 확인 후 연락드릴게요.', 'success');
    if (app.isOwner() && app.floor === 7 && app.view && app.view.refresh) app.view.refresh();
  });
}

async function registerAdoptedTask(question, answer, assignments) {
  const assistant = activeAssistants()[0];
  if (!assistant) return { ok: false };
  const title = '[6F 합동] ' + String(question || '').slice(0, 40);
  const description = (assignments || []).map((a) =>
    '[' + a.owner + ' 담당] ' + a.title + '\n' + a.steps.map((s, i) => '  ' + (i + 1) + ') ' + s).join('\n')).join('\n\n');
  try {
    await app.createTask({
      assistant_id: assistant.id,
      title,
      description,
      status: '대기',
      result_data: { source: '6f-meeting', adopted: answer && answer.persona ? answer.persona.id : '', assignments },
    });
    return { ok: true, title };
  } catch (err) {
    console.warn('채택 업무를 등록하지 못했어요.', err);
    return { ok: false, error: err.message };
  }
}

/* ── 연결 상태 · 설정 안내 ─────────────────────────────────── */

function updateConnectionPill() {
  if (!els.connectionPill) return;
  let label = '연결 대기 (데모 모드)';
  let cls = 'pill warn';
  if (!app.demo) {
    if (isOwner()) { label = '실시간 DB 연결됨'; cls = 'pill ok'; }
    else { label = '카페 방문객 · 로그인'; cls = 'pill muted'; }
  }
  els.connectionPill.className = cls;
  els.connectionPill.innerHTML = '<i></i>' + escapeHtml(label);
  els.connectionPill.title = app.demo ? '데모 모드 안내 보기' : (isOwner() ? '연결 상태' : '대표님 로그인');
}

function openSetupHelp() {
  const configured = !app.demo;
  const modal = openModal({
    title: 'AI 비서실 연결 안내',
    subtitle: configured ? '실시간 DB 연결 상태를 확인하세요.' : 'Supabase를 연결하면 데이터가 모든 기기에 저장돼요.',
    wide: true,
    content:
      '<div class="notice-card"><strong>지금 상태: ' + (configured ? 'Supabase 설정됨' : '데모 모드 (이 브라우저에만 저장)') + '</strong>' +
      '<p>' + (configured
        ? 'config.js에 연결 정보가 들어 있어요. 로그인하면 2F~7F의 업무 데이터가 열리고, 1F 카페·8F 자료실은 누구나 쓸 수 있어요.'
        : '지금은 화면과 3D 비서실을 미리 보는 단계예요. Supabase를 준비하면 실제 저장·실시간 동기화로 바뀝니다.') + '</p></div>' +
      '<ol class="steps">' +
        '<li><b>Supabase 프로젝트</b> — supabase.com에서 GitHub 계정으로 로그인 → New Project.</li>' +
        '<li><b>카페·자료실 표 만들기</b> — SQL Editor에서 <code>supabase/cafe_guestbook.sql</code>을 붙여 넣고 실행해요.</li>' +
        '<li><b>연결 정보</b> — Project Settings → API의 URL과 anon key를 <code>src/config.js</code>에 넣어요.</li>' +
        '<li><b>로그인 사용자</b> — Authentication → Users에서 본인 이메일을 추가해요.</li>' +
        '<li><b>웹에 올리기</b> — GitHub 저장소 → Settings → Pages.</li>' +
      '</ol>' +
      '<div class="note-card"><strong>안전 안내</strong><p>anon key는 공개되어도 괜찮은 키예요. 표의 접근은 RLS로 잠겨 있어요. service_role 키는 절대 웹 코드에 넣지 마세요.</p></div>',
    footer: '<span class="meta-line">막히면 피클에게 "Supabase 연결 도와줘"라고 말해 주세요.</span><div class="foot-right"><button type="button" class="btn primary" data-close>확인</button></div>',
  });
  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);
}

/* ── 서비스 워커 ───────────────────────────────────────────── */

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    reg.update().catch(() => {});
  }).catch((err) => console.warn('서비스 워커 등록 실패', err));
}

function debounce(fn, wait) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

/* ── 다른 화면에서 쓰는 도우미 ─────────────────────────────── */

app.toast = toast;
app.isOwner = isOwner;
app.token = token;
app.goFloor = goFloor;
app.rideToFloor = rideToFloor;
app.openLogin = openLoginModal;
app.setAvatar = setAvatar;
app.handleCafeAction = handleCafeAction;
app.openQuizModal = openQuizModal;
app.openTipModal = openTipModal;
app.openAvatarDressModal = openAvatarDressModal;
app.applySkyTime = applySkyTime;
app.serveCoffee = () => (app.office && app.office.serveCoffee ? app.office.serveCoffee() : false);
app.emoteAvatar = (emoji) => (app.office && app.office.emote ? app.office.emote(emoji) : false);
app.copyCafeLink = copyCafeLink;
app.openRequests = openRequests;
app.openMeetingReserve = openMeetingReserveModal;
app.registerAdoptedTask = registerAdoptedTask;
app.openAvatarOnboarding = openAvatarOnboarding;
app.activeAssistants = activeAssistants;
app.selectAssistant = selectAssistant;
app.applyMeal = applyMeal;
app.openDirector = openDirector;
app.openDirectorRecommendations = openDirectorRecommendations;
app.loadTodayMeal = loadTodayMeal;
app.openMealModal = openMealModal;
app.startFocusMode = startFocusMode;
app.stopFocusMode = stopFocusMode;
app.setFocusMode = applyFocusMode;
app.restoreFocusMode = restoreFocusMode;
app.focusUntilFromTime = focusUntilFromTime;
app.openTaskDetail = (task) => openTaskModal(app, { task });
app.openOverviewCalendar = () => openOverviewCalendarModal(app);
app.updateTask = async function updateTask(id, values) {
  return app.store.patch('tasks', id, Object.assign({ updated_at: new Date().toISOString() }, values));
};
app.refresh = () => {
  app.state = app.store.getState();
  if (app.view && app.view.update) app.view.update();
  renderFloorRail();
  updateLivePanel();
};
app.createTask = async function createTask(values) {
  const row = {
    id: uuid(),
    assistant_id: values.assistant_id,
    title: values.title,
    description: values.description || '',
    status: values.status || '대기',
    result_summary: '',
    result_data: values.result_data || {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  return app.store.save('tasks', row);
};
app.onMaterialRequestSubmitted = () => { loadPendingRequests(); };

window.__aiOffice = app;

boot();
