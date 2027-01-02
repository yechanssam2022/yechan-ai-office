/**
 * 탭 4 — 비서실 톡
 *  · 방 4개: 총괄 (피클) · 글정리 · 학습지 · 4자 단톡방
 *  · 비서 방은 assistant_messages, 4자 단톡방은 room_messages(room='6f') 를 그대로 쓴다.
 */
import { escapeHtml, icon, hmLabel, chatTime, fullDateFromIso, kstKey, initialOf } from '../ui.js';

const AVATAR_PICKLE = './assets-v2/avatar-pickle.png';
const AVATAR_WRITE = './assets-v2/avatar-write.png';

export function talkRooms(state) {
  const assistants = state.assistants || [];
  const byRole = (role) => assistants.find((a) => a.role === role) || null;
  const chief = byRole('chief');
  const writing = byRole('writing');
  const worksheet = byRole('worksheet');
  return [
    {
      key: 'chief', kind: 'assistant', role: 'chief', title: '피클 · 총괄', sub: '총괄 중간 비서 · 피클',
      assistant: chief, color: '#7A4F14', bg: '#F7E3B9', icon: 'spark', img: AVATAR_PICKLE,
      placeholder: '피클 · 총괄에게 하고 싶은 말을 적어 주세요',
    },
    {
      key: 'writing', kind: 'assistant', role: 'writing', title: '글정리', sub: '글 다듬기 · 안내문',
      assistant: writing, color: '#6E5A3A', bg: '#F3EADB', icon: 'pen', img: AVATAR_WRITE,
      placeholder: '글정리에게 다듬을 문구를 적어 주세요',
    },
    {
      key: 'worksheet', kind: 'assistant', role: 'worksheet', title: '학습지', sub: '맞춤 활동지 구성',
      assistant: worksheet, color: '#C7586E', bg: '#FBE1E6', icon: 'doc',
      placeholder: '학습지에게 아이의 학년·어려운 부분을 적어 주세요',
    },
    {
      key: 'group', kind: 'group', role: '', title: '4자 단톡방', sub: '피클 · 느림표 · 클로드 · 지피티',
      assistant: null, color: '#C75A3B', bg: '#FCE2D8', icon: 'users',
      placeholder: '4자 단톡방에 안건을 남겨 보세요',
    },
  ];
}

const SPEAKER_COLORS = {
  '피클': { color: '#7A4F14', bg: '#F7E3B9', img: AVATAR_PICKLE },
  '느림표': { color: '#B07A16', bg: '#FFF1CC' },
  '클로드': { color: '#7357CC', bg: '#E7DFFB' },
  '지피티': { color: '#2A818C', bg: '#DFF3F4' },
};

function speakerStyle(name) {
  const clean = String(name || '').replace(/^@/, '').trim();
  const found = Object.keys(SPEAKER_COLORS).find((k) => clean.indexOf(k) >= 0);
  if (found) return SPEAKER_COLORS[found];
  return { color: '#7A6E5C', bg: '#F1EADF' };
}

/** 방 아바타 — 총괄=갈색 포메, 글정리=크림 포메(이미지), 나머지=아이콘 */
function roomAvatarHtml(room, big) {
  const cls = 'r-avatar' + (big ? ' big' : '') + (room.img ? ' img' : '');
  if (room.img) {
    return '<span class="' + cls + '"><img src="' + room.img + '" alt="' + escapeHtml(room.title) + '"></span>';
  }
  return '<span class="' + cls + '" style="background:' + room.bg + ';color:' + room.color + '">' + icon(room.icon) + '</span>';
}

/** 상대(비서) 메시지 아바타 */
function msgAvatarHtml(room) {
  if (room.img) return '<span class="m-avatar img"><img src="' + room.img + '" alt=""></span>';
  return '<span class="m-avatar" style="background:' + room.bg + ';color:' + room.color + '">' + icon(room.icon) + '</span>';
}

function formatContent(content) {
  return escapeHtml(content || '').replace(/\n/g, '<br>');
}

