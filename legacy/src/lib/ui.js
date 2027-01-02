/**
 * 화면 공통 도우미: 모달, 토스트, 배지, 빈 상태
 */

export function escapeHtml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatRelativeTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  if (diff < 60 * 1000) return '방금 전';
  if (diff < 60 * 60 * 1000) return Math.floor(diff / 60000) + '분 전';
  if (diff < 24 * 60 * 60 * 1000) return Math.floor(diff / 3600000) + '시간 전';
  if (diff < 7 * 24 * 60 * 60 * 1000) return Math.floor(diff / 86400000) + '일 전';
  return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
}

export function toast(message, type = 'info', timeout = 3200) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const item = document.createElement('div');
  item.className = 'toast toast-' + type;
  item.textContent = message;
  root.appendChild(item);
  requestAnimationFrame(() => item.classList.add('show'));
  setTimeout(() => {
    item.classList.remove('show');
    setTimeout(() => item.remove(), 300);
  }, timeout);
}

let modalCounter = 0;

export function openModal(options = {}) {
  const root = document.getElementById('modal-root');
  if (!root) throw new Error('modal-root가 없습니다.');
  const id = 'modal-' + (++modalCounter);
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.id = id;

  const title = escapeHtml(options.title || '');
  const subtitle = options.subtitle ? '<p class="modal-subtitle">' + escapeHtml(options.subtitle) + '</p>' : '';

  backdrop.innerHTML =
    '<div class="modal ' + (options.wide ? 'modal-wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + title + '">' +
      '<header class="modal-head">' +
        '<div><h2>' + title + '</h2>' + subtitle + '</div>' +
        '<button type="button" class="modal-close" aria-label="닫기">✕</button>' +
      '</header>' +
      '<div class="modal-body"></div>' +
      '<footer class="modal-foot"></footer>' +
    '</div>';

  const body = backdrop.querySelector('.modal-body');
  body.innerHTML = options.content || '';
  const footer = backdrop.querySelector('.modal-foot');
  if (options.footer) footer.innerHTML = options.footer;
  else footer.remove();

  function close() {
    backdrop.classList.add('closing');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => {
      backdrop.remove();
      if (!root.querySelector('.modal-backdrop')) document.body.classList.remove('modal-open');
    }, 160);
    if (typeof options.onClose === 'function') options.onClose();
  }

  function onKey(event) {
    if (event.key === 'Escape') close();
  }

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });
  backdrop.querySelector('.modal-close').addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  root.appendChild(backdrop);
  document.body.classList.add('modal-open');
  setTimeout(() => {
    const focusable = backdrop.querySelector('input, textarea, select, button:not(.modal-close)');
    if (focusable) focusable.focus({ preventScroll: true });
    if (!root.querySelector('.modal-backdrop')) document.body.classList.remove('modal-open');
  }, 30);

  return { root: backdrop, body, footer, close };
}

export function confirmModal(options = {}) {
  return new Promise((resolve) => {
    let resolved = false;
    const modal = openModal({
      title: options.title || '확인',
      content: '<p class="confirm-text">' + escapeHtml(options.message || '') + '</p>',
      footer:
        '<button type="button" class="btn ghost" data-confirm="no">' + escapeHtml(options.cancelText || '취소') + '</button>' +
        '<button type="button" class="btn ' + (options.danger ? 'danger' : 'primary') + '" data-confirm="yes">' +
          escapeHtml(options.confirmText || '확인') + '</button>',
      onClose: () => { if (!resolved) resolve(false); },
    });
    modal.footer.querySelector('[data-confirm="no"]').addEventListener('click', () => { resolved = true; modal.close(); resolve(false); });
    modal.footer.querySelector('[data-confirm="yes"]').addEventListener('click', () => { resolved = true; modal.close(); resolve(true); });
  });
}

export function badge(text, kind) {
  return '<span class="badge badge-' + (kind || 'default') + '">' + escapeHtml(text) + '</span>';
}

export function statusChip(status) {
  const map = {
    '대기': 'idle',
    '진행 중': 'working',
    '검토 대기': 'review',
    '완료': 'done',
  };
  return '<span class="status-chip status-' + (map[status] || 'idle') + '"><i></i>' + escapeHtml(status) + '</span>';
}

export function emptyState(icon, title, description) {
  return '<div class="empty-state">' +
    '<div class="empty-icon">' + icon + '</div>' +
    '<p class="empty-title">' + escapeHtml(title) + '</p>' +
    (description ? '<p class="empty-desc">' + escapeHtml(description) + '</p>' : '') +
    '</div>';
}

export function sourceBadge(source) {
  if (source === 'actual') return '<span class="badge badge-actual">실제</span>';
  if (source === 'estimated') return '<span class="badge badge-estimated">추정</span>';
  if (source === 'mixed') return '<span class="badge badge-mixed">실제+추정</span>';
  return '<span class="badge badge-muted">데이터 없음</span>';
}
