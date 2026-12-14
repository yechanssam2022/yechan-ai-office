/**
 * 3F 뮤즈 · 4F 클로드 · 5F 지피티 — 전용실 대화 화면
 * ------------------------------------------------------------
 *  · 각 방의 담당자와 대화를 남기고, PC의 Claude/Codex 브리지가 새 메시지에 답합니다.
 *  · 3F는 인스타(@setstudioo)·스레드·릴스 콘텐츠 기획과 SNS 성장을 맡습니다.
 */
import { escapeHtml, toast } from '../lib/ui.js';
import { listRoom, sendRoom, lastBridgeTime } from '../lib/room-chat.js';
import { personaOf } from '../lib/agenda.js';

const ROOMS = {
  3: {
    key: '3f', persona: 'muse', title: '🐢 3F 느림표 전용실', sub: '인스타·스레드·릴스 콘텐츠 & SNS 성장',
    desc: '인스타그램 @setstudioo · 스레드 · 릴스 기획과 성장을 전담하는 느림표(뮤즈)의 전용실이에요. 아이디어를 던지면 콘텐츠 구성·카피·업로드 순서로 정리해 드려요.',
    prompts: ['이번 주 릴스 3편 기획해 줘', '스레드에 올릴 짧은 글 5개', '인스타 프로필·하이라이트 정리', '다음 주 콘텐츠 캘린더 짜 줘'],
    placeholder: '예: 받아쓰기 학습지 홍보 릴스 기획해 줘',
    bridge: '느림표 브리지(rooms/3f-muse/ 또는 bridge/)를 통해 인스타·스레드 기획을 주고받아요.',
  },
  4: {
    key: '4f', persona: 'claude', title: '🛠 4F 클로드 전용실', sub: '개발 · 분석 · Claude Code 브리지',
    desc: '구조·검증·자동화를 맡는 방이에요. PC에서 bridge/claude-bridge.mjs를 켜면 Claude Code(Pro 구독)가 이 방의 메시지를 읽고 답합니다.',
    prompts: ['비서실 코드 점검 항목 정리해 줘', '이 기능 테스트 목록 만들어 줘', '오류 원인 후보 5개 뽑아 줘', '배포 전 체크리스트 만들어 줘'],
    placeholder: '예: 엘리베이터 이동 로직 점검해 줘',
    bridge: 'PC에서 node bridge/claude-bridge.mjs 를 켜 두면 새 메시지에 자동으로 답해요.',
  },
  5: {
    key: '5f', persona: 'gpt', title: '✨ 5F 지피티 전용실', sub: 'ChatGPT · Codex 전용실',
    desc: '자료조사·비교·자동화를 맡는 방이에요. PC에서 bridge/codex-bridge.mjs를 켜면 Codex가 이 방의 메시지를 읽고 답합니다.',
    prompts: ['이 주제 참고자료 5개 찾아 줘', '두 안을 비교표로 정리해 줘', '반복 업무 자동화 후보 뽑아 줘', '회의 안건 초안 정리해 줘'],
    placeholder: '예: 학습지 위계 참고자료 비교해 줘',
    bridge: 'PC에서 node bridge/codex-bridge.mjs 를 켜 두면 새 메시지에 자동으로 답해요.',
  },
};