/** 대화 메시지 목록 HTML (날짜 구분선 포함) */
export function messagesHtml(state, room) {
  const msgs = (state.talk.messages && state.talk.messages[room.key]) || [];
  if (!state.talk.loaded || !state.talk.loaded[room.key]) {
    return '<div class="chat-empty"><b>대화를 불러오는 중…</b></div>';
  }
  if (!msgs.length) {
    const hint = room.kind === 'group'
      ? '보낸 메시지는 6F 4자 단톡방(room_messages)에 저장돼요. PC의 클로드·지피티 브리지가 켜져 있으면 그쪽 답장도 여기에 보여요.'
      : '보낸 메시지는 비서실 DB에 저장되고, 총괄 비서(피클)가 확인해 처리해요.';
    return '<div class="chat-empty">' + icon('chat') + '<b>아직 대화가 없어요</b><p>첫 메시지를 남겨 보세요.</p><small>' + escapeHtml(hint) + '</small></div>';
  }
  let html = '';
  let lastDay = '';
  msgs.forEach((m) => {
    const day = kstKey(m.created_at);
    if (day !== lastDay) {
      lastDay = day;
      html += '<div class="day-sep"><span>' + escapeHtml(fullDateFromIso(m.created_at)) + '</span></div>';
    }
    if (room.kind === 'group') {
      const own = m.role === 'owner' || m.speaker === '쌤작업실';
      if (own) {
        html += '<div class="msg-row mine">' +
          '<div class="m-col"><div class="m-bubble mine">' + formatContent(m.content) + '</div>' +
          '<span class="m-time">' + escapeHtml(hmLabel(m.created_at)) + '</span></div></div>';
      } else {
        const st = speakerStyle(m.speaker);
        const name = String(m.speaker || '비서').replace(/^@/, '');
        const av = st.img
          ? '<span class="m-avatar has-img"><img src="' + st.img + '" alt="' + escapeHtml(name) + '"></span>'
          : '<span class="m-avatar" style="background:' + st.bg + ';color:' + st.color + '">' + escapeHtml(initialOf(name)) + '</span>';
        html += '<div class="msg-row theirs">' + av +
          '<div class="m-col"><span class="m-name">' + escapeHtml(name) + '</span>' +
          '<div class="m-bubble">' + formatContent(m.content) + '</div>' +
          '<span class="m-time">' + escapeHtml(hmLabel(m.created_at)) + '</span></div></div>';
      }
      return;
    }
    const own = m.sender === 'user';
    if (own) {
      html += '<div class="msg-row mine' + (m.pending ? ' is-pending' : '') + '">' +
        '<div class="m-col"><div class="m-bubble mine">' + formatContent(m.content) + '</div>' +
        '<span class="m-time">' + escapeHtml(hmLabel(m.created_at)) + '</span></div></div>';
    } else {
      html += '<div class="msg-row theirs">' +
        msgAvatarHtml(room) +
        '<div class="m-col"><span class="m-name">' + escapeHtml(room.title) + '</span>' +
        '<div class="m-bubble">' + formatContent(m.content) + '</div>' +
        '<span class="m-time">' + escapeHtml(hmLabel(m.created_at)) + '</span></div></div>';
    }
  });
  if (state.talk.aiPending === room.key) {
    html += '<div class="msg-row theirs is-typing">' +
      msgAvatarHtml(room) +
      '<div class="m-col"><div class="m-bubble typing"><i></i><i></i><i></i><span>답장을 준비하고 있어요… (최대 1분 정도 걸릴 수 있어요)</span></div></div></div>';
  }
  return html;
}

function noticeHtml(state, room) {
  const n = state.talk.notice;
  if (!n || n.room !== room.key) return '';
  return '<div class="chat-notice ' + (n.kind === 'error' ? 'is-error' : '') + '">' + escapeHtml(n.text) + '</div>';
}

