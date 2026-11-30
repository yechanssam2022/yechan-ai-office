/**
 * 📅 종합 달력 — 개인 일정 · 학교 행사 · 미완료 할 일을 한 화면에
 * ------------------------------------------------------------
 * 3D 비서실 왼쪽 위 "📅 종합 달력" 버튼으로 여는 큰 모달입니다.
 *
 *  - 왼쪽: 한 달 전체를 펼친 큰 달력
 *      · 일정관리 비서의 개인 일정과 학교행사 비서의 [학교행사] 일정을
 *        한 달력에 함께 펼칩니다 (반복·기간 일정 포함).
 *      · 날짜 칸마다 일정 칩을 최대 3개까지 보여 주고 넘치면 +N 으로 알려 줍니다.
 *      · 날짜를 누르면 그날 일정의 제목·시간·장소·메모를 아래에 자세히 보여 줍니다.
 *  - 오른쪽: 완료하지 않은 할 일 목록
 *      · 해야할일 비서(role: 'todo')의 미완료 할 일만 모으고,
 *        해야할일 비서가 없으면 모든 비서의 미완료 할 일을 보여 줍니다.
 *      · 마감 지남 → 오늘 마감 → 다가오는 마감일 → 마감일 없음 순으로 정렬합니다.
 *      · 체크하면 바로 완료 처리되고, 목록과 달력이 즉시 다시 그려집니다.
 *
 * 스키마는 바꾸지 않습니다. 학교 행사 구분은 memo 의 [학교행사] 표시를,
 * 마감일은 tasks.result_data.due_date 를 그대로 씁니다.
 */
import { uuid } from '../lib/store.js';
import { escapeHtml, openModal, toast } from '../lib/ui.js';
import { dateKey, addDays, addMonths, startOfDay, formatTimeHM, formatKoreanDate } from '../lib/date-parser.js';
import { expandSchedules, isSchoolEventSchedule, stripAllMarkers } from '../lib/schedule-utils.js';
import { dueBadge, parseDayKey, todayKey } from './todo.js';

const MAX_CHIPS = 3;
const WEEKDAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'];

/** 앱이 지금 쓰는 상태 (저장소가 있으면 저장소의 최신 상태) */
function stateOf(app) {
  if (app && app.store && typeof app.store.getState === 'function') {
    const state = app.store.getState();
    if (state) return state;
  }
  return (app && app.state) || {};
}

/** 할 일의 마감일 (YYYY-MM-DD, 없으면 '') */
function taskDue(task) {
  const data = task && task.result_data && typeof task.result_data === 'object' ? task.result_data : {};
  return typeof data.due_date === 'string' ? data.due_date : '';
}

/** 마감 정렬 묶음: 0 마감 지남 · 1 오늘 마감 · 2 다가오는 마감 · 3 마감일 없음 */
function dueGroup(due) {
  if (!due) return 3;
  const today = todayKey();
  if (due < today) return 0;
  if (due === today) return 1;
  return 2;
}

/**
 * 오른쪽 목록에 보여 줄 미완료 할 일과 그 범위
 *  - 해야할일 비서(role: 'todo')가 있으면 그 비서의 할 일만
 *  - 없으면 모든 비서의 미완료 할 일
 */
export function listOpenTasks(app) {
  const state = stateOf(app);
  const todoAssistants = (state.assistants || []).filter((a) => a.role === 'todo' && a.is_active !== false);
  const ids = new Set(todoAssistants.map((a) => String(a.id)));
  const open = (state.tasks || []).filter((task) => task && task.status !== '완료');
  const scoped = ids.size > 0;
  const tasks = (scoped ? open.filter((task) => ids.has(String(task.assistant_id))) : open).slice();
  tasks.sort((a, b) => {
    const ad = taskDue(a);
    const bd = taskDue(b);
    const ag = dueGroup(ad);
    const bg = dueGroup(bd);
    if (ag !== bg) return ag - bg;
    if (ad !== bd) {
      if (!ad) return 1;
      if (!bd) return -1;
      return ad < bd ? -1 : 1;
    }
    return String(a.created_at || '').localeCompare(String(b.created_at || ''));
  });
  return { tasks, assistants: todoAssistants, scoped };
}

/** 한 달 달력에 놓을 날짜 칸 (월요일 시작, 앞뒤 빈 칸은 이웃 달 날짜로 채움) */
function buildMonth(cursor) {
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
  const gridStart = addDays(startOfDay(first), -offset);
  const cells = [];
  for (let i = 0; i < cellCount; i += 1) cells.push(addDays(gridStart, i));
  const last = cells[cells.length - 1];
  const gridEnd = new Date(last.getFullYear(), last.getMonth(), last.getDate(), 23, 59, 59, 999);
  return { year, month, cells, gridStart, gridEnd };
}

