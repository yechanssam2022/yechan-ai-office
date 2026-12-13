/**
 * 2F 학습지 비서 · 📥 카페 자료신청 관리
 * ------------------------------------------------------------
 *  · 1F 카페 자료신청방으로 들어온 신청을 확인하고 대기 → 제작 중 → 완료로 관리합니다.
 */
import { escapeHtml, toast } from '../lib/ui.js';
import { listMaterialRequests, updateMaterialRequest } from '../lib/cafe-data.js';

const STATUSES = ['대기', '제작 중', '완료'];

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

export function createRequestsView(app) {
  const el = document.createElement('div');
  el.className = 'requests-view';
  const state = { loading: true, rows: [], missing: false, error: '', filter: '전체' };

  function render() {
    const rows = state.rows || [];
    const counts = STATUSES.reduce((acc, s) => {
      acc[s] = rows.filter((r) => (r.status || '대기') === s).length;
      return acc;
    }, {});
    const filtered = state.filter === '전체' ? rows : rows.filter((r) => (r.status || '대기') === state.filter);
    el.innerHTML =
      '<div class="requests-head">' +
        '<div><h2>📥 카페 자료신청 관리</h2><p>1F 카페 자료신청방으로 들어온 신청이에요. 상태를 바꾸면 바로 저장됩니다.</p></div>' +
        '<button type="button" class="btn ghost small" data-refresh>🔄 새로고침</button>' +
      '</div>' +
      '<div class="request-stats">' +
        '<button type="button" class="req-stat' + (state.filter === '전체' ? ' active' : '') + '" data-filter="전체">전체 <b>' + rows.length + '</b></button>' +
        STATUSES.map((s) => '<button type="button" class="req-stat' + (state.filter === s ? ' active' : '') + '" data-filter="' + s + '">' + s + ' <b>' + counts[s] + '</b></button>').join('') +
      '</div>' +
      (state.missing ? '<div class="cafe-note">자료신청 접수함이 아직 열리지 않았어요. <code>supabase/cafe_guestbook.sql</code>을 Supabase SQL Editor에서 한 번 실행해 주세요. 그전까지는 이 기기에 보관된 신청만 보여요.</div>' : '') +
      (state.loading ? '<div class="cafe-empty">불러오는 중이에요…</div>' :
        (filtered.length ? '<ul class="request-list">' + filtered.map(cardHtml).join('') + '</ul>'
          : '<div class="cafe-empty">' + (state.filter === '전체' ? '아직 들어온 자료신청이 없어요.' : state.filter + ' 상태의 신청이 없어요.') + '</div>'));
    bind();
  }

  function cardHtml(row) {
    const status = row.status || '대기';
    const id = escapeHtml(row.id);
    return '<li class="request-card' + (status === '완료' ? ' done' : '') + '">' +
      '<header><div><strong>' + escapeHtml(row.topic || '학습지 신청') + '</strong>' +
      '<small>' + escapeHtml(row.name || '신청자') + (row.child_age ? ' · ' + escapeHtml(row.child_age) : '') + ' · ' + escapeHtml(relTime(row.created_at)) + '</small></div>' +
      '<span class="req-status st-' + (status === '완료' ? 'done' : status === '제작 중' ? 'work' : 'wait') + '">' + escapeHtml(status) + '</span></header>' +
      (row.child_note ? '<p class="req-line"><b>아이 특성</b> ' + escapeHtml(row.child_note) + '</p>' : '') +
      (row.detail ? '<p class="req-detail">' + escapeHtml(row.detail) + '</p>' : '') +
      (row.contact ? '<p class="req-line"><b>연락처</b> ' + escapeHtml(row.contact) + '</p>' : '') +
      '<footer>' + STATUSES.map((s) => '<button type="button" class="btn small ' + (s === status ? 'primary' : 'ghost') + '" data-set-status="' + id + '" data-status="' + s + '"' + (s === status ? ' disabled' : '') + '>' + s + '</button>').join('') +
      (row.contact ? '<button type="button" class="btn ghost small" data-copy-contact="' + escapeHtml(row.contact) + '">📋 연락처 복사</button>' : '') +
      '</footer></li>';
  }

  function bind() {
    const refresh = el.querySelector('[data-refresh]');
    if (refresh) refresh.addEventListener('click', () => load());
    el.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => { state.filter = btn.getAttribute('data-filter'); render(); });
    });
    el.querySelectorAll('[data-set-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await updateMaterialRequest(btn.getAttribute('data-set-status'), { status: btn.getAttribute('data-status') }, app.token && app.token());
        if (!res.ok) { toast(res.error || '바꾸지 못했어요.', 'error'); return; }
        toast('상태를 ' + btn.getAttribute('data-status') + '(으)로 바꿨어요.', 'success');
        await load();
      });
    });
    el.querySelectorAll('[data-copy-contact]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const value = btn.getAttribute('data-copy-contact');
        try {
          await navigator.clipboard.writeText(value);
          toast('연락처를 복사했어요.', 'success');
        } catch (err) {
          toast('복사하지 못했어요. 길게 눌러 복사해 주세요.', 'error');
        }
      });
    });
  }

  async function load() {
    state.loading = true;
    render();
    const res = await listMaterialRequests(app.token && app.token());
    state.rows = res.rows || [];
    state.missing = !!res.missing;
    state.loading = false;
    render();
  }

  return {
    mount(root) { root.appendChild(el); render(); load(); },
    update() { render(); },
    destroy() { el.remove(); },
    refresh() { return load(); },
  };
}

export function countPendingRequests(app) {
  return (app && app.pendingRequests) || 0;
}
