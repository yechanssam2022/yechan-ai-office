/**
 * AI 비서실 - 메인 앱
 * 화면 뼈대, 3D 사무실, 탭 전환, 실시간 동기화, 일정 알림을 담당합니다.
 */
import { APP_CONFIG, STATUSES, STATUS_META } from './config.js';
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
  // 소장님의 '전체 업무 지시' 상태 — mode: work(집중 근무) · cafe(카페 티타임) · rest(휴식)
  focus: { active: false, until: null, directive: '', mode: 'work' },
  // 모바일 "크게 보기" 상태 (3D 사무실을 접고 작업 공간을 화면 전체로)
  drawerExpanded: false,
};

const FOCUS_STORAGE_KEY = 'yechan-ai-office:focus-mode';

/* 지시 내용 → 행동 모드 (office3d.js 와 같은 규칙) */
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

/* 지시 모드 이름 (화면 표시용) */
const FOCUS_MODE_META = {
  work: { emoji: '💼', label: '집중 근무', desc: '모든 비서가 각자 책상에서 집중 근무 중이에요' },
  cafe: { emoji: '☕', label: '카페 티타임', desc: '모든 비서가 사내 카페 8석에 앉아 티타임을 즐기는 중이에요' },
  rest: { emoji: '🛋️', label: '휴식', desc: '모든 비서가 휴게실·라운지에서 잠시 쉬는 중이에요' },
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

  pickDefaultAssistant();
  applyDeepLink();
  renderChrome();
  mountView();
  initOffice();
  loadTodayMeal();
  restoreFocusMode();
  registerServiceWorker();
  startReminderLoop();
  updateConnectionPill();
}

function cacheElements() {
  els.connectionPill = document.getElementById('connection-pill');
  els.addAssistant = document.getElementById('add-assistant-btn');
  els.directorBtn = document.getElementById('director-btn');
  els.manageAssistants = document.getElementById('manage-assistants-btn');
  els.notifyBtn = document.getElementById('notify-btn');
  els.overviewCalendar = document.getElementById('overview-calendar-btn');
  els.assistantSelect = document.getElementById('assistant-select');
  els.statusSelect = document.getElementById('status-select');
  els.assistantRole = document.getElementById('assistant-role');
  els.assistantAvatar = document.getElementById('assistant-avatar');
  els.tabs = document.getElementById('tabs');
  els.viewRoot = document.getElementById('view-root');
  els.layout = document.querySelector('.layout');
  els.drawerExpand = document.getElementById('drawer-expand-btn');
  els.office = document.getElementById('office3d');
  els.bubbles = document.getElementById('bubbles');
  els.officeFallback = document.getElementById('office-fallback');
}

function bindChrome() {
  els.addAssistant.addEventListener('click', () => {
    if (!ensureAuthorized()) return;
    openAssistantForm(app, null);
  });
  if (els.manageAssistants) {
    els.manageAssistants.addEventListener('click', () => {
      if (!ensureAuthorized()) return;
      openAssistantManager(app);
    });
  }
  if (els.directorBtn) {
    els.directorBtn.addEventListener('click', () => openDirector());
  }
  els.notifyBtn.addEventListener('click', () => openNotificationModal(app));
  // 📅 종합 달력 — 3D 비서실 왼쪽 위 버튼 (개인 일정 + 학교 행사 + 미완료 할 일)
  if (els.overviewCalendar) {
    els.overviewCalendar.addEventListener('click', () => {
      if (!ensureAuthorized()) return;
      openOverviewCalendarModal(app);
    });
  }
  els.connectionPill.addEventListener('click', () => openSetupHelp());
  // 📱 모바일: 3D 사무실을 접고 채팅(작업 공간)을 화면 전체로 — 버튼 한 번으로 전환
  if (els.drawerExpand) {
    els.drawerExpand.addEventListener('click', () => setDrawerExpanded(!app.drawerExpanded));
  }
  els.assistantSelect.addEventListener('change', () => {
    selectAssistant(els.assistantSelect.value);
  });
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
  // 다른 탭에 다녀오면 날짜가 바뀌었는지 확인해 오늘 급식을 다시 불러옵니다.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (!app.meal || app.meal.loading || app.meal.date !== dateKeyOf(new Date())) loadTodayMeal();
  });
}

