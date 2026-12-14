/**
 * 👔 소장실 — 새 비서 · 새 업무 추천
 * ------------------------------------------------------------
 *  - 3D 소장실의 소장 캐릭터를 누르거나 상단 "소장" 버튼을 누르면 열립니다.
 *  - 소장이 느린학습자 배움연구소 & 쌤작업실 일상에 맞춰
 *    · 아직 없는 비서(학습자료 연구 · 가정·행정 · 홍보·콘텐츠)를 원클릭으로 추가
 *    · 지금 바로 맡길 만한 업무를 원클릭으로 "대기" 업무로 등록
 *  - 추천은 화면에서 계산해 보여 주기만 하고, 실제 저장은 버튼을 눌렀을 때만 합니다.
 */
import { escapeHtml, openModal, toast } from '../lib/ui.js';
import { uuid } from '../lib/store.js';
import { roleLabel, defaultAutomation } from '../assistants/registry.js';
import { withAvatar, defaultAvatarForRole } from '../lib/avatar.js';

/* 소장이 추천하는 새 비서 (아직 없는 역할만 추가) */
export const DIRECTOR_ASSISTANT_IDEAS = [
  {
    key: 'learning',
    name: '학습자료 연구 비서',
    role: 'learning',
    emoji: '📚',
    color: '#8f9bd4',
    pitch: '문장제·받아쓰기·기초학력 자료를 찾아 아이 수준에 맞춰 정리하고, 활동지 후보를 모아 와요.',
    greeting: '학습자료를 찾아 정리해 둘게요',
  },
  {
    key: 'admin',
    name: '가정·행정 비서',
    role: 'admin',
    emoji: '🧾',
    color: '#c98aa8',
    pitch: '가정통신문·제출 서류·학사일정 마감을 챙기고, 집안 살림 일정까지 한 줄로 정리해요.',
    greeting: '제출 서류와 마감일을 챙겨 둘게요',
  },
  {
    key: 'content',
    name: '홍보·콘텐츠 비서',
    role: 'content',
    emoji: '🎨',
    color: '#d4b25e',
    pitch: '블로그·인스타에 올릴 카드뉴스 문구와 홍보 이미지 아이디어를 미리 준비해요.',
    greeting: '이번 주 콘텐츠 초안을 준비할게요',
  },
];

/* 소장이 추천하는 이번 주 업무 (원클릭으로 "대기" 업무 등록) */
export const DIRECTOR_TASK_IDEAS = [
  {
    title: '이번 주 일정 정리',
    role: 'schedule',
    description: '이번 주(월~일) 학사·연구소 일정을 모아 정리하고, 시간이 겹치는 일정을 표시해 주세요.',
  },
  {
    title: '블로그 키워드 리서치',
    role: 'blog',
    description: '느린학습자·경계선지능·문장제·받아쓰기 관련 검색 키워드 10개와 검색 의도를 표로 정리해 주세요.',
  },
  {
    title: '송산초 가정통신문·일정 체크',
    role: 'school_event',
    description: '송산초 이번 주 가정통신문과 학사일정(행사·준비물·제출물)을 확인해 챙길 것만 뽑아 주세요.',
  },
  {
    title: '이번 주 학습자료 준비물 점검',
    role: 'learning',
    description: '이번 주 수업에 쓸 활동지·교구 목록을 만들고, 부족한 자료를 표시해 주세요.',
  },
  {
    title: '12월 학부모 상담 안내문 초안',
    role: 'admin',
    description: '12월 학부모 상담 일정과 준비사항을 담은 안내문 초안을 써 주세요. (가정통신문 문체)',
  },
];

/* 집중 근무 모드 기본 종료 시각 (지금부터 1시간 뒤) */
function defaultFocusTime(now = new Date()) {
  const target = new Date(now.getTime() + 60 * 60000);
  const pad = (v) => String(v).padStart(2, '0');
  return pad(target.getHours()) + ':' + pad(target.getMinutes());
}

function focusTimeLabel(until) {
  if (!until) return '';
  const d = new Date(Number(until));
  if (Number.isNaN(d.getTime())) return '';
  const pad = (v) => String(v).padStart(2, '0');
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}

/* 지시 내용 → 행동 모드 (앱과 같은 규칙) */
const FOCUS_MODES = {
  work: { emoji: '💼', label: '집중 근무', sample: '오후까지 집중 업무', desc: '모든 비서가 각자 책상에서 집중 근무 중이에요' },
  cafe: { emoji: '☕', label: '카페 티타임', sample: '카페에서 다 같이 티타임', desc: '모든 비서가 사내 카페 8석에 앉아 ☕ 티타임을 즐기는 중이에요' },
  rest: { emoji: '🛋️', label: '휴식', sample: '잠깐 다 같이 쉬자', desc: '모든 비서가 휴게실·라운지에서 잠시 쉬는 중이에요' },
};

