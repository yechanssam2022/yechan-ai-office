/**
 * 탭 2 — 할 일 · 일정
 */
import { escapeHtml, icon, todayKeyKST, dueInfo, mdLabel, weekdayKo } from '../ui.js';
import { mergedEvents, eventsOnDay, upcomingEvents, dayMarkers } from '../events.js';
import { allTodoItems, diaryTodos, taskDueDate, isTaskDone, sortOpenTasks } from './home.js';

const FILTERS = ['전체', '미완료', '오늘', '지남', '완료'];

function filterTest(key, task, todayKey) {
  const done = isTaskDone(task);
  const due = taskDueDate(task);
  if (key === '미완료') return !done;
  if (key === '오늘') return due === todayKey && !done;
  if (key === '지남') return Boolean(due) && due < todayKey && !done;
  if (key === '완료') return done;
  return true;
}

function pad2(n) { return String(n).padStart(2, '0'); }

function taskRow(task, todayKey) {
  const diary = task.kind === 'diary';
  const done = isTaskDone(task);
  const due = dueInfo(taskDueDate(task), todayKey);
  const dueHtml = due
    ? '<span class="due-tag due-' + due.kind + '">' + escapeHtml(due.text) + '</span><span class="due-date">' + escapeHtml(due.dateLabel) + '</span>'
    : '<span class="due-tag due-none">마감일 없음</span>';
  const cb = diary
    ? '<input type="checkbox" class="cb" disabled' + (done ? ' checked' : '') + ' aria-label="' + escapeHtml(task.title) + ' — 교무수첩 할 일(읽기 전용)" title="교무수첩 할 일이에요 · 완료 표시는 교무수첩에서 바꿔 주세요">'
    : '<input type="checkbox" class="cb" data-action="toggle-task" data-id="' + escapeHtml(task.id) + '"' + (done ? ' checked' : '') + ' aria-label="' + escapeHtml(task.title) + ' 완료 표시">';
  const tail = diary
    ? '<span class="ev-lock" title="교무수첩에서 읽기 전용으로 가져왔어요">' + icon('lock') + '</span>'
    : '<button type="button" class="row-x" data-action="delete-task" data-id="' + escapeHtml(task.id) + '" aria-label="' + escapeHtml(task.title) + ' 삭제" title="삭제">' + icon('trash') + '</button>';
  return '<li class="task-row' + (done ? ' is-done' : '') + (diary ? ' is-diary' : '') + '" data-task-id="' + escapeHtml(task.id) + '"' + (diary ? ' data-diary="1"' : '') + '>' +
    cb +
    '<div class="task-main">' +
      '<span class="task-title">' + (diary ? '<span class="ev-tag t-diary">교무수첩</span>' : '') + escapeHtml(task.title) + '</span>' +
      '<span class="task-meta">' + dueHtml + (diary && task.time ? '<span class="due-date">' + escapeHtml(task.time) + ' 알림</span>' : '') + '</span>' +
    '</div>' +
    tail +
  '</li>';
}

function calendarHtml(state, events, todayKey) {
  const { y, m, selected } = state.cal;
  const firstWd = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let cells = '';
  for (let i = 0; i < firstWd; i += 1) cells += '<span class="cal-cell is-blank"></span>';
  for (let d = 1; d <= daysInMonth; d += 1) {
    const key = y + '-' + pad2(m) + '-' + pad2(d);
    const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const marks = dayMarkers(events, key);
    const cls = ['cal-cell'];
    if (wd === 0) cls.push('is-sun');
    if (wd === 6) cls.push('is-sat');
    if (key === todayKey) cls.push('is-today');
    if (key === selected) cls.push('is-selected');
    const dots = (marks.personal ? '<i class="dot d-mint"></i>' : '') +
      (marks.school ? '<i class="dot d-butter"></i>' : '') +
      (marks.diary ? '<i class="dot d-lav"></i>' : '');
    cells += '<button type="button" class="' + cls.join(' ') + '" data-action="cal-day" data-day="' + key + '" aria-label="' + m + '월 ' + d + '일">' +
      '<span>' + d + '</span><span class="dots">' + dots + '</span></button>';
  }
  return '<div class="cal-card">' +
    '<div class="cal-head">' +
      '<button type="button" class="cal-nav" data-action="cal-prev" aria-label="이전 달">' + icon('chev-left') + '</button>' +
      '<b>' + y + '년 ' + m + '월</b>' +
      '<button type="button" class="cal-nav" data-action="cal-next" aria-label="다음 달">' + icon('chev-right') + '</button>' +
      '<button type="button" class="cal-today-btn" data-action="cal-today">오늘</button>' +
    '</div>' +
    '<div class="cal-week"><span class="is-sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="is-sat">토</span></div>' +
    '<div class="cal-days">' + cells + '</div>' +
    '<div class="cal-legend"><span><i class="dot d-mint"></i>개인</span><span><i class="dot d-butter"></i>학교행사</span><span><i class="dot d-lav"></i>교무수첩</span></div>' +
  '</div>';
}

