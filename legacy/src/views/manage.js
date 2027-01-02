/**
 * 비서 관리/추가 모달
 *  - 이름·이모지·역할·색상·책상 위치·자동화 규칙 설정
 *  - 삭제는 "비활성화"로 처리해 기존 업무·메시지 기록을 보존합니다.
 */
import { ASSISTANT_COLORS, AUTOMATION_TYPES, STATUSES, CHARACTER_STYLES, CHARACTER_STYLE_ORDER, CHARACTER_ACCESSORIES, CHARACTER_ACCESSORY_ORDER } from '../config.js';
import { uuid } from '../lib/store.js';
import { getKind, kindOptions, roleLabel } from '../assistants/registry.js';
import { readAvatar, readRules, withAvatar, avatarLabel, defaultAvatarForRole } from '../lib/avatar.js';
import { escapeHtml, openModal, confirmModal, toast, statusChip } from '../lib/ui.js';

/* 1열 3명 + 2열 3명으로 정돈되는 기본 책상 자리 (추가 비서는 앞줄에 이어서) */
const DESK_SPOTS = [
  { value: 'auto', label: '자동 배치', x: null, z: null },
  { value: 'desk-1', label: '1열 1번 (왼쪽)', x: -1.6, z: -0.55 },
  { value: 'desk-2', label: '1열 2번 (가운데)', x: 0.65, z: -0.55 },
  { value: 'desk-3', label: '1열 3번 (오른쪽)', x: 2.9, z: -0.55 },
  { value: 'desk-4', label: '앞줄 1번 (가운데)', x: 0.65, z: 1.85 },
  { value: 'desk-5', label: '앞줄 2번 (왼쪽)', x: -1.6, z: 1.85 },
  { value: 'desk-6', label: '앞줄 3번 (오른쪽)', x: 2.9, z: 1.85 },
];

const EMOJI_CHOICES = ['📅', '📊', '📚', '🏫', '✏️', '🎨', '🔍', '💌', '🧾', '🗂️', '🤖', '🌱', '📝', '🎒', '💡', '🧑‍🏫'];

function ruleSummary(rules) {
  const list = readRules(rules);
  if (!list.length) return '자동화 규칙 없음';
  return list.filter((r) => r.enabled !== false).map((r) => {
    const meta = AUTOMATION_TYPES[r.type];
    if (!meta) return r.type;
    if (r.type === 'schedule_reminder') return meta.label + ' ' + (r.minutes_before || 10) + '분 전';
    if (r.type === 'daily_briefing') return meta.label + ' ' + (r.time || '07:00');
    if (r.type === 'weekly_report') return meta.label + ' ' + (['일', '월', '화', '수', '목', '금', '토'][r.weekday || 0]) + ' ' + (r.time || '19:00');
    if (r.type === 'blog_alert') return meta.label + ' ' + (r.threshold_percent || 50) + '%';
    return meta.label;
  }).join(' · ');
}

function automationRow(rule) {
  const types = Object.keys(AUTOMATION_TYPES);
  const type = rule.type || 'daily_briefing';
  let params = '';
  if (type === 'schedule_reminder') {
    params = '<label class="rule-param">알림 <input type="number" min="0" max="10080" value="' + Number(rule.minutes_before || 10) + '" data-rule-field="minutes_before"> 분 전</label>';
  } else if (type === 'daily_briefing' || type === 'stats_snapshot') {
    params = '<label class="rule-param">시각 <input type="time" value="' + escapeHtml(rule.time || '07:00') + '" data-rule-field="time"></label>';
  } else if (type === 'weekly_report') {
    params = '<label class="rule-param">요일 <select data-rule-field="weekday">' +
      ['일', '월', '화', '수', '목', '금', '토'].map((d, i) => '<option value="' + i + '"' + (Number(rule.weekday || 0) === i ? ' selected' : '') + '>' + d + '</option>').join('') +
      '</select></label><label class="rule-param">시각 <input type="time" value="' + escapeHtml(rule.time || '19:00') + '" data-rule-field="time"></label>';
  } else if (type === 'blog_alert') {
    params = '<label class="rule-param">변화 <input type="number" min="1" max="1000" value="' + Number(rule.threshold_percent || 50) + '" data-rule-field="threshold_percent"> % 이상</label>';
  }
  return '<div class="rule-row" data-rule>' +
      '<select data-rule-field="type">' +
        types.map((key) => '<option value="' + key + '"' + (key === type ? ' selected' : '') + '>' + AUTOMATION_TYPES[key].label + '</option>').join('') +
      '</select>' +
      params +
      '<label class="rule-param check"><input type="checkbox" data-rule-field="enabled"' + (rule.enabled === false ? '' : ' checked') + '> 사용</label>' +
      '<button type="button" class="icon-btn small" data-remove-rule title="규칙 삭제">✕</button>' +
    '</div>';
}

