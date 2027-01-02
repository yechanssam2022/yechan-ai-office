/**
 * 탭 1 — 홈 (오늘의 작업실)
 */
import { APP_CONFIG } from '../config.js';
import { escapeHtml, icon, countLabel, dueInfo, todayKeyKST, mdLabel, kstKey } from '../ui.js';
import { mergedEvents, upcomingEvents, eventsOnDay } from '../events.js';

export function todoAssistant(state) {
  return (state.assistants || []).find((a) => a.role === 'todo') || null;
}

export function todoTasks(state) {
  const assistant = todoAssistant(state);
  if (!assistant) return [];
  return (state.tasks || []).filter((t) => String(t.assistant_id) === String(assistant.id));
}

/** 교무수첩 읽기 전용 할 일(todos → task 모양) — 연동됨일 때만 */
export function diaryTodos(state) {
  if (!state.diary || state.diary.status !== 'connected') return [];
  return Array.isArray(state.diary.todos) ? state.diary.todos : [];
}

/** 비서실 할 일(todo 비서 tasks) + 교무수첩 할 일(읽기 전용) 합친 목록 */
export function allTodoItems(state) {
  return todoTasks(state).concat(diaryTodos(state));
}

export function taskDueDate(task) {
  const data = task && task.result_data && typeof task.result_data === 'object' ? task.result_data : {};
  return typeof data.due_date === 'string' ? data.due_date : '';
}

export function isTaskDone(task) {
  return task && task.status === '완료';
}

export function sortOpenTasks(a, b) {
  const ad = taskDueDate(a);
  const bd = taskDueDate(b);
  if (ad && bd && ad !== bd) return ad < bd ? -1 : 1;
  if (ad && !bd) return -1;
  if (!ad && bd) return 1;
  return String(a.created_at || '').localeCompare(String(b.created_at || ''));
}

function homeTodoItem(task, todayKey) {
  const diary = task.kind === 'diary';
  const done = isTaskDone(task);
  const due = dueInfo(taskDueDate(task), todayKey);
  let dueHtml = '';
  if (due) {
    if (due.kind === 'late') dueHtml = '<span class="due late">(D+' + Math.abs(due.diff) + ')</span>';
    else if (due.kind === 'today') dueHtml = '<span class="due">(오늘)</span>';
  }
  const cb = diary
    ? '<input type="checkbox" class="cb" disabled' + (done ? ' checked' : '') + ' aria-label="' + escapeHtml(task.title) + ' — 교무수첩 할 일(읽기 전용)" title="교무수첩 할 일이에요 · 완료 표시는 교무수첩에서 바꿔요">'
    : '<input type="checkbox" class="cb" data-action="toggle-task" data-id="' + escapeHtml(task.id) + '" aria-label="' + escapeHtml(task.title) + ' 완료 표시">';
  return '<li' + (diary ? ' class="is-diary"' : '') + '>' + cb +
    (diary ? '<span class="d-tag" title="교무수첩에서 읽기만 해요">교무수첩</span>' : '') +
    '<span class="todo-t" title="' + escapeHtml(task.title) + (diary ? ' · 교무수첩에서 읽기만 해요' : '') + '">' + escapeHtml(task.title) + '</span>' + dueHtml + '</li>';
}