export function parseDirectiveMode(text) {
  const s = String(text || '').toLowerCase();
  if (!s.trim()) return 'work';
  const cafeWords = ['카페', '티타임', '티 타임', '커피', '라떼', '아메리카노', '에스프레소', '스타벅스',
    '차 한잔', '차한잔', '한잔', '마시', '브레이크타임', 'coffee', 'cafe', 'latte', 'tea time'];
  const restWords = ['휴게실', '낮잠', '취침', '수면', '휴식', '쉬어', '쉬자', '쉽시다', '쉬는', '충전',
    'rest', 'nap', 'sleep', 'break'];
  if (cafeWords.some((k) => s.indexOf(k) >= 0)) return 'cafe';
  if (restWords.some((k) => s.indexOf(k) >= 0)) return 'rest';
  return 'work';
}

function focusModeKey(focus) {
  if (focus && (focus.mode === 'cafe' || focus.mode === 'rest' || focus.mode === 'work')) return focus.mode;
  return parseDirectiveMode(focus && focus.directive);
}

/* 빠른 선택 칩 — 지시 내용과 서로 연동됩니다 */
function focusChipsHtml(selected) {
  return '<div class="focus-chips" role="group" aria-label="지시 빠른 선택">' +
    Object.keys(FOCUS_MODES).map((key) => {
      const meta = FOCUS_MODES[key];
      return '<button type="button" class="focus-chip' + (key === selected ? ' is-on' : '') +
        '" data-focus-chip="' + key + '" data-sample="' + escapeHtml(meta.sample) + '">' +
        meta.emoji + ' ' + meta.label + '</button>';
    }).join('') +
  '</div>';
}

/* 📢 전체 업무 지시 (집중 근무 · ☕ 카페 티타임 · 🛋️ 휴식) 카드 */
function focusCardHtml(app) {
  const focus = (app && app.focus) || { active: false };
  if (focus.active) {
    const meta = FOCUS_MODES[focusModeKey(focus)] || FOCUS_MODES.work;
    return '<section class="focus-card is-active" id="focus-card" data-focus-mode="' + focusModeKey(focus) + '">' +
        '<div class="focus-card-head">' +
          '<span class="focus-badge">' + meta.emoji + ' ' + meta.label + ' 중</span>' +
          '<strong class="focus-directive">' + escapeHtml(focus.directive || meta.label) + '</strong>' +
        '</div>' +
        '<p class="focus-meta">' + escapeHtml(meta.desc) + ' · ' +
          escapeHtml(focusTimeLabel(focus.until)) + '에 자동으로 풀려요</p>' +
        '<button type="button" class="btn ghost small" data-focus-stop>' +
          (focusModeKey(focus) === 'work' ? '집중 근무 해제' : meta.label + ' 해제') + '</button>' +
      '</section>';
  }
  return '<section class="focus-card" id="focus-card">' +
      '<h3 class="section-title">📢 전체 업무 지시 <span>집중 근무 모드 · 카페 티타임 · 휴식</span></h3>' +
      '<p class="focus-meta">지시 내용을 읽고 비서들이 알맞게 움직여요. ' +
        '예) “카페에서 티타임” → 사내 카페 8석에 앉아 ☕ 티타임 · ' +
        '“휴게실에서 낮잠” → 휴게실·라운지에서 휴식 · 그 밖의 업무 지시 → 각자 책상에서 집중 근무</p>' +
      focusChipsHtml('work') +
      '<form class="focus-form" id="focus-form">' +
        '<label class="field focus-field"><span>지시 내용</span>' +
          '<input type="text" name="directive" maxlength="60" autocomplete="off" placeholder="예: 카페에서 다 같이 티타임"></label>' +
        '<label class="field focus-field time"><span>종료 시각</span>' +
          '<input type="time" name="until" value="' + defaultFocusTime() + '"></label>' +
        '<button type="submit" class="btn primary small" data-focus-start>전체 지시 시작</button>' +
      '</form>' +
    '</section>';
}

function activeAssistants(app) {
  return (app.state.assistants || []).filter((a) => a.is_active !== false);
}

/* 역할에 맞는 비서 (없으면 지금 근무 중인 첫 비서) */
export function pickAssistantForRole(app, role) {
  const list = activeAssistants(app);
  return list.find((a) => a.role === role) || list[0] || null;
}

function roleHasAssistant(app, role) {
  return activeAssistants(app).some((a) => a.role === role);
}

