/**
 * ✅ 해야할일 비서 전용 투두리스트
 * ------------------------------------------------------------
 * - 빠른 추가: 할 일 제목 + 마감일(날짜) → tasks 표에
 *   assistant_id · status '대기' · result_data { due_date: 'YYYY-MM-DD' } 로 저장
 * - 미완료 / 완료 목록을 나눠 보여 주고,
 *   체크박스를 한 번 누르면 완료 ↔ 대기로 바뀝니다.
 * - 마감일은 오늘 마감 · D-2 · 마감 지남 배지로 보여 줍니다.
 * - 업무 보드와 같은 tasks 표를 쓰기 때문에 보드에서도 그대로 보입니다.
 */
import { uuid } from '../lib/store.js';
import { escapeHtml, emptyState, toast } from '../lib/ui.js';

const OPEN_STATUS = '대기';
const DONE_STATUS = '완료';

function pad2(value) {
  return String(value).padStart(2, '0');
}

/** 오늘 날짜 키 (YYYY-MM-DD, 기기 시간대 기준) */
export function todayKey(now = new Date()) {
  return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
}

/** 'YYYY-MM-DD' → 그날 0시 Date (없으면 null) */
export function parseDayKey(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || '').trim());
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 마감일 배지: 오늘 마감 · D-2 · 마감 지남 */
export function dueBadge(dueDate, now = new Date()) {
  const due = parseDayKey(dueDate);
  if (!due) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((due.getTime() - today.getTime()) / 86400000);
  const label = due.getFullYear() + '.' + pad2(due.getMonth() + 1) + '.' + pad2(due.getDate());
  if (diff === 0) return { diff, text: '오늘 마감', kind: 'today', label };
  if (diff > 0) return { diff, text: 'D-' + diff, kind: diff <= 2 ? 'soon' : 'later', label };
  return { diff, text: '마감 지남', kind: 'late', label };
}

function taskDueDate(task) {
  const data = task && task.result_data && typeof task.result_data === 'object' ? task.result_data : {};
  return typeof data.due_date === 'string' ? data.due_date : '';
}

function isDone(task) {
  return task && task.status === DONE_STATUS;
}

function sortOpen(a, b) {
  const ad = taskDueDate(a);
  const bd = taskDueDate(b);
  if (ad && bd && ad !== bd) return ad < bd ? -1 : 1;
  if (ad && !bd) return -1;
  if (!ad && bd) return 1;
  return String(a.created_at || '').localeCompare(String(b.created_at || ''));
}

function sortDone(a, b) {
  return String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || ''));
}

