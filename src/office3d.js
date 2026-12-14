/**
 * AI 비서실 · 8층 빌딩 3D 디오라마
 * ------------------------------------------------------------
 *  1F 카페(공개 · 메타버스) / 2F 피클 / 3F 뮤즈 / 4F 클로드 / 5F 지피티
 *  6F 회의실(4자 비교) / 7F 대표실(쌤작업실) / 8F 스카이라운지 자료실(공개)
 *  · 따뜻한 클레이 미니어처 디오라마 · 층마다 다른 인테리어(미팅룸·휴게실·탕비실)
 *  · 캐릭터는 말랑한 클레이 마스코트 · 층별 A* 이동
 *  · 1F·8F는 방문객 아바타가 걸어 다니는 메타버스 공간
 */
import * as THREE from 'three';
import { readAvatar } from './lib/avatar.js';
import {
  ROOM, HALF_W, HALF_D, C, clay, shade, woodTexture, herringboneTexture, tileTexture, marbleTexture, rugTexture, dashboardTexture,
  signTexture, boardTexture, mealTexture, menuBoardTexture, kioskScreenTexture, box, board, ball, cyl, plane, contactShadow,
  buildShell, plant, pendantLamp, floorLamp, mugSet, keyboard, laptop, chair, stool, armchair,
  sofa, daybed, roundTable, longTable, shelf, bookRow, trophy, coffeeCounter, espressoMachine,
  dessertCase, fridge, waterPurifier, pantryCounter, glassWall, wallSign, wallBoard, paperStack,
  stamp, doormat, neonSign, whiteboard, easel, serverRack, approvalPapers, makeMascot, makeCanvas, canvasTexture,
  loungeChair, bistroChair, archMirror, monstera, oliveTree, wainscot, ledStrip, pictureLight, sunbeam,
  kioskStand, sleepingCat, goldCrown, manekiNeko, bookStack, telescope, postbox, marblePlinth, glowSprite,
} from './three/diorama.js';
import { FloorNav } from './three/nav.js';

const FLOOR_HEIGHT = 4.9;
const floorY = (n) => (n - 1) * FLOOR_HEIGHT;
const FLOOR_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8];
const STATUS_ANIM = { '대기': 'idle', '진행 중': 'work', '검토 대기': 'review', '완료': 'done' };
export const PUBLIC_FLOORS = [1, 8];

/* 사람 스타일 키(예전 데이터) → 클레이 마스코트 종류 */
export const STYLE_KIND = {
  classic: 'bear',
  bob: 'bunny',
  ponytail: 'fox',
  parted: 'cat',
  glasses_pro: 'sprout',
};

/**
 * 2F 피클실 기본 상주 비서 6명.
 * 로그인 전(방문객)이거나 비서 데이터를 아직 못 받은 상태에서도
 * 2F 책상이 비어 보이지 않도록, 비어 있는 자리를 이 상주 명단으로 채웁니다.
 */
export const RESIDENT_STAFF = [
  { id: 'resident-schedule', name: '일정관리', role: 'schedule', emoji: '📅', color: '#e08a5b', status: '진행 중', kind: 'bear', accessory: 'glasses' },
  { id: 'resident-blog', name: '블로그관리', role: 'blog', emoji: '📊', color: '#7aa8a0', status: '진행 중', kind: 'bunny', accessory: 'none' },
  { id: 'resident-school', name: '학교행사', role: 'school_event', emoji: '🏫', color: '#6b9ed4', status: '검토 대기', kind: 'fox', accessory: 'glasses' },
  { id: 'resident-todo', name: '해야할일', role: 'todo', emoji: '✅', color: '#d49a56', status: '진행 중', kind: 'cat', accessory: 'none' },
  { id: 'resident-writing', name: '글정리', role: 'writing', emoji: '✍️', color: '#9b7fd4', status: '완료', kind: 'sprout', accessory: 'necktie' },
  { id: 'resident-worksheet', name: '학습지', role: 'worksheet', emoji: '📝', color: '#e0798c', status: '진행 중', kind: 'turtle', accessory: 'none' },
];

export const FLOOR_INFO = {
  1: {
    id: 1, num: '1F', name: '카페', sub: '누구나 입장 · 스터디룸 · 공개 방명록',
    eyebrow: 'CAFE · OPEN TO EVERYONE',
    desc: '따뜻한 우드 카페 · 스터디룸 · 의자에 앉아 이야기하는 손님 · 방명록 · 자료신청방',
    public: true, wall: '#f4e7d4', slab: '#dfc9ab',
  },
  2: {
    id: 2, num: '2F', name: '피클', sub: '달붕이 & 피클 비서실 · 세이지 연구실',
    eyebrow: 'PICKLE · AI SECRETARY OFFICE',
    desc: '세이지·화이트 연구실 · 6 비서 + 달붕이 총괄석 · 피클 회의실 · 휴게실 · 탕비실',
    public: false, wall: '#e7efe6', slab: '#ccdcc8',
  },
  3: {
    id: 3, num: '3F', name: '뮤즈', sub: '크리에이티브 스튜디오',
    eyebrow: 'MUSE · CREATIVE STUDIO',
    desc: '인스타·스레드 네온 전광판 · 촬영 스튜디오 · 4석 데스크 · 휴게실 · 탕비실',
    public: false, wall: '#f3e2ea', slab: '#e3c8d4',
  },
  4: {
    id: 4, num: '4F', name: '클로드', sub: '개발 · 서버실',
    eyebrow: 'CLAUDE · DEV & ANALYSIS',
    desc: '다크 슬레이트 개발실 · 코드/터미널 월 · 서버룸 · 4석 워크스테이션 · 휴게실',
    public: false, wall: '#3f3a38', slab: '#2b2725',
  },
  5: {
    id: 5, num: '5F', name: '지피티', sub: 'ChatGPT · Codex 랩',
    eyebrow: 'GPT · CODEX LAB',
    desc: '에메랄드·화이트 랩 · 데이터 차트 월 · AI 코어 · 4석 분석석 · 휴게실',
    public: false, wall: '#eef3f2', slab: '#d5dcda',
  },
  6: {
    id: 6, num: '6F', name: '회의실', sub: '12석 보드룸 · 팀 명패',
    eyebrow: 'MEETING · FOUR MINDS, ONE CHOICE',
    desc: '대형 전광판 · 12석 회의 테이블 · 팀 명패 · 발표대 · 오픈 회의실',
    public: false, wall: '#eae3d4', slab: '#d8ccb6',
  },
  7: {
    id: 7, num: '7F', name: '대표실', sub: '쌤작업실 · CEO 스위트',
    eyebrow: 'CEO · TEACHER WORKROOM',
    desc: '달붕이 리셉션 · 문 닫힌 대표 집무실 · 송산초 급식 보드 · 종합 달력 · 대기 라운지',
    public: false, wall: '#ece2d2', slab: '#d8c7ae',
  },
  8: {
    id: 8, num: '8F', name: '스카이라운지', sub: '공개 자료실 · 하프 서가 · 통유리',
    eyebrow: 'SKY LOUNGE · OPEN LIBRARY',
    desc: '하프 베스트셀러 서가 · 시원한 통유리 스카이뷰 · 천체망원경 · 낮/노을/밤',
    public: true, wall: '#eef0f4', slab: '#dcd9d1',
  },
};

/* 층별 인테리어 언어 — 바닥재·몰딩·조명을 층마다 완전히 다르게 */
const FLOOR_LOOK = {
  1: {
    floorTex: () => herringboneTexture('#bf8952', '#83522c', 1.15),
    wainscot: { color: '#f3e9d9', trim: '#c9a26a', height: 1.02 },
    cove: '#ffe6bb', lampColor: 0xffe3bb, lampPower: 0.7,
  },
  2: {
    floorTex: () => woodTexture('#e2d5b7', '#b9a37e', 7),
    wainscot: { color: '#f4f8f1', trim: '#a8bda3', height: 0.94 },
    cove: '#eaf7e4', lampColor: 0xe6f6dc, lampPower: 0.72,
  },
  3: {
    floorTex: () => tileTexture('#f1e9e6', '#dccdd6'),
    wainscot: null,
    cove: '#ffd9f0', lampColor: 0xffd0e8, lampPower: 0.82,
  },
  4: {
    floorTex: () => woodTexture('#5d4634', '#3d2d22', 7),
    wainscot: { color: '#4a4038', trim: '#8a5a3f', height: 0.9 },
    cove: '#ffb27a', lampColor: 0xffb27a, lampPower: 0.95,
  },
  5: {
    floorTex: () => tileTexture('#eef2f1', '#cfdbd8'),
    wainscot: null,
    cove: '#bdf6e4', lampColor: 0xbff6e2, lampPower: 0.85,
  },
  6: {
    floorTex: () => woodTexture('#c4a176', '#93704a', 8),
    wainscot: { color: '#efe6d6', trim: '#b08a54', height: 0.98 },
    cove: '#ffe6bb', lampColor: 0xffe7bb, lampPower: 0.78,
  },
  7: {
    floorTex: () => herringboneTexture('#8f5f3a', '#5f3d25', 1.0),
    wainscot: { color: '#efe4d2', trim: '#a97c4e', height: 1.0 },
    cove: '#ffe3b6', lampColor: 0xffe3b0, lampPower: 0.78,
  },
  8: {
    floorTex: () => herringboneTexture('#d8b98c', '#a67c4e', 0.9),
    wainscot: null, cove: null, lampColor: 0xffe6c4, lampPower: 0.62,
  },
};

/* ── 브랜드 전광판 텍스처 (3F 뮤즈 · 4F 클로드 · 5F 지피티) ───── */

function rrect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** 3F 뮤즈 — 인스타그램 그라데이션 카메라 + 스레드 @ 전광판 */
function socialBillboardTexture() {
  const canvas = makeCanvas(1024, 440);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas);
  const bg = ctx.createLinearGradient(0, 0, 1024, 440);
  bg.addColorStop(0, '#2a1236');
  bg.addColorStop(0.5, '#3d1547');
  bg.addColorStop(1, '#1b0f2c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 440);
  // 은은한 네온 글로우
  const glow = ctx.createRadialGradient(210, 230, 20, 210, 230, 300);
  glow.addColorStop(0, 'rgba(255,120,190,0.42)');
  glow.addColorStop(1, 'rgba(255,120,190,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 440);
  // 인스타그램 카메라 타일
  const ig = ctx.createLinearGradient(80, 70, 340, 340);
  ig.addColorStop(0, '#feda75');
  ig.addColorStop(0.32, '#fa7e1e');
  ig.addColorStop(0.6, '#d62976');
  ig.addColorStop(0.84, '#962fbf');
  ig.addColorStop(1, '#4f5bd5');
  ctx.fillStyle = ig;
  rrect(ctx, 74, 92, 270, 270, 66);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.96)';
  ctx.lineWidth = 15;
  rrect(ctx, 122, 140, 174, 174, 46);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(209, 227, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(265, 172, 11, 0, Math.PI * 2);
  ctx.fill();
  // 스레드 @
  ctx.fillStyle = 'rgba(245,238,255,0.96)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 250px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
  ctx.fillText('@', 505, 250);
  // 글자
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe6f6';
  ctx.font = '900 74px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
  ctx.fillText('MUSE', 640, 190);
  ctx.fillStyle = '#cbb6ff';
  ctx.font = '800 46px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
  ctx.fillText('STUDIO', 642, 250);
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = '700 27px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
  ctx.fillText('INSTAGRAM · THREADS · REELS', 644, 312);
  // 하단 네온 라인
  const line = ctx.createLinearGradient(70, 0, 950, 0);
  line.addColorStop(0, 'rgba(254,218,117,0)');
  line.addColorStop(0.3, 'rgba(214,41,118,0.95)');
  line.addColorStop(0.7, 'rgba(150,47,191,0.95)');
  line.addColorStop(1, 'rgba(79,91,213,0)');
  ctx.fillStyle = line;
  ctx.fillRect(70, 390, 880, 6);
  return canvasTexture(canvas);
}

/** 4F 클로드 — 코드·터미널 월 디스플레이 */
function codeWallTexture() {
  const canvas = makeCanvas(1024, 420);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas);
  const bg = ctx.createLinearGradient(0, 0, 0, 420);
  bg.addColorStop(0, '#171b20');
  bg.addColorStop(1, '#0e1114');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 420);
  // 창 상단 바
  ctx.fillStyle = '#242a31';
  rrect(ctx, 0, 0, 1024, 44, 18);
  ctx.fill();
  ['#e0603f', '#e2b04a', '#8fbf6a'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(30 + i * 26, 22, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#8b96a3';
  ctx.font = '600 20px "SuSuGothicMW", monospace';
  ctx.fillText('claude — zsh — ai-office', 130, 29);
  const rows = [
    ['$ npm run build', '#e8eef4'],
    ['  ▲ src/office3d.js', '#e2b04a'],
    ['  ● build ok · 1.24s', '#8fbf6a'],
    ['$ node office3d-test.mjs', '#e8eef4'],
    ['  PASS  충돌 0건 · 동선 18/18', '#8fbf6a'],
    ['  ▲ RLS policy check', '#e2b04a'],
    ['  ● deploy → main', '#d98a5a'],
    ['$ git log --oneline -3', '#e8eef4'],
    ['  a91f3c2 인테리어 전면 재설계', '#8ea6bb'],
    ['  77d0e18 8층 스카이라운지', '#8ea6bb'],
  ];
  ctx.font = '600 22px "SuSuGothicMW", monospace';
  rows.forEach((row, i) => {
    ctx.fillStyle = row[1];
    ctx.fillText(row[0], 34, 92 + i * 32);
  });
  // 오른쪽 미니 터미널 카드
  ctx.fillStyle = '#1d232a';
  rrect(ctx, 660, 70, 330, 300, 18);
  ctx.fill();
  ctx.fillStyle = '#c8d3de';
  ctx.font = '700 18px "SuSuGothicMW", monospace';
  ['const scene = new OfficeScene();', 'scene.setFloor(4);', 'scene.update(dt);', 'renderer.render(scene);', '▶ 60 fps · draw 412'].forEach((t, i) => {
    ctx.fillStyle = i === 4 ? '#8fbf6a' : '#a9b8c6';
    ctx.fillText(t, 684, 108 + i * 40);
  });
  return canvasTexture(canvas);
}

/** 5F 지피티 — 데이터·차트 월 보드 */
function dataWallTexture() {
  const canvas = makeCanvas(1024, 420);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas);
  const bg = ctx.createLinearGradient(0, 0, 0, 420);
  bg.addColorStop(0, '#0f2320');
  bg.addColorStop(1, '#0a1917');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 420);
  ctx.strokeStyle = 'rgba(120,230,196,0.14)';
  ctx.lineWidth = 1;
  for (let x = 40; x < 1000; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x, 396); ctx.stroke();
  }
  for (let y = 40; y < 400; y += 44) {
    ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(1000, y); ctx.stroke();
  }
  // 꺾은선
  ctx.strokeStyle = '#5ee6b8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  const pts = [[60, 300], [150, 250], [240, 268], [330, 190], [420, 214], [510, 140], [600, 168], [690, 110], [780, 132], [880, 78]];
  pts.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.stroke();
  pts.forEach(([x, y]) => {
    ctx.fillStyle = '#b9f7e4';
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  });
  // 막대
  for (let i = 0; i < 9; i += 1) {
    const h = 40 + ((i * 37) % 120);
    ctx.fillStyle = i % 2 ? 'rgba(94,230,184,0.72)' : 'rgba(56,178,170,0.72)';
    rrect(ctx, 60 + i * 44, 392 - h, 22, h, 7);
    ctx.fill();
  }
  // 오른쪽 지표 카드
  ctx.fillStyle = 'rgba(20,48,44,0.92)';
  rrect(ctx, 640, 60, 330, 150, 18);
  ctx.fill();
  ctx.fillStyle = '#8ff0d2';
  ctx.font = '900 58px "SuSuGothicMW", sans-serif';
  ctx.fillText('98.4', 666, 132);
  ctx.fillStyle = '#9fc6bd';
  ctx.font = '700 22px "SuSuGothicMW", sans-serif';
  ctx.fillText('자동화 정확도 · 일간', 668, 172);
  ctx.fillStyle = 'rgba(20,48,44,0.92)';
  rrect(ctx, 640, 232, 330, 150, 18);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 58px "SuSuGothicMW", sans-serif';
  ctx.fillText('1.24s', 666, 304);
  ctx.fillStyle = '#9fc6bd';
  ctx.font = '700 22px "SuSuGothicMW", sans-serif';
  ctx.fillText('평균 응답 · Codex', 668, 344);
  return canvasTexture(canvas);
}

/** 1F 카페 · 8F 라운지 감성 — 따뜻한 필름 사진 벽 */
function galleryWallTexture() {
  const canvas = makeCanvas(1024, 360);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas);
  ctx.fillStyle = '#efe2cf';
  ctx.fillRect(0, 0, 1024, 360);
  const tones = ['#cda17a', '#a8bfae', '#d9b7a0', '#b9c6d6', '#e0c8a2'];
  for (let i = 0; i < 5; i += 1) {
    const x = 26 + i * 200;
    ctx.fillStyle = '#fffaf2';
    rrect(ctx, x, 34, 164, 250, 8);
    ctx.fill();
    ctx.fillStyle = tones[i];
    ctx.fillRect(x + 14, 48, 136, 196);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(x + 92, 132, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a735d';
    ctx.font = '700 20px "SuSuGothicMW", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(['SLOW', 'BREW', 'STUDY', 'SMILE', 'DAILY'][i], x + 82, 328);
  }
  return canvasTexture(canvas);
}


/* ── 스프라이트 (이름표 · 말풍선) ─────────────────────────── */

const FONT = '"SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';

const EMOJI_CACHE = new Map();
function emojiTexture(emoji) {
  const key = String(emoji || '👋');
  if (EMOJI_CACHE.has(key)) return EMOJI_CACHE.get(key);
  const canvas = makeCanvas(160, 160);
  const ctx = canvas.getContext('2d');
  if (ctx && ctx.fillRect) {
    ctx.clearRect(0, 0, 160, 160);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '112px "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.fillText(key, 80, 86);
  }
  const tex = canvasTexture(canvas);
  EMOJI_CACHE.set(key, tex);
  return tex;
}

function nameSprite(text, color = '#fff6e6') {
  const canvas = makeCanvas(320, 96);
  const ctx = canvas.getContext('2d');
  if (ctx && ctx.fillRect) {
    ctx.clearRect(0, 0, 320, 96);
    ctx.fillStyle = 'rgba(74,58,44,0.62)';
    ctx.beginPath();
    ctx.moveTo(26, 10);
    ctx.arcTo(310, 10, 310, 86, 26);
    ctx.arcTo(310, 86, 10, 86, 26);
    ctx.arcTo(10, 86, 10, 10, 26);
    ctx.arcTo(10, 10, 310, 10, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.font = '800 44px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text || '').slice(0, 13), 160, 50);
  }
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(canvas), transparent: true, depthWrite: false }));
  sprite.scale.set(0.84, 0.25, 1);
  sprite.position.y = 1.0;
  sprite.name = 'nameplate';
  return sprite;
}

/* 말풍선 — 글씨를 크고 진하게(먹색) 그리고, 텍스처는 글자별로 한 번만 만들어 재사용 */
const BUBBLE_CACHE = new Map();
const BUBBLE_BOX = { w: 512, h: 208, body: 158 };

function bubbleTexture(text) {
  const key = String(text || '').slice(0, 44);
  const cached = BUBBLE_CACHE.get(key);
  if (cached) return cached;
  const { w: W, h: H, body: bodyH } = BUBBLE_BOX;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  if (ctx && ctx.fillRect) {
    ctx.clearRect(0, 0, W, H);
    // 꼬리 먼저, 그 위에 본문 — 본문 아래 테두리가 꼬리 윗선을 덮습니다
    ctx.fillStyle = 'rgba(255,253,248,0.99)';
    ctx.strokeStyle = '#d3b997';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 34, bodyH - 6);
    ctx.lineTo(W / 2, H - 8);
    ctx.lineTo(W / 2 + 34, bodyH - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    rrect(ctx, 6, 6, W - 12, bodyH, 36);
    ctx.fillStyle = 'rgba(255,253,248,0.99)';
    ctx.fill();
    ctx.strokeStyle = '#d3b997';
    ctx.lineWidth = 6;
    ctx.stroke();
    // 글자 — 여백 최소, 최대 2줄, 진한 먹색
    const words = String(text || '').slice(0, 44).split(' ');
    const lines = [];
    let line = '';
    words.forEach((word) => {
      if ((line + ' ' + word).trim().length > 9 && line) { lines.push(line); line = word; }
      else line = (line + ' ' + word).trim();
    });
    if (line) lines.push(line);
    const shown = lines.slice(0, 2);
    const fontFor = (px) => '800 ' + px + 'px ' + FONT;
    let fontPx = 54;
    ctx.font = fontFor(fontPx);
    const widest = () => shown.reduce((max, l) => Math.max(max, ctx.measureText(l).width || 0), 0);
    while (fontPx > 32 && widest() > W - 40) { fontPx -= 2; ctx.font = fontFor(fontPx); }
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = Math.min(66, fontPx + 12);
    const top = bodyH / 2 - ((shown.length - 1) * step) / 2;
    shown.forEach((l, i) => ctx.fillText(l, W / 2, top + i * step));
  }
  const tex = canvasTexture(canvas);
  if (BUBBLE_CACHE.size < 48) BUBBLE_CACHE.set(key, tex);
  return tex;
}

function bubbleSprite(text) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(text), transparent: true, depthWrite: false }));
  sprite.scale.set(2.3, 0.92, 1);
  sprite.position.y = 1.3;
  sprite.name = 'bubble';
  return sprite;
}

/** 다기 세트 — 주전자 + 찻잔 2개 + 다과 접시 (대표실 접견용) */
function teaSet() {
  const g = new THREE.Group();
  g.name = 'teaSet';
  const porcelain = clay('#f8f4ec', { roughness: 0.35 });
  const brass = clay(C.brass, { metalness: 0.5, roughness: 0.32 });
  g.add(board(0.66, 0.022, 0.42, clay(C.walnut, { roughness: 0.6 }), 0, 0.011, 0, 0.02));
  // 주전자
  const pot = new THREE.Group();
  const body = ball(0.105, porcelain, 0, 0.1, 0, 16);
  body.scale.set(1, 0.84, 1);
  pot.add(body);
  pot.add(cyl(0.042, 0.055, 0.022, porcelain, 0, 0.185, 0, 12));
  pot.add(ball(0.026, brass, 0, 0.207, 0, 8));
  const spout = cyl(0.011, 0.019, 0.13, porcelain, 0.105, 0.115, 0, 8);
  spout.rotation.z = -0.85;
  pot.add(spout);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 12, Math.PI * 1.1), porcelain);
  handle.position.set(-0.1, 0.12, 0);
  handle.rotation.z = Math.PI / 2;
  pot.add(handle);
  pot.position.set(-0.18, 0.022, 0);
  g.add(pot);
  // 찻잔 2개 (받침 + 찻물)
  [[0.1, -0.1], [0.1, 0.1]].forEach(([x, z]) => {
    g.add(cyl(0.056, 0.05, 0.012, porcelain, x, 0.028, z, 14));
    g.add(cyl(0.036, 0.029, 0.05, porcelain, x, 0.058, z, 14));
    g.add(cyl(0.031, 0.031, 0.008, clay('#c98a5a'), x, 0.077, z, 12));
  });
  // 다과 접시 (쿠키 3개)
  g.add(cyl(0.075, 0.068, 0.012, clay('#efe7da', { roughness: 0.5 }), 0.23, 0.028, 0.02, 16));
  [[-0.03, 0.0], [0.03, 0.02], [0.0, -0.035]].forEach(([dx, dz]) => {
    const cookie = cyl(0.024, 0.024, 0.012, clay('#d9a86c'), 0.23 + dx, 0.04, 0.02 + dz, 10);
    g.add(cookie);
  });
  return g;
}

const FOCUS_TAG_CACHE = new Map();
/** 집중 근무 지시 말풍선 재질 (지시 내용별 캐시) */
function focusTagMaterial(text) {
  const key = String(text || '').slice(0, 40);
  if (FOCUS_TAG_CACHE.has(key)) return FOCUS_TAG_CACHE.get(key);
  const canvas = makeCanvas(512, 128);
  const ctx = canvas.getContext('2d');
  if (ctx && ctx.fillRect) {
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = 'rgba(43,49,64,0.9)';
    ctx.beginPath();
    ctx.moveTo(24, 8);
    ctx.arcTo(504, 8, 504, 100, 24);
    ctx.arcTo(504, 100, 24, 100, 24);
    ctx.arcTo(24, 100, 24, 8, 24);
    ctx.arcTo(24, 8, 504, 8, 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 44px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(('🎯 ' + key).slice(0, 26), 264, 56);
  }
  const mat = new THREE.SpriteMaterial({ map: canvasTexture(canvas), transparent: true, depthWrite: false });
  FOCUS_TAG_CACHE.set(key, mat);
  return mat;
}

/* ── 표지 · 하늘 텍스처 ───────────────────────────────────── */

function coverCanvas(item, w = 300, h = 420) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (ctx && ctx.fillRect) {
    const palettes = [
      ['#f6d98a', '#e0a95e'], ['#a9d6c4', '#6fae9a'], ['#c6b8ea', '#8d7cc4'],
      ['#f0b4c4', '#c97d95'], ['#b9d7ee', '#7fa9cc'], ['#f6c3a4', '#cf8f68'],
    ];
    const p = palettes[Math.abs(String(item.title || '').length + (item.slot || 0)) % palettes.length];
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, p[0]);
    grad.addColorStop(1, p[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillRect(0, h * 0.58, w, h * 0.42);
    ctx.fillStyle = 'rgba(43,49,64,0.9)';
    ctx.font = '900 26px ' + FONT;
    ctx.textAlign = 'center';
    const words = String(item.title || '자료').split(' ');
    const lines = [];
    let line = '';
    words.forEach((word) => {
      if ((line + ' ' + word).length > 9 && line) { lines.push(line); line = word; }
      else line = (line + ' ' + word).trim();
    });
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, w / 2, h * 0.66 + i * 32));
    ctx.fillStyle = 'rgba(43,49,64,0.55)';
    ctx.font = '700 17px ' + FONT;
    ctx.fillText(String(item.subtitle || item.kind || '학습자료').slice(0, 18), w / 2, h * 0.9);
    ctx.font = '900 60px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(String(item.emoji || '📚'), w / 2, h * 0.3);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  }
  return canvas;
}

