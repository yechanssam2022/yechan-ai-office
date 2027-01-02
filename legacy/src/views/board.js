/**
 * 업무 기록/상태 보드
 */
import { STATUSES, STATUS_META } from '../config.js';
import { uuid } from '../lib/store.js';
import { escapeHtml, emptyState, openModal, confirmModal, formatRelativeTime, statusChip, toast } from '../lib/ui.js';

function assistantOf(app, id) {
  return (app.state.assistants || []).find((a) => String(a.id) === String(id)) || null;
}

function taskCard(app, task) {
  const assistant = assistantOf(app, task.assistant_id);
  const meta = STATUS_META[task.status] || STATUS_META['대기'];
  return '<article class="task-card" data-task-id="' + escapeHtml(task.id) + '" style="--status-color:' + meta.color + '">' +
      '<div class="task-card-top">' +
        '<span class="task-assistant">' + escapeHtml((assistant && assistant.emoji) || '🤖') + ' ' + escapeHtml((assistant && assistant.name) || '비서') + '</span>' +
        '<span class="task-time">' + escapeHtml(formatRelativeTime(task.updated_at || task.created_at)) + '</span>' +
      '</div>' +
      '<h3 class="task-title">' + escapeHtml(task.title) + '</h3>' +
      (task.description ? '<p class="task-desc">' + escapeHtml(task.description) + '</p>' : '') +
      (task.result_summary ? '<p class="task-result">↳ ' + escapeHtml(task.result_summary) + '</p>' : '') +
      '<div class="task-card-foot">' +
        '<select class="status-select" data-status-task="' + escapeHtml(task.id) + '" aria-label="업무 상태 변경">' +
          STATUSES.map((s) => '<option value="' + s + '"' + (s === task.status ? ' selected' : '') + '>' + s + '</option>').join('') +
        '</select>' +
        '<button type="button" class="icon-btn small" data-edit-task="' + escapeHtml(task.id) + '" title="자세히/수정">✏️</button>' +
      '</div>' +
    '</article>';
}

export function openTaskModal(app, options = {}) {
  const task = options.task || null;
  const defaultAssistantId = options.assistantId || app.selectedId;
  const assistants = (app.state.assistants || []).filter((a) => a.is_active !== false);

  const modal = openModal({
    title: task ? '업무 카드' : '새 업무 카드',
    subtitle: task ? '상태를 바꾸면 3D 비서의 움직임에도 반영돼요.' : '비서에게 맡길 일을 카드로 만들어 두세요.',
    wide: true,
    content:
      '<form class="form" id="task-form">' +
        '<label class="field"><span>업무 제목</span><input name="title" required maxlength="120" value="' + escapeHtml(task ? task.title : (options.title || '')) + '" placeholder="예: 12월 학사일정 초안"></label>' +
        '<label class="field"><span>맡길 비서</span><select name="assistant_id">' +
          assistants.map((a) => '<option value="' + escapeHtml(a.id) + '"' + (String(a.id) === String(task ? task.assistant_id : defaultAssistantId) ? ' selected' : '') + '>' + escapeHtml(a.emoji || '🤖') + ' ' + escapeHtml(a.name) + '</option>').join('') +
        '</select></label>' +
        '<label class="field"><span>설명</span><textarea name="description" rows="3" placeholder="무엇을 해야 하는지 적어 주세요.">' + escapeHtml(task ? task.description || '' : (options.description || '')) + '</textarea></label>' +
        '<div class="field-row">' +
          '<label class="field"><span>상태</span><select name="status">' +
            STATUSES.map((s) => '<option value="' + s + '"' + (s === (task ? task.status : (options.status || '대기')) ? ' selected' : '') + '>' + s + '</option>').join('') +
          '</select></label>' +
        '</div>' +
        '<label class="field"><span>결과 요약</span><textarea name="result_summary" rows="2" placeholder="비서가 일을 마치면 여기에 요약을 남겨요.">' + escapeHtml(task ? task.result_summary || '' : '') + '</textarea></label>' +
        '<label class="field"><span>결과 데이터 (JSON, 선택)</span><textarea name="result_data" rows="3" class="mono" placeholder=\'{"views": 268}\'>' + escapeHtml(task && task.result_data && Object.keys(task.result_data).length ? JSON.stringify(task.result_data, null, 2) : '') + '</textarea></label>' +
        (task ? '<p class="meta-line">만든 시각 ' + escapeHtml(formatRelativeTime(task.created_at)) + ' · 수정 ' + escapeHtml(formatRelativeTime(task.updated_at || task.created_at)) + '</p>' : '') +
      '</form>',
    footer:
      (task ? '<button type="button" class="btn danger ghost" id="delete-task">삭제</button>' : '<span></span>') +
      '<div class="foot-right">' +
        '<button type="button" class="btn ghost" data-close>취소</button>' +
        '<button type="button" class="btn primary" id="save-task">저장</button>' +
      '</div>',
    onClose: () => { if (task) app.refresh(); },
  });

  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);

  // 아이폰 키보드의 "이동/완료"처럼 Enter로 폼이 제출되면 페이지가 새로고침되며
  // 방금 쓴 업무가 사라집니다. 폼 제출은 항상 저장 버튼으로 연결합니다.
  modal.body.querySelector('#task-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const saveBtn = modal.footer.querySelector('#save-task');
    if (saveBtn) saveBtn.click();
  });

  if (task) {
    modal.footer.querySelector('#delete-task').addEventListener('click', async () => {
      const yes = await confirmModal({
        title: '업무 카드 삭제',
        message: '"' + task.title + '" 카드를 삭제할까요? 삭제한 업무 기록은 되돌릴 수 없어요.',
        confirmText: '삭제',
        danger: true,
      });
      if (!yes) return;
      try {
        await app.store.remove('tasks', task.id);
        modal.close();
        app.toast('업무 카드를 삭제했어요.', 'success');
      } catch (err) {
        toast('삭제하지 못했어요: ' + err.message, 'error');
      }
    });
  }

  modal.footer.querySelector('#save-task').addEventListener('click', async () => {
    const form = modal.body.querySelector('#task-form');
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    if (!title) {
      toast('업무 제목을 적어 주세요.');
      return;
    }
    let resultData = {};
    const rawJson = String(data.get('result_data') || '').trim();
    if (rawJson) {
      try {
        resultData = JSON.parse(rawJson);
      } catch (err) {
        toast('결과 데이터가 올바른 JSON이 아니에요.', 'error');
        return;
      }
    }
    const row = {
      id: task ? task.id : uuid(),
      assistant_id: data.get('assistant_id'),
      title,
      description: String(data.get('description') || '').trim(),
      status: data.get('status'),
      result_summary: String(data.get('result_summary') || '').trim(),
      result_data: resultData,
      created_at: task ? task.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    try {
      await app.store.save('tasks', row);
      modal.close();
      app.toast(task ? '업무 카드를 저장했어요.' : '업무 카드를 만들었어요.', 'success');
    } catch (err) {
      toast('저장하지 못했어요: ' + err.message, 'error');
    }
  });
}

