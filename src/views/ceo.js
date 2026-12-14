/**
 * 7F 대표실 — 쌤작업실
 * ------------------------------------------------------------
 *  · 쌤작업실 대표에게는 결재·일정·급식·만남 예약 관리 화면을 보여 줍니다.
 *  · 방문객에게는 개인 데이터 대신 '📅 대표님 만남 사전 예약'만 열어 줍니다.
 */
import { escapeHtml, toast, openModal } from '../lib/ui.js';
import { expandSchedules } from '../lib/schedule-utils.js';
import { addMeetingRequest, listMeetingRequests, updateMeetingRequest } from '../lib/cafe-data.js';

function timeLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function dayLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + timeLabel(iso);
}

export function createCeoView(app) {
  const el = document.createElement('div');
  el.className = 'ceo-view';
  const state = { meetings: { loading: true, rows: [] }, submitted: null, formOpen: false };

  function render() {
    const owner = app.isOwner && app.isOwner();
    el.innerHTML =
      '<div class="ceo-hero">' +
        '<div><span class="cafe-eyebrow">7F · CEO · TEACHER WORKROOM</span><h2>👔 대표실 · 쌤작업실</h2>' +
        '<p>' + (owner
          ? '결재 대기와 오늘 일정, 만남 예약을 한자리에서 확인하세요.'
          : '대표실 3D는 누구나 구경할 수 있어요. 대표님과의 만남은 아래에서 예약해 주세요.') + '</p></div>' +
        '<div class="ceo-actions">' +
          (owner ? '<button type="button" class="btn ghost small" data-ceo-calendar>📅 종합 달력</button>' +
            '<button type="button" class="btn ghost small" data-ceo-director>👔 소장실</button>' +
            '<button type="button" class="btn ghost small" data-ceo-agenda>🧭 6F 안건 던지기</button>' : '') +
          '<button type="button" class="btn ghost small" data-ceo-cafe>🔗 1층 카페 링크</button>' +
        '</div>' +
      '</div>' +
      (owner ? ownerHtml() : guestHtml());
    bind();
  }

  function ownerHtml() {
    const tasks = (app.state && app.state.tasks) || [];
    const approvals = tasks.filter((t) => t.status === '검토 대기').slice(0, 6);
    const schedules = (app.state && app.state.schedules) || [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today.getTime() + 86400000);
    const todayList = expandSchedules(schedules, today, tomorrow).slice(0, 5);
    const meal = app.meal;
    const meetings = state.meetings.rows || [];
    const pendingMeetings = meetings.filter((m) => (m.status || '대기') === '대기');
    return '' +
      '<div class="ceo-grid">' +
        '<section class="ceo-card"><header><strong>🗂 결재 대기</strong><span>' + approvals.length + '건</span></header>' +
          (approvals.length ? '<ul class="ceo-list">' + approvals.map((t) =>
            '<li><div><strong>' + escapeHtml(t.title || '') + '</strong><small>' + escapeHtml(t.result_summary || '') + '</small></div>' +
            '<button type="button" class="btn ghost small" data-approve="' + escapeHtml(t.id) + '">완료</button></li>').join('') + '</ul>'
            : '<p class="ceo-empty">결재 대기 중인 업무가 없어요 ✨</p>') +
          '<button type="button" class="btn ghost small" data-ceo-calendar>종합 달력에서 모두 보기</button>' +
        '</section>' +
        '<section class="ceo-card"><header><strong>📅 오늘 일정</strong><span>' + todayList.length + '건</span></header>' +
          (todayList.length ? '<ul class="ceo-list">' + todayList.map((occ) =>
            '<li><div><strong>' + escapeHtml(occ.title) + '</strong><small>' + escapeHtml(occ.location || '') + '</small></div>' +
            '<time>' + escapeHtml(timeLabel(occ.occurrenceStart ? occ.occurrenceStart.toISOString() : occ.start_at)) + '</time></li>').join('') + '</ul>'
            : '<p class="ceo-empty">오늘 일정이 없어요.</p>') +
        '</section>' +
        '<section class="ceo-card"><header><strong>🍱 오늘의 급식</strong><span>송산초</span></header>' +
          (meal && meal.items && meal.items.length
            ? '<ul class="ceo-meal">' + meal.items.slice(0, 5).map((item) => '<li>' + escapeHtml(typeof item === 'string' ? item : item.name || '') + '</li>').join('') + '</ul>'
            : '<p class="ceo-empty">' + escapeHtml((meal && (meal.emptyMessage || meal.message)) || '급식을 불러오는 중이에요…') + '</p>') +
          '<button type="button" class="btn ghost small" data-ceo-meal>자세히 보기</button>' +
        '</section>' +
        '<section class="ceo-card"><header><strong>📅 대표님 만남 예약</strong><span>' + pendingMeetings.length + '건 대기</span></header>' +
          (meetings.length ? '<ul class="ceo-list">' + meetings.slice(0, 6).map((m) =>
            '<li><div><strong>' + escapeHtml(m.name || '') + ' · ' + escapeHtml(dayLabel(m.meet_at)) + '</strong>' +
            '<small>' + escapeHtml(m.agenda || '') + (m.contact ? ' · ' + escapeHtml(m.contact) : '') + '</small></div>' +
            '<select data-meeting-status="' + escapeHtml(m.id) + '">' +
              ['대기', '확정', '완료', '취소'].map((s) => '<option value="' + s + '"' + ((m.status || '대기') === s ? ' selected' : '') + '>' + s + '</option>').join('') +
            '</select></li>').join('') + '</ul>'
            : '<p class="ceo-empty">아직 예약이 없어요. 방문객이 7F에서 신청할 수 있어요.</p>') +
        '</section>' +
      '</div>' +
      '<div class="ceo-foot"><button type="button" class="btn ghost small" data-ceo-reserve>📅 방문객용 예약 폼 미리 보기</button></div>' +
      (state.formOpen ? reservationHtml(true) : '');
  }

  function guestHtml() {
    return '<div class="security-inline">🔒 7F 대표실의 일정·결재·급식 정보는 대표님 로그인 후 열람할 수 있어요. 3D 공간은 자유롭게 둘러보세요.</div>' +
      reservationHtml(false);
  }

  function reservationHtml(preview) {
    if (state.submitted) {
      return '<div class="cafe-success"><div class="cafe-success-icon">📅</div>' +
        '<h3>만남 예약을 보냈어요</h3>' +
        '<p><b>' + escapeHtml(state.submitted.meetAt ? dayLabel(state.submitted.meetAt) : '') + '</b> · ' + escapeHtml(state.submitted.name || '') + '</p>' +
        '<p class="cafe-success-note">' + (preview ? '대표님 화면의 「대표님 만남 예약」 목록에 표시됩니다.' : '확인 후 연락드릴게요. 급한 일은 1F 카페 자료신청방도 이용해 주세요.') + '</p>' +
        '<button type="button" class="btn ghost" data-reset-meeting>다른 예약하기</button></div>';
    }
    return '<section class="ceo-reserve"><header><strong>📅 대표님 만남 사전 예약</strong>' +
      '<span>' + (preview ? '방문객이 보는 화면' : '3D 대표실 · 달붕이 비서 데스크에서도 열 수 있어요') + '</span></header>' +
      '<form class="cafe-form" data-meeting-form>' +
        '<div class="cafe-form-row">' +
          '<label class="field"><span>날짜 · 시간 *</span><input type="datetime-local" name="meetAt" required></label>' +
          '<label class="field"><span>신청자 이름 *</span><input name="name" maxlength="30" placeholder="예: 김○○" required></label>' +
        '</div>' +
        '<label class="field"><span>연락처 (선택)</span><input name="contact" maxlength="80" placeholder="예: 010-0000-0000 · a@b.com"></label>' +
        '<label class="field"><span>만남 내용</span><textarea name="agenda" rows="3" maxlength="1000" placeholder="예: 강의 문의, 협업 제안, 콘텐츠 제휴 등"></textarea></label>' +
        '<p class="cafe-privacy">연락처는 예약 확인에만 쓰고 공개되지 않아요. 열람은 대표님만 합니다.</p>' +
        '<button type="submit" class="btn primary">📅 예약 보내기</button>' +
      '</form></section>';
  }

  function bind() {
    const open = (sel, fn) => {
      const node = el.querySelector(sel);
      if (node) node.addEventListener('click', fn);
    };
    open('[data-ceo-calendar]', () => app.openOverviewCalendar && app.openOverviewCalendar());
    open('[data-ceo-director]', () => app.openDirector && app.openDirector());
    open('[data-ceo-agenda]', () => app.goFloor && app.goFloor(6));
    open('[data-ceo-meal]', () => app.openMealModal && app.openMealModal());
    open('[data-ceo-cafe]', () => app.copyCafeLink && app.copyCafeLink());
    open('[data-ceo-reserve]', () => { state.formOpen = !state.formOpen; render(); });
    open('[data-reset-meeting]', () => { state.submitted = null; render(); });
    el.querySelectorAll('[data-approve]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-approve');
        try {
          if (app.updateTask) await app.updateTask(id, { status: '완료' });
          toast('완료로 표시했어요.', 'success');
          render();
        } catch (err) {
          toast('바꾸지 못했어요: ' + err.message, 'error');
        }
      });
    });
    el.querySelectorAll('[data-meeting-status]').forEach((select) => {
      select.addEventListener('change', async () => {
        const id = select.getAttribute('data-meeting-status');
        const res = await updateMeetingRequest(id, { status: select.value }, app.token && app.token());
        if (res.ok) toast('예약 상태를 바꿨어요.', 'success');
        else toast(res.error || '바꾸지 못했어요.', 'error');
      });
    });
    const form = el.querySelector('[data-meeting-form]');
    if (form && !form.__bound) {
      form.__bound = true;
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const payload = {
          name: String(data.get('name') || '').trim(),
          meetAt: String(data.get('meetAt') || '').trim(),
          contact: String(data.get('contact') || '').trim(),
          agenda: String(data.get('agenda') || '').trim(),
        };
        if (!payload.name || !payload.meetAt) { toast('이름과 날짜·시간을 적어 주세요.', 'error'); return; }
        const res = await addMeetingRequest(payload);
        if (!res.ok) { toast(res.error || '예약을 보내지 못했어요.', 'error'); return; }
        state.submitted = payload;
        if (app.isOwner && app.isOwner()) await loadMeetings();
        render();
        toast(res.local ? '예약을 이 기기에 보관했어요.' : '만남 예약을 보냈어요!', 'success');
      });
    }
  }

  async function loadMeetings() {
    const res = await listMeetingRequests(app.token && app.token());
    state.meetings = { loading: false, rows: res.rows || [] };
  }

  return {
    mount(root) {
      root.appendChild(el);
      render();
      if (app.isOwner && app.isOwner()) loadMeetings().then(render);
    },
    update() { render(); },
    destroy() { el.remove(); },
    refresh() { return loadMeetings().then(render); },
  };
}