/* ── 모바일 "크게 보기" (3D 사무실 ↔ 전체 화면 작업 공간) ────── */

function setDrawerExpanded(expanded) {
  app.drawerExpanded = !!expanded;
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
  // 사무실을 다시 펼칠 때 3D 캔버스 크기를 새로 맞춥니다.
  if (!app.drawerExpanded && app.office && typeof app.office.resize === 'function') {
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
    if (app.office) app.office.setAssistants(activeAssistants());
    renderBubbles();
    return;
  }
  if (type === 'realtime') {
    updateConnectionPill();
    return;
  }
  if (type === 'data' || type === 'change') {
    const assistants = activeAssistants();
    if (!assistants.some((a) => String(a.id) === String(app.selectedId))) {
      pickDefaultAssistant();
      renderChrome();
      mountView();
    } else {
      updateChromeValues();
      if (app.view && app.view.update) app.view.update();
    }
    if (app.office) app.office.setAssistants(assistants);
    renderBubbles();
    updateConnectionPill();
  }
}

function activeAssistants() {
  return (app.state.assistants || []).filter((a) => a.is_active !== false);
}

function selectedAssistant() {
  return (app.state.assistants || []).find((a) => String(a.id) === String(app.selectedId)) || null;
}

function pickDefaultAssistant() {
  const list = activeAssistants();
  if (!list.length) { app.selectedId = null; return; }
  if (!list.some((a) => String(a.id) === String(app.selectedId))) {
    app.selectedId = list[0].id;
  }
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
    if (roleView === 'todo') app.activeTab = 'todo';
  }
  renderChrome();
  mountView();
  renderBubbles();
}

