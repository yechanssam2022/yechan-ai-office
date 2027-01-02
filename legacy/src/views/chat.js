/**
 * 개별 비서 채팅 뷰
 */
import { uuid } from '../lib/store.js';
import { escapeHtml, emptyState, formatRelativeTime } from '../lib/ui.js';
import { getKind } from '../assistants/registry.js';

function messageHtml(message, assistant) {
  const isUser = message.sender === 'user';
  const time = formatRelativeTime(message.created_at);
  const taskLink = message.task_id
    ? '<button type="button" class="msg-task-link" data-open-task="' + escapeHtml(message.task_id) + '">🗂 업무 카드 보기</button>'
    : '';
  const copyBtn = !isUser
    ? '<button type="button" class="msg-copy" data-copy-msg="' + escapeHtml(message.id) + '" title="내용 복사">📋 복사</button>'
    : '';
  return '<div class="msg-row ' + (isUser ? 'from-user' : 'from-assistant') + '">' +
      (!isUser ? '<div class="msg-avatar" style="background:' + escapeHtml(assistant.color || '#8f9bd4') + '22">' + escapeHtml(assistant.emoji || '🤖') + '</div>' : '') +
      '<div class="msg-bubble">' +
        '<p>' + escapeHtml(message.content).replace(/\n/g, '<br>') + '</p>' +
        (taskLink ? '<div class="msg-task">' + taskLink + '</div>' : '') +
        '<div class="msg-foot"><span class="msg-time">' + escapeHtml(time) + '</span>' + copyBtn + '</div>' +
      '</div>' +
    '</div>';
}

