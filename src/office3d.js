/**
 * AI 비서실 · 8층 빌딩 3D 디오라마
 * ------------------------------------------------------------
 *  1F 카페(공개 · 메타버스) / 2F 피클 / 3F 뮤즈 / 4F 클로드 / 5F 지피티
 *  6F 회의실(4자 비교) / 7F 대표실(쌤작업실) / 8F 스카이라운지 자료실(공개)
 *  · 따뜻한 클레이 미니어처 디오라마 · 층마다 소회의실·휴게실·탕비실
 *  · 캐릭터는 말랑한 클레이 마스코트 · 층별 A* 이동
 *  · 1F·8F는 방문객 아바타가 걸어 다니는 메타버스 공간
 */
import * as THREE from 'three';
import { readAvatar } from './lib/avatar.js';
import {
  ROOM, HALF_W, HALF_D, C, clay, shade, woodTexture, herringboneTexture, marbleTexture, rugTexture, dashboardTexture,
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

export const FLOOR_INFO = {
  1: {
    id: 1, num: '1F', name: '카페', sub: '누구나 입장 가능 · 공개 방명록',
    eyebrow: 'CAFE · OPEN TO EVERYONE',
    desc: '프리미엄 우드 카페 · 앉기·커피·꾸미기 · 퀴즈 키오스크 · 방명록 · 자료신청방',
    public: true, wall: '#f2e6d6', slab: '#e4d3bd',
  },
  2: {
    id: 2, num: '2F', name: '피클', sub: '달붕이 & 피클 비서실',
    eyebrow: 'PICKLE · AI SECRETARY OFFICE',
    desc: '여섯 비서의 책상과 달붕이 총괄석 · 소회의실 · 휴게실 · 탕비실',
    public: false, wall: '#efe2d2', slab: '#e2d0b9',
  },
  3: {
    id: 3, num: '3F', name: '뮤즈', sub: '창작 · 기획실',
    eyebrow: 'MUSE · CREATIVE STUDIO',
    desc: '기획 보드와 무드월 · 뮤즈의 책상 · 소회의실 · 휴게실 · 탕비실',
    public: false, wall: '#f4e4e6', slab: '#e8d2d5',
  },
  4: {
    id: 4, num: '4F', name: '클로드', sub: '개발 · 분석실',
    eyebrow: 'CLAUDE · DEV & ANALYSIS',
    desc: '코드 모니터·서버랙 · Claude Code 브리지 · 소회의실 · 휴게실 · 탕비실',
    public: false, wall: '#e8e4f2', slab: '#d8d2e8',
  },
  5: {
    id: 5, num: '5F', name: '지피티', sub: 'ChatGPT · Codex 전용실',
    eyebrow: 'GPT · CODEX LAB',
    desc: '분석·자동화 모니터 · Codex 브리지 · 소회의실 · 휴게실 · 탕비실',
    public: false, wall: '#e4efe4', slab: '#d2e3d4',
  },
  6: {
    id: 6, num: '6F', name: '회의실', sub: '피클 · 뮤즈 · 클로드 · 지피티 합동',
    eyebrow: 'MEETING · FOUR MINDS, ONE CHOICE',
    desc: '4자 비교 & 채택 회의실 · 중앙 회의 테이블 · 소회의실 · 휴게실 · 탕비실',
    public: false, wall: '#efe6d8', slab: '#e0d2bd',
  },
  7: {
    id: 7, num: '7F', name: '대표실', sub: '쌤작업실 · 쌤작업실',
    eyebrow: 'CEO · TEACHER WORKROOM',
    desc: '대표 자리 · 송산초 급식 보드 · 종합 달력/결재 대기 · 소회의실 · 휴게실 · 탕비실',
    public: false, wall: '#efe0cf', slab: '#dfcab1',
  },
  8: {
    id: 8, num: '8F', name: '스카이라운지', sub: '공개 자료실 · 베스트셀러 서가',
    eyebrow: 'SKY LOUNGE · OPEN LIBRARY',
    desc: '통유리 스카이라운지 · 낮/노을/밤 · 베스트셀러 서가 · 좋아요 금빛 별',
    public: true, wall: '#eef0f4', slab: '#dcd9d1',
  },
};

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

function bubbleSprite(text) {
  const canvas = makeCanvas(512, 200);
  const ctx = canvas.getContext('2d');
  if (ctx && ctx.fillRect) {
    ctx.clearRect(0, 0, 512, 200);
    ctx.fillStyle = 'rgba(255,252,245,0.97)';
    ctx.strokeStyle = '#e2cfb7';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(30, 12);
    ctx.arcTo(500, 12, 500, 150, 30);
    ctx.arcTo(500, 150, 12, 150, 30);
    ctx.arcTo(12, 150, 12, 12, 30);
    ctx.arcTo(12, 12, 500, 12, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffbf4';
    ctx.beginPath();
    ctx.moveTo(220, 150);
    ctx.lineTo(256, 184);
    ctx.lineTo(292, 150);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4b3a2d';
    ctx.font = '800 42px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const words = String(text || '').slice(0, 44).split(' ');
    const lines = [];
    let line = '';
    words.forEach((w) => {
      if ((line + ' ' + w).trim().length > 16 && line) { lines.push(line); line = w; }
      else line = (line + ' ' + w).trim();
    });
    if (line) lines.push(line);
    lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, 256, 60 + i * 40));
  }
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(canvas), transparent: true, depthWrite: false }));
  sprite.scale.set(1.55, 0.6, 1);
  sprite.position.y = 1.14;
  sprite.name = 'bubble';
  return sprite;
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

    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();
    this._lastElapsed = 0;
    this.objects = new Map();
    this.characters = [];
    this.pickables = [];
    this.floors = new Map();
    this.currentFloor = 2;
    this.zoom = 0.92;
    this.azimuth = 0.52;
    this.elevation = 0.55;
    this.meal = null;
    this.focus = { active: false, until: null, directive: '', mode: 'work' };
    this.selectedId = null;
    this.selectedRing = null;
    this.restLit = true;
    this._staffSlots = [];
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
    this.avatarGroup = new THREE.Group();
    this.avatarGroup.name = 'avatarGroup';
    this.scene.add(this.avatarGroup);
    this.peerGroup = new THREE.Group();
    this.peerGroup.name = 'peerGroup';
    this.scene.add(this.peerGroup);
  }

  _buildFloor(id) {
    const def = FLOOR_INFO[id];
    const group = new THREE.Group();
    group.name = 'floor' + def.num;
    group.position.y = floorY(id);
    const shell = buildShell({
      name: 'shell' + def.num,
      wallColor: def.wall,
      slabColor: def.slab,
      floorTex: id === 1
        ? herringboneTexture('#bf8952', '#83522c', 1.15)
        : (id === 8 ? herringboneTexture('#a97748', '#6f4526', 0.95) : woodTexture('#c1925f', '#94653c', 8)),
      wainscot: id === 8 ? null : {
        color: id === 1 ? '#f3e9d9' : shade(def.wall, -0.03),
        trim: id === 1 ? '#c9a26a' : '#c2a175',
        height: id === 1 ? 1.02 : 0.9,
      },
      cove: id === 8 ? null : '#ffe6bb',
      rug: (id === 1 || id === 8) ? null : {
        x: -0.4, z: 0.3, w: 5.2, d: 3.4,
        tex: rugTexture(id === 3 ? '#f0dfe2' : (id === 4 || id === 5 ? '#e2e0ef' : '#e9d9c4')),
      },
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
        obj.updateWorldMatrix(true, true);
        const b = new THREE.Box3().setFromObject(obj);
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

    const lamp = new THREE.PointLight(id === 8 ? 0xffe6c4 : 0xffe3bb, id === 8 ? 0.6 : 0.7, 10, 1.6);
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
    if (backHalf) {
      this._slatPartition(ctx, { axis: 'x', at: z2, from: x1, to: x1 + 0.55, height: 0.95 });
      this._slatPartition(ctx, { axis: 'x', at: z2, from: x2 - 1.0, to: x2, height: 0.95 });
    } else {
      this._slatPartition(ctx, { axis: 'x', at: z1, from: x1, to: x1 + 0.55, height: 0.95 });
      this._slatPartition(ctx, { axis: 'x', at: z1, from: x2 - 1.0, to: x2, height: 0.95 });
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
    ctx.add(table, cx, cz + (cz < 0 ? 0.32 : -0.32), 0);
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
      const chairZ = cz + (cz < 0 ? 1.12 : -1.12);
      [-0.8, 0.8].forEach((dx, i) => {
        const chairG = loungeChair(i ? '#e7d6c4' : '#ead9c6');
        const yaw = cz < 0 ? Math.PI : 0;
        ctx.add(chairG, cx + dx, chairZ, yaw);
        ctx.block(chairG, 0.06);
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

  _desk(ctx, o) {
    const w = o.w || 1.7;
    const d = o.d || 0.8;
    const rot = o.rot || 0;
    const g = new THREE.Group();
    g.name = o.name || 'desk';
    g.add(board(w, 0.07, d, clay(o.color || C.wood, { roughness: 0.84 }), 0, 0.72, 0, 0.05));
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
    const ch = chair(o.chairColor || '#e8dccb', C.walnut);
    ctx.add(ch, seatX, seatZ, rot + Math.PI);
    return { x: seatX, z: seatZ, yaw: rot, desk: g };
  }

  _resident(ctx, o) {
    const mascot = makeMascot({
      kind: o.kind, color: o.color, accessory: o.accessory || 'none', name: o.name, scale: o.scale || 1,
    });
    const seated = o.seated !== false;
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
        if (ride.t >= 0.3) {
          const from = this.currentFloor;
          const lo = Math.min(from, ride.target);
          const hi = Math.max(from, ride.target);
          // 통유리 엘리베이터 이동 중 지나가는 층들 모두 표시
          this.floors.forEach((floor, key) => { floor.group.visible = key >= lo && key <= hi; });
          const dur = Math.max(0.45, Math.abs(ride.target - from) * 0.22);
          this._elevatorRide = { phase: 'move', t: 0, dur, from, target: ride.target, fromY: floorY(from) + 1.30, toY: floorY(ride.target) + 1.30 };
        }
      } else if (ride.phase === 'move') {
        ev.target = 0;
        const k = Math.min(1, ride.t / (ride.dur || 0.7));
        const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        this._target.y = ride.fromY + (ride.toY - ride.fromY) * eased;
        this._updateCamera(0);
        this._updateFrustum();
        if (k >= 1) {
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
    const mascot = makeMascot({ kind: o.kind, color: o.color, accessory: o.accessory || 'none', name: o.name || '', scale: o.scale || 1 });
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

    // (5) 테이블 · 비스트로 체어 (엘리베이터 앞 -5.9, 0.15 통로 확보)
    const tables = [
      { x: -4.0, z: -2.25, round: true },
      { x: -2.0, z: -1.55, round: true },
      { x: -0.35, z: 0.45, round: false },
      { x: -2.1, z: 1.25, round: true },
    ];
    tables.forEach((t, i) => {
      const table = t.round ? roundTable(0.5, 0.72, C.wood) : longTable(1.2, 1.0, C.wood);
      ctx.add(table, t.x, t.z, 0);
      ctx.block(table, 0.06);
      const count = t.round ? 3 : 4;
      for (let k = 0; k < count; k += 1) {
        const a = (k / count) * Math.PI * 2 + i;
        const sx = t.x + Math.cos(a) * (t.round ? 0.86 : 0.98);
        const sz = t.z + Math.sin(a) * (t.round ? 0.86 : 0.8);
        const yaw = Math.atan2(t.x - sx, t.z - sz);
        const ch = bistroChair(i % 2 ? '#e9d5ba' : '#f0e2cf', C.walnut);
        ctx.add(ch, sx, sz, yaw);
        ctx.spot(sx, sz, yaw, 'cafe');
        this._registerSeat(ctx, { x: sx, z: sz, yaw, type: 'chair', label: '카페 의자' });
      }
      if (i === 0) {
        const mug = mugSet(C.mint);
        mug.position.set(t.x - 0.1, 0.755, t.z);
        ctx.group.add(mug);
        ctx.group.add(ball(0.09, clay(C.rose), t.x + 0.12, 0.76, t.z - 0.06, 12));
        const mini = plant(0.28, '#8fbf87');
        mini.position.set(t.x + 0.12, 0.755, t.z + 0.1);
        ctx.group.add(mini);
      }
      this._pendant(ctx, t.x, t.z, 2.5, i % 2 ? C.amber : '#f7e2bb');
    });
    // 커뮤니티 테이블 — 대리석 상판
    const community = longTable(2.4, 0.95, C.walnut);
    ctx.add(community, 0.9, -1.35, 0);
    ctx.block(community, 0.08);
    ctx.group.add(board(2.32, 0.025, 0.88, clay('#ffffff', { map: marbleTexture(), roughness: 0.32 }), 0.9, 0.762, -1.35, 0.02));
    const vase = cyl(0.08, 0.06, 0.22, clay(C.glass, { opacity: 0.3, transparent: true, roughness: 0.08 }), 0.9, 0.88, -1.35, 12);
    ctx.group.add(vase);
    ctx.group.add(ball(0.1, clay(C.rose), 0.9, 1.0, -1.35, 10));
    [0.1, 1.7].forEach((x, i) => {
      const yaw = i === 0 ? Math.PI : 0;
      const ch = bistroChair('#e9d5ba', C.walnut);
      ctx.add(ch, x, -1.95, yaw);
      ctx.spot(x, -1.95, yaw, 'cafe');
      this._registerSeat(ctx, { x, z: -1.95, yaw, type: 'chair', label: '커뮤니티 의자' });
      const ch2 = bistroChair('#e9d5ba', C.walnut);
      ctx.add(ch2, x, -0.75, i === 0 ? 0 : Math.PI);
      this._registerSeat(ctx, { x, z: -0.75, yaw: i === 0 ? 0 : Math.PI, type: 'chair', label: '커뮤니티 의자' });
    });

    // 소회의실 · 휴게 라운지
    this._meetingNook(ctx, {
      x1: -6.3, x2: -3.6, z1: 1.6, z2: 4.15, chairs: 3, seats: true,
      sign: '소회의실', signSub: 'SMALL MEETING', chairColor: '#f0decf',
    });
    this._restZone(ctx, { x1: 3.55, x2: 6.3, z1: 1.7, z2: 4.15, sofaColor: '#c99a86', rugBase: '#f2e0d2', rugAccent: '#dcc0a8', lounge: true, seats: true });
    this._pantryZone(ctx, { x1: 4.85, x2: 6.35, z1: -1.8, z2: 0.75 });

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
    ctx.add(olive, -3.25, 4.02, 0.4);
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

    // (8) 손님 NPC — 북적이는 카페
    const cafeLines = ['커피 맛있다 ☕', '여기 분위기 좋네', '자료신청 해볼까?', '오늘도 화이팅!', '창가 자리 최고야', '케이크 하나 더…', '고양이 진짜 귀엽다'];
    [
      { x: -4.95, z: -0.6, yaw: Math.PI, kind: 'cat', color: '#f6c3a4', hold: true, mugColor: C.rose },
      { x: -1.0, z: -2.55, yaw: 0, kind: 'bunny', color: '#d9c6ea', hold: true, mugColor: C.mint },
      { x: -2.9, z: 1.9, yaw: Math.PI, kind: 'fox', color: '#f0b083', hold: true, mugColor: C.butter },
      { x: -5.05, z: -2.55, yaw: Math.PI, kind: 'bear', color: '#f6d98a', hold: true, mugColor: C.mint },
    ].forEach((g, i) => this._npc(ctx, Object.assign({}, g, { mutters: cafeLines.slice(i, i + 3) })));

    // 바 위 은은한 무드등 (실제 조명은 1개만)
    const barGlow = new THREE.PointLight(0xffcf94, 0.5, 5.2, 1.9);
    barGlow.position.set(barX, 2.1, -3.1);
    ctx.group.add(barGlow);
    this._cafeBarGlow = barGlow;
  }

  /* ── 2F 피클 비서실 ─────────────────────────────────────── */

  _buildPickle(ctx) {
    ctx.group.name = 'pickleFloor';
    ctx.group.userData.floor = 2;
    this._meetingNook(ctx, {
      x1: -6.3, x2: -3.5, z1: -4.15, z2: -2.05, chairs: 4,
      sign: '소회의실', signSub: 'PICKLE MEETING',
    });
    this._pantryZone(ctx, { x1: 3.5, x2: 6.35, z1: -4.15, z2: -2.15 });
    this._restZone(ctx, { x1: 4.05, x2: 6.3, z1: 1.55, z2: 4.15, sofaColor: '#cfd9c4', daybed: true });

    this._dashboard(ctx, -0.1, 1.92, -4.3, 2.3, 1.15, 'office', { name: 'officeDashboard' });
    ctx.wall(neonSign('피클 비서실', { w: 1.9, accent: C.mint }), -0.1, 2.86, -4.3, 0);
    this._wallSign(ctx, '2F · 피클', 'DALBONGI & PICKLE', -5.7, 2.5, -4.32, { w: 1.5, h: 0.46, bg: '#2b3140', accent: C.mint, border: true });

    // 부서 구분 유리 파티션 (왼쪽 일정관리 · 오른쪽 연구소)
    this._glassLine(ctx, { axis: 'z', at: 0.0, from: -2.05, to: 3.75, gap: [0.35, 1.25], height: 2.2, opacity: 0.22 });
    const deptA = wallSign('📅 일정관리 부서', '일정 · 학교행사 · 할 일', { w: 2.0, h: 0.4, bg: '#2b3140', fg: '#fff6e6', accent: C.butter });
    deptA.position.set(-2.35, 2.42, -4.3);
    ctx.group.add(deptA);
    const deptB = wallSign('🧪 느린학습자 배움연구소', '블로그 · 학습지 · 글정리', { w: 2.3, h: 0.4, bg: '#245247', fg: '#f4ffe9', accent: '#a9d6c4' });
    deptB.position.set(2.15, 2.42, -4.3);
    ctx.group.add(deptB);

    const slots = [
      // 📅 일정관리 부서 (왼쪽)
      { x: -3.5, z: -0.6, rot: 0 }, { x: -1.75, z: -0.6, rot: 0 }, { x: -3.5, z: 1.5, rot: 0 },
      // 🧪 느린학습자 배움연구소 (오른쪽)
      { x: 1.55, z: -0.6, rot: 0 }, { x: 3.2, z: -0.6, rot: 0 }, { x: 1.55, z: 1.5, rot: 0 },
      // 예비 자리
      { x: -1.75, z: 1.5, rot: 0 }, { x: 3.2, z: 1.5, rot: 0 }, { x: -4.6, z: -1.2, rot: 0 },
    ];
    slots.forEach((slot, i) => {
      const seat = this._desk(ctx, {
        x: slot.x, z: slot.z, rot: slot.rot, w: 1.5, d: 0.74,
        screen: i % 2 ? 'code' : 'office',
        mugColor: [C.mint, C.butter, C.rose, C.sky, C.peach, C.lilac][i % 6],
        name: 'staffDesk' + i,
      });
      this._staffSlots.push({ x: seat.x, z: seat.z, yaw: seat.yaw });
      ctx.spot(seat.x, seat.z, seat.yaw, 'desk');
      ctx.group.add(board(0.32, 0.02, 0.11, clay('#fff6e6'), slot.x, 0.762, slot.z - 0.27, 0.01));
    });

    // 달붕이 총괄석
    const chiefSeat = this._desk(ctx, {
      x: -5.3, z: 2.95, rot: -Math.PI / 2, w: 1.85, d: 0.82, dual: true, screen: 'office',
      papers: true, name: 'chiefDesk', chairColor: '#e6dcc7',
    });
    const chiefPlate = wallSign('달붕이 · 총괄', 'PICKLE CHIEF', { w: 1.15, h: 0.32, bg: '#3b3026', fg: '#ffeccd', accent: C.mint });
    chiefPlate.position.set(-5.3, 1.26, 2.38);
    ctx.group.add(chiefPlate);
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

    const shelfL = shelf(2.0, 1.7, 0.34, C.wood);
    shelfL.position.set(6.34, 0, -0.55);
    shelfL.rotation.y = -Math.PI / 2;
    ctx.group.add(shelfL);
    ctx.nav.addRect(6.16, -1.57, 6.52, 0.47, 0.08);
    [0.32, 0.78, 1.24].forEach((y) => {
      const row = bookRow(6, 1.6);
      row.position.set(6.3, y, -0.55);
      row.rotation.y = -Math.PI / 2;
      ctx.group.add(row);
    });
    this._plantAt(ctx, -6.15, 1.0, 1.0);
    this._plantAt(ctx, 4.0, 0.55, 0.65);
    this._plantAt(ctx, -0.85, 4.0, 0.85);
    this._pendant(ctx, -0.3, 0.4, 2.56, '#f7e2bb');
    this._pendant(ctx, -4.8, -3.0, 2.5, C.amber);
    this._rug(ctx, -0.3, 0.25, 5.4, 2.2, '#eadbc7', '#d6bfa4');

    const plate = wallSign('2F 피클 비서실', '6 비서 + 총괄', { w: 1.5, h: 0.44, bg: '#f6ead8', fg: '#6b4a32', accent: '#c9a37a' });
    plate.position.set(-2.0, 2.4, 4.34);
    plate.rotation.y = Math.PI;
    ctx.group.add(plate);
  }

  /* ── 3F 뮤즈 ────────────────────────────────────────────── */

  _buildMuse(ctx) {
    ctx.group.name = 'museFloor';
    ctx.group.userData.floor = 3;
    this._meetingNook(ctx, { x1: -6.3, x2: -4.05, z1: -4.15, z2: -2.15, chairs: 3, radius: 0.46, sign: '소회의실', signSub: 'MUSE' });
    this._pantryZone(ctx, { x1: 4.3, x2: 6.35, z1: -4.15, z2: -2.3 });
    this._restZone(ctx, { x1: 4.05, x2: 6.3, z1: 1.6, z2: 4.15, sofaColor: '#eccfd6', rugBase: '#f7e3e7', rugAccent: '#e3c3cb' });

    const plan = wallBoard(boardTexture(['봄 프로젝트', '릴스 3편', '카드뉴스', '학습지 표지', '블로그 주제', '인스타 피드'],
      { title: '뮤즈 기획 보드', sub: '아이디어 · 일정', base: '#fff6ee' }), 3.4, 1.7);
    plan.position.set(-0.75, 1.85, -4.26);
    plan.name = 'museBoard';
    ctx.group.add(plan);
    ctx.wall(neonSign('MUSE STUDIO', { w: 1.7, accent: C.rose }), -0.75, 2.82, -4.28, 0);

    const desk = this._desk(ctx, {
      x: -2.1, z: -0.9, rot: 0, w: 1.8, d: 0.85, screen: 'office', laptop: true,
      papers: true, mugColor: C.rose, name: 'museDesk',
    });
    this._resident(ctx, { x: desk.x, z: desk.z, yaw: desk.yaw, kind: 'turtle', color: '#9edba1', shellColor: '#3f7c4c', accessory: 'none', name: '느림표', label: '🐢 느림표', status: '진행 중' });

    const easelG = easel(1.15, 1.35);
    ctx.add(easelG, 0.85, -1.05, -0.35);
    ctx.block(easelG, 0.1);
    for (let i = 0; i < 6; i += 1) {
      const note = board(0.34, 0.44, 0.03, clay([C.rose, C.butter, C.mint, C.lilac, C.peach, C.sky][i], { roughness: 0.95 }), -6.45, 1.3 + (i % 3) * 0.52, -1.75 + Math.floor(i / 3) * 0.62, 0.01);
      note.rotation.y = Math.PI / 2;
      note.rotation.z = (i % 2 ? 1 : -1) * 0.05;
      ctx.group.add(note);
    }
    const idea = roundTable(0.6, 0.7, C.wood);
    ctx.add(idea, 3.0, 0.95, 0);
    ctx.block(idea, 0.08);
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      const sx = 3.0 + Math.cos(a) * 0.92;
      const sz = 0.95 + Math.sin(a) * 0.92;
      const st = stool(C.peach);
      ctx.add(st, sx, sz, 0);
      ctx.spot(sx, sz, Math.atan2(3.0 - sx, 0.95 - sz), 'creative');
    }
    const sh = shelf(1.7, 1.5, 0.32, C.wood);
    sh.position.set(-1.8, 0, 3.95);
    ctx.group.add(sh);
    ctx.nav.addRect(-2.65, 3.82, -0.95, 4.2, 0.08);
    [0.28, 0.74, 1.2].forEach((y) => {
      const row = bookRow(5, 1.4, [C.rose, C.butter, C.mint, C.lilac, C.sky]);
      row.position.set(-1.8, y, 3.95);
      ctx.group.add(row);
    });
    this._plantAt(ctx, -6.1, 3.8, 1.05);
    this._plantAt(ctx, 3.2, 3.7, 0.9);
    this._plantAt(ctx, 2.0, -1.9, 0.7);
    this._pendant(ctx, -2.1, -0.9, 2.5, C.rose);
    this._pendant(ctx, 3.0, 0.95, 2.58, C.amber);
    this._rug(ctx, -1.4, 1.15, 3.2, 2.2, '#f2dfe2', '#e0c2c9');
    this._wallSign(ctx, '3F · 뮤즈', 'CREATIVE STUDIO', -5.6, 2.55, -4.32, { w: 1.5, h: 0.46, bg: '#2b3140', accent: C.rose, border: true });
  }

  /* ── 4F 클로드 ──────────────────────────────────────────── */

  _buildClaude(ctx) {
    ctx.group.name = 'claudeFloor';
    ctx.group.userData.floor = 4;
    this._meetingNook(ctx, { x1: -6.3, x2: -4.05, z1: -4.15, z2: -2.15, chairs: 3, radius: 0.46, sign: '소회의실', signSub: 'CLAUDE' });
    this._pantryZone(ctx, { x1: 4.3, x2: 6.35, z1: -4.15, z2: -2.3 });
    this._restZone(ctx, { x1: 4.05, x2: 6.3, z1: 1.6, z2: 4.15, sofaColor: '#ccd3e4', rugBase: '#e6e4f2', rugAccent: '#cbc7e0' });

    const db = wallBoard(boardTexture(['빌드 통과', 'RLS 점검', '브리지 연결', '테스트 4/4', '배포 대기', '로그 확인'],
      { title: '개발 보드', sub: 'deploy checklist', base: '#eeeaf7' }), 3.4, 1.7);
    db.position.set(-0.9, 1.85, -4.26);
    db.name = 'claudeBoard';
    ctx.group.add(db);
    ctx.wall(neonSign('CLAUDE LAB', { w: 1.7, accent: C.lilac }), -0.9, 2.82, -4.28, 0);

    const desk = this._desk(ctx, {
      x: -2.2, z: -0.9, rot: 0, w: 1.9, d: 0.9, dual: true, triple: true, screen: 'code',
      laptop: true, papers: true, mugColor: C.sky, name: 'claudeDesk',
    });
    this._resident(ctx, { x: desk.x, z: desk.z, yaw: desk.yaw, kind: 'dino', color: '#b8a9e2', accessory: 'glasses', name: '클로드', label: '🛠 클로드', status: '진행 중' });

    const rack = serverRack(1.7);
    ctx.add(rack, 2.9, -2.9, 0);
    ctx.block(rack, 0.1);
    const wb = whiteboard(2.2, 1.3);
    ctx.add(wb, 2.7, 0.2, -0.4);
    ctx.block(wb, 0.1);
    const bench = longTable(1.6, 0.7, C.wood);
    ctx.add(bench, 1.0, 2.4, 0);
    ctx.block(bench, 0.08);
    ctx.spot(1.0, 3.0, Math.PI, 'desk');
    this._plantAt(ctx, -6.1, 3.8, 0.95);
    this._plantAt(ctx, 3.3, 3.8, 1.0);
    this._pendant(ctx, -2.2, -0.9, 2.5, C.lilac);
    this._pendant(ctx, 1.6, 0.6, 2.6, '#cfd8ea');
    this._rug(ctx, -1.2, 1.2, 3.4, 2.3, '#e6e4f2', '#cbc7e0');
    this._wallSign(ctx, '4F · 클로드', 'DEV & ANALYSIS', -5.6, 2.55, -4.32, { w: 1.5, h: 0.46, bg: '#2b3140', accent: C.lilac, border: true });
  }

  /* ── 5F 지피티 ──────────────────────────────────────────── */

  _buildGpt(ctx) {
    ctx.group.name = 'gptFloor';
    ctx.group.userData.floor = 5;
    this._meetingNook(ctx, { x1: -6.3, x2: -4.05, z1: -4.15, z2: -2.15, chairs: 3, radius: 0.46, sign: '소회의실', signSub: 'GPT' });
    this._pantryZone(ctx, { x1: 4.3, x2: 6.35, z1: -4.15, z2: -2.3 });
    this._restZone(ctx, { x1: 4.05, x2: 6.3, z1: 1.6, z2: 4.15, sofaColor: '#cfdcc9', rugBase: '#e6f0e4', rugAccent: '#c8dcc6' });

    const db = wallBoard(boardTexture(['프롬프트 정리', '자동화 점검', 'Codex 연결', '자료 수집', '요약 검증', '발송 대기'],
      { title: '지피티 작업 보드', sub: 'analysis · automation', base: '#eef6ec' }), 3.4, 1.7);
    db.position.set(-0.9, 1.85, -4.26);
    db.name = 'gptBoard';
    ctx.group.add(db);
    ctx.wall(neonSign('GPT · CODEX', { w: 1.8, accent: '#8fd0a8' }), -0.9, 2.82, -4.28, 0);

    const desk = this._desk(ctx, {
      x: -2.2, z: -0.9, rot: 0, w: 1.9, d: 0.9, dual: true, screen: 'code',
      laptop: true, papers: true, mugColor: '#bfe0c6', name: 'gptDesk',
    });
    this._resident(ctx, { x: desk.x, z: desk.z, yaw: desk.yaw, kind: 'cat', color: '#93cca4', accessory: 'none', name: '지피티', label: '✨ 지피티', status: '진행 중' });

    const terminalDesk = this._desk(ctx, {
      x: 1.0, z: 0.9, rot: Math.PI, w: 1.5, d: 0.72, screen: 'code', laptop: true, name: 'codexDesk',
    });
    ctx.group.add(ball(0.1, clay('#bfe0c6', { emissive: '#6cc48c', emissiveIntensity: 0.5 }), 1.0, 1.15, 1.35, 12));
    this._plantAt(ctx, -6.1, 3.8, 1.0);
    this._plantAt(ctx, 3.3, 3.8, 0.95);
    this._pendant(ctx, -2.2, -0.9, 2.5, '#a9d6b4');
    this._pendant(ctx, 1.0, 0.9, 2.6, C.amber);
    this._rug(ctx, -1.2, 1.25, 3.4, 2.3, '#e6f0e4', '#c8dcc6');
    this._wallSign(ctx, '5F · 지피티', 'CHATGPT · CODEX', -5.6, 2.55, -4.32, { w: 1.6, h: 0.46, bg: '#2b3140', accent: '#8fd0a8', border: true });
  }

  /* ── 6F 회의실 (4자 비교) ──────────────────────────────── */

  _buildMeeting(ctx) {
    ctx.group.name = 'meetingFloor';
    ctx.group.userData.floor = 6;
    this._meetingNook(ctx, { x1: -6.3, x2: -4.5, z1: -4.15, z2: -2.6, chairs: 2, radius: 0.38, sign: '소회의실', signSub: 'FOCUS ROOM' });
    this._pantryZone(ctx, { x1: 4.55, x2: 6.35, z1: -4.15, z2: -2.6 });
    this._restZone(ctx, { x1: 4.1, x2: 6.3, z1: 1.8, z2: 4.15, sofaColor: '#d9cfbe', rugBase: '#efe6d8', rugAccent: '#dccbb2' });

    // 뒤 벽 대형 대시보드 2개
    this._dashboard(ctx, -1.3, 1.95, -4.3, 2.7, 1.5, 'meeting', { name: 'meetingDashboard' });
    this._dashboard(ctx, 2.2, 1.95, -4.3, 1.5, 1.5, 'office', { name: 'meetingSideBoard', glow: 0.35 });
    ctx.wall(neonSign('FOUR MINDS · ONE CHOICE', { w: 2.4, accent: C.butter }), 0.4, 2.86, -4.3, 0);
    this._wallSign(ctx, '6F · 회의실', 'COMPARE & ADOPT', -5.75, 2.5, -4.32, { w: 1.6, h: 0.46, bg: '#2b3140', accent: C.butter, border: true });

    // 중앙 회의 테이블
    const table = longTable(3.5, 1.55, C.walnut);
    ctx.add(table, 0.1, -0.55, 0);
    ctx.block(table, 0.1);
    const tableTop = board(3.2, 0.02, 1.25, clay('#f7efe2'), 0.1, 0.765, -0.55, 0.02);
    ctx.group.add(tableTop);
    // 회의 소품
    [-1.0, -0.3, 0.5, 1.2].forEach((x, i) => {
      const mug = mugSet([C.mint, C.rose, C.lilac, '#bfe0c6'][i % 4]);
      mug.position.set(x, 0.775, -0.85);
      ctx.group.add(mug);
      const paper = board(0.3, 0.008, 0.22, clay('#fffaf0'), x, 0.775, -0.2, 0.005);
      paper.rotation.y = (i - 1) * 0.12;
      ctx.group.add(paper);
    });
    const laptopC = laptop('#e9e2d6');
    laptopC.position.set(0.1, 0.775, -0.62);
    laptopC.rotation.y = Math.PI;
    ctx.group.add(laptopC);

    // 네 명의 회의 참석자
    const seats = [
      { x: -1.28, z: -1.75, yaw: 0, kind: 'bear', color: '#a8d0a2', label: '🥒 피클', acc: 'headset' },
      { x: 1.45, z: -1.75, yaw: 0, kind: 'turtle', color: '#9edba1', shellColor: '#3f7c4c', label: '🐢 느림표', name: '느림표', acc: 'none' },
      { x: -1.28, z: 0.6, yaw: Math.PI, kind: 'dino', color: '#b8a9e2', label: '🛠 클로드', acc: 'glasses' },
      { x: 1.45, z: 0.6, yaw: Math.PI, kind: 'cat', color: '#93cca4', label: '✨ 지피티', acc: 'none' },
    ];
    seats.forEach((s) => {
      const ch = chair('#e8dccb', C.walnut);
      ctx.add(ch, s.x, s.z, s.yaw);
      this._resident(ctx, { x: s.x, z: s.z, yaw: s.yaw, kind: s.kind, color: s.color, accessory: s.acc, name: s.label.replace(/^[^ ]+ /, ''), label: s.label, status: '진행 중' });
    });
    // 회의 보드 (앞쪽 이젤)
    const easelG = easel(1.2, 1.4);
    ctx.add(easelG, 3.05, 1.15, 0.5);
    ctx.block(easelG, 0.1);
    this._plantAt(ctx, -6.1, 3.85, 1.0);
    this._plantAt(ctx, 3.5, 3.85, 1.05);
    this._plantAt(ctx, 3.6, -1.9, 0.75);
    this._pendant(ctx, 0.1, -0.55, 2.62, '#f7e2bb');
    this._pendant(ctx, -3.0, 1.6, 2.5, C.amber);
    this._pendant(ctx, 2.8, 2.2, 2.5, C.amber);
    this._rug(ctx, 0.1, 1.9, 4.2, 2.0, '#efe6d8', '#dccbb2');
  }

  /* ── 7F 대표실 ──────────────────────────────────────────── */

  _buildCeo(ctx) {
    ctx.group.name = 'ceoFloor';
    ctx.group.userData.floor = 7;
    this._meetingNook(ctx, { x1: -6.3, x2: -4.3, z1: -4.15, z2: -2.2, chairs: 3, radius: 0.42, sign: '소회의실', signSub: 'CEO' });
    this._pantryZone(ctx, { x1: 4.4, x2: 6.35, z1: -4.15, z2: -2.4 });
    this._restZone(ctx, { x1: 4.15, x2: 6.3, z1: 1.8, z2: 4.15, sofaColor: '#d7c5ae' });

    // 뒤 벽: 송산초 급식 보드 + 종합 달력 보드
    const mealFace = wallBoard(mealTexture(null), 2.2, 1.32);
    mealFace.position.set(-3.2, 1.95, -4.26);
    mealFace.name = 'mealBoard';
    ctx.group.add(mealFace);
    this._mealFace = mealFace.getObjectByName('boardFace');
    const mealPick = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.32), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    mealPick.position.set(0, 0, 0.06);
    mealPick.userData.mealBoard = true;
    mealFace.add(mealPick);
    ctx.pickables.push(mealPick);

    const calTex = boardTexture(['오늘 일정 3', '결재 대기 1', '할 일 4', '학교행사 2', '급식 확인', '주간 보고'],
      { title: '종합 달력 · 결재', sub: '쌤작업실', base: '#fdf4e6' });
    const calBoard = wallBoard(calTex, 2.4, 1.45);
    calBoard.position.set(3.0, 1.95, -4.26);
    calBoard.name = 'ceoCalendarBoard';
    ctx.group.add(calBoard);
    ctx.wall(neonSign('쌤작업실', { w: 1.8, accent: C.butter }), -0.1, 2.86, -4.3, 0);
    this._wallSign(ctx, '7F · 대표실', 'TEACHER WORKROOM', -5.75, 2.5, -4.32, { w: 1.6, h: 0.46, bg: '#2b3140', accent: C.butter, border: true });

    // 대표 책상 (얼굴이 보이도록 의자가 벽 쪽)
    const desk = this._desk(ctx, {
      x: 0.2, z: -1.35, rot: 0, w: 2.5, d: 1.0, dual: true, screen: 'office',
      papers: true, mugColor: C.butter, name: 'ceoDesk', chairColor: '#3f3a35',
    });
    const papers = approvalPapers();
    papers.position.set(0.85, 0.77, -1.45);
    ctx.group.add(papers);
    const st = stamp();
    st.position.set(1.15, 0.77, -1.2);
    ctx.group.add(st);
    ctx.group.add(board(0.5, 0.03, 0.16, clay('#3b3026'), 0.2, 0.77, -0.98, 0.01));
    this._resident(ctx, {
      x: desk.x, z: desk.z, yaw: desk.yaw, kind: 'bear', color: '#f0d6a8',
      accessory: 'glasses', name: '쌤작업실', label: '👔 쌤작업실 대표', status: '진행 중',
    });

    // 책장 + 트로피
    const sh = shelf(2.4, 2.0, 0.36, C.walnut);
    sh.position.set(6.1, 0, -1.0);
    sh.rotation.y = -Math.PI / 2;
    ctx.group.add(sh);
    ctx.nav.addRect(5.85, -2.25, 6.3, 0.25, 0.1);
    [0.34, 0.86, 1.38].forEach((y, i) => {
      const row = bookRow(7, 2.0, [C.butter, C.mint, C.rose, C.lilac, C.sky, C.peach]);
      row.position.set(6.0, y, -1.0);
      row.rotation.y = -Math.PI / 2;
      ctx.group.add(row);
      if (i === 2) {
        [-0.6, 0, 0.6].forEach((dz, k) => {
          const tr = trophy(['#e6c06a', '#cfd3d8', '#c98a64'][k % 3], 0.42);
          tr.position.set(6.0, y + 0.02, -1.0 + dz);
          tr.rotation.y = -Math.PI / 2;
          ctx.group.add(tr);
        });
      }
    });
    // 접견 소파 + 티테이블
    const sofaG = sofa('#cfc2ae');
    ctx.add(sofaG, 4.9, 2.9, Math.PI);
    ctx.block(sofaG, 0.08);
    const tea = roundTable(0.42, 0.4, C.walnut);
    ctx.add(tea, 4.9, 2.0, 0);
    ctx.block(tea, 0.06);
    // 엘리베이터 앞 달붕이 비서 데스크 (방문객 맞이 · 만남 예약)
    const reception = new THREE.Group();
    reception.name = 'receptionDesk';
    reception.add(board(1.5, 0.98, 0.62, clay(C.wood, { roughness: 0.86 }), 0, 0.49, 0, 0.05));
    reception.add(board(1.6, 0.07, 0.68, clay(C.walnut), 0, 1.0, 0, 0.03));
    reception.add(plane(0.42, 0.58, clay('#ffffff', { map: signTexture('달붕이', { sub: '비서 · 안내', w: 256, h: 320, bg: '#2f6d5e', fg: '#f4ffe9', accent: '#ffe9a8' }) }), 0, 0.62, 0.33));
    reception.position.set(-3.5, 0, 0.15);
    ctx.group.add(reception);
    ctx.block(reception, 0.08);
    const greeter = makeMascot({ kind: 'pickle', color: '#a8d0a2', accessory: 'headset', name: '달붕이 비서', scale: 1.05 });
    greeter.root.position.set(-4.25, 0, 0.95);
    greeter.root.rotation.y = -Math.PI / 2;
    greeter.root.add(nameSprite('달붕이 비서', '#e9ffe6'));
    const greetBubble = bubbleSprite('대표님 만남은 저에게!');
    greetBubble.position.y = 1.2;
    greeter.root.add(greetBubble);
    ctx.group.add(greeter.root);
    const greetHit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    greetHit.position.set(-4.25, 0.55, 0.95);
    greetHit.userData.meetingRequest = true;
    ctx.group.add(greetHit);
    ctx.pickables.push(greetHit);
    ctx.characters.push({
      kind: 'npc', character: greeter, hit: greetHit,
      npc: { bubble: greetBubble, mutters: ['대표님 만남은 저에게!', '예약하고 가실래요?'], nextMutter: 4, hideAt: 0 },
      routine: { mode: 'idle', seated: false, x: -4.25, z: 0.95, yaw: -Math.PI / 2, status: '대기', phase: 0.6, timer: 999, path: null, pathIndex: 0, home: { x: -4.25, z: 0.95, yaw: -Math.PI / 2 }, spot: null, idle: 0 },
    });
    const deskSign = wallSign('📅 대표님 만남 예약', 'MEETING RESERVATION', { w: 1.3, h: 0.34, bg: '#2b3140', fg: '#ffeccd', accent: C.mint });
    deskSign.position.set(-3.5, 1.32, 0.15);
    deskSign.rotation.y = Math.PI / 2;
    ctx.group.add(deskSign);

    this._plantAt(ctx, -6.1, 3.85, 1.1);
    this._plantAt(ctx, 3.9, 3.9, 0.9);
    this._pendant(ctx, 0.2, 0.2, 2.62, '#f7e2bb');
    this._pendant(ctx, -3.2, 1.6, 2.5, C.amber);
    this._rug(ctx, 0.3, 1.5, 4.6, 2.4, '#efe0cf', '#dcc6a8');
    ctx.spot(-0.2, 1.9, 0, 'window');
  }

  /* ── 8F 스카이라운지 자료실 (공개) ──────────────────────── */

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

    // (1) 원목 슬랫 포인트 월 + 간접조명 (서가 뒤)
    const slatWall = new THREE.Group();
    slatWall.name = 'slatWall';
    slatWall.add(board(9.6, 2.92, 0.1, clay('#6f4c33', { roughness: 0.9 }), 0, 1.46, 0, 0.03));
    for (let i = 0; i < 31; i += 1) {
      slatWall.add(box(0.075, 2.82, 0.06, clay(i % 2 ? '#966740' : '#a4744a', { roughness: 0.86 }), -4.65 + i * 0.31, 1.42, 0.07));
    }
    const slatGlowTop = ledStrip(9.2, '#ffe0ac', 1.15);
    slatGlowTop.position.set(0, 2.82, 0.13);
    slatWall.add(slatGlowTop);
    const slatGlowBottom = ledStrip(9.2, '#ffcf94', 0.9);
    slatGlowBottom.position.set(0, 0.16, 0.13);
    slatWall.add(slatGlowBottom);
    slatWall.position.set(-0.4, 0, -4.3);
    ctx.group.add(slatWall);

    // (2) 베스트셀러 서가 (3단 · 9칸) — 원목 + 놋쇠 인레이 + 선반 조명
    const shelfWall = new THREE.Group();
    shelfWall.name = 'bestsellerShelf';
    const frameMat = clay(C.walnut, { roughness: 0.78 });
    const brassMat = clay(C.brass, { metalness: 0.4, roughness: 0.4 });
    const wallW = 8.2;
    const wallH = 2.55;
    shelfWall.add(board(wallW + 0.28, wallH + 0.14, 0.2, clay('#4f3a29', { roughness: 0.85 }), 0, wallH / 2, -0.06, 0.05));
    [0.06, 0.92, 1.78, 2.52].forEach((y) => {
      shelfWall.add(board(wallW + 0.16, 0.085, 0.46, frameMat, 0, y, 0.1, 0.02));
      shelfWall.add(board(wallW + 0.1, 0.02, 0.4, brassMat, 0, y + 0.052, 0.1, 0.01));
      if (y > 0.1) {
        const glow = ledStrip(wallW - 0.3, '#ffe3b4', 0.72);
        glow.position.set(0, y - 0.06, 0.34);
        shelfWall.add(glow);
      }
    });
    [-wallW / 2, -wallW / 6, wallW / 6, wallW / 2].forEach((x) => {
      shelfWall.add(board(0.09, wallH + 0.14, 0.46, frameMat, x, wallH / 2, 0.1, 0.02));
      shelfWall.add(board(0.022, wallH, 0.47, brassMat, x + 0.055, wallH / 2, 0.1, 0.01));
    });
    shelfWall.position.set(-0.4, 0, -4.02);
    ctx.group.add(shelfWall);
    ctx.nav.addRect(-4.75, -4.4, 3.95, -3.55, 0.12);

    // 표지 카드 9칸
    for (let i = 0; i < 9; i += 1) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = -0.4 - wallW / 2 + (col + 0.5) * (wallW / 3);
      const y = 0.1 + row * 0.86;
      const card = new THREE.Group();
      card.name = 'coverSlot' + i;
      const back = board(0.72, 0.66, 0.03, clay('#fffaf2'), 0, 0.33, 0.02, 0.02);
      card.add(back);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.58), new THREE.MeshBasicMaterial({ map: canvasTexture(coverCanvas({ title: '자료 ' + (i + 1), slot: i })), transparent: true }));
      face.position.set(0, 0.33, 0.042);
      face.name = 'coverFace';
      card.add(face);
      const pick = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.66), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      pick.position.set(0, 0.33, 0.055);
      pick.userData.librarySlot = i;
      card.add(pick);
      ctx.pickables.push(pick);
      // 금빛 별 배지 (좋아요 받은 자료)
      const star = this._starBadge();
      star.position.set(0.25, 0.58, 0.11);
      star.visible = false;
      card.add(star);
      card.position.set(x, y, -3.72);
      card.rotation.y = 0.06 * ((i % 3) - 1);
      ctx.group.add(card);
      this.library.slots.push({ index: i, group: card, face, pick, item: null, x, y, star });
    }
    this._wallSign(ctx, '오늘의 베스트 자료', 'SKY LOUNGE LIBRARY', -0.4, 2.72, -4.12, { w: 2.3, h: 0.3, bg: '#2b3140', accent: '#ffe9a8', border: true, glow: true });
    // 이용 안내 대시보드 (벽 옆)
    this._dashboard(ctx, 4.75, 1.85, -3.98, 1.6, 0.95, 'office', { name: 'libraryDashboard', glow: 0.35 });

    // (3) 이달의 자료 단상 — 스포트라이트 + 별빛
    const podium = new THREE.Group();
    podium.add(cyl(0.42, 0.48, 0.7, clay(C.wood, { roughness: 0.86 }), 0, 0.35, 0, 18));
    podium.add(cyl(0.5, 0.5, 0.06, clay(C.walnut), 0, 0.72, 0, 18));
    podium.add(cyl(0.52, 0.52, 0.02, clay(C.brass, { metalness: 0.4, roughness: 0.35 }), 0, 0.755, 0, 18));
    podium.position.set(4.6, 0, -2.9);
    ctx.group.add(podium);
    ctx.block(podium, 0.1);
    const podiumBook = new THREE.Group();
    const bookFace = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.7), new THREE.MeshBasicMaterial({ map: canvasTexture(coverCanvas({ title: '이달의 자료', subtitle: 'NEW', emoji: '⭐' }, 260, 360)) }));
    bookFace.position.set(0, 0.36, 0.02);
    podiumBook.add(bookFace);
    podiumBook.position.set(4.6, 0.78, -2.9);
    podiumBook.rotation.y = -0.3;
    ctx.group.add(podiumBook);
    const podiumGlow = glowSprite('#ffe9a8', 1.3, 0.32);
    podiumGlow.position.set(4.6, 0.9, -2.9);
    ctx.group.add(podiumGlow);

    // (4) 라운지 · 독서석 (부클레 체어 + 소파 + 올리브나무)
    this._restZone(ctx, {
      x1: 4.55, x2: 6.3, z1: 1.3, z2: 4.1, sofaColor: '#b9a48c',
      rugBase: '#eae2d4', rugAccent: '#d3c4ae', lounge: true, seats: true,
    });
    const reading = longTable(2.2, 0.8, C.walnut);
    ctx.add(reading, -2.3, 1.6, 0);
    ctx.block(reading, 0.08);
    ctx.group.add(board(2.12, 0.025, 0.74, clay('#ffffff', { map: marbleTexture(), roughness: 0.32 }), -2.3, 0.762, 1.6, 0.02));
    [-2.9, -1.7].forEach((x) => {
      const ch = armchair('#e6d7c6');
      ctx.add(ch, x, 2.55, Math.PI);
      ctx.block(ch, 0.05);
      ctx.spot(x, 2.45, Math.PI, 'cafe');
      this._registerSeat(ctx, { x, z: 2.55, yaw: Math.PI, type: 'lounge', label: '독서 체어' });
    });
    const readingLamp = floorLamp('#ffe6c2');
    ctx.add(readingLamp, -3.55, 2.35, 0);
    ctx.block(readingLamp, 0.04);
    this._pantryZone(ctx, { x1: -6.3, x2: -4.6, z1: 1.8, z2: 4.1 });

    // (5) 사서 새싹 (카운터)
    const counter = longTable(1.8, 0.7, C.wood);
    ctx.add(counter, -3.4, 1.0, 0);
    ctx.block(counter, 0.08);
    this._resident(ctx, {
      x: -3.4, z: 0.25, yaw: 0, kind: 'sprout', color: '#a9d6c4', accessory: 'none',
      name: '사서 새싹', label: '🌱 사서 새싹', status: '진행 중',
    });

    // (6) 통유리 앞 화분 · 조명 · 러그
    this._plantAt(ctx, 5.9, -3.9, 1.0);
    this._plantAt(ctx, -6.0, -1.2, 0.9);
    this._plantAt(ctx, 3.2, 3.6, 1.0);
    const olive2 = oliveTree(1.0);
    ctx.add(olive2, -0.6, 3.95, 0.4);
    ctx.block(olive2, 0.08);
    this._pendant(ctx, -0.4, -2.2, 2.66, '#ffe6c4');
    this._pendant(ctx, -2.3, 1.6, 2.5, C.amber);
    this._pendant(ctx, 4.6, -2.9, 2.6, '#ffe9c7');
    this._rug(ctx, 0.7, 2.6, 3.4, 2.2, '#efe7da', '#dad0bf');
    ctx.spot(0.7, 2.6, Math.PI, 'cafe');
    ctx.spot(2.4, 0.4, 0.4, 'cafe');

    // (7) 숨은 오브젝트 — 망원경 · 미니 트로피 · 응원 우체통
    const scope = telescope();
    ctx.add(scope, 5.72, -3.45, -0.8);
    ctx.block(scope, 0.1);
    this._registerHidden(ctx, { id: 'telescope', label: '별을 보는 망원경', emoji: '🔭', x: 5.72, y: 0.8, z: -3.3, w: 0.9, h: 1.0 });
    const plinth = marblePlinth(0.82);
    ctx.add(plinth, -5.5, -3.45, 0);
    ctx.block(plinth, 0.08);
    const miniTrophy = trophy('#e6c06a', 0.34);
    miniTrophy.position.set(-5.5, 0.86, -3.45);
    ctx.group.add(miniTrophy);
    this._registerHidden(ctx, { id: 'trophy', label: '미니 트로피', emoji: '🏆', x: -5.5, y: 1.08, z: -3.3, w: 0.6, h: 0.6 });
    const mail = postbox();
    ctx.add(mail, 3.6, 3.95, 0.2);
    ctx.block(mail, 0.06);
    this._registerHidden(ctx, { id: 'postbox', label: '응원 쪽지 우체통', emoji: '📮', x: 3.6, y: 0.45, z: 4.12, w: 0.6, h: 0.8 });

    // (8) 스카이라운지 손님 NPC
    const loungeLines = ['이 자료 진짜 좋다', '표지 예쁘다 ✨', '창밖 노을 봐', '학습지 받아가야지', '여기서 책 읽기 최고', '별이 쏟아진다'];
    [
      { x: -3.1, z: 3.2, yaw: Math.PI, kind: 'bunny', color: '#f0b4c4' },
      { x: -0.9, z: 2.6, yaw: -1.6, kind: 'penguin', color: '#bcd6e6' },
      { x: 4.95, z: 2.75, yaw: Math.PI, kind: 'cat', color: '#cfd9c4' },
      { x: 2.9, z: 3.4, yaw: -2.2, kind: 'fox', color: '#e8c9a8' },
    ].forEach((g, i) => this._npc(ctx, Object.assign({}, g, { mutters: loungeLines.slice(i, i + 3) })));

    // (9) 안내 사인 — 앞쪽 열린 면이 아니라 안쪽 벽에
    this._wallSign(ctx, '8F · 스카이라운지', 'OPEN LIBRARY', 4.78, 2.62, -4.3, { w: 1.35, h: 0.36, bg: '#2b3140', accent: '#ffe9a8', border: true });
    ctx.wall(neonSign('자료실 · OPEN', { w: 1.25, accent: '#ffe9a8' }), -4.75, 2.6, -4.24, 0);

    // (10) 스카이라운지 전용 무드등
    const skyLamp = new THREE.PointLight(0xffd9a8, 0.7, 7.5, 1.7);
    skyLamp.position.set(0.5, 2.4, 0.5);
    ctx.group.add(skyLamp);
    this._libraryLamp = skyLamp;
    const shelfLamp = new THREE.PointLight(0xffd6a0, 0.4, 8.5, 1.6);
    shelfLamp.position.set(-0.4, 2.35, -2.6);
    ctx.group.add(shelfLamp);
    this._shelfLamp = shelfLamp;

    // (11) 통유리 밖 하늘 — 낮/노을/밤 3종 텍스처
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
    const skyBack = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.width + 6.0, 7.6), skyBackMat);
    skyBack.position.set(0, 2.49, -HALF_D - 2.2);
    skyBack.name = 'skyBackdrop';
    ctx.group.add(skyBack);
    this._skyMeshes = [skyBack];
    // 창가 달빛/햇살 웅덩이
    const skySun = sunbeam(4.2, 2.2, 0.16);
    skySun.position.set(-2.6, 0.028, -2.6);
    skySun.rotation.z = 0.5;
    ctx.group.add(skySun);
    this._skySunbeam = skySun;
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
    const hour = new Date().getHours();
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
      bubble.position.set(0, 0.8, 0.1);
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
      bubble.position.y = 1.18;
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
      if (this.renderer) this.renderer.render(this.scene, this.camera);
      if (this.focus.active && this.focus.until && Date.now() > this.focus.until) {
        this.setFocusMode({ active: false });
        this.onFocusEnd({ active: false });
      }
    };
    if (this.renderer && this.renderer.setAnimationLoop) this.renderer.setAnimationLoop(this._tick);
  }

  _reportProjections() {
    if (!this.onProject) return;
    const floor = this.floors.get(this.currentFloor);
    if (!floor) return;
    const points = [];
    floor.characters.forEach((obj) => {
      if (!obj.assistant) return;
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
    r.timer = 20 + this._rng() * 30;
    if (obj.kind === 'staff' && !obj.visiting && !this.focus.active && obj.floorId === 2 && this._rng() < 0.24) {
      const status = r.status;
      const choices = status === '검토 대기' ? [7, 7, 6]
        : (status === '완료' ? [7, 1, 6, 1]
          : [1, 1, 6, 3, 4, 5]);
      const target = choices[Math.floor(this._rng() * choices.length)];
      if (target && target !== 2 && this._visitFloor(obj, target, 18 + this._rng() * 16)) return;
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