export function openAssistantForm(app, assistant) {
  const isEdit = Boolean(assistant);
  const role = assistant ? assistant.role : 'custom';
  const kind = getKind(role);
  const initialRules = assistant
    ? (readRules(assistant.automation_rules).length ? readRules(assistant.automation_rules) : getKind(role).defaultAutomation.map((r, i) => Object.assign({ id: 'rule-new-' + i }, r)))
    : getKind(role).defaultAutomation.map((r, i) => Object.assign({ id: 'rule-new-' + i }, r));
  let currentRules = initialRules.slice();
  let currentAvatar = readAvatar(assistant || { role, id: 'new-assistant' });
  let avatarTouched = false;

  const modal = openModal({
    title: isEdit ? '비서 정보 수정' : '새 비서 추가',
    subtitle: isEdit ? '이름·역할·자동화 규칙을 바꿀 수 있어요. 업무 기록은 그대로 남아요.' : '새 비서는 채팅과 업무 보드로 함께 일할 수 있어요.',
    wide: true,
    content:
      '<form class="form" id="assistant-form">' +
        '<div class="emoji-row" id="emoji-choices">' +
          EMOJI_CHOICES.map((e) => '<button type="button" class="emoji-choice' + (e === (assistant ? assistant.emoji : kind.emoji) ? ' active' : '') + '" data-emoji="' + e + '">' + e + '</button>').join('') +
        '</div>' +
        '<div class="field-row">' +
          '<label class="field grow"><span>이름</span><input name="name" required maxlength="40" value="' + escapeHtml(assistant ? assistant.name : '') + '" placeholder="예: 교육자료 관리 비서"></label>' +
          '<label class="field" style="max-width:110px"><span>이모지</span><input name="emoji" maxlength="4" value="' + escapeHtml(assistant ? assistant.emoji : kind.emoji) + '"></label>' +
        '</div>' +
        '<label class="field"><span>역할</span><select name="role">' +
          kindOptions().map((opt) => '<option value="' + opt.value + '"' + (opt.value === role ? ' selected' : '') + '>' + opt.emoji + ' ' + opt.label + ' — ' + opt.description + '</option>').join('') +
        '</select></label>' +
        '<div class="field-row">' +
          '<label class="field"><span>색상</span><input type="color" name="color" value="' + escapeHtml(assistant ? assistant.color : kind.color) + '"></label>' +
          '<label class="field"><span>책상 위치</span><select name="desk">' +
            DESK_SPOTS.map((spot) => {
              const match = assistant && spot.x !== null && Number(assistant.desk_x) === spot.x && Number(assistant.desk_z) === spot.z;
              return '<option value="' + spot.value + '"' + (match ? ' selected' : '') + '>' + spot.label + '</option>';
            }).join('') +
          '</select></label>' +
        '</div>' +
        '<div class="field"><span>3D 캐릭터 스타일</span>' +
          '<div class="avatar-grid" id="style-choices">' +
            CHARACTER_STYLE_ORDER.map((key) => {
              const style = CHARACTER_STYLES[key];
              return '<button type="button" class="avatar-choice' + (key === currentAvatar.style ? ' active' : '') + '" data-style="' + key + '" title="' + escapeHtml(style.description) + '">' +
                  '<span class="avatar-emoji" aria-hidden="true">' + style.emoji + '</span>' +
                  '<span class="avatar-choice-text"><strong>' + escapeHtml(style.label) + '</strong><small>' + escapeHtml(style.summary) + '</small></span>' +
                '</button>';
            }).join('') +
          '</div>' +
          '<p class="field-hint" id="style-hint">' + escapeHtml((CHARACTER_STYLES[currentAvatar.style] || CHARACTER_STYLES.classic).description) + '</p>' +
        '</div>' +
        '<div class="field"><span>액세서리</span>' +
          '<div class="avatar-grid accessory-grid" id="accessory-choices">' +
            CHARACTER_ACCESSORY_ORDER.map((key) => {
              const acc = CHARACTER_ACCESSORIES[key];
              return '<button type="button" class="acc-choice' + (key === currentAvatar.accessory ? ' active' : '') + '" data-accessory="' + key + '" title="' + escapeHtml(acc.description) + '">' + escapeHtml(acc.label) + '</button>';
            }).join('') +
          '</div>' +
          '<p class="field-hint">바꾸면 3D 비서실의 캐릭터가 바로 달라져요. 저장하면 이 비서에게 계속 기억돼요.</p>' +
        '</div>' + +
        '<label class="field"><span>상태</span><select name="status">' +
          STATUSES.map((s) => '<option value="' + s + '"' + (s === (assistant ? assistant.status : '대기') ? ' selected' : '') + '>' + s + '</option>').join('') +
        '</select></label>' +
        '<label class="field"><span>상태 말풍선 (선택)</span><input name="status_bubble" maxlength="60" value="' + escapeHtml(assistant ? assistant.status_bubble || '' : '') + '" placeholder="예: 오늘 일정을 정리했어요"></label>' +
        '<div class="field"><span>자동화 규칙</span>' +
          '<div class="rule-list" id="rule-list">' + currentRules.map(automationRow).join('') + '</div>' +
          '<button type="button" class="btn ghost small" id="add-rule">+ 규칙 추가</button>' +
          '<p class="field-hint">규칙은 비서실에 저장돼요. 실제 자동 실행은 피클의 예약 작업이 담당해요.</p>' +
        '</div>' +
      '</form>',
    footer: '<span></span><div class="foot-right"><button type="button" class="btn ghost" data-close>취소</button>' +
      '<button type="button" class="btn primary" id="save-assistant">' + (isEdit ? '저장' : '추가') + '</button></div>',
  });

  const form = modal.body.querySelector('#assistant-form');
  const emojiInput = form.querySelector('[name="emoji"]');
  const colorInput = form.querySelector('[name="color"]');
  const roleSelect = form.querySelector('[name="role"]');
  const ruleList = modal.body.querySelector('#rule-list');

  modal.body.querySelectorAll('[data-emoji]').forEach((btn) => {
    btn.addEventListener('click', () => {
      modal.body.querySelectorAll('[data-emoji]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      emojiInput.value = btn.getAttribute('data-emoji');
    });
  });

  /* ── 3D 캐릭터(스타일·액세서리) 선택 ─────────────────────── */
  const styleHint = modal.body.querySelector('#style-hint');

  function syncAvatarUi() {
    modal.body.querySelectorAll('[data-style]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-style') === currentAvatar.style);
    });
    modal.body.querySelectorAll('[data-accessory]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-accessory') === currentAvatar.accessory);
    });
    if (styleHint) styleHint.textContent = (CHARACTER_STYLES[currentAvatar.style] || CHARACTER_STYLES.classic).description;
  }

  modal.body.querySelectorAll('[data-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      avatarTouched = true;
      currentAvatar = { style: btn.getAttribute('data-style'), accessory: currentAvatar.accessory };
      syncAvatarUi();
    });
  });

  modal.body.querySelectorAll('[data-accessory]').forEach((btn) => {
    btn.addEventListener('click', () => {
      avatarTouched = true;
      currentAvatar = { style: currentAvatar.style, accessory: btn.getAttribute('data-accessory') };
      syncAvatarUi();
    });
  });

  let lastKind = getKind(roleSelect.value);
  roleSelect.addEventListener('change', () => {
    const nextKind = getKind(roleSelect.value);
    if (!isEdit) {
      // 사용자가 직접 고른 이모지·색상은 덮어쓰지 않습니다.
      if (!emojiInput.value || emojiInput.value === lastKind.emoji) emojiInput.value = nextKind.emoji;
      if (!colorInput.value || colorInput.value.toLowerCase() === lastKind.color.toLowerCase()) colorInput.value = nextKind.color;
      currentRules = nextKind.defaultAutomation.map((rule, index) => Object.assign({ id: 'rule-new-' + index }, rule));
      renderRules();
      modal.body.querySelectorAll('[data-emoji]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-emoji') === emojiInput.value));
    }
    // 캐릭터를 직접 고르지 않았다면 역할에 어울리는 기본 스타일로 바꿔 줍니다.
    if (!avatarTouched) {
      currentAvatar = defaultAvatarForRole(roleSelect.value, assistant ? assistant.id : 'new-assistant');
      syncAvatarUi();
    }
    lastKind = nextKind;
  });

  function collectRules() {
    const rows = Array.from(ruleList.querySelectorAll('[data-rule]'));
    return rows.map((row) => {
      const type = row.querySelector('[data-rule-field="type"]').value;
      const rule = { id: uuid(), type, enabled: row.querySelector('[data-rule-field="enabled"]').checked };
      row.querySelectorAll('[data-rule-field]').forEach((field) => {
        const name = field.getAttribute('data-rule-field');
        if (name === 'type' || name === 'enabled') return;
        if (field.type === 'number') rule[name] = Number(field.value || 0);
        else if (field.type === 'time') rule[name] = field.value;
        else if (name === 'weekday') rule[name] = Number(field.value);
      });
      return rule;
    });
  }

  function renderRules() {
    ruleList.innerHTML = currentRules.map(automationRow).join('');
    bindRules();
  }

  function bindRules() {
    ruleList.querySelectorAll('[data-rule-field="type"]').forEach((select) => {
      select.addEventListener('change', () => {
        currentRules = collectRules();
        const index = Array.from(ruleList.querySelectorAll('[data-rule]')).indexOf(select.closest('[data-rule]'));
        const type = select.value;
        currentRules[index] = { id: uuid(), type, enabled: true };
        if (type === 'schedule_reminder') currentRules[index].minutes_before = 10;
        if (type === 'daily_briefing' || type === 'stats_snapshot') currentRules[index].time = '07:00';
        if (type === 'weekly_report') { currentRules[index].weekday = 0; currentRules[index].time = '19:00'; }
        if (type === 'blog_alert') currentRules[index].threshold_percent = 50;
        renderRules();
      });
    });
    ruleList.querySelectorAll('[data-remove-rule]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const index = Array.from(ruleList.querySelectorAll('[data-rule]')).indexOf(btn.closest('[data-rule]'));
        currentRules = collectRules();
        currentRules.splice(index, 1);
        renderRules();
      });
    });
  }

  bindRules();
  modal.body.querySelector('#add-rule').addEventListener('click', () => {
    currentRules = collectRules();
    currentRules.push({ id: uuid(), type: 'daily_briefing', enabled: true, time: '07:00' });
    renderRules();
  });

  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);

  // 아이폰 키보드의 "이동/완료"로 폼이 제출되면 페이지가 새로고침되며 저장이 사라집니다.
  modal.body.querySelector('#assistant-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const saveBtn = modal.footer.querySelector('#save-assistant');
    if (saveBtn) saveBtn.click();
  });

  modal.footer.querySelector('#save-assistant').addEventListener('click', async () => {
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    if (!name) {
      toast('비서 이름을 적어 주세요.');
      return;
    }
    const spot = DESK_SPOTS.find((s) => s.value === data.get('desk')) || DESK_SPOTS[0];
    const row = {
      id: assistant ? assistant.id : uuid(),
      name,
      role: data.get('role'),
      emoji: String(data.get('emoji') || '🤖').trim().slice(0, 4) || '🤖',
      color: data.get('color') || getKind(data.get('role')).color,
      desk_x: spot.x,
      desk_z: spot.z,
      status: data.get('status'),
      status_bubble: String(data.get('status_bubble') || '').trim(),
      automation_rules: withAvatar(collectRules(), currentAvatar),
      is_active: assistant ? assistant.is_active !== false : true,
      created_at: assistant ? assistant.created_at : new Date().toISOString(),
    };
    try {
      await app.store.save('assistants', row);
      modal.close();
      app.toast(isEdit ? '비서 정보를 저장했어요.' : '새 비서를 추가했어요.', 'success');
      if (!isEdit && typeof app.selectAssistant === 'function') app.selectAssistant(row.id);
    } catch (err) {
      toast('저장하지 못했어요: ' + err.message, 'error');
    }
  });
}