/** 날짜별 일정 묶음 (그날 이른 일정이 먼저) */
function groupByDay(occurrences) {
  const map = new Map();
  (occurrences || []).forEach((occ) => {
    const k = dateKey(occ.occurrenceStart);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(occ);
  });
  map.forEach((list) => list.sort((a, b) => a.occurrenceStart - b.occurrenceStart));
  return map;
}

function isSchoolOccurrence(occ) {
  return Boolean(occ && (occ.isSchoolEvent || isSchoolEventSchedule(occ)));
}

function occurrenceTimeLabel(occ) {
  return formatTimeHM(occ.occurrenceStart) + ' ~ ' + formatTimeHM(occ.occurrenceEnd);
}

/** 일정 칩 하나 */
function chipHtml(occ) {
  const school = isSchoolOccurrence(occ);
  const label = (occ.title || '(제목 없음)') + (occ.is_completed ? ' ✓' : '');
  const title = formatTimeHM(occ.occurrenceStart) + ' ' + (occ.title || '') + (school ? ' (학교 행사)' : ' (개인 일정)');
  return '<span class="overview-cal-chip ' + (school ? 'is-school' : 'is-personal') +
    (occ.is_completed ? ' is-done' : '') + '" title="' + escapeHtml(title) + '">' +
    escapeHtml(label) + '</span>';
}

/** 날짜 칸 하나 */
function cellHtml(day, ctx) {
  const k = dateKey(day);
  const list = ctx.byDay.get(k) || [];
  const classes = ['overview-cal-cell'];
  if (k === ctx.todayKey) classes.push('is-today');
  if (k === ctx.selectedKey) classes.push('is-selected');
  if (day.getMonth() !== ctx.month) classes.push('is-outside');
  const dow = (day.getDay() + 6) % 7;
  if (dow >= 5) classes.push('is-weekend');
  const chips = list.slice(0, MAX_CHIPS).map(chipHtml).join('');
  const more = list.length > MAX_CHIPS
    ? '<span class="overview-cal-more">+' + (list.length - MAX_CHIPS) + '</span>'
    : '';
  const label = formatKoreanDate(day, { weekday: true }) + ' · 일정 ' + list.length + '개';
  return '<button type="button" class="' + classes.join(' ') + '" data-overview-day="' + k + '"' +
      ' aria-label="' + escapeHtml(label) + '" aria-pressed="' + (k === ctx.selectedKey ? 'true' : 'false') + '">' +
      '<span class="overview-cal-num">' + day.getDate() + '</span>' +
      '<span class="overview-cal-chips">' + chips + more + '</span>' +
    '</button>';
}

/** 선택한 날의 일정 상세 한 줄 */
function dayItemHtml(occ) {
  const school = isSchoolOccurrence(occ);
  const meta = ['🕘 ' + occurrenceTimeLabel(occ)];
  if (occ.isSpan) meta.push('🗓 기간 ' + occ.spanTotal + '일 · ' + occ.spanDay + '/' + occ.spanTotal + '일차');
  if (occ.location) meta.push('📍 ' + occ.location);
  const memo = stripAllMarkers(occ.memo || '');
  return '<li class="overview-day-item ' + (school ? 'is-school' : 'is-personal') +
      (occ.is_completed ? ' is-done' : '') + '" data-overview-occurrence="' + escapeHtml(occ.occurrenceKey || occ.id || '') + '">' +
      '<span class="overview-badge ' + (school ? 'is-school' : 'is-personal') + '">' +
        (school ? '🏫 학교 행사' : '📅 개인 일정') + '</span>' +
      '<div class="overview-day-main">' +
        '<span class="overview-day-title">' + escapeHtml(occ.title || '(제목 없음)') + '</span>' +
        '<span class="overview-day-meta">' + meta.map((part) => '<span>' + escapeHtml(part) + '</span>').join('') + '</span>' +
        (memo ? '<p class="overview-day-memo">' + escapeHtml(memo) + '</p>' : '') +
      '</div>' +
    '</li>';
}