/* ── 화면 뼈대 ─────────────────────────────────────────────── */
function renderChrome() {
  updateConnectionPill();
  const assistants = activeAssistants();
  els.assistantSelect.innerHTML = assistants.length
    ? assistants.map((a) => '<option value="' + escapeHtml(a.id) + '"' + (String(a.id) === String(app.selectedId) ? ' selected' : '') + '>' +
        escapeHtml(a.emoji || '🤖') + ' ' + escapeHtml(a.name) + '</option>').join('')
    : '<option value="">비서 없음</option>';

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

function updateChromeValues() {
  const assistant = selectedAssistant();
  if (!assistant) return;
  els.assistantAvatar.textContent = assistant.emoji || '🤖';
  els.assistantAvatar.style.background = (assistant.color || '#8f9bd4') + '22';
  els.assistantRole.textContent = roleLabel(assistant.role) + ' · ' + (assistant.status || '대기');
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
  if (view === 'schedule') {
    tabs.push({ id: 'schedule', label: assistant.role === 'school_event' ? '🏫 학교행사' : '📅 일정' });
  }
  if (view === 'blog') tabs.push({ id: 'blog', label: '📊 블로그' });
  if (view === 'todo') tabs.push({ id: 'todo', label: '✅ 할 일 목록' });
  return tabs;
}

function renderTabs() {
  const assistant = selectedAssistant();
  if (!assistant) { els.tabs.innerHTML = ''; return; }
  const tabs = tabsFor(assistant);
  if (!tabs.some((t) => t.id === app.activeTab)) app.activeTab = 'chat';
  els.tabs.innerHTML = tabs.map((t) =>
    '<button type="button" class="tab' + (app.activeTab === t.id ? ' active' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>'
  ).join('');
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

  if (!ensureAuthorized(true)) return;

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
  else app.view = createChatView(app, assistant);

  app.view.mount(els.viewRoot);
}

/* ── 인증 ──────────────────────────────────────────────────── */

function ensureAuthorized(renderGate) {
  if (app.demo) return true;
  if (app.store && app.store.session) return true;
  if (renderGate) renderAuthGate();
  else toast('실시간 DB에 로그인한 뒤 사용할 수 있어요.', 'error');
  return false;
}

function renderAuthGate() {
  els.viewRoot.innerHTML =
    '<div class="auth-gate">' +
      '<div class="auth-icon">🔐</div>' +
      '<h2>실시간 DB 연결</h2>' +
      '<p>비서실 데이터는 로그인한 본인만 열 수 있어요. 등록한 이메일로 로그인해 주세요.</p>' +
      '<form class="form" id="auth-form">' +
        '<label class="field"><span>이메일</span><input type="email" name="email" required autocomplete="email" placeholder="you@example.com"></label>' +
        '<label class="field"><span>비밀번호 (비밀번호 로그인 시)</span><input type="password" name="password" autocomplete="current-password" placeholder="매직링크를 쓰면 비워 두세요"></label>' +
        '<div class="auth-actions">' +
          '<button type="submit" class="btn primary" id="login-password">비밀번호로 로그인</button>' +
          '<button type="button" class="btn ghost" id="send-magic">로그인 링크 받기</button>' +
        '</div>' +
      '</form>' +
      '<p class="auth-note">처음이라면 Supabase에서 이 이메일 사용자를 먼저 만들어 주세요. 자세한 순서는 아래 "연결 안내"를 확인하세요.</p>' +
      '<button type="button" class="btn ghost small" id="auth-help">연결 안내 보기</button>' +
    '</div>';

  const form = els.viewRoot.querySelector('#auth-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    if (!email) { toast('이메일을 입력해 주세요.'); return; }
    if (!password) { toast('비밀번호를 입력하거나 로그인 링크를 받아 주세요.'); return; }
    try {
      await app.store.signInWithPassword(email, password);
      toast('로그인했어요.', 'success');
    } catch (err) {
      toast('로그인하지 못했어요: ' + err.message, 'error');
    }
  });

  els.viewRoot.querySelector('#send-magic').addEventListener('click', async () => {
    const email = String(new FormData(form).get('email') || '').trim();
    if (!email) { toast('이메일을 입력해 주세요.'); return; }
    try {
      await app.store.signInWithOtp(email);
      toast('로그인 링크를 보냈어요. 메일함을 확인해 주세요.', 'success');
    } catch (err) {
      toast('링크를 보내지 못했어요: ' + err.message, 'error');
    }
  });

  els.viewRoot.querySelector('#auth-help').addEventListener('click', openSetupHelp);
}

/* ── 연결 상태/설정 안내 ───────────────────────────────────── */

function updateConnectionPill() {
  if (!els.connectionPill) return;
  let label = '연결 대기 (데모 모드)';
  let cls = 'pill warn';
  if (!app.demo) {
    if (app.store && app.store.session) {
      label = '실시간 DB 연결됨';
      cls = 'pill ok';
    } else {
      label = '로그인 필요';
      cls = 'pill muted';
    }
  }
  els.connectionPill.className = cls;
  els.connectionPill.innerHTML = '<i></i>' + escapeHtml(label);
  els.connectionPill.title = app.demo ? '데모 모드 안내 보기' : '연결 상태';
}

function openSetupHelp() {
  const configured = !app.demo;
  const modal = openModal({
    title: 'AI 비서실 연결 안내',
    subtitle: configured ? '실시간 DB 연결 상태를 확인하세요.' : 'Supabase를 연결하면 데이터가 기기에 저장돼요.',
    wide: true,
    content:
      '<div class="notice-card">' +
        '<strong>지금 상태: ' + (configured ? 'Supabase 설정됨' : '데모 모드 (이 브라우저에만 저장)') + '</strong>' +
        '<p>' + (configured
          ? 'config.js에 연결 정보가 들어 있어요. 로그인하면 실시간 DB로 동작하고, 3D 비서의 상태도 모든 기기에서 함께 바뀌어요.'
          : '지금은 화면과 3D 비서실을 미리 보는 단계예요. 아래 순서대로 Supabase를 준비하면 실제 저장·실시간 동기화로 바뀝니다.') + '</p>' +
      '</div>' +
      '<ol class="steps">' +
        '<li><b>Supabase 프로젝트 만들기</b> — supabase.com에서 GitHub 계정으로 로그인 → New Project (이름 예: yechan-ai-office, 지역 Northeast Asia (Seoul)).</li>' +
        '<li><b>DB 설계 넣기</b> — 프로젝트의 SQL Editor에서 <code>supabase/schema.sql</code> 내용을 붙여 넣고 실행해요. 비서 2명과 11/28 확정 데이터가 함께 들어가요.</li>' +
        '<li><b>연결 정보 복사</b> — Project Settings → API에서 Project URL과 anon public key를 복사해 <code>src/config.js</code>의 <code>supabaseUrl</code>, <code>supabaseAnonKey</code>에 넣어요.</li>' +
        '<li><b>로그인 사용자 만들기</b> — Authentication → Users에서 본인 이메일을 추가하고, Email 로그인을 켜요.</li>' +
        '<li><b>웹에 올리기</b> — GitHub 저장소에 이 폴더를 올리고 Settings → Pages에서 배포하면 고정 주소가 생겨요.</li>' +
      '</ol>' +
      '<div class="note-card"><strong>안전 안내</strong><p>anon key는 공개되어도 괜찮은 키예요. 표의 접근은 로그인한 사용자만 가능하도록 잠겨 있어요(schema.sql의 RLS). service_role 키는 절대 웹 코드에 넣지 마세요.</p></div>',
    footer: '<span class="meta-line">막히면 피클에게 "Supabase 연결 도와줘"라고 말해 주세요.</span><div class="foot-right"><button type="button" class="btn primary" data-close>확인</button></div>',
  });
  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);
}

