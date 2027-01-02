/**
 * 6F 회의실 · 4자 비교 & 채택 → 역할 분담
 * ------------------------------------------------------------
 *  · 쌤작업실 대표가 안건을 한 번 던지면 피클·뮤즈·클로드·지피티가 각자의 관점으로 답합니다.
 *  · 로그인 상태에서는 ai-chat(Gemini)으로 세 관점을 병렬 생성하고,
 *    연결이 안 되면 역할별 프롬프트 초안을 즉시 만들어 비교할 수 있게 합니다.
 *  · 채택하면 6F 타임라인에 "채택 완료 → 합동 회의 시작"과 역할 분담 카드가 남고,
 *    실제 할 일(tasks)과 브리지 대기열(room_messages)에 등록됩니다.
 */

export const PERSONAS = [
  {
    id: 'pickle', name: '피클', emoji: '🥒', color: '#7fbfa8',
    lens: '현장·실무/실행',
    tagline: '학교 현장에서 내일 바로 쓰는 순서와 준비물',
  },
  {
    id: 'muse', name: '느림표', emoji: '🐢', color: '#439b62',
    lens: '인스타·스레드·릴스 콘텐츠 & SNS 성장',
    tagline: '@setstudioo 콘텐츠 기획과 성장 전략',
  },
  {
    id: 'claude', name: '클로드', emoji: '🛠', color: '#8d7cc4',
    lens: '논리·구조/개발',
    tagline: '위계·검증·자동화로 튼튼하게',
  },
  {
    id: 'gpt', name: '지피티', emoji: '✨', color: '#6fbf8a',
    lens: '분석·자료조사/자동화',
    tagline: '자료를 모아 비교하고 반복 작업을 줄이기',
  },
];

export function personaOf(id) {
  return PERSONAS.find((p) => p.id === id) || PERSONAS[0];
}

export function newSessionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 's-' + Date.now() + '-' + Math.floor(Math.random() * 100000);
}

/* ai-chat 은 assistant_id 가 실제 assistants 행이어야 저장까지 합니다.
 * 회의 답변은 회의실(room_messages)에만 남기면 되므로, 존재하지 않는 UUID를 보내
 * 답변만 받고 피클 채팅방은 건드리지 않습니다. */
const VIRTUAL_ASSISTANT_ID = '00000000-0000-4000-8000-000000000000';

function personaPrompt(persona, question) {
  return [
    '[역할] ' + persona.name + ' — ' + persona.lens + ' (' + persona.tagline + ')',
    '[질문] ' + question,
    '[답변 형식] ① 한 줄 제안 ② 이렇게 만든다(3단계) ③ 장점/주의 ④ 다음 행동. 6문장 이내.',
    '[중요] 한국어로. 쌤작업실(충남 당진 송산초 교사, 느린학습자 배움연구소 @setstudioo 운영)이 바로 쓸 수 있게 구체적으로. 다른 역할과 겹치지 않는 관점으로.',
  ].join('\n');
}

/** 역할별 로컬 초안 (AI 연결 전에도 비교 가능) */
export function localDraft(persona, question, state = {}) {
  const tasks = Array.isArray(state.tasks) ? state.tasks : [];
  const open = tasks.filter((t) => t.status !== '완료');
  const review = tasks.filter((t) => t.status === '검토 대기');
  const agendas = state.blogTopics || [];
  const topic = agendas.length ? agendas[0].topic_title : '';
  const q = String(question || '').slice(0, 40);
  const drafts = {
    pickle: [
      '현장에서 바로 쓸 수 있는 순서로 잡았어요.',
      '① 대상(학년·인원)과 장면을 먼저 정하고, 지금 대기 업무 ' + open.length + '건 중 붙는 것부터 정리',
      '② 배포·설명·풀이를 한 세트로 만들고 준비물(인쇄·실물자료) 체크',
      '③ 수업 뒤 5분 회수로 안 된 부분만 표시',
      '장점: 내일 바로 투입 / 주의: 준비물·인쇄 시간 먼저 확보',
      '다음 행동: 대상만 정해 주세요.',
    ],
    muse: [
      '릴스 1편 + 스레드 3개 + 피드 1장으로 묶는 걸 추천해요.',
      '① 첫 3초 훅: "' + (q || '이 장면') + '"을(를) 아이 반응으로 보여주기',
      '② 3컷 구성(문제 → 장면 → 한 줄 정리)으로 릴스 뼈대 잡기',
      '③ 스레드는 릴스 요약 + 질문 하나로 대화 유도, 피드는 표지 카드 1장',
      '장점: @setstudioo 톤 유지하며 저장·공유 유도 / 주의: 카드뉴스보다 릴스 우선',
      '다음 행동: 이번 주 업로드 요일만 정해 주세요.',
    ],
    claude: [
      '요구를 3단계 위계로 쪼개고 각 단계 검증 기준을 붙이겠습니다.',
      '① 입력(자료·질문) → 처리(규칙) → 출력(결과물)으로 나누기',
      '② 각 단계에 확인 항목 1개씩(중복 없음·학년 표기 없음·글자 깨짐 없음)',
      '③ 자동 점검 스크립트와 로그를 남겨 재현 가능하게',
      '장점: 같은 실수를 반복하지 않음 / 주의: 검증 항목이 늘면 느려짐',
      '다음 행동: 꼭 지켜야 할 규칙 1개만 알려 주세요.',
    ],
    gpt: [
      '비슷한 사례를 모아 비교표로 정리하는 게 빠릅니다.',
      '① 참고 자료 5개를 모아 공통점·차이점 표로',
      '② 우리 상황에 맞는 것만 남기고 나머지는 이유와 함께 제외',
      '③ 반복되는 부분은 템플릿·자동화 후보로 표시',
      '장점: 근거가 남음 / 주의: 출처 확인 없는 인용 금지',
      '다음 행동: 참고할 자료 링크를 주시면 바로 정리할게요.',
    ],
  };
  const lines = drafts[persona.id] || drafts.pickle;
  return lines.join('\n');
}