/** 오른쪽 미완료 할 일 한 줄 */
function taskItemHtml(task, assistantsById) {
  const due = taskDue(task);
  const badge = dueBadge(due);
  const dueHtml = badge
    ? '<span class="todo-due due-' + badge.kind + '">' + escapeHtml(badge.text) + '</span>' +
      '<span class="overview-task-date">' + escapeHtml(badge.label) + '</span>'
    : '<span class="overview-task-nodate">마감일 없음</span>';
  const owner = assistantsById.get(String(task.assistant_id));
  const ownerHtml = owner
    ? '<span class="overview-task-owner">' + escapeHtml((owner.emoji || '🤖') + ' ' + (owner.name || '')) + '</span>'
    : '';
  const late = badge && badge.diff < 0;
  return '<li class="overview-task' + (late ? ' is-late' : '') + '" data-overview-task="' + escapeHtml(task.id) + '">' +
      '<input type="checkbox" class="overview-task-check" data-overview-toggle="' + escapeHtml(task.id) + '"' +
        ' aria-label="' + escapeHtml(task.title) + ' 완료 표시">' +
      '<div class="overview-task-body">' +
        '<span class="overview-task-title">' + escapeHtml(task.title) + '</span>' +
        '<span class="overview-task-meta">' + dueHtml + ownerHtml + '</span>' +
      '</div>' +
    '</li>';
}

/**
 * 📅 종합 달력 모달 열기
 * 이미 열려 있으면 새로 만들지 않고 한 번 다시 그립니다.
 */