export function createBoardView(app) {
  let container = null;
  // 기본은 선택한 비서의 업무만 (필요할 때 토글로 전체 보기)
  let onlySelected = true;

  function visibleTasks() {
    const tasks = app.state.tasks || [];
    if (!onlySelected) return tasks;
    return tasks.filter((t) => String(t.assistant_id) === String(app.selectedId));
  }

  function render() {
    if (!container) return;
    const tasks = visibleTasks();
    const columns = STATUSES.map((status) => {
      const items = tasks.filter((t) => t.status === status);
      return '<section class="board-column" data-column="' + status + '">' +
          '<header class="column-head">' +
            '<span class="column-dot" style="background:' + STATUS_META[status].dot + '"></span>' +
            '<h3>' + status + '</h3>' +
            '<span class="column-count">' + items.length + '</span>' +
          '</header>' +
          '<div class="column-body">' +
            (items.length ? items.map((t) => taskCard(app, t)).join('') : '<p class="column-empty">아직 없어요</p>') +
          '</div>' +
        '</section>';
    }).join('');

    container.innerHTML =
      '<div class="board">' +
        '<div class="view-toolbar">' +
          '<label class="toggle"><input type="checkbox" id="board-only-selected"' + (onlySelected ? ' checked' : '') + '> 선택한 비서 업무만</label>' +
          '<button type="button" class="btn primary small" id="new-task">+ 업무 추가</button>' +
        '</div>' +
        '<div class="board-columns">' + columns + '</div>' +
      '</div>';

    container.querySelector('#new-task').addEventListener('click', () => {
      openTaskModal(app, { assistantId: app.selectedId });
    });
    container.querySelector('#board-only-selected').addEventListener('change', (event) => {
      onlySelected = event.target.checked;
      render();
    });

    container.querySelectorAll('[data-edit-task]').forEach((btn) => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        const id = btn.getAttribute('data-edit-task');
        const task = (app.state.tasks || []).find((t) => String(t.id) === String(id));
        if (task) openTaskModal(app, { task });
      });
    });

    container.querySelectorAll('[data-status-task]').forEach((select) => {
      select.addEventListener('change', async (event) => {
        event.stopPropagation();
        const id = select.getAttribute('data-status-task');
        const status = select.value;
        try {
          await app.store.patch('tasks', id, { status, updated_at: new Date().toISOString() });
          app.toast('상태를 "' + status + '"로 바꿨어요.', 'success');
        } catch (err) {
          app.toast('상태를 바꾸지 못했어요: ' + err.message, 'error');
        }
      });
      select.addEventListener('click', (event) => event.stopPropagation());
    });

    container.querySelectorAll('.task-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-task-id');
        const task = (app.state.tasks || []).find((t) => String(t.id) === String(id));
        if (task) openTaskModal(app, { task });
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