function pendingTaskTitles(app) {
  return new Set(
    (app.state.tasks || [])
      .filter((t) => t.status === '대기' || t.status === '진행 중')
      .map((t) => String(t.title || ''))
  );
}

/* 새 비서 원클릭 추가 */
export async function addDirectorAssistant(app, key) {
  const idea = DIRECTOR_ASSISTANT_IDEAS.find((item) => item.key === key);
  if (!idea) return null;
  if (roleHasAssistant(app, idea.role)) {
    toast('이미 ' + roleLabel(idea.role) + ' 비서가 근무 중이에요.', 'info');
    return null;
  }
  const id = uuid();
  const row = {
    id,
    name: idea.name,
    role: idea.role,
    emoji: idea.emoji,
    color: idea.color,
    desk_x: null,
    desk_z: null,
    status: '대기',
    status_bubble: idea.greeting,
    automation_rules: withAvatar(defaultAutomation(idea.role), defaultAvatarForRole(idea.role, id)),
    is_active: true,
    created_at: new Date().toISOString(),
  };
  await app.store.save('assistants', row);
  toast('달붕이: "' + idea.name + '"을(를) 쌤작업실 대표님 비서실에 들였어요.', 'success', 3800);
  if (typeof app.selectAssistant === 'function') app.selectAssistant(row.id);
  return row;
}

/* 새 업무 원클릭 등록 (대기 업무) */
export async function addDirectorTask(app, index) {
  const idea = DIRECTOR_TASK_IDEAS[index];
  if (!idea) return null;
  const assistant = pickAssistantForRole(app, idea.role);
  if (!assistant) {
    toast('맡길 비서가 아직 없어요. 먼저 새 비서를 추가해 주세요.', 'error');
    return null;
  }
  const task = await app.createTask({
    assistant_id: assistant.id,
    title: idea.title,
    description: idea.description,
    status: '대기',
  });
  toast('달붕이: "' + idea.title + '" 업무를 ' + assistant.name + '에게 맡겼어요.', 'success', 3800);
  return task;
}