function upcomingItem(ev, todayKey) {
  const badge = ev.startKey <= todayKey && todayKey <= ev.endKey ? '오늘' : mdLabel(ev.startKey);
  const diary = ev.kind === 'diary';
  return '<li' + (diary ? ' class="is-diary"' : '') + '><span class="date">' + escapeHtml(badge) + '</span>' +
    (diary ? '<span class="d-tag" title="교무수첩에서 읽기만 해요">교무수첩</span>' : '') +
    '<span class="sched-t" title="' + escapeHtml(ev.title) + (diary ? ' · 교무수첩에서 읽기만 해요' : '') + '">' + escapeHtml(ev.title) + '</span></li>';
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

export function renderHome(state) {
  const snap = APP_CONFIG.snapshots;
  const todayKey = todayKeyKST();
  const loading = state.loading;
  const tasks = allTodoItems(state);
  const open = tasks.filter((t) => !isTaskDone(t)).sort(sortOpenTasks);
  const events = mergedEvents(state.schedules, state.diary.status === 'connected' ? state.diary.events : []);
  const upcoming = upcomingEvents(events, todayKey);
  const todayEvents = eventsOnDay(events, todayKey);
  const nextList = upcoming.slice(0, 3);

  let l1 = '';
  let l2 = '';
  if (loading) {
    l1 = '오늘의 작업실을 불러오고 있어요…';
    l2 = '잠시만 기다려 주세요!';
  } else if (open.length > 0) {
    l1 = '오늘 챙길 일은 ' + open.length + '건이에요.';
    l2 = todayEvents.length > 0 ? '오늘 일정 ' + todayEvents.length + '건도 같이 챙겨 봐요!' : '차근차근 같이 정리해 봐요!';
  } else {
    l1 = '오늘 챙길 일은 없어요.';
    l2 = todayEvents.length > 0 ? '오늘 일정 ' + todayEvents.length + '건만 챙기면 돼요!' : '여유 한 줄 챙겨 봐요!';
  }

  const blogNeighbors = snap.blog.neighbors;
  const postsCount = state.stats && typeof state.stats.postsCount === 'number' ? state.stats.postsCount : snap.blog.posts;
  const instaFollowers = snap.instagram.followers;
  const homeVisits = state.stats && state.stats.homepage ? state.stats.homepage.visits : snap.homepage.visits;

  const todoHtml = loading
    ? '<li class="li-empty">불러오는 중…</li>'
    : (open.length
      ? open.slice(0, 4).map((t) => homeTodoItem(t, todayKey)).join('')
      : '<li class="li-empty">미완료 할 일이 없어요</li>');

  const schedHtml = loading
    ? '<li class="li-empty">불러오는 중…</li>'
    : (nextList.length
      ? nextList.map((ev) => upcomingItem(ev, todayKey)).join('')
      : '<li class="li-empty">다가오는 일정이 없어요</li>');

  const errorBanner = state.loadError
    ? '<div class="inline-error" role="alert"><span>데이터를 불러오지 못했어요: ' + escapeHtml(state.loadError) + '</span>' +
      '<button type="button" class="mini-btn" data-action="retry-load">다시 시도</button></div>'
    : '';

  return '<div class="home-inner">' +
    errorBanner +
    '<section class="hero">' +
      '<div class="hero-left">' +
        '<div class="eyebrow">' + icon('spark') + '오늘의 작업실</div>' +
        '<h1>오늘도 차근차근,<br><em>같이 정리해 봐요</em></h1>' +
        '<div class="bubble"><span class="l1">' + escapeHtml(l1) + '</span> <span class="l2">' + escapeHtml(l2) + '</span></div>' +
        '<div class="chips">' +
          '<span class="chip mint"><i></i>할 일 ' + (loading ? '–' : open.length + '건') + '</span>' +
          '<span class="chip butter"><i></i>일정 ' + (loading ? '–' : upcoming.length + '건') + '</span>' +
          '<span class="chip lav"><i></i>블로그 ' + countLabel(blogNeighbors) + '</span>' +
          '<span class="chip peach"><i></i>인스타 ' + escapeHtml(snap.instagram.display) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="hero-right">' +
        '<div class="room-stage"><img class="room" src="./assets-v2/room.png" alt="포메가 일하는 작업실" width="340" height="296"></div>' +
      '</div>' +
    '</section>' +

    '<section class="cards">' +
      '<article class="card c-mint" data-action="go-tab" data-tab="tasks" role="button" tabindex="0" aria-label="오늘 할 일 — 할 일 관리로 이동">' +
        '<div class="card-top">' +
          '<span class="cic">' + icon('todo') + '</span>' +
          '<h2 class="ctitle">오늘 할 일</h2>' +
          '<span class="count">' + (loading ? '–' : open.length + '건') + '</span>' +
        '</div>' +
        '<div class="card-body">' +
          '<ul class="todo" id="home-todo">' + todoHtml + '</ul>' +
          '<img class="sticker" src="./assets-v2/sticker-todo.png" alt="">' +
        '</div>' +
        '<span class="cbtn" data-action="go-tab" data-tab="tasks">할 일 관리' + icon('arrow') + '</span>' +
      '</article>' +

      '<article class="card c-butter" data-action="go-tab" data-tab="tasks" role="button" tabindex="0" aria-label="다가오는 일정 — 일정으로 이동">' +
        '<div class="card-top">' +
          '<span class="cic">' + icon('cal') + '</span>' +
          '<h2 class="ctitle">다가오는 일정</h2>' +
        '</div>' +
        diaryBadge(state) +
        '<div class="card-body">' +
          '<ul class="sched" id="home-sched">' + schedHtml + '</ul>' +
          '<img class="sticker" src="./assets-v2/sticker-cal.png" alt="">' +
        '</div>' +
        '<span class="cbtn" data-action="go-tab" data-tab="tasks">일정 보기' + icon('arrow') + '</span>' +
      '</article>' +

      '<article class="card c-lav" data-action="go-tab" data-tab="stats" role="button" tabindex="0" aria-label="콘텐츠 숫자 — 지표로 이동">' +
        '<div class="card-top">' +
          '<span class="cic">' + icon('chart') + '</span>' +
          '<h2 class="ctitle">콘텐츠 · 숫자</h2>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="metrics">' +
            '<div class="metric"><span class="mlab">블로그</span><span class="mval">' + countLabel(blogNeighbors) + '명 <i>·</i> ' + postsCount + '편</span></div>' +
            '<div class="metric"><span class="mlab">인스타</span><span class="mval">' + countLabel(instaFollowers) + '명</span></div>' +
            '<div class="metric"><span class="mlab">홈페이지</span><span class="mval">누적 ' + countLabel(homeVisits) + '방문</span></div>' +
          '</div>' +
          '<img class="sticker" src="./assets-v2/sticker-content.png" alt="">' +
        '</div>' +
        '<span class="cbtn" data-action="go-tab" data-tab="stats">지표 보기' + icon('arrow') + '</span>' +
      '</article>' +

      '<article class="card c-peach" data-action="go-tab" data-tab="talk" role="button" tabindex="0" aria-label="비서실 톡 — 대화 열기">' +
        '<div class="card-top">' +
          '<span class="cic">' + icon('chat') + '</span>' +
          '<h2 class="ctitle">비서실 톡</h2>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="talk">' +
            '<button type="button" class="tchip main" data-action="open-room" data-room="chief">총괄</button>' +
            '<button type="button" class="tchip" data-action="open-room" data-room="writing">글정리</button>' +
            '<button type="button" class="tchip" data-action="open-room" data-room="worksheet">학습지</button>' +
            '<button type="button" class="tchip" data-action="open-room" data-room="group">4자 단톡방</button>' +
          '</div>' +
          '<img class="sticker" src="./assets-v2/sticker-talk.png" alt="">' +
        '</div>' +
        '<span class="cbtn" data-action="go-tab" data-tab="talk">대화 열기' + icon('arrow') + '</span>' +
      '</article>' +
    '</section>' +
  '</div>';
}
