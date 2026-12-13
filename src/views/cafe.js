/**
 * 1F 카페 — 누구나 입장하는 공개 공간
 * ------------------------------------------------------------
 *  · 방명록(공개 읽기·쓰기) · 📚 자료신청방(제출만) · 내 3D 아바타
 *  · 비로그인 방문객도 3D 카페를 거닐고, 방명록과 자료신청을 남길 수 있습니다.
 */
import { escapeHtml, toast } from '../lib/ui.js';
import { listGuestbook, addGuestbook, addMaterialRequest } from '../lib/cafe-data.js';

export const AVATAR_KINDS = [
  { id: 'bear', label: '곰돌이', color: '#f6cf82' },
  { id: 'bunny', label: '토끼', color: '#c9bce8' },
  { id: 'cat', label: '고양이', color: '#f6c3a4' },
  { id: 'fox', label: '여우', color: '#f0b083' },
  { id: 'duck', label: '오리', color: '#f8e19a' },
  { id: 'sprout', label: '새싹', color: '#a9d6c4' },
];

export const AVATAR_COLORS = ['#f6cf82', '#a9d6c4', '#c9bce8', '#f0b4c4', '#f6c3a4', '#b9d7ee'];

function kindLabel(id) {
  const kind = AVATAR_KINDS.find((k) => k.id === id);
  return kind ? kind.label : '곰돌이';
}

function relTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return '방금';
  if (diff < 3600000) return Math.floor(diff / 60000) + '분 전';
  if (diff < 86400000) return Math.floor(diff / 3600000) + '시간 전';
  return (d.getMonth() + 1) + '/' + d.getDate();
}

