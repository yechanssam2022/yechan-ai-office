/**
 * 탭 1 — 홈 · 대표실 (v2.5)
 *  · PC: 대표실 히어로(갈색 피클·총괄 / 크림 글정리) + DONE·LIVE 글래스 + 3열 대시보드
 *  · 모바일: 인사 말풍선 + 대표실 + 4칸 상태 요약 + 2×2 파스텔 카드
 */
import { APP_CONFIG } from '../config.js';
import { escapeHtml, icon, countLabel, dueInfo, todayKeyKST, mdLabel, kstKey, weekdayKo } from '../ui.js';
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

/** 미완료 할 일 수 (사이드바·탭 배지) */
export function openTodoCount(state) {
  return allTodoItems(state).filter((t) => !isTaskDone(t)).length;
}

/** 발행 큐 — [블로그] 로 시작하는 미완료 발행 tasks */
export function blogQueueItems(state) {
  const out = [];
  (state.tasks || []).forEach((t) => {
    if (!/\[블로그\]/.test(t.title || '')) return;
    if (t.status === '완료') return;
    const data = t.result_data && typeof t.result_data === 'object' ? t.result_data : {};
    out.push({
      id: t.id,
      title: String(t.title).replace(/^\[블로그\]\s*/, ''),
      status: t.status || '대기',
      due: typeof data.due_date === 'string' ? data.due_date : '',
      board: typeof data.board === 'string' ? data.board : '',
      dueAt: typeof data.due_date === 'string' ? data.due_date : '9999-99-99',
    });
  });
  out.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  return out;
}

/** 오늘까지 완료 처리한 [블로그] 발행 tasks 수 */
export function blogDoneCount(state) {
  return (state.tasks || []).filter((t) => /\[블로그\]/.test(t.title || '') && t.status === '완료').length;
}

export function pendingQueueCount(state) {
  return blogQueueItems(state).length;
}

/** 오늘(KST) 완료한 할 일 — status 완료 & updated_at이 오늘인 항목 */
export function doneTodayTasks(state, todayKey) {
  return allTodoItems(state)
    .filter((t) => t.kind !== 'diary' && isTaskDone(t) && kstKey(t.updated_at || t.created_at) === todayKey)
    .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
}

/** 마감 배지 HTML: 지남(D+N) / 오늘 / 임박(D-N) */
function dueChip(task, todayKey, cls) {
  const due = dueInfo(taskDueDate(task), todayKey);
  if (!due) return '';
  if (due.kind === 'late') return '<span class="' + cls + '">D+' + Math.abs(due.diff) + '</span>';
  if (due.kind === 'today') return '<span class="' + cls + ' today">오늘</span>';
  if (due.diff <= 3) return '<span class="' + cls + ' soon">D-' + due.diff + '</span>';
  return '';
}