function diaryBadge(state) {
  const d = state.diary || {};
  if (d.status === 'connected') {
    const nE = (d.events || []).length;
    const nT = (d.todos || []).length;
    return '<span class="linkbadge linked" data-action="open-diory" role="button" tabindex="0">' + icon('link') + '교무수첩 연동됨 · 일정 ' + nE + ' · 할 일 ' + nT + '</span>';
  }
  if (d.status === 'error') {
    return '<span class="linkbadge warn" data-action="open-diory" role="button" tabindex="0">' + icon('link') + '교무수첩 확인 필요 · 설정</span>';
  }
  return '<span class="linkbadge" data-action="open-diory" role="button" tabindex="0">' + icon('link') + '교무수첩 연동 전 · 설정</span>';
}

function eventRow(ev, todayKey, canDelete) {
  const tag = ev.kind === 'diary' ? '<span class="ev-tag t-diary">교무수첩</span>'
    : ev.isSchool ? '<span class="ev-tag t-school">학교행사</span>' : '<span class="ev-tag t-personal">개인</span>';
  const metaParts = [];
  if (ev.time) metaParts.push(ev.time);
  else metaParts.push('종일');
  if (ev.endKey && ev.endKey !== ev.startKey) metaParts.push(mdLabel(ev.startKey) + ' ~ ' + mdLabel(ev.endKey));
  if (ev.memo) metaParts.push(ev.memo);
  const dateLabel = ev.startKey < todayKey && ev.endKey >= todayKey ? '오늘' : mdLabel(ev.startKey);
  return '<li class="ev-row' + (ev.kind === 'diary' ? ' is-diary' : '') + '">' +
    '<span class="ev-date"><b>' + escapeHtml(dateLabel) + '</b><i>' + escapeHtml(weekdayKo(ev.startKey)) + '</i></span>' +
    '<div class="ev-body">' +
      '<div class="ev-title-row">' + tag + '<b class="ev-title">' + escapeHtml(ev.title) + '</b></div>' +
      '<div class="ev-meta">' + escapeHtml(metaParts.join(' · ')) + '</div>' +
    '</div>' +
    (ev.kind === 'diary'
      ? '<span class="ev-lock" title="교무수첩에서 읽기만 해요">' + icon('lock') + '</span>'
      : (canDelete ? '<button type="button" class="row-x" data-action="delete-event" data-id="' + escapeHtml(ev.id) + '" aria-label="' + escapeHtml(ev.title) + ' 삭제" title="삭제">' + icon('trash') + '</button>' : '')) +
  '</li>';
}