export function createChatView(app, assistant) {
  let container = null;
  let list = null;
  let textarea = null;
  let draft = (app.drafts && app.drafts[assistant.id]) || '';

  const kind = getKind(assistant.role);

  function messages() {
    return (app.state.assistant_messages || [])
      .filter((m) => String(m.assistant_id) === String(assistant.id))
      .slice()
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  }

  function isNearBottom() {
    if (!list) return true;
    return list.scrollHeight - list.scrollTop - list.clientHeight < 120;
  }

  function scrollToBottom(force) {
    if (!list) return;
    if (force || isNearBottom()) {
      requestAnimationFrame(() => { if (list) list.scrollTop = list.scrollHeight; });
    }
  }

  function renderMessages(forceScroll) {
    if (!list) return;
    const items = messages();
    if (!items.length) {
      list.innerHTML = emptyState('💬', '첫 대화를 시작해 보세요', '비서에게 하고 싶은 말을 적으면 여기에 쌓여요.');
      return;
    }
    const keepBottom = isNearBottom();
    list.innerHTML = items.map((m) => messageHtml(m, assistant)).join('');
    if (forceScroll || keepBottom) scrollToBottom(true);
  }

  function render() {
    if (!container) return;
    const notice = app.demo
      ? '<div class="inline-notice">데모 모드예요. 메시지는 이 브라우저에만 저장되고, Supabase를 연결하면 피클이 실제로 확인해 처리해요.</div>'
      : '<div class="inline-notice quiet">실시간 DB에 저장돼요. 비서의 답장은 피클이 확인해 남겨요.</div>';

    container.innerHTML =
      '<div class="chat">' +
        '<div class="chat-head">' +
          '<div class="chat-avatar" style="background:' + escapeHtml(assistant.color || '#8f9bd4') + '22">' + escapeHtml(assistant.emoji || '🤖') + '</div>' +
          '<div class="chat-meta">' +
            '<strong>' + escapeHtml(assistant.name) + '</strong>' +
            '<span>' + escapeHtml(kind.description) + '</span>' +
          '</div>' +
        '</div>' +
        notice +
        '<div class="chat-messages" id="chat-messages"></div>' +
        '<div class="chat-quick">' +
          kind.quickPrompts.map((p) => '<button type="button" class="chip" data-quick="' + escapeHtml(p) + '">' + escapeHtml(p) + '</button>').join('') +
        '</div>' +
        '<form class="composer" id="chat-form">' +
          '<textarea id="chat-input" rows="2" placeholder="' + escapeHtml(assistant.name) + '에게 말하기… (예: 내일 오후 3시 학부모 상담 잡아 줘)"></textarea>' +
          '<div class="composer-actions">' +
            '<button type="button" class="btn ghost small" id="make-task">🗂 업무 카드로 맡기기</button>' +
            '<button type="submit" class="btn primary small">보내기</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    list = container.querySelector('#chat-messages');
    textarea = container.querySelector('#chat-input');
    textarea.value = draft;
    renderMessages(true);

    container.querySelectorAll('[data-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft = btn.getAttribute('data-quick');
        textarea.value = draft;
        app.drafts[assistant.id] = draft;
        textarea.focus();
      });
    });

    textarea.addEventListener('input', () => {
      draft = textarea.value;
      app.drafts[assistant.id] = draft;
    });

    // PC: Enter 로 바로 전송, Shift+Enter 는 줄바꿈 (한글 조합 중 Enter 는 전송하지 않음)
    textarea.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      send(false);
    });

    container.querySelector('#chat-form').addEventListener('submit', (event) => {
      event.preventDefault();
      send(false);
    });
    container.querySelector('#make-task').addEventListener('click', () => send(true));

    list.addEventListener('click', async (event) => {
      const copyBtn = event.target.closest('[data-copy-msg]');
      if (copyBtn) {
        const id = copyBtn.getAttribute('data-copy-msg');
        const msg = messages().find((m) => String(m.id) === String(id));
        if (msg && msg.content) {
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(msg.content);
            } else {
              const helper = document.createElement('textarea');
              helper.value = msg.content;
              helper.style.position = 'fixed';
              helper.style.opacity = '0';
              document.body.appendChild(helper);
              helper.select();
              document.execCommand('copy');
              helper.remove();
            }
            const prev = copyBtn.textContent;
            copyBtn.textContent = '✓ 복사됨';
            setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = prev; }, 1400);
            app.toast('클립보드에 복사했어요!', 'success');
          } catch (_) {
            app.toast('복사하지 못했어요. 길게 눌러 복사해 주세요.', 'error');
          }
        }
        return;
      }
      const target = event.target.closest('[data-open-task]');
      if (target) {
        const task = (app.state.tasks || []).find((t) => String(t.id) === String(target.getAttribute('data-open-task')));
        if (task) app.openTaskDetail(task);
      }
    });

    scrollToBottom(true);
  }

  async function send(asTask) {
    const text = (textarea.value || '').trim();
    if (!text) {
      app.toast('보낼 내용을 적어 주세요.');
      return;
    }
    const button = container.querySelector(asTask ? '#make-task' : 'button[type="submit"]');
    if (button) button.disabled = true;
    try {
      const message = {
        id: uuid(),
        assistant_id: assistant.id,
        sender: 'user',
        content: text,
        task_id: null,
        created_at: new Date().toISOString(),
      };
      if (asTask) {
        const task = await app.createTask({
          assistant_id: assistant.id,
          title: text.split('\n')[0].slice(0, 80),
          description: text,
          status: '대기',
        });
        message.task_id = task.id;
      }
      await app.store.save('assistant_messages', message);
      const historySnapshot = messages().slice(-8).map((m) => ({
        sender: m.sender,
        content: m.content,
      }));
      draft = '';
      app.drafts[assistant.id] = '';
      textarea.value = '';
      // 방금 보낸 메시지가 목록 맨 아래에 보이도록 강제로 스크롤
      renderMessages(true);
      if (typeof app.store.invokeAiChat === 'function') {
        app.store.invokeAiChat({
          assistant_id: assistant.id,
          role: assistant.role || 'chief',
          assistant_name: assistant.name || '',
          message: text,
          history: historySnapshot,
        }).then((res) => {
          if (res && res.ok) renderMessages(true);
        });
      }
      textarea.focus();
      app.toast(asTask ? '업무 카드로 등록했어요.' : '메시지를 보냈어요.', 'success');
    } catch (err) {
      console.error(err);
      app.toast('저장하지 못했어요: ' + (err.message || '알 수 없는 오류'), 'error');
    } finally {
      if (button) button.disabled = false;
    }
  }

  return {
    mount(target) {
      container = target;
      render();
    },
    update() {
      if (!container) return;
      // 헤더 정보(이름/상태)가 바뀌었을 수 있어 최소 갱신
      const titleEl = container.querySelector('.chat-meta strong');
      if (titleEl && titleEl.textContent !== assistant.name) {
        titleEl.textContent = assistant.name;
      }
      renderMessages(false);
    },
    destroy() {
      container = null;
      list = null;
      textarea = null;
    },
  };
}
