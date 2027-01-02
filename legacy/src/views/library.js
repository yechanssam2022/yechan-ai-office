/**
 * 8F 스카이라운지 자료실 — 공개 베스트셀러 서가
 * ------------------------------------------------------------
 *  · 누구나 표지를 눌러 설명을 읽고 자료를 내려받습니다.
 *  · 쌤작업실은 파일·링크와 표지 이미지를 올려 서가를 채웁니다.
 */
import { escapeHtml, toast, openModal } from '../lib/ui.js';
import { listLibraryItems, saveLibraryItem, removeLibraryItem } from '../lib/cafe-data.js';
import { getLikeMap, getLikes, isLiked, toggleLike, likeMapForItems } from '../lib/library-likes.js';

/** 표지 상세 모달 (8F 서가·3D 표지 클릭 공용) */
export function openLibraryItemModal(app, item) {
  if (!item) return null;
  const coverStyle = () => {
    if (item.cover_url) return 'background-image:url(\'' + escapeHtml(item.cover_url) + '\');background-size:cover;background-position:center;';
    const palettes = [['#f6d98a', '#e0a95e'], ['#a9d6c4', '#6fae9a'], ['#c6b8ea', '#8d7cc4'], ['#f0b4c4', '#c97d95'], ['#b9d7ee', '#7fa9cc']];
    const p = palettes[Math.abs(String(item.title || '').length) % palettes.length];
    return 'background:linear-gradient(160deg,' + p[0] + ',' + p[1] + ');';
  };
  const link = String(item.link_url || '');
  const likeCount = getLikes(item.id);
  const liked = isLiked(item.id);
  const modal = openModal({
    title: item.emoji ? item.emoji + ' ' + item.title : item.title,
    subtitle: item.subtitle || item.kind || '스카이라운지 자료',
    content:
      '<div class="library-detail">' +
        '<div class="library-detail-cover" style="' + coverStyle() + '">' + (item.cover_url ? '' : '<span>' + escapeHtml(item.emoji || '📚') + '</span>') + '</div>' +
        '<div class="library-detail-text"><p>' + escapeHtml(item.description || '설명이 아직 없어요.') + '</p>' +
        (item.tags ? '<p class="meta-line">' + escapeHtml(item.tags) + '</p>' : '') +
        (link ? '<a class="btn primary" href="' + escapeHtml(link) + '" target="_blank" rel="noopener">⬇ 내려받기 / 열기</a>' : '<p class="cafe-note">아직 파일 주소가 없어요.</p>') +
        '<div class="like-row"><button type="button" class="like-btn' + (liked ? ' liked' : '') + '" data-like>' + (liked ? '❤️ 좋아요 취소' : '❤️ 좋아요') + '</button>' +
          '<span class="like-count" data-like-count>' + (likeCount > 0 ? '❤️ ' + likeCount + '명이 좋아해요' : '첫 번째 좋아요를 눌러 보세요') + '</span></div>' +
        '</div>' +
      '</div>',
    footer: '<span class="meta-line">스카이라운지 자료실</span><div class="foot-right">' +
      (app && app.isOwner && app.isOwner() ? '<button type="button" class="btn ghost small" data-del>서가에서 내리기</button>' : '') +
      '<button type="button" class="btn primary" data-close>닫기</button></div>',
  });
  const likeBtn = modal.body.querySelector('[data-like]');
  const likeCountEl = modal.body.querySelector('[data-like-count]');
  if (likeBtn) likeBtn.addEventListener('click', () => {
    const res = toggleLike(item.id);
    likeBtn.classList.toggle('liked', !!res.liked);
    likeBtn.textContent = res.liked ? '❤️ 좋아요 취소' : '❤️ 좋아요';
    if (likeCountEl) likeCountEl.textContent = res.count > 0 ? '❤️ ' + res.count + '명이 좋아해요' : '첫 번째 좋아요를 눌러 보세요';
    if (app && app.office && app.office.setLibraryLikes) app.office.setLibraryLikes(getLikeMap());
    if (app && app.view && app.view.refresh) app.view.refresh();
    toast(res.liked ? '❤️ 좋아요를 남겼어요. 서가에 금빛 별이 빛나요!' : '좋아요를 취소했어요.', 'success');
  });
  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);
  const del = modal.footer.querySelector('[data-del]');
  if (del) del.addEventListener('click', async () => {
    const res = await removeLibraryItem(item.id, app.token && app.token());
    if (res.ok) {
      modal.close();
      toast('서가에서 내렸어요.');
      if (app.view && app.view.refresh) app.view.refresh();
    } else toast(res.error || '내리지 못했어요.', 'error');
  });
  return modal;
}