export function createCafeView(app) {
  let tab = app.cafeTab || 'guestbook';
  let guestbook = { loading: true, rows: [] };
  let submitted = null;
  let lastNotesCount = -1;
  const el = document.createElement('div');
  el.className = 'cafe-view';

  function render() {
    const avatar = app.draftAvatar || app.avatar || null;
    const rows = guestbook.rows || [];
    el.innerHTML =
      '<div class="cafe-hero">' +
        '<div class="cafe-hero-text">' +
          '<span class="cafe-eyebrow">1F · CAFE · OPEN</span>' +
          '<h2>☕ 카페 &amp; 📚 자료신청방</h2>' +
          '<p>누구나 들어와 구경하고, 방명록과 학습지 신청을 남길 수 있어요. 3D 아바타로 걷고, 의자에 앉고, 커피를 들고, 거울로 꾸며 보세요.</p>' +
        '</div>' +
        '<button type="button" class="btn ghost small" data-copy-cafe>🔗 1층 카페 링크 복사</button>' +
      '</div>' +
      '<nav class="cafe-tabs" aria-label="카페 메뉴">' +
        '<button type="button" class="cafe-tab' + (tab === 'guestbook' ? ' active' : '') + '" data-cafe-tab="guestbook">🖊 방명록 <b>' + rows.length + '</b></button>' +
        '<button type="button" class="cafe-tab' + (tab === 'request' ? ' active' : '') + '" data-cafe-tab="request">📚 자료신청</button>' +
        '<button type="button" class="cafe-tab' + (tab === 'avatar' ? ' active' : '') + '" data-cafe-tab="avatar">🙂 내 아바타</button>' +
      '</nav>' +
      '<div class="cafe-body">' + bodyHtml(avatar) + '</div>' +
      (app.isOwner && app.isOwner() ? '<button type="button" class="cafe-admin-link" data-open-requests>📥 카페 자료신청 관리 (2F 학습지 비서) →</button>' : '');
    bind();
  }

  function bodyHtml(avatar) {
    if (tab === 'guestbook') {
      const list = guestbook.rows || [];
      return '' +
        '<form class="cafe-form" data-guest-form>' +
          '<div class="cafe-form-row"><label class="field"><span>이름</span><input name="name" maxlength="24" placeholder="예: 김○○" required></label>' +
          '<label class="field"><span>한마디</span><input name="message" maxlength="200" placeholder="예: 아이가 학습지를 좋아해요!" required></label></div>' +
          '<button type="submit" class="btn primary">✍️ 방명록 남기기</button>' +
        '</form>' +
        '<div class="cafe-note">' + (guestbook.loading ? '방명록을 불러오는 중이에요…' : (guestbook.missing ? '방명록 장부를 준비 중이에요. 지금 남긴 글은 이 기기에 먼저 보관됩니다.' : '남긴 글은 누구나 볼 수 있어요. 개인정보(연락처·주소)는 적지 마세요.')) + '</div>' +
        (list.length
          ? '<ul class="guest-list">' + list.slice(0, 30).map((row) =>
              '<li class="guest-item"><span class="guest-dot" style="background:' + escapeHtml(AVATAR_COLORS[Math.abs(String(row.name || '').length) % AVATAR_COLORS.length]) + '"></span>' +
              '<div><strong>' + escapeHtml(row.name || '손님') + '</strong>' +
              '<p>' + escapeHtml(row.message || '') + '</p></div>' +
              '<time>' + escapeHtml(relTime(row.created_at)) + '</time></li>'
            ).join('') + '</ul>'
          : '<div class="cafe-empty">아직 방명록이 비어 있어요. 첫 글을 남겨 주세요 ☕</div>');
    }
    if (tab === 'request') {
      if (submitted) {
        return '<div class="cafe-success"><div class="cafe-success-icon">✅</div>' +
          '<h3>자료신청이 접수되었어요</h3>' +
          '<p><b>' + escapeHtml(submitted.topic) + '</b></p>' +
          '<p class="cafe-success-note">' + (submitted.local
            ? '지금은 접수함 연결 전이라 이 기기에 보관했어요. 선생님이 확인하면 제작을 시작해요.'
            : '학습지 비서가 확인하고 제작을 시작해요. 2F 학습지 비서의 「카페 자료신청 관리」에 표시됩니다.') + '</p>' +
          '<button type="button" class="btn ghost" data-reset-request>다른 자료 신청하기</button></div>';
      }
      return '' +
        '<div class="cafe-booth">' +
          '<div class="cafe-booth-head"><span class="cafe-booth-icon">📚</span><div><strong>자료신청방</strong><p>학습지 · 활동지를 신청하면 학습지 비서가 제작을 맡아요.</p></div></div>' +
        '</div>' +
        '<form class="cafe-form" data-request-form>' +
          '<div class="cafe-form-row">' +
            '<label class="field"><span>이름 / 닉네임 *</span><input name="name" maxlength="30" placeholder="예: 이○○ 엄마" required></label>' +
            '<label class="field"><span>아이 나이 · 학년</span><input name="childAge" maxlength="30" placeholder="예: 8살, 초2"></label>' +
          '</div>' +
          '<label class="field"><span>아이 특성 (선택)</span><input name="childNote" maxlength="200" placeholder="예: 받아쓰기를 어려워해요 / 글씨가 느려요"></label>' +
          '<label class="field"><span>원하는 학습지 주제 *</span><input name="topic" maxlength="120" placeholder="예: 받아쓰기 연습, 두 자리 덧셈" required></label>' +
          '<label class="field"><span>설명 (선택)</span><textarea name="detail" rows="3" maxlength="1200" placeholder="원하는 구성·분량·아이 수준을 적어 주세요"></textarea></label>' +
          '<label class="field"><span>받을 연락처 / 이메일 (선택)</span><input name="contact" maxlength="80" placeholder="예: 010-0000-0000 · a@b.com"></label>' +
          '<p class="cafe-privacy">연락처는 자료 전달에만 쓰고, 이 화면에 공개되지 않아요. 열람은 선생님(예찬쌤)만 합니다.</p>' +
          '<button type="submit" class="btn primary">📚 자료신청 제출하기</button>' +
        '</form>';
    }
    // 내 아바타
    const current = avatar || { name: '', kind: 'bear', color: '#f6cf82' };
    return '' +
      '<div class="avatar-card">' +
        '<div class="avatar-preview"><span class="avatar-preview-face" data-avatar-preview>' + (current.kind === 'duck' ? '🦆' : current.kind === 'sprout' ? '🌱' : current.kind === 'bunny' ? '🐰' : current.kind === 'cat' ? '🐱' : current.kind === 'fox' ? '🦊' : '🐻') + '</span>' +
        '<strong>' + escapeHtml(current.name || '이름을 정해 주세요') + '</strong><small>' + escapeHtml(kindLabel(current.kind)) + '</small></div>' +
        '<div class="avatar-fields">' +
          '<label class="field"><span>닉네임</span><input name="avatar-name" maxlength="14" value="' + escapeHtml(current.name || '') + '" placeholder="예: 달붕이"></label>' +
          '<div class="field"><span>캐릭터</span><div class="avatar-kind-row">' + AVATAR_KINDS.map((k) =>
            '<button type="button" class="avatar-kind' + (k.id === current.kind ? ' active' : '') + '" data-kind="' + k.id + '">' + (k.id === 'duck' ? '🦆' : k.id === 'sprout' ? '🌱' : k.id === 'bunny' ? '🐰' : k.id === 'cat' ? '🐱' : k.id === 'fox' ? '🦊' : '🐻') + '<span>' + k.label + '</span></button>').join('') + '</div></div>' +
          '<div class="field"><span>색</span><div class="avatar-color-row">' + AVATAR_COLORS.map((c) =>
            '<button type="button" class="avatar-color' + (c === current.color ? ' active' : '') + '" data-color="' + c + '" style="background:' + c + '"></button>').join('') + '</div></div>' +
          '<div class="avatar-actions"><button type="button" class="btn primary" data-save-avatar>입장 / 저장</button>' +
          '<button type="button" class="btn ghost" data-leave-avatar>아바타 숨기기</button></div>' +
          '<div class="avatar-actions avatar-play"><button type="button" class="btn ghost" data-coffee>☕ 커피 한 잔</button>' +
          '<button type="button" class="btn ghost" data-mirror>👒 거울로 꾸미기</button>' +
          '<button type="button" class="btn ghost" data-quiz>🎯 오늘의 퀴즈</button></div>' +
        '</div>' +
      '</div>' +
      '<div class="avatar-say"><label class="field"><span>한마디 말풍선</span><input id="cafe-say" maxlength="40" placeholder="예: 안녕하세요!"></label>' +
      '<button type="button" class="btn ghost" data-say>💬 말하기</button></div>' +
      '<p class="cafe-note">바닥을 클릭하면 걸어가요. 빈 의자·소파를 누르면 앉고, 바를 누르면 커피를 들 수 있어요. 아치 거울·키오스크·낮잠 고양이도 눌러 보세요. PC는 방향키/WASD, 폰은 왼쪽 아래 조이스틱을 써요.</p>';
  }

  function bind() {
    el.querySelectorAll('[data-cafe-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tab = btn.getAttribute('data-cafe-tab');
        app.cafeTab = tab;
        render();
      });
    });
    const copy = el.querySelector('[data-copy-cafe]');
    if (copy) copy.addEventListener('click', () => app.copyCafeLink && app.copyCafeLink());
    const admin = el.querySelector('[data-open-requests]');
    if (admin) admin.addEventListener('click', () => app.openRequests && app.openRequests());

    const guestForm = el.querySelector('[data-guest-form]');
    if (guestForm) {
      guestForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const data = new FormData(guestForm);
        const name = String(data.get('name') || '').trim();
        const message = String(data.get('message') || '').trim();
        if (!name || !message) {
          toast('이름과 한마디를 모두 적어 주세요.', 'error');
          return;
        }
        const btn = guestForm.querySelector('button[type="submit"]');
        if (btn) { btn.disabled = true; btn.textContent = '남기는 중…'; }
        const res = await addGuestbook({ name, message });
        if (!res.ok) {
          toast(res.error || '방명록을 남기지 못했어요.', 'error');
          if (btn) { btn.disabled = false; btn.textContent = '✍️ 방명록 남기기'; }
          return;
        }
        toast(res.local ? '방명록을 남겼어요 (이 기기에 먼저 보관).' : '방명록을 남겼어요!', 'success');
        await load();
      });
    }

    const reqForm = el.querySelector('[data-request-form]');
    if (reqForm) {
      reqForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const data = new FormData(reqForm);
        const payload = {
          name: String(data.get('name') || '').trim(),
          childAge: String(data.get('childAge') || '').trim(),
          childNote: String(data.get('childNote') || '').trim(),
          topic: String(data.get('topic') || '').trim(),
          detail: String(data.get('detail') || '').trim(),
          contact: String(data.get('contact') || '').trim(),
        };
        if (!payload.name || !payload.topic) {
          toast('이름과 원하는 학습지 주제를 적어 주세요.', 'error');
          return;
        }
        const btn = reqForm.querySelector('button[type="submit"]');
        if (btn) { btn.disabled = true; btn.textContent = '접수 중…'; }
        const res = await addMaterialRequest(payload);
        if (!res.ok) {
          toast(res.error || '신청을 접수하지 못했어요.', 'error');
          if (btn) { btn.disabled = false; btn.textContent = '📚 자료신청 제출하기'; }
          return;
        }
        submitted = { topic: payload.topic, local: !!res.local };
        toast(res.local ? '신청을 접수했어요 (이 기기에 보관).' : '자료신청을 접수했어요!', 'success');
        if (app.onMaterialRequestSubmitted) app.onMaterialRequestSubmitted();
        render();
      });
    }
    const reset = el.querySelector('[data-reset-request]');
    if (reset) reset.addEventListener('click', () => { submitted = null; render(); });

    el.querySelectorAll('[data-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        app.draftAvatar = Object.assign({}, app.avatar || {}, { kind: btn.getAttribute('data-kind') });
        render();
      });
    });
    el.querySelectorAll('[data-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        app.draftAvatar = Object.assign({}, app.avatar || {}, { color: btn.getAttribute('data-color') });
        render();
        const input = el.querySelector('[name="avatar-name"]');
        if (input) input.value = (app.draftAvatar && app.draftAvatar.name) || '';
      });
    });
    const nameInput = el.querySelector('[name="avatar-name"]');
    if (nameInput) nameInput.addEventListener('input', () => {
      app.draftAvatar = Object.assign({}, app.draftAvatar || app.avatar || {}, { name: nameInput.value });
    });
    const saveBtn = el.querySelector('[data-save-avatar]');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const name = nameInput ? nameInput.value.trim() : '';
        if (!name) { toast('닉네임을 먼저 적어 주세요.', 'error'); return; }
        const draft = Object.assign({}, app.avatar || {}, app.draftAvatar || {}, { name });
        app.draftAvatar = null;
        app.setAvatar(draft);
        toast('아바타로 입장했어요! 바닥을 눌러 걸어 보세요.', 'success');
        render();
      });
    }
    const leaveBtn = el.querySelector('[data-leave-avatar]');
    if (leaveBtn) {
      leaveBtn.addEventListener('click', () => {
        app.draftAvatar = null;
        app.setAvatar(null);
        toast('아바타를 숨겼어요. 구경은 그대로 가능해요.', 'info');
        render();
      });
    }
    const sayBtn = el.querySelector('[data-say]');
    if (sayBtn) {
      sayBtn.addEventListener('click', () => {
        const input = el.querySelector('#cafe-say');
        const text = input ? input.value.trim() : '';
        if (!text) { toast('한마디를 적어 주세요.'); return; }
        if (!app.avatar) { toast('먼저 아바타로 입장해 주세요.'); return; }
        if (app.office && app.office.sayAvatar) app.office.sayAvatar(text);
        if (input) input.value = '';
      });
    }
    const coffeeBtn = el.querySelector('[data-coffee]');
    if (coffeeBtn) coffeeBtn.addEventListener('click', () => {
      if (!app.avatar) { toast('먼저 아바타로 입장해 주세요.', 'info'); return; }
      app.serveCoffee();
    });
    const mirrorBtn = el.querySelector('[data-mirror]');
    if (mirrorBtn) mirrorBtn.addEventListener('click', () => app.openAvatarDressModal());
    const quizBtn = el.querySelector('[data-quiz]');
    if (quizBtn) quizBtn.addEventListener('click', () => app.openQuizModal());
  }

  async function load() {
    guestbook.loading = true;
    render();
    const res = await listGuestbook(40);
    guestbook = { loading: false, rows: res.rows || [], missing: !!res.missing };
    render();
    if (app.office && app.office.setCafeBoard) {
      const rows = guestbook.rows || [];
      const grew = lastNotesCount >= 0 && rows.length > lastNotesCount;
      lastNotesCount = rows.length;
      app.office.setCafeBoard({
        names: rows.slice(0, 6).map((r) => r.name),
        notes: rows.slice(0, 6).map((r) => ({ name: r.name, message: r.message })),
        requestCount: 0,
        highlight: grew,
      });
    }
  }

  return {
    mount(root) {
      root.appendChild(el);
      render();
      load();
    },
    update() { render(); },
    destroy() { el.remove(); },
    refresh() { return load(); },
  };
}