export function openAssistantManager(app) {
  const modal = openModal({
    title: '비서 관리',
    subtitle: '새 비서를 추가하거나 기존 비서를 수정·비활성화할 수 있어요.',
    wide: true,
    content: '<div id="manager-body"></div>',
    footer: '<span class="meta-line">비활성화해도 업무·메시지 기록은 보존돼요.</span>' +
      '<div class="foot-right"><button type="button" class="btn primary" id="add-assistant">+ 새 비서 추가</button></div>',
  });

  function render() {
    const body = modal.body.querySelector('#manager-body');
    const assistants = app.state.assistants || [];
    const active = assistants.filter((a) => a.is_active !== false);
    const inactive = assistants.filter((a) => a.is_active === false);

    const row = (assistant, isActive) => '<div class="manager-row" data-assistant="' + escapeHtml(assistant.id) + '">' +
        '<div class="manager-avatar" style="background:' + escapeHtml(assistant.color) + '22">' + escapeHtml(assistant.emoji) + '</div>' +
        '<div class="manager-info">' +
          '<div class="manager-name"><strong>' + escapeHtml(assistant.name) + '</strong>' +
            '<span class="badge badge-muted">' + escapeHtml(roleLabel(assistant.role)) + '</span>' +
            '<span class="badge badge-muted" title="3D 캐릭터 스타일">' + escapeHtml((CHARACTER_STYLES[readAvatar(assistant).style] || CHARACTER_STYLES.classic).emoji + ' ' + avatarLabel(readAvatar(assistant))) + '</span>' +
            (isActive ? statusChip(assistant.status || '대기') : '<span class="badge badge-muted">비활성</span>') +
          '</div>' +
          '<p>' + escapeHtml(ruleSummary(assistant.automation_rules)) + '</p>' +
        '</div>' +
        '<div class="manager-actions">' +
          '<button type="button" class="btn ghost tiny" data-edit-assistant="' + escapeHtml(assistant.id) + '">수정</button>' +
          (isActive
            ? '<button type="button" class="btn ghost tiny danger-text" data-off-assistant="' + escapeHtml(assistant.id) + '">비활성</button>'
            : '<button type="button" class="btn ghost tiny" data-on-assistant="' + escapeHtml(assistant.id) + '">복구</button>') +
        '</div>' +
      '</div>';

    body.innerHTML =
      '<h3 class="section-title">근무 중인 비서 <span>' + active.length + '명</span></h3>' +
      (active.length ? active.map((a) => row(a, true)).join('') : '<p class="meta-line">아직 비서가 없어요.</p>') +
      (inactive.length
        ? '<h3 class="section-title muted">비활성 비서 <span>' + inactive.length + '명</span></h3>' + inactive.map((a) => row(a, false)).join('')
        : '');

    body.querySelectorAll('[data-edit-assistant]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const assistant = assistants.find((a) => String(a.id) === String(btn.getAttribute('data-edit-assistant')));
        if (!assistant) return;
        modal.close();
        openAssistantForm(app, assistant);
      });
    });

    body.querySelectorAll('[data-off-assistant]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const assistant = assistants.find((a) => String(a.id) === String(btn.getAttribute('data-off-assistant')));
        if (!assistant) return;
        const yes = await confirmModal({
          title: '비서 비활성화',
          message: '"' + assistant.name + '"을(를) 비서실에서 잠시 내릴까요? 3D 사무실에서 사라지지만 업무·메시지 기록은 그대로 보존되고 언제든 복구할 수 있어요.',
          confirmText: '비활성화',
          danger: true,
        });
        if (!yes) return;
        try {
          await app.store.patch('assistants', assistant.id, { is_active: false });
          render();
          app.toast('비서를 비활성화했어요. 기록은 보존돼요.', 'success');
        } catch (err) {
          toast('바꾸지 못했어요: ' + err.message, 'error');
        }
      });
    });

    body.querySelectorAll('[data-on-assistant]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-on-assistant');
        try {
          await app.store.patch('assistants', id, { is_active: true });
          render();
          app.toast('비서를 복구했어요.', 'success');
        } catch (err) {
          toast('복구하지 못했어요: ' + err.message, 'error');
        }
      });
    });
  }

  render();
  modal.footer.querySelector('#add-assistant').addEventListener('click', () => {
    modal.close();
    openAssistantForm(app, null);
  });
}