/** 네 관점의 답변을 병렬로 준비합니다. */
export async function askFour(app, question, opts = {}) {
  const q = String(question || '').trim();
  const results = PERSONAS.map((persona) => ({ persona, text: '', source: 'pending', error: null }));
  if (!q) return results;
  const store = app && app.store;
  const canAsk = !!(store && typeof store.invokeAiChat === 'function' && store.session);
  const jobs = PERSONAS.map(async (persona, index) => {
    if (!canAsk) {
      results[index].text = localDraft(persona, q, app && app.state);
      results[index].source = 'draft';
      if (typeof opts.onAnswer === 'function') opts.onAnswer(results[index], index);
      return results[index];
    }
    try {
      const data = await store.invokeAiChat({
        assistant_id: VIRTUAL_ASSISTANT_ID,
        role: 'compare',
        assistant_name: persona.name + '(' + persona.lens + ')',
        message: personaPrompt(persona, q),
        history: Array.isArray(opts.history) ? opts.history.slice(-4) : [],
      });
      const text = data && data.reply ? String(data.reply).trim() : '';
      if (text) {
        results[index].text = text;
        results[index].source = 'ai';
      } else {
        results[index].text = localDraft(persona, q, app && app.state);
        results[index].source = 'draft';
        results[index].error = 'AI 응답 없음';
      }
    } catch (err) {
      results[index].text = localDraft(persona, q, app && app.state);
      results[index].source = 'draft';
      results[index].error = String(err && err.message ? err.message : err);
    }
    if (typeof opts.onAnswer === 'function') opts.onAnswer(results[index], index);
    return results[index];
  });
  await Promise.all(jobs);
  return results;
}

/** 채택한 안을 4명의 역할 분담으로 나눕니다. */
export function buildAssignments(adopted, question) {
  const q = String(question || '').slice(0, 60);
  const summary = String(adopted && adopted.text ? adopted.text : '').split('\n')[0].slice(0, 90);
  const base = {
    pickle: {
      owner: '피클', emoji: '🥒', color: '#7fbfa8', title: '현장 실행 · 준비물 · 배포',
      steps: ['대상(학년·인원)과 수업 장면 확정', '준비물·인쇄·배포 순서 체크리스트', '수업 뒤 회수·피드백 정리'],
    },
    muse: {
      owner: '느림표', emoji: '🐢', color: '#439b62', title: '인스타·스레드·릴스 콘텐츠',
      steps: ['릴스 3컷 구성(첫 3초 훅 포함)', '스레드 3개 + 피드 카드 문구', '업로드 요일·시간 정하고 예약'],
    },
    claude: {
      owner: '클로드', emoji: '🛠', color: '#8d7cc4', title: '구조 · 검증 · 자동화',
      steps: ['요구를 3단계 위계로 분해', '검증 항목(중복·학년표기·글자깨짐) 점검', '재현 가능한 로그·스크립트 남기기'],
    },
    gpt: {
      owner: '지피티', emoji: '✨', color: '#6fbf8a', title: '자료조사 · 비교 · 자동화',
      steps: ['참고 자료 5개 수집·비교표', '우리 상황에 맞는 것만 선별', '반복 작업 템플릿 후보 정리'],
    },
  };
  return Object.keys(base).map((key) => Object.assign({
    key,
    agenda: q,
    basis: summary,
  }, base[key]));
}

/** 회의록 텍스트 */
export function meetingMinutes(question, answers, adopted, assignments) {
  const lines = [];
  lines.push('# 6F 회의실 회의록');
  lines.push('');
  lines.push('안건: ' + question);
  lines.push('작성: ' + new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }));
  lines.push('');
  (answers || []).forEach((a) => {
    lines.push('## ' + a.persona.emoji + ' ' + a.persona.name + ' (' + a.persona.lens + ')');
    lines.push(a.text || '');
    lines.push('');
  });
  if (adopted) {
    lines.push('## ✅ 대표님 채택');
    lines.push(adopted.persona.emoji + ' ' + adopted.persona.name + ' 안으로 진행');
    lines.push('');
    lines.push('## 역할 분담');
    (assignments || []).forEach((a) => {
      lines.push('- [' + a.owner + ' 담당] ' + a.title);
      a.steps.forEach((s, i) => lines.push('  ' + (i + 1) + ') ' + s));
    });
  }
  return lines.join('\n');
}
