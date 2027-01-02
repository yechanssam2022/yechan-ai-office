/**
 * 화면 공용 도우미 — 이스케이프, 토스트, 모달, 날짜(KST), 아이콘
 */

export function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function icon(name, cls = 'ic') {
  return '<svg class="' + cls + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
}

/* ── 토스트 ─────────────────────────────────────────────── */

let toastSeq = 0;
export function toast(message, kind = 'info', ms = 2600) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast toast-' + kind;
  el.dataset.toastId = String(++toastSeq);
  el.setAttribute('role', 'status');
  el.textContent = message;
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const remove = () => {
    el.classList.remove('show');
    setTimeout(() => { if (el.isConnected) el.remove(); }, 240);
  };
  setTimeout(remove, ms);
  el.addEventListener('click', remove);
}

/* ── 모달 ───────────────────────────────────────────────── */

let openModals = 0;
export function openModal(opts = {}) {
  const root = document.getElementById('modal-root');
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const titleId = 'modal-title-' + Math.random().toString(36).slice(2, 8);
  overlay.innerHTML =
    '<div class="modal-card' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="' + titleId + '">' +
      '<div class="modal-head">' +
        '<div class="modal-head-t"><h3 id="' + titleId + '">' + escapeHtml(opts.title || '') + '</h3>' +
        (opts.subtitle ? '<p>' + escapeHtml(opts.subtitle) + '</p>' : '') + '</div>' +
        '<button type="button" class="modal-x" aria-label="닫기" data-modal-close>' + icon('close') + '</button>' +
      '</div>' +
      '<div class="modal-body"></div>' +
      (opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '') +
    '</div>';
  root.appendChild(overlay);
  openModals += 1;
  document.body.classList.add('modal-open');

  const card = overlay.querySelector('.modal-card');
  const body = overlay.querySelector('.modal-body');
  const footer = overlay.querySelector('.modal-foot');
  if (opts.content) body.innerHTML = opts.content;

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    openModals = Math.max(0, openModals - 1);
    overlay.remove();
    if (!openModals) document.body.classList.remove('modal-open');
    document.removeEventListener('keydown', onKey);
  }
  function onKey(e) {
    if (e.key === 'Escape') close();
  }
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  overlay.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', close));
  if (footer) footer.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', close));

  return { overlay, card, body, footer, close };
}

export function confirmDialog(opts = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value) => { if (settled) return; settled = true; resolve(value); };
    const modal = openModal({
      title: opts.title || '확인',
      content: '<p class="confirm-text">' + escapeHtml(opts.message || '') + '</p>',
      footer: '<button type="button" class="btn ghost" data-cancel>취소</button>' +
        '<button type="button" class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-ok>' + escapeHtml(opts.confirmText || '확인') + '</button>',
    });
    modal.footer.querySelector('[data-ok]').addEventListener('click', () => { done(true); modal.close(); });
    modal.footer.querySelector('[data-cancel]').addEventListener('click', () => { done(false); modal.close(); });
    modal.overlay.addEventListener('click', (e) => { if (e.target === modal.overlay) done(false); });
    document.addEventListener('keydown', function onEsc(e) {
      if (e.key === 'Escape') { done(false); document.removeEventListener('keydown', onEsc); }
    });
  });
}

/* ── 날짜 · 시간 (Asia/Seoul 고정) ───────────────────────── */

const KST_OFFSET_MS = 9 * 3600 * 1000;

/** 절대 시각을 KST 기준 연/월/일/시/분/초/요일로 분해 */
export function kstParts(input) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  const k = new Date(d.getTime() + KST_OFFSET_MS);
  return {
    y: k.getUTCFullYear(), m: k.getUTCMonth() + 1, d: k.getUTCDate(),
    hh: k.getUTCHours(), mm: k.getUTCMinutes(), ss: k.getUTCSeconds(), wd: k.getUTCDay(),
  };
}

const pad2 = (n) => String(n).padStart(2, '0');

/** KST 날짜 키 'YYYY-MM-DD' */
export function kstKey(input = new Date()) {
  const p = kstParts(input);
  if (!p) return '';
  return p.y + '-' + pad2(p.m) + '-' + pad2(p.d);
}