export function openOverviewCalendarModal(app) {
  const opened = document.querySelector('[data-overview-modal]');
  if (opened && !opened.classList.contains('closing')) {
    if (typeof opened.__overviewRefresh === 'function') opened.__overviewRefresh();
    return opened.__overviewHandle || null;
  }

  const now = new Date();
  let cursor = new Date(now.getFullYear(), now.getMonth(), 1);
  let selectedKey = todayKey();
  let unsubscribe = null;
  let closed = false;

  function stopListening() {
    closed = true;
    if (typeof unsubscribe === 'function') {
      try { unsubscribe(); } catch (err) { /* 이미 정리됨 */ }
    }
    unsubscribe = null;
  }

  const modal = openModal({
    title: '📅 종합 달력',
    subtitle: '개인 일정 · 학교 행사 · 미완료 할 일을 한 화면에서 봐요',
    wide: true,
    content: '<div class="overview-grid" data-overview-grid></div>',
    footer:
      '<span class="meta-line">체크하면 바로 완료 처리돼요 · 달력의 날짜를 누르면 그날 일정이 보여요</span>' +
      '<div class="foot-right"><button type="button" class="btn primary" data-overview-close>닫기</button></div>',
    onClose: stopListening,
  });

  modal.root.setAttribute('data-overview-modal', '1');
  modal.body.setAttribute('data-overview-body', '1');
  const dialog = modal.root.querySelector('.modal');
  if (dialog) {
    dialog.classList.add('modal-card');
    dialog.classList.add('overview-modal');
    // 달력의 첫 버튼(이전 달)으로 바로 포커스가 가지 않도록 모달 자체에 포커스를 둡니다.
    dialog.setAttribute('tabindex', '-1');
    setTimeout(() => {
      if (!dialog.isConnected) return;
      try { dialog.focus({ preventScroll: true }); } catch (err) { /* 포커스 실패는 무시 */ }
    }, 45);
  }

  const closeBtn = modal.footer ? modal.footer.querySelector('[data-overview-close]') : null;
  if (closeBtn) closeBtn.addEventListener('click', modal.close);

  /* ── 할 일 완료 / 빠른 추가 ─────────────────────────────── */

  async function completeTask(id) {
    try {
      if (typeof app.updateTask === 'function') {
        await app.updateTask(id, { status: '완료' });
      } else {
        await app.store.patch('tasks', id, { status: '완료', updated_at: new Date().toISOString() });
      }
      toast('할 일을 완료했어요 ✓', 'success');
    } catch (err) {
      toast('상태를 바꾸지 못했어요: ' + (err && err.message ? err.message : err), 'error');
    }
    render();
  }

  function pickTaskOwner() {
    const state = stateOf(app);
    const active = (state.assistants || []).filter((a) => a.is_active !== false);
    return active.find((a) => a.role === 'todo') ||
      active.find((a) => String(a.id) === String(app.selectedId)) ||
      active[0] || null;
  }

  async function addQuickTask(title, due) {
    const owner = pickTaskOwner();
    if (!owner) {
      toast('할 일을 담을 비서가 없어요. 비서를 먼저 추가해 주세요.', 'error');
      return false;
    }
    const stamp = new Date().toISOString();
    await app.store.save('tasks', {
      id: uuid(),
      assistant_id: owner.id,
      title,
      description: '',
      status: '대기',
      result_summary: '',
      result_data: due ? { due_date: due } : {},
      created_at: stamp,
      updated_at: stamp,
    });
    return true;
  }

  /* ── 그리기 ─────────────────────────────────────────────── */

  function calendarHtml(month, byDay, totals) {
    const rows = [];
    for (let i = 0; i < month.cells.length; i += 7) {
      const week = month.cells.slice(i, i + 7).map((day) => cellHtml(day, {
        byDay,
        month: month.month,
        selectedKey,
        todayKey: todayKey(),
      })).join('');
      rows.push('<div class="overview-cal-week">' + week + '</div>');
    }
    const weekdays = WEEKDAY_LABELS.map((label, index) =>
      '<span class="overview-cal-weekday' + (index >= 5 ? ' is-weekend' : '') + '">' + label + '</span>'
    ).join('');

    return '<div class="overview-cal">' +
        '<div class="overview-cal-head">' +
          '<div class="overview-cal-nav">' +
            '<button type="button" class="icon-btn small" data-overview-nav="prev" aria-label="이전 달">◀</button>' +
            '<strong class="overview-cal-month" data-overview-month>' + month.year + '년 ' + (month.month + 1) + '월</strong>' +
            '<button type="button" class="icon-btn small" data-overview-nav="next" aria-label="다음 달">▶</button>' +
            '<button type="button" class="btn ghost small" data-overview-nav="today">오늘</button>' +
          '</div>' +
          '<div class="overview-cal-legend">' +
            '<span class="overview-legend"><i class="overview-dot is-personal"></i>개인 일정</span>' +
            '<span class="overview-legend"><i class="overview-dot is-school"></i>학교 행사</span>' +
          '</div>' +
        '</div>' +
        '<p class="overview-cal-stat">이 달 개인 일정 <b>' + totals.personal + '</b> · 학교 행사 <b>' + totals.school + '</b></p>' +
        '<div class="overview-cal-weekdays">' + weekdays + '</div>' +
        '<div class="overview-cal-grid">' + rows.join('') + '</div>' +
      '</div>';
  }

  function dayDetailHtml(byDay) {
    const day = parseDayKey(selectedKey) || new Date();
    const list = (byDay.get(selectedKey) || []).slice();
    const personal = list.filter((occ) => !isSchoolOccurrence(occ)).length;
    const school = list.length - personal;
    const summary = list.length
      ? '일정 ' + list.length + '개 · 개인 ' + personal + ' · 학교 ' + school
      : '일정 없음';
    return '<section class="overview-day" data-overview-day-detail>' +
        '<header class="overview-day-head">' +
          '<strong>' + escapeHtml(formatKoreanDate(day, { weekday: true })) + '</strong>' +
          '<span>' + escapeHtml(summary) + '</span>' +
        '</header>' +
        (list.length
          ? '<ul class="overview-day-list">' + list.map(dayItemHtml).join('') + '</ul>'
          : '<p class="overview-day-empty">이 날은 일정이 없어요.</p>') +
      '</section>';
  }

  function todoHtml(info, assistantsById) {
    const desc = info.scoped
      ? '해야할일 비서가 챙기는 미완료 할 일이에요'
      : '모든 비서의 미완료 할 일이에요';
    const list = info.tasks.length
      ? '<ul class="overview-task-list" data-overview-task-list>' + info.tasks.map((task) => taskItemHtml(task, assistantsById)).join('') + '</ul>'
      : '<p class="overview-task-empty">🎉 미완료 할 일이 없어요</p>';
    return '<section class="overview-todo" aria-label="미완료 할 일">' +
        '<header class="overview-todo-head">' +
          '<h3>✅ 미완료 할 일 <span class="overview-todo-count" data-overview-todo-count>' + info.tasks.length + '</span></h3>' +
          '<p class="overview-todo-desc">' + escapeHtml(desc) + '</p>' +
        '</header>' +
        '<form class="overview-add" data-overview-add>' +
          '<input class="overview-add-title" type="text" name="title" maxlength="120" autocomplete="off"' +
            ' placeholder="할 일을 빠르게 추가 (예: 12월 상담 안내문 보내기)" aria-label="새 할 일">' +
          '<div class="overview-add-row">' +
            '<label class="overview-add-date"><span>마감일</span><input type="date" name="due_date" value="' + todayKey() + '"></label>' +
            '<button type="submit" class="btn primary small">+ 추가</button>' +
          '</div>' +
        '</form>' +
        list +
      '</section>';
  }

  function render() {
    if (!modal.body || closed) return;
    // 다시 그리기 전에 빠른 추가 입력값을 기억해 둡니다 (다른 곳의 변경으로 다시 그려질 때 입력이 지워지지 않도록)
    const prevForm = modal.body.querySelector('[data-overview-add]');
    const keepTitle = prevForm ? String((prevForm.querySelector('[name="title"]') || {}).value || '') : '';
    const keepDue = prevForm ? String((prevForm.querySelector('[name="due_date"]') || {}).value || '') : '';

    const state = stateOf(app);
    const month = buildMonth(cursor);
    const occurrences = expandSchedules(state.schedules || [], month.gridStart, month.gridEnd);
    const byDay = groupByDay(occurrences);
    // "이 달" 숫자는 앞뒤 달 날짜까지 포함한 격자가 아니라 이번 달 날짜만 셉니다.
    const inMonth = occurrences.filter((occ) => {
      const day = occ.occurrenceStart;
      return day.getFullYear() === month.year && day.getMonth() === month.month;
    });
    const totals = {
      personal: inMonth.filter((occ) => !isSchoolOccurrence(occ)).length,
      school: inMonth.filter((occ) => isSchoolOccurrence(occ)).length,
    };
    const info = listOpenTasks(app);
    const assistantsById = new Map((state.assistants || []).map((a) => [String(a.id), a]));

    modal.body.innerHTML =
      '<div class="overview-grid" data-overview-grid>' +
        '<div class="overview-left">' +
          calendarHtml(month, byDay, totals) +
          dayDetailHtml(byDay) +
        '</div>' +
        todoHtml(info, assistantsById) +
      '</div>';

    if (keepTitle || keepDue) {
      const nextForm = modal.body.querySelector('[data-overview-add]');
      if (nextForm) {
        const titleInput = nextForm.querySelector('[name="title"]');
        const dueInput = nextForm.querySelector('[name="due_date"]');
        if (titleInput && keepTitle) titleInput.value = keepTitle;
        if (dueInput && keepDue) dueInput.value = keepDue;
      }
    }

    bind();
  }

  function bind() {
    modal.body.querySelectorAll('[data-overview-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-overview-nav');
        if (action === 'prev' || action === 'next') {
          cursor = addMonths(cursor, action === 'prev' ? -1 : 1);
          selectedKey = dateKey(new Date(cursor.getFullYear(), cursor.getMonth(), 1));
        } else {
          const today = new Date();
          cursor = new Date(today.getFullYear(), today.getMonth(), 1);
          selectedKey = todayKey();
        }
        render();
      });
    });

    modal.body.querySelectorAll('[data-overview-day]').forEach((cell) => {
      cell.addEventListener('click', () => {
        const key = cell.getAttribute('data-overview-day');
        if (!key) return;
        selectedKey = key;
        const day = parseDayKey(key);
        if (day && (day.getFullYear() !== cursor.getFullYear() || day.getMonth() !== cursor.getMonth())) {
          cursor = new Date(day.getFullYear(), day.getMonth(), 1);
        }
        render();
      });
    });

    const addForm = modal.body.querySelector('[data-overview-add]');
    if (addForm) {
      addForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const data = new FormData(addForm);
        const title = String(data.get('title') || '').trim();
        if (!title) {
          toast('할 일을 적어 주세요.');
          return;
        }
        const button = addForm.querySelector('button[type="submit"]');
        const titleInput = addForm.querySelector('[name="title"]');
        if (button) button.disabled = true;
        // 저장 중에 화면이 다시 그려져도 방금 적은 제목이 남지 않도록 미리 비웁니다.
        if (titleInput) titleInput.value = '';
        try {
          const added = await addQuickTask(title, String(data.get('due_date') || '').trim());
          if (added) toast('할 일을 추가했어요.', 'success');
        } catch (err) {
          if (titleInput) titleInput.value = title;
          toast('할 일을 추가하지 못했어요: ' + (err && err.message ? err.message : err), 'error');
        }
        render();
      });
    }

    modal.body.querySelectorAll('[data-overview-toggle]').forEach((box) => {
      box.addEventListener('change', () => {
        const id = box.getAttribute('data-overview-toggle');
        if (!box.checked) {
          render();
          return;
        }
        completeTask(id);
      });
    });
  }

  /* ── 바깥 상태가 바뀌면 모달도 따라 그리기 ────────────────── */

  if (app.store && typeof app.store.onEvent === 'function') {
    unsubscribe = app.store.onEvent((type) => {
      if (closed) return;
      if (type !== 'change' && type !== 'data' && type !== 'auth') return;
      if (!modal.root.isConnected) {
        stopListening();
        return;
      }
      render();
    });
  }

  modal.root.__overviewRefresh = render;
  modal.root.__overviewHandle = {
    root: modal.root,
    body: modal.body,
    close: modal.close,
    refresh: render,
  };

  render();
  return modal.root.__overviewHandle;
}