function sparkSvg(values, color) {
  const w = 56;
  const h = 22;
  const padX = 2.5;
  const padY = 4;
  const vals = (values || []).map(Number).filter((v) => Number.isFinite(v));
  if (vals.length < 2) return '';
  const min = Math.min.apply(null, vals);
  const max = Math.max.apply(null, vals);
  const span = (max - min) || 1;
  const pts = vals.map((v, i) => [
    padX + (w - padX * 2) * (i / (vals.length - 1)),
    padY + (h - padY * 2) * (1 - (v - min) / span),
  ]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const last = pts[pts.length - 1];
  return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
    '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.4" fill="' + color + '"/></svg>';
}

function previewOf(state, key) {
  const p = state.talk && state.talk.previews ? state.talk.previews[key] : null;
  if (!p || !p.text) return '';
  return String(p.text).replace(/\s+/g, ' ').trim();
}

function cut(text, max) {
  const s = String(text || '');
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

/* ── 목록 아이템 ─────────────────────────────────────────── */

function desktopTodoItem(task, todayKey) {
  const diary = task.kind === 'diary';
  const done = isTaskDone(task);
  const cb = diary
    ? '<input type="checkbox" class="cb ck" disabled' + (done ? ' checked' : '') + ' aria-label="' + escapeHtml(task.title) + ' — 교무수첩 할 일(읽기 전용)" title="교무수첩 할 일이에요 · 완료 표시는 교무수첩에서 바꿔요">'
    : '<input type="checkbox" class="cb ck" data-action="toggle-task" data-id="' + escapeHtml(task.id) + '" aria-label="' + escapeHtml(task.title) + ' 완료 표시">';
  return '<li' + (diary ? ' class="is-diary"' : '') + '>' + cb +
    '<span class="tt"><strong class="todo-t" title="' + escapeHtml(task.title) + (diary ? ' · 교무수첩에서 읽기만 해요' : '') + '">' + escapeHtml(task.title) + '</strong>' +
    (diary ? '<span class="d-tag">교무수첩</span>' : '') + dueChip(task, todayKey, 'dday') + '</span></li>';
}

function mobileTodoItem(task, todayKey) {
  const diary = task.kind === 'diary';
  const done = isTaskDone(task);
  const cb = diary
    ? '<input type="checkbox" class="cb mck" disabled' + (done ? ' checked' : '') + ' aria-label="' + escapeHtml(task.title) + ' — 교무수첩 할 일(읽기 전용)" title="교무수첩 할 일이에요 · 완료 표시는 교무수첩에서 바꿔요">'
    : '<input type="checkbox" class="cb mck" data-action="toggle-task" data-id="' + escapeHtml(task.id) + '" aria-label="' + escapeHtml(task.title) + ' 완료 표시">';
  return '<li' + (diary ? ' class="is-diary"' : '') + '>' + cb +
    '<span class="mtt" title="' + escapeHtml(task.title) + '">' + escapeHtml(task.title) + '</span>' + dueChip(task, todayKey, 'dd') + '</li>';
}

function queueMeta(q) {
  const parts = [];
  if (q.board) parts.push(q.board);
  const due = dueInfo(q.due);
  if (due) parts.push('마감 ' + due.dateLabel + ' (' + due.short + ')');
  return parts.join(' · ') || '마감일 없음';
}

/* ── 홈 렌더 ─────────────────────────────────────────────── */

export function renderHome(state) {
  const snap = APP_CONFIG.snapshots;
  const todayKey = todayKeyKST();
  const loading = state.loading;

  const all = allTodoItems(state);
  const open = all.filter((t) => !isTaskDone(t)).sort(sortOpenTasks);
  const doneAll = all.filter(isTaskDone);
  const doneToday = doneTodayTasks(state, todayKey);
  const events = mergedEvents(state.schedules, state.diary.status === 'connected' ? state.diary.events : []);
  const todayEvents = eventsOnDay(events, todayKey);
  const upcoming = upcomingEvents(events, todayKey);
  const queue = blogQueueItems(state);
  const queueDone = blogDoneCount(state);

  const blogNeighbors = snap.blog.neighbors;
  const postsCount = state.stats && typeof state.stats.postsCount === 'number' ? state.stats.postsCount : snap.blog.posts;
  const postsLive = Boolean(state.stats && typeof state.stats.postsCount === 'number');
  const instaFollowers = snap.instagram.followers;
  const instaDisplay = snap.instagram.display;
  const homeVisits = state.stats && state.stats.homepage ? state.stats.homepage.visits : snap.homepage.visits;
  const statsLive = Boolean(state.stats && state.stats.statsLive && state.stats.stats && state.stats.stats.length);
  const blogSeries = (statsLive ? state.stats.stats : snap.blogStats.map((r) => ({ views: r[1] })))
    .map((r) => Number(r.views) || 0).slice(-7);
  const blogSpark = sparkSvg(blogSeries, '#5BA57E');

  /* 대표실 말풍선 텍스트 — 비서실 톡 최신 미리보기(실데이터) */
  const chiefMsg = previewOf(state, 'chief') || (open.length
    ? '오늘 챙길 일 ' + open.length + '건, 같이 정리해요'
    : '오늘 챙길 일이 없어요. 여유 한 줄 챙겨요');
  const writeMsg = previewOf(state, 'writing') || '맡긴 문구 다듬을 준비가 돼 있어요';
  const chiefShort = cut(chiefMsg, 30);
  const writeShort = cut(writeMsg, 30);

  /* DONE · LIVE 글래스 */
  const doneTitle = doneToday.length ? doneToday[0].title : '오늘 완료한 일이 아직 없어요';
  const liveList = todayEvents.length ? todayEvents : upcoming;
  const liveSub = todayEvents.length
    ? '오늘 일정 ' + todayEvents.length + '건'
    : '다가오는 일정 ' + upcoming.length + '건';
  const liveTitle = liveList.length
    ? ((liveList[0].time ? liveList[0].time + ' ' : '') + liveList[0].title)
    : '예정된 일정이 없어요';

  /* 날짜 표기 */
  const y = todayKey.slice(0, 4);
  const mo = todayKey.slice(5, 7);
  const da = todayKey.slice(8, 10);
  const dateNote = y + '. ' + mo + '. ' + da + ' (' + weekdayKo(todayKey) + ')';

  /* 오늘 할 일 목록 */
  const dTodoHtml = loading
    ? '<li class="li-empty">불러오는 중…</li>'
    : (open.length
      ? open.slice(0, 4).map((t) => desktopTodoItem(t, todayKey)).join('')
      : '<li class="li-empty">미완료 할 일이 없어요</li>');
  const mTodoHtml = loading
    ? '<li class="mempty">불러오는 중…</li>'
    : (open.length
      ? open.slice(0, 4).map((t) => mobileTodoItem(t, todayKey)).join('')
      : '<li class="mempty">미완료 할 일이 없어요</li>');

  const donePct = all.length ? Math.round((doneAll.length / all.length) * 100) : 0;

  /* 결재 · 확인 대기 (발행 큐) */
  const apprRows = queue.slice(0, 2).map((q) =>
    '<div class="arow">' +
      '<div class="am"><b title="' + escapeHtml(q.title) + '">' + escapeHtml(q.title) + '</b>' +
      '<small>' + escapeHtml(queueMeta(q)) + ' · ' + escapeHtml(q.status) + '</small></div>' +
      '<div class="abtns"><button type="button" class="btn gold" data-action="go-tab" data-tab="stats">보기</button></div>' +
    '</div>').join('');
  const apprHtml = apprRows || '<div class="arow empty"><div class="am"><b>대기 중인 항목이 없어요</b><small>새 발행 항목이 생기면 여기에 보여요</small></div></div>';

  /* 모바일 콘텐츠 큐 (2개) */
  const mQueueHtml = queue.length
    ? queue.slice(0, 2).map((q) =>
        '<div class="mq">' +
          '<span class="qi">' + icon('doc') + '</span>' +
          '<div class="qm"><b>' + escapeHtml(q.title) + '</b><small>' + escapeHtml(queueMeta(q)) + '</small></div>' +
          '<span class="stt' + (q.status === '대기' ? ' warm' : '') + '">' + escapeHtml(q.status) + '</span>' +
        '</div>').join('')
    : '<div class="mempty">대기 중인 발행 항목이 없어요</div>';

  /* 모바일 비서실 톡 (피클·총괄 / 글정리) */
  const mTalkHtml =
    '<button type="button" class="mt" data-action="open-room" data-room="chief">' +
      '<img src="./assets-v2/avatar-pickle.png" alt="피클">' +
      '<span class="tm"><b>피클 · 총괄</b><small>' + escapeHtml(cut(chiefMsg, 34)) + '</small></span>' +
    '</button>' +
    '<button type="button" class="mt" data-action="open-room" data-room="writing">' +
      '<img src="./assets-v2/avatar-write.png" alt="글정리">' +
      '<span class="tm"><b>글정리</b><small>' + escapeHtml(cut(writeMsg, 34)) + '</small></span>' +
    '</button>';

  /* 모바일 인사 말풍선 */
  const greet = loading
    ? '대표실을 불러오고 있어요…'
    : (open.length
      ? '오늘 할 일 ' + open.length + '건이에요. 같이 정리해요!'
      : '오늘 할 일은 없어요. 여유 한 줄 챙겨요!');

  const errorBanner = state.loadError
    ? '<div class="inline-error" role="alert"><span>데이터를 불러오지 못했어요: ' + escapeHtml(state.loadError) + '</span>' +
      '<button type="button" class="mini-btn" data-action="retry-load">다시 시도</button></div>'
    : '';

  const statsTag = statsLive ? '실시간' : '스냅샷';
  const postsDelta = postsLive
    ? '<span class="delta">실시간 DB</span>'
    : '<span class="delta snap">스냅샷</span>';

  return '<div class="home-inner">' +
    errorBanner +

    /* ───── PC 히어로 ───── */
    '<section class="hero d-only" aria-label="대표실">' +
      '<div class="glasses">' +
        '<div class="glass done">' +
          '<div class="r1"><span class="dot"></span><span class="lbl">DONE</span><span class="gd"></span><span class="sub">오늘 완료 ' + doneToday.length + '건</span></div>' +
          '<div class="r2"><span class="gi">' + icon('todo') + '</span><b title="' + escapeHtml(doneTitle) + '">' + escapeHtml(doneTitle) + '</b></div>' +
        '</div>' +
        '<div class="glass livec">' +
          '<div class="r1"><span class="dot"></span><span class="lbl">LIVE</span><span class="gd"></span><span class="sub">' + escapeHtml(liveSub) + '</span></div>' +
          '<div class="r2"><span class="gi">' + icon('chart') + '</span><b title="' + escapeHtml(liveTitle) + '">' + escapeHtml(liveTitle) + '</b></div>' +
        '</div>' +
      '</div>' +
      '<div class="stage"><div class="stage-box">' +
        '<img class="room" src="./assets-v2/exec-room.png" alt="쌤작업실 대표실 — 갈색 포메 총괄이 책상에, 크림 포메가 소파에 있어요">' +
        '<div class="ov ov-pickle">' +
          '<button type="button" class="bubble" data-action="open-room" data-room="chief" title="' + escapeHtml(chiefMsg) + ' — 피클 · 총괄 대화 열기">' +
            '<span class="btxt">' + escapeHtml(chiefShort) + '</span>' +
            '<span class="acts"><span class="act ok">대화 열기</span></span>' +
          '</button>' +
          '<span class="tag cool"><i></i>피클 · 총괄</span>' +
        '</div>' +
        '<div class="ov ov-write">' +
          '<button type="button" class="bubble" data-action="open-room" data-room="writing" title="' + escapeHtml(writeMsg) + ' — 글정리 대화 열기">' +
            '<span class="btxt">' + escapeHtml(writeShort) + '</span>' +
            '<span class="acts"><span class="act">대화 열기</span></span>' +
          '</button>' +
          '<span class="tag"><i></i>글정리</span>' +
        '</div>' +
      '</div></div>' +
    '</section>' +

    /* ───── 모바일 상단: 인사 + 대표실 + 4칸 요약 ───── */
    '<section class="mhome m-only">' +
      '<div class="bw">' +
        '<div class="gbubble"><span class="gspark">' + icon('spark') + '</span><span class="gt">' + escapeHtml(greet) + '</span></div>' +
      '</div>' +
      '<div class="mstage">' +
        '<div class="glow"></div>' +
        '<div class="mroom-wrap">' +
          '<img class="mroom" src="./assets-v2/exec-room.png" alt="쌤작업실 대표실 — 갈색 포메 총괄이 책상에 있어요">' +
          '<span class="mtag"><i></i>피클 · 총괄</span>' +
        '</div>' +
      '</div>' +
      '<div class="sumbar">' +
        '<button type="button" class="scell mint" data-action="go-tab" data-tab="tasks">' +
          '<span class="si">' + icon('todo') + '</span><b>' + (loading ? '–' : open.length + '건') + '</b><span>오늘 할 일</span></button>' +
        '<button type="button" class="scell blue" data-action="go-tab" data-tab="stats">' +
          '<span class="si">' + icon('note') + '</span><b>' + countLabel(blogNeighbors) + '</b><span>블로그</span></button>' +
        '<button type="button" class="scell rose" data-action="go-tab" data-tab="stats">' +
          '<span class="si">' + icon('heart') + '</span><b>' + escapeHtml(instaDisplay) + '</b><span>인스타</span></button>' +
        '<button type="button" class="scell gold" data-action="go-tab" data-tab="stats">' +
          '<span class="si">' + icon('shield') + '</span><b>' + queue.length + '건</b><span>확인 대기</span></button>' +
      '</div>' +
    '</section>' +

    /* ───── PC 대시보드 3열 ───── */
    '<section class="dash d-only">' +

      '<article class="card">' +
        '<div class="chead">' +
          '<span class="cic">' + icon('todo') + '</span>' +
          '<span class="ct">오늘 할 일</span>' +
          '<span class="cnum">' + (loading ? '–' : open.length + '건') + '</span>' +
          '<span class="cnote">' + escapeHtml(dateNote) + '</span>' +
        '</div>' +
        '<ul class="todo">' + dTodoHtml + '</ul>' +
        '<div class="cfoot">' +
          '<span class="prog"><span class="pbar"><i style="width:' + donePct + '%"></i></span>' + doneAll.length + ' / ' + all.length + ' 완료</span>' +
          '<button type="button" class="clink" data-action="go-tab" data-tab="tasks">할 일 관리 ' + icon('arrow') + '</button>' +
        '</div>' +
      '</article>' +

      '<article class="card">' +
        '<div class="chead">' +
          '<span class="cic">' + icon('chart') + '</span>' +
          '<span class="ct">채널 현황</span>' +
          '<span class="cnote">느린학습자 배움연구소</span>' +
        '</div>' +
        '<div class="stats">' +
          '<div class="stat blog">' +
            '<span class="si">' + icon('note') + '</span>' +
            '<span class="sl"><small>네이버 블로그 이웃</small><b>' + countLabel(blogNeighbors) + '<span>명</span></b></span>' +
            (blogSpark || '<span class="delta snap">스냅샷</span>') +
          '</div>' +
          '<div class="stat insta">' +
            '<span class="si">' + icon('heart') + '</span>' +
            '<span class="sl"><small>인스타 ' + escapeHtml(snap.instagram.handle) + '</small><b>' + countLabel(instaFollowers) + '<span>명</span></b></span>' +
            '<span class="delta snap">' + escapeHtml(instaDisplay) + '</span>' +
          '</div>' +
          '<div class="stat post">' +
            '<span class="si">' + icon('doc') + '</span>' +
            '<span class="sl"><small>공개 글</small><b>' + countLabel(postsCount) + '<span>편</span></b></span>' +
            postsDelta +
          '</div>' +
        '</div>' +
        '<div class="homepage">' +
          '<span>홈페이지 오픈 누적 방문</span><b>' + countLabel(homeVisits) + '</b><span class="sp"></span>' +
          '<button type="button" class="clink" data-action="go-tab" data-tab="stats">숫자 보기 ' + icon('arrow') + '</button>' +
        '</div>' +
      '</article>' +

      '<article class="card">' +
        '<div class="chead">' +
          '<span class="cic">' + icon('shield') + '</span>' +
          '<span class="ct">결재 · 확인 대기</span>' +
          '<span class="cnum gold">' + queue.length + '건</span>' +
          '<span class="cnote">확인 후 반영</span>' +
        '</div>' +
        '<div class="appr">' + apprHtml + '</div>' +
        '<div class="cfoot">' +
          '<span class="prog">대기 중 ' + queue.length + '건 · 완료 ' + queueDone + '건</span>' +
          '<button type="button" class="clink" data-action="go-tab" data-tab="stats">모두 확인 ' + icon('arrow') + '</button>' +
        '</div>' +
      '</article>' +

    '</section>' +

    /* ───── 모바일 2×2 카드 ───── */
    '<section class="mgrid m-only">' +

      '<section class="mcard c-mint">' +
        '<div class="mh"><span class="mi">' + icon('todo') + '</span><b>오늘 할 일</b><span class="badge">' + (loading ? '–' : open.length) + '</span></div>' +
        '<ul class="mtodo">' + mTodoHtml + '</ul>' +
        '<button type="button" class="cfoot-m" data-action="go-tab" data-tab="tasks"><span>할 일 보기</span>' + icon('arrow') + '</button>' +
      '</section>' +

      '<section class="mcard c-butter">' +
        '<div class="mh"><span class="mi">' + icon('chart') + '</span><b>채널 숫자</b><span class="badge">' + statsTag + '</span></div>' +
        '<div class="mstats">' +
          '<div class="mstat"><small>블로그 이웃</small><b>' + countLabel(blogNeighbors) + '<i>명</i></b></div>' +
          '<div class="mstat"><small>인스타</small><b>' + countLabel(instaFollowers) + '<i>명</i></b></div>' +
          '<div class="mstat"><small>공개 글</small><b>' + countLabel(postsCount) + '<i>편</i></b></div>' +
        '</div>' +
        '<button type="button" class="cfoot-m" data-action="go-tab" data-tab="stats"><span>숫자 보기</span>' + icon('arrow') + '</button>' +
      '</section>' +

      '<section class="mcard c-lav">' +
        '<div class="mh"><span class="mi">' + icon('doc') + '</span><b>콘텐츠 큐</b><span class="badge">' + queue.length + '</span></div>' +
        '<div class="mqueue">' + mQueueHtml + '</div>' +
        '<button type="button" class="cfoot-m" data-action="go-tab" data-tab="stats"><span>콘텐츠 보기</span>' + icon('arrow') + '</button>' +
      '</section>' +

      '<section class="mcard c-peach">' +
        '<div class="mh"><span class="mi">' + icon('chat') + '</span><b>비서실 톡</b><span class="badge">대화</span></div>' +
        '<div class="mtalk">' + mTalkHtml + '</div>' +
        '<button type="button" class="cfoot-m" data-action="go-tab" data-tab="talk"><span>대화 열기</span>' + icon('arrow') + '</button>' +
      '</section>' +

    '</section>' +
  '</div>';
}