/* ── 3D 사무실 ─────────────────────────────────────────────── */

async function initOffice() {
  try {
    const module = await import('./office3d.js');
    app.office = new module.OfficeScene(els.office, {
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
    });
    app.office.setAssistants(activeAssistants());
    app.office.select(app.selectedId);
    if (typeof app.office.setMealMenu === 'function') {
      app.office.setMealMenu(app.meal || { loading: true });
    }
    if (app.focus.active && typeof app.office.setFocusMode === 'function') {
      app.office.setFocusMode(app.focus);
    }
    renderBubbles();
  } catch (err) {
    console.error('3D 사무실을 불러오지 못했어요.', err);
    app.officeFailed = true;
    if (els.officeFallback) {
      els.officeFallback.classList.remove('hidden');
      els.officeFallback.innerHTML =
        '<div class="fallback-card">' +
          '<strong>3D 화면을 불러오지 못했어요</strong>' +
          '<p>인터넷 연결이나 CDN 차단 때문일 수 있어요. 아래에서 비서를 선택하면 모든 기능은 그대로 쓸 수 있어요.</p>' +
          '<div class="fallback-list">' + activeAssistants().map((a) =>
            '<button type="button" data-fallback-assistant="' + escapeHtml(a.id) + '">' + escapeHtml(a.emoji) + ' ' + escapeHtml(a.name) + '</button>'
          ).join('') + '</div>' +
        '</div>';
      els.officeFallback.querySelectorAll('[data-fallback-assistant]').forEach((btn) => {
        btn.addEventListener('click', () => selectAssistant(btn.getAttribute('data-fallback-assistant')));
      });
    }
  }
}