export function createTodoView(app) {
  let container = null;

  function tasksOfSelected() {
    return (app.state.tasks || []).filter((task) => String(task.assistant_id) === String(app.selectedId));
  }

  function itemHtml(task) {
    const done = isDone(task);
    const badge = dueBadge(taskDueDate(task));
    const dueHtml = badge
      ? '<span class="todo-due due-' + badge.kind + '">' + escapeHtml(badge.text) + '</span>' +
        '<span class="todo-due-date">' + escapeHtml(badge.label) + '</span>'
      : '';
    return '<li class="todo-item' + (done ? ' is-done' : '') + '" data-todo-id="' + escapeHtml(task.id) + '">' +
        '<input type="checkbox" class="todo-check" data-toggle-todo="' + escapeHtml(task.id) + '"' + (done ? ' checked' : '') +
          ' aria-label="' + escapeHtml(task.title) + ' 완료 표시">' +
        '<div class="todo-body">' +
          '<span class="todo-title">' + escapeHtml(task.title) + '</span>' +
          '<span class="todo-meta">' + dueHtml + '</span>' +
        '</div>' +
        '<button type="button" class="todo-remove" data-remove-todo="' + escapeHtml(task.id) + '" title="삭제" aria-label="' + escapeHtml(task.title) + ' 삭제">🗑</button>' +
      '</li>';
  }

  async function addTask(title, dueDate) {
    const now = new Date().toISOString();
    const row = {
      id: uuid(),
      assistant_id: app.selectedId,
      title,
      description: '',
      status: OPEN_STATUS,
      result_summary: '',
      result_data: dueDate ? { due_date: dueDate } : {},
      created_at: now,
      updated_at: now,
    };
    await app.store.save('tasks', row);
    return row;
  }

  async function toggleTask(id) {
    const task = (app.state.tasks || []).find((t) => String(t.id) === String(id));
    if (!task) return null;
    const next = isDone(task) ? OPEN_STATUS : DONE_STATUS;
    await app.store.patch('tasks', id, { status: next, updated_at: new Date().toISOString() });
    return next;
  }

  function render() {
    if (!container) return;
    const all = tasksOfSelected();
    const open = all.filter((t) => !isDone(t)).sort(sortOpen);
    const done = all.filter(isDone).sort(sortDone);
    const overdue = open.filter((t) => {
      const badge = dueBadge(taskDueDate(t));
      return badge && badge.diff < 0;
    }).length;
    const todayDue = open.filter((t) => {
      const badge = dueBadge(taskDueDate(t));
      return badge && badge.diff === 0;
    }).length;

    container.innerHTML =
      '<div class="todo-view">' +
        '<form class="todo-add" id="todo-form">' +
          '<input class="todo-input" type="text" name="title" required maxlength="120" autocomplete="off"' +
            ' placeholder="할 일을 적어 주세요 (예: 12월 학부모 상담 안내문 보내기)">' +
          '<label class="todo-date-field"><span>마감일</span>' +
            '<input type="date" name="due_date" value="' + todayKey() + '">' +
          '</label>' +
          '<button type="submit" class="btn primary small" id="todo-add">추가</button>' +
        '</form>' +
        ((open.length || done.length)
          ? '<p class="todo-summary">미완료 <b>' + open.length + '</b> · 오늘 마감 <b>' + todayDue + '</b> · 마감 지남 <b>' + overdue + '</b></p>'
          : '') +
        '<section class="todo-section">' +
          '<h3 class="todo-section-head">미완료 <span class="todo-count">' + open.length + '</span></h3>' +
          (open.length
            ? '<ul class="todo-list" data-todo-list="open">' + open.map(itemHtml).join('') + '</ul>'
            : emptyState('🎉', '미완료 할 일이 없어요', '위에 할 일과 마감일을 적고 추가해 보세요.')) +
        '</section>' +
        (done.length
          ? '<section class="todo-section is-done">' +
              '<h3 class="todo-section-head">완료 <span class="todo-count">' + done.length + '</span></h3>' +
              '<ul class="todo-list" data-todo-list="done">' + done.map(itemHtml).join('') + '</ul>' +
            '</section>'
          : '') +
      '</div>';

    const form = container.querySelector('#todo-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const title = String(data.get('title') || '').trim();
      if (!title) {
        toast('할 일을 적어 주세요.');
        return;
      }
      const dueDate = String(data.get('due_date') || '').trim();
      const button = container.querySelector('#todo-add');
      if (button) button.disabled = true;
      try {
        await addTask(title, dueDate);
        render();
        toast('할 일을 추가했어요.', 'success');
      } catch (err) {
        toast('할 일을 추가하지 못했어요: ' + err.message, 'error');
      } finally {
        const nextBtn = container && container.querySelector('#todo-add');
        if (nextBtn) nextBtn.disabled = false;
      }
    });

    container.querySelectorAll('[data-toggle-todo]').forEach((box) => {
      box.addEventListener('change', async () => {
        const id = box.getAttribute('data-toggle-todo');
        try {
          const next = await toggleTask(id);
          if (next === DONE_STATUS) toast('할 일을 완료했어요 ✓', 'success');
          else if (next === OPEN_STATUS) toast('다시 할 일로 되돌렸어요.', 'info');
        } catch (err) {
          toast('상태를 바꾸지 못했어요: ' + err.message, 'error');
          render();
        }
      });
    });

    container.querySelectorAll('[data-remove-todo]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-remove-todo');
        try {
          await app.store.remove('tasks', id);
          toast('할 일을 지웠어요.', 'info');
        } catch (err) {
          toast('할 일을 지우지 못했어요: ' + err.message, 'error');
        }
      });
    });
  }

  return {
    mount(target) {
      container = target;
      render();
    },
    update() {
      render();
    },
    destroy() {
      container = null;
    },
  };
}