function skyCanvas(mode = 'day', side = false) {
  const canvas = makeCanvas(1024, 512);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvas;
  const night = mode === 'night';
  const sunset = mode === 'sunset';
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  if (night) {
    sky.addColorStop(0, '#0e1630');
    sky.addColorStop(0.42, '#1c2a4d');
    sky.addColorStop(0.74, '#334066');
    sky.addColorStop(1, '#5a4a5e');
  } else if (sunset) {
    sky.addColorStop(0, '#5f6fae');
    sky.addColorStop(0.34, '#b57aa0');
    sky.addColorStop(0.58, '#ef9a76');
    sky.addColorStop(0.8, '#ffc27f');
    sky.addColorStop(1, '#f7d9a8');
  } else {
    sky.addColorStop(0, '#74b6e4');
    sky.addColorStop(0.45, '#a9d4ee');
    sky.addColorStop(0.74, '#f7ecd6');
    sky.addColorStop(1, '#f4dcc0');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);
  // 옆면은 부드러운 하늘 그라데이션만 (해·달이 두 번 보이지 않도록)
  if (side) return canvas;

  if (night) {
    // 별 + 초승달 + 은하수
    for (let i = 0; i < 220; i += 1) {
      const x = (i * 197 + (side ? 311 : 0)) % 1024;
      const y = (i * 83 + (side ? 47 : 0)) % 330;
      const r = (i % 4 === 0) ? 1.8 : (i % 3 === 0 ? 1.2 : 0.7);
      ctx.fillStyle = i % 7 === 0 ? 'rgba(255,232,190,0.95)' : 'rgba(255,255,255,' + (0.35 + (i % 5) * 0.12) + ')';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const moonX = 700;
    const moonY = 118;
    if (!side) {
    ctx.save();
    ctx.shadowColor = 'rgba(255,240,200,0.9)';
    ctx.shadowBlur = 40;
    ctx.fillStyle = '#fff4d2';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(moonX + 19, moonY - 9, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    }
    // 은하수 띠
    const milky = ctx.createLinearGradient(0, 60, 1024, 300);
    milky.addColorStop(0, 'rgba(180,200,255,0)');
    milky.addColorStop(0.5, 'rgba(180,200,255,0.16)');
    milky.addColorStop(1, 'rgba(180,200,255,0)');
    ctx.fillStyle = milky;
    ctx.fillRect(0, 60, 1024, 240);
  } else {
    // 해 · 뭉게구름
    const sunX = sunset ? 810 : 770;
    const sunY = sunset ? 250 : 145;
    if (!side) {
    ctx.save();
    ctx.shadowColor = sunset ? 'rgba(255,190,120,0.85)' : 'rgba(255,248,220,0.9)';
    ctx.shadowBlur = 70;
    ctx.fillStyle = sunset ? 'rgba(255,206,140,0.95)' : 'rgba(255,250,228,0.95)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunset ? 52 : 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    }
    const cloudAlpha = sunset ? 0.32 : 0.65;
    [[160, 120, 74], [270, 138, 52], [430, 96, 48], [560, 126, 64], [900, 170, 58], [80, 220, 44]].forEach(([cx, cy, r], i) => {
      const x = side ? (cx + 380) % 1024 : cx;
      const y = side ? (cy + 40) % 400 : cy;
      ctx.fillStyle = sunset ? 'rgba(255,220,196,' + cloudAlpha + ')' : 'rgba(255,255,255,' + cloudAlpha + ')';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.arc(x + r * 0.95, y + 10, r * 0.72, 0, Math.PI * 2);
      ctx.arc(x - r * 0.8, y + 14, r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 도시 스카이라인 (밤에는 창문 불빛)
  const towers = [[0, 300, 90, 212], [96, 340, 60, 172], [164, 280, 74, 232], [246, 356, 88, 156],
    [342, 310, 64, 202], [414, 262, 84, 250], [506, 330, 70, 182], [584, 296, 96, 216],
    [688, 350, 62, 162], [758, 286, 80, 226], [846, 336, 70, 176], [924, 300, 96, 212]];
  towers.forEach(([x, y, w, h], i) => {
    ctx.fillStyle = night ? (i % 2 ? 'rgba(18,26,46,0.95)' : 'rgba(14,20,38,0.95)')
      : (sunset ? (i % 2 ? 'rgba(120,110,140,0.55)' : 'rgba(100,96,126,0.5)') : (i % 2 ? 'rgba(150,170,190,0.5)' : 'rgba(128,150,175,0.46)'));
    ctx.fillRect(x, y, w, h);
    for (let wy = y + 16; wy < 512; wy += 26) {
      for (let wx = x + 12; wx < x + w - 12; wx += 22) {
        const lit = (wx + wy) % 3 === 0;
        if (!lit) continue;
        ctx.fillStyle = night ? 'rgba(255,214,140,' + (0.55 + ((wx * 7 + wy) % 4) * 0.1) + ')'
          : (sunset ? 'rgba(255,236,196,0.7)' : 'rgba(255,246,220,0.45)');
        ctx.fillRect(wx, wy, 7, 9);
      }
    }
  });
  if (night) {
    ctx.fillStyle = 'rgba(10,16,34,0.28)';
    ctx.fillRect(0, 0, 1024, 512);
  } else if (!sunset) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 0, 1024, 512);
  }
  return canvas;
}

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerpAngle(a, b, t) {
  const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * Math.min(1, t);
}


/** 보안 구역(비로그인) 안내 화면 */
function lockCanvas() {
  const canvas = makeCanvas(512, 320);
  const ctx = canvas.getContext('2d');
  if (ctx && ctx.fillRect) {
    ctx.fillStyle = '#2b3140';
    ctx.beginPath();
    const r = 26;
    ctx.moveTo(r, 0);
    ctx.arcTo(512, 0, 512, 320, r);
    ctx.arcTo(512, 320, 0, 320, r);
    ctx.arcTo(0, 320, 0, 0, r);
    ctx.arcTo(0, 0, 512, 0, r);
    ctx.closePath();
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 92px ' + FONT;
    ctx.fillText('🔒', 256, 112);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '900 34px ' + FONT;
    ctx.fillText('보안 구역', 256, 196);
    ctx.fillStyle = '#c9d2e0';
    ctx.font = '700 22px ' + FONT;
    ctx.fillText('쌤작업실 로그인 후 열람', 256, 240);
  }
  return canvas;
}

/* ── 장면 ─────────────────────────────────────────────────── */

export class OfficeScene {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.onSelect = options.onSelect || (() => {});
    this.onProject = options.onProject || (() => {});
    this.onMeal = options.onMeal || (() => {});
    this.onDirector = options.onDirector || (() => {});
    this.onFocusEnd = options.onFocusEnd || (() => {});
    this.onCafePanel = options.onCafePanel || (() => {});
    this.onAvatarMove = options.onAvatarMove || (() => {});
    this.onAvatarSay = options.onAvatarSay || (() => {});
    this.onLibraryItem = options.onLibraryItem || (() => {});
    this.onElevatorCall = options.onElevatorCall || (() => {});
    this.onMeetingRequest = options.onMeetingRequest || (() => {});
    this.onCafeAction = options.onCafeAction || (() => {});
    this.onResident = options.onResident || (() => {});

    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();
    this._lastElapsed = 0;
    this.objects = new Map();
    this.characters = [];
    this.pickables = [];
    this.floors = new Map();
    this.currentFloor = 2;
    this.zoom = (typeof window !== 'undefined' && window.innerWidth <= 620) ? 0.82 : 0.92;
    this.azimuth = 0.52;
    this.elevation = 0.55;
    this.meal = null;
    this.focus = { active: false, until: null, directive: '', mode: 'work' };
    this.selectedId = null;
    this.selectedRing = null;
    this.restLit = true;
    this._staffSlots = [];
    this.residents = new Map();
    this.cafe = {
      avatar: null, avatarObj: null, peers: new Map(), joystick: { x: 0, y: 0 },
      lastEmit: 0, rooms: {
        1: { x: -4.25, z: 0.15, yaw: Math.PI / 2 }, 2: { x: -4.25, z: 0.15, yaw: Math.PI / 2 },
        3: { x: -4.25, z: 0.15, yaw: Math.PI / 2 }, 4: { x: -4.25, z: 0.15, yaw: Math.PI / 2 },
        5: { x: -4.25, z: 0.15, yaw: Math.PI / 2 }, 6: { x: -4.25, z: 0.15, yaw: Math.PI / 2 },
        7: { x: -4.25, z: 0.15, yaw: Math.PI / 2 }, 8: { x: -4.25, z: 0.15, yaw: Math.PI / 2 },
      },
      entry: { 1: { x: 0.7, z: 3.0, yaw: 0 }, 8: { x: -1.4, z: 2.4, yaw: 0 } },
      seats: [], hidden: [], cat: null, catBubbleUntil: 0, crownUntil: 0,
    };
    this._floaters = [];
    this._sparkles = [];
    this.sky = { mode: 'auto', current: 'day' };
    this.library = { items: [], slots: [] };
    this.elevators = new Map();
    this._elevatorRide = null;
    this._mealFace = null;
    this._cafeBoard = null;
    this.width = 900;
    this.height = 520;
    this._transition = null;
    this._lastProjectAt = 0;
    this._rng = (seed => {
      let s = seed % 2147483647;
      if (s <= 0) s += 2147483646;
      return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    })(20261213);

    this._initRenderer();
    this._initCamera();
    this._initLights();
    this._buildBuilding();
    this.setTimeOfDay('auto');
    this.setFloor(options.floor || 2, { instant: true });
    this.resize();
    this._bindEvents();
    this._watchSize();
    this._startLoop();
  }

  /* ── 렌더러 · 카메라 · 조명 ─────────────────────────────── */

  _initRenderer() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    if ('toneMapping' in renderer) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.22;
    }
    if (renderer.shadowMap) renderer.shadowMap.enabled = false;
    renderer.setSize(this.width, this.height);
    this.renderer = renderer;
    this.canvas = renderer.domElement;
    if (this.canvas && this.canvas.style) {
      this.canvas.style.width = '100%';
      this.canvas.style.height = '100%';
      this.canvas.style.display = 'block';
      this.canvas.style.touchAction = 'none';
    }
    if (this.canvas && this.container && this.container.appendChild) this.container.appendChild(this.canvas);
  }

  _initCamera() {
    this.camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 140);
    this._target = new THREE.Vector3(0, 1.30, 0.1);
    this._updateCamera(0);
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0xfffaf0, 0xe6d3ba, 1.28);
    this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xfff4e2, 1.55);
    this.key.position.set(6, 14, 10);
    this.scene.add(this.key);
    this.fill = new THREE.DirectionalLight(0xe8f1fb, 0.55);
    this.fill.position.set(-9, 6, -7);
    this.scene.add(this.fill);
  }

  /* ── 빌딩 조립 ──────────────────────────────────────────── */

  _buildBuilding() {
    FLOOR_NUMBERS.forEach((n) => this._buildFloor(n));
    this._buildShaft();
    this.avatarGroup = new THREE.Group();
    this.avatarGroup.name = 'avatarGroup';
    this.scene.add(this.avatarGroup);
    this.peerGroup = new THREE.Group();
    this.peerGroup.name = 'peerGroup';
    this.scene.add(this.peerGroup);
  }

  /**
   * 엘리베이터 이동 연출 전용 — 통유리 엘리베이터 칸 + 층별 놋쇠 띠·층 표지판.
   * 이동 중에는 8개 층을 풀 디테일로 그리지 않고 각 층의 '벽·바닥 껍데기'만 보여 줘서
   * 지나가는 층이 슬쩍 스쳐 지나가듯 보입니다 (렉 0에 가깝게).
   */
  _buildShaft() {
    const g = new THREE.Group();
    g.name = 'elevatorShaft';
    g.visible = false;
    const brass = clay(C.brass, { metalness: 0.45, roughness: 0.38 });
    FLOOR_NUMBERS.forEach((n) => {
      const y = floorY(n);
      // 층 경계 놋쇠 띠 (앞쪽 모서리)
      g.add(box(ROOM.width + 0.2, 0.05, 0.05, brass, 0, y + 0.01, HALF_D + 0.16));
      // 층 표지판 — 지나가며 한눈에 읽힙니다
      const info = FLOOR_INFO[n];
      const label = info ? info.num + ' ' + info.name : n + 'F';
      const tex = signTexture(label, { w: 512, h: 160, bg: '#2b3140', fg: '#fff6e6', accent: '#a9d6c4', border: true });
      const sign = plane(1.35, 0.42, clay('#ffffff', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.45 }), -3.95, y + 1.62, HALF_D + 0.19);
      sign.name = 'shaftSign' + n;
      g.add(sign);
    });
    // 통유리 엘리베이터 칸 (손님과 함께 올라갑니다)
    const cabin = new THREE.Group();
    cabin.name = 'rideCabin';
    cabin.add(board(1.54, 0.09, 1.54, clay(C.cream, { roughness: 0.85 }), 0, 0.045, 0, 0.04));
    // 천장은 위에서 손님이 보이도록 테두리만 (위에서 내려다보는 화면이라 판을 막으면 안 보입니다)
    [[0, -0.75], [0, 0.75]].forEach(([, dz]) => cabin.add(box(1.6, 0.05, 0.06, brass, 0, 2.36, dz)));
    [[-0.75, 0], [0.75, 0]].forEach(([dx]) => cabin.add(box(0.06, 0.05, 1.6, brass, dx, 2.36, 0)));
    [[-0.73, -0.73], [0.73, -0.73], [-0.73, 0.73], [0.73, 0.73]].forEach(([dx, dz]) => {
      cabin.add(cyl(0.028, 0.028, 2.34, brass, dx, 1.19, dz, 8));
    });
    const glassMat = clay(C.glass, { opacity: 0.14, roughness: 0.08, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const front = plane(1.46, 2.2, glassMat, 0, 1.2, 0.73);
    cabin.add(front);
    const side = plane(1.46, 2.2, glassMat, -0.73, 1.2, 0);
    side.rotation.y = Math.PI / 2;
    cabin.add(side);
    const back = plane(1.46, 2.2, glassMat, 0, 1.2, -0.73);
    cabin.add(back);
    const rail = cyl(0.021, 0.021, 1.32, brass, 0, 1.0, -0.68, 8);
    rail.rotation.z = Math.PI / 2;
    cabin.add(rail);
    cabin.add(ball(0.07, clay('#fff6dc', { emissive: '#ffe2b0', emissiveIntensity: 1.3 }), 0, 2.28, 0, 10));
    const light = new THREE.PointLight(0xffe6c2, 0.85, 3.4, 1.6);
    light.position.set(0, 2.1, 0);
    cabin.add(light);
    cabin.position.set(-5.95, 0, 0.15);
    g.add(cabin);
    this._rideCabin = cabin;
    this._shaft = g;
    this.scene.add(g);
  }

  /** 이동 연출: 각 층은 벽·바닥 껍데기만 남기고, 엘리베이터 칸만 보여 줍니다 */
  _setRideMode(on) {
    if (!this._hiddenChildren) this._hiddenChildren = new Map();
    if (on) {
      this.floors.forEach((floor) => {
        const shellName = 'shell' + (floor.def ? floor.def.num : '');
        floor.group.children.forEach((child) => {
          if (child.name === shellName) return;
          if (!this._hiddenChildren.has(child)) this._hiddenChildren.set(child, child.visible);
          child.visible = false;
        });
        // 층 바닥판·받침대는 위에서 내려다볼 때 엘리베이터 칸을 가리므로 벽·몰딩만 남깁니다
        const shell = floor.group.getObjectByName(shellName);
        if (shell) {
          ['floor', 'base', 'rim'].forEach((name) => {
            const part = shell.getObjectByName(name);
            if (!part) return;
            if (!this._hiddenChildren.has(part)) this._hiddenChildren.set(part, part.visible);
            part.visible = false;
          });
        }
        floor.group.visible = true;
      });
      if (this.peerGroup) this.peerGroup.visible = false;
      if (this._shaft) {
        this._shaft.visible = true;
        if (this._rideCabin) this._rideCabin.position.y = floorY(this.currentFloor);
      }
    } else {
      this._hiddenChildren.forEach((visible, child) => { child.visible = visible; });
      this._hiddenChildren.clear();
      if (this._shaft) this._shaft.visible = false;
      if (this.peerGroup) this.peerGroup.visible = true;
      this.floors.forEach((floor, key) => { floor.group.visible = key === this.currentFloor; });
    }
  }

  _buildFloor(id) {
    const def = FLOOR_INFO[id];
    const group = new THREE.Group();
    group.name = 'floor' + def.num;
    group.position.y = floorY(id);
    // 층마다 완전히 다른 바닥재·벽·몰딩·조명 — 같은 기본 인테리어를 쓰지 않습니다
    const look = FLOOR_LOOK[id] || FLOOR_LOOK[2];
    const shell = buildShell({
      name: 'shell' + def.num,
      wallColor: def.wall,
      slabColor: def.slab,
      floorTex: look.floorTex(),
      wainscot: look.wainscot,
      cove: look.cove,
      rug: null,
    });
    group.add(shell);

    if (id === 8) {
      // 통유리 스카이라운지: 벽을 유리로 바꿉니다 (하늘은 _buildLibrary에서 시간대별로)
      const back = shell.getObjectByName('backWall');
      if (back) back.visible = false;
      const left = shell.getObjectByName('leftWall');
      if (left) left.visible = false;
      // 유리 커튼월 (놋쇠 창틀 + 중간 트랜섬)
      this._glassCurtain(group, 'x', -HALF_D + 0.02, -HALF_W + 0.3, HALF_W - 0.3);
      this._glassCurtain(group, 'z', -HALF_W + 0.02, -HALF_D + 0.3, HALF_D - 0.3);
    }

    const nav = new FloorNav(ROOM.width, ROOM.depth);
    nav.addRect(-HALF_W - 0.5, -HALF_D - 0.5, HALF_W + 0.5, -HALF_D + 0.02, 0.02);
    nav.addRect(-HALF_W - 0.5, -HALF_D - 0.5, -HALF_W + 0.02, HALF_D + 0.5, 0.02);

    const ctx = {
      id, def, group, shell, nav,
      spots: [], characters: [], pickables: [],
      add: (obj, x = 0, z = 0, yaw = 0) => {
        obj.position.set(x, 0, z);
        obj.rotation.y = yaw;
        group.add(obj);
        return obj;
      },
      block: (obj, pad = 0.16) => {
        // 바닥 접지 그림자(contactShadow)는 장애물 크기를 부풀리므로 빼고 계산합니다
        obj.updateWorldMatrix(true, true);
        const b = new THREE.Box3();
        const tmp = new THREE.Box3();
        obj.traverse((node) => {
          if (!node.isMesh || !node.geometry || node.name === 'contactShadow') return;
          if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
          if (!node.geometry.boundingBox) return;
          tmp.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);
          b.union(tmp);
        });
        if (!Number.isFinite(b.min.x)) return;
        nav.addRect(b.min.x, b.min.z, b.max.x, b.max.z, pad);
      },
      spot: (x, z, yaw, kind) => { ctx.spots.push({ x, z, yaw, kind }); },
      wall: (obj, x, y, z, yaw = 0) => {
        obj.position.set(x, y, z);
        obj.rotation.y = yaw;
        group.add(obj);
        return obj;
      },
      pick: (mesh, data) => {
        Object.assign(mesh.userData, data);
        ctx.pickables.push(mesh);
        return mesh;
      },
    };

    this._buildElevator(ctx);
    if (id === 1) this._buildCafe(ctx);
    else if (id === 2) this._buildPickle(ctx);
    else if (id === 3) this._buildMuse(ctx);
    else if (id === 4) this._buildClaude(ctx);
    else if (id === 5) this._buildGpt(ctx);
    else if (id === 6) this._buildMeeting(ctx);
    else if (id === 7) this._buildCeo(ctx);
    else this._buildLibrary(ctx);

    const lamp = new THREE.PointLight(look.lampColor || 0xffe3bb, look.lampPower || 0.7, 10, 1.6);
    lamp.position.set(0, 2.6, 1.2);
    group.add(lamp);

    this.scene.add(group);
    this.floors.set(id, {
      id, def, group, nav, spots: ctx.spots, characters: ctx.characters,
      pickables: ctx.pickables, name: def.name, lamp,
    });
    this.pickables = this.pickables.concat(ctx.pickables);
    group.visible = false;
  }

  _glassCurtain(group, axis, at, from, to) {
    const height = 2.9;
    const len = to - from;
    const panes = Math.max(4, Math.round(len / 1.15));
    const paneW = len / panes;
    const glassMat = clay(C.glass, { opacity: 0.13, roughness: 0.05, metalness: 0.06, transparent: true, depthWrite: false });
    const frameMat = clay('#b08a54', { roughness: 0.42, metalness: 0.35 });
    const darkBrass = clay('#8f6c3d', { roughness: 0.4, metalness: 0.4 });
    for (let i = 0; i < panes; i += 1) {
      const pane = board(paneW * 0.965, height - 0.08, 0.035, glassMat, 0, 0, 0, 0.012);
      pane.name = 'curtainPane';
      const post = box(0.045, height, 0.055, frameMat, 0, 0, 0);
      if (axis === 'x') {
        pane.position.set(from + (i + 0.5) * paneW, height / 2 + 0.04, at);
        post.position.set(from + i * paneW, height / 2 + 0.04, at);
      } else {
        pane.rotation.y = Math.PI / 2;
        pane.position.set(at, height / 2 + 0.04, from + (i + 0.5) * paneW);
        post.position.set(at, height / 2 + 0.04, from + i * paneW);
      }
      group.add(pane);
      group.add(post);
    }
    const rail = box(axis === 'x' ? len : 0.06, 0.07, axis === 'x' ? 0.06 : len, frameMat, 0, height + 0.04, 0);
    if (axis === 'x') rail.position.set((from + to) / 2, height + 0.04, at);
    else rail.position.set(at, height + 0.04, (from + to) / 2);
    group.add(rail);
    // 중간 트랜섬 (2.2m) + 하단 레일
    const transom = box(axis === 'x' ? len : 0.05, 0.045, axis === 'x' ? 0.05 : len, darkBrass, 0, 2.18, 0);
    if (axis === 'x') transom.position.set((from + to) / 2, 2.18, at);
    else transom.position.set(at, 2.18, (from + to) / 2);
    group.add(transom);
    const sill = box(axis === 'x' ? len : 0.08, 0.08, axis === 'x' ? 0.08 : len, clay('#efe7db'), 0, 0.04, 0);
    if (axis === 'x') sill.position.set((from + to) / 2, 0.04, at);
    else sill.position.set(at, 0.04, (from + to) / 2);
    group.add(sill);
  }

  /* ── 공용 소품 배치 도우미 ─────────────────────────────── */

  _wallSign(ctx, text, sub, x, y, z, opts = {}) {
    const sign = wallSign(text, sub, opts);
    sign.position.set(x, y, z);
    sign.rotation.y = opts.flip ? Math.PI : 0;
    ctx.group.add(sign);
    return sign;
  }

  _dashboard(ctx, x, y, z, w, h, kind, opts = {}) {
    const group = new THREE.Group();
    group.name = opts.name || 'dashboard';
    group.add(board(w + 0.12, h + 0.12, 0.09, clay('#33384a', { roughness: 0.55 }), 0, 0, 0, 0.05));
    const tex = dashboardTexture(kind);
    const face = plane(w, h, clay('#ffffff', {
      map: tex, emissive: '#ffffff', emissiveMap: tex,
      emissiveIntensity: opts.glow !== undefined ? opts.glow : 0.42, roughness: 0.6,
    }), 0, 0, 0.058);
    face.name = 'dashboardFace';
    group.add(face);
    group.position.set(x, y, z);
    ctx.group.add(group);
    return group;
  }

  _pendant(ctx, x, z, h = 2.4, color = C.amber) {
    const lamp = pendantLamp(color, ROOM.wall - h);
    lamp.position.set(x, h, z);
    ctx.group.add(lamp);
    return lamp;
  }

  _plantAt(ctx, x, z, scale = 1, color = C.green) {
    const p = plant(scale, color);
    ctx.add(p, x, z, (x * 1.7 + z) % Math.PI);
    ctx.block(p, 0.08);
    return p;
  }

  /** 앉을 수 있는 자리 등록 (보이지 않는 클릭 판 + 착석 좌표) */
  _registerSeat(ctx, seat) {
    if (!this.cafe.seats) this.cafe.seats = [];
    const entry = Object.assign({ id: 'seat-' + this.cafe.seats.length, type: 'chair', label: '의자' }, seat, { floor: ctx.id });
    const pick = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.74),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    pick.position.set(entry.x, 0.52, entry.z);
    pick.rotation.y = entry.yaw || 0;
    pick.geometry.computeBoundingSphere();
    pick.userData.seatId = entry.id;
    ctx.group.add(pick);
    ctx.pickables.push(pick);
    this.cafe.seats.push(entry);
    return entry;
  }

  /** 숨은 오브젝트 등록 (넉넉한 클릭 판) */
  _registerHidden(ctx, o) {
    if (!this.cafe.hidden) this.cafe.hidden = [];
    const pick = new THREE.Mesh(
      new THREE.PlaneGeometry(o.w || 0.7, o.h || 0.8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    pick.position.set(o.x, o.y || 0.6, o.z);
    pick.geometry.computeBoundingSphere();
    pick.userData.hiddenId = o.id;
    ctx.group.add(pick);
    ctx.pickables.push(pick);
    this.cafe.hidden.push(Object.assign({}, o, { pick, floor: ctx.id }));
    return pick;
  }

  /** 액자 (벽 장식) */
  _artFrame(ctx, o) {
    const g = new THREE.Group();
    g.name = 'artFrame';
    g.add(board(o.w || 0.7, o.h || 0.92, 0.05, clay(C.brass, { metalness: 0.3, roughness: 0.5 }), 0, 0, 0, 0.02));
    const canvas = makeCanvas(256, 320);
    const c2 = canvas.getContext('2d');
    if (c2 && c2.fillRect) {
      const grad = c2.createLinearGradient(0, 0, 256, 320);
      grad.addColorStop(0, o.color || '#d9b8a2');
      grad.addColorStop(1, shade(o.color || '#d9b8a2', 0.16));
      c2.fillStyle = grad;
      c2.fillRect(0, 0, 256, 320);
      c2.fillStyle = 'rgba(255,255,255,0.28)';
      c2.beginPath();
      c2.arc(150, 108, 58, 0, Math.PI * 2);
      c2.fill();
      c2.fillStyle = 'rgba(80,62,44,0.55)';
      c2.font = '700 26px "SuSuGothicMW", sans-serif';
      c2.textAlign = 'center';
      c2.fillText(o.label || '', 128, 262);
    }
    const face = plane((o.w || 0.7) * 0.86, (o.h || 0.92) * 0.88, clay('#ffffff', { map: canvasTexture(canvas), roughness: 0.9 }), 0, 0, 0.035);
    g.add(face);
    g.position.set(o.x, o.y, o.z);
    g.rotation.y = o.yaw || 0;
    return g;
  }

  _rug(ctx, x, z, w, d, base, accent) {
    const rug = plane(w, d, clay('#ffffff', { map: rugTexture(base, accent), roughness: 1 }), x, 0.018, z);
    rug.rotation.x = -Math.PI / 2;
    rug.name = 'areaRug';
    ctx.group.add(rug);
    return rug;
  }

  _glassLine(ctx, o) {
    const height = o.height || 2.25;
    const segs = o.gap ? [[o.from, o.gap[0]], [o.gap[1], o.to]] : [[o.from, o.to]];
    segs.forEach(([a, b]) => {
      const len = b - a;
      if (len < 0.12) return;
      const wall = glassWall(len, height, { panes: Math.max(2, Math.round(len / 0.9)), opacity: o.opacity !== undefined ? o.opacity : 0.2, frame: o.frame });
      if (o.axis === 'x') wall.position.set((a + b) / 2, 0, o.at);
      else {
        wall.rotation.y = Math.PI / 2;
        wall.position.set(o.at, 0, (a + b) / 2);
      }
      ctx.group.add(wall);
      if (o.axis === 'x') ctx.nav.addRect(a, o.at - 0.07, b, o.at + 0.07, 0.02);
      else ctx.nav.addRect(o.at - 0.07, a, o.at + 0.07, b, 0.02);
    });
    if (o.gap) {
      const len = o.gap[1] - o.gap[0];
      const transom = board(len, 0.4, 0.06, clay(C.glass, { opacity: 0.24, roughness: 0.12, transparent: true }), 0, height - 0.02, 0, 0.02);
      if (o.axis === 'x') transom.position.set((o.gap[0] + o.gap[1]) / 2, height - 0.02, o.at);
      else {
        transom.rotation.y = Math.PI / 2;
        transom.position.set(o.at, height - 0.02, (o.gap[0] + o.gap[1]) / 2);
      }
      ctx.group.add(transom);
    }
  }

  _slatPartition(ctx, o) {
    const height = o.height || 1.05;
    const segs = o.gap ? [[o.from, o.gap[0]], [o.gap[1], o.to]] : [[o.from, o.to]];
    const mat = clay(o.color || C.wood, { roughness: 0.85 });
    segs.forEach(([a, b]) => {
      const len = b - a;
      if (len < 0.1) return;
      const g = new THREE.Group();
      const count = Math.max(2, Math.round(len / 0.17));
      for (let i = 0; i <= count; i += 1) {
        g.add(box(0.045, height, 0.06, mat, -len / 2 + (i / count) * len, height / 2, 0));
      }
      g.add(box(len, 0.06, 0.09, mat, 0, height, 0));
      g.add(box(len, 0.05, 0.07, mat, 0, 0.14, 0));
      if (o.axis === 'x') g.position.set((a + b) / 2, 0, o.at);
      else {
        g.rotation.y = Math.PI / 2;
        g.position.set(o.at, 0, (a + b) / 2);
      }
      ctx.group.add(g);
      if (o.axis === 'x') ctx.nav.addRect(a, o.at - 0.06, b, o.at + 0.06, 0.04);
      else ctx.nav.addRect(o.at - 0.06, a, o.at + 0.06, b, 0.04);
    });
  }

  _meetingNook(ctx, o) {
    const { x1, x2, z1, z2 } = o;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const leftHalf = cx < 0;
    const backHalf = cz < 0;
    if (leftHalf) this._glassLine(ctx, { axis: 'z', at: x2, from: z1, to: z2, gap: [cz - 0.74, cz + 0.74] });
    else this._glassLine(ctx, { axis: 'z', at: x1, from: z1, to: z2, gap: [cz - 0.74, cz + 0.74] });
    if (backHalf) this._glassLine(ctx, { axis: 'x', at: z2, from: x1, to: x2, gap: [cx - 0.74, cx + 0.74] });
    else this._glassLine(ctx, { axis: 'x', at: z1, from: x1, to: x2, gap: [cx - 0.74, cx + 0.74] });

    const table = roundTable(o.radius || 0.56, 0.72, o.tableColor || C.wood);
    ctx.add(table, cx, cz, 0);
    ctx.block(table, 0.04);
    const chairs = o.chairs || 4;
    for (let i = 0; i < chairs; i += 1) {
      const a = (i / chairs) * Math.PI * 2 + 0.4;
      const sx = cx + Math.cos(a) * 0.9;
      const sz = cz + Math.sin(a) * 0.9;
      const yaw = Math.atan2(cx - sx, cz - sz);
      const ch = chair(o.chairColor || '#e7dccb', C.walnut);
      ctx.add(ch, sx, sz, yaw);
      ctx.spot(sx, sz, yaw, 'meeting');
      if (o.seats) this._registerSeat(ctx, { x: sx, z: sz, yaw, type: 'chair', label: '회의 의자' });
    }
    const screenGroup = new THREE.Group();
    screenGroup.add(board(1.12, 0.72, 0.06, clay('#7d6a55', { roughness: 0.7 }), 0, 0, 0, 0.03));
    const screenTex = dashboardTexture('office');
    screenGroup.add(plane(1.0, 0.6, clay('#ffffff', { map: screenTex, emissive: '#ffffff', emissiveMap: screenTex, emissiveIntensity: 0.35 }), 0, 0, 0.035));
    screenGroup.position.set(cx, 1.82, backHalf ? z1 + 0.14 : z2 - 0.14);
    ctx.group.add(screenGroup);
    if (o.sign) {
      const sign = wallSign(o.sign, o.signSub || '', { w: 1.4, h: 0.46, bg: '#2b3140', accent: C.mint, border: true });
      sign.position.set(cx, 2.58, backHalf ? z2 + 0.04 : z1 - 0.04);
      sign.rotation.y = 0;
      ctx.group.add(sign);
    }
    return { cx, cz };
  }

  _pantryZone(ctx, o) {
    const { x1, x2, z1, z2 } = o;
    const noSlat = !!o.noSlat;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const backHalf = cz < 0;
    const counter = pantryCounter(Math.min(2.3, x2 - x1 - 0.5));
    const counterZ = backHalf ? z1 + 0.42 : z2 - 0.42;
    ctx.add(counter, cx - 0.15, counterZ, backHalf ? 0 : Math.PI);
    ctx.block(counter, 0.1);
    const machine = espressoMachine('#9fb2a8');
    ctx.add(machine, cx - 0.55, counterZ, backHalf ? 0 : Math.PI);
    const fr = fridge(0.68, 1.6);
    ctx.add(fr, x2 - 0.6, cz + (backHalf ? 0.35 : -0.35), backHalf ? 0 : Math.PI);
    ctx.block(fr, 0.08);
    const water = waterPurifier();
    ctx.add(water, x2 - 0.36, backHalf ? z1 + 0.9 : z2 - 0.9, 0);
    const s1 = stool();
    const s1z = counterZ + (backHalf ? 0.72 : -0.72);
    ctx.add(s1, cx - 0.7, s1z, 0);
    ctx.block(s1, 0.05);
    const s2 = stool();
    const s2z = counterZ + (backHalf ? 0.72 : -0.72);
    ctx.add(s2, cx + 0.2, s2z, 0);
    ctx.block(s2, 0.05);
    if (ctx.id === 1 || ctx.id === 8) {
      this._registerSeat(ctx, { x: cx - 0.7, z: s1z, yaw: backHalf ? 0 : Math.PI, type: 'stool', label: '탕비실 스툴' });
      this._registerSeat(ctx, { x: cx + 0.2, z: s2z, yaw: backHalf ? 0 : Math.PI, type: 'stool', label: '탕비실 스툴' });
    }
    ctx.spot(cx - 0.7, counterZ + (backHalf ? 0.76 : -0.76), backHalf ? 0 : Math.PI, 'coffee');
    if (!noSlat) {
      if (backHalf) {
        this._slatPartition(ctx, { axis: 'x', at: z2, from: x1, to: x1 + 0.55, height: 0.95 });
        this._slatPartition(ctx, { axis: 'x', at: z2, from: x2 - 1.0, to: x2, height: 0.95 });
      } else {
        this._slatPartition(ctx, { axis: 'x', at: z1, from: x1, to: x1 + 0.55, height: 0.95 });
        this._slatPartition(ctx, { axis: 'x', at: z1, from: x2 - 1.0, to: x2, height: 0.95 });
      }
    }
    const sign = wallSign('탕비실', 'COFFEE · TEA', { w: 1.05, h: 0.32, bg: '#f6ead8', fg: '#7a5a3a', accent: '#c9a37a' });
    sign.position.set(cx + 0.2, 1.98, backHalf ? z1 + 0.04 : z2 - 0.04);
    sign.rotation.y = 0;
    ctx.group.add(sign);
  }

  _restZone(ctx, o) {
    const { x1, x2, z1, z2 } = o;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    this._rug(ctx, cx, cz, Math.min(2.5, x2 - x1 - 0.2), Math.min(2.1, z2 - z1 - 0.2), o.rugBase || '#f2e0cd', o.rugAccent || '#dcc0a2');
    const c = sofa(o.sofaColor || '#cfd9c4');
    const sofaYaw = cz < 0 ? 0 : Math.PI;
    const sofaZ = cz + (cz < 0 ? -0.5 : 0.5);
    ctx.add(c, cx, sofaZ, sofaYaw);
    ctx.block(c, 0.06);
    if (o.seats) {
      [-0.52, 0.52].forEach((dx) => {
        this._registerSeat(ctx, { x: cx + dx, z: sofaZ + (cz < 0 ? -0.06 : 0.06), yaw: sofaYaw, type: 'sofa', label: '소파' });
      });
      this._registerSeat(ctx, { x: cx, z: sofaZ + (cz < 0 ? -0.06 : 0.06), yaw: sofaYaw, type: 'sofa', label: '소파' });
    }
    const table = roundTable(0.3, 0.4, C.walnut);
    // 소파 바로 앞이 아니라 한 걸음 떨어뜨려 — 소파 정면으로 걸어가 앉을 수 있게
    ctx.add(table, cx, cz + (cz < 0 ? 0.55 : -0.55), 0);
    ctx.block(table, 0.05);
    const lamp = floorLamp('#f6e3c8');
    ctx.add(lamp, x1 + 0.32, cz - 0.1, 0);
    ctx.block(lamp, 0.04);
    if (o.daybed) {
      const bed = daybed(o.bedColor || '#e9d9c4');
      ctx.add(bed, x2 - 1.05, cz - 0.72, Math.PI / 2);
      ctx.block(bed, 0.05);
    }
    // 라운지 모드: 소파를 마주 보는 부클레 체어 2개 + 대리석 사이드 테이블 + 올리브나무
    if (o.lounge) {
      const chairZ = cz + (cz < 0 ? 1.3 : -1.3);
      [-0.8, 0.8].forEach((dx, i) => {
        const chairG = loungeChair(i ? '#e7d6c4' : '#ead9c6');
        const yaw = cz < 0 ? Math.PI : 0;
        ctx.add(chairG, cx + dx, chairZ, yaw);
        this._registerSeat(ctx, { x: cx + dx, z: chairZ, yaw, type: 'lounge', label: '라운지 체어' });
      });
      const side = roundTable(0.3, 0.42, '#f4eee4');
      ctx.add(side, cx, chairZ + (cz < 0 ? 0.06 : -0.06), 0);
      ctx.block(side, 0.05);
      const tree = oliveTree(0.85);
      ctx.add(tree, x2 - 0.32, cz + (cz < 0 ? 1.3 : -1.3), 0.3);
      ctx.block(tree, 0.06);
    }
    ctx.spot(cx, cz + (cz < 0 ? 0.1 : -0.1), sofaYaw, 'rest');
    const sign = wallSign('휴게실', 'REST', { w: 0.95, h: 0.3, bg: '#f6ead8', fg: '#7a5a3a', accent: '#c9a37a' });
    sign.position.set(cx, 1.84, cz < 0 ? z1 + 0.04 : z2 - 0.04);
    sign.rotation.y = 0;
    ctx.group.add(sign);
  }

  /**
   * 7F 대표실 접견 라운지 — 마주 보는 가죽·패브릭 소파, 월넛+대리석 티테이블,
   * 다기 세트, 고급 러그, 따뜻한 스탠드 조명, 대형 화분까지 갖춘 품격 있는 응접실.
   */
  _vipLounge(ctx, o) {
    const { x1, x2, z1, z2 } = o;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    // 고급 러그 — 짙은 테두리 + 크림 필드
    this._rug(ctx, cx, cz, Math.min(3.0, x2 - x1), Math.min(2.4, z2 - z1), o.rugBase || '#f0e4d4', o.rugAccent || '#b9976c');
    // 3인 소파 (뒤쪽) — 룸 안쪽을 바라보고 앉습니다
    const couch = sofa(o.sofaColor || '#d8c6ae');
    ctx.add(couch, cx, cz - 0.95, 0);
    ctx.block(couch, 0.06);
    // 마주 보는 암체어 2개 (앞쪽) — 소파를 바라봅니다
    [-0.78, 0.78].forEach((dx, i) => {
      const chairG = armchair(i ? o.chairColor || '#c9b7a4' : '#d5c4af');
      ctx.add(chairG, cx + dx, cz + 0.85, Math.PI);
      ctx.block(chairG, 0.05);
    });
    // 중앙 티테이블 — 월넛 프레임 + 대리석 상판 + 다기 세트
    const table = new THREE.Group();
    table.name = 'vipTeaTable';
    table.add(board(1.22, 0.07, 0.76, clay(C.walnut, { roughness: 0.65 }), 0, 0.4, 0, 0.05));
    table.add(board(1.16, 0.035, 0.7, clay('#ffffff', { map: marbleTexture(), roughness: 0.3 }), 0, 0.45, 0, 0.02));
    [[-0.5, -0.28], [0.5, -0.28], [-0.5, 0.28], [0.5, 0.28]].forEach(([dx, dz]) => {
      table.add(cyl(0.028, 0.032, 0.4, clay(C.brass, { metalness: 0.45, roughness: 0.35 }), dx, 0.2, dz, 8));
    });
    table.add(board(0.92, 0.03, 0.5, clay(C.walnut, { roughness: 0.7 }), 0, 0.06, 0, 0.02));
    const tea = teaSet();
    tea.position.set(0, 0.47, 0);
    table.add(tea);
    table.position.set(cx, 0, cz - 0.02);
    ctx.group.add(table);
    ctx.block(table, 0.05);
    // 따뜻한 스탠드 조명 (소파 옆)
    const lamp = floorLamp('#f7e2c0');
    ctx.add(lamp, x2 - 0.28, cz - 0.85, 0);
    ctx.block(lamp, 0.04);
    const warm = new THREE.PointLight(0xffd9a2, 0.75, 4.4, 1.8);
    warm.position.set(cx + 0.1, 1.75, cz);
    ctx.group.add(warm);
    // 대형 화분 (몬스테라) + 갤러리 액자
    const big = monstera(1.15);
    ctx.add(big, x1 + 0.3, z2 - 0.5, 0.4);
    ctx.block(big, 0.06);
    const olive = oliveTree(0.9);
    ctx.add(olive, x2 - 0.3, z1 + 0.42, -0.5);
    ctx.block(olive, 0.06);
    const art = this._artFrame(ctx, { x: x1 - 0.06, y: 1.7, z: cz - 0.55, w: 0.9, h: 0.66, color: o.artColor || '#c9a98a', label: 'DALBONGI', yaw: Math.PI / 2 });
    ctx.group.add(art);
    // 접견석 표시
    const sign = wallSign('VIP 접견 라운지', 'PRIVATE LOUNGE', { w: 1.35, h: 0.32, bg: '#3b2f22', fg: '#ffeccd', accent: C.butter, border: true });
    sign.position.set(x1 - 0.05, 2.42, cz + 0.75);
    sign.rotation.y = Math.PI / 2;
    ctx.group.add(sign);
  }

  _desk(ctx, o) {
    const w = o.w || 1.7;
    const d = o.d || 0.8;
    const rot = o.rot || 0;
    const g = new THREE.Group();
    g.name = o.name || 'desk';
    const topMesh = board(w, 0.07, d, clay(o.color || C.wood, { roughness: 0.84 }), 0, 0.72, 0, 0.05);
    topMesh.userData.isDeskTop = true;
    topMesh.userData.deskW = w;
    topMesh.userData.deskD = d;
    g.add(topMesh);
    [[-w / 2 + 0.1, -d / 2 + 0.08], [w / 2 - 0.1, -d / 2 + 0.08], [-w / 2 + 0.1, d / 2 - 0.08], [w / 2 - 0.1, d / 2 - 0.08]].forEach(([x, z]) => {
      g.add(box(0.07, 0.7, 0.07, clay(C.walnut), x, 0.36, z));
    });
    const screens = o.dual ? [-0.32, 0.32] : [0];
    screens.forEach((sx, i) => {
      const standZ = 0.19;
      g.add(box(0.26, 0.015, 0.14, clay('#5c5548'), sx, 0.745, standZ));
      g.add(cyl(0.024, 0.024, 0.2, clay('#5c5548'), sx, 0.84, standZ, 8));
      g.add(box(o.dual ? 0.56 : 0.74, o.dual ? 0.36 : 0.4, 0.03, clay('#3a3d47', { roughness: 0.6 }), sx, 1.0, standZ, 0.02));
      const tex = dashboardTexture(o.screen || 'office');
      const face = plane(o.dual ? 0.5 : 0.66, o.dual ? 0.3 : 0.34, clay('#ffffff', {
        map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.4, roughness: 0.6,
      }), sx, 1.0, standZ - 0.019);
      face.rotation.y = Math.PI;
      face.name = 'deskScreen' + i;
      g.add(face);
    });
    if (o.triple) {
      [-0.66, 0, 0.66].forEach((sx, i) => {
        g.add(box(0.54, 0.34, 0.03, clay('#3a3d47', { roughness: 0.6 }), sx, 1.02, 0.32, 0.02));
        const tex = dashboardTexture('code');
        const face = plane(0.48, 0.28, clay('#ffffff', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.5 }), sx, 1.02, 0.3);
        face.rotation.y = Math.PI;
        g.add(face);
      });
      g.add(box(1.5, 0.02, 0.16, clay('#5c5548'), 0, 0.748, 0.32));
    }
    const kb = keyboard(w * 0.4);
    kb.position.set(0, 0.755, -0.1);
    g.add(kb);
    const mouse = ball(0.034, clay('#f2ede2'), w * 0.25, 0.77, -0.08, 10);
    mouse.scale.set(1, 0.7, 1.3);
    g.add(mouse);
    const mug = mugSet(o.mugColor || C.mint);
    mug.position.set(-w * 0.3, 0.755, -0.03);
    g.add(mug);
    const note = board(0.24, 0.008, 0.18, clay('#fffaf0'), w * 0.28, 0.76, -0.14, 0.005);
    note.rotation.y = 0.2;
    g.add(note);
    if (o.laptop) {
      const lap = laptop('#e6e0d4');
      lap.position.set(0, 0.755, 0.02);
      lap.rotation.y = Math.PI;
      g.add(lap);
    }
    if (o.papers) {
      const papers = paperStack(4);
      papers.position.set(w * 0.14, 0.755, 0.07);
      g.add(papers);
    }
    ctx.add(g, o.x, o.z, rot);
    ctx.block(g, 0.09);
    const seatX = o.x - Math.sin(rot) * 0.8;
    const seatZ = o.z - Math.cos(rot) * 0.8;
    const ch = chair(o.chairColor || '#e8dccb', o.accent || C.walnut);
    ch.userData.isDeskChair = true;
    // 의자는 모니터가 있는 책상 쪽(+z)을 바라봅니다 — 등지지 않게
    ctx.add(ch, seatX, seatZ, rot);
    return { x: seatX, z: seatZ, yaw: rot, desk: g };
  }

  _resident(ctx, o) {
    const seated = o.seated !== false;
    const mascot = makeMascot({
      kind: o.kind, color: o.color, accessory: o.accessory || 'none', name: o.name, scale: o.scale || 1,
      shellColor: o.shellColor, pose: seated ? 'sit' : 'stand',
    });
    mascot.root.position.set(o.x, seated ? 0.4 : 0, o.z);
    mascot.root.rotation.y = o.yaw || 0;
    if (o.plate !== false) mascot.root.add(nameSprite(o.label || o.name, o.labelColor || '#fff6e6'));
    ctx.group.add(mascot.root);
    const residentHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 8, 6),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    residentHit.position.y = 0.5;
    residentHit.userData.residentName = o.name || o.label || '친구';
    mascot.root.add(residentHit);
    ctx.pickables.push(residentHit);
    const obj = {
      kind: 'resident', assistant: null, character: mascot, hit: residentHit,
      routine: {
        mode: seated ? 'desk' : 'idle', x: o.x, z: o.z, yaw: o.yaw || 0,
        home: { x: o.x, z: o.z, yaw: o.yaw || 0 }, timer: 8 + this._rng() * 12,
        path: null, pathIndex: 0, seated, spot: null,
        phase: this._rng() * Math.PI * 2, status: o.status || '진행 중', idle: 0,
      },
    };
    ctx.characters.push(obj);
    return obj;
  }

  /* ── 통유리 전망 엘리베이터 (전 층 공통) ─────────────────── */

  _buildElevator(ctx) {
    const cx = -5.95;
    const cz = 0.15;
    const W = 1.55;
    const D = 1.55;
    const H = ROOM.wall - 0.32;
    const frameMat = clay('#6a5a48', { roughness: 0.3, metalness: 0.5 });
    const bronze = clay('#b39062', { roughness: 0.28, metalness: 0.5 });
    const glassMat = clay('#f4fcf9', { opacity: 0.26, roughness: 0.08, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const g = new THREE.Group();
    g.name = 'elevator';
    g.add(board(W + 0.14, 0.06, D + 0.14, clay('#ddd6cb'), 0, 0.03, 0, 0.03));
    [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]].forEach(([x, z]) => {
      g.add(box(0.06, H, 0.06, frameMat, x, H / 2, z));
    });
    g.add(board(W + 0.12, 0.1, D + 0.12, bronze, 0, H, 0, 0.02));
    g.add(board(W + 0.1, 0.05, D + 0.1, bronze, 0, 0.06, 0, 0.02));
    // 유리 3면 (뒤·앞·벽쪽)
    g.add(board(W - 0.08, H - 0.2, 0.03, glassMat, 0, H / 2, -D / 2, 0.01));
    g.add(board(W - 0.08, H - 0.2, 0.03, glassMat, 0, H / 2, D / 2, 0.01));
    g.add(board(0.03, H - 0.2, D - 0.08, glassMat, -W / 2, H / 2, 0, 0.01));
    // 벽쪽 유리에 도시 전망 반사 느낌의 띠
    g.add(board(0.02, 0.5, D * 0.8, clay('#f4fbff', { opacity: 0.3, transparent: true, roughness: 0.05 }), -W / 2 + 0.03, H * 0.66, 0, 0.01));
    // 손잡이
    const rail = cyl(0.02, 0.02, W - 0.24, bronze, 0, H * 0.45, -D / 2 + 0.09, 8);
    rail.rotation.z = Math.PI / 2;
    g.add(rail);
    // 천장 조명
    g.add(ball(0.07, clay('#fff6dc', { emissive: '#ffe2b0', emissiveIntensity: 1.2 }), 0, H - 0.12, 0, 10));
    const light = new THREE.PointLight(0xffe6c2, 0.9, 3.6, 1.6);
    light.position.set(0, H - 0.3, 0);
    g.add(light);

    // 통유리 슬라이딩 도어 (동쪽 +x)
    const doorH = H - 0.24;
    const panelW = D / 2 - 0.02;
    const makePanel = (z, dir) => {
      const panel = new THREE.Group();
      panel.add(board(0.035, doorH, panelW, glassMat, 0, doorH / 2 + 0.08, 0, 0.012));
      panel.add(box(0.05, doorH, 0.03, bronze, 0, doorH / 2 + 0.08, -panelW / 2));
      panel.add(box(0.05, doorH, 0.03, bronze, 0, doorH / 2 + 0.08, panelW / 2));
      panel.add(box(0.05, 0.04, panelW, bronze, 0, doorH + 0.08, 0));
      panel.add(box(0.05, 0.04, panelW, bronze, 0, 0.08, 0));
      panel.position.set(W / 2, 0, z);
      panel.userData.homeZ = z;
      panel.userData.dir = dir;
      g.add(panel);
      return panel;
    };
    const doorA = makePanel(-panelW / 2 - 0.012, -1);
    const doorB = makePanel(panelW / 2 + 0.012, 1);
    // 층 표시등
    const indTex = signTexture(String(ctx.def.num), { w: 256, h: 128, bg: '#2b3140', fg: '#ffe9a8', accent: '#a9d6c4', border: true });
    const indicator = plane(0.6, 0.3, clay('#ffffff', { map: indTex, emissive: '#ffffff', emissiveMap: indTex, emissiveIntensity: 0.7 }), W / 2 + 0.05, H - 0.26, 0);
    indicator.rotation.y = Math.PI / 2;
    indicator.name = 'elevatorIndicator';
    g.add(indicator);
    g.add(board(0.06, 0.42, 0.8, clay('#2b3140', { roughness: 0.6 }), W / 2 + 0.02, H - 0.26, 0, 0.02));
    const callTex = signTexture('▲▼', { w: 256, h: 128, bg: '#f6ead8', fg: '#6b4a32', accent: '#c9a37a' });
    const callPanel = plane(0.24, 0.34, clay('#ffffff', { map: callTex }), W / 2 + 0.09, 1.15, D / 2 + 0.42);
    callPanel.rotation.y = Math.PI / 2;
    g.add(callPanel);

    g.position.set(cx, 0, cz);
    ctx.group.add(g);
    // 뒤·앞 유리벽은 통행 불가 (도어 쪽만 열림)
    ctx.nav.addRect(cx - W / 2 - 0.05, cz - D / 2 - 0.05, cx + W / 2 + 0.05, cz - D / 2 + 0.02, 0.02);
    ctx.nav.addRect(cx - W / 2 - 0.05, cz + D / 2 - 0.02, cx + W / 2 + 0.05, cz + D / 2 + 0.05, 0.02);
    ctx.nav.addRect(cx - W / 2 - 0.06, cz - D / 2, cx - W / 2 + 0.02, cz + D / 2, 0.02);

    this.elevators.set(ctx.id, {
      group: g, doors: [doorA, doorB], open: 0, target: 0, panelW,
      floorId: ctx.id, called: false,
      zone: { x1: cx + W / 2 + 0.02, x2: cx + W / 2 + 1.25, z1: cz - D / 2 - 0.15, z2: cz + D / 2 + 0.15 },
      inside: { x1: cx - W / 2 + 0.08, x2: cx + W / 2 - 0.02, z1: cz - D / 2 + 0.08, z2: cz + D / 2 - 0.08 },
    });
  }

  /** 아바타가 엘리베이터 문 앞·안에 있으면 자동으로 열립니다 */
  _updateElevator(dt) {
    const ev = this.elevators.get(this.currentFloor);
    if (!ev) return;
    const av = this.cafe.avatar;
    const ride = this._elevatorRide;
    const inside = av && av.x > ev.inside.x1 && av.x < ev.inside.x2 && av.z > ev.inside.z1 && av.z < ev.inside.z2;
    if (ride) {
      ride.t += dt;
      if (ride.phase === 'close') {
        ev.target = 0;
        if (ride.t >= 0.24) {
          const from = this.currentFloor;
          // 렉 방지: 지나가는 층을 전부 풀 디테일로 그리지 않고 가벼운 층간 프레임만 보입니다
          this._setRideMode(true);
          const dur = Math.max(0.34, Math.min(0.62, Math.abs(ride.target - from) * 0.08));
          this._elevatorRide = {
            phase: 'move', t: 0, dur, from, target: ride.target,
            fromY: floorY(from) + 1.30, toY: floorY(ride.target) + 1.30,
          };
        }
      } else if (ride.phase === 'move') {
        ev.target = 0;
        const k = Math.min(1, ride.t / (ride.dur || 0.6));
        const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        this._target.y = ride.fromY + (ride.toY - ride.fromY) * eased;
        this._updateCamera(0);
        this._updateFrustum();
        // 손님도 엘리베이터를 함께 타고 올라갑니다
        if (this.avatarGroup) this.avatarGroup.position.y = this._target.y - 1.30;
        if (this._rideCabin) this._rideCabin.position.y = this._target.y - 1.30;
        if (k >= 1) {
          this._setRideMode(false);
          this.setFloor(ride.target, { instant: true });
          this._elevatorRide = { phase: 'open', t: 0, target: ride.target };
        }
      } else {
        ev.target = 1;
        if (ride.t >= 0.7) this._elevatorRide = null;
      }
    } else if (av) {
      const nearDoor = av.x > ev.zone.x1 && av.x < ev.zone.x2 && av.z > ev.zone.z1 && av.z < ev.zone.z2;
      ev.target = (inside || nearDoor) ? 1 : 0;
      if (inside && !ev.called) {
        ev.called = true;
        this.onElevatorCall({ floor: this.currentFloor });
      }
      if (!inside) ev.called = false;
    } else {
      ev.target = 0;
    }
    ev.open += (ev.target - ev.open) * Math.min(1, dt * 8);
    ev.open = Math.max(0, Math.min(1, ev.open));
    ev.doors.forEach((door) => {
      door.position.z = door.userData.homeZ + door.userData.dir * ev.open * ev.panelW * 1.04;
    });
  }

  /** 엘리베이터 탑승: 문 닫힘 → 층 이동 → 문 열림 */
  rideElevator(floor) {
    const target = Number(floor);
    if (!this.floors.has(target) || this._elevatorRide) return false;
    this._elevatorRide = { phase: 'close', t: 0, target };
    return true;
  }

  get elevatorBusy() { return !!this._elevatorRide; }

  /** 손님 NPC (앉아서 커피·독서) */
  _npc(ctx, o) {
    const seatedNpc = o.seated !== false;
    const mascot = makeMascot({
      kind: o.kind, color: o.color, accessory: o.accessory || 'none', name: o.name || '', scale: o.scale || 1,
      pose: seatedNpc || o.pose === 'sit' ? 'sit' : 'stand',
    });
    mascot.root.position.set(o.x, o.seated === false ? 0 : 0.4, o.z);
    mascot.root.rotation.y = o.yaw || 0;
    const bubble = bubbleSprite(o.mutters && o.mutters[0] ? o.mutters[0] : '');
    bubble.visible = false;
    mascot.root.add(bubble);
    ctx.group.add(mascot.root);
    if (o.hold) {
      const mug = mugSet(o.mugColor || C.mint);
      mug.position.set(0.16, 0.06, 0.2);
      mascot.root.add(mug);
    }
    this._npcMascots = (this._npcMascots || []);
    const obj = {
      kind: 'npc', character: mascot, hit: null,
      npc: {
        bubble, mutters: o.mutters || [], nextMutter: 5 + this._rng() * 18, hideAt: 0,
      },
      routine: {
        mode: 'idle', seated: o.seated !== false, x: o.x, z: o.z, yaw: o.yaw || 0,
        status: '대기', phase: this._rng() * Math.PI * 2, timer: 999, path: null, pathIndex: 0,
        home: { x: o.x, z: o.z, yaw: o.yaw || 0 }, spot: null, idle: 0,
      },
    };
    ctx.characters.push(obj);
    return obj;
  }

  /* ── 1F 카페 (공개 · 메타버스) ──────────────────────────── */

  _buildCafe(ctx) {
    ctx.group.name = 'cafeFloor';
    ctx.group.userData.floor = 1;

    const hit = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM.width - 0.2, ROOM.depth - 0.2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.rotation.x = -Math.PI / 2;
    hit.position.y = 0.03;
    hit.name = 'cafeFloorHit';
    hit.userData.cafeFloor = true;
    ctx.group.add(hit);
    ctx.pickables.push(hit);

    // ── 프리미엄 카페: 대리석 바 · 헤링본 마루 · 무드 조명 ──────
    this.cafe.catBubbleUntil = 0;

    // (1) 에스프레소 바 — 플루티드 오크 몸체 + 크림 대리석 상판
    const barX = -4.55;
    const barZ = -3.9;
    const counter = coffeeCounter(3.5, 0.72, 1.06);
    ctx.add(counter, barX, barZ, 0);
    ctx.block(counter, 0.12);
    // 바 앞 유리 진열 케이크 돔
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      clay(C.glass, { opacity: 0.26, roughness: 0.06, metalness: 0.05, transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    dome.position.set(-3.12, 1.16, -3.92);
    ctx.group.add(dome);
    ctx.group.add(cyl(0.25, 0.25, 0.05, clay(C.marble, { roughness: 0.4 }), -3.12, 1.12, -3.92, 18));
    ctx.group.add(cyl(0.16, 0.15, 0.13, clay(C.cream, { roughness: 0.95 }), -3.12, 1.21, -3.92, 16));
    ctx.group.add(cyl(0.16, 0.16, 0.03, clay(C.rose, { roughness: 0.9 }), -3.12, 1.29, -3.92, 16));
    ctx.group.add(ball(0.03, clay('#d9553f'), -3.12, 1.32, -3.92, 8));
    // 벽면 2단 원목 선반 + 병·컵 + 간접조명
    [1.6, 2.02].forEach((y) => {
      ctx.group.add(board(3.15, 0.06, 0.32, clay(C.walnut, { roughness: 0.8 }), barX, y, -4.24, 0.02));
      const under = ledStrip(2.9, '#ffd9a0', 1.2);
      under.position.set(barX, y - 0.05, -4.08);
      ctx.group.add(under);
    });
    const bottleColors = ['#8a5f3f', '#c9a25c', '#4f7f74', '#b8553f', '#d9c3a8', '#6a7f9a', '#a8805a'];
    bottleColors.forEach((col, i) => {
      const bx = barX - 1.42 + i * 0.4;
      const bh = 0.24 + (i % 3) * 0.05;
      ctx.group.add(cyl(0.036, 0.046, bh, clay(col, { roughness: 0.45, metalness: 0.1 }), bx, 1.66 + bh / 2, -4.22, 10));
      ctx.group.add(cyl(0.013, 0.013, 0.05, clay('#54432f'), bx, 1.66 + bh + 0.025, -4.22, 6));
      ctx.group.add(board(0.11, 0.05, 0.01, clay('#f7ecd9'), bx, 1.7 + bh * 0.45, -4.185, 0.004));
    });
    [C.mint, C.butter, C.rose, C.sky, C.peach].forEach((col, i) => {
      const cup = mugSet(col);
      cup.position.set(barX - 1.1 + i * 0.52, 2.05, -4.2);
      ctx.group.add(cup);
    });
    // 메뉴 보드
    const menuTex = menuBoardTexture('오늘의 메뉴', 'SLOW COFFEE');
    const menuGroup = new THREE.Group();
    menuGroup.name = 'cafeMenuBoard';
    menuGroup.add(board(1.5, 0.92, 0.06, clay('#2d3b33', { roughness: 0.6 }), 0, 0, 0, 0.04));
    menuGroup.add(plane(1.42, 0.84, clay('#ffffff', { map: menuTex, emissive: '#ffffff', emissiveMap: menuTex, emissiveIntensity: 0.2, roughness: 0.7 }), 0, 0, 0.042));
    menuGroup.position.set(barX, 2.52, -4.31);
    ctx.group.add(menuGroup);

    const machine = espressoMachine('#ccc6ba');
    machine.position.set(-5.55, 1.1, -3.92);
    ctx.group.add(machine);
    // 머신 위 컵 3잔 + 스팀 지팡이 디테일
    [-0.18, 0, 0.18].forEach((dx, i) => {
      const cup = mugSet([C.cream, C.butter, C.rose][i]);
      cup.scale.setScalar(0.8);
      cup.position.set(-5.55 + dx, 1.47, -3.98);
      ctx.group.add(cup);
    });
    ctx.group.add(cyl(0.012, 0.012, 0.16, clay('#c9c3b8', { metalness: 0.6, roughness: 0.3 }), -5.2, 1.24, -3.78, 6));
    const grinder = new THREE.Group();
    grinder.add(cyl(0.11, 0.13, 0.34, clay('#4f5a55', { metalness: 0.25, roughness: 0.45 }), 0, 0.17, 0, 14));
    grinder.add(cyl(0.09, 0.06, 0.12, clay('#38413d'), 0, 0.4, 0, 14));
    grinder.add(cyl(0.06, 0.08, 0.14, clay(C.glass, { opacity: 0.4, transparent: true, roughness: 0.1 }), 0, 0.5, 0, 12));
    grinder.position.set(-4.78, 1.09, -3.92);
    ctx.group.add(grinder);
    // POS 태블릿 · 팁 자
    const pos = laptop('#e9e2d6');
    pos.scale.setScalar(0.72);
    pos.position.set(-3.55, 1.11, -3.74);
    pos.rotation.y = Math.PI - 0.35;
    ctx.group.add(pos);
    const tipJar = cyl(0.07, 0.07, 0.14, clay(C.glass, { opacity: 0.34, transparent: true, roughness: 0.06 }), -4.15, 1.24, -3.7, 12);
    ctx.group.add(tipJar);
    ctx.group.add(cyl(0.055, 0.055, 0.03, clay('#e8c98d', { metalness: 0.5, roughness: 0.3 }), -4.15, 1.18, -3.7, 10));
    // 바 전체 클릭 → 커피 내리기
    const barPick = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.0),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    barPick.position.set(barX, 0.66, -3.42);
    barPick.userData.serveCoffee = true;
    ctx.group.add(barPick);
    ctx.pickables.push(barPick);
    // 바 스툴 3개
    [-5.55, -4.6, -3.65].forEach((x) => {
      const st = stool('#efe3d2');
      ctx.add(st, x, -3.02, 0);
      ctx.block(st, 0.06);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 5, 16), clay(C.brass, { metalness: 0.5, roughness: 0.3 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 0.1, -3.02);
      ctx.group.add(ring);
      ctx.spot(x, -2.98, Math.PI, 'coffee');
      this._registerSeat(ctx, { x, z: -3.02, yaw: Math.PI, type: 'stool', label: '바 스툴' });
    });

    // (2) 디저트 쇼케이스 — 대리석 베이스 + 유리 3단
    const show = dessertCase(1.55);
    ctx.add(show, -1.95, -3.96, 0);
    ctx.block(show, 0.1);
    this._wallSign(ctx, '오늘의 디저트', 'DAILY BAKERY', -1.95, 2.28, -4.33, { w: 1.35, h: 0.42, bg: '#f6ead8', fg: '#7a5a3a', accent: '#c9a37a' });

    // (3) 방명록 보드 — 원목 프레임 + 놋쇠 + 픽처 라이트
    const bFace = wallBoard(boardTexture([], { title: '카페 방명록', sub: '한마디 남겨 주세요' }), 2.9, 1.5);
    bFace.position.set(0.55, 1.62, -4.24);
    bFace.name = 'guestbookBoard';
    ctx.group.add(bFace);
    this._cafeBoard = bFace;
    ctx.group.add(board(3.0, 1.6, 0.03, clay(C.walnut, { roughness: 0.75 }), 0.55, 1.62, -4.31, 0.02));
    [[-0.9, 0.79], [2.0, 0.79], [-0.9, -0.79], [2.0, -0.79]].forEach(([dx, dy]) => {
      ctx.group.add(box(0.07, 0.07, 0.03, clay(C.brass, { metalness: 0.45, roughness: 0.35 }), 0.55 + dx, 1.62 + dy, -4.19));
    });
    const boardLight = pictureLight(2.2);
    boardLight.position.set(0.55, 2.46, -4.16);
    ctx.group.add(boardLight);
    const pickBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    pickBoard.position.set(0, 0, 0.07);
    pickBoard.userData.cafePanel = 'guestbook';
    bFace.add(pickBoard);
    ctx.pickables.push(pickBoard);
    // 게시판 아래 펜 선반
    ctx.group.add(board(2.9, 0.06, 0.24, clay(C.walnut, { roughness: 0.8 }), 0.55, 0.8, -4.3, 0.02));
    [-0.4, 0, 0.4].forEach((dx, i) => {
      const pen = cyl(0.012, 0.012, 0.16, clay([C.rose, C.mint, C.butter][i % 3]), 0.55 + dx, 0.86, -4.28, 5);
      pen.rotation.z = 0.2;
      ctx.group.add(pen);
    });

    // (4) 📚 자료신청방 (놋쇠 프레임 유리 부스)
    const booth = new THREE.Group();
    booth.name = 'requestBooth';
    const bx1 = 2.95, bx2 = 6.35, bz1 = -4.2, bz2 = -2.0;
    this._glassLine(ctx, { axis: 'z', at: bx1, from: bz1 + 0.05, to: bz2 - 0.15, gap: [bz2 - 1.05, bz2 - 0.15], height: 2.2, opacity: 0.24, frame: C.brass });
    this._glassLine(ctx, { axis: 'x', at: bz2, from: bx1 + 0.75, to: bx2, height: 2.2, opacity: 0.24, frame: C.brass });
    booth.add(board(2.0, 0.92, 0.52, clay('#ffffff', { map: marbleTexture(), roughness: 0.4 }), 4.6, 0.46, -3.85, 0.05));
    booth.add(board(2.05, 0.06, 0.58, clay(C.brassDark, { metalness: 0.4, roughness: 0.4 }), 4.6, 0.95, -3.85, 0.03));
    booth.add(board(1.94, 0.58, 0.04, clay(C.oak, { roughness: 0.85 }), 4.6, 0.3, -3.58, 0.02));
    const terminal = laptop('#e9e2d6');
    terminal.position.set(4.6, 0.98, -3.82);
    terminal.rotation.y = Math.PI;
    booth.add(terminal);
    const stoolB = stool('#efe3d2');
    stoolB.position.set(4.6, 0, -3.05);
    booth.add(stoolB);
    const plantB = monstera(0.6);
    plantB.position.set(5.95, 0, -2.62);
    booth.add(plantB);
    const reqTex = signTexture('📚 자료신청방', { sub: '학습지 · 활동지 신청', w: 512, h: 190, bg: '#2f6d5e', fg: '#f4ffe9', accent: '#ffe9a8', border: true, glow: true });
    const reqSign = new THREE.Group();
    reqSign.add(board(1.95, 0.74, 0.06, clay('#245247', { roughness: 0.6 }), 0, 0, 0, 0.04));
    reqSign.add(plane(1.85, 0.68, clay('#ffffff', { map: reqTex, emissive: '#ffffff', emissiveMap: reqTex, emissiveIntensity: 0.5 }), 0, 0, 0.042));
    reqSign.position.set(4.6, 2.3, -2.02);
    booth.add(reqSign);
    const reqPick = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    reqPick.position.set(4.6, 1.2, -2.05);
    reqPick.userData.cafePanel = 'request';
    booth.add(reqPick);
    ctx.pickables.push(reqPick);
    ctx.group.add(booth);
    ctx.nav.addRect(3.5, -4.2, 6.2, -3.5, 0.14);
    ctx.nav.addRect(5.5, -2.7, 6.25, -2.05, 0.12);
    ctx.spot(4.6, -2.7, 0, 'request');

    // (5) 카페 좌석 — 깔끔한 2×2 그리드 (테이블마다 마주 보는 의자 2개)
    const tables = [
      { x: -2.9, z: -2.1 }, { x: -0.25, z: -2.1 },
      { x: -2.9, z: 0.4 }, { x: -0.25, z: 0.4 },
    ];
    tables.forEach((t, i) => {
      const table = roundTable(0.5, 0.72, C.wood);
      ctx.add(table, t.x, t.z, 0);
      ctx.block(table, 0.05);
      ctx.group.add(board(1.02, 0.02, 0.74, clay('#ffffff', { map: marbleTexture(), roughness: 0.34 }), t.x, 0.737, t.z, 0.02));
      [-1, 1].forEach((side) => {
        const sz = t.z + side * 0.82;
        const yaw = side < 0 ? 0 : Math.PI;
        const ch = bistroChair(i % 2 ? '#e9d5ba' : '#f0e2cf', C.walnut);
        ctx.add(ch, t.x, sz, yaw);
        ctx.spot(t.x, sz, yaw, 'cafe');
        this._registerSeat(ctx, { x: t.x, z: sz, yaw, type: 'chair', label: '카페 의자' });
      });
      const mug = mugSet([C.mint, C.rose, C.butter, C.sky][i % 4]);
      mug.position.set(t.x - 0.16, 0.78, t.z - 0.04);
      ctx.group.add(mug);
      const mini = plant(0.22, '#8fbf87');
      mini.position.set(t.x + 0.17, 0.742, t.z + 0.06);
      ctx.group.add(mini);
      this._pendant(ctx, t.x, t.z, 2.5, i % 2 ? C.amber : '#f7e2bb');
    });
    // 커뮤니티 테이블 — 대리석 상판, 양쪽에 의자 2개씩
    const community = longTable(2.2, 0.9, C.walnut);
    ctx.add(community, 1.55, -1.45, 0);
    ctx.block(community, 0.08);
    ctx.group.add(board(2.12, 0.025, 0.84, clay('#ffffff', { map: marbleTexture(), roughness: 0.32 }), 1.55, 0.762, -1.45, 0.02));
    const vase = cyl(0.08, 0.06, 0.22, clay(C.glass, { opacity: 0.3, transparent: true, roughness: 0.08 }), 1.55, 0.88, -1.45, 12);
    ctx.group.add(vase);
    ctx.group.add(ball(0.1, clay(C.rose), 1.55, 1.0, -1.45, 10));
    [0.8, 2.3].forEach((x) => {
      const ch = bistroChair('#e9d5ba', C.walnut);
      ctx.add(ch, x, -2.2, 0);
      ctx.spot(x, -2.2, 0, 'cafe');
      this._registerSeat(ctx, { x, z: -2.2, yaw: 0, type: 'chair', label: '커뮤니티 의자' });
      const ch2 = bistroChair('#e9d5ba', C.walnut);
      ctx.add(ch2, x, -0.7, Math.PI);
      this._registerSeat(ctx, { x, z: -0.7, yaw: Math.PI, type: 'chair', label: '커뮤니티 의자' });
    });

    // 스터디룸 · 휴게 라운지 — 소파 앞을 막는 파티션 없음
    this._studyRoom(ctx, { x1: -6.35, x2: -3.4, z1: 1.9, z2: 4.15 });
    this._restZone(ctx, { x1: 3.7, x2: 6.3, z1: 1.6, z2: 4.15, sofaColor: '#c99a86', rugBase: '#f2e0d2', rugAccent: '#dcc0a8', lounge: true, seats: true });
    // 셀프바 — 오른쪽 벽면, 소파로 가는 길을 가로막지 않게
    this._sidePantry(ctx, { x: 6.0, z: -1.2, len: 1.7, dir: -1, sign: '셀프바' });

    // (6) 현관 · 벽 장식 · 아치 거울 · 플랜테리어
    ctx.add(doormat(1.7, 0.8), 0.9, 3.55, 0);
    ctx.wall(neonSign('OPEN', { w: 0.8, accent: C.mint }), 2.52, 2.62, -4.3, 0);
    ctx.wall(neonSign('느린학습자 배움연구소', { w: 1.75, accent: '#a9d6c4' }), 0.55, 2.56, -4.33, 0);
    const menuStand = easel(0.94, 1.16);
    ctx.add(menuStand, 2.3, 3.45, -0.3);
    ctx.nav.addRect(1.9, 3.1, 2.7, 3.8, 0.1);
    const chalkTex = menuBoardTexture('오늘의 커피', 'CHALK ART');
    const chalk = plane(0.78, 0.62, clay('#ffffff', { map: chalkTex, roughness: 0.9 }), 0, 0.72, 0.115);
    menuStand.add(chalk);

    const mirror = archMirror(0.95, 1.7);
    mirror.position.set(-0.55, 0.92, 3.86);
    mirror.rotation.y = 0.4;
    ctx.group.add(mirror);
    const mirrorBase = board(0.8, 0.06, 0.34, clay('#ffffff', { map: marbleTexture(), roughness: 0.4 }), -0.55, 0.03, 3.86, 0.02);
    mirrorBase.rotation.y = 0.4;
    ctx.group.add(mirrorBase);
    ctx.block(mirror, 0.06);
    const mirrorPick = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.7), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    mirrorPick.position.set(-0.46, 1.0, 3.99);
    mirrorPick.rotation.y = 0.4;
    mirrorPick.userData.avatarMirror = true;
    ctx.group.add(mirrorPick);
    ctx.pickables.push(mirrorPick);
    const art1 = this._artFrame(ctx, { x: -6.47, y: 1.86, z: -2.55, yaw: Math.PI / 2, color: '#d9b8a2', label: 'SLOW' });
    const art2 = this._artFrame(ctx, { x: -6.47, y: 1.86, z: -3.35, yaw: Math.PI / 2, color: '#b8c9bd', label: 'BREW' });
    ctx.group.add(art1);
    ctx.group.add(art2);

    this._plantAt(ctx, -1.3, 0.45, 0.95);
    this._plantAt(ctx, 6.05, 3.85, 1.1);
    this._plantAt(ctx, 3.15, 0.95, 0.75);
    const olive = oliveTree(1.05);
    ctx.add(olive, -2.35, 3.92, 0.4);
    ctx.block(olive, 0.08);
    this._plantAt(ctx, 1.55, -3.9, 0.65);

    // (7) 키오스크 · 낮잠 고양이 · 숨은 오브젝트
    const kiosk = kioskStand();
    ctx.add(kiosk, 2.55, 1.55, 0.16);
    ctx.block(kiosk, 0.3);
    const kioskPick = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.55), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    kioskPick.position.set(2.55, 1.0, 1.7);
    kioskPick.rotation.y = 0.16;
    kioskPick.userData.cafeQuiz = true;
    ctx.group.add(kioskPick);
    ctx.pickables.push(kioskPick);

    const sun = sunbeam(2.4, 1.7, 0.2);
    sun.position.set(3.25, 0.026, 3.96);
    ctx.group.add(sun);
    const cat = sleepingCat();
    cat.position.set(3.25, 0, 3.99);
    cat.scale.setScalar(1.16);
    cat.rotation.y = 1.35;
    cat.userData.baseY = 0;
    ctx.group.add(cat);
    ctx.nav.addRect(2.78, 3.52, 3.72, 4.32, 0.05);
    const catPick = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.72), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    catPick.position.set(3.25, 0.42, 4.12);
    catPick.rotation.y = -0.55;
    catPick.userData.catNap = true;
    ctx.group.add(catPick);
    ctx.pickables.push(catPick);
    this.cafe.cat = cat;
    const catTag = wallSign('낮잠 고양이', 'NYAONG', { w: 0.62, h: 0.2, bg: '#f7ecdc', fg: '#7a5a3a', accent: '#e8b56a' });
    catTag.position.set(2.55, 0.72, 4.18);
    catTag.rotation.y = -0.2;
    ctx.group.add(catTag);

    // 숨은 오브젝트 1: 행운의 고양이 (바 끝)
    const maneki = manekiNeko();
    maneki.position.set(-2.94, 1.09, -4.05);
    maneki.scale.setScalar(0.92);
    ctx.group.add(maneki);
    this._registerHidden(ctx, { id: 'maneki', label: '행운의 고양이', emoji: '🐱', x: -2.94, y: 1.3, z: -3.9, w: 0.62, h: 0.62 });
    // 숨은 오브젝트 2: 책더미 (방명록 선반)
    const charley = new THREE.Group();
    charley.add(board(1.15, 0.06, 0.36, clay(C.walnut, { roughness: 0.8 }), 0, 0.86, 0, 0.02));
    charley.add(box(0.05, 0.86, 0.05, clay(C.walnut), -0.5, 0.43, -0.12));
    charley.add(box(0.05, 0.86, 0.05, clay(C.walnut), 0.5, 0.43, -0.12));
    const books = bookStack(4);
    books.position.set(1.88, 0.9, -4.12);
    charley.add(books);
    ctx.group.add(charley);
    this._registerHidden(ctx, { id: 'books', label: '몰래 읽는 책더미', emoji: '📚', x: 1.88, y: 1.05, z: -3.92, w: 0.78, h: 0.6 });
    // 숨은 오브젝트 3: 행운의 화분 (몬스테라)
    const luckyPlant = monstera(1.05);
    ctx.add(luckyPlant, -1.55, 3.95, 0.2);
    ctx.block(luckyPlant, 0.08);
    this._registerHidden(ctx, { id: 'plant', label: '행운의 몬스테라', emoji: '🪴', x: -1.55, y: 0.88, z: 3.82, w: 0.9, h: 1.2 });

    ctx.spot(1.0, 3.2, Math.PI, 'entry');
    ctx.spot(-3.0, 3.0, 0, 'cafe');
    ctx.spot(2.1, 1.9, 0.8, 'cafe');

    // (8) 손님 NPC — 의자에 앉아 다리를 굽히고 마주 보고 이야기합니다
    this._sitNPC(ctx, {
      x: -2.9, z: -2.92, yaw: 0, kind: 'cat', color: '#f6c3a4', hold: true, mugColor: C.rose,
      chairColor: '#f0e2cf', mutters: ['오늘 학습지 봤어?', '아이들이 진짜 좋아하더라', '한 잔 더 할까? ☕'],
    });
    this._sitNPC(ctx, {
      x: -2.9, z: -1.28, yaw: Math.PI, kind: 'bunny', color: '#d9c6ea', hold: true, mugColor: C.mint,
      chairColor: '#e9d5ba', mutters: ['응! 받아쓰기 편했어', '이번 주 자료도 좋았어', '창가 자리 최고야'],
    });
    this._sitNPC(ctx, {
      x: -0.25, z: -0.42, yaw: 0, kind: 'fox', color: '#f0b083', hold: true, mugColor: C.butter,
      chairColor: '#e9d5ba', mutters: ['릴스 반응 좋았어?', '오늘 분위기 좋네', '케이크 하나 더…'],
    });
    this._sitNPC(ctx, {
      x: -0.25, z: 1.22, yaw: Math.PI, kind: 'bear', color: '#f6d98a', hold: true, mugColor: C.mint,
      chairColor: '#f0e2cf', mutters: ['자료신청 해볼까?', '여기 진짜 편하다', '고양이 또 자네 ㅎㅎ'],
    });
    // 바 스툴에 앉아 바를 바라보는 손님
    this._npc(ctx, {
      x: -4.6, z: -3.02, yaw: Math.PI, seated: true, hold: true, mugColor: C.peach,
      kind: 'penguin', color: '#bcd6e6', mutters: ['라떼 한 잔 주세요', '원두 향 좋다 ☕'],
    });
    // 스터디룸에서 공부하는 손님
    this._sitNPC(ctx, {
      x: -4.875, z: 2.245, yaw: 0, kind: 'sprout', color: '#a9d6c4', chairColor: '#efe3d2',
      mutters: ['여기 조용해서 좋아', '오늘은 여기서 집중!'],
    });
    // 라운지 체어에 앉아 소파 쪽을 보는 손님
    this._sitNPC(ctx, {
      x: 4.2, z: 1.75, yaw: 0, kind: 'duck', color: '#f8e19a', chairColor: '#e7d6c4', hold: true, mugColor: C.cream,
      mutters: ['소파 자리 비었네', '이 카페 좋아한다'],
    });

    // 바 위 은은한 무드등 (실제 조명은 1개만)
    const barGlow = new THREE.PointLight(0xffcf94, 0.5, 5.2, 1.9);
    barGlow.position.set(barX, 2.1, -3.1);
    ctx.group.add(barGlow);
    this._cafeBarGlow = barGlow;
  }

  /* ── 2F 피클 비서실 (세이지 · 화이트 연구실) ─────────────── */

  _buildPickle(ctx) {
    ctx.group.name = 'pickleFloor';
    ctx.group.userData.floor = 2;
    this._staffSlots = [];

    // (1) 피클 회의실 — 세이지 유리벽 + 앞문
    const mr = { x1: -6.35, x2: -3.55, z1: -4.18, z2: -2.5 };
    const mcx = (mr.x1 + mr.x2) / 2;
    const mcz = (mr.z1 + mr.z2) / 2;
    this._glassLine(ctx, { axis: 'z', at: mr.x2, from: mr.z1, to: mr.z2, height: 2.15, opacity: 0.17, frame: '#a9bda2' });
    this._glassLine(ctx, { axis: 'x', at: mr.z2, from: mr.x1, to: mr.x2, gap: [mcx - 0.55, mcx + 0.55], height: 2.15, opacity: 0.17, frame: '#a9bda2' });
    const mt = longTable(1.5, 0.75, '#f5f9f0');
    ctx.add(mt, mcx, mcz, 0);
    ctx.block(mt, 0.05);
    ctx.group.add(board(1.44, 0.02, 0.69, clay('#ffffff', { map: marbleTexture(), roughness: 0.35 }), mcx, 0.765, mcz, 0.02));
    [-0.36, 0.36].forEach((dx) => {
      [-1, 1].forEach((side) => {
        const sx = mcx + dx;
        const sz = mcz + side * 0.72;
        const yaw = side < 0 ? 0 : Math.PI;
        const ch = chair('#dbe6cf', '#94aa88');
        ctx.add(ch, sx, sz, yaw);
        ctx.spot(sx, sz, yaw, 'meeting');
      });
    });
    const mSign = wallSign('피클 회의실', 'PICKLE MEETING', { w: 1.5, h: 0.4, bg: '#2f4433', fg: '#f2f8ec', accent: '#c6dfb4', border: true });
    mSign.position.set(mcx, 2.55, mr.z2 + 0.04);
    ctx.group.add(mSign);
    this._dashboard(ctx, mcx, 1.62, mr.z1 + 0.13, 1.1, 0.68, 'office', { glow: 0.3 });
    this._pendant(ctx, mcx, mcz, 2.5, '#dff3d2');

    // (2) 실험실 벤치 — 흰 상판 + 유리 플라스크
    const lab = longTable(2.0, 0.74, '#f7fbf3');
    ctx.add(lab, 1.95, -3.4, 0);
    ctx.block(lab, 0.08);
    ctx.group.add(board(1.94, 0.02, 0.68, clay('#ffffff', { map: marbleTexture(), roughness: 0.32 }), 1.95, 0.772, -3.4, 0.02));
    [[1.35, '#a9d6c4'], [1.95, '#c6dfb4'], [2.5, '#b7d9e8']].forEach(([x, col]) => {
      ctx.group.add(cyl(0.08, 0.11, 0.26, clay(C.glass, { opacity: 0.42, transparent: true, roughness: 0.08 }), x, 0.92, -3.42, 12));
      ctx.group.add(cyl(0.07, 0.07, 0.1, clay(col, { opacity: 0.9, roughness: 0.9 }), x, 0.83, -3.42, 12));
    });
    this._wallSign(ctx, '피클 실험실', 'IDEA LAB', 1.95, 2.3, -4.3, { w: 1.4, h: 0.34, bg: '#2f4433', fg: '#f2f8ec', accent: '#c6dfb4', border: true });

    // (3) 탕비실 (오른쪽 뒤) · 휴게실 (오른쪽 앞) — 소파 앞 파티션 없음
    this._pantryZone(ctx, { x1: 3.8, x2: 6.35, z1: -4.15, z2: -2.6, noSlat: true });
    this._restZone(ctx, {
      x1: 4.0, x2: 6.3, z1: 1.55, z2: 4.15, sofaColor: '#b3c7a6',
      rugBase: '#eef3e7', rugAccent: '#cbdbc0', lounge: true,
    });

    // (4) 뒤 벽 — 대시보드 · 네온 · 부서 표시
    this._dashboard(ctx, -0.15, 1.92, -4.3, 2.25, 1.12, 'office', { name: 'officeDashboard' });
    ctx.wall(neonSign('피클 비서실', { w: 1.85, accent: '#a8d0a2' }), -0.15, 2.85, -4.3, 0);
    this._wallSign(ctx, '2F · 피클', 'DALBONGI & PICKLE', -5.7, 2.5, -4.32, { w: 1.5, h: 0.46, bg: '#2f4433', accent: '#c6dfb4', border: true });
    const deptA = wallSign('📅 일정관리 부서', 'SCHEDULE · SCHOOL · TODO', { w: 1.95, h: 0.4, bg: '#33402f', fg: '#f4faee', accent: '#dcebc9' });
    deptA.position.set(-2.95, 2.42, -4.3);
    ctx.group.add(deptA);
    const deptB = wallSign('🧪 느린학습자 배움연구소', 'BLOG · WORKSHEET · WRITING', { w: 2.2, h: 0.4, bg: '#2f4433', fg: '#f2f8ec', accent: '#c6dfb4' });
    deptB.position.set(2.55, 2.42, -4.3);
    ctx.group.add(deptB);
    // 낮은 세이지 화단 칸막이 — 시야·동선을 막지 않는 0.75m 높이
    [-2.6, -1.9, 1.9, 2.6].forEach((z) => {
      ctx.group.add(board(0.42, 0.75, 0.62, clay('#dce7d4', { roughness: 0.9 }), 0.05, 0.375, z, 0.03));
      const p = plant(0.5, '#8fbf87');
      p.position.set(0.05, 0.74, z);
      ctx.group.add(p);
      ctx.nav.addRect(-0.18, z - 0.33, 0.28, z + 0.33, 0.05);
    });

    // (5) 6 자리 — 모두 모니터 정면 (왼쪽 3 · 오른쪽 3)
    const slots = [
      { x: -4.4, z: -1.3 }, { x: -2.9, z: -1.3 }, { x: -1.4, z: -1.3 },
      { x: 1.6, z: -1.3 }, { x: 3.1, z: -1.3 }, { x: 4.6, z: -1.3 },
    ];
    slots.forEach((slot, i) => {
      const seat = this._desk(ctx, {
        x: slot.x, z: slot.z, rot: 0, w: 1.45, d: 0.74,
        screen: i % 2 ? 'code' : 'office',
        color: '#f6faf1', chairColor: '#cfdec2', accent: '#94aa88',
        mugColor: [C.mint, C.butter, C.rose, C.sky, C.peach, C.lilac][i % 6],
        name: 'staffDesk' + i,
      });
      this._staffSlots.push({ x: seat.x, z: seat.z, yaw: seat.yaw });
      ctx.spot(seat.x, seat.z, seat.yaw, 'desk');
      ctx.group.add(board(0.36, 0.02, 0.12, clay('#ffffff'), slot.x, 0.762, slot.z - 0.3, 0.01));
    });

    // (6) 달붕이 총괄석 — 방을 바라보는 자리
    const chiefSeat = this._desk(ctx, {
      x: -4.95, z: 2.4, rot: Math.PI / 2, w: 1.8, d: 0.82, dual: true, screen: 'office',
      papers: true, name: 'chiefDesk', color: '#f8fbf4', chairColor: '#c6d8b8', accent: '#8fa984',
    });
    const chiefMascot = makeMascot({ kind: 'pickle', color: '#a8d0a2', accessory: 'headset', name: '달붕이', scale: 1.02 });
    chiefMascot.root.position.set(chiefSeat.x, 0.4, chiefSeat.z);
    chiefMascot.root.rotation.y = chiefSeat.yaw;
    chiefMascot.root.add(nameSprite('달붕이 총괄', '#e9ffe6'));
    ctx.group.add(chiefMascot.root);
    ctx.characters.push({
      kind: 'chief', assistant: null, character: chiefMascot, hit: null,
      routine: {
        mode: 'desk', x: chiefSeat.x, z: chiefSeat.z, yaw: chiefSeat.yaw,
        home: { x: chiefSeat.x, z: chiefSeat.z, yaw: chiefSeat.yaw },
        timer: 45, path: null, pathIndex: 0, seated: true, spot: null, phase: 1.2, status: '진행 중',
      },
    });

    // (7) 책장 · 화분 · 조명
    const shelfL = shelf(2.0, 1.7, 0.34, '#e8f0e0');
    shelfL.position.set(6.34, 0, -0.55);
    shelfL.rotation.y = -Math.PI / 2;
    ctx.group.add(shelfL);
    ctx.nav.addRect(6.16, -1.57, 6.52, 0.47, 0.08);
    [0.32, 0.78, 1.24].forEach((y) => {
      const row = bookRow(6, 1.6, ['#a9d6c4', '#dcebc9', '#f6efd2', '#cbbde0', '#b9d7ee']);
      row.position.set(6.3, y, -0.55);
      row.rotation.y = -Math.PI / 2;
      ctx.group.add(row);
    });
    this._plantAt(ctx, -6.15, 1.0, 1.0, '#8fbf87');
    this._plantAt(ctx, 0.6, 2.9, 0.78, '#9ccf9a');
    this._plantAt(ctx, -3.6, 4.0, 0.9, '#8fbf87');
    const sageTree = oliveTree(0.95);
    ctx.add(sageTree, 4.15, -1.55, 0.5);
    ctx.block(sageTree, 0.08);
    this._pendant(ctx, -0.15, 0.3, 2.56, '#e6f6dc');
    this._pendant(ctx, 3.05, 2.4, 2.5, '#cfe8c2');
    this._rug(ctx, -0.1, -0.9, 7.0, 1.5, '#eef3e7', '#d3e0c8');
    this._rug(ctx, 3.0, 2.6, 2.6, 1.9, '#f2f6ec', '#d8e4cd');
    ctx.spot(-0.15, 2.4, Math.PI, 'rest');
    ctx.spot(-4.6, -2.9, 0, 'meeting');
    ctx.spot(2.4, -2.2, 0, 'coffee');

  }

  /* ── 3F 뮤즈 (크리에이티브 스튜디오 · 핑크/퍼플) ─────────── */

  _buildMuse(ctx) {
    ctx.group.name = 'museFloor';
    ctx.group.userData.floor = 3;

    // (1) 촬영 스튜디오 — 유리벽 + 문
    const st = { x1: 3.2, x2: 6.35, z1: -4.18, z2: -1.95 };
    this._glassLine(ctx, { axis: 'z', at: st.x1, from: st.z1, to: st.z2, gap: [st.z2 - 1.05, st.z2 - 0.2], height: 2.2, opacity: 0.18, frame: '#d9a7c0' });
    this._glassLine(ctx, { axis: 'x', at: st.z2, from: st.x1, to: st.x2, height: 2.2, opacity: 0.18, frame: '#d9a7c0' });
    this._backdropRoll(ctx, { x: 5.55, z: -3.95, color: '#f2c9dc' });
    this._ringLight(ctx, { x: 4.25, z: -2.85 });
    this._studioCamera(ctx, { x: 5.0, z: -2.55, yaw: Math.PI });
    const modelStool = stool('#f0d8e2');
    ctx.add(modelStool, 5.55, -3.05, 0.4);
    ctx.block(modelStool, 0.05);
    this._wallSign(ctx, '촬영 스튜디오', 'CONTENT STUDIO', 4.78, 2.4, st.z2 + 0.05, { w: 1.5, h: 0.36, bg: '#3a1d38', fg: '#ffe9f6', accent: '#f3a7cd', border: true });

    // (2) 소셜 전광판 — 인스타그램 · 스레드
    this._billboard(ctx, {
      x: -1.15, y: 1.86, z: -4.22, w: 4.3, h: 1.85, tex: socialBillboardTexture(),
      frame: '#241328', glow: 0.95,
    });
    ctx.wall(neonSign('MUSE STUDIO', { w: 1.55, accent: '#f3a7cd' }), 1.85, 2.62, -4.3, 0);
    this._wallSign(ctx, '3F · 뮤즈', 'CREATIVE · SNS', -5.65, 2.5, -4.32, { w: 1.45, h: 0.44, bg: '#3a1d38', accent: '#f3a7cd', border: true });

    // (3) 무드 보드 (왼쪽 벽) + 아이디어 테이블
    const mood = wallBoard(boardTexture(['릴스 3편', '카드뉴스', '학습지 표지', '블로그 주제', '인스타 피드', '스레드'],
      { title: '뮤즈 기획 보드', sub: 'IDEA · SCHEDULE', base: '#fff4fa' }), 2.4, 1.45);
    mood.position.set(-6.42, 1.75, -1.4);
    mood.rotation.y = Math.PI / 2;
    mood.name = 'museBoard';
    ctx.group.add(mood);
    for (let i = 0; i < 6; i += 1) {
      const note = board(0.3, 0.38, 0.03, clay(['#f3a7cd', '#ffe08a', '#a9d6c4', '#cbbde0', '#ffc2a8', '#9fd0ea'][i], { roughness: 0.95 }), -6.32, 1.25 + (i % 3) * 0.46, 0.1 + Math.floor(i / 3) * 0.5, 0.01);
      note.rotation.y = Math.PI / 2;
      ctx.group.add(note);
    }
    const idea = roundTable(0.62, 0.7, '#f7e7f0');
    ctx.add(idea, 1.5, 1.35, 0);
    ctx.block(idea, 0.06);
    [0, 1, 2].forEach((k) => {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      const sx = 1.5 + Math.cos(a) * 0.95;
      const sz = 1.35 + Math.sin(a) * 0.95;
      const yaw = Math.atan2(1.5 - sx, 1.35 - sz);
      const stl = stool(['#f3a7cd', '#ffe08a', '#cbbde0'][k]);
      ctx.add(stl, sx, sz, yaw);
      ctx.block(stl, 0.03);
      ctx.spot(sx, sz, yaw, 'creative');
    });
    this._pendant(ctx, 1.5, 1.35, 2.55, '#ffd0e8');

    // (4) 4석 크리에이티브 데스크 — 모니터 정면
    const slots = [{ x: -4.05 }, { x: -2.55 }, { x: -1.05 }, { x: 0.45 }];
    slots.forEach((slot, i) => {
      const seat = this._desk(ctx, {
        x: slot.x, z: -1.25, rot: 0, w: 1.32, d: 0.76, dual: i === 3,
        screen: i % 2 ? 'office' : 'code', color: '#fdf3f8', chairColor: '#eccfd6', accent: '#d79ab8',
        mugColor: [C.rose, C.lilac, C.peach, C.butter][i % 4], papers: true,
        name: 'museDesk' + i,
      });
      ctx.spot(seat.x, seat.z, seat.yaw, 'desk');
      if (i === 1) {
        this._resident(ctx, {
          x: seat.x, z: seat.z, yaw: seat.yaw, kind: 'turtle', color: '#9edba1', shellColor: '#3f7c4c',
          accessory: 'none', name: '느림표', label: '🐢 느림표', status: '진행 중',
        });
      }
    });
    // 보조 책상 (편집·캡션)
    const editDesk = this._desk(ctx, { x: 2.15, z: -0.35, rot: 0, w: 1.4, d: 0.72, screen: 'office', laptop: true, name: 'editDesk' });
    ctx.spot(editDesk.x, editDesk.z, editDesk.yaw, 'desk');
    // 크리에이티브 스태프 — 모니터를 바라보고 앉아 일하는 중
    this._npc(ctx, { x: -4.05, z: -2.05, yaw: 0, seated: true, kind: 'fox', color: '#f0b083', mutters: ['릴스 컷 편집 중', '이 템플릿 예쁘다'] });
    this._npc(ctx, { x: -1.05, z: -2.05, yaw: 0, seated: true, kind: 'bunny', color: '#d9c6ea', mutters: ['캡션 다듬는 중', '인스타 반응 좋아!'] });
    this._npc(ctx, { x: 2.15, z: -1.15, yaw: 0, seated: true, kind: 'cat', color: '#f6c3a4', mutters: ['썸네일 고르는 중', '스레드 글 써 볼까'] });

    // (5) 세이지 휴게 · 셀프바
    this._restZone(ctx, {
      x1: 4.0, x2: 6.3, z1: 1.55, z2: 4.15, sofaColor: '#e9c3d1',
      rugBase: '#fbeef4', rugAccent: '#efd0dd', lounge: true,
    });
    this._sidePantry(ctx, { x: -6.2, z: 2.55, len: 1.8, dir: 1, sign: '셀프바' });
    const sh = shelf(1.7, 1.5, 0.32, '#f3dce8');
    sh.position.set(-0.9, 0, 3.95);
    ctx.group.add(sh);
    ctx.nav.addRect(-1.75, 3.82, -0.05, 4.2, 0.08);
    [0.28, 0.74, 1.2].forEach((y) => {
      const row = bookRow(5, 1.4, [C.rose, C.butter, C.mint, C.lilac, C.sky]);
      row.position.set(-0.9, y, 3.95);
      ctx.group.add(row);
    });
    this._plantAt(ctx, 3.05, 3.65, 0.95, '#8fbf87');
    this._plantAt(ctx, 2.25, -3.5, 0.72, '#a9d6c4');
    this._plantAt(ctx, -3.5, 3.85, 1.0, '#8fbf87');
    const tree = oliveTree(0.9);
    ctx.add(tree, 3.15, 1.1, 0.4);
    ctx.block(tree, 0.08);
    this._rug(ctx, -2.3, -0.1, 5.2, 2.0, '#fbeef4', '#efd0dd');
    this._pendant(ctx, -2.3, -1.25, 2.56, '#ffd0e8');
    ctx.spot(-5.6, 1.2, Math.PI / 2, 'cafe');
    ctx.spot(2.6, 2.6, Math.PI, 'rest');

    // 크리에이티브 라운지 — 엘리베이터 앞 통로를 비우고 그 오른쪽에
    this._rug(ctx, -2.75, 1.55, 2.4, 1.9, '#f7e6ef', '#e3bdcd');
    [-3.35, -2.15].forEach((x, i) => {
      const lc = loungeChair(i ? '#f2d5e1' : '#f8e6ee');
      ctx.add(lc, x, 1.25, 0.45);
      ctx.spot(x, 1.25, 0.45, 'creative');
    });
    const lowTable = roundTable(0.34, 0.4, '#e9c3d1');
    ctx.add(lowTable, -2.75, 2.1, 0);
    ctx.block(lowTable, 0.05);
    ctx.group.add(ball(0.09, clay(C.rose), -2.75, 0.55, 2.1, 10));
    this._plantAt(ctx, -4.75, 1.75, 0.7, '#8fbf87');

    // (6) 조명 · 액자
    const neonLamp = new THREE.PointLight(0xff9fd4, 0.7, 5.2, 1.8);
    neonLamp.position.set(-1.0, 1.9, -3.4);
    ctx.group.add(neonLamp);
    this._artFrame(ctx, { x: -6.45, y: 1.75, z: 1.35, yaw: Math.PI / 2, color: '#e9b7cf', label: 'MUSE' });
  }

  /* ── 4F 클로드 (테라코타 · 다크 슬레이트 개발실) ─────────── */

  _buildClaude(ctx) {
    ctx.group.name = 'claudeFloor';
    ctx.group.userData.floor = 4;

    // (1) 서버룸 — 유리벽 + 문
    const sv = { x1: 4.45, x2: 6.35, z1: -4.18, z2: -2.35 };
    this._glassLine(ctx, { axis: 'z', at: sv.x1, from: sv.z1, to: sv.z2, gap: [sv.z2 - 1.0, sv.z2 - 0.2], height: 2.2, opacity: 0.2, frame: '#c4693f' });
    this._glassLine(ctx, { axis: 'x', at: sv.z2, from: sv.x1, to: sv.x2, height: 2.2, opacity: 0.2, frame: '#c4693f' });
    [[5.15, -3.55], [5.95, -3.55]].forEach(([x, z], i) => {
      const rack = serverRack(1.8);
      ctx.add(rack, x, z, Math.PI);
      ctx.block(rack, 0.08);
      const glow = ledStrip(0.5, i ? '#ffb27a' : '#8fe3c0', 1.5);
      glow.position.set(x, 1.2, z + 0.3);
      glow.rotation.x = Math.PI / 2;
      ctx.group.add(glow);
    });
    this._wallSign(ctx, '서버룸', 'SERVER ROOM', 4.55, 2.35, -2.3, { w: 1.1, h: 0.3, bg: '#2c2320', fg: '#ffd9b8', accent: '#c4693f', border: true });

    // (2) 코드 · 터미널 월 디스플레이
    this._billboard(ctx, {
      x: -1.7, y: 1.85, z: -4.22, w: 4.5, h: 1.85, tex: codeWallTexture(),
      frame: '#241d19', glow: 0.8,
    });
    ctx.wall(neonSign('CLAUDE LAB', { w: 1.6, accent: '#e07a4a' }), 2.55, 2.6, -4.3, 0);
    this._wallSign(ctx, '4F · 클로드', 'DEV & ANALYSIS', -5.65, 2.5, -4.32, { w: 1.45, h: 0.44, bg: '#2c2320', accent: '#e07a4a', border: true });
    const termSign = wallSign('빌드 · 테스트 · 배포', 'TERMINAL WALL', { w: 2.0, h: 0.3, bg: '#1b1714', fg: '#ffd9b8', accent: '#c4693f' });
    termSign.position.set(-4.9, 2.86, -4.3);
    ctx.group.add(termSign);
    // 테라코타 원목 슬랫 (양옆 포인트) + 앰버 LED
    [[-5.15, -4.3], [3.9, -4.3]].forEach(([x, z]) => {
      for (let i = 0; i < 5; i += 1) {
        ctx.group.add(box(0.12, 2.5, 0.1, clay(i % 2 ? '#c4693f' : '#a8562f', { roughness: 0.85 }), x + i * 0.17, 1.26, z + 0.04));
      }
    });
    const codeGlow = ledStrip(4.3, '#ffa463', 1.1);
    codeGlow.position.set(-1.7, 0.96, -4.12);
    codeGlow.rotation.x = Math.PI / 2;
    ctx.group.add(codeGlow);
    const wb = whiteboard(1.5, 0.95);
    wb.position.set(3.05, 1.6, -4.24);
    ctx.group.add(wb);
    const deployBoard = wallBoard(boardTexture(['빌드 통과', 'RLS 점검', '브리지 연결', '테스트 4/4', '배포 대기', '로그 확인'],
      { title: '배포 체크리스트', sub: 'deploy checklist', base: '#2a2320' }), 1.35, 1.2);
    deployBoard.position.set(1.45, 1.72, -4.26);
    ctx.group.add(deployBoard);

    // (3) 듀얼 모니터 워크스테이션 4석 (2×2)
    const desks = [
      { x: -2.75, z: -1.35 }, { x: 0.95, z: -1.35 },
      { x: -2.75, z: 1.45 }, { x: 0.95, z: 1.45 },
    ];
    desks.forEach((d, i) => {
      const seat = this._desk(ctx, {
        x: d.x, z: d.z, rot: 0, w: 1.8, d: 0.88, dual: true, triple: i === 1,
        screen: 'code', color: '#4a3a2f', chairColor: '#3d3430', accent: '#8a5a3f',
        mugColor: [C.butter, C.peach, C.sky, C.mint][i % 4], laptop: true, papers: true,
        name: 'claudeDesk' + i,
      });
      ctx.spot(seat.x, seat.z, seat.yaw, 'desk');
      ctx.group.add(board(0.36, 0.02, 0.13, clay('#e9d8c5'), d.x, 0.762, d.z - 0.32, 0.01));
      if (i === 0) {
        this._resident(ctx, {
          x: seat.x, z: seat.z, yaw: seat.yaw, kind: 'dino', color: '#c48d6a', accessory: 'glasses',
          name: '클로드', label: '🛠 클로드', status: '진행 중',
        });
      }
    });
    // 개발 스태프 — 어두운 방에서 모니터를 바라보고 앉아 있음
    this._npc(ctx, { x: 0.95, z: -2.15, yaw: 0, seated: true, kind: 'penguin', color: '#a8b8c8', mutters: ['빌드 다시 돌려 볼까', '테스트 4/4 통과!'] });
    this._npc(ctx, { x: -2.75, z: 0.65, yaw: 0, seated: true, kind: 'sprout', color: '#a9d6c4', mutters: ['로그 확인 중', 'RLS 점검 끝났어'] });

    // 개발 라운지 사이드 테이블 (스탠딩)
    const bench = longTable(1.7, 0.6, '#5a4638');
    ctx.add(bench, 2.35, -0.35, 0);
    ctx.block(bench, 0.07);
    const lapA = laptop('#e7e0d4');
    lapA.position.set(2.1, 0.76, -0.35);
    lapA.rotation.y = Math.PI * 0.85;
    ctx.group.add(lapA);

    // (4) 휴게실 (어두운 소파) · 셀프바
    this._restZone(ctx, {
      x1: 4.3, x2: 6.3, z1: 1.55, z2: 4.15, sofaColor: '#8a5b45',
      rugBase: '#3a2f2a', rugAccent: '#5a4436', lounge: true,
    });
    this._sidePantry(ctx, { x: -6.2, z: 2.6, len: 1.8, dir: 1, sign: '개발자 바' });
    this._plantAt(ctx, 3.45, 3.65, 0.95, '#6f8f6a');
    this._plantAt(ctx, 3.2, -3.5, 0.7, '#6f8f6a');
    this._plantAt(ctx, -3.6, 4.0, 0.9, '#6f8f6a');
    this._rug(ctx, -0.9, 0.1, 5.4, 2.4, '#4a3a30', '#6b4a37');
    this._pendant(ctx, -2.75, -1.35, 2.55, '#ffb27a');
    this._pendant(ctx, 0.95, 1.45, 2.55, '#e07a4a');
    this._pendant(ctx, 2.0, 2.6, 2.5, '#ffcf9e');
    ctx.spot(-0.9, 2.9, Math.PI, 'rest');
    ctx.spot(3.0, -2.2, 0, 'coffee');
    this._artFrame(ctx, { x: -6.45, y: 1.75, z: -2.4, yaw: Math.PI / 2, color: '#a6593a', label: 'SHIP' });
    this._artFrame(ctx, { x: -6.45, y: 1.75, z: -3.2, yaw: Math.PI / 2, color: '#6b7a86', label: 'BUILD' });
    const amber = new THREE.PointLight(0xffa463, 0.75, 6.2, 1.8);
    amber.position.set(-1.0, 2.1, -2.6);
    ctx.group.add(amber);
  }

  /* ── 5F 지피티 (에메랄드 민트 · 화이트/메탈 랩) ──────────── */

  _buildGpt(ctx) {
    ctx.group.name = 'gptFloor';
    ctx.group.userData.floor = 5;

    // (1) 데이터 랩 — 유리 포드 + AI 코어
    const lab = { x1: 3.9, x2: 6.35, z1: -4.18, z2: -2.25 };
    this._glassLine(ctx, { axis: 'z', at: lab.x1, from: lab.z1, to: lab.z2, gap: [lab.z2 - 1.0, lab.z2 - 0.2], height: 2.25, opacity: 0.16, frame: '#5fb9a2' });
    this._glassLine(ctx, { axis: 'x', at: lab.z2, from: lab.x1, to: lab.x2, height: 2.25, opacity: 0.16, frame: '#5fb9a2' });
    const coreBase = marblePlinth(0.72);
    ctx.add(coreBase, 5.15, -3.35, 0);
    ctx.block(coreBase, 0.08);
    ctx.group.add(cyl(0.42, 0.42, 1.1, clay(C.glass, { opacity: 0.22, transparent: true, roughness: 0.05 }), 5.15, 1.35, -3.35, 18));
    const core = ball(0.28, clay('#7df0c8', { emissive: '#2fd6a8', emissiveIntensity: 1.15, roughness: 0.4 }), 5.15, 1.35, -3.35, 20);
    core.name = 'aiCore';
    ctx.group.add(core);
    ctx.group.add(cyl(0.5, 0.5, 0.05, clay('#c7d3d0', { metalness: 0.6, roughness: 0.3 }), 5.15, 0.78, -3.35, 18));
    const coreGlow = new THREE.PointLight(0x6ff0c4, 0.9, 3.6, 1.8);
    coreGlow.position.set(5.15, 1.35, -3.35);
    ctx.group.add(coreGlow);
    const labConsole = longTable(1.1, 0.55, '#e8f1ee');
    ctx.add(labConsole, 4.45, -2.75, Math.PI / 2);
    ctx.block(labConsole, 0.06);
    const labRack = serverRack(1.5);
    ctx.add(labRack, 6.05, -3.55, Math.PI);
    ctx.block(labRack, 0.06);
    const labLed = ledStrip(1.0, '#6ff0c4', 1.3);
    labLed.position.set(6.05, 1.1, -3.24);
    labLed.rotation.x = Math.PI / 2;
    ctx.group.add(labLed);
    this._wallSign(ctx, '데이터 랩', 'AI CORE · CODEX', 4.6, 2.4, lab.z2 + 0.05, { w: 1.35, h: 0.34, bg: '#12312b', fg: '#d7fff0', accent: '#6ff0c4', border: true });

    // (2) 데이터 차트 월
    this._billboard(ctx, {
      x: -1.75, y: 1.85, z: -4.22, w: 4.5, h: 1.85, tex: dataWallTexture(),
      frame: '#132825', glow: 0.72,
    });
    ctx.wall(neonSign('GPT · CODEX LAB', { w: 1.85, accent: '#5fe3b8' }), 2.6, 2.6, -4.3, 0);
    this._wallSign(ctx, '5F · 지피티', 'CHATGPT · CODEX', -5.65, 2.5, -4.32, { w: 1.5, h: 0.44, bg: '#12312b', accent: '#6ff0c4', border: true });

    const promptBoard = wallBoard(boardTexture(['프롬프트 정리', '자동화 점검', 'Codex 연결', '자료 수집', '요약 검증', '발송 대기'],
      { title: 'Codex 작업 보드', sub: 'analysis · automation', base: '#eaf5f1' }), 1.5, 1.2);
    promptBoard.position.set(2.25, 1.72, -4.26);
    ctx.group.add(promptBoard);

    // (3) 분석 워크스테이션 4석
    const slots = [{ x: -4.15 }, { x: -2.6 }, { x: -1.05 }, { x: 0.5 }];
    slots.forEach((slot, i) => {
      const seat = this._desk(ctx, {
        x: slot.x, z: -1.2, rot: 0, w: 1.38, d: 0.78, dual: i % 2 === 0,
        screen: 'code', color: '#f4f8f7', chairColor: '#d6e6e1', accent: '#8fbcae',
        mugColor: [C.mint, C.sky, C.butter, C.peach][i % 4], papers: true,
        name: 'gptDesk' + i,
      });
      ctx.spot(seat.x, seat.z, seat.yaw, 'desk');
      ctx.group.add(board(0.34, 0.02, 0.12, clay('#e6f2ee'), slot.x, 0.762, -1.52, 0.01));
      if (i === 1) {
        this._resident(ctx, {
          x: seat.x, z: seat.z, yaw: seat.yaw, kind: 'cat', color: '#93cca4', accessory: 'none',
          name: '지피티', label: '✨ 지피티', status: '진행 중',
        });
      }
    });
    // 분석 스태프 — 데이터 월을 등지고 앉아 모니터를 봄
    this._npc(ctx, { x: -4.15, z: -2.0, yaw: 0, seated: true, kind: 'bear', color: '#bfe0c6', mutters: ['지표 정리 중', '차트 다시 뽑아 볼까'] });
    this._npc(ctx, { x: -1.05, z: -2.0, yaw: 0, seated: true, kind: 'fox', color: '#e8c9a8', mutters: ['자료 수집 완료', '요약 검증 중'] });

    // 코덱스 스탠딩 터미널
    const term = this._desk(ctx, { x: 2.35, z: 0.15, rot: 0, w: 1.6, d: 0.7, screen: 'code', laptop: true, name: 'codexDesk', color: '#eef4f2' });
    ctx.group.add(ball(0.09, clay('#8ff0d2', { emissive: '#3fd6aa', emissiveIntensity: 0.8 }), 2.35, 1.12, 0.5, 12));
    ctx.spot(term.x, term.z, term.yaw, 'desk');

    // (4) 휴게실 · 셀프바 (화이트/메탈)
    this._restZone(ctx, {
      x1: 4.25, x2: 6.3, z1: 1.55, z2: 4.15, sofaColor: '#a9d6c4',
      rugBase: '#e9f4f0', rugAccent: '#c6ded8', lounge: true,
    });
    this._sidePantry(ctx, { x: -6.2, z: 2.6, len: 1.8, dir: 1, sign: '셀프바' });
    // 분석 벤치 — 엘리베이터 앞을 비우고 앞쪽 왼편에
    const benchLong = longTable(2.0, 0.72, '#f2f7f5');
    ctx.add(benchLong, -4.0, 2.35, 0);
    ctx.block(benchLong, 0.07);
    const benchLap = laptop('#e7e0d4');
    benchLap.position.set(-4.45, 0.77, 2.35);
    benchLap.rotation.y = Math.PI;
    ctx.group.add(benchLap);
    ctx.group.add(board(0.3, 0.008, 0.22, clay('#ffffff'), -3.55, 0.77, 2.3, 0.005));
    const benchMug = mugSet(C.mint);
    benchMug.position.set(-3.2, 0.755, 2.45);
    ctx.group.add(benchMug);
    [-4.7, -3.3].forEach((x) => {
      const bch = bistroChair('#dbe9e4', '#8fbcae');
      ctx.add(bch, x, 3.15, Math.PI);
      ctx.spot(x, 3.15, Math.PI, 'desk');
    });
    const stand = easel(1.3, 1.25);
    ctx.add(stand, -2.2, 2.9, 0.3);
    ctx.block(stand, 0.1);
    const standTex = menuBoardTexture('분석 보드', 'CODEX · DATA');
    stand.add(plane(1.05, 0.85, clay('#ffffff', { map: standTex, roughness: 0.9 }), 0, 0.78, 0.11));
    this._plantAt(ctx, -5.6, 0.55, 0.7, '#7fc9ae');
    this._plantAt(ctx, 3.35, 3.7, 0.9, '#7fc9ae');
    this._plantAt(ctx, 2.9, -3.6, 0.7, '#7fc9ae');
    this._plantAt(ctx, -3.6, 4.0, 0.9, '#7fc9ae');
    this._rug(ctx, -1.8, -0.05, 5.4, 2.2, '#eaf3f0', '#c9ded8');
    // 바닥 LED 라인
    [-5.9, 3.2].forEach((x) => {
      const line = ledStrip(6.6, '#7df0c8', 0.8);
      line.position.set(x, 0.03, 4.05);
      line.rotation.x = Math.PI / 2;
      ctx.group.add(line);
    });
    this._pendant(ctx, -2.6, -1.2, 2.55, '#bff6e2');
    this._pendant(ctx, 0.5, -1.2, 2.55, '#8ff0d2');
    this._pendant(ctx, 1.3, 2.6, 2.5, '#d8f6ec');
    ctx.spot(-1.0, 2.9, Math.PI, 'rest');
    ctx.spot(3.2, -2.4, 0, 'desk');
  }

  /* ── 6F 회의실 (12석 보드룸 · 오픈) ─────────────────────── */

  _buildMeeting(ctx) {
    ctx.group.name = 'meetingFloor';
    ctx.group.userData.floor = 6;

    // (1) 대형 전광판 (정면) + 발표대
    this._dashboard(ctx, 0.2, 1.84, -4.28, 4.7, 1.8, 'meeting', { name: 'meetingDashboard', glow: 0.5 });
    const fourSign = wallSign('FOUR MINDS · ONE CHOICE', '피클 · 뮤즈 · 클로드 · 지피티', { w: 1.9, h: 0.4, bg: '#2b3140', fg: '#fff6e6', accent: C.butter, border: true, glow: true });
    fourSign.position.set(3.45, 2.56, -4.3);
    ctx.group.add(fourSign);
    this._wallSign(ctx, '6F · 회의실', 'COMPARE & ADOPT', -5.7, 2.5, -4.32, { w: 1.55, h: 0.44, bg: '#2b3140', accent: C.butter, border: true });
    this._podium(ctx, { x: -3.35, z: -2.75, yaw: Math.PI, label: '발표' });
    // 발표대 뒤 스포트라이트
    const spotLight = new THREE.PointLight(0xffe7bb, 0.8, 4.6, 1.6);
    spotLight.position.set(-3.35, 2.3, -2.3);
    ctx.group.add(spotLight);

    // (2) 대형 회의 테이블 (12석)
    const table = longTable(5.4, 2.0, C.walnut);
    ctx.add(table, 0.2, -0.5, 0);
    ctx.block(table, 0.1);
    ctx.group.add(board(5.3, 0.03, 1.9, clay('#f7efe2'), 0.2, 0.765, -0.5, 0.02));
    ctx.group.add(board(5.34, 0.012, 1.94, clay(C.brass, { metalness: 0.4, roughness: 0.35 }), 0.2, 0.75, -0.5, 0.01));
    // 테이블 소품
    [-1.9, -1.0, -0.1, 0.8, 1.7].forEach((dx, i) => {
      const mug = mugSet([C.mint, C.rose, C.lilac, '#bfe0c6', C.butter][i % 5]);
      mug.position.set(0.2 + dx, 0.782, -1.05);
      ctx.group.add(mug);
      const paper = board(0.32, 0.008, 0.24, clay('#fffaf0'), 0.2 + dx, 0.782, 0.06, 0.005);
      paper.rotation.y = (i - 2) * 0.1;
      ctx.group.add(paper);
      const pad = board(0.2, 0.01, 0.28, clay('#eef3ec'), 0.2 + dx, 0.783, 0.06, 0.004);
      ctx.group.add(pad);
    });
    const lens = cyl(0.16, 0.16, 0.05, clay('#2f333c', { metalness: 0.4 }), 0.2, 0.8, -0.5, 16);
    ctx.group.add(lens);
    // 12 의자 — 테이블/전광판을 향해
    const sideX = [-2.15, -1.0, 0.15, 1.3, 2.45];
    sideX.forEach((x) => {
      const chA = chair('#e8dccb', C.walnut);
      ctx.add(chA, x, -1.78, 0);
      ctx.block(chA, 0.02);
      ctx.spot(x, -1.78, 0, 'meeting');
      const chB = chair('#e8dccb', C.walnut);
      ctx.add(chB, x, 0.78, Math.PI);
      ctx.block(chB, 0.02);
      ctx.spot(x, 0.78, Math.PI, 'meeting');
    });
    const head = chair('#f0e2cf', C.walnut);
    ctx.add(head, -3.05, -0.5, Math.PI / 2);
    ctx.block(head, 0.02);
    ctx.spot(-3.05, -0.5, Math.PI / 2, 'meeting');
    const tail = chair('#f0e2cf', C.walnut);
    ctx.add(tail, 3.45, -0.5, -Math.PI / 2);
    ctx.block(tail, 0.02);
    ctx.spot(3.45, -0.5, -Math.PI / 2, 'meeting');

    // (3) 팀 명패 (테이블 위 3D 텐트 카드)
    this._nameplate(ctx, { x: -2.8, y: 0.79, z: -0.5, text: '대표 자리', sub: 'CHAIR', bg: '#3a2f22', fg: '#ffe9c4', accent: '#e6c06a', yaw: Math.PI / 2, w: 0.5 });
    this._nameplate(ctx, { x: -1.55, y: 0.79, z: -0.9, text: '피클팀', sub: 'PICKLE', bg: '#2f4433', fg: '#eef8e6', accent: '#a8d0a2', w: 0.46 });
    this._nameplate(ctx, { x: 0.85, y: 0.79, z: -0.9, text: '지피티팀', sub: 'GPT', bg: '#12312b', fg: '#dcfff3', accent: '#6ff0c4', w: 0.46 });
    this._nameplate(ctx, { x: -1.55, y: 0.79, z: -0.1, text: '뮤즈팀', sub: 'MUSE', bg: '#3a1d38', fg: '#ffe9f6', accent: '#f3a7cd', w: 0.46 });
    this._nameplate(ctx, { x: 0.85, y: 0.79, z: -0.1, text: '클로드팀', sub: 'CLAUDE', bg: '#2c2320', fg: '#ffd9b8', accent: '#e07a4a', w: 0.46 });

    // (4) 네 명의 회의 참석자 (의자에 앉아 테이블을 봄)
    const seats = [
      { x: -2.15, z: -1.78, yaw: 0, kind: 'bear', color: '#a8d0a2', label: '🥒 피클', acc: 'headset' },
      { x: 1.3, z: -1.78, yaw: 0, kind: 'turtle', color: '#9edba1', shellColor: '#3f7c4c', label: '🐢 느림표', name: '느림표', acc: 'none' },
      { x: -2.15, z: 0.78, yaw: Math.PI, kind: 'dino', color: '#c48d6a', label: '🛠 클로드', acc: 'glasses' },
      { x: 1.3, z: 0.78, yaw: Math.PI, kind: 'cat', color: '#93cca4', label: '✨ 지피티', acc: 'none' },
    ];
    seats.forEach((s) => {
      this._resident(ctx, {
        x: s.x, z: s.z, yaw: s.yaw, kind: s.kind, color: s.color, accessory: s.acc,
        name: s.label.replace(/^[^ ]+ /, ''), label: s.label, status: '진행 중', shellColor: s.shellColor,
      });
    });

    // (5) 휴게실 · 탕비실 · 포커스 부스
    this._restZone(ctx, {
      x1: 4.35, x2: 6.3, z1: 1.7, z2: 4.15, sofaColor: '#cbb99f',
      rugBase: '#f1e7d6', rugAccent: '#dccbb2', lounge: true,
    });
    this._pantryZone(ctx, { x1: 4.5, x2: 6.35, z1: -4.15, z2: -2.7, noSlat: true });
    const fb = { x1: -6.35, x2: -5.05, z1: 1.75, z2: 4.1 };
    this._glassLine(ctx, { axis: 'z', at: fb.x2, from: fb.z1, to: fb.z2, gap: [fb.z1 + 0.5, fb.z1 + 1.25], height: 2.2, opacity: 0.2 });
    this._glassLine(ctx, { axis: 'x', at: fb.z1, from: fb.x1, to: fb.x2, height: 2.2, opacity: 0.2 });
    const fstool = stool('#e8dccb');
    ctx.add(fstool, -5.7, 3.0, 0);
    ctx.block(fstool, 0.04);
    this._wallSign(ctx, '포커스 부스', 'FOCUS ROOM', -5.05, 2.42, 2.9, { w: 1.2, h: 0.32, bg: '#2b3140', fg: '#fff6e6', accent: C.butter });
    this._plantAt(ctx, 3.9, 3.8, 0.95);
    this._plantAt(ctx, 3.75, -2.0, 0.7);
    this._pendant(ctx, 0.2, -0.5, 2.65, '#f7e2bb');
    this._pendant(ctx, -0.6, 2.4, 2.5, C.amber);
    this._pendant(ctx, 2.6, 2.4, 2.5, C.amber);
    this._rug(ctx, 0.2, 1.85, 4.6, 1.6, '#efe6d8', '#dccbb2');
    ctx.spot(0.2, 2.4, Math.PI, 'meeting');
    ctx.spot(-4.8, 1.0, 0, 'rest');
    // 왼쪽 벽 흡음 슬랫 패널 (장식)
    // 발표대 뒤 원목 흡음 슬랫 (뒷벽 왼쪽)
    const slats = new THREE.Group();
    slats.name = 'acousticSlats';
    for (let i = 0; i < 12; i += 1) {
      slats.add(box(0.07, 1.72, 0.06, clay(i % 2 ? '#b08a54' : '#c9a26a', { roughness: 0.85 }), -1.21 + i * 0.22, 0.92, 0));
    }
    slats.add(box(2.72, 0.07, 0.12, clay('#8f6c3d', { roughness: 0.6 }), 0, 1.82, 0));
    slats.position.set(-3.5, 0, -4.32);
    ctx.group.add(slats);
  }

  /* ── 7F 대표실 (CEO 스위트 + 달붕이 리셉션) ─────────────── */

  _buildCeo(ctx) {
    ctx.group.name = 'ceoFloor';
    ctx.group.userData.floor = 7;

    // (1) 대표 집무실 — 유리·원목 벽 + 닫힌 문
    this._ceoSuite(ctx, { x1: 0.15, x2: 4.45, z1: -4.2, z2: -1.05 });

    // (2) 뒤 벽 (로비) — 급식 보드 · 종합 달력
    const mealFace = wallBoard(mealTexture(null), 2.1, 1.28);
    mealFace.position.set(-4.7, 1.9, -4.26);
    mealFace.name = 'mealBoard';
    ctx.group.add(mealFace);
    this._mealFace = mealFace.getObjectByName('boardFace');
    const mealPick = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.28), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    mealPick.position.set(0, 0, 0.06);
    mealPick.userData.mealBoard = true;
    mealFace.add(mealPick);
    ctx.pickables.push(mealPick);

    const calTex = boardTexture(['오늘 일정 3', '결재 대기 1', '할 일 4', '학교행사 2', '급식 확인', '주간 보고'],
      { title: '종합 달력 · 결재', sub: '쌤작업실', base: '#fdf4e6' });
    const calBoard = wallBoard(calTex, 2.2, 1.36);
    calBoard.position.set(-1.85, 1.9, -4.26);
    calBoard.name = 'ceoCalendarBoard';
    ctx.group.add(calBoard);
    ctx.wall(neonSign('쌤작업실', { w: 1.7, accent: C.butter }), -3.2, 2.82, -4.3, 0);
    this._wallSign(ctx, '7F · 대표실', 'TEACHER WORKROOM', -5.75, 2.5, -4.32, { w: 1.6, h: 0.46, bg: '#2b3140', accent: C.butter, border: true });

    // (3) 달붕이 리셉션 — 엘리베이터 정면, 전광판은 나오는 사람을 향해
    const reception = new THREE.Group();
    reception.name = 'receptionDesk';
    reception.add(board(1.6, 0.98, 0.62, clay(C.wood, { roughness: 0.86 }), 0, 0.49, 0, 0.05));
    reception.add(board(1.7, 0.07, 0.68, clay(C.walnut), 0, 1.0, 0, 0.03));
    reception.add(plane(0.42, 0.58, clay('#ffffff', { map: signTexture('달붕이', { sub: '비서 · 안내', w: 256, h: 320, bg: '#2f6d5e', fg: '#f4ffe9', accent: '#ffe9a8' }) }), 0.5, 0.62, 0.33));
    reception.position.set(-3.55, 0, 0.15);
    reception.rotation.y = Math.PI / 2;
    ctx.group.add(reception);
    ctx.block(reception, 0.08);
    const greeter = makeMascot({ kind: 'pickle', color: '#a8d0a2', accessory: 'headset', name: '달붕이 비서', scale: 1.05, pose: 'sit' });
    greeter.root.position.set(-3.0, 0.4, 0.15);
    greeter.root.rotation.y = -Math.PI / 2;
    greeter.root.add(nameSprite('달붕이 비서', '#e9ffe6'));
    const greetBubble = bubbleSprite('대표님 만남은 저에게!');
    greetBubble.position.y = 1.34;
    greeter.root.add(greetBubble);
    const greeterChair = chair('#e9dcc6', C.walnut);
    ctx.add(greeterChair, -3.0, 0.15, -Math.PI / 2);
    ctx.group.add(greeter.root);
    const greetHit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    greetHit.position.set(-3.0, 0.55, 0.15);
    greetHit.userData.meetingRequest = true;
    ctx.group.add(greetHit);
    ctx.pickables.push(greetHit);
    ctx.characters.push({
      kind: 'npc', character: greeter, hit: greetHit,
      npc: { bubble: greetBubble, mutters: ['대표님 만남은 저에게!', '예약하고 가실래요?'], nextMutter: 4, hideAt: 0 },
      routine: { mode: 'idle', seated: true, x: -3.0, z: 0.15, yaw: -Math.PI / 2, status: '대기', phase: 0.6, timer: 999, path: null, pathIndex: 0, home: { x: -3.0, z: 0.15, yaw: -Math.PI / 2 }, spot: null, idle: 0 },
    });
    // 전광판 벽 — 엘리베이터에서 나온 사람이 정면으로 보는 방향(-x)
    const boardWall = new THREE.Group();
    boardWall.name = 'receptionScreenWall';
    boardWall.add(board(1.9, 2.35, 0.16, clay('#6b5238', { roughness: 0.82 }), 0, 1.18, 0, 0.03));
    boardWall.add(board(1.6, 1.0, 0.1, clay('#2b3140', { roughness: 0.5 }), 0, 1.62, 0.11, 0.04));
    const recTex = dashboardTexture('office');
    const recFace = plane(1.5, 0.9, clay('#ffffff', { map: recTex, emissive: '#ffffff', emissiveMap: recTex, emissiveIntensity: 0.5 }), 0, 1.62, 0.17);
    recFace.name = 'receptionScreen';
    boardWall.add(recFace);
    const recSign = wallSign('달붕이 · 안내', 'VISITOR FIRST', { w: 1.5, h: 0.34, bg: '#2f6d5e', fg: '#f4ffe9', accent: '#ffe9a8', border: true });
    recSign.position.set(0, 2.32, 0.12);
    boardWall.add(recSign);
    // 전광판은 엘리베이터에서 나온 사람(서쪽)을 정면으로 향하되, 방 안에서도 보이게 살짝 틀어 둡니다
    const screenYaw = -0.78;
    boardWall.position.set(-2.38 - Math.sin(screenYaw) * -0.02, 0, 0.15);
    boardWall.rotation.y = screenYaw;
    ctx.group.add(boardWall);
    ctx.nav.addRect(-2.75, -0.85, -2.05, 1.15, 0.06);
    const deskSign = wallSign('📅 대표님 만남 예약', 'MEETING RESERVATION', { w: 1.25, h: 0.3, bg: '#2b3140', fg: '#ffeccd', accent: C.mint });
    deskSign.position.set(-3.55, 1.32, 0.15);
    deskSign.rotation.y = -Math.PI / 2;
    ctx.group.add(deskSign);
    ctx.spot(-3.0, 1.6, 0, 'window');

    // (4) VIP 접견 라운지 (왼쪽 앞) — 마주 보는 소파·대리석 티테이블·다기·러그·스탠드 조명·대형 화분
    this._vipLounge(ctx, {
      x1: -6.45, x2: -3.45, z1: 1.5, z2: 4.16,
      sofaColor: '#d8c6ae', chairColor: '#c9b7a4',
      rugBase: '#f0e4d4', rugAccent: '#b9976c',
    });
    // (5) 오른쪽 앞 휴게 · 탕비실
    this._restZone(ctx, {
      x1: 4.7, x2: 6.3, z1: 1.9, z2: 4.12, sofaColor: '#d7c5ae',
      rugBase: '#f2e9da', rugAccent: '#dcc9ad',
    });
    const restTea = teaSet();
    restTea.position.set(5.5, 0.43, 2.46);
    restTea.scale.setScalar(0.85);
    ctx.group.add(restTea);
    this._pantryZone(ctx, { x1: 4.95, x2: 6.4, z1: -4.15, z2: -2.5, noSlat: true });
    this._plantAt(ctx, -6.1, 1.35, 1.0);
    this._plantAt(ctx, 4.35, 4.0, 0.9);
    this._plantAt(ctx, 0.4, 1.6, 0.85);
    this._pendant(ctx, -3.0, 0.15, 2.62, '#ffe9c4');
    this._pendant(ctx, -5.0, 2.9, 2.5, '#f7e2bb');
    this._pendant(ctx, 5.4, 2.9, 2.5, '#f7e2bb');
    this._rug(ctx, -4.9, 0.9, 2.2, 1.5, '#efe0cf', '#dcc6a8');
  }

  /* ── 8F 스카이라운지 (통유리 + 하프 서가 + 천체망원경) ───── */

  _buildLibrary(ctx) {
    ctx.group.name = 'libraryFloor';
    ctx.group.userData.floor = 8;

    const hit = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM.width - 0.2, ROOM.depth - 0.2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.rotation.x = -Math.PI / 2;
    hit.position.y = 0.03;
    hit.name = 'libraryFloorHit';
    hit.userData.cafeFloor = true;
    ctx.group.add(hit);
    ctx.pickables.push(hit);

    this.library.slots = [];

    // (1) 하프 베스트셀러 서가 — 왼쪽 벽 한쪽에만 (9칸)
    const shelfWall = new THREE.Group();
    shelfWall.name = 'bestsellerShelf';
    const frameMat = clay(C.walnut, { roughness: 0.78 });
    const brassMat = clay(C.brass, { metalness: 0.4, roughness: 0.4 });
    const wallW = 2.72;
    const wallH = 2.48;
    shelfWall.add(board(wallW + 0.24, wallH + 0.12, 0.18, clay('#4f3a29', { roughness: 0.85 }), 0, wallH / 2, -0.05, 0.05));
    [0.06, 0.9, 1.74, wallH].forEach((y) => {
      shelfWall.add(board(wallW + 0.14, 0.08, 0.42, frameMat, 0, y, 0.09, 0.02));
      shelfWall.add(board(wallW + 0.08, 0.018, 0.36, brassMat, 0, y + 0.05, 0.09, 0.01));
      if (y > 0.1) {
        const glow = ledStrip(wallW - 0.25, '#ffe3b4', 0.7);
        glow.position.set(0, y - 0.055, 0.31);
        shelfWall.add(glow);
      }
    });
    [-wallW / 2, -wallW / 6, wallW / 6, wallW / 2].forEach((x) => {
      shelfWall.add(board(0.08, wallH + 0.12, 0.42, frameMat, x, wallH / 2, 0.09, 0.02));
      shelfWall.add(board(0.02, wallH - 0.06, 0.43, brassMat, x + 0.05, wallH / 2, 0.09, 0.01));
    });
    // 서가는 뒤 벽 왼쪽 절반에만 — 나머지 벽면은 통유리로 뚫립니다
    shelfWall.position.set(-3.9, 0, -4.0);
    ctx.group.add(shelfWall);
    ctx.nav.addRect(-5.35, -4.4, -2.45, -3.62, 0.1);

    for (let i = 0; i < 9; i += 1) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const lx = -wallW / 2 + (col + 0.5) * (wallW / 3);
      const ly = 0.1 + row * 0.84;
      const card = new THREE.Group();
      card.name = 'coverSlot' + i;
      card.add(board(0.62, 0.6, 0.03, clay('#fffaf2'), 0, 0.3, 0.02, 0.02));
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.53), new THREE.MeshBasicMaterial({ map: canvasTexture(coverCanvas({ title: '자료 ' + (i + 1), slot: i })), transparent: true }));
      face.position.set(0, 0.3, 0.042);
      face.name = 'coverFace';
      card.add(face);
      const pick = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      pick.position.set(0, 0.3, 0.055);
      pick.userData.librarySlot = i;
      card.add(pick);
      ctx.pickables.push(pick);
      const star = this._starBadge();
      star.position.set(0.21, 0.52, 0.11);
      star.visible = false;
      card.add(star);
      card.position.set(lx, ly, 0.24);
      card.rotation.y = 0.05 * ((i % 3) - 1);
      shelfWall.add(card);
      const world = new THREE.Vector3(lx, ly + 0.3, 0.24);
      this.library.slots.push({ index: i, group: card, face, pick, item: null, x: world.x, y: ly, star });
    }
    this._wallSign(ctx, '오늘의 베스트 자료', 'SKY LOUNGE LIBRARY', -3.9, 2.66, -4.12, { w: 2.1, h: 0.32, bg: '#2b3140', accent: '#ffe9a8', border: true, glow: true });
    const shelfLamp = new THREE.PointLight(0xffd6a0, 0.55, 6.5, 1.6);
    shelfLamp.position.set(-3.9, 2.15, -3.3);
    ctx.group.add(shelfLamp);
    this._shelfLamp = shelfLamp;

    // (2) 이용 안내 전광판 — 서가 오른쪽 끝에 붙인 슬림 안내판
    const kioskWall = new THREE.Group();
    kioskWall.name = 'libraryKiosk';
    kioskWall.add(box(0.07, 2.0, 0.07, clay('#8a6a42', { roughness: 0.6 }), -0.55, 1.0, 0));
    kioskWall.add(box(0.07, 2.0, 0.07, clay('#8a6a42', { roughness: 0.6 }), 0.55, 1.0, 0));
    kioskWall.add(board(1.3, 0.92, 0.1, clay('#6b5238', { roughness: 0.82 }), 0, 1.35, 0, 0.03));
    kioskWall.add(board(1.2, 0.8, 0.06, clay('#2b3140', { roughness: 0.5 }), 0, 1.35, 0.07, 0.03));
    const kTex = dashboardTexture('office');
    const kFace = plane(1.12, 0.72, clay('#ffffff', { map: kTex, emissive: '#ffffff', emissiveMap: kTex, emissiveIntensity: 0.42 }), 0, 1.35, 0.11);
    kFace.name = 'dashboardFace';
    kioskWall.add(kFace);
    kioskWall.position.set(-2.05, 0, -4.02);
    ctx.group.add(kioskWall);
    ctx.nav.addRect(-2.72, -4.2, -1.38, -3.86, 0.04);

    // 창가 열람석 — 가운데 빈 자리
    const nookRug = this._rug(ctx, 1.95, 1.3, 3.0, 2.0, '#efe7da', '#d5c7b2');
    nookRug.position.y = 0.019;
    [1.15, 2.75].forEach((x, i) => {
      const ch = armchair(i ? '#e6d7c6' : '#e9dcc9');
      ctx.add(ch, x, 0.85, Math.PI);
      ctx.spot(x, 0.85, Math.PI, 'cafe');
      this._registerSeat(ctx, { x, z: 0.85, yaw: Math.PI, type: 'lounge', label: '창가 열람석' });
    });
    const nookTable = roundTable(0.3, 0.4, C.walnut);
    ctx.add(nookTable, 1.95, 1.55, 0);
    ctx.block(nookTable, 0.05);
    const nookLamp = floorLamp('#ffe6c2');
    ctx.add(nookLamp, 3.35, 1.55, 0);
    ctx.block(nookLamp, 0.04);

    // (3) 이달의 자료 단상
    const podium = new THREE.Group();
    podium.add(cyl(0.42, 0.48, 0.7, clay(C.wood, { roughness: 0.86 }), 0, 0.35, 0, 18));
    podium.add(cyl(0.5, 0.5, 0.06, clay(C.walnut), 0, 0.72, 0, 18));
    podium.add(cyl(0.52, 0.52, 0.02, clay(C.brass, { metalness: 0.4, roughness: 0.35 }), 0, 0.755, 0, 18));
    podium.position.set(5.5, 0, -2.15);
    ctx.group.add(podium);
    ctx.block(podium, 0.1);
    const podiumBook = new THREE.Group();
    const bookFace = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.7), new THREE.MeshBasicMaterial({ map: canvasTexture(coverCanvas({ title: '이달의 자료', subtitle: 'NEW', emoji: '⭐' }, 260, 360)) }));
    bookFace.position.set(0, 0.36, 0.02);
    podiumBook.add(bookFace);
    podiumBook.position.set(5.5, 0.78, -2.15);
    podiumBook.rotation.y = -0.3;
    ctx.group.add(podiumBook);
    const podiumGlow = glowSprite('#ffe9a8', 1.3, 0.3);
    podiumGlow.position.set(5.5, 0.9, -2.15);
    ctx.group.add(podiumGlow);

    // (4) 천체망원경 — 통유리창 앞, 바깥을 바라보는 방향
    // 창가(뒤 통유리) 바로 앞 — 바깥 풍경을 바라보는 방향
    const scope = telescope();
    scope.position.set(0.55, 0, -3.78);
    scope.rotation.y = Math.PI / 2;
    scope.scale.setScalar(1.2);
    ctx.group.add(scope);
    ctx.nav.addRect(0.02, -4.2, 1.1, -3.25, 0.06);
    const scopeSign = wallSign('천체망원경', 'SKY WATCH · 창가', { w: 1.05, h: 0.28, bg: '#2b3140', fg: '#ffe9a8', accent: '#a9d6c4', border: true });
    scopeSign.position.set(0.55, 0.3, -3.1);
    scopeSign.rotation.x = -0.55;
    ctx.group.add(scopeSign);
    this._registerHidden(ctx, { id: 'telescope', label: '별을 보는 망원경', emoji: '🔭', x: 0.55, y: 0.95, z: -3.6, w: 1.2, h: 1.3 });
    const scopeRug = this._rug(ctx, 0.55, -2.95, 1.8, 1.2, '#e8e2d4', '#cfc4ae');
    scopeRug.position.y = 0.019;

    // (5) 독서 · 라운지 (오른쪽 앞)
    this._restZone(ctx, {
      x1: 4.55, x2: 6.3, z1: 1.35, z2: 4.1, sofaColor: '#b9a48c',
      rugBase: '#eae2d4', rugAccent: '#d3c4ae', lounge: true, seats: true,
    });
    const reading = longTable(2.2, 0.8, C.walnut);
    ctx.add(reading, -2.4, 0.6, 0);
    ctx.block(reading, 0.08);
    ctx.group.add(board(2.12, 0.025, 0.74, clay('#ffffff', { map: marbleTexture(), roughness: 0.32 }), -2.4, 0.762, 0.6, 0.02));
    [-3.0, -1.8].forEach((x) => {
      const ch = armchair('#e6d7c6');
      ctx.add(ch, x, 1.55, Math.PI);
      ctx.spot(x, 1.45, Math.PI, 'cafe');
      this._registerSeat(ctx, { x, z: 1.55, yaw: Math.PI, type: 'lounge', label: '독서 체어' });
    });
    const readingLamp = floorLamp('#ffe6c2');
    ctx.add(readingLamp, -3.75, 1.35, 0);
    ctx.block(readingLamp, 0.04);

    // (6) 사서 새싹 카운터 (왼쪽 앞)
    const counter = longTable(1.8, 0.7, C.wood);
    ctx.add(counter, -3.3, -0.9, 0);
    ctx.block(counter, 0.08);
    this._resident(ctx, {
      x: -3.3, z: -1.7, yaw: 0, kind: 'sprout', color: '#a9d6c4', accessory: 'none',
      name: '사서 새싹', label: '🌱 사서 새싹', status: '진행 중',
    });

    // (7) 셀프바 · 화분 · 숨은 오브젝트
    this._sidePantry(ctx, { x: 6.0, z: 0.1, len: 1.7, dir: -1, sign: '셀프바' });
    this._plantAt(ctx, 3.6, 3.75, 1.0, '#8fbf87');
    this._plantAt(ctx, -0.6, -2.9, 0.85, '#8fbf87');
    const olive2 = oliveTree(1.0);
    ctx.add(olive2, -0.2, 3.9, 0.4);
    ctx.block(olive2, 0.08);
    const plinth = marblePlinth(0.82);
    ctx.add(plinth, -5.6, 3.5, 0);
    ctx.block(plinth, 0.08);
    const miniTrophy = trophy('#e6c06a', 0.34);
    miniTrophy.position.set(-5.6, 0.86, 3.5);
    ctx.group.add(miniTrophy);
    this._registerHidden(ctx, { id: 'trophy', label: '미니 트로피', emoji: '🏆', x: -5.6, y: 1.08, z: 3.65, w: 0.6, h: 0.6 });
    const mail = postbox();
    ctx.add(mail, 1.4, 3.9, 0.2);
    ctx.block(mail, 0.06);
    this._registerHidden(ctx, { id: 'postbox', label: '응원 쪽지 우체통', emoji: '📮', x: 1.4, y: 0.45, z: 4.07, w: 0.6, h: 0.8 });
    this._pendant(ctx, -2.4, 0.6, 2.5, C.amber);
    this._pendant(ctx, -3.3, -0.9, 2.55, '#ffe6c4');
    this._pendant(ctx, 5.4, 2.7, 2.6, '#ffe9c7');
    this._rug(ctx, -1.4, 2.4, 3.0, 1.9, '#efe7da', '#dad0bf');
    ctx.spot(-0.6, 2.4, Math.PI, 'cafe');
    ctx.spot(2.4, 0.4, 0.4, 'cafe');

    // (8) 스카이라운지 손님 NPC
    const loungeLines = ['이 자료 진짜 좋다', '표지 예쁘다 ✨', '창밖 노을 봐', '학습지 받아가야지', '여기서 책 읽기 최고', '별이 쏟아진다'];
    [
      { x: -0.9, z: 2.6, yaw: -1.6, kind: 'bunny', color: '#f0b4c4', seated: false },
      { x: 1.9, z: 2.7, yaw: 2.4, kind: 'penguin', color: '#bcd6e6', seated: false },
      { x: 5.4, z: 2.4, yaw: Math.PI, kind: 'cat', color: '#cfd9c4', seated: false },
      { x: 3.7, z: 3.4, yaw: -2.2, kind: 'fox', color: '#e8c9a8', seated: false },
    ].forEach((g, i) => this._npc(ctx, Object.assign({}, g, { mutters: loungeLines.slice(i, i + 3) })));

    // (9) 안내 사인
    this._wallSign(ctx, '8F · 스카이라운지', 'OPEN LIBRARY · SKY VIEW', 2.2, 2.7, -4.3, { w: 1.6, h: 0.34, bg: '#2b3140', accent: '#ffe9a8', border: true });

    // (10) 전용 무드등
    const skyLamp = new THREE.PointLight(0xffd9a8, 0.65, 7.5, 1.7);
    skyLamp.position.set(0.5, 2.4, 0.5);
    ctx.group.add(skyLamp);
    this._libraryLamp = skyLamp;

    // (11) 창밖 하늘 — 뒤·왼쪽 통유리 너머
    this._skyTextures = this._skyTextures || {
      day: canvasTexture(skyCanvas('day')),
      sunset: canvasTexture(skyCanvas('sunset')),
      night: canvasTexture(skyCanvas('night')),
    };
    this._skySideTextures = this._skySideTextures || {
      day: canvasTexture(skyCanvas('day', true)),
      sunset: canvasTexture(skyCanvas('sunset', true)),
      night: canvasTexture(skyCanvas('night', true)),
    };
    const skyBackMat = new THREE.MeshBasicMaterial({ map: this._skyTextures.day });
    const skyBack = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.width + 10.0, 11.0), skyBackMat);
    skyBack.position.set(0, 3.4, -HALF_D - 2.4);
    skyBack.name = 'skyBackdrop';
    ctx.group.add(skyBack);
    const skySideMat = new THREE.MeshBasicMaterial({ map: this._skySideTextures.day });
    const skySide = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.depth + 10.0, 11.0), skySideMat);
    skySide.position.set(-HALF_W - 2.4, 3.4, 0);
    skySide.rotation.y = Math.PI / 2;
    skySide.name = 'skySide';
    ctx.group.add(skySide);
    this._skyMeshes = [skyBack, skySide];
    // 창가 달빛/햇살 웅덩이
    const skySun = sunbeam(4.0, 1.9, 0.18);
    skySun.position.set(-1.6, 0.028, -2.9);
    skySun.rotation.z = 0;
    ctx.group.add(skySun);
    this._skySunbeam = skySun;
    // 유리창 앞 로프 + 안내 (관람 동선)
    const rope = box(0.02, 0.9, 6.2, clay('#b39062', { metalness: 0.4, roughness: 0.4 }), -5.85, 1.0, -2.0);
    ctx.group.add(rope);
  }

  /* ── 공용 새 인테리어 헬퍼 ──────────────────────────────── */

  /** 브랜드 전광판 (발광면 + 프레임) */
  _billboard(ctx, o) {
    const g = new THREE.Group();
    g.name = 'brandBillboard';
    g.add(board(o.w + 0.16, o.h + 0.16, 0.1, clay(o.frame || '#241c2a', { roughness: 0.5 }), 0, 0, 0, 0.05));
    const face = plane(o.w, o.h, clay('#ffffff', {
      map: o.tex, emissive: '#ffffff', emissiveMap: o.tex,
      emissiveIntensity: o.glow !== undefined ? o.glow : 0.85, roughness: 0.55,
    }), 0, 0, 0.062);
    face.name = 'billboardFace';
    g.add(face);
    g.position.set(o.x, o.y || 1.9, o.z);
    g.rotation.y = o.yaw || 0;
    ctx.group.add(g);
    return g;
  }

  /** 3D 팀 명패 (텐트 카드) */
  _nameplate(ctx, o) {
    const w = o.w || 0.44;
    const h = o.h || 0.2;
    const g = new THREE.Group();
    g.name = 'nameplate';
    g.add(board(w, h, 0.05, clay(o.card || '#fff8ec', { roughness: 0.9 }), 0, h / 2, 0, 0.02));
    const tex = signTexture(o.text, {
      sub: o.sub || '', w: 320, h: 160, bg: o.bg || '#2b3140', fg: o.fg || '#fff6e6',
      accent: o.accent || C.mint, border: true, radius: 16,
    });
    const front = plane(w * 0.9, h * 0.82, clay('#ffffff', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.28 }), 0, h / 2, 0.031);
    g.add(front);
    const back = plane(w * 0.9, h * 0.82, clay('#ffffff', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.28 }), 0, h / 2, -0.031);
    back.rotation.y = Math.PI;
    g.add(back);
    g.position.set(o.x, o.y || 0.78, o.z);
    g.rotation.y = o.yaw || 0;
    ctx.group.add(g);
    return g;
  }

  /** 발표대 */
  _podium(ctx, o) {
    const g = new THREE.Group();
    g.name = 'podium';
    g.add(board(0.9, 0.06, 0.62, clay(C.walnut, { roughness: 0.8 }), 0, 0.06, 0, 0.03));
    g.add(board(0.62, 1.0, 0.42, clay(o.color || '#4f3b2b', { roughness: 0.85 }), 0, 0.55, 0, 0.04));
    g.add(board(0.72, 0.07, 0.5, clay(C.brass, { metalness: 0.4, roughness: 0.4 }), 0, 1.09, 0, 0.03));
    const top = board(0.6, 0.05, 0.4, clay('#f4ecdd', { roughness: 0.9 }), 0, 1.13, 0.03, 0.02);
    top.rotation.x = -0.3;
    g.add(top);
    g.add(cyl(0.011, 0.011, 0.28, clay('#3a3d47'), 0.12, 1.28, 0.05, 6));
    g.add(ball(0.03, clay('#2f333c', { metalness: 0.5 }), 0.12, 1.42, 0.05, 10));
    const sign = plane(0.46, 0.15, clay('#ffffff', {
      map: signTexture(o.label || '발표', { w: 320, h: 100, bg: '#2b3140', fg: '#ffe9a8', accent: C.butter, border: true }),
    }), 0, 0.9, 0.216);
    g.add(sign);
    g.position.set(o.x, 0, o.z);
    g.rotation.y = o.yaw || 0;
    ctx.group.add(g);
    ctx.block(g, 0.08);
    return g;
  }

  /** 촬영용 링라이트 */
  _ringLight(ctx, o) {
    const g = new THREE.Group();
    g.name = 'ringLight';
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 8, 30), clay('#fbfdff', { emissive: '#fff3d8', emissiveIntensity: 1.1, roughness: 0.5 }));
    ring.position.set(0, 1.78, 0);
    g.add(ring);
    const glow = new THREE.PointLight(0xfff0d6, 1.0, 3.6, 1.8);
    glow.position.set(0, 1.7, 0.3);
    g.add(glow);
    g.add(cyl(0.028, 0.028, 1.3, clay('#33363d', { metalness: 0.5, roughness: 0.4 }), 0, 0.78, 0, 8));
    g.add(cyl(0.3, 0.32, 0.05, clay('#2f3238', { metalness: 0.4 }), 0, 0.03, 0, 14));
    g.position.set(o.x, 0, o.z);
    g.rotation.y = o.yaw || 0;
    ctx.group.add(g);
    ctx.block(g, 0.1);
    return g;
  }

  /** 촬영용 카메라 (삼각대 + 바디 + 렌즈) */
  _studioCamera(ctx, o) {
    const g = new THREE.Group();
    g.name = 'studioCamera';
    const dark = clay('#2c2f35', { metalness: 0.35, roughness: 0.5 });
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      const leg = cyl(0.014, 0.018, 1.0, dark, Math.cos(a) * 0.18, 0.48, Math.sin(a) * 0.18, 6);
      leg.rotation.z = Math.cos(a) * 0.26;
      leg.rotation.x = -Math.sin(a) * 0.26;
      g.add(leg);
    }
    g.add(board(0.26, 0.2, 0.3, clay('#3f434b', { metalness: 0.3, roughness: 0.45 }), 0, 1.06, 0, 0.02));
    g.add(cyl(0.09, 0.1, 0.16, clay('#1f2227', { metalness: 0.4, roughness: 0.35 }), 0, 1.06, 0.2, 14));
    g.add(cyl(0.095, 0.095, 0.02, clay('#7fd6ff', { emissive: '#2ba7e0', emissiveIntensity: 0.7, roughness: 0.1 }), 0, 1.06, 0.29, 14));
    g.add(ball(0.035, clay('#e0603f', { emissive: '#c9401f', emissiveIntensity: 0.9 }), 0.12, 1.14, 0.05, 8));
    g.position.set(o.x, 0, o.z);
    g.rotation.y = o.yaw || 0;
    ctx.group.add(g);
    ctx.block(g, 0.12);
    return g;
  }

  /** 촬영 배경지 (롤) */
  _backdropRoll(ctx, o) {
    const g = new THREE.Group();
    g.name = 'backdropRoll';
    const col = o.color || '#f2c9dc';
    g.add(board(1.7, 2.25, 0.03, clay(col, { roughness: 0.95 }), 0, 1.2, 0, 0.02));
    const rollTube = cyl(0.11, 0.11, 1.75, clay(shade(col, -0.08), { roughness: 0.9 }), 0, 2.36, 0.02, 14);
    rollTube.rotation.z = Math.PI / 2;
    g.add(rollTube);
    const poleL = cyl(0.035, 0.035, 2.4, clay('#b39062', { metalness: 0.5, roughness: 0.35 }), -0.85, 1.2, 0, 8);
    const poleR = cyl(0.035, 0.035, 2.4, clay('#b39062', { metalness: 0.5, roughness: 0.35 }), 0.85, 1.2, 0, 8);
    g.add(poleL);
    g.add(poleR);
    g.add(board(1.8, 0.05, 0.5, clay('#8f6c3d', { metalness: 0.4 }), 0, 0.025, 0.1, 0.02));
    g.position.set(o.x, 0, o.z);
    g.rotation.y = o.yaw || 0;
    ctx.group.add(g);
    ctx.block(g, 0.1);
    return g;
  }

  /** 벽면 셀프바 (좌우 벽 어느 쪽이든) */
  _sidePantry(ctx, o) {
    const x = o.x;
    const z = o.z;
    const len = o.len || 1.8;
    const dir = o.dir || -1;
    const rot = dir < 0 ? -Math.PI / 2 : Math.PI / 2;
    const counter = pantryCounter(len);
    ctx.add(counter, x, z, rot);
    ctx.block(counter, 0.1);
    const machine = espressoMachine(dir < 0 ? '#b9c6c2' : '#c8c2b6');
    ctx.add(machine, x + dir * 0.05, z - len * 0.24, rot + Math.PI);
    const fr = fridge(0.64, 1.5);
    // 냉장고 문(손잡이)은 벽이 아니라 방 안쪽 — 캐릭터가 서서 문을 열 수 있는 방향으로
    ctx.add(fr, x, z + len / 2 + 0.52, dir < 0 ? -Math.PI / 2 : Math.PI / 2);
    ctx.block(fr, 0.08);
    [-0.34, 0.32].forEach((dz) => {
      const st = stool('#efe3d2');
      ctx.add(st, x + dir * 0.62, z + dz, 0);
      ctx.block(st, 0.05);
      if (ctx.id === 1 || ctx.id === 8) {
        this._registerSeat(ctx, { x: x + dir * 0.62, z: z + dz, yaw: dir < 0 ? Math.PI / 2 : -Math.PI / 2, type: 'stool', label: '셀프바 스툴' });
      }
      ctx.spot(x + dir * 0.62, z + dz, dir < 0 ? Math.PI / 2 : -Math.PI / 2, 'coffee');
    });
    const sign = wallSign(o.sign || '셀프바', 'COFFEE · TEA', { w: 0.95, h: 0.28, bg: '#f6ead8', fg: '#7a5a3a', accent: '#c9a37a' });
    sign.position.set(x + dir * 0.06, 1.88, z);
    sign.rotation.y = dir < 0 ? -Math.PI / 2 : Math.PI / 2;
    ctx.group.add(sign);
    return counter;
  }

  /** 1F 스터디룸 (유리벽 + 문 · 6석) */
  _studyRoom(ctx, o) {
    const { x1, x2, z1, z2 } = o;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    // 오른쪽 유리벽(문) + 뒤 유리벽, 앞은 낮은 원목 반벽
    this._glassLine(ctx, { axis: 'z', at: x2, from: z1, to: z2, gap: [cz - 0.55, cz + 0.55], height: 2.18, opacity: 0.2 });
    this._glassLine(ctx, { axis: 'x', at: z2, from: x1, to: x2, height: 2.18, opacity: 0.2 });
    const halfWall = board(x2 - x1, 1.02, 0.14, clay('#e6d3ba', { roughness: 0.9 }), cx, 0.51, z1, 0.03);
    ctx.group.add(halfWall);
    ctx.group.add(board(x2 - x1 + 0.06, 0.07, 0.22, clay(C.walnut), cx, 1.04, z1, 0.02));
    ctx.nav.addRect(x1, z1 - 0.1, x2, z1 + 0.1, 0.04);
    const table = longTable(2.1, 0.95, C.wood);
    ctx.add(table, cx, cz, 0);
    ctx.block(table, 0.06);
    ctx.group.add(board(2.02, 0.025, 0.88, clay('#ffffff', { map: marbleTexture(), roughness: 0.34 }), cx, 0.762, cz, 0.02));
    [-0.7, 0, 0.7].forEach((dx) => {
      [-1, 1].forEach((side) => {
        const sx = cx + dx;
        const sz = cz + side * 0.78;
        const yaw = side < 0 ? 0 : Math.PI;
        const ch = bistroChair('#efe3d2', C.walnut);
        ctx.add(ch, sx, sz, yaw);
        ctx.spot(sx, sz, yaw, 'meeting');
        this._registerSeat(ctx, { x: sx, z: sz, yaw, type: 'chair', label: '스터디룸 의자' });
      });
    });
    const mug = mugSet(C.mint);
    mug.position.set(cx - 0.2, 0.775, cz);
    ctx.group.add(mug);
    ctx.group.add(board(0.3, 0.008, 0.22, clay('#fffaf0'), cx + 0.35, 0.775, cz + 0.1, 0.005));
    const wb = whiteboard(1.8, 1.0);
    wb.position.set(x1 + 0.09, 1.55, cz);
    wb.rotation.y = Math.PI / 2;
    ctx.group.add(wb);
    const doorSign = wallSign('스터디룸 · 문 열림', 'STUDY ROOM', { w: 1.7, h: 0.42, bg: '#2f4a3f', fg: '#f2fff6', accent: '#a9d6c4', border: true });
    doorSign.position.set(x2 + 0.04, 2.46, cz);
    doorSign.rotation.y = Math.PI / 2;
    ctx.group.add(doorSign);
    const glow = new THREE.PointLight(0xffe7c2, 0.65, 4.4, 1.7);
    glow.position.set(cx, 2.2, cz);
    ctx.group.add(glow);
    this._plantAt(ctx, x1 + 0.35, z2 - 0.45, 0.6, '#8fbf87');
    return { cx, cz };
  }

  /** 의자에 앉아 대화하는 손님 (다리 굽힌 착석 자세) */
  _sitNPC(ctx, o) {
    const ch = chair(o.chairColor || '#efe0cb', C.walnut);
    ctx.add(ch, o.x, o.z, o.yaw || 0);
    return this._npc(ctx, Object.assign({}, o, { seated: true, pose: 'sit' }));
  }

  /** 7F 대표 집무실 — 유리·원목 벽 + 닫힌 문 */
  _ceoSuite(ctx, o) {
    const { x1, x2, z1, z2 } = o;
    const cx = (x1 + x2) / 2;
    const door = [cx - 0.52, cx + 0.52];
    // 오른쪽(카메라 쪽) 유리벽 · 앞 유리벽(문) · 왼쪽 원목벽 — 안이 들여다보이게
    this._glassLine(ctx, { axis: 'z', at: x2, from: z1, to: z2, height: 2.45, opacity: 0.16, frame: '#b08a54' });
    this._glassLine(ctx, { axis: 'x', at: z2, from: x1, to: x2, gap: door, height: 2.45, opacity: 0.16, frame: '#b08a54' });
    const woodWall = board(0.14, 2.7, z2 - z1, clay('#6b5238', { roughness: 0.82 }), x1, 1.35, (z1 + z2) / 2, 0.02);
    ctx.group.add(woodWall);
    ctx.nav.addRect(x1 - 0.1, z1, x1 + 0.1, z2, 0.03);
    // 닫힌 문 (유리 + 원목 프레임)
    const doorGroup = new THREE.Group();
    doorGroup.name = 'ceoSuiteDoor';
    const glassMat = clay(C.glass, { opacity: 0.24, roughness: 0.06, metalness: 0.05, transparent: true, depthWrite: false });
    [-0.26, 0.26].forEach((dx) => {
      const panel = new THREE.Group();
      panel.add(board(0.48, 2.22, 0.05, glassMat, 0, 1.16, 0, 0.02));
      panel.add(box(0.05, 2.3, 0.07, clay('#8a6a42', { roughness: 0.5 }), -0.25, 1.18, 0));
      panel.add(box(0.05, 2.3, 0.07, clay('#8a6a42', { roughness: 0.5 }), 0.25, 1.18, 0));
      panel.add(box(0.52, 0.06, 0.07, clay('#8a6a42', { roughness: 0.5 }), 0, 2.32, 0));
      panel.add(box(0.52, 0.06, 0.07, clay('#8a6a42', { roughness: 0.5 }), 0, 0.06, 0));
      panel.position.x = dx;
      doorGroup.add(panel);
    });
    doorGroup.add(ball(0.035, clay(C.brass, { metalness: 0.6, roughness: 0.3 }), -0.06, 1.05, 0.06, 8));
    doorGroup.add(ball(0.035, clay(C.brass, { metalness: 0.6, roughness: 0.3 }), 0.06, 1.05, 0.06, 8));
    doorGroup.position.set(cx, 0, z2);
    ctx.group.add(doorGroup);
    ctx.nav.addRect(x1, z2 - 0.08, x2, z2 + 0.08, 0.02);
    // 문 위 간판 + 승인 램프
    const doorSign = wallSign('대표 집무실', 'CEO SUITE · 승인 후 입장', { w: 1.9, h: 0.42, bg: '#3b2f22', fg: '#ffeccd', accent: C.butter, border: true, glow: true });
    doorSign.position.set(cx, 2.62, z2 + 0.06);
    ctx.group.add(doorSign);
    const lamp = new THREE.PointLight(0xffcf7a, 0.55, 2.4, 1.8);
    lamp.position.set(cx + 1.05, 1.6, z2 + 0.1);
    ctx.group.add(lamp);
    ctx.group.add(ball(0.05, clay('#8fe3b0', { emissive: '#3fd67a', emissiveIntensity: 1.1 }), cx + 1.05, 1.6, z2 + 0.1, 10));
    ctx.group.add(board(0.36, 0.16, 0.06, clay('#2b3140', { roughness: 0.5 }), cx + 1.05, 1.6, z2 + 0.03, 0.02));

    // 내부 — 대표 책상 (문을 바라봄) · 손님 의자 · 책장 · 트로피
    const desk = this._desk(ctx, {
      x: cx, z: z1 + 1.15, rot: 0, w: 2.2, d: 0.95, dual: true, screen: 'office',
      papers: true, mugColor: C.butter, name: 'ceoDesk', chairColor: '#3f3a35',
      color: '#5a4232', accent: '#a97c4e',
    });
    const papers = approvalPapers();
    papers.position.set(cx + 0.6, 0.775, z1 + 1.0);
    ctx.group.add(papers);
    const st = stamp();
    st.position.set(cx + 0.95, 0.775, z1 + 1.35);
    ctx.group.add(st);
    ctx.group.add(board(0.5, 0.03, 0.16, clay('#3b3026'), cx, 0.775, z1 + 1.62, 0.01));
    this._resident(ctx, {
      x: desk.x, z: desk.z, yaw: desk.yaw, kind: 'bear', color: '#f0d6a8',
      accessory: 'glasses', name: '쌤작업실', label: '👔 쌤작업실 대표', status: '진행 중',
    });
    // 접견 의자 2 + 다기 세트가 놓인 티테이블 (안쪽 응접)
    [-0.85, 0.85].forEach((dx) => {
      const gch = armchair('#e2d2bd');
      ctx.add(gch, cx + dx, z1 + 2.5, Math.PI);
      ctx.spot(cx + dx, z1 + 2.5, Math.PI, 'meeting');
    });
    const tea = roundTable(0.4, 0.42, C.walnut);
    ctx.add(tea, cx, z1 + 3.05, 0);
    ctx.block(tea, 0.05);
    const suiteTea = teaSet();
    suiteTea.position.set(cx, 0.45, z1 + 3.05);
    suiteTea.scale.setScalar(0.92);
    ctx.group.add(suiteTea);
    const suiteLamp = floorLamp('#f7e0bd');
    ctx.add(suiteLamp, x1 + 0.55, z1 + 3.0, 0);
    ctx.block(suiteLamp, 0.04);
    const sh = shelf(1.9, 1.8, 0.34, C.walnut);
    sh.position.set(x1 + 0.28, 0, (z1 + z2) / 2 - 0.2);
    sh.rotation.y = Math.PI / 2;
    ctx.group.add(sh);
    [0.32, 0.82, 1.32].forEach((y, i) => {
      const row = bookRow(7, 1.7, [C.butter, C.mint, C.rose, C.lilac, C.sky, C.peach]);
      row.position.set(x1 + 0.32, y, (z1 + z2) / 2 - 0.2);
      row.rotation.y = Math.PI / 2;
      ctx.group.add(row);
      if (i === 2) {
        [-0.55, 0, 0.55].forEach((dz, k) => {
          const tr = trophy(['#e6c06a', '#cfd3d8', '#c98a64'][k % 3], 0.4);
          tr.position.set(x1 + 0.34, y + 0.02, (z1 + z2) / 2 - 0.2 + dz);
          tr.rotation.y = Math.PI / 2;
          ctx.group.add(tr);
        });
      }
    });
    this._rug(ctx, cx, (z1 + z2) / 2 + 0.2, 3.6, 2.2, '#3f342a', '#5a4836');
    this._pendant(ctx, cx, z1 + 1.15, 2.55, '#ffe3b0');
    const suiteGlow = new THREE.PointLight(0xffd7a0, 0.8, 5.0, 1.7);
    suiteGlow.position.set(cx, 2.3, z1 + 2.4);
    ctx.group.add(suiteGlow);
    this._plantAt(ctx, x2 - 0.55, z1 + 0.4, 0.85, '#8fbf87');
    // 안쪽 벽 트로피 진열장 (유리)
    ctx.group.add(board(0.1, 0.9, 1.5, clay('#6b5238', { roughness: 0.8 }), x1 + 0.12, 1.6, z1 + 1.6, 0.02));
  }


  /* ── 비서 캐릭터 (2F) ──────────────────────────────────── */

  setAssistants(list) {
    const floor = this.floors.get(2);
    const incoming = (Array.isArray(list) ? list : []).filter((a) => a && a.id);
    const seen = new Set();
    incoming.forEach((assistant, index) => {
      const id = String(assistant.id);
      seen.add(id);
      let obj = this.objects.get(id);
      const avatar = readAvatar(assistant);
      const kind = STYLE_KIND[avatar.style] || 'bear';
      const signature = [kind, avatar.accessory, assistant.color || ''].join('|');
      if (!obj) {
        obj = this._createStaff(assistant, index, kind, avatar, signature);
        this.objects.set(id, obj);
      } else if (obj.signature !== signature) {
        this._rebuildCharacter(obj, assistant, kind, avatar, signature);
      }
      obj.assistant = assistant;
      obj.routine.status = assistant.status || '대기';
      if (obj.routine.mode === 'sleep' && this._isBusy(obj)) this._wakeUp(obj);
      if (this._isBusy(obj) && obj.routine.mode !== 'desk' && obj.routine.mode !== 'return') this._goDesk(obj);
    });
    Array.from(this.objects.keys()).forEach((id) => {
      if (seen.has(id)) return;
      const obj = this.objects.get(id);
      this._removeCharacter(obj);
      this.objects.delete(id);
    });
    // 비서 데이터가 없거나 적으면(비로그인 방문객·첫 접속) 2F 책상이 비지 않도록 상주 비서로 채웁니다
    this._syncResidents(incoming);
  }

  /** 2F 상주 비서 6석 유지 — 실제 비서가 앉은 자리는 건드리지 않습니다 */
  _syncResidents(incoming = []) {
    const slots = this._staffSlots.length;
    if (!slots) return;
    const realCount = Math.min(incoming.length, slots);
    const roles = new Set(incoming.map((a) => a.role));
    const wanted = [];
    RESIDENT_STAFF.forEach((def) => {
      if (wanted.length + realCount >= slots) return;
      if (roles.has(def.role)) return;
      if (wanted.some((w) => w.id === def.id)) return;
      wanted.push(def);
    });
    const keep = new Set(wanted.map((def) => def.id));
    Array.from(this.residents.keys()).forEach((id) => {
      if (keep.has(id)) return;
      const obj = this.residents.get(id);
      this._removeCharacter(obj);
      this.residents.delete(id);
    });
    wanted.forEach((def, i) => {
      const slotIndex = Math.min(slots - 1, realCount + i);
      let obj = this.residents.get(def.id);
      if (!obj) {
        this._createResident(def, slotIndex);
        return;
      }
      const slot = this._staffSlots[slotIndex];
      if (obj.slotIndex === slotIndex || !slot) return;
      obj.slotIndex = slotIndex;
      obj.routine.home = { x: slot.x, z: slot.z, yaw: slot.yaw };
      obj.routine.mode = 'desk';
      obj.routine.seated = true;
      obj.routine.x = slot.x;
      obj.routine.z = slot.z;
      obj.routine.yaw = slot.yaw;
      obj.character.root.position.set(slot.x, 0.4, slot.z);
      obj.character.root.rotation.y = slot.yaw;
    });
  }

  /** 상주 비서 마스코트 — 2F 책상에서 일하는 모습으로 항상 남아 있습니다 */
  _createResident(def, slotIndex) {
    const slot = this._staffSlots[slotIndex] || { x: 0, z: 1.5, yaw: 0 };
    const floor = this.floors.get(2);
    if (!floor) return null;
    const mascot = makeMascot({
      kind: def.kind, color: def.color, accessory: def.accessory, name: def.name, scale: 1,
    });
    mascot.root.name = 'resident-' + def.id;
    const home = { x: slot.x, z: slot.z, yaw: slot.yaw };
    mascot.root.position.set(home.x, 0.4, home.z);
    mascot.root.rotation.y = home.yaw;
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 8, 6),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.y = 0.55;
    hit.userData.residentId = def.id;
    hit.userData.residentName = def.name;
    mascot.root.add(hit);
    floor.group.add(mascot.root);
    floor.pickables.push(hit);
    this.pickables.push(hit);
    const obj = {
      kind: 'staff', resident: true, assistant: Object.assign({}, def), character: mascot, hit,
      floorId: 2, visiting: null, slotIndex,
      routine: {
        mode: 'desk', x: home.x, z: home.z, yaw: home.yaw, home,
        timer: 1e9, path: null, pathIndex: 0, seated: true, spot: null,
        phase: this._rng() * Math.PI * 2, status: def.status || '진행 중', idle: 0, napCooldown: 1e9,
      },
    };
    floor.characters.push(obj);
    this.characters.push(mascot);
    this.residents.set(def.id, obj);
    return obj;
  }

  _createStaff(assistant, index, kind, avatar, signature) {
    const slot = this._staffSlots[index % Math.max(1, this._staffSlots.length)] || { x: 0, z: 1.5, yaw: 0 };
    const offset = index >= this._staffSlots.length ? 0.24 : 0;
    const mascot = makeMascot({
      kind, color: assistant.color || '#f6cf82', accessory: avatar.accessory,
      name: assistant.name, scale: 1,
    });
    mascot.root.name = 'staff-' + assistant.id;
    const home = { x: slot.x + offset, z: slot.z + offset, yaw: slot.yaw };
    mascot.root.position.set(home.x, 0.4, home.z);
    mascot.root.rotation.y = home.yaw;
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 8, 6),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.y = 0.55;
    hit.userData.assistantId = assistant.id;
    mascot.root.add(hit);
    const floor = this.floors.get(2);
    floor.group.add(mascot.root);
    floor.pickables.push(hit);
    this.pickables.push(hit);
    const obj = {
      kind: 'staff', assistant, character: mascot, hit, signature, index, floorId: 2, visiting: null,
      routine: {
        mode: 'desk', x: home.x, z: home.z, yaw: home.yaw, home,
        timer: 16 + this._rng() * 26, path: null, pathIndex: 0, seated: true,
        spot: null, phase: this._rng() * Math.PI * 2, status: assistant.status || '대기',
        idle: 0, napCooldown: 30 + this._rng() * 40,
      },
    };
    floor.characters.push(obj);
    this.characters.push(mascot);
    return obj;
  }

  _rebuildCharacter(obj, assistant, kind, avatar, signature) {
    const old = obj.character;
    const floor = this.floors.get(2);
    const mascot = makeMascot({
      kind, color: assistant.color || '#f6cf82', accessory: avatar.accessory,
      name: assistant.name, scale: 1,
    });
    mascot.root.name = 'staff-' + assistant.id;
    mascot.root.position.copy(old.root.position);
    mascot.root.rotation.y = old.root.rotation.y;
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 8, 6),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.y = 0.55;
    hit.userData.assistantId = assistant.id;
    mascot.root.add(hit);
    floor.group.add(mascot.root);
    const idx = floor.pickables.indexOf(old.hit);
    if (idx >= 0) floor.pickables[idx] = hit;
    const pIdx = this.pickables.indexOf(old.hit);
    if (pIdx >= 0) this.pickables[pIdx] = hit;
    if (old.root.parent) old.root.parent.remove(old.root);
    const cIdx = floor.characters.indexOf(obj);
    obj.character = mascot;
    obj.hit = hit;
    obj.signature = signature;
    const mIdx = this.characters.indexOf(old);
    if (mIdx >= 0) this.characters[mIdx] = mascot;
    if (cIdx < 0) floor.characters.push(obj);
  }

  _removeCharacter(obj) {
    const floor = this.floors.get(obj.floorId || 2);
    if (obj.character && obj.character.root.parent) obj.character.root.parent.remove(obj.character.root);
    [floor, this.floors.get(this.currentFloor)].forEach((f) => {
      if (!f) return;
      const i = f.characters.indexOf(obj);
      if (i >= 0) f.characters.splice(i, 1);
      if (obj.hit) {
        const pi = f.pickables.indexOf(obj.hit);
        if (pi >= 0) f.pickables.splice(pi, 1);
      }
    });
    const ci = this.characters.indexOf(obj.character);
    if (ci >= 0) this.characters.splice(ci, 1);
    const pi = this.pickables.indexOf(obj.hit);
    if (pi >= 0) this.pickables.splice(pi, 1);
  }

  _goDesk(obj) {
    if (obj.floorId && obj.floorId !== 2) {
      this._returnFromVisit(obj, true);
      return;
    }
    const r = obj.routine;
    const path = this.floors.get(2).nav.findPath({ x: r.x, z: r.z }, r.home);
    if (path && path.length) {
      r.mode = 'return';
      r.path = path;
      r.pathIndex = 0;
      r.seated = false;
    } else {
      r.mode = 'desk';
      r.seated = true;
      r.x = r.home.x;
      r.z = r.home.z;
      r.yaw = r.home.yaw;
    }
  }

  /* ── 선택 · 펄스 · 집중 근무 · 급식 ────────────────────── */

  select(id) {
    this.selectedId = id ? String(id) : null;
    if (!this.selectedRing) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.34, 0.022, 8, 28),
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#d97a4f'), transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.name = 'selectRing';
      this.selectedRing = ring;
    }
    const obj = id ? this.objects.get(String(id)) : null;
    const floor = this.floors.get(2);
    if (obj && floor) {
      if (this.selectedRing.parent) this.selectedRing.parent.remove(this.selectedRing);
      floor.group.add(this.selectedRing);
      this._ringTarget = obj;
      this.selectedRing.visible = true;
    } else {
      this.selectedRing.visible = false;
    }
  }

  pulse(assistantId) {
    const obj = this.objects.get(String(assistantId));
    if (obj) obj.pulseUntil = this.clock.getElapsedTime() + 1.2;
  }

  setFocusMode(mode) {
    const until = mode && mode.until ? Number(mode.until) : null;
    const requested = !!(mode && mode.active);
    const active = requested && (!until || (Number.isFinite(until) && until > Date.now()));
    this.focus = {
      active,
      until: active ? until : null,
      directive: active ? String((mode && mode.directive) || '') : '',
      mode: (mode && mode.mode) || 'work',
    };
    if (this.focus.directive) {
      const mat = focusTagMaterial(this.focus.directive);
      this.objects.forEach((obj) => {
        if (!obj.character.focusTag) {
          const tag = new THREE.Sprite(mat);
          tag.scale.set(1.7, 0.42, 1);
          tag.position.y = 1.42;
          tag.visible = false;
          obj.character.root.add(tag);
          obj.character.focusTag = tag;
          obj.character.focusTagLabel = this.focus.directive;
        } else {
          obj.character.focusTag.material = mat;
          obj.character.focusTagLabel = this.focus.directive;
        }
      });
    }
    this.objects.forEach((obj) => {
      if (obj.character.focusTag) obj.character.focusTag.visible = active && !!this.focus.directive;
      if (active) this._goDesk(obj);
    });
    return this.focus;
  }

  setMealMenu(menu) {
    this.meal = menu || null;
    if (this.locked) return this.meal;
    if (this._mealFace) {
      const tex = mealTexture(menu);
      this._mealFace.material.map = tex;
      this._mealFace.material.needsUpdate = true;
    }
    return this.meal;
  }

  /** 1F 방명록 보드에 최근 글(포스트잇) · 자료신청 수를 반영 */
  setCafeBoard(data = {}) {
    if (!this._cafeBoard) return;
    const face = this._cafeBoard.getObjectByName('boardFace');
    if (!face) return;
    const tex = boardTexture(data.names || [], {
      title: '카페 방명록',
      sub: data.requestCount ? '자료신청 ' + data.requestCount + '건 접수' : '한마디 남겨 주세요',
      notes: data.notes || null,
      highlight: !!data.highlight,
    });
    face.material.map = tex;
    face.material.needsUpdate = true;
    if (data.highlight) {
      const board = this._cafeBoard.getWorldPosition(new THREE.Vector3());
      this.sparkleBurst(board.x + 0.6, board.y + 0.5, board.z + 0.25, '#ffd76a', 12);
    }
  }

  /** 8F 서가 좋아요 → 금빛 별 배지 */
  setLibraryLikes(likes = {}) {
    this.library.likes = likes || {};
    this.library.slots.forEach((slot) => {
      if (!slot.star) return;
      const id = slot.item ? String(slot.item.id) : null;
      const count = id ? Number(this.library.likes[id] || 0) : 0;
      slot.star.visible = count > 0;
      slot.likeCount = count;
    });
  }

  _starBadge() {
    const canvas = makeCanvas(160, 160);
    const ctx = canvas.getContext('2d');
    if (ctx && ctx.fillRect) {
      ctx.clearRect(0, 0, 160, 160);
      ctx.save();
      ctx.translate(80, 82);
      ctx.shadowColor = 'rgba(255,214,110,0.95)';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? 56 : 24;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(-40, -50, 40, 50);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.5, '#f2c94c');
      grad.addColorStop(1, '#d19a25');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#fff7d6';
      ctx.stroke();
      ctx.restore();
    }
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(canvas), transparent: true, depthWrite: false }));
    sprite.name = 'starBadge';
    sprite.scale.set(0.3, 0.3, 1);
    return sprite;
  }

  /* ── 시간대(낮·노을·밤) ─────────────────────────────────── */

  static resolveSkyMode(mode) {
    if (mode === 'day' || mode === 'sunset' || mode === 'night') return mode;
    // 기기 시간대와 무관하게 한국 시간(Asia/Seoul) 기준으로 낮/노을/밤을 고릅니다
    const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'Asia/Seoul' }).format(new Date())) % 24;
    if (hour >= 6 && hour < 17) return 'day';
    if (hour >= 17 && hour < 20) return 'sunset';
    return 'night';
  }

  setTimeOfDay(mode = 'auto') {
    this.sky.mode = mode;
    const resolved = OfficeScene.resolveSkyMode(mode);
    this.sky.current = resolved;
    this._applySky(resolved);
    return resolved;
  }

  _applySky(mode) {
    const tex = this._skyTextures && this._skyTextures[mode];
    const sideTex = this._skySideTextures && this._skySideTextures[mode];
    if (this._skyMeshes) {
      this._skyMeshes.forEach((mesh) => {
        if (!mesh.material) return;
        mesh.material.map = mesh.name === 'skySide' ? (sideTex || tex) : tex;
        if (mesh.material.map) mesh.material.needsUpdate = true;
      });
    }
    const day = mode === 'day';
    const sunset = mode === 'sunset';
    if (this.hemi) {
      this.hemi.color.set(day ? '#fffaf0' : (sunset ? '#ffe0c2' : '#c6b3a2'));
      this.hemi.groundColor.set(day ? '#e6d3ba' : (sunset ? '#d2a58c' : '#5d4b42'));
      this.hemi.intensity = day ? 1.28 : (sunset ? 1.12 : 0.98);
    }
    if (this.key) {
      this.key.color.set(day ? '#fff4e2' : (sunset ? '#ffbb80' : '#d3c1aa'));
      this.key.intensity = day ? 1.55 : (sunset ? 1.65 : 0.42);
      this.key.position.set(day ? 6 : (sunset ? 9 : -4), day ? 14 : 8, day ? 10 : 14);
    }
    if (this.fill) {
      this.fill.color.set(day ? '#e8f1fb' : (sunset ? '#ffd2b8' : '#6f7fa8'));
      this.fill.intensity = day ? 0.55 : (sunset ? 0.5 : 0.34);
    }
    if (this._libraryLamp) this._libraryLamp.intensity = day ? 0.5 : (sunset ? 0.95 : 1.7);
    if (this._shelfLamp) this._shelfLamp.intensity = day ? 0.3 : (sunset ? 0.7 : 1.25);
    if (this._cafeBarGlow) this._cafeBarGlow.intensity = day ? 0.45 : (sunset ? 0.65 : 0.85);
    if (this._skySunbeam) this._skySunbeam.material.opacity = day ? 0.2 : (sunset ? 0.26 : 0.1);
    // 각 층의 메인 무드등은 밤에 조금 더 밝게
    this.floors.forEach((floor) => {
      if (!floor.lamp) return;
      floor.lamp.intensity = day ? 0.7 : (sunset ? 0.8 : 0.95);
    });
  }

  /** 8F 스카이라운지 서가에 자료 표시 */
  setLibraryItems(items) {
    this.library.items = Array.isArray(items) ? items : [];
    this.library.slots.forEach((slot) => {
      const item = this.library.items[slot.index];
      slot.item = item || null;
      const face = slot.face;
      const tex = canvasTexture(coverCanvas(item || { title: '자료 준비 중', subtitle: 'SKY LOUNGE', emoji: '📚' }, 300, 420));
      face.material.map = tex;
      face.material.needsUpdate = true;
      slot.pick.userData.libraryId = item ? String(item.id) : null;
      slot.pick.userData.librarySlot = slot.index;
      if (item && item.cover_url) {
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        loader.load(item.cover_url, (imgTex) => {
          imgTex.colorSpace = THREE.SRGBColorSpace;
          face.material.map = imgTex;
          face.material.needsUpdate = true;
        }, undefined, () => {});
      }
    });
  }

  /** 비로그인 방문객: 업무 보드·대시보드를 잠금 화면으로 (개인 데이터 노출 없음) */
  setLocked(locked) {
    const on = !!locked;
    if (on === !!this.locked) return;
    this.locked = on;
    if (on) {
      const tex = canvasTexture(lockCanvas());
      this._privacyFaces = [];
      [2, 3, 4, 5, 6, 7].forEach((id) => {
        const floor = this.floors.get(id);
        if (!floor) return;
        floor.group.traverse((node) => {
          if (!node.isMesh || !node.material) return;
          if (node.name !== 'dashboardFace' && node.name !== 'boardFace') return;
          this._privacyFaces.push({ mesh: node, map: node.material.map });
          node.material.map = tex;
          node.material.needsUpdate = true;
        });
      });
    } else if (this._privacyFaces) {
      this._privacyFaces.forEach((entry) => {
        entry.mesh.material.map = entry.map;
        entry.mesh.material.needsUpdate = true;
      });
      this._privacyFaces = [];
    }
  }

  /* ── 카페 · 라운지 메타버스 아바타 ─────────────────────── */

  setMyAvatar(info) {
    if (!info) {
      if (this.cafe.avatarObj && this.cafe.avatarObj.character.root.parent) {
        this.cafe.avatarObj.character.root.parent.remove(this.cafe.avatarObj.character.root);
      }
      this.cafe.avatar = null;
      this.cafe.avatarObj = null;
      return;
    }
    const spawn = (this.cafe.entry && this.cafe.entry[this.currentFloor]) || this.cafe.rooms[this.currentFloor] || this.cafe.rooms[1];
    const mascot = makeMascot({
      kind: info.kind || 'bear', color: info.color || '#f6cf82', accessory: info.accessory || 'none',
      name: info.name || '방문객', scale: 1.14,
    });
    mascot.root.add(nameSprite((info.name || '방문객').slice(0, 12), '#fff6e6'));
    mascot.root.position.set(spawn.x, 0, spawn.z);
    mascot.root.rotation.y = spawn.yaw;
    this.avatarGroup.add(mascot.root);
    this.cafe.avatar = Object.assign({}, info, { x: spawn.x, z: spawn.z, yaw: spawn.yaw, mode: 'idle', path: null, pathIndex: 0, vy: 0 });
    this.cafe.avatarObj = { kind: 'avatar', character: mascot, routine: { phase: 0, status: '대기', mode: 'idle', seated: false } };
    this._placeAvatarGroup();
    if (this.avatarOutfit) this.setAvatarOutfit(this.avatarOutfit);
    if (info.outfit) this.setAvatarOutfit(info.outfit);
  }

  _placeAvatarGroup() {
    if (!this.avatarGroup) return;
    this.avatarGroup.position.y = floorY(this.currentFloor);
    this.avatarGroup.visible = !!this.cafe.avatar;
  }

  /* ── 앉기 · 커피 · 감정표현 · 꾸미기 ─────────────────────── */

  seatAvatar(seatId) {
    if (!this.cafe.avatar) return false;
    const seat = (this.cafe.seats || []).find((s) => s.id === seatId && s.floor === this.currentFloor);
    if (!seat) return false;
    const floor = this.floors.get(this.currentFloor);
    if (!floor) return false;
    const av = this.cafe.avatar;
    // 자리 앞/옆의 빈 칸을 찾아 걸어간 뒤 앉습니다
    const candidates = [
      { x: seat.x - Math.sin(seat.yaw) * 0.64, z: seat.z - Math.cos(seat.yaw) * 0.64 },
      { x: seat.x + Math.sin(seat.yaw) * 0.64, z: seat.z + Math.cos(seat.yaw) * 0.64 },
      { x: seat.x + Math.cos(seat.yaw) * 0.62, z: seat.z - Math.sin(seat.yaw) * 0.62 },
      { x: seat.x - Math.cos(seat.yaw) * 0.62, z: seat.z + Math.sin(seat.yaw) * 0.62 },
    ];
    const inRoom = (p) => p.x > -HALF_W + 0.2 && p.x < HALF_W - 0.2 && p.z > -HALF_D + 0.2 && p.z < HALF_D - 0.2;
    const approach = candidates.find((p) => inRoom(p) && !floor.nav.blockedAt(p.x, p.z, 0.09)) || candidates[0];
    const path = floor.nav.findPath({ x: av.x, z: av.z }, approach);
    if (path && path.length) {
      av.path = path;
      av.pathIndex = 0;
      av.mode = 'walk';
    }
    av.pendingSeat = seat;
    return true;
  }

  _sitDown(seat) {
    const av = this.cafe.avatar;
    if (!av || !seat) return;
    av.x = seat.x;
    av.z = seat.z;
    av.yaw = seat.yaw;
    av.mode = 'sit';
    av.seat = seat;
    av.pendingSeat = null;
    av.path = null;
    if (this.cafe.avatarObj) this.cafe.avatarObj.routine.mode = 'sit';
    if (this.onCafeAction) this.onCafeAction({ type: 'seat', label: seat.label || '의자' });
  }

  standAvatar() {
    const av = this.cafe.avatar;
    if (!av || av.mode !== 'sit') return false;
    av.mode = 'idle';
    av.seat = null;
    if (this.cafe.avatarObj) this.cafe.avatarObj.routine.mode = 'idle';
    const root = this.cafe.avatarObj.character.root;
    root.position.y = 0;
    this.cafe.avatarObj.character.bodyGroup.position.y = 0;
    this.cafe.avatarObj.character.footL.position.z = 0.11 * (this.cafe.avatarObj.character.scale || 1);
    this.cafe.avatarObj.character.footR.position.z = 0.11 * (this.cafe.avatarObj.character.scale || 1);
    return true;
  }

  serveCoffee() {
    if (!this.cafe.avatarObj) return false;
    const av = this.cafe.avatar;
    const arm = this.cafe.avatarObj.character.armR;
    let cup = arm.getObjectByName('coffeeCup');
    if (!cup) {
      cup = mugSet('#f8eddb');
      cup.name = 'coffeeCup';
      cup.position.set(0.0, -0.2, 0.06);
      cup.scale.setScalar(0.95);
      arm.add(cup);
      const steam = glowSprite('#ffe6c4', 0.22, 0.45);
      steam.position.set(0, 0.08, 0);
      steam.name = 'coffeeSteam';
      cup.add(steam);
    }
    cup.visible = true;
    av.hasCup = true;
    av.sipUntil = 0;
    av.nextSip = this.clock.getElapsedTime() + 4.5 + Math.random() * 3;
    this.sayAvatar('☕ 따뜻한 한 잔, 천천히 마실게요');
    if (this.onCafeAction) this.onCafeAction({ type: 'coffee' });
    return true;
  }

  emote(emoji = '👋') {
    if (!this.cafe.avatarObj) return false;
    const root = this.cafe.avatarObj.character.root;
    const tex = emojiTexture(emoji);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.52, 0.52, 1);
    sprite.position.set(0, 1.02, 0);
    sprite.name = 'avatarEmote';
    root.add(sprite);
    this._floaters.push({ sprite, life: 0, max: 2.5, baseY: 1.02, drift: 0.42 });
    return true;
  }

  crownAvatar(seconds = 9) {
    if (!this.cafe.avatarObj) return false;
    const root = this.cafe.avatarObj.character.root;
    let crown = root.getObjectByName('goldCrown');
    if (!crown) {
      crown = goldCrown();
      crown.position.set(0, 0.95, 0);
      crown.scale.setScalar(0.95);
      root.add(crown);
    }
    crown.visible = true;
    this._crownStart = this.clock.getElapsedTime();
    this.cafe.crownUntil = this._crownStart + seconds;
    const p = root.getWorldPosition(new THREE.Vector3());
    this.sparkleBurst(p.x, p.y + 0.9, p.z, '#ffd76a', 20);
    return true;
  }

  petCat() {
    const cat = this.cafe.cat;
    if (!cat) return false;
    const t = this.clock.getElapsedTime();
    cat.userData.hopUntil = t + 1.6;
    cat.userData.hopStart = t;
    let bubble = cat.getObjectByName('catBubble');
    if (!bubble) {
      bubble = bubbleSprite('냐옹~');
      bubble.name = 'catBubble';
      bubble.position.set(0, 0.95, 0.1);
      cat.add(bubble);
    }
    bubble.visible = true;
    this.cafe.catBubbleUntil = t + 3.2;
    const p = cat.getWorldPosition(new THREE.Vector3());
    this.sparkleBurst(p.x, p.y + 0.5, p.z, '#f5a8bb', 10);
    this._floaters.push({ sprite: this._emojiSpriteAt('💖', 0, 0.8, 0.05, cat), life: 0, max: 2.2, baseY: 0.8, drift: 0.45 });
    if (this.onCafeAction) this.onCafeAction({ type: 'cat' });
    return true;
  }

  _emojiSpriteAt(emoji, x, y, z, parent) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture(emoji), transparent: true, depthWrite: false }));
    sprite.scale.set(0.46, 0.46, 1);
    sprite.position.set(x, y, z);
    sprite.name = 'worldEmote';
    if (parent) parent.add(sprite);
    return sprite;
  }

  /** 비서·상주 캐릭터에게 인사 (끄덕임 + 말풍선 3초) */
  greetAssistant(target) {
    let obj = null;
    if (target && typeof target === 'object') obj = target;
    else if (this.objects.has(String(target))) obj = this.objects.get(String(target));
    if (!obj) {
      this.floors.forEach((floor) => {
        floor.characters.forEach((c) => {
          if (obj) return;
          const nm = (c.character && c.character.name) || '';
          if (nm && (nm === String(target) || c.assistant && String(c.assistant.id) === String(target))) obj = c;
        });
      });
    }
    if (!obj || !obj.character) return false;
    const ch = obj.character;
    const name = (obj.assistant && obj.assistant.name) || ch.name || obj.label || '친구';
    const role = obj.assistant && obj.assistant.role;
    const owner = !this.locked;
    let text;
    if (name.indexOf('느림표') >= 0) text = owner ? '느림표예요 🐢 인스타 기획 준비 중이에요!' : '느림표예요 🐢 천천히 둘러보세요!';
    else if (role === 'schedule') text = owner ? '안녕하세요 대표님! 오늘 일정은 제가 챙길게요 📅' : '안녕하세요! 좋은 하루 보내세요 ☀️';
    else if (role === 'blog') text = owner ? '블로그 흐름 좋아요! 오늘도 화이팅!' : '블로그에 놀러 오셨네요! 반가워요 💛';
    else if (role === 'worksheet') text = owner ? '새 학습지 준비 중이에요 ✏️' : '학습지 만드는 중이에요! 반가워요 ✏️';
    else if (role === 'writing') text = owner ? '문장 다듬을 준비 완료예요 ✍️' : '안녕하세요! 멋진 문장 만들어 드릴게요 ✍️';
    else if (role === 'todo') text = owner ? '할 일, 제가 놓치지 않을게요 ✅' : '오늘 할 일 화이팅이에요 ✅';
    else if (role === 'school_event') text = owner ? '학교 행사 일정 확인했어요 🏫' : '학교 행사 준비 중이에요 🏫';
    else text = owner ? '안녕하세요 대표님! 오늘도 화이팅!' : '안녕하세요! 반가워요 👋';
    let bubble = ch.root.getObjectByName('greetBubble');
    if (!bubble) {
      bubble = bubbleSprite(text);
      bubble.name = 'greetBubble';
      bubble.position.y = 1.32;
      ch.root.add(bubble);
    }
    bubble.material.map = bubbleSprite(text).material.map;
    bubble.material.needsUpdate = true;
    bubble.visible = true;
    obj.greetUntil = this.clock.getElapsedTime() + 3.2;
    const p = ch.root.getWorldPosition(new THREE.Vector3());
    this._floaters.push({ sprite: this._emojiSpriteAt('👋', 0.26, 1.0, 0, ch.root), life: 0, max: 1.8, baseY: 1.0, drift: 0.35 });
    return true;
  }

  /** 아바타 꾸미기 (모자·선글라스·가방) */
  setAvatarOutfit(outfit = {}) {
    this.avatarOutfit = Object.assign({ hat: 'none', glasses: false, bag: 'none' }, outfit || {});
    if (!this.cafe.avatarObj) return this.avatarOutfit;
    const ch = this.cafe.avatarObj.character;
    const head = ch.head;
    const body = ch.bodyGroup;
    ['outfitHat', 'outfitGlasses', 'outfitBag'].forEach((name) => {
      const old = ch.root.getObjectByName(name);
      if (old) old.parent.remove(old);
    });
    const o = this.avatarOutfit;
    if (o.hat === 'beret' || o.hat === 'ribbon') {
      const hat = new THREE.Group();
      hat.name = 'outfitHat';
      if (o.hat === 'beret') {
        const cap = ball(0.16, clay('#c9563f', { roughness: 0.9 }), 0, 0.16, 0, 14);
        cap.scale.set(1.25, 0.48, 1.1);
        hat.add(cap);
        hat.add(cyl(0.018, 0.018, 0.06, clay('#8f3b2c'), 0, 0.24, 0, 6));
        hat.rotation.z = -0.16;
      } else {
        const bowL = ball(0.075, clay(C.rose, { roughness: 0.9 }), -0.1, 0.17, 0, 10);
        bowL.scale.set(1.3, 0.8, 0.6);
        const bowR = ball(0.075, clay(C.rose, { roughness: 0.9 }), 0.1, 0.17, 0, 10);
        bowR.scale.set(1.3, 0.8, 0.6);
        hat.add(bowL);
        hat.add(bowR);
        hat.add(ball(0.035, clay(shade(C.rose, -0.1)), 0, 0.17, 0.02, 8));
      }
      head.add(hat);
    }
    if (o.glasses) {
      const glasses = new THREE.Group();
      glasses.name = 'outfitGlasses';
      [-0.088, 0.088].forEach((x) => {
        glasses.add(board(0.115, 0.075, 0.02, clay('#2f2b2a', { metalness: 0.3, roughness: 0.4 }), x, 0.035, 0.2, 0.02));
        glasses.add(board(0.09, 0.052, 0.012, clay('#4a5a66', { opacity: 0.55, transparent: true, roughness: 0.1 }), x, 0.035, 0.214, 0.01));
      });
      glasses.add(box(0.04, 0.012, 0.012, clay('#2f2b2a'), 0, 0.035, 0.206));
      head.add(glasses);
    }
    if (o.bag && o.bag !== 'none') {
      const bag = new THREE.Group();
      bag.name = 'outfitBag';
      const leather = clay(o.bag === 'mint' ? C.mintDark : '#a8774f', { roughness: 0.8 });
      bag.add(board(0.2, 0.22, 0.1, leather, 0, 0.12, -0.23, 0.03));
      bag.add(box(0.22, 0.04, 0.02, clay(C.brass, { metalness: 0.3 }), 0, 0.2, -0.19));
      [-0.07, 0.07].forEach((x) => bag.add(box(0.02, 0.18, 0.02, leather, x, 0.22, -0.19)));
      body.add(bag);
    }
    return this.avatarOutfit;
  }


  setPeers(list) {
    const peers = Array.isArray(list) ? list : [];
    const keep = new Set();
    peers.forEach((peer) => {
      if (!peer || !peer.id) return;
      keep.add(String(peer.id));
      let entry = this.cafe.peers.get(String(peer.id));
      if (!entry) {
        const mascot = makeMascot({
          kind: peer.kind || 'bunny', color: peer.color || '#c9bce8', accessory: 'none',
          name: peer.name || '방문객', scale: 1.02,
        });
        mascot.root.add(nameSprite((peer.name || '방문객').slice(0, 12), '#ffe9f0'));
        const bubble = bubbleSprite(peer.bubble || '');
        bubble.visible = false;
        mascot.root.position.set(peer.x || 0, 0, peer.z || 2);
        mascot.root.add(bubble);
        this.peerGroup.add(mascot.root);
        entry = { id: String(peer.id), character: mascot, bubble, data: peer, target: { x: peer.x || 0, z: peer.z || 2 }, bubbleUntil: 0, floor: peer.floor || 1 };
        this.cafe.peers.set(String(peer.id), entry);
      }
      entry.data = peer;
      entry.floor = peer.floor || 1;
      entry.target.x = Number(peer.x) || entry.target.x;
      entry.target.z = Number(peer.z) || entry.target.z;
      if (peer.bubble && peer.bubbleAt && peer.bubbleAt > entry.bubbleUntil) {
        entry.bubbleUntil = peer.bubbleAt + 7000;
        entry.bubble.material.map = bubbleSprite(peer.bubble).material.map;
        entry.bubble.material.needsUpdate = true;
        entry.bubble.visible = true;
      }
    });
    Array.from(this.cafe.peers.keys()).forEach((id) => {
      if (keep.has(id)) return;
      const entry = this.cafe.peers.get(id);
      if (entry.character.root.parent) entry.character.root.parent.remove(entry.character.root);
      this.cafe.peers.delete(id);
    });
    this._placePeerGroup();
  }

  _placePeerGroup() {
    if (!this.peerGroup) return;
    this.peerGroup.position.y = floorY(this.currentFloor);
    this.peerGroup.visible = FLOOR_NUMBERS.indexOf(this.currentFloor) >= 0;
    this.cafe.peers.forEach((entry) => { entry.character.root.visible = entry.floor === this.currentFloor; });
  }

  moveAvatarTo(x, z) {
    if (!this.cafe.avatar) return false;
    if (this.cafe.avatar.mode === 'sit') this.standAvatar();
    this.cafe.avatar.pendingSeat = null;
    const floor = this.floors.get(this.currentFloor);
    if (!floor) return false;
    const path = floor.nav.findPath({ x: this.cafe.avatar.x, z: this.cafe.avatar.z }, { x, z });
    if (!path || !path.length) return false;
    this.cafe.avatar.path = path;
    this.cafe.avatar.pathIndex = 0;
    this.cafe.avatar.mode = 'walk';
    return true;
  }

  setJoystick(x, y) {
    this.cafe.joystick.x = Math.max(-1, Math.min(1, Number(x) || 0));
    this.cafe.joystick.y = Math.max(-1, Math.min(1, Number(y) || 0));
  }

  sayAvatar(text) {
    if (!this.cafe.avatarObj) return;
    const root = this.cafe.avatarObj.character.root;
    let bubble = root.getObjectByName('bubble');
    if (!bubble) {
      bubble = bubbleSprite(text);
      root.add(bubble);
    }
    bubble.material.map = bubbleSprite(text).material.map;
    bubble.material.needsUpdate = true;
    bubble.visible = true;
    this.cafe.bubbleUntil = this.clock.getElapsedTime() + 6.5;
  }

  _updateAvatar(dt, t) {
    const av = this.cafe.avatar;
    if (!av || !this.cafe.avatarObj) return;
    const floor = this.floors.get(this.currentFloor);
    if (!floor) return;
    const nav = floor.nav;
    const speed = 2.15;
    let moved = false;
    const joy = this.cafe.joystick;
    const joyActive = Math.abs(joy.x) > 0.08 || Math.abs(joy.y) > 0.08;
    if (av.mode === 'sit' && joyActive) this.standAvatar();
    const sitting = av.mode === 'sit';
    if (!sitting) {
      if (joyActive) {
      const dx = joy.x * speed * dt;
      const dz = -joy.y * speed * dt;
      if (!nav.isBlocked(av.x + dx, av.z) && this._freeOfOthers(this.currentFloor, av.x + dx, av.z, this.cafe.avatarObj, 0.42)) { av.x += dx; moved = true; }
      if (!nav.isBlocked(av.x, av.z + dz) && this._freeOfOthers(this.currentFloor, av.x, av.z + dz, this.cafe.avatarObj, 0.42)) { av.z += dz; moved = true; }
      if (moved) {
        av.yaw = lerpAngle(av.yaw, Math.atan2(dx, dz), 0.35);
        av.path = null;
        av.mode = 'walk';
        av.walkT = (av.walkT || 0) + dt;
      }
    } else if (av.path && av.path.length) {
      const target = av.path[av.pathIndex];
      if (!target) { av.path = null; av.mode = 'idle'; }
      else {
        const ddx = target.x - av.x;
        const ddz = target.z - av.z;
        const dist = Math.hypot(ddx, ddz);
        if (dist < 0.06) {
          av.pathIndex += 1;
          if (av.pathIndex >= av.path.length) { av.path = null; av.mode = 'idle'; }
        } else {
          const step = Math.min(dist, speed * dt);
          const nx = av.x + (ddx / dist) * step;
          const nz = av.z + (ddz / dist) * step;
          let mx = nx;
          let mz = nz;
          if (nav.isBlocked(nx, nz) || !this._freeOfOthers(this.currentFloor, nx, nz, this.cafe.avatarObj, 0.4)) {
            // 막히면 벽을 따라 옆으로 미끄러지듯 이동합니다
            const slideX = av.x + Math.sign(ddx || 1) * step;
            const slideZ = av.z + Math.sign(ddz || 1) * step;
            if (!nav.isBlocked(slideX, av.z) && this._freeOfOthers(this.currentFloor, slideX, av.z, this.cafe.avatarObj, 0.4)) {
              mx = slideX; mz = av.z;
            } else if (!nav.isBlocked(av.x, slideZ) && this._freeOfOthers(this.currentFloor, av.x, slideZ, this.cafe.avatarObj, 0.4)) {
              mx = av.x; mz = slideZ;
            } else {
              mx = null; mz = null;
            }
          }
          if (mx !== null) {
            av.x = mx;
            av.z = mz;
            av.yaw = lerpAngle(av.yaw, Math.atan2(ddx, ddz), 0.3);
            av.mode = 'walk';
            av.walkT = (av.walkT || 0) + dt;
            moved = true;
            av.blockedT = 0;
          } else {
            av.blockedT = (av.blockedT || 0) + dt;
            if (av.blockedT > 1.0 && av.path) {
              // 막힌 채 오래 서 있으면 목표까지 다시 길을 찾습니다
              const goal = av.path[av.path.length - 1];
              const path = nav.findPath({ x: av.x, z: av.z }, goal);
              av.path = path && path.length ? path : null;
              av.pathIndex = 0;
              av.blockedT = 0;
            }
          }
        }
      }
    } else {
      av.mode = 'idle';
    }
    }
    // 걸어가던 자리에 도착하면 앉습니다
    if (av.mode !== 'sit' && av.pendingSeat && !av.path) {
      const seat = av.pendingSeat;
      if (Math.hypot(av.x - seat.x, av.z - seat.z) < 1.0) this._sitDown(seat);
      else av.pendingSeat = null;
    }
    const ch = this.cafe.avatarObj.character;
    if (av.mode === 'sit') {
      const breathe = Math.sin(t * 2.0) * 0.008;
      ch.root.position.set(av.x, 0.2 + breathe, av.z);
      ch.root.rotation.y = av.yaw;
      ch.bodyGroup.position.y = -0.03 + breathe;
      ch.footL.position.z = 0.24;
      ch.footR.position.z = 0.24;
      ch.armL.rotation.x = -0.5;
      ch.head.rotation.y = Math.sin(t * 0.5) * 0.16;
      ch.head.rotation.x = 0.02;
      if (av.hasCup) {
        if (!av.sipUntil && t > (av.nextSip || 0)) {
          av.sipUntil = t + 1.1;
          av.nextSip = t + 5.5 + Math.random() * 4;
        }
        const sipping = av.sipUntil && t < av.sipUntil;
        ch.armR.rotation.x = sipping ? -1.55 : -0.95;
        ch.head.rotation.x = sipping ? -0.05 : 0.02;
      } else {
        ch.armR.rotation.x = -0.4;
      }
    } else {
      const root = ch.root;
      root.position.set(av.x, av.mode === 'walk' ? Math.abs(Math.sin((av.walkT || 0) * 9)) * 0.05 : 0, av.z);
      root.rotation.y = av.yaw;
      const walking = av.mode === 'walk';
      ch.armL.rotation.x = walking ? Math.sin((av.walkT || 0) * 9) * 0.55 : Math.sin(t * 1.6) * 0.06;
      if (av.hasCup && !walking) {
        if (!av.sipUntil && t > (av.nextSip || 0)) {
          av.sipUntil = t + 1.1;
          av.nextSip = t + 5.5 + Math.random() * 4;
        }
        ch.armR.rotation.x = av.sipUntil && t < av.sipUntil ? -1.5 : -0.85;
      } else {
        ch.armR.rotation.x = walking ? -Math.sin((av.walkT || 0) * 9) * 0.55 : -Math.sin(t * 1.6) * 0.06;
      }
      ch.bodyGroup.position.y = walking ? 0 : Math.sin(t * 2.2) * 0.012;
      ch.footL.position.z = 0.11 * (ch.scale || 1);
      ch.footR.position.z = 0.11 * (ch.scale || 1);
    }
    const root = ch.root;
    if (this.cafe.bubbleUntil && t > this.cafe.bubbleUntil) {
      const bubble = root.getObjectByName('bubble');
      if (bubble) bubble.visible = false;
      this.cafe.bubbleUntil = 0;
    }
    if (moved && (!this.cafe.lastEmit || t - this.cafe.lastEmit > 0.12)) {
      this.cafe.lastEmit = t;
      this.onAvatarMove({ x: av.x, z: av.z, floor: this.currentFloor });
    }
  }

  /* ── 반짝이 · 떠오르는 이모지 · 고양이 · 왕관 · 별 배지 ─────── */

  sparkleBurst(x, y, z, color = '#ffe08a', count = 12) {
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.028 + Math.random() * 0.02, 0),
        clay(color, { emissive: color, emissiveIntensity: 1.1, roughness: 0.4 })
      );
      mesh.position.set(x + (Math.random() - 0.5) * 0.24, y + (Math.random() - 0.5) * 0.2, z + (Math.random() - 0.5) * 0.24);
      this.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      this._sparkles.push({
        mesh,
        vx: Math.cos(a) * (0.5 + Math.random() * 0.7),
        vy: 0.55 + Math.random() * 0.9,
        vz: Math.sin(a) * (0.5 + Math.random() * 0.7),
        life: 0,
        max: 0.8 + Math.random() * 0.5,
        spin: Math.random() * 6,
      });
    }
  }

  _updateExtras(dt, t) {
    // 떠오르며 사라지는 이모지
    for (let i = this._floaters.length - 1; i >= 0; i -= 1) {
      const f = this._floaters[i];
      f.life += dt;
      const k = f.life / f.max;
      if (k >= 1) {
        if (f.sprite.parent) f.sprite.parent.remove(f.sprite);
        if (f.sprite.material) f.sprite.material.dispose();
        this._floaters.splice(i, 1);
        continue;
      }
      f.sprite.position.y = f.baseY + f.drift * k * 1.4;
      f.sprite.material.opacity = k < 0.15 ? k / 0.15 : Math.max(0, 1 - Math.max(0, (k - 0.55) / 0.45));
      const s = 0.46 * (1 + k * 0.25);
      f.sprite.scale.set(s, s, 1);
    }
    // 반짝이
    for (let i = this._sparkles.length - 1; i >= 0; i -= 1) {
      const sp = this._sparkles[i];
      sp.life += dt;
      const k = sp.life / sp.max;
      if (k >= 1) {
        if (sp.mesh.parent) sp.mesh.parent.remove(sp.mesh);
        if (sp.mesh.material) sp.mesh.material.dispose();
        this._sparkles.splice(i, 1);
        continue;
      }
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      sp.vy -= 2.2 * dt;
      sp.mesh.rotation.y += sp.spin * dt;
      sp.mesh.rotation.x += sp.spin * 0.6 * dt;
      const sc = Math.max(0.01, 1 - k);
      sp.mesh.scale.setScalar(sc);
    }
    // 낮잠 고양이
    const cat = this.cafe.cat;
    if (cat) {
      const tail = cat.getObjectByName('catTail');
      if (tail) tail.rotation.y = Math.sin(t * 1.7) * 0.22;
      if (cat.userData.hopUntil && t < cat.userData.hopUntil) {
        const k = (t - (cat.userData.hopStart || t)) / 1.6;
        cat.position.y = Math.abs(Math.sin(Math.min(1, k) * Math.PI * 1.5)) * 0.16 * (1 - Math.min(1, k));
        cat.rotation.z = Math.sin(t * 9) * 0.04;
      } else {
        cat.position.y = 0;
        cat.rotation.z = 0;
      }
      const b = cat.getObjectByName('catBubble');
      if (b) b.visible = this.cafe.catBubbleUntil > t;
    }
    // 왕관
    if (this.cafe.avatarObj) {
      const crown = this.cafe.avatarObj.character.root.getObjectByName('goldCrown');
      if (crown && crown.visible) {
        crown.rotation.y = t * 1.8;
        crown.position.y = 0.95 + Math.sin(t * 3) * 0.012;
        if (this.cafe.crownUntil && t > this.cafe.crownUntil) crown.visible = false;
      }
    }
    // 인기 자료 금빛 별 배지
    const floor8 = this.floors.get(8);
    if (floor8 && floor8.group.visible) {
      this.library.slots.forEach((slot) => {
        if (!slot.star || !slot.star.visible) return;
        const p = 0.3 * (1 + Math.sin(t * 3 + slot.index) * 0.09);
        slot.star.scale.set(p, p, 1);
        slot.star.rotation.y = Math.sin(t * 1.5 + slot.index) * 0.25;
      });
    }
    // 인사 말풍선 숨기기
    this.floors.forEach((fl) => fl.characters.forEach((o) => {
      if (o.greetUntil && t > o.greetUntil) {
        o.greetUntil = 0;
        const b = o.character.root.getObjectByName('greetBubble');
        if (b) b.visible = false;
      }
    }));
  }

  _updatePeers(dt) {
    this.cafe.peers.forEach((entry) => {
      const root = entry.character.root;
      if (!root.visible) return;
      root.position.x += (entry.target.x - root.position.x) * Math.min(1, dt * 7);
      root.position.z += (entry.target.z - root.position.z) * Math.min(1, dt * 7);
      const dx = entry.target.x - root.position.x;
      const dz = entry.target.z - root.position.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.02) root.rotation.y = lerpAngle(root.rotation.y, Math.atan2(dx, dz), 0.2);
      const bubble = entry.bubble;
      const t = this.clock.getElapsedTime();
      if (bubble) bubble.visible = entry.bubbleUntil > t * 1000;
    });
  }

  /* ── 층 이동 ────────────────────────────────────────────── */

  setFloor(n, opts = {}) {
    const id = Number(n);
    if (!this.floors.has(id)) return;
    if (this.cafe.avatar && this.cafe.avatar.mode === 'sit') this.standAvatar();
    const prev = this.currentFloor;
    this.floors.forEach((floor, key) => { floor.group.visible = key === id; });
    this.currentFloor = id;
    const targetY = floorY(id) + 1.30;
    if (opts.instant || prev === id) {
      this._target.y = targetY;
      this._transition = null;
    } else {
      this._transition = { from: this._target.y, to: targetY, start: Date.now(), dur: 500 };
    }
    this._placeAvatarGroup();
    this._placePeerGroup();
    if (this.cafe.avatar) {
      // 새 층의 카페/라운지 입구로 아바타를 옮깁니다
      const spawn = this.cafe.rooms[id];
      if (spawn) {
        const floor = this.floors.get(id);
        const free = floor.nav.nearestFree(spawn.x, spawn.z, 2.2) || spawn;
        this.cafe.avatar.x = free.x;
        this.cafe.avatar.z = free.z;
        this.cafe.avatar.yaw = spawn.yaw;
        this.cafe.avatar.path = null;
        const root = this.cafe.avatarObj.character.root;
        root.position.set(free.x, 0, free.z);
        root.rotation.y = spawn.yaw;
      }
    }
    this.selectedRing && (this.selectedRing.visible = !!this._ringTarget && this.currentFloor === 2);
    this._updateFrustum();
  }

  getFloor() { return this.currentFloor; }

  /* ── 카메라 ─────────────────────────────────────────────── */

  _updateCamera(dt) {
    if (this._transition) {
      const k = Math.min(1, (Date.now() - this._transition.start) / this._transition.dur);
      const eased = 1 - Math.pow(1 - k, 3);
      this._target.y = this._transition.from + (this._transition.to - this._transition.from) * eased;
      if (k >= 1) {
        this._target.y = this._transition.to;
        this._transition = null;
      }
    }
    const dir = new THREE.Vector3(
      Math.sin(this.azimuth) * Math.cos(this.elevation),
      Math.sin(this.elevation),
      Math.cos(this.azimuth) * Math.cos(this.elevation)
    );
    this.camera.position.copy(this._target).addScaledVector(dir, 26);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this._target);
    this.camera.updateMatrixWorld();
    // 층 이동 애니메이션 중에는 화면에 맞춰 계속 다시 계산합니다
    if (this._transition) this._updateFrustum();
  }

  _updateFrustum() {
    const aspect = Math.max(0.2, this.width / Math.max(1, this.height));
    const baseY = floorY(this.currentFloor);
    const anchor = new THREE.Vector3(0, baseY + 1.30, 0.1);
    const cam = this.camera;
    cam.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    let maxR = 0.1;
    let maxU = 0.1;
    let minU = -0.1;
    for (let i = 0; i < 8; i += 1) {
      const p = new THREE.Vector3(
        (i & 1 ? HALF_W + 0.5 : -HALF_W - 0.5),
        baseY + (i & 2 ? ROOM.wall + 0.25 : -0.5),
        (i & 4 ? HALF_D + 0.55 : -HALF_D - 0.55)
      ).sub(anchor);
      maxR = Math.max(maxR, Math.abs(p.dot(right)));
      const u = p.dot(up);
      maxU = Math.max(maxU, u);
      minU = Math.min(minU, u);
    }
    const midU = (maxU + minU) / 2;
    let halfH = Math.max((maxU - minU) / 2, ((maxR * 2) / 2) / aspect) * 1.03;
    let halfW = halfH * aspect;
    halfH *= this.zoom;
    halfW *= this.zoom;
    cam.left = -halfW;
    cam.right = halfW;
    cam.top = midU * this.zoom + halfH;
    cam.bottom = midU * this.zoom - halfH;
    cam.updateProjectionMatrix();
  }

  resize() {
    const rect = this.container && this.container.getBoundingClientRect ? this.container.getBoundingClientRect() : null;
    // 채팅 크게 보기에서 3D 패널이 숨겨졌을 때(0 크기)는 마지막 크기를 그대로 둡니다
    if (rect && (rect.width < 2 || rect.height < 2)) return;
    const w = Math.max(320, Math.round(rect && rect.width ? rect.width : (this.container.clientWidth || 900)));
    const h = Math.max(220, Math.round(rect && rect.height ? rect.height : (this.container.clientHeight || 520)));
    this.width = w;
    this.height = h;
    if (this.renderer) this.renderer.setSize(w, h);
    if (this.camera) {
      const aspect = w / h;
      this.camera.left = -aspect * 5;
      this.camera.right = aspect * 5;
      this.camera.top = 5;
      this.camera.bottom = -5;
    }
    this._updateCamera(0);
    this._updateFrustum();
  }

  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height,
      visible: v.z > -1 && v.z < 1,
    };
  }

  /* ── 상호작용 ───────────────────────────────────────────── */

  _watchSize() {
    if (!this.container || typeof ResizeObserver === 'undefined') return;
    try {
      this._sizeObserver = new ResizeObserver(() => {
        const rect = this.container.getBoundingClientRect ? this.container.getBoundingClientRect() : null;
        if (!rect || !rect.width || !rect.height) return;
        if (Math.abs(rect.width - this.width) > 2 || Math.abs(rect.height - this.height) > 2) this.resize();
      });
      this._sizeObserver.observe(this.container);
    } catch (err) {
      this._sizeObserver = null;
    }
  }

  _bindEvents() {
    const canvas = this.canvas;
    if (!canvas || !canvas.addEventListener) return;
    this._raycaster = new THREE.Raycaster();
    this._pointer = { x: 0, y: 0 };
    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (event) => {
      dragging = true;
      moved = false;
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const onMove = (event) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      lastX = event.clientX;
      lastY = event.clientY;
      if (moved) {
        this.azimuth = clamp(this.azimuth - dx * 0.005, -0.9, 1.5);
        this.elevation = clamp(this.elevation + dy * 0.003, 0.22, 1.05);
        this._updateCamera(0);
        this._updateFrustum();
      }
    };
    const onUp = (event) => {
      if (!dragging) return;
      dragging = false;
      if (!moved) this._pick(event.clientX, event.clientY);
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.zoom = clamp(this.zoom + (event.deltaY > 0 ? 0.06 : -0.06), 0.72, 1.7);
      this._updateFrustum();
    }, { passive: false });
    this._unbind = () => {
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }

  _pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this._pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._pointer, this.camera);
    const targets = this.pickables.filter((mesh) => {
      let visible = true;
      let node = mesh;
      while (node) {
        if (node.visible === false) { visible = false; break; }
        node = node.parent;
      }
      return visible;
    });
    const hits = this._raycaster.intersectObjects(targets, false);
    if (!hits.length) return null;
    const hit = hits[0].object;
    if (hit.userData.residentId) {
      this.greetAssistant(this.residents.get(hit.userData.residentId));
      if (this.onResident) this.onResident(hit.userData.residentName || '');
      return hit;
    }
    if (hit.userData.assistantId) {
      this.greetAssistant(hit.userData.assistantId);
      this.onSelect(hit.userData.assistantId);
      return hit;
    }
    if (hit.userData.residentName) {
      this.greetAssistant(hit.userData.residentName);
      return hit;
    }
    if (hit.userData.seatId) {
      this.seatAvatar(hit.userData.seatId);
      return hit;
    }
    if (hit.userData.serveCoffee) {
      this.serveCoffee();
      return hit;
    }
    if (hit.userData.catNap) {
      this.petCat();
      return hit;
    }
    if (hit.userData.cafeQuiz) {
      if (this.onCafeAction) this.onCafeAction({ type: 'quiz' });
      return hit;
    }
    if (hit.userData.avatarMirror) {
      if (this.onCafeAction) this.onCafeAction({ type: 'mirror' });
      return hit;
    }
    if (hit.userData.hiddenId) {
      const found = (this.cafe.hidden || []).find((h) => h.id === hit.userData.hiddenId && h.floor === this.currentFloor);
      if (found) {
        const p = hit.getWorldPosition(new THREE.Vector3());
        this.sparkleBurst(p.x, p.y + 0.15, p.z, '#ffe08a', 16);
        this._floaters.push({ sprite: this._emojiSpriteAt(found.emoji || '✨', p.x, p.y + 0.5, p.z, this.scene), life: 0, max: 2.0, baseY: p.y + 0.5, drift: 0.45, world: true });
        if (this.onCafeAction) this.onCafeAction({ type: 'hidden', id: found.id, label: found.label, emoji: found.emoji });
      }
      return hit;
    }
    if (hit.userData.mealBoard) {
      this.onMeal();
      return hit;
    }
    if (hit.userData.cafePanel) {
      this.onCafePanel(hit.userData.cafePanel);
      return hit;
    }
    if (hit.userData.meetingRequest) {
      this.onMeetingRequest();
      return hit;
    }
    if (hit.userData.librarySlot !== undefined) {
      const slot = this.library.slots[hit.userData.librarySlot];
      if (slot && slot.item) this.onLibraryItem(slot.item);
      else this.onLibraryItem(null);
      return hit;
    }
    if (hit.userData.cafeFloor && this.cafe.avatar) {
      const point = hits[0].point;
      const localZ = point.z - this.floors.get(this.currentFloor).group.position.z;
      const localX = point.x - this.floors.get(this.currentFloor).group.position.x;
      this.moveAvatarTo(localX, localZ);
      return hit;
    }
    return hit;
  }

  /* ── 프레임 ─────────────────────────────────────────────── */

  _startLoop() {
    this._tick = (time) => {
      const t = this.clock.getElapsedTime();
      const dt = Math.min(0.06, Math.max(0.001, t - this._lastElapsed || 0.016));
      this._lastElapsed = t;
      this._updateCamera(dt);
      const floor = this.floors.get(this.currentFloor);
      if (floor) {
        floor.characters.forEach((obj) => this._updateRoutine(obj, dt, t, floor));
        floor.characters.forEach((obj) => this._animateCharacter(obj.character, obj, t));
      }
      this._updateAvatar(dt, t);
      this._updateExtras(dt, t);
      this._updateElevator(dt);
      this._updatePeers(dt);
      this._separateCrowd();
      if (this.selectedRing && this.selectedRing.visible && this._ringTarget) {
        const r = this._ringTarget.routine;
        this.selectedRing.position.set(r.x, 0.03, r.z);
        this.selectedRing.rotation.z = t * 0.6;
      }
      if (t - this._lastProjectAt > 0.1) {
        this._lastProjectAt = t;
        this._reportProjections();
      }
      // 숨겨진 동안(채팅 크게)에는 GPU로 그리지 않습니다 — 모바일 발열·배터리 절약
      const hidden = !this.canvas || !this.canvas.isConnected || this.canvas.offsetParent === null;
      if (this.renderer && !hidden) this.renderer.render(this.scene, this.camera);
      if (this.focus.active && this.focus.until && Date.now() > this.focus.until) {
        this.setFocusMode({ active: false });
        this.onFocusEnd({ active: false });
      }
    };
    if (this.renderer && this.renderer.setAnimationLoop) this.renderer.setAnimationLoop(this._tick);
  }

  _reportProjections() {
    if (!this.onProject) return;
    // 엘리베이터 이동 중에는 층이 가려져 있으니 말풍선 좌표도 보내지 않습니다
    if (this._elevatorRide) { this.onProject([]); return; }
    const floor = this.floors.get(this.currentFloor);
    if (!floor) return;
    const points = [];
    floor.characters.forEach((obj) => {
      if (!obj.assistant || obj.resident) return;
      const r = obj.routine;
      const p = this.project(r.x, r.seated ? 1.16 : 0.9, r.z);
      points.push({ id: String(obj.assistant.id), x: p.x, y: p.y, visible: p.visible });
    });
    this.onProject(points);
  }

  _animateCharacter(c, obj, t) {
    if (!c) return;
    const status = obj.routine.status || '대기';
    const anim = STATUS_ANIM[status] || 'idle';
    const r = obj.routine;
    const walking = r.mode === 'walk' || r.mode === 'return';
    if (walking) {
      const swing = Math.sin(t * 7 + r.phase) * 0.5;
      c.armL.rotation.x = swing;
      c.armR.rotation.x = -swing;
      c.root.position.y = Math.abs(Math.sin(t * 7 + r.phase)) * 0.05;
      c.head.rotation.y = Math.sin(t * 2 + r.phase) * 0.1;
    } else {
      c.root.position.y = r.seated ? 0.4 : 0;
      if (r.mode === 'sleep') {
        c.head.rotation.x = 0.35;
        c.head.rotation.y = Math.sin(t * 0.7) * 0.06;
        c.armL.rotation.x = 0.2;
        c.armR.rotation.x = 0.2;
        c.zBubble.visible = true;
        c.sparkles.visible = false;
      } else if (anim === 'work') {
        c.armL.rotation.x = -0.5 + Math.sin(t * 8.5 + r.phase) * 0.22;
        c.armR.rotation.x = -0.5 + Math.sin(t * 8.5 + r.phase + 1.7) * 0.22;
        c.head.rotation.x = 0.08;
        c.head.rotation.y = Math.sin(t * 0.7) * 0.06;
        c.zBubble.visible = false;
        c.sparkles.visible = false;
      } else if (anim === 'review') {
        c.armL.rotation.x = -1.28;
        c.armR.rotation.x = -1.24;
        c.head.rotation.y = Math.sin(t * 0.9) * 0.36;
        c.head.rotation.x = -0.05;
        c.zBubble.visible = false;
        c.sparkles.visible = false;
      } else if (anim === 'done') {
        c.armL.rotation.x = -2.1 + Math.sin(t * 3) * 0.2;
        c.armR.rotation.x = -2.1 + Math.sin(t * 3 + 1) * 0.2;
        c.root.position.y = (r.seated ? 0.4 : 0) + Math.abs(Math.sin(t * 4)) * 0.05;
        c.sparkles.visible = true;
        c.sparkles.rotation.y = t * 1.4;
        c.zBubble.visible = false;
      } else {
        c.armL.rotation.x = Math.sin(t * 1.5 + r.phase) * 0.1;
        c.armR.rotation.x = -Math.sin(t * 1.5 + r.phase) * 0.1;
        c.head.rotation.y = Math.sin(t * 0.42 + r.phase) * 0.28;
        c.head.rotation.x = Math.sin(t * 0.5) * 0.05;
        c.zBubble.visible = false;
        c.sparkles.visible = false;
      }
    }
    c.bodyGroup.scale.setScalar(1 + Math.sin(t * 2 + r.phase) * 0.012);
    if (obj.greetUntil && t < obj.greetUntil) {
      c.root.position.y += Math.abs(Math.sin(t * 7)) * 0.09;
      c.head.rotation.x = -0.1 + Math.sin(t * 6) * 0.09;
      c.armR.rotation.x = -1.7 + Math.sin(t * 8) * 0.25;
      const greetBubble = c.root.getObjectByName('greetBubble');
      if (greetBubble) greetBubble.visible = true;
    }
    c.eyes.forEach((eye, i) => {
      const blink = (Math.sin(t * 1.7 + r.phase + i * 0.2) > 0.985) ? 0.12 : 1;
      eye.scale.y = 1.12 * blink;
    });
    if (obj.pulseUntil && t < obj.pulseUntil) {
      c.root.scale.setScalar(1 + Math.sin(t * 22) * 0.04);
    } else if (c.root.scale.x !== 1) {
      c.root.scale.setScalar(1);
    }
  }

  _isBusy(obj) {
    const status = obj && obj.routine ? obj.routine.status : null;
    return status === '진행 중' || status === '검토 대기';
  }

  _updateRoutine(obj, dt, t, floor) {
    const r = obj.routine;
    if (obj.visiting && t > obj.visiting.until) {
      this._returnFromVisit(obj, false);
      return;
    }
    if (obj.kind === 'npc') {
      obj.character.root.position.set(r.x, r.seated ? 0.4 : 0, r.z);
      obj.character.root.rotation.y = r.yaw;
      const npc = obj.npc;
      if (npc.mutters.length && t > npc.nextMutter) {
        const line = npc.mutters[Math.floor(this._rng() * npc.mutters.length)];
        npc.bubble.material.map = bubbleSprite(line).material.map;
        npc.bubble.material.needsUpdate = true;
        npc.bubble.visible = true;
        npc.hideAt = t + 4.5;
        npc.nextMutter = t + 16 + this._rng() * 22;
      }
      if (npc.hideAt && t > npc.hideAt) {
        npc.bubble.visible = false;
        npc.hideAt = 0;
      }
      return;
    }
    const focusOn = this.focus.active && obj.kind === 'staff';
    const locked = this._isBusy(obj) || focusOn;
    if (locked && r.mode !== 'desk' && r.mode !== 'sleep' && r.mode !== 'return') {
      this._walkHome(obj, floor);
    }
    if (r.mode === 'sleep' && locked) {
      r.mode = 'desk';
      r.seated = true;
      r.x = r.home.x;
      r.z = r.home.z;
      r.yaw = r.home.yaw;
    }
    if (r.path && r.path.length) {
      const target = r.path[r.pathIndex];
      if (!target) {
        r.path = null;
      } else {
        const dx = target.x - r.x;
        const dz = target.z - r.z;
        const dist = Math.hypot(dx, dz);
        const speed = r.mode === 'return' ? 1.5 : 0.92;
        if (dist < 0.05) {
          r.pathIndex += 1;
          if (r.pathIndex >= r.path.length) {
            r.path = null;
            r.x = target.x;
            r.z = target.z;
            if (r.mode === 'return') {
              r.mode = 'desk';
              r.seated = true;
              r.yaw = r.home.yaw;
              r.timer = 24 + this._rng() * 30;
            } else {
              r.mode = r.spot ? r.spot.kind : 'idle';
              r.seated = false;
              r.timer = 8 + this._rng() * 12;
            }
          }
        } else {
          const step = Math.min(dist, speed * dt);
          const nx = r.x + (dx / dist) * step;
          const nz = r.z + (dz / dist) * step;
          if (!floor.nav.isBlocked(nx, nz) && this._freeOfOthers(floor.id, nx, nz, obj)) {
            r.x = nx;
            r.z = nz;
            r.yaw = lerpAngle(r.yaw, Math.atan2(dx, dz), 0.25);
            r.blockedT = 0;
          } else {
            // 사람이 앞을 막으면 잠깐 서고, 1.2초 넘게 막히면 옆으로 돌아갑니다 (교착 방지)
            r.blockedT = (r.blockedT || 0) + dt;
            if (r.blockedT > 1.2) {
              this._sidestep(obj, floor, dx, dz);
              r.blockedT = 0;
            }
          }
        }
      }
    } else if (r.mode === 'desk' && !locked) {
      r.timer -= dt;
      if (r.timer <= 0) this._decideRoutine(obj, floor);
    } else if (r.mode === 'sleep') {
      r.timer -= dt;
      if (r.timer <= 0) this._wakeUp(obj);
    } else if (r.mode !== 'desk' && r.mode !== 'walk' && r.mode !== 'return') {
      r.timer -= dt;
      if (r.timer <= 0) this._walkHome(obj, floor);
    }
    if (obj.character) {
      obj.character.root.position.x = r.x;
      obj.character.root.position.z = r.z;
      obj.character.root.rotation.y = r.yaw;
    }
  }

  /** 비서가 통유리 엘리베이터를 타고 다른 층으로 (휴식·회의·보고) */
  _visitFloor(obj, targetId, duration) {
    if (!obj || obj.kind !== 'staff') return false;
    if (targetId === obj.floorId) return false;
    const from = this.floors.get(obj.floorId);
    const to = this.floors.get(targetId);
    if (!from || !to) return false;
    this._detachFromFloor(obj, from);
    to.characters.push(obj);
    if (obj.hit) to.pickables.push(obj.hit);
    to.group.add(obj.character.root);
    const spawn = this.cafe.rooms[targetId] || { x: 0, z: 0, yaw: 0 };
    const spots = to.spots.filter((sp) => sp.kind !== 'desk');
    const spot = spots.length ? spots[Math.floor(this._rng() * spots.length)] : { x: spawn.x + 1, z: spawn.z, yaw: 0 };
    const free = to.nav.nearestFree(spot.x + 0.3, spot.z + 0.3, 1.6) || spot;
    const path = to.nav.findPath({ x: spawn.x, z: spawn.z }, { x: free.x, z: free.z });
    obj.floorId = targetId;
    obj.visiting = { until: this.clock.getElapsedTime() + duration };
    const r = obj.routine;
    r.mode = 'walk';
    r.seated = false;
    r.x = spawn.x;
    r.z = spawn.z;
    r.yaw = spawn.yaw;
    r.spot = spot;
    r.path = path && path.length ? path : null;
    r.pathIndex = 0;
    r.blockedT = 0;
    return true;
  }

  _detachFromFloor(obj, floor) {
    if (!floor) return;
    const ci = floor.characters.indexOf(obj);
    if (ci >= 0) floor.characters.splice(ci, 1);
    if (obj.hit) {
      const pi = floor.pickables.indexOf(obj.hit);
      if (pi >= 0) floor.pickables.splice(pi, 1);
    }
  }

  _returnFromVisit(obj, instant) {
    const from = this.floors.get(obj.floorId);
    const to = this.floors.get(2);
    if (from && to && from !== to) {
      this._detachFromFloor(obj, from);
      to.characters.push(obj);
      if (obj.hit) to.pickables.push(obj.hit);
      to.group.add(obj.character.root);
    }
    obj.floorId = 2;
    obj.visiting = null;
    const r = obj.routine;
    const spawn = this.cafe.rooms[2];
    r.x = spawn.x;
    r.z = spawn.z;
    r.blockedT = 0;
    if (instant) {
      r.mode = 'desk';
      r.seated = true;
      r.x = r.home.x;
      r.z = r.home.z;
      r.yaw = r.home.yaw;
      return;
    }
    const path = to ? to.nav.findPath({ x: spawn.x, z: spawn.z }, r.home) : null;
    r.mode = 'return';
    r.seated = false;
    r.path = path && path.length ? path : null;
    r.pathIndex = 0;
  }

  _decideRoutine(obj, floor) {
    const r = obj.routine;
    // 2F 상주 비서는 책상을 비우지 않습니다 (2F가 비어 보이지 않도록)
    if (obj.resident) { r.timer = 1e9; return; }
    r.timer = (obj.kind === 'staff' ? 36 : 20) + this._rng() * (obj.kind === 'staff' ? 46 : 30);
    if (obj.kind === 'staff' && !obj.visiting && !this.focus.active && obj.floorId === 2 && this._rng() < 0.12 && this._awayStaffCount() < 1) {
      const status = r.status;
      const choices = status === '검토 대기' ? [7, 7, 6]
        : (status === '완료' ? [7, 1, 6, 1]
          : [1, 1, 6, 3, 4, 5]);
      const target = choices[Math.floor(this._rng() * choices.length)];
      if (target && target !== 2 && this._visitFloor(obj, target, 12 + this._rng() * 8)) return;
    }
    if (obj.floorId !== 2 && !obj.visiting) return;
    const spots = floor.spots.filter((s) => s.kind !== 'desk');
    if (!spots.length) return;
    const focusOn = this.focus.active;
    const locked = this._isBusy(obj) || focusOn;
    if (locked) return;
    // 가끔 휴게실에서 낮잠
    const restSpots = spots.filter((s) => s.kind === 'rest');
    if (obj.kind === 'staff' && restSpots.length && r.napCooldown <= 0 && this._rng() < 0.25) {
      const spot = restSpots[Math.floor(this._rng() * restSpots.length)];
      const path = floor.nav.findPath({ x: r.x, z: r.z }, { x: spot.x + 0.4, z: spot.z });
      if (path && path.length) {
        r.spot = Object.assign({}, spot, { kind: 'sleep' });
        r.path = path;
        r.pathIndex = 0;
        r.mode = 'walk';
        r.seated = false;
        r.napCooldown = 90 + this._rng() * 90;
        return;
      }
    }
    const target = spots[Math.floor(this._rng() * spots.length)];
    const path = floor.nav.findPath({ x: r.x, z: r.z }, { x: target.x + 0.3, z: target.z + 0.3 });
    if (path && path.length) {
      r.spot = target;
      r.path = path;
      r.pathIndex = 0;
      r.mode = 'walk';
      r.seated = false;
    }
  }

  /** 2F를 비운 비서 수 (한 번에 한 명만 다른 층에 다녀옵니다) */
  _awayStaffCount() {
    let count = 0;
    this.objects.forEach((obj) => { if (obj.floorId !== 2) count += 1; });
    return count;
  }

  /** 다른 캐릭터(아바타 포함)의 몸과 겹치지 않는지 */
  _freeOfOthers(floorId, x, z, self, radius = 0.46) {
    const floor = this.floors.get(floorId);
    if (!floor) return true;
    for (let i = 0; i < floor.characters.length; i += 1) {
      const obj = floor.characters[i];
      if (obj === self) continue;
      // 방문객 아바타는 손님 NPC 곁을 지나갈 수 있어요(길이 막혀 멈추지 않도록).
      if (self && self.kind === 'avatar' && obj.kind === 'npc') continue;
      const r = obj.routine;
      if (Math.hypot(r.x - x, r.z - z) < radius) return false;
    }
    if (this.cafe.avatar && self !== this.cafe.avatarObj && floorId === this.currentFloor) {
      const av = this.cafe.avatar;
      if (Math.hypot(av.x - x, av.z - z) < radius) return false;
    }
    return true;
  }

  /** 막혔을 때 옆으로 비켜 새 길을 찾습니다 */
  _sidestep(obj, floor, dx, dz) {
    const r = obj.routine;
    const len = Math.hypot(dx, dz) || 1;
    const perpX = -dz / len;
    const perpZ = dx / len;
    const dirs = [1, -1];
    for (let i = 0; i < dirs.length; i += 1) {
      const tx = r.x + perpX * 0.9 * dirs[i];
      const tz = r.z + perpZ * 0.9 * dirs[i];
      if (this._freeOfOthers(floor.id, tx, tz, obj, 0.4)) {
        const path = floor.nav.findPath({ x: r.x, z: r.z }, { x: tx, z: tz });
        if (path && path.length) {
          r.path = path.concat(r.path ? r.path.slice(r.pathIndex) : []);
          r.pathIndex = 0;
          return true;
        }
      }
    }
    return false;
  }

  /** 서로 몸이 겹치면 살짝 밀어냅니다 (앉은 사람은 그대로) */
  _separateCrowd() {
    const floor = this.floors.get(this.currentFloor);
    if (!floor) return;
    const list = floor.characters.filter((o) => o.kind !== 'npc');
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i];
        const b = list[j];
        const ra = a.routine;
        const rb = b.routine;
        let dx = rb.x - ra.x;
        let dz = rb.z - ra.z;
        let d = Math.hypot(dx, dz);
        if (d > 0.4 || d === 0) continue;
        if (dx === 0 && dz === 0) { dx = 0.01; d = 0.01; }
        const push = (0.4 - d) / 2;
        const ux = dx / d;
        const uz = dz / d;
        const aFixed = ra.seated;
        const bFixed = rb.seated;
        if (!aFixed) { ra.x -= ux * push; ra.z -= uz * push; }
        if (!bFixed) { rb.x += ux * push; rb.z += uz * push; }
      }
    }
  }

  _walkHome(obj, floor) {
    const r = obj.routine;
    const path = floor.nav.findPath({ x: r.x, z: r.z }, r.home);
    if (path && path.length) {
      r.mode = 'return';
      r.path = path;
      r.pathIndex = 0;
      r.seated = false;
    } else {
      r.mode = 'desk';
      r.seated = true;
      r.x = r.home.x;
      r.z = r.home.z;
      r.yaw = r.home.yaw;
    }
  }

  _wakeUp(obj) {
    obj.routine.mode = 'desk';
    obj.routine.seated = true;
    obj.routine.x = obj.routine.home.x;
    obj.routine.z = obj.routine.home.z;
    obj.routine.yaw = obj.routine.home.yaw;
    obj.routine.timer = 20 + this._rng() * 20;
    if (obj.character) obj.character.zBubble.visible = false;
  }

  /* ── 정리 ───────────────────────────────────────────────── */

  dispose() {
    if (this.renderer && this.renderer.setAnimationLoop) this.renderer.setAnimationLoop(null);
    if (this._unbind) this._unbind();
    if (this._sizeObserver) { this._sizeObserver.disconnect(); this._sizeObserver = null; }
    this.objects.clear();
    this.residents.clear();
    this.characters.length = 0;
    this.pickables.length = 0;
    this.cafe.peers.clear();
    this.floors.clear();
    this.scene.traverse((node) => {
      if (node.geometry && node.geometry.dispose) node.geometry.dispose();
    });
    if (this.renderer) this.renderer.dispose();
    if (this.canvas && this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  }
}