export function todayKeyKST(now = new Date()) {
  return kstKey(now);
}

/** 'YYYY-MM-DD' → 그 날의 KST 0시에 해당하는 UTC 시각 */
export function kstStartOfDay(key) {
  return new Date(key + 'T00:00:00+09:00');
}

/** 'YYYY-MM-DD' 에 며칠 더한 키 */
export function addDaysKey(key, days) {
  const d = kstStartOfDay(key);
  const next = new Date(d.getTime() + days * 86400000);
  return kstKey(next);
}

/** 두 키 사이 일수 (b - a) */
export function diffDaysKey(a, b) {
  return Math.round((kstStartOfDay(b).getTime() - kstStartOfDay(a).getTime()) / 86400000);
}

const WD_KO = ['일', '월', '화', '수', '목', '금', '토'];
export function weekdayKo(key) {
  const d = new Date(key + 'T00:00:00Z');
  return WD_KO[d.getUTCDay()];
}

/** 'YYYY-MM-DD' → 'M/D' */
export function mdLabel(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(key || ''));
  if (!m) return '';
  return Number(m[2]) + '/' + Number(m[3]);
}

/** ISO → KST 'HH:MM' */
export function hmLabel(input) {
  const p = kstParts(input);
  return p ? pad2(p.hh) + ':' + pad2(p.mm) : '';
}

/** PC 상단 시계: '2027.01.02 (토) 23:20' */
export function clockLabel(now = new Date()) {
  const p = kstParts(now);
  if (!p) return '';
  return p.y + '.' + pad2(p.m) + '.' + pad2(p.d) + ' (' + WD_KO[p.wd] + ') ' + pad2(p.hh) + ':' + pad2(p.mm);
}

/** 상단 헤더용: '2027년 1월 2일 토요일' */
export function headerDate(now = new Date()) {
  const p = kstParts(now);
  if (!p) return '';
  return p.y + '년 ' + p.m + '월 ' + p.d + '일 ' + WD_KO[p.wd] + '요일';
}

/** 모바일 상단용: '1월 2일 토요일' */
export function shortDate(now = new Date()) {
  const p = kstParts(now);
  if (!p) return '';
  return p.m + '월 ' + p.d + '일 ' + WD_KO[p.wd] + '요일';
}

/** 채팅 날짜 구분선용 */
export function fullDateFromIso(iso) {
  const p = kstParts(iso);
  if (!p) return '';
  return p.y + '년 ' + p.m + '월 ' + p.d + '일 ' + WD_KO[p.wd] + '요일';
}

/** 채팅 목록 미리보기용 시각 */
export function chatTime(iso, now = new Date()) {
  const p = kstParts(iso);
  if (!p) return '';
  const n = kstParts(now);
  const sameDay = p.y === n.y && p.m === n.m && p.d === n.d;
  if (sameDay) return pad2(p.hh) + ':' + pad2(p.mm);
  const y = kstKey(new Date(now.getTime() - 86400000));
  if (kstKey(iso) === y) return '어제';
  return p.m + '/' + p.d;
}

/** 마감일 배지: { diff, text, kind, dateLabel } (diff<0 이면 지남) */
export function dueInfo(dueKey, today = todayKeyKST()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dueKey || ''));
  if (!m) return null;
  const diff = diffDaysKey(today, dueKey);
  const dateLabel = m[1] + '.' + m[2] + '.' + m[3];
  if (diff === 0) return { diff, text: '오늘 마감', short: '오늘', kind: 'today', dateLabel };
  if (diff > 0) return { diff, text: 'D-' + diff, short: 'D-' + diff, kind: diff <= 2 ? 'soon' : 'later', dateLabel };
  return { diff, text: '마감 지남 (D+' + Math.abs(diff) + ')', short: 'D+' + Math.abs(diff), kind: 'late', dateLabel };
}

export function countLabel(n) {
  return Number(n || 0).toLocaleString('ko-KR');
}

/** 이름 첫 글자 (아바타용) */
export function initialOf(name) {
  const s = String(name || '').replace(/^@/, '').trim();
  return s ? s.slice(0, 1) : '·';
}