export function createRoomView(app, floorNum) {
  const conf = ROOMS[floorNum] || ROOMS[3];
  const persona = personaOf(conf.persona);
  const el = document.createElement('div');
  el.className = 'room-view';
  let state = { loading: true, rows: [] };
  let timer = null;

  function token() { return app.token ? app.token() : ''; }

  function bridgeLabel() {
    const at = lastBridgeTime(state.rows);
    if (!at) return conf.bridge;
    const diff = Date.now() - new Date(at).getTime();
    if (Number.isNaN(diff)) return conf.bridge;
    if (diff < 120000) return '🟢 브리지 방금 응답';
    if (diff < 3600000) return '🟢 브리지 ' + Math.floor(diff / 60000) + '분 전 응답';
    return '🟡 브리지 ' + Math.floor(diff / 3600000) + '시간 전 응답 · PC가 꺼져 있으면 Gemini 초안으로 대신해요';
  }

  function render() {
    el.innerHTML =
      '<div class="room-hero" style="--persona:' + persona.color + '">' +
        '<span class="room-emoji">' + persona.emoji + '</span>' +
        '<div><h2>' + escapeHtml(conf.title) + '</h2><p class="room-sub">' + escapeHtml(conf.sub) + '</p>' +
        '<p class="room-desc">' + escapeHtml(conf.desc) + '</p></div>' +
      '</div>' +
      (floorNum === 3 ? museBoardHtml() : '') +
      '<div class="room-chips">' + conf.prompts.map((p) => '<button type="button" class="room-chip" data-prompt="' + escapeHtml(p) + '">' + escapeHtml(p) + '</button>').join('') + '</div>' +
      '<div class="room-feed" id="room-feed">' + feedHtml() + '</div>' +
      '<form class="room-composer" data-room-form>' +
        '<textarea name="content" rows="2" maxlength="2000" placeholder="' + escapeHtml(conf.placeholder) + '"></textarea>' +
        '<button type="submit" class="btn primary">보내기</button>' +
      '</form>' +
      '<p class="bridge-note">' + escapeHtml(bridgeLabel()) + '</p>';
    bind();
    scrollFeed();
  }

  function museBoardHtml() {
    const topics = (app.state && app.state.blog_topic_recommendations) || [];
    if (!topics.length) return '';
    return '<div class="muse-board"><strong>🎨 뮤즈 기획 보드</strong><ul>' + topics.slice(0, 4).map((t) =>
      '<li><span>' + escapeHtml(t.topic_title || '') + '</span><em>' + escapeHtml(t.status || 'suggested') + '</em></li>').join('') + '</ul></div>';
  }

  function feedHtml() {
    if (state.loading) return '<div class="cafe-empty">대화를 불러오는 중이에요…</div>';
    const rows = state.rows || [];
    if (!rows.length) {
      return '<div class="room-empty">' + persona.emoji + ' <b>' + persona.name + '</b>에게 첫 메시지를 보내 보세요.<br><small>' + escapeHtml(conf.sub) + '</small></div>';
    }
    return rows.slice(-80).map((row) => {
      const mine = row.speaker === '쌤작업실';
      const isBridge = /bridge/i.test(row.role || '');
      return '<div class="room-msg' + (mine ? ' mine' : '') + '">' +
        '<span class="room-msg-who">' + escapeHtml(row.speaker || '쌤작업실') + (isBridge ? ' · 브리지' : '') + '</span>' +
        '<div class="room-msg-body">' + escapeHtml(row.content || '').replace(/\n/g, '<br>') + '</div>' +
        '<time>' + escapeHtml(shortTime(row.created_at)) + '</time></div>';
    }).join('');
  }

  function shortTime(value) {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function scrollFeed() {
    const feed = el.querySelector('#room-feed');
    if (feed) feed.scrollTop = feed.scrollHeight;
  }

  async function send(text) {
    const content = String(text || '').trim();
    if (!content) return;
    const res = await sendRoom(conf.key, { speaker: '쌤작업실', role: 'owner', kind: 'message', content }, { token: token() });
    if (!res.ok) { toast(res.error || '보내지 못했어요.', 'error'); return; }
    await load(true);
  }

  function bind() {
    const form = el.querySelector('[data-room-form]');
    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const input = form.querySelector('textarea');
        const value = input ? input.value : '';
        if (input) input.value = '';
        send(value);
      });
      form.querySelector('textarea').addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
          event.preventDefault();
          const value = event.target.value;
          event.target.value = '';
          send(value);
        }
      });
    }
    el.querySelectorAll('[data-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => send(btn.getAttribute('data-prompt')));
    });
  }

  async function load(scroll) {
    const res = await listRoom(conf.key, { token: token() });
    state = { loading: false, rows: res.rows || [], missing: !!res.missing };
    render();
    if (scroll) scrollFeed();
  }

  return {
    mount(root) {
      root.appendChild(el);
      render();
      load(true);
      timer = setInterval(() => {
        if (document.visibilityState === 'visible') load(false);
      }, 7000);
    },
    update() { render(); },
    destroy() {
      if (timer) clearInterval(timer);
      el.remove();
    },
    refresh() { return load(true); },
  };
}