function chatPanelHtml(state, room) {
  if (!room) {
    return '<div class="chat-placeholder">' + icon('chat') + '<b>왼쪽에서 대화방을 골라 주세요</b><p>총괄(피클) · 글정리 · 학습지 · 4자 단톡방이 있어요.</p></div>';
  }
  const missing = room.kind === 'assistant' && !room.assistant;
  const msgs = messagesHtml(state, room);
  const draft = state.talk.draft || '';
  const sending = Boolean(state.talk.sending);

  let body;
  if (missing) {
    body = '<div class="chat-empty">' + icon('chat') +
      '<b>' + escapeHtml(room.title) + ' 채널이 아직 준비되지 않았어요</b>' +
      '<p>비서실에 ' + escapeHtml(room.title) + ' 비서가 등록되어 있지 않아요.</p>' +
      (room.key === 'chief'
        ? '<button type="button" class="add-btn mint" data-action="create-chief">총괄 비서 채널 만들기</button>'
        : '<small>비서 목록(assistants)에 역할이 등록되면 자동으로 열려요.</small>') +
      '</div>';
  } else {
    body = msgs;
  }

  return '<header class="chat-head">' +
      '<button type="button" class="chat-back" data-action="close-room" aria-label="방 목록으로">' + icon('chev-left') + '</button>' +
      roomAvatarHtml(room, true) +
      '<div class="chat-meta"><b>' + escapeHtml(room.title) + '</b><span>' + escapeHtml(room.sub) + '</span></div>' +
      '<button type="button" class="chat-refresh" data-action="reload-room" aria-label="이 대화 새로고침" title="새로고침">' + icon('refresh') + '</button>' +
    '</header>' +
    '<div class="chat-messages" id="talk-messages">' + body + '</div>' +
    noticeHtml(state, room) +
    (missing ? '' :
      '<form class="chat-composer" data-form="talk" autocomplete="off">' +
        '<textarea id="talk-input" rows="1" maxlength="2000" placeholder="' + escapeHtml(room.placeholder) + '"' + (sending ? ' disabled' : '') + '>' + escapeHtml(draft) + '</textarea>' +
        '<button type="submit" class="send-btn" id="talk-send" aria-label="보내기" title="보내기"' + (sending ? ' disabled' : '') + '>' + icon('send') + '</button>' +
      '</form>');
}

export function renderTalk(state) {
  const rooms = talkRooms(state);
  const activeKey = state.talk.activeRoom;
  const active = rooms.find((r) => r.key === activeKey) || null;

  const listHtml = rooms.map((room) => {
    const preview = state.talk.previews ? state.talk.previews[room.key] : null;
    let previewText = room.sub;
    let previewTime = '';
    if (room.kind === 'assistant' && !room.assistant) {
      previewText = '채널 준비 전';
    } else if (preview) {
      previewText = preview.text || room.sub;
      previewTime = chatTime(preview.created_at);
    }
    return '<li><button type="button" class="room-item' + (room.key === activeKey ? ' is-active' : '') + '" data-action="open-room" data-room="' + room.key + '">' +
      roomAvatarHtml(room, false) +
      '<span class="r-body">' +
        '<span class="r-top"><b>' + escapeHtml(room.title) + '</b><i>' + escapeHtml(previewTime) + '</i></span>' +
        '<span class="r-sub">' + escapeHtml(previewText) + '</span>' +
      '</span>' +
    '</button></li>';
  }).join('');

  return '<div class="page talk-page">' +
    '<div class="talk-wrap' + (active ? ' is-chat' : '') + '">' +
      '<aside class="room-pane">' +
        '<div class="room-pane-head"><h2>비서실 톡</h2><p>하고 싶은 말을 방을 골라 남겨 보세요.</p></div>' +
        '<ul class="room-list" id="room-list">' + listHtml + '</ul>' +
      '</aside>' +
      '<section class="chat-panel' + (active ? ' has-room' : '') + '" data-room="' + (active ? active.key : '') + '">' +
        chatPanelHtml(state, active) +
      '</section>' +
    '</div>' +
  '</div>';
}

export { icon as talkIcon };