export function openDirectorRecommendations(app) {
  const modal = openModal({
    title: '👔 소장실 — 쌤작업실 대표님',
    subtitle: '달붕이가 쌤작업실 대표님께 새 비서·새 업무를 추천드려요.',
    wide: true,
    content: '<div id="director-body"></div>',
    footer: '<span class="meta-line">소장님 결재는 버튼 한 번이면 돼요.</span>' +
      '<div class="foot-right"><button type="button" class="btn primary" data-close>확인</button></div>',
  });

  const body = modal.body.querySelector('#director-body');

  function render() {
    const assistants = activeAssistants(app);
    const pending = pendingTaskTitles(app);
    const pendingCount = (app.state.tasks || []).filter((t) => t.status === '대기').length;
    const working = assistants.filter((a) => a.status === '진행 중' || a.status === '검토 대기').length;

    body.innerHTML =
      focusCardHtml(app) +

      '<div class="director-hero">' +
        '<div class="director-hero-mark" aria-hidden="true">👔</div>' +
        '<div class="director-hero-text">' +
          '<strong>쌤작업실 대표님, 달붕이가 골라 왔어요</strong>' +
          '<p>지금 근무 중인 비서 <b>' + assistants.length + '명</b> · 일하는 중 <b>' + working + '명</b> · 대기 업무 <b>' + pendingCount + '건</b></p>' +
          '<p class="meta-line">느린학습자 배움연구소와 쌤작업실 일상에 맞춰, 필요한 비서와 이번 주에 바로 맡길 업무를 준비했어요.</p>' +
        '</div>' +
      '</div>' +

      '<h3 class="section-title">새 비서 추천 <span>' + DIRECTOR_ASSISTANT_IDEAS.length + '가지</span></h3>' +
      '<div class="director-grid">' +
        DIRECTOR_ASSISTANT_IDEAS.map((idea) => {
          const exists = roleHasAssistant(app, idea.role);
          return '<div class="idea-card' + (exists ? ' is-done' : '') + '" data-idea="' + idea.key + '">' +
              '<div class="idea-head">' +
                '<span class="idea-emoji" aria-hidden="true">' + idea.emoji + '</span>' +
                '<div class="idea-title"><strong>' + escapeHtml(idea.name) + '</strong>' +
                  '<small>' + escapeHtml(roleLabel(idea.role)) + '</small></div>' +
              '</div>' +
              '<p class="idea-pitch">' + escapeHtml(idea.pitch) + '</p>' +
              (exists
                ? '<span class="badge badge-muted">이미 근무 중</span>'
                : '<button type="button" class="btn primary small" data-director-add="' + idea.key + '">➕ 원클릭 추가</button>') +
            '</div>';
        }).join('') +
      '</div>' +

      '<h3 class="section-title">새 업무 추천 <span>' + DIRECTOR_TASK_IDEAS.length + '건</span></h3>' +
      '<div class="director-grid">' +
        DIRECTOR_TASK_IDEAS.map((idea, index) => {
          const owner = pickAssistantForRole(app, idea.role);
          const done = pending.has(idea.title);
          return '<div class="idea-card task-idea' + (done ? ' is-done' : '') + '" data-task-idea="' + index + '">' +
              '<div class="idea-head">' +
                '<span class="idea-emoji" aria-hidden="true">🗂</span>' +
                '<div class="idea-title"><strong>' + escapeHtml(idea.title) + '</strong>' +
                  '<small>' + escapeHtml(owner ? owner.emoji + ' ' + owner.name : '맡을 비서 없음') + '</small></div>' +
              '</div>' +
              '<p class="idea-pitch">' + escapeHtml(idea.description) + '</p>' +
              (done
                ? '<span class="badge badge-info">이미 대기 중</span>'
                : '<button type="button" class="btn ghost small" data-director-task="' + index + '"' + (owner ? '' : ' disabled') + '>대기 업무로 등록</button>') +
            '</div>';
        }).join('') +
      '</div>';

    /* 📢 전체 업무 지시 (집중 근무 · ☕ 카페 티타임 · 🛋️ 휴식) */
    const focusForm = body.querySelector('#focus-form');
    const focusInput = focusForm ? focusForm.querySelector('[name="directive"]') : null;
    const chips = [...body.querySelectorAll('[data-focus-chip]')];
    const syncChips = () => {
      const key = focusInput ? parseDirectiveMode(focusInput.value) : 'work';
      chips.forEach((chip) => {
        chip.classList.toggle('is-on', chip.getAttribute('data-focus-chip') === key);
      });
      return key;
    };
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        if (!focusInput) return;
        focusInput.value = chip.getAttribute('data-sample') || '';
        syncChips();
        focusInput.focus();
      });
    });
    if (focusInput) focusInput.addEventListener('input', syncChips);
    if (focusForm) {
      focusForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const data = new FormData(focusForm);
        const directive = String(data.get('directive') || '').trim();
        const result = app.startFocusMode({
          directive,
          time: String(data.get('until') || ''),
        });
        if (!result || result.ok === false) {
          toast((result && result.message) || '전체 지시를 시작하지 못했어요.', 'error');
          return;
        }
        const modeKey = (result.focus && result.focus.mode) || parseDirectiveMode(directive);
        const meta = FOCUS_MODES[modeKey] || FOCUS_MODES.work;
        toast(meta.emoji + ' 전체 지시를 내렸어요. ' + meta.desc + '.', 'success', 4200);
        render();
        if (directive && app.store) {
          const list = activeAssistants(app);
          Promise.all(list.map(async (assistant) => {
            try {
              const now = new Date().toISOString();
              const task = await app.store.save('tasks', {
                id: uuid(),
                assistant_id: assistant.id,
                title: '📢 [전체 지시] ' + (directive.length > 36 ? directive.slice(0, 36) + '…' : directive),
                description: directive,
                status: '대기',
                result_summary: '',
                result_data: {},
                created_at: now,
                updated_at: now,
              });
              await app.store.save('assistant_messages', {
                id: uuid(),
                assistant_id: assistant.id,
                sender: 'user',
                content: '📢 [전체 지시] ' + directive,
                task_id: task && task.id ? task.id : null,
                created_at: now,
              });
            } catch (_) {
              /* 개별 전달 실패 시 나머지 비서 전달 계속 */
            }
          }));
        }
      });
    }
    const focusStop = body.querySelector('[data-focus-stop]');
    if (focusStop) {
      focusStop.addEventListener('click', () => {
        app.stopFocusMode();
        toast('전체 지시를 해제했어요. 비서들이 다시 자유롭게 움직여요.', 'info');
        render();
      });
    }

    body.querySelectorAll('[data-director-add]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const row = await addDirectorAssistant(app, btn.getAttribute('data-director-add'));
          if (row) modal.close();
        } catch (err) {
          btn.disabled = false;
          toast('비서를 추가하지 못했어요: ' + err.message, 'error');
        }
      });
    });

    body.querySelectorAll('[data-director-task]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          await addDirectorTask(app, Number(btn.getAttribute('data-director-task')));
        } catch (err) {
          toast('업무를 등록하지 못했어요: ' + err.message, 'error');
        }
        render();
      });
    });
  }

  render();
  const close = modal.footer.querySelector('[data-close]');
  if (close) close.addEventListener('click', modal.close);
  return modal;
}