export function renderTasks(state) {
  const todayKey = todayKeyKST();
  const loading = state.loading;
  const all = allTodoItems(state);
  const dTodoN = diaryTodos(state).length;
  const filter = state.filters.tasks || '전체';

  const open = all.filter((t) => !isTaskDone(t)).sort(sortOpenTasks);
  const done = all.filter(isTaskDone).sort((a, b) =>
    String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || '')));

  const counts = {};
  FILTERS.forEach((f) => { counts[f] = all.filter((t) => filterTest(f, t, todayKey)).length; });

  let visible;
  if (filter === '완료') visible = done;
  else if (filter === '전체') visible = open.concat(done);
  else visible = all.filter((t) => filterTest(filter, t, todayKey)).sort(sortOpenTasks);

  const todayDue = open.filter((t) => taskDueDate(t) === todayKey).length;
  const overdue = open.filter((t) => { const d = taskDueDate(t); return d && d < todayKey; }).length;

  const events = mergedEvents(state.schedules, state.diary.status === 'connected' ? state.diary.events : []);
  const upcoming = upcomingEvents(events, todayKey);
  const selected = state.cal.selected;
  const selectedEvents = eventsOnDay(events, selected);

  const filterChips = FILTERS.map((f) =>
    '<button type="button" class="fchip' + (f === filter ? ' is-on' : '') + '" data-action="filter-task" data-filter="' + f + '" aria-pressed="' + (f === filter) + '">' +
      f + ' <b>' + (loading ? '–' : counts[f]) + '</b></button>').join('');

  const taskListHtml = loading
    ? '<li class="li-empty big">할 일을 불러오는 중…</li>'
    : (visible.length
      ? visible.map((t) => taskRow(t, todayKey)).join('')
      : '<li class="li-empty big">' + (filter === '전체' ? '할 일이 아직 없어요. 위에서 첫 할 일을 적어 보세요!' : '이 조건에 맞는 할 일이 없어요.') + '</li>');

  const selectedListHtml = selectedEvents.length
    ? selectedEvents.map((ev) => eventRow(ev, todayKey, false)).join('')
    : '<li class="li-empty">이 날 일정은 없어요</li>';

  const upcomingHtml = loading
    ? '<li class="li-empty big">일정을 불러오는 중…</li>'
    : (upcoming.length
      ? upcoming.slice(0, 30).map((ev) => eventRow(ev, todayKey, true)).join('')
      : '<li class="li-empty big">다가오는 일정이 없어요. 위에서 새 일정을 추가해 보세요.</li>');

  return '<div class="page tasks-page">' +
    '<div class="page-head">' +
      '<div class="ph-text"><h2>할 일 · 일정</h2><p>해야 할 일은 체크하고, 다가오는 일정은 한눈에 봐요.</p></div>' +
      '<span class="src-pill">' + icon('database') + '비서실 DB 실시간</span>' +
    '</div>' +
    '<div class="ts-grid">' +

      '<section class="panel p-mint">' +
        '<header class="panel-head">' +
          '<div class="ph-l"><span class="cic mini mint">' + icon('todo') + '</span><h3>할 일</h3>' +
            '<span class="pcount">미완료 ' + (loading ? '–' : open.length) + '</span></div>' +
        '</header>' +
        '<form class="add-form task-add" data-form="task" autocomplete="off">' +
          '<input id="task-title" name="title" type="text" maxlength="120" placeholder="할 일을 적어 주세요 (예: 학부모 상담 안내문 보내기)" value="' + escapeHtml(state.drafts.taskTitle || '') + '" required>' +
          '<div class="add-row">' +
            '<label class="date-wrap"><span>마감일</span><input id="task-due" name="due_date" type="date" value="' + escapeHtml(state.drafts.taskDue || todayKey) + '"></label>' +
            '<button type="submit" class="add-btn mint" id="task-add-btn">' + icon('plus') + '추가</button>' +
          '</div>' +
        '</form>' +
        '<div class="filter-row" role="group" aria-label="할 일 필터">' + filterChips + '</div>' +
        '<p class="list-summary">미완료 <b>' + (loading ? '–' : open.length) + '</b> · 오늘 마감 <b>' + (loading ? '–' : todayDue) + '</b> · 마감 지남 <b>' + (loading ? '–' : overdue) + '</b></p>' +
        (dTodoN ? '<p class="list-summary diary-note"><span class="ev-tag t-diary">교무수첩</span> 할 일 <b>' + dTodoN + '</b>건은 읽기 전용으로 가져왔어요 · 완료 표시는 교무수첩에서 바꿔요</p>' : '') +
        '<ul class="task-list" id="task-list">' + taskListHtml + '</ul>' +
      '</section>' +

      '<section class="panel p-butter">' +
        '<header class="panel-head">' +
          '<div class="ph-l"><span class="cic mini butter">' + icon('cal') + '</span><h3>일정</h3>' +
            '<span class="pcount">다가오는 ' + (loading ? '–' : upcoming.length) + '건</span></div>' +
          diaryBadge(state) +
        '</header>' +
        '<form class="add-form ev-add" data-form="event" autocomplete="off">' +
          '<input id="event-title" name="title" type="text" maxlength="120" placeholder="일정 제목을 적어 주세요" value="' + escapeHtml(state.drafts.evTitle || '') + '" required>' +
          '<div class="ev-row2">' +
            '<label class="date-wrap"><span>날짜</span><input id="event-date" name="date" type="date" value="' + escapeHtml(state.drafts.evDate || todayKey) + '"></label>' +
            '<label class="date-wrap"><span>시간</span><input id="event-time" name="time" type="time" value="' + escapeHtml(state.drafts.evTime || '') + '"></label>' +
            '<button type="submit" class="add-btn butter" id="event-add-btn">' + icon('plus') + '추가</button>' +
          '</div>' +
          '<input id="event-memo" name="memo" type="text" maxlength="200" placeholder="메모 (선택)" value="' + escapeHtml(state.drafts.evMemo || '') + '">' +
        '</form>' +
        calendarHtml(state, events, todayKey) +
        '<div class="selected-day">' +
          '<div class="sub-head"><h4>' + mdLabel(selected) + ' (' + weekdayKo(selected) + ') 일정</h4><span>' + selectedEvents.length + '건</span></div>' +
          '<ul class="ev-list compact">' + selectedListHtml + '</ul>' +
        '</div>' +
        '<div class="sub-head upcoming-head"><h4>다가오는 일정</h4><span>' + upcoming.length + '건</span></div>' +
        '<ul class="ev-list" id="upcoming-list">' + upcomingHtml + '</ul>' +
      '</section>' +

    '</div>' +
  '</div>';
}