export function createLibraryView(app) {
  const el = document.createElement('div');
  el.className = 'library-view';
  let state = { loading: true, rows: [], missing: false };
  let showForm = false;

  function coverStyle(item) {
    if (item && item.cover_url) return 'background-image:url(\'' + escapeHtml(item.cover_url) + '\');background-size:cover;background-position:center;';
    const palettes = [['#f6d98a', '#e0a95e'], ['#a9d6c4', '#6fae9a'], ['#c6b8ea', '#8d7cc4'], ['#f0b4c4', '#c97d95'], ['#b9d7ee', '#7fa9cc']];
    const p = palettes[Math.abs(String(item && item.title || '').length) % palettes.length];
    return 'background:linear-gradient(160deg,' + p[0] + ',' + p[1] + ');';
  }

  function render() {
    const rows = state.rows || [];
    const owner = app.isOwner && app.isOwner();
    el.innerHTML =
      '<div class="library-hero">' +
        '<div><span class="cafe-eyebrow">8F · SKY LOUNGE · OPEN</span>' +
        '<h2>📚 스카이라운지 자료실</h2>' +
        '<p>통유리 창가의 베스트셀러 서가예요. 표지를 누르면 설명과 다운로드 버튼이 열려요.</p></div>' +
        (owner ? '<button type="button" class="btn ghost small" data-lib-toggle>' + (showForm ? '닫기' : '＋ 자료 올리기') + '</button>' : '') +
      '</div>' +
      (owner && showForm ? formHtml() : '') +
      (state.loading ? '<div class="cafe-empty">서가를 불러오는 중이에요…</div>' :
        (rows.length ? '<div class="book-grid">' + rows.slice(0, 18).map((item, i) => bookHtml(item, i)).join('') + '</div>'
          : '<div class="cafe-empty">아직 서가가 비어 있어요.' + (owner ? ' 위의 「자료 올리기」로 첫 자료를 채워 주세요.' : '') + '</div>')) +
      '<p class="cafe-note">' + (state.missing ? '자료실 장부를 준비 중이에요. 올린 자료는 이 기기에 먼저 보관됩니다.' : '받은 자료는 수업·가정에서 자유롭게 쓸 수 있어요.') + '</p>';
    bind();
  }

  function bookHtml(item, i) {
    const likes = getLikes(item.id);
    return '<button type="button" class="book-card" data-lib-item="' + escapeHtml(item.id) + '">' +
      '<span class="book-cover" style="' + coverStyle(item) + '">' +
        (item.cover_url ? '' : '<span class="book-emoji">' + escapeHtml(item.emoji || '📚') + '</span>' +
          '<span class="book-title">' + escapeHtml(item.title || '') + '</span>') +
      '</span>' +
      '<span class="book-meta"><strong>' + escapeHtml(item.title || '') + '</strong>' +
      '<small>' + escapeHtml(item.subtitle || item.kind || '학습자료') + '</small></span>' +
      (i < 3 ? '<span class="book-rank">BEST ' + (i + 1) + '</span>' : '') +
      (likes > 0 ? '<span class="book-star">⭐</span><span class="book-like">❤️ ' + likes + '</span>' : '') +
    '</button>';
  }

  function formHtml() {
    return '<form class="cafe-form library-form" data-lib-form>' +
      '<div class="cafe-form-row">' +
        '<label class="field"><span>제목 *</span><input name="title" maxlength="120" placeholder="예: 받아쓰기 연습 학습지" required></label>' +
        '<label class="field"><span>한 줄 소개</span><input name="subtitle" maxlength="80" placeholder="예: 초2 · 10장"></label>' +
      '</div>' +
      '<label class="field"><span>설명</span><textarea name="description" rows="2" maxlength="1200" placeholder="구성·대상·활용법을 적어 주세요"></textarea></label>' +
      '<div class="cafe-form-row">' +
        '<label class="field"><span>파일 / 링크 주소 *</span><input name="linkUrl" maxlength="500" placeholder="https://… (PDF·드라이브·노션 링크)" required></label>' +
        '<label class="field"><span>표지 이미지 주소</span><input name="coverUrl" maxlength="500" placeholder="https://… (없으면 색 표지)"></label>' +
      '</div>' +
      '<div class="cafe-form-row">' +
        '<label class="field"><span>종류</span><input name="kind" maxlength="40" placeholder="예: 학습지 / 활동지 / 교구"></label>' +
        '<label class="field"><span>이모지</span><input name="emoji" maxlength="8" placeholder="📚"></label>' +
      '</div>' +
      '<button type="submit" class="btn primary">서가에 올리기</button>' +
    '</form>';
  }

  function bind() {
    const toggle = el.querySelector('[data-lib-toggle]');
    if (toggle) toggle.addEventListener('click', () => { showForm = !showForm; render(); });
    el.querySelectorAll('[data-lib-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.rows.find((r) => String(r.id) === btn.getAttribute('data-lib-item'));
        if (item) openLibraryItemModal(app, item);
      });
    });
    const form = el.querySelector('[data-lib-form]');
    if (form) {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const payload = {
          title: String(data.get('title') || '').trim(),
          subtitle: String(data.get('subtitle') || '').trim(),
          description: String(data.get('description') || '').trim(),
          linkUrl: String(data.get('linkUrl') || '').trim(),
          coverUrl: String(data.get('coverUrl') || '').trim(),
          kind: String(data.get('kind') || '').trim(),
          emoji: String(data.get('emoji') || '').trim(),
        };
        const res = await saveLibraryItem(payload, app.token && app.token());
        if (!res.ok) { toast(res.error || '올리지 못했어요.', 'error'); return; }
        toast(res.local ? '이 기기 서가에 올렸어요.' : '서가에 올렸어요!', 'success');
        await load();
      });
    }
  }

  async function load() {
    state.loading = true;
    render();
    const res = await listLibraryItems();
    state = { loading: false, rows: res.rows || [], missing: !!res.missing };
    render();
    if (app.office && app.office.setLibraryItems) app.office.setLibraryItems(state.rows);
    if (app.office && app.office.setLibraryLikes) app.office.setLibraryLikes(likeMapForItems(state.rows));
  }

  return {
    mount(root) { root.appendChild(el); render(); load(); },
    update() { render(); },
    destroy() { el.remove(); },
    refresh() { return load(); },
  };
}