function renderBubbles() {
  if (!els.bubbles) return;
  const assistants = activeAssistants();
  if (app.officeFailed) {
    els.bubbles.innerHTML = '';
    if (els.officeFallback) {
      const list = els.officeFallback.querySelector('.fallback-list');
      if (list) {
        list.innerHTML = assistants.map((a) =>
          '<button type="button" data-fallback-assistant="' + escapeHtml(a.id) + '">' + escapeHtml(a.emoji) + ' ' + escapeHtml(a.name) + '</button>'
        ).join('');
        list.querySelectorAll('[data-fallback-assistant]').forEach((btn) => {
          btn.addEventListener('click', () => selectAssistant(btn.getAttribute('data-fallback-assistant')));
        });
      }
    }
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
  (points || []).forEach((point) => {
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

/* ── 오늘의 급식 (충남 당진 송산초) ──────────────────────────── */

let mealRequestId = 0;

async function loadTodayMeal() {
  const requestId = ++mealRequestId;
  if (app.office && typeof app.office.setMealMenu === 'function') {
    app.office.setMealMenu({ loading: true });
  }
  let result;
  try {
    result = await fetchSchoolMeal();
  } catch (err) {
    result = {
      ok: false,
      hasMeal: false,
      items: [],
      emptyMessage: '급식 정보를 불러오지 못했어요',
      emptyHint: '잠시 뒤 다시 확인해 주세요',
    };
  }
  if (requestId !== mealRequestId) return app.meal; // 더 새로운 요청이 이미 있음
  applyMeal(result);
  return result;
}

function applyMeal(meal) {
  app.meal = meal && typeof meal === 'object' ? meal : null;
  if (app.office && typeof app.office.setMealMenu === 'function') {
    app.office.setMealMenu(app.meal);
  }
  return app.meal;
}

/* 3D 벽의 '오늘의 메뉴' 팻말(또는 다른 진입점)을 누르면 상세 모달 */

function openMealModal(input) {
  const meal = input || app.meal || {};
  const items = Array.isArray(meal.items) ? meal.items.map((item) =>
    typeof item === 'string' ? item : (item && item.name) || ''
  ).filter(Boolean) : [];
  const metaLine = [meal.dateLabel, meal.calories].filter(Boolean).join(' · ');
  let content;
  if (meal.loading || (!items.length && !meal.emptyMessage && !app.meal)) {
    content =
      '<div class="meal-empty">' +
        '<strong>급식 메뉴를 불러오는 중이에요…</strong>' +
        '<p>충남 당진 송산초등학교 오늘의 중식</p>' +
      '</div>';
  } else if (items.length) {
    content =
      '<div class="notice-card meal-summary">' +
        '<strong>' + escapeHtml(meal.schoolName || '충남 당진 송산초등학교') + ' · ' + escapeHtml(meal.mealType || '중식') + '</strong>' +
        '<p>' + escapeHtml(metaLine) + '</p>' +
      '</div>' +
      '<ul class="meal-list">' + items.map((item) =>
        '<li><span class="meal-dot" aria-hidden="true"></span>' + escapeHtml(item) + '</li>'
      ).join('') + '</ul>' +
      '<p class="meta-line">나이스 교육정보 개방 포털 급식 정보</p>';
  } else {
    content =
      '<div class="meal-empty">' +
        '<strong>' + escapeHtml(meal.emptyMessage || '오늘은 급식이 없는 날이에요') + '</strong>' +
        '<p>' + escapeHtml(meal.emptyHint || '') + '</p>' +
      '</div>' +
      (metaLine ? '<p class="meta-line">' + escapeHtml(metaLine) + '</p>' : '') +
      '<p class="meta-line">나이스 교육정보 개방 포털 급식 정보</p>';
  }

  const modal = openModal({
    title: '🍱 오늘의 급식',
    subtitle: meal.dateLabel ? meal.dateLabel + ' · 충남 당진 송산초등학교' : '충남 당진 송산초등학교',
    content,
    footer:
      '<span class="meta-line">급식은 매일 아침 새로 불러와요</span>' +
      '<div class="foot-right">' +
        '<button type="button" class="btn ghost small" data-meal-refresh>새로고침</button>' +
        '<button type="button" class="btn primary" data-close>확인</button>' +
      '</div>',
  });
  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);
  const refresh = modal.footer.querySelector('[data-meal-refresh]');
  if (refresh) {
    refresh.addEventListener('click', async () => {
      refresh.disabled = true;
      refresh.textContent = '불러오는 중…';
      modal.close();
      await loadTodayMeal();
      openMealModal();
    });
  }
  return modal;
}

/* ── 일정 알림 (앱을 열어 둔 동안) ───────────────────────────── */

function startReminderLoop() {
  checkReminders();
  checkFocusExpiry();
  setInterval(() => {
    checkReminders();
    checkFocusExpiry();
  }, 30000);
}

async function checkReminders() {
  if (!app.store) return;
  const nowMs = Date.now();
  const schedules = app.state.schedules || [];
  if (!schedules.length) return;
  const occurrences = expandSchedules(
    schedules,
    new Date(nowMs - 5 * 60000),
    new Date(nowMs + 8 * 24 * 60 * 60 * 1000)
  );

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

    notifySchedule({
      title: occ.title,
      start_at: occ.occurrenceStart.toISOString(),
      location: occ.location,
      id: occ.id,
    });

    // 반복·기간 일정은 다음 회차에도 알림이 가야 하므로 notified_at을 남기지 않습니다.
    if (!occ.isRecurring && !occ.isSpan) {
      try {
        await app.store.patch('schedules', occ.id, { notified_at: new Date().toISOString() });
      } catch (err) {
        console.warn('알림 시각을 저장하지 못했어요.', err);
      }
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
  } catch (err) {
    console.warn('알림을 표시하지 못했어요.', err);
  }
}

/* ── 👔 소장실 (새 비서·새 업무 추천) ──────────────────────── */

function openDirector() {
  if (!ensureAuthorized()) return null;
  return openDirectorRecommendations(app);
}

/* ── 📢 전체 업무 지시 (집중 근무 모드) ─────────────────────── */

/** 저장된 집중 근무 모드를 읽어 옵니다 (새로고침해도 유지) */
function readStoredFocusMode() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(FOCUS_STORAGE_KEY) || 'null');
  } catch (err) {
    saved = null;
  }
  if (!saved || !saved.active) return { active: false, until: null, directive: '', mode: 'work' };
  const until = saved.until ? Number(saved.until) : null;
  if (!until || !Number.isFinite(until) || until <= Date.now()) {
    try { localStorage.removeItem(FOCUS_STORAGE_KEY); } catch (err) { /* 저장소 없음 */ }
    return { active: false, until: null, directive: '', mode: 'work' };
  }
  const directive = String(saved.directive || '');
  const mode = saved.mode === 'cafe' || saved.mode === 'rest' || saved.mode === 'work'
    ? saved.mode
    : parseDirectiveMode(directive);
  return { active: true, until, directive, mode };
}

