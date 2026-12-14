/**
 * 6F 회의실 — 한 번 묻고 네 관점 비교 → 대표 채택 → 역할 분담
 *               + 💬 4자 단톡방(카카오톡 스타일 통합 채팅창, 기본 탭)
 */
import { escapeHtml, toast } from '../lib/ui.js';
import { listRoom, sendRoom } from '../lib/room-chat.js';
import { PERSONAS, personaOf, askFour, buildAssignments, newSessionId, meetingMinutes } from '../lib/agenda.js';
import { createMeetingChat, ensureMeetingChatStyle } from './meeting-chat.js';

export function createMeetingView(app) {
  ensureMeetingChatStyle();
  const el = document.createElement('div');
  el.className = 'meeting-view mc-mode';
  const state = {
    tab: 'chat',            // 기본 탭은 💬 4자 단톡방
    question: '',
    sessionId: null,
    status: 'idle',
    answers: [],
    adopted: null,
    assignments: [],
    rows: [],
    loading: true,
    error: '',
  };
  let timer = null;
  let chat = null;

  function token() { return app.token ? app.token() : ''; }

  function tabsHtml() {
    const tab = (id, label) => '<button type="button" class="meeting-tab' + (state.tab === id ? ' active' : '')
      + '" data-meeting-tab="' + id + '" role="tab" aria-selected="' + (state.tab === id ? 'true' : 'false') + '">' + label + '</button>';
    return '<div class="meeting-switch" role="tablist" aria-label="6F 회의실 화면">'
      + tab('chat', '💬 4자 단톡방') + tab('compare', '🧭 4자 비교') + '</div>';
  }

  function compareHtml() {
    return '<div class="meeting-hero">' +
        '<div><span class="cafe-eyebrow">6F · MEETING · FOUR MINDS</span><h2>🧭 4자 비교 &amp; 채택 회의실</h2>' +
        '<p>안건을 한 번 던지면 <b>피클 · 느림표 · 클로드 · 지피티</b>가 각자의 관점으로 답해요. 마음에 드는 안을 채택하면 역할이 나뉘어 실행으로 이어집니다.</p>' +
        '<p class="meeting-time-info">⏰ <b>정기 회의: 매일 07:00</b> (정기 브리핑 07:30) · 언제든 <b>수시 호출</b> 가능</p></div>' +
        '<div class="meeting-participants">' + PERSONAS.map((p) =>
          '<span class="participant" style="--p:' + p.color + '"><i>' + p.emoji + '</i>' + p.name + '</span>').join('') + '</div>' +
      '</div>' +
      '<form class="meeting-ask" data-meeting-form>' +
        '<textarea name="question" rows="2" maxlength="600" placeholder="예: 새 학습지 위계 짜줘 / 이번 주 콘텐츠 계획 세워 줘">' + escapeHtml(state.question) + '</textarea>' +
        '<button type="submit" class="btn primary" ' + (state.status === 'asking' ? 'disabled' : '') + '>' + (state.status === 'asking' ? '네 관점 정리 중…' : '🙋 4자에게 묻기') + '</button>' +
      '</form>' +
      (state.error ? '<p class="meeting-error">' + escapeHtml(state.error) + '</p>' : '') +
      answersHtml() +
      timelineHtml();
  }

  function answersHtml() {
    if (state.status === 'idle') return '';
    const cards = state.answers.length ? state.answers : PERSONAS.map((persona) => ({ persona, text: '', source: 'pending' }));
    const adoptedId = state.adopted ? state.adopted.persona.id : null;
    return '<div class="answer-grid">' + cards.map((answer) => {
      const p = answer.persona;
      const pending = !answer.text;
      const adopted = adoptedId === p.id;
      return '<div class="answer-card' + (adopted ? ' adopted' : '') + '" style="--p:' + p.color + '">' +
        '<header><span class="answer-emoji">' + p.emoji + '</span><div><strong>' + p.name + '</strong><small>' + escapeHtml(p.lens) + '</small></div>' +
          (answer.source === 'ai' ? '<em class="answer-src ai">AI</em>' : answer.source === 'draft' ? '<em class="answer-src draft">초안</em>' : '') + '</header>' +
        '<div class="answer-text">' + (pending ? '<span class="answer-loading">생각 중…</span>' : escapeHtml(answer.text).replace(/\n/g, '<br>')) + '</div>' +
        (pending ? '' : '<button type="button" class="btn ' + (adopted ? 'ghost' : 'primary') + ' small answer-adopt" data-adopt="' + p.id + '"' + (state.adopted ? ' disabled' : '') + '>' + (adopted ? '✅ 채택됨' : '✅ 이 안으로 채택 & 회의 시작') + '</button>') +
      '</div>';
    }).join('') + '</div>' +
      (state.adopted ? '<div class="adopt-banner">✅ 대표님 채택 완료 → 6층 합동 회의 시작<br><b>' + state.adopted.persona.emoji + ' ' + state.adopted.persona.name + ' 안</b>으로 진행합니다.</div>' + assignmentsHtml() : '') +
      (state.answers.some((a) => a.text) ? '<div class="meeting-tools"><button type="button" class="btn ghost small" data-minutes>📝 회의록 복사</button><button type="button" class="btn ghost small" data-reset-ask>다시 묻기</button></div>' : '');
  }

  function assignmentsHtml() {
    if (!state.assignments.length) return '';
    return '<div class="assign-grid">' + state.assignments.map((a) =>
      '<div class="assign-card" style="--p:' + a.color + '">' +
        '<header><span>' + a.emoji + '</span><strong>[' + a.owner + ' 담당]</strong></header>' +
        '<p>' + escapeHtml(a.title) + '</p>' +
        '<ol>' + a.steps.map((s) => '<li>' + escapeHtml(s) + '</li>').join('') + '</ol>' +
      '</div>').join('') + '</div>';
  }

  function timelineHtml() {
    if (state.loading) return '<div class="cafe-empty">회의록을 불러오는 중이에요…</div>';
    const rows = state.rows || [];
    if (!rows.length) return '<div class="room-empty">아직 회의 기록이 없어요. 위에 안건을 던져 보세요.</div>';
    return '<div class="meeting-timeline"><h3>📜 회의 타임라인</h3>' + rows.slice(-60).map((row) => {
      const kind = row.kind || 'message';
      if (kind === 'adopt') {
        return '<div class="tl-row tl-adopt"><span>✅</span><p>' + escapeHtml(row.content) + '</p></div>';
      }
      if (kind === 'assignment') {
        return '<div class="tl-row tl-assign"><span>' + escapeHtml((row.speaker || '').slice(0, 2)) + '</span><p>' + escapeHtml(row.content).replace(/\n/g, '<br>') + '</p></div>';
      }
      if (kind === 'answer') {
        return '<div class="tl-row tl-answer"><span>' + escapeHtml((row.speaker || '?').slice(0, 3)) + '</span><p>' + escapeHtml(row.content).replace(/\n/g, '<br>') + '</p></div>';
      }
      if (kind === 'question') {
        return '<div class="tl-row tl-question"><span>🙋</span><p><b>안건</b> · ' + escapeHtml(row.content) + '</p></div>';
      }
      return '<div class="tl-row"><span>' + escapeHtml((row.speaker || '?').slice(0, 3)) + '</span><p>' + escapeHtml(row.content).replace(/\n/g, '<br>') + '</p></div>';
    }).join('') + '</div>';
  }

  /* ── 탭 셸 · 본문 ─────────────────────────────────────────── */

  function renderSwitch() {
    const active = state.tab;
    el.classList.toggle('mc-mode', active === 'chat');
    el.querySelectorAll('[data-meeting-tab]').forEach((btn) => {
      const on = btn.getAttribute('data-meeting-tab') === active;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function renderBody() {
    const host = el.querySelector('.meeting-tab-host');
    if (!host) return;
    if (state.tab === 'chat') {
      if (!chat) chat = createMeetingChat(app);
      if (chat.el.parentNode !== host) chat.mount(host);
      return;
    }
    if (chat) { chat.destroy(); chat = null; }
    host.innerHTML = compareHtml();
    bind(host);
  }

  function setTab(tab) {
    if (state.tab === tab) return;
    if (chat) { chat.destroy(); chat = null; }
    state.tab = tab;
    renderSwitch();
    renderBody();
    if (tab === 'compare') load();
    else if (chat) chat.focusInput();
  }

  function render() {
    if (!el.querySelector('.meeting-switch')) {
      el.innerHTML = tabsHtml() + '<div class="meeting-tab-host"></div>';
      el.querySelectorAll('[data-meeting-tab]').forEach((btn) => {
        btn.addEventListener('click', () => setTab(btn.getAttribute('data-meeting-tab')));
      });
    }
    renderSwitch();
    renderBody();
  }

  function bind(root) {
    const form = root.querySelector('[data-meeting-form]');
    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const value = form.querySelector('textarea').value.trim();
        if (!value) { toast('안건을 적어 주세요.'); return; }
        ask(value);
      });
    }
    root.querySelectorAll('[data-adopt]').forEach((btn) => {
      btn.addEventListener('click', () => adopt(btn.getAttribute('data-adopt')));
    });
    const minutes = root.querySelector('[data-minutes]');
    if (minutes) {
      minutes.addEventListener('click', async () => {
        const text = meetingMinutes(state.question, state.answers, state.adopted, state.assignments);
        try {
          await navigator.clipboard.writeText(text);
          toast('회의록을 복사했어요.', 'success');
        } catch (err) {
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          toast('회의록을 복사했어요.', 'success');
        }
      });
    }
    const reset = root.querySelector('[data-reset-ask]');
    if (reset) {
      reset.addEventListener('click', () => {
        state.status = 'idle';
        state.answers = [];
        state.adopted = null;
        state.assignments = [];
        state.sessionId = null;
        render();
      });
    }
  }

  async function ask(question) {
    const sessionId = newSessionId();
    state.question = question;
    state.sessionId = sessionId;
    state.status = 'asking';
    state.error = '';
    state.adopted = null;
    state.assignments = [];
    state.answers = PERSONAS.map((persona) => ({ persona, text: '', source: 'pending' }));
    render();
    await sendRoom('6f', { speaker: '쌤작업실', role: 'owner', kind: 'question', content: question, sessionId }, { token: token() });
    const answers = await askFour(app, question, {
      history: (state.rows || []).slice(-4).map((r) => ({ sender: r.speaker === '쌤작업실' ? 'user' : 'assistant', content: r.content })),
      onAnswer: (answer, index) => {
        state.answers[index] = answer;
        render();
      },
    });
    state.answers = answers;
    state.status = 'ready';
    state.error = answers.every((a) => a.source !== 'ai') && app.isOwner && app.isOwner()
      ? 'AI 연결이 없어 역할별 초안으로 보여 드려요. PC 브리지나 ai-chat을 연결하면 실제 답변으로 바뀝니다.'
      : '';
    for (let i = 0; i < answers.length; i += 1) {
      if (!answers[i].text) continue;
      await sendRoom('6f', {
        speaker: '@' + answers[i].persona.name,
        role: answers[i].persona.id,
        kind: 'answer',
        content: answers[i].text,
        sessionId,
      }, { token: token() });
    }
    await load();
    render();
  }

  async function adopt(personaId) {
    if (state.adopted) return;
    const answer = state.answers.find((a) => a.persona.id === personaId);
    if (!answer || !answer.text) return;
    state.adopted = answer;
    state.assignments = buildAssignments(answer, state.question);
    render();
    await sendRoom('6f', {
      speaker: '쌤작업실', role: 'owner', kind: 'adopt',
      content: '대표님 채택 완료 → 6층 합동 회의 시작 · ' + answer.persona.emoji + ' ' + answer.persona.name + ' 안',
      sessionId: state.sessionId,
    }, { token: token() });
    for (let i = 0; i < state.assignments.length; i += 1) {
      const a = state.assignments[i];
      await sendRoom('6f', {
        speaker: '@' + a.owner, role: a.key, kind: 'assignment',
        content: '[' + a.owner + ' 담당] ' + a.title + '\n' + a.steps.map((s, k) => (k + 1) + ') ' + s).join('\n'),
        sessionId: state.sessionId,
      }, { token: token() });
    }
    const taskResult = await app.registerAdoptedTask(state.question, answer, state.assignments);
    await load();
    render();
    const banner = el.querySelector('.adopt-banner');
    if (banner && banner.scrollIntoView) banner.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (taskResult && taskResult.ok) toast('할 일로도 등록했어요: ' + taskResult.title, 'success');
  }

  async function load() {
    const res = await listRoom('6f', { token: token() });
    state.rows = res.rows || [];
    state.loading = false;
    if (state.tab === 'compare') render();
  }

  return {
    mount(root) {
      root.appendChild(el);
      render();
      load();
      timer = setInterval(() => {
        if (state.tab !== 'compare') return;
        if (document.visibilityState === 'visible') load();
      }, 8000);
    },
    update() {
      if (state.tab === 'chat') {
        if (chat) chat.refresh(false);
        return;
      }
      render();
    },
    destroy() {
      if (timer) clearInterval(timer);
      if (chat) chat.destroy();
      chat = null;
      el.remove();
    },
    refresh() {
      if (state.tab === 'chat' && chat) return chat.refresh(true);
      return load();
    },
  };
}
