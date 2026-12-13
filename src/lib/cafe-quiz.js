/**
 * 카페 키오스크 — 오늘의 느린학습자 · 기초학력 O·X 퀴즈
 * ------------------------------------------------------------
 *  · 매일 같은 문제(날짜 기준)를 보여 주고, 정답이면 따뜻한 해설을 함께 읽어요.
 *  · 현장 교사 눈높이의 5~8문제 은행. 정답을 맞히면 3D 아바타에 황금 왕관이 씌워집니다.
 */

export const QUIZ_BANK = [
  {
    id: 'iq-range',
    question: '경계선 지능(느린 학습자)은 지능지수(IQ)가 대략 70~85 사이인 경우를 말해요.',
    answer: true,
    explain: '지능검사 결과가 70~85 정도로 또래 평균보다 낮은 경우를 흔히 경계선 지능이라고 해요. 숫자 하나로 아이를 규정하기보다, 지금 무엇이 어렵고 무엇을 도와주면 되는지를 보는 것이 중요합니다.',
  },
  {
    id: 'dyslexia',
    question: '난독증은 눈이 나빠서 글자가 흐리게 보이는 것이다.',
    answer: false,
    explain: '난독증은 시력 문제가 아니라, 뇌가 글자와 소리를 연결하는 방식의 차이에서 와요. 안경으로는 해결되지 않고, 소리와 글자를 짝지어 주는 음운 인식·해독 연습이 도움이 됩니다.',
  },
  {
    id: 'dictation-fix',
    question: '받아쓰기를 틀린 아이에게는 정답을 바로 써 주는 것이 가장 좋다.',
    answer: false,
    explain: '정답만 써 주면 “왜 틀렸는지”를 배우지 못해요. 어떤 소리를 놓쳤는지 함께 짚고, 한 번 더 들어 보게 하면 다음에 스스로 고칠 힘이 생깁니다.',
  },
  {
    id: 'one-step',
    question: '설명은 한 번에 하나씩, 짧고 구체적으로 나눠 주면 이해가 높아진다.',
    answer: true,
    explain: '작업 기억이 작은 아이에게 긴 설명은 한꺼번에 쌓여요. “먼저 → 그다음”으로 나누고, 말과 그림을 함께 보여 주면 훨씬 잘 따라옵니다.',
  },
  {
    id: 'where-stuck',
    question: '아이가 문제를 틀리면 “어디까지 이해했는지”를 먼저 확인하는 것이 좋다.',
    answer: true,
    explain: '틀린 지점은 출발점이에요. “여기까지는 알겠어?”로 멈춤 지점을 찾으면, 그 앞부터 다시 가르칠 수 있습니다. 처음부터 다시 설명하는 것보다 훨씬 따뜻하고 효율적이에요.',
  },
  {
    id: 'safety-first',
    question: '기초학력 지도에서 정서적 안전감은 학습보다 나중에 챙길 일이다.',
    answer: false,
    explain: '불안하면 뇌가 배우기 어려워져요. “틀려도 괜찮다”는 안전감이 먼저 있고, 그 위에 학습이 쌓입니다. 안전감은 학습의 준비물이지 보너스가 아니에요.',
  },
  {
    id: 'clock-principle',
    question: '시계 읽기는 “몇 시”와 “몇 분”을 따로 외우는 것보다, 출발과 도착의 원리로 이해하는 것이 오래간다.',
    answer: true,
    explain: '긴바늘이 어디에서 출발해 어디에 도착했는지 보면 “몇 분”이 보여요. 원리를 이해하면 처음 보는 문제에도 스스로 적용할 수 있습니다.',
  },
  {
    id: 'same-speed',
    question: '모든 아이에게 같은 속도와 같은 분량을 주는 것이 공평하다.',
    answer: false,
    explain: '공평은 “같은 것”이 아니라 “필요한 만큼”이에요. 분량을 줄이고 시간을 주어도 성취는 같을 수 있어요. 아이마다 다른 출발선을 인정하는 것이 공평합니다.',
  },
];

export function todayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return '' + y + m + day;
}

/** 오늘의 문제 1개 (날짜 기준이라 같은 날 다시 열어도 같은 문제) */
export function pickTodayQuiz(date = new Date()) {
  const key = todayKey(date);
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) % 1000000007;
  return QUIZ_BANK[hash % QUIZ_BANK.length];
}

export function answerQuiz(quiz, choice) {
  const correct = !!quiz && choice === quiz.answer;
  return {
    correct,
    label: choice ? 'O' : 'X',
    message: correct
      ? '딱 맞혔어요! 오늘도 아이들의 배움을 잘 알아보고 계시네요 👑'
      : '아쉽지만 괜찮아요. 해설을 함께 읽어 보면 오늘의 공부가 됩니다 🌱',
    explain: quiz ? quiz.explain : '',
  };
}