function persistFocusMode() {
  try {
    if (app.focus.active) localStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(app.focus));
    else localStorage.removeItem(FOCUS_STORAGE_KEY);
  } catch (err) {
    // 저장 공간이 없으면 이번 화면에서만 유지
  }
}

/** 집중 근무 모드 상태를 앱 · 3D · 저장소에 함께 반영합니다. */
function applyFocusMode(mode) {
  const until = mode && mode.until ? Number(mode.until) : null;
  const requested = !!(mode && mode.active);
  const active = requested && (!until || (Number.isFinite(until) && until > Date.now()));
  const directive = active ? String((mode && mode.directive) || '') : '';
  const requestedMode = mode && (mode.mode === 'cafe' || mode.mode === 'rest' || mode.mode === 'work') ? mode.mode : null;
  app.focus = {
    active,
    until: active ? until : null,
    directive,
    // 지시 문구에 맞춰 '카페 티타임'·'휴식'·'집중 근무' 를 고릅니다
    mode: active ? (requestedMode || parseDirectiveMode(directive)) : 'work',
  };
  persistFocusMode();
  if (app.office && typeof app.office.setFocusMode === 'function') app.office.setFocusMode(app.focus);
  return app.focus;
}

/** 'HH:MM' → 오늘 그 시각의 타임스탬프 (이미 지났으면 null) */
function focusUntilFromTime(timeText) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(timeText || '').trim());
  if (!match) return null;
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(match[1]), Number(match[2]), 0, 0);
  if (Number.isNaN(target.getTime()) || target.getTime() <= now.getTime()) return null;
  return target.getTime();
}

/** 소장님이 전체 업무 지시를 내립니다 (지시 내용 + 오늘 종료 시각) */
function startFocusMode(options = {}) {
  const directive = String(options.directive || '').trim();
  if (!directive) return { ok: false, message: '지시 내용을 적어 주세요.' };
  const until = Number(options.until) || focusUntilFromTime(options.time);
  if (!until || until <= Date.now()) {
    return { ok: false, message: '종료 시각이 이미 지나갔어요. 지금보다 뒤 시각을 골라 주세요.' };
  }
  const focus = applyFocusMode({ active: true, until, directive });
  return { ok: true, focus };
}

function stopFocusMode() {
  return applyFocusMode({ active: false });
}

/** 설정한 종료 시각이 지나면 일반 자율 행동으로 돌아갑니다. */
function checkFocusExpiry() {
  if (!app.focus.active) return;
  if (app.focus.until && Date.now() >= app.focus.until) applyFocusMode({ active: false });
}

function restoreFocusMode() {
  const stored = readStoredFocusMode();
  if (stored.active) applyFocusMode(stored);
  return app.focus;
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
  }).catch((err) => {
    console.warn('서비스 워커 등록 실패', err);
  });
}

/* ── 다른 화면에서 쓰는 도우미 ─────────────────────────────── */

app.toast = toast;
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
};
app.createTask = async function createTask(values) {
  const row = {
    id: uuid(),
    assistant_id: values.assistant_id,
    title: values.title,
    description: values.description || '',
    status: values.status || '대기',
    result_summary: '',
    result_data: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  return app.store.save('tasks', row);
};

window.__aiOffice = app;

boot();
