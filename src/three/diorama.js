/**
 * 6층 빌딩 디오라마 · 소품과 재질
 * ------------------------------------------------------------
 *  · 포근한 3D 미니어처(클레이) 룩: 둥근 모서리, 따뜻한 우드, 무드등, 화분
 *  · 모든 소품은 이 파일에서 만들어 6개 층이 같은 재질·규칙을 공유합니다.
 *  · WebGL 없이도(테스트) 장면을 조립할 수 있도록 순수 three.js 객체만 만듭니다.
 */
import * as THREE from 'three';

export const ROOM = { width: 13.2, depth: 8.8, wall: 3.0, slab: 0.36 };
export const HALF_W = ROOM.width / 2;
export const HALF_D = ROOM.depth / 2;

export const C = {
  shell: '#f7efe4',
  shellDark: '#eee2d1',
  shellEdge: '#e2d2bf',
  floorLine: '#b98a5d',
  wood: '#dcb489',
  walnut: '#a8805a',
  woodDark: '#b98c60',
  walnut: '#8a5f3f',
  cream: '#fff7ea',
  paper: '#fbf3e6',
  ink: '#4b3a2d',
  muted: '#9b8877',
  mint: '#a9d6c4',
  mintDark: '#7fbfa8',
  butter: '#f6d98a',
  lilac: '#c6b8ea',
  rose: '#f0b4c4',
  peach: '#f6c3a4',
  sky: '#b9d7ee',
  green: '#8fbf87',
  screen: '#2b3140',
  screenLine: '#3a4356',
  metal: '#c9b8a3',
  glass: '#e8f4f0',
  pink: '#f3a8b8',
  amber: '#e8b56a',
};

const MAT_CACHE = new Map();

export function shade(hex, amount) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s * 1.02), Math.max(0.02, Math.min(0.98, hsl.l + amount)));
  return '#' + c.getHexString();
}

/** 클레이 질감의 기본 재질 (광택 없이 부드럽게) */
export function clay(color, opts = {}) {
  const hasMap = Boolean(opts.map);
  const key = hasMap ? null : color + '|' + (opts.opacity || 1) + '|' + (opts.emissive || '') + '|' + (opts.roughness || '');
  if (key && MAT_CACHE.has(key)) return MAT_CACHE.get(key);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: opts.roughness !== undefined ? opts.roughness : 0.9,
    metalness: opts.metalness !== undefined ? opts.metalness : 0,
    transparent: opts.opacity !== undefined && opts.opacity < 1,
    opacity: opts.opacity !== undefined ? opts.opacity : 1,
    side: opts.side || THREE.FrontSide,
    emissive: new THREE.Color(opts.emissive || '#000000'),
    emissiveIntensity: opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 1,
    depthWrite: opts.depthWrite === undefined ? true : opts.depthWrite,
  });
  if (opts.map) {
    mat.map = opts.map;
    mat.map.colorSpace = THREE.SRGBColorSpace;
  }
  if (opts.emissiveMap) {
    mat.emissiveMap = opts.emissiveMap;
    mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
  }
  if (key) MAT_CACHE.set(key, mat);
  return mat;
}

export function basic(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(color),
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
  });
}

/* ── 캔버스 텍스처 ─────────────────────────────────────────── */

export function makeCanvas(w, h) {
  if (typeof document !== 'undefined' && document.createElement) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }
  return { width: w, height: h, getContext: () => null };
}

export function canvasTexture(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

function roundRect(ctx, x, y, w, h, r) {
  if (!ctx || !ctx.beginPath) return;
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export function woodTexture(base = '#d9b184', dark = '#a87b50', planks = 6) {
  const canvas = makeCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas, 2, 1.4);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  const rows = planks;
  const h = 512 / rows;
  for (let i = 0; i < rows; i += 1) {
    // 널마다 밝기를 조금씩 다르게 (우드 플랭크 느낌)
    const tone = [-0.05, 0.05, -0.02, 0.09, -0.07, 0.02][i % 6];
    ctx.fillStyle = tone > 0 ? 'rgba(255,242,220,' + tone + ')' : 'rgba(96,62,34,' + (-tone) + ')';
    ctx.fillRect(0, i * h, 512, h);
    // 널 이음선
    ctx.strokeStyle = dark;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, i * h + 0.5);
    ctx.lineTo(512, i * h + 0.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // 나뭇결
    for (let g = 0; g < 4; g += 1) {
      ctx.strokeStyle = 'rgba(112,74,42,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const y = i * h + 10 + g * 9;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(140, y + 4, 320, y - 4, 512, y + 3);
      ctx.stroke();
    }
    // 널 끝 이음새
    const seam = (i * 173) % 512;
    ctx.strokeStyle = dark;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(seam, i * h);
    ctx.lineTo(seam, i * h + h);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  return canvasTexture(canvas, 2.4, 1.7);
}

export function tileTexture(base = '#ece0d0', line = '#d9c9b5') {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas, 3, 2);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
  for (let i = 0; i <= 2; i += 1) {
    ctx.beginPath(); ctx.moveTo(0, i * 128); ctx.lineTo(256, i * 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i * 128, 0); ctx.lineTo(i * 128, 256); ctx.stroke();
  }
  return canvasTexture(canvas, 4, 3);
}

export function rugTexture(base = '#e7d3bd', accent = '#d0b393') {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  roundRect(ctx, 12, 12, 232, 232, 26);
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.arc(128, 128, 20 + i * 16, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return canvasTexture(canvas);
}

/** 벽면 대시보드 · 채팅/차트/지표가 담긴 화면 */
export function dashboardTexture(kind = 'office') {
  const canvas = makeCanvas(512, 320);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas);
  ctx.fillStyle = '#2b3140';
  roundRect(ctx, 0, 0, 512, 320, 26);
  ctx.fill();
  const tones = ['#f6d98a', '#a9d6c4', '#c6b8ea', '#f0b4c4', '#b9d7ee'];
  // 위젯 카드
  const cards = kind === 'code'
    ? [[24, 26, 210, 120], [250, 26, 238, 270], [24, 160, 210, 136]]
    : [[24, 26, 300, 120], [336, 26, 152, 120], [24, 160, 152, 136], [188, 160, 148, 136]];
  cards.forEach((card, i) => {
    ctx.fillStyle = '#3a4356';
    roundRect(ctx, card[0], card[1], card[2], card[3], 18);
    ctx.fill();
    if (kind === 'code') {
      for (let line = 0; line < 9; line += 1) {
        ctx.fillStyle = tones[(line + i) % tones.length];
        ctx.globalAlpha = 0.85;
        const w = 30 + ((line * 53) % Math.max(40, card[2] - 60));
        roundRect(ctx, card[0] + 16, card[1] + 16 + line * 14, w, 7, 4);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else if (i === 0) {
      // 채팅 말풍선
      const lines = [[16, 18, 120], [150, 46, 120], [16, 74, 96], [120, 96, 96]];
      lines.forEach((line, k) => {
        ctx.fillStyle = tones[k % tones.length];
        roundRect(ctx, card[0] + line[0], card[1] + line[1], line[2], 18, 9);
        ctx.fill();
      });
    } else if (i === 1) {
      // 원형 지표
      ctx.fillStyle = '#f6d98a';
      ctx.beginPath();
      ctx.arc(card[0] + card[2] / 2, card[1] + card[3] / 2 - 6, Math.min(card[2], card[3]) * 0.24, 0, Math.PI * 1.45);
      ctx.strokeStyle = '#f6d98a';
      ctx.lineWidth = 16;
      ctx.stroke();
      ctx.strokeStyle = '#6d7891';
      ctx.beginPath();
      ctx.arc(card[0] + card[2] / 2, card[1] + card[3] / 2 - 6, Math.min(card[2], card[3]) * 0.24, Math.PI * 1.45, Math.PI * 2);
      ctx.stroke();
    } else if (card[3] > 130) {
      // 막대 그래프
      for (let b = 0; b < 5; b += 1) {
        ctx.fillStyle = tones[b % tones.length];
        const bh = 26 + ((b * 37) % 70);
        roundRect(ctx, card[0] + 18 + b * 24, card[1] + card[3] - 18 - bh, 14, bh, 6);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#5a657c';
      for (let l = 0; l < 3; l += 1) {
        roundRect(ctx, card[0] + 16, card[1] + 22 + l * 30, card[2] - 60 + (l % 2) * 26, 10, 5);
        ctx.fill();
      }
      ctx.fillStyle = '#f0b4c4';
      roundRect(ctx, card[0] + card[2] - 44, card[1] + 18, 28, 28, 10);
      ctx.fill();
    }
  });
  return canvasTexture(canvas);
}

/** 명패·간판 (한글 텍스트는 앱 폰트 사용) */
export function signTexture(text, opts = {}) {
  const w = opts.w || 512;
  const h = opts.h || 160;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas);
  const bg = opts.bg || '#2b3140';
  const fg = opts.fg || '#fff6e6';
  const accent = opts.accent || '#a9d6c4';
  if (opts.transparent) {
    ctx.clearRect(0, 0, w, h);
  } else {
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, w, h, opts.radius !== undefined ? opts.radius : 26);
    ctx.fill();
  }
  if (opts.border) {
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(3, h * 0.045);
    roundRect(ctx, ctx.lineWidth / 2 + 2, ctx.lineWidth / 2 + 2, w - ctx.lineWidth - 4, h - ctx.lineWidth - 4, (opts.radius || 26) * 0.8);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const main = '900 ' + Math.round(h * (opts.sub ? 0.36 : 0.44)) + 'px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
  ctx.font = main;
  ctx.fillStyle = fg;
  if (opts.glow) {
    ctx.shadowColor = accent;
    ctx.shadowBlur = h * 0.16;
  }
  ctx.fillText(text, w / 2, opts.sub ? h * 0.38 : h / 2);
  if (opts.sub) {
    ctx.shadowBlur = 0;
    ctx.font = '600 ' + Math.round(h * 0.2) + 'px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(opts.sub, w / 2, h * 0.72);
  }
  ctx.shadowBlur = 0;
  return canvasTexture(canvas);
}

/** 방명록 보드 · 최근 이름이 붙은 스티키 노트 */
export function boardTexture(names = [], opts = {}) {
  const w = 640;
  const h = 400;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas);
  const base = opts.base || '#f7ecdc';
  ctx.fillStyle = base;
  roundRect(ctx, 0, 0, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = '#dcc7ab';
  ctx.lineWidth = 8;
  roundRect(ctx, 4, 4, w - 8, h - 8, 18);
  ctx.stroke();
  // 제목
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5b4632';
  ctx.font = '900 34px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
  ctx.fillText(opts.title || '카페 방명록', 34, 46);
  ctx.font = '600 18px "SuSuGothicMW", sans-serif';
  ctx.fillStyle = '#a08d78';
  ctx.fillText(opts.sub || '한마디 남겨 주세요', 34, 78);

  const palette = ['#f6d98a', '#a9d6c4', '#c6b8ea', '#f0b4c4', '#b9d7ee', '#f6c3a4'];
  const list = names.length ? names.slice(0, 6) : ['（아직 비어 있어요）'];
  list.forEach((name, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 34 + col * 196;
    const y = 104 + row * 132;
    const tilt = ((i % 5) - 2) * 0.035;
    ctx.save();
    ctx.translate(x + 84, y + 56);
    ctx.rotate(tilt);
    ctx.fillStyle = i === 0 && !names.length ? '#efe4d4' : palette[i % palette.length];
    roundRect(ctx, -84, -56, 168, 112, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    roundRect(ctx, -74, -44, 148, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#4b3a2d';
    ctx.font = '800 22px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'center';
    const label = String(name || '').slice(0, 10);
    ctx.fillText(label, 0, -18);
    ctx.fillStyle = 'rgba(75,58,45,0.55)';
    ctx.font = '600 15px "SuSuGothicMW", sans-serif';
    ctx.fillText('♡', 0, 20);
    ctx.restore();
  });
  return canvasTexture(canvas);
}

/** 현재 급식 팻말 (소장실) */
export function mealTexture(menu) {
  const w = 512;
  const h = 300;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas);
  ctx.fillStyle = '#fff8ec';
  roundRect(ctx, 0, 0, w, h, 22);
  ctx.fill();
  ctx.strokeStyle = '#e4cfb4';
  ctx.lineWidth = 6;
  roundRect(ctx, 3, 3, w - 6, h - 6, 20);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7a5a3a';
  ctx.font = '900 30px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
  ctx.fillText('🍱 송산초 오늘의 급식', w / 2, 42);
  const items = (menu && Array.isArray(menu.items) ? menu.items : []).slice(0, 5);
  if (items.length) {
    ctx.font = '700 24px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
    ctx.fillStyle = '#4b3a2d';
    items.forEach((item, i) => {
      const name = typeof item === 'string' ? item : (item && item.name) || '';
      ctx.fillText(String(name).slice(0, 16), w / 2, 92 + i * 38);
    });
  } else {
    ctx.font = '700 22px "SuSuGothicMW", "Apple SD Gothic Neo", sans-serif';
    ctx.fillStyle = '#a08d78';
    const msg = (menu && (menu.emptyMessage || menu.message)) || '메뉴를 불러오는 중이에요';
    ctx.fillText(String(msg).slice(0, 22), w / 2, h / 2 + 10);
  }
  if (menu && menu.calories) {
    ctx.font = '600 16px "SuSuGothicMW", sans-serif';
    ctx.fillStyle = '#a08d78';
    ctx.fillText(String(menu.calories), w / 2, h - 24);
  }
  return canvasTexture(canvas);
}

export function shadowTexture() {
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillRect) return canvasTexture(canvas);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(92,66,44,0.34)');
  grad.addColorStop(0.62, 'rgba(92,66,44,0.13)');
  grad.addColorStop(1, 'rgba(92,66,44,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return canvasTexture(canvas);
}

/* ── 기본 도형 ─────────────────────────────────────────────── */

export function roundedBoxGeometry(w, h, d, r = 0.06, bevel = 0.015) {
  const rr = Math.max(0.001, Math.min(r, w / 2 - 0.002, h / 2 - 0.002));
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + rr, -h / 2);
  shape.lineTo(w / 2 - rr, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + rr);
  shape.lineTo(w / 2, h / 2 - rr);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - rr, h / 2);
  shape.lineTo(-w / 2 + rr, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - rr);
  shape.lineTo(-w / 2, -h / 2 + rr);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + rr, -h / 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, d - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 3,
  });
  geo.center();
  return geo;
}

export function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(roundedBoxGeometry(w, h, d, Math.min(w, h, d) * 0.22, Math.min(0.014, Math.min(w, h, d) * 0.12)), material);
  mesh.position.set(x, y, z);
  return mesh;
}

export function board(w, h, d, material, x = 0, y = 0, z = 0, r = 0.03) {
  const mesh = new THREE.Mesh(roundedBoxGeometry(w, h, d, r, 0.008), material);
  mesh.position.set(x, y, z);
  return mesh;
}

export function ball(r, material, x = 0, y = 0, z = 0, seg = 18) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))), material);
  mesh.position.set(x, y, z);
  return mesh;
}

export function cyl(rTop, rBottom, h, material, x = 0, y = 0, z = 0, seg = 16) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material);
  mesh.position.set(x, y, z);
  return mesh;
}

export function plane(w, h, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  return mesh;
}

export function capsule(r, len, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), material);
  mesh.position.set(x, y, z);
  return mesh;
}

let SHADOW_MAP = null;
export function contactShadow(w, d, opacity = 1) {
  if (!SHADOW_MAP) SHADOW_MAP = shadowTexture();
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: SHADOW_MAP, transparent: true, opacity, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.004;
  mesh.renderOrder = -1;
  return mesh;
}

/* ── 층 껍데기 (둥근 벽 + 우드 바닥 + 받침대) ───────────────── */

export function buildShell(opts = {}) {
  const group = new THREE.Group();
  group.name = opts.name || 'shell';
  const floorTex = opts.floorTex || woodTexture();
  const wallMat = clay(opts.wallColor || C.shell, { roughness: 0.96 });
  const slabMat = clay(opts.slabColor || C.shellDark, { roughness: 0.95 });

  // 받침대(디오라마 받침) — 바닥보다 조금 넓고 둥근 모서리
  const base = board(ROOM.width + 0.7, ROOM.slab, ROOM.depth + 0.7, slabMat, 0, -ROOM.slab / 2, 0, 0.34);
  base.name = 'base';
  group.add(base);
  const rim = board(ROOM.width + 0.44, 0.07, ROOM.depth + 0.44, clay(shade(opts.slabColor || C.shellDark, -0.04), { roughness: 0.9 }), 0, -0.075, 0, 0.3);
  group.add(rim);

  // 바닥
  const floorMat = clay('#ffffff', { map: floorTex, roughness: 0.97 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.width, ROOM.depth), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.012;
  floor.name = 'floor';
  group.add(floor);

  // 뒷벽 · 왼벽 (ㄱ자)
  const wallT = 0.24;
  const backWall = board(ROOM.width + wallT, ROOM.wall, wallT, wallMat, 0, ROOM.wall / 2, -HALF_D - wallT / 2, 0.2);
  backWall.name = 'backWall';
  group.add(backWall);
  const leftWall = board(wallT, ROOM.wall, ROOM.depth, wallMat, -HALF_W - wallT / 2, ROOM.wall / 2, 0, 0.2);
  leftWall.name = 'leftWall';
  group.add(leftWall);

  // 벽 상단 우드 트림
  const trimMat = clay(C.walnut, { roughness: 0.8 });
  group.add(box(ROOM.width + wallT + 0.06, 0.09, wallT + 0.08, trimMat, 0, ROOM.wall + 0.02, -HALF_D - wallT / 2));
  group.add(box(wallT + 0.08, 0.09, ROOM.depth + 0.06, trimMat, -HALF_W - wallT / 2, ROOM.wall + 0.02, 0));

  // 걸레받이
  const skirtMat = clay(shade(opts.wallColor || C.shell, -0.07), { roughness: 0.95 });
  group.add(box(ROOM.width + 0.02, 0.14, 0.05, skirtMat, 0, 0.07, -HALF_D + 0.02));
  group.add(box(0.05, 0.14, ROOM.depth, skirtMat, -HALF_W + 0.02, 0.07, 0));

  if (opts.rug) {
    const rug = plane(opts.rug.w, opts.rug.d, clay('#ffffff', { map: opts.rug.tex || rugTexture(), roughness: 1 }), opts.rug.x || 0, 0.02, opts.rug.z || 0);
    rug.name = 'rug';
    group.add(rug);
  }

  return group;
}

/* ── 소품 ─────────────────────────────────────────────────── */

export function plant(scale = 1, color = C.green) {
  const g = new THREE.Group();
  const potMat = clay('#e7d3ba', { roughness: 0.95 });
  const pot = cyl(0.19 * scale, 0.15 * scale, 0.28 * scale, potMat, 0, 0.14 * scale, 0, 14);
  g.add(pot);
  g.add(cyl(0.2 * scale, 0.2 * scale, 0.04 * scale, clay('#c9a37a'), 0, 0.29 * scale, 0, 14));
  const leafMat = clay(color, { roughness: 0.92 });
  const leafMat2 = clay(shade(color, -0.08), { roughness: 0.92 });
  const leaves = [
    [0, 0.52, 0, 0.21], [0.16, 0.44, 0.05, 0.15], [-0.15, 0.46, -0.04, 0.16],
    [0.06, 0.6, -0.12, 0.13], [-0.08, 0.62, 0.11, 0.12],
  ];
  leaves.forEach((l, i) => {
    const leaf = ball(l[3] * scale, i % 2 ? leafMat2 : leafMat, l[0] * scale, l[1] * scale, l[2] * scale, 12);
    leaf.scale.set(1, 0.82, 1);
    g.add(leaf);
  });
  g.add(contactShadow(0.7 * scale, 0.7 * scale, 0.7));
  g.name = 'plant';
  return g;
}

export function pendantLamp(color = C.amber, height = 1.0) {
  const g = new THREE.Group();
  const cordMat = clay('#6d5a4a', { roughness: 0.9 });
  g.add(cyl(0.012, 0.012, height, cordMat, 0, height / 2, 0, 6));
  const shadeMat = clay(color, { roughness: 0.55 });
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.26, 18, 1, true), shadeMat);
  shade.position.y = -0.02;
  shade.material.side = THREE.DoubleSide;
  g.add(shade);
  const bulb = ball(0.085, clay('#fff3d2', { emissive: '#ffd98a', emissiveIntensity: 1.4, roughness: 0.4 }), 0, -0.12, 0, 12);
  g.add(bulb);
  const light = new THREE.PointLight(0xffdca8, 0.85, 6.5, 1.6);
  light.position.y = -0.2;
  g.add(light);
  g.userData.lampLight = light;
  g.name = 'pendant';
  return g;
}

export function floorLamp(color = '#f3e0c4') {
  const g = new THREE.Group();
  const stem = clay(C.walnut, { roughness: 0.8 });
  g.add(cyl(0.22, 0.26, 0.05, stem, 0, 0.025, 0, 16));
  g.add(cyl(0.03, 0.03, 1.18, stem, 0, 0.6, 0, 8));
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.32, 18, 1, true), clay(color, { roughness: 0.7 }));
  shade.material.side = THREE.DoubleSide;
  shade.position.y = 1.26;
  g.add(shade);
  const bulb = ball(0.07, clay('#fff6dc', { emissive: '#ffd98a', emissiveIntensity: 1.5 }), 0, 1.2, 0, 10);
  g.add(bulb);
  const light = new THREE.PointLight(0xffd9a6, 0.6, 4.6, 1.8);
  light.position.y = 1.2;
  g.add(light);
  g.userData.lampLight = light;
  g.add(contactShadow(0.8, 0.8, 0.6));
  g.name = 'floorLamp';
  return g;
}

export function mugSet(color = C.mint) {
  const g = new THREE.Group();
  g.add(cyl(0.055, 0.045, 0.09, clay(color), 0, 0.045, 0, 12));
  g.add(cyl(0.02, 0.02, 0.07, clay(shade(color, -0.1)), 0, 0.05, 0.08, 8));
  const coffee = cyl(0.048, 0.048, 0.012, clay('#7a4c2e'), 0, 0.088, 0, 12);
  g.add(coffee);
  return g;
}

export function keyboard(width = 0.62) {
  const g = new THREE.Group();
  g.add(box(width, 0.022, 0.19, clay('#e8e2d6', { roughness: 0.8 }), 0, 0.011, 0));
  const keyMat = clay('#fbf7ef', { roughness: 0.7 });
  const cols = 8;
  const rows = 3;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const k = box(width / cols * 0.78, 0.012, 0.045, keyMat, -width / 2 + (c + 0.5) * (width / cols), 0.026, -0.05 + r * 0.05);
      g.add(k);
    }
  }
  return g;
}

export function laptop(color = '#dfd8cc') {
  const g = new THREE.Group();
  g.add(box(0.52, 0.022, 0.36, clay(color, { roughness: 0.7 }), 0, 0.011, 0));
  g.add(box(0.46, 0.006, 0.13, clay('#f7f2e8'), 0, 0.03, -0.03));
  const lid = new THREE.Group();
  lid.position.set(0, 0.012, -0.18);
  lid.rotation.x = -0.28;
  const screen = box(0.52, 0.34, 0.014, clay('#3a4152', { roughness: 0.5 }), 0, 0.17, 0);
  lid.add(screen);
  const glow = plane(0.46, 0.29, clay('#ffffff', { map: dashboardTexture('code'), roughness: 0.6 }), 0, 0.17, 0.009);
  lid.add(glow);
  g.add(lid);
  return g;
}

export function chair(color = '#e7dccb', accent = '#c9a37a') {
  const g = new THREE.Group();
  const seatMat = clay(color, { roughness: 0.92 });
  const frameMat = clay(accent, { roughness: 0.85 });
  g.add(box(0.46, 0.07, 0.44, seatMat, 0, 0.42, 0));
  const back = box(0.46, 0.4, 0.07, seatMat, 0, 0.63, -0.19);
  back.name = 'chairBack';
  g.add(back);
  g.add(box(0.03, 0.3, 0.03, frameMat, 0, 0.22, -0.17));
  g.add(cyl(0.03, 0.03, 0.12, frameMat, 0, 0.16, -0.17, 6));
  // 다리
  [[-0.18, -0.16], [0.18, -0.16], [-0.18, 0.16], [0.18, 0.16]].forEach(([x, z]) => {
    g.add(cyl(0.022, 0.022, 0.3, frameMat, x, 0.16, z, 6));
  });
  g.add(contactShadow(0.62, 0.62, 0.55));
  g.name = 'chair';
  return g;
}

export function stool(color = '#e3c9a6') {
  const g = new THREE.Group();
  g.add(cyl(0.19, 0.17, 0.06, clay(color), 0, 0.46, 0, 14));
  g.add(cyl(0.03, 0.03, 0.44, clay(C.walnut), 0, 0.22, 0, 8));
  g.add(cyl(0.16, 0.18, 0.03, clay(shade(color, -0.06)), 0, 0.015, 0, 12));
  g.add(contactShadow(0.45, 0.45, 0.5));
  return g;
}

export function armchair(color = C.rose) {
  const g = new THREE.Group();
  const mat = clay(color, { roughness: 0.95 });
  g.add(box(0.82, 0.3, 0.72, mat, 0, 0.26, 0));
  g.add(box(0.82, 0.42, 0.2, mat, 0, 0.55, -0.26));
  g.add(box(0.16, 0.34, 0.66, mat, -0.45, 0.4, 0));
  g.add(box(0.16, 0.34, 0.66, mat, 0.45, 0.4, 0));
  const cushion = box(0.66, 0.14, 0.56, clay(shade(color, 0.08)), 0, 0.42, 0.04);
  g.add(cushion);
  g.add(contactShadow(1.0, 0.9, 0.6));
  g.name = 'armchair';
  return g;
}

export function sofa(color = '#cfd9c4') {
  const g = new THREE.Group();
  const mat = clay(color, { roughness: 0.96 });
  g.add(box(1.9, 0.34, 0.82, mat, 0, 0.28, 0));
  g.add(box(1.9, 0.46, 0.18, mat, 0, 0.6, -0.33));
  g.add(box(0.18, 0.42, 0.8, mat, -0.93, 0.44, 0));
  g.add(box(0.18, 0.42, 0.8, mat, 0.93, 0.44, 0));
  // 쿠션
  g.add(box(0.54, 0.16, 0.66, clay(shade(color, 0.07)), -0.46, 0.5, 0.02));
  g.add(box(0.54, 0.16, 0.66, clay(shade(color, 0.07)), 0.46, 0.5, 0.02));
  g.add(box(0.34, 0.3, 0.1, clay(C.butter), -0.6, 0.62, -0.22));
  g.add(box(0.34, 0.3, 0.1, clay(C.peach), 0.62, 0.62, -0.22));
  g.add(contactShadow(2.1, 1.0, 0.6));
  g.name = 'sofa';
  return g;
}

export function daybed(color = '#e9d9c4') {
  const g = new THREE.Group();
  const mat = clay(color, { roughness: 0.95 });
  g.add(box(1.7, 0.26, 0.78, mat, 0, 0.2, 0));
  g.add(box(1.7, 0.36, 0.16, mat, 0, 0.46, -0.31));
  g.add(box(1.5, 0.12, 0.6, clay(C.cream), 0, 0.38, 0.04));
  g.add(box(0.42, 0.12, 0.3, clay(C.sky), -0.5, 0.46, 0.05));
  g.add(contactShadow(1.9, 0.95, 0.55));
  g.name = 'daybed';
  return g;
}

export function roundTable(radius = 0.52, height = 0.72, color = C.wood) {
  const g = new THREE.Group();
  g.add(cyl(radius, radius, 0.06, clay(color, { roughness: 0.85 }), 0, height, 0, 20));
  g.add(cyl(0.07, 0.07, height - 0.06, clay(C.walnut), 0, (height - 0.06) / 2, 0, 10));
  g.add(cyl(0.3, 0.34, 0.05, clay(C.walnut), 0, 0.025, 0, 16));
  g.add(contactShadow(radius * 2.4, radius * 2.4, 0.5));
  g.name = 'table';
  return g;
}

export function longTable(w = 2.4, d = 0.95, color = C.wood) {
  const g = new THREE.Group();
  g.add(board(w, 0.07, d, clay(color, { roughness: 0.86 }), 0, 0.72, 0, 0.04));
  [[-w / 2 + 0.16, -d / 2 + 0.12], [w / 2 - 0.16, -d / 2 + 0.12], [-w / 2 + 0.16, d / 2 - 0.12], [w / 2 - 0.16, d / 2 - 0.12]].forEach(([x, z]) => {
    g.add(box(0.09, 0.72, 0.09, clay(C.walnut), x, 0.36, z));
  });
  g.add(contactShadow(w * 1.1, d * 1.6, 0.45));
  g.name = 'longTable';
  return g;
}

export function shelf(w = 1.8, h = 1.6, d = 0.32, color = C.wood) {
  const g = new THREE.Group();
  const mat = clay(color, { roughness: 0.88 });
  g.add(box(0.06, h, d, mat, -w / 2, h / 2, 0));
  g.add(box(0.06, h, d, mat, w / 2, h / 2, 0));
  g.add(box(w, 0.06, d, mat, 0, h, 0));
  [0.28, 0.72, 1.16].forEach((y) => g.add(box(w, 0.05, d * 0.92, mat, 0, y, 0)));
  g.name = 'shelf';
  return g;
}

export function bookRow(count = 6, width = 1.5, palette = [C.mint, C.butter, C.rose, C.lilac, C.sky, C.peach]) {
  const g = new THREE.Group();
  const bookW = width / count;
  for (let i = 0; i < count; i += 1) {
    const h = 0.24 + ((i * 7) % 5) * 0.025;
    const b = box(bookW * 0.82, h, 0.18, clay(palette[i % palette.length], { roughness: 0.9 }), -width / 2 + (i + 0.5) * bookW, h / 2, 0);
    g.add(b);
  }
  return g;
}

export function trophy(color = '#e6c06a', height = 0.4) {
  const g = new THREE.Group();
  const metal = clay(color, { roughness: 0.35, metalness: 0.55 });
  g.add(box(0.16, 0.05, 0.16, clay('#5b4a3a'), 0, 0.025, 0));
  g.add(cyl(0.03, 0.05, 0.1, metal, 0, 0.1, 0, 12));
  const cup = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.02, 0),
    new THREE.Vector2(0.11, 0.05),
    new THREE.Vector2(0.12, 0.14),
  ], 14), metal);
  cup.position.y = 0.15;
  g.add(cup);
  g.add(ball(0.035, metal, 0, height, 0, 10));
  return g;
}

export function coffeeCounter(w = 3.0, d = 0.62, h = 1.02) {
  const g = new THREE.Group();
  g.add(board(w, h, d, clay(C.wood, { roughness: 0.86 }), 0, h / 2, 0, 0.05));
  g.add(board(w + 0.06, 0.07, d + 0.06, clay(C.walnut, { roughness: 0.8 }), 0, h + 0.02, 0, 0.04));
  // 앞면 패널
  g.add(box(w * 0.9, h * 0.6, 0.04, clay(shade(C.wood, -0.06), { roughness: 0.9 }), 0, h * 0.42, d / 2 + 0.01));
  g.name = 'coffeeCounter';
  return g;
}

export function espressoMachine(color = '#9fb2a8') {
  const g = new THREE.Group();
  const body = clay(color, { roughness: 0.45, metalness: 0.25 });
  g.add(box(0.62, 0.34, 0.4, body, 0, 0.17, 0));
  g.add(box(0.66, 0.06, 0.42, clay('#4c5a55', { metalness: 0.4, roughness: 0.4 }), 0, 0.36, 0));
  g.add(cyl(0.05, 0.05, 0.12, clay('#d8d2c6'), -0.16, 0.06, 0.22, 10));
  g.add(cyl(0.05, 0.05, 0.12, clay('#d8d2c6'), 0.16, 0.06, 0.22, 10));
  g.add(box(0.18, 0.05, 0.2, clay('#6d7c76', { metalness: 0.3 }), 0, 0.02, 0.24));
  g.add(ball(0.03, clay('#f0b4c4'), 0.24, 0.3, 0.19, 8));
  return g;
}

export function dessertCase(w = 1.4) {
  const g = new THREE.Group();
  g.add(board(w, 0.62, 0.54, clay('#f3e7d6', { roughness: 0.8 }), 0, 0.31, 0, 0.05));
  const glassMat = clay(C.glass, { opacity: 0.34, roughness: 0.15, transparent: true });
  g.add(board(w * 0.94, 0.34, 0.5, glassMat, 0, 0.76, 0, 0.03));
  g.add(board(w, 0.06, 0.56, clay('#e6d6c1'), 0, 0.95, 0, 0.03));
  // 디저트
  const colors = [C.rose, C.butter, C.mint, C.peach, C.lilac];
  for (let i = 0; i < 5; i += 1) {
    g.add(cyl(0.075, 0.06, 0.09, clay(colors[i % colors.length]), -w / 2 + 0.18 + i * (w - 0.36) / 4, 0.66, 0, 10));
    g.add(ball(0.03, clay('#fff3e0'), -w / 2 + 0.18 + i * (w - 0.36) / 4, 0.72, 0, 8));
  }
  g.add(contactShadow(w * 1.2, 0.9, 0.45));
  g.name = 'dessertCase';
  return g;
}

export function fridge(w = 0.8, h = 1.7, color = '#e9e1d4') {
  const g = new THREE.Group();
  g.add(board(w, h, 0.66, clay(color, { roughness: 0.5 }), 0, h / 2, 0, 0.06));
  g.add(box(0.03, 0.5, 0.03, clay('#b9ad9c', { metalness: 0.4 }), w / 2 - 0.09, h * 0.62, 0.34));
  g.add(box(w * 0.86, 0.02, 0.02, clay('#d6cbb9'), 0, h * 0.68, 0.34));
  g.add(box(0.16, 0.1, 0.02, clay('#a9d6c4'), -w / 2 + 0.16, h * 0.82, 0.34));
  g.add(contactShadow(w * 1.5, 1.1, 0.45));
  g.name = 'fridge';
  return g;
}

export function waterPurifier() {
  const g = new THREE.Group();
  g.add(board(0.34, 0.9, 0.34, clay('#f2ece1', { roughness: 0.5 }), 0, 0.45, 0, 0.05));
  g.add(cyl(0.06, 0.06, 0.05, clay('#8fb8c9'), 0, 0.55, 0.19, 10));
  g.add(box(0.2, 0.06, 0.02, clay('#5b6d75'), 0, 0.76, 0.18));
  g.add(ball(0.035, clay('#a9d6c4'), 0, 0.93, 0, 8));
  return g;
}

export function pantryCounter(w = 2.2) {
  const g = new THREE.Group();
  g.add(board(w, 0.94, 0.58, clay(C.wood, { roughness: 0.86 }), 0, 0.47, 0, 0.05));
  g.add(board(w + 0.05, 0.06, 0.62, clay(C.walnut), 0, 0.95, 0, 0.03));
  g.add(box(0.36, 0.02, 0.3, clay('#b9c6c2', { metalness: 0.4, roughness: 0.35 }), -w * 0.22, 0.99, 0));
  g.add(cyl(0.03, 0.03, 0.22, clay('#b9c6c2', { metalness: 0.5 }), -w * 0.22, 1.1, -0.16, 8));
  // 머그 진열
  for (let i = 0; i < 4; i += 1) {
    const mug = mugSet([C.mint, C.butter, C.rose, C.sky][i % 4]);
    mug.position.set(w * 0.1 + (i % 2) * 0.2, 0.98, -0.08 + Math.floor(i / 2) * 0.2);
    mug.scale.setScalar(0.9);
    g.add(mug);
  }
  g.add(contactShadow(w * 1.15, 0.9, 0.45));
  g.name = 'pantryCounter';
  return g;
}

export function glassWall(w, h, opts = {}) {
  const g = new THREE.Group();
  const frameMat = clay(opts.frame || '#c9a57c', { roughness: 0.7 });
  const glassMat = clay(C.glass, { opacity: opts.opacity !== undefined ? opts.opacity : 0.14, roughness: 0.05, metalness: 0.1, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const panes = opts.panes || Math.max(2, Math.round(w / 1.0));
  const paneW = w / panes;
  for (let i = 0; i < panes; i += 1) {
    g.add(board(paneW * 0.94, h - 0.1, 0.03, glassMat, -w / 2 + (i + 0.5) * paneW, h / 2, 0, 0.02));
    g.add(box(0.05, h, 0.07, frameMat, -w / 2 + i * paneW, h / 2, 0));
  }
  g.add(box(0.05, h, 0.07, frameMat, w / 2, h / 2, 0));
  g.add(box(w, 0.07, 0.08, frameMat, 0, h, 0));
  g.add(box(w, 0.06, 0.08, frameMat, 0, 0.03, 0));
  g.name = 'glassWall';
  return g;
}

export function wallSign(text, sub, opts = {}) {
  const g = new THREE.Group();
  const tex = signTexture(text, { sub, w: 512, h: sub ? 180 : 140, bg: opts.bg || '#2b3140', fg: opts.fg || '#fff6e6', accent: opts.accent || C.mint, border: opts.border, glow: opts.glow, radius: 24 });
  const w = opts.w || 2.0;
  const h = opts.h || w * (sub ? 0.35 : 0.27);
  g.add(board(w, h, 0.06, clay('#2b3140', { roughness: 0.6 }), 0, 0, 0, 0.05));
  const face = plane(w * 0.96, h * 0.94, clay('#ffffff', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: opts.glow ? 0.55 : 0.08, roughness: 0.7 }), 0, 0, 0.035);
  face.name = 'signFace';
  g.add(face);
  g.name = 'wallSign';
  return g;
}

export function wallBoard(tex, w = 2.6, h = 1.6) {
  const g = new THREE.Group();
  g.add(board(w, h, 0.05, clay(C.walnut, { roughness: 0.82 }), 0, 0, 0, 0.04));
  const face = plane(w * 0.96, h * 0.95, clay('#ffffff', { map: tex, roughness: 0.9 }), 0, 0, 0.032);
  face.name = 'boardFace';
  g.add(face);
  g.name = 'wallBoard';
  return g;
}

export function paperStack(count = 4) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i += 1) {
    const p = board(0.3, 0.006, 0.22, clay(i % 2 ? '#fffaf0' : '#f6efe2'), 0, i * 0.008, 0, 0.005);
    p.rotation.y = (i % 3 - 1) * 0.05;
    g.add(p);
  }
  return g;
}

export function stamp() {
  const g = new THREE.Group();
  g.add(cyl(0.035, 0.045, 0.08, clay(C.walnut), 0, 0.04, 0, 10));
  g.add(cyl(0.05, 0.05, 0.03, clay('#c9563f'), 0, 0.095, 0, 10));
  return g;
}

export function doormat(w = 1.5, h = 0.7) {
  const canvas = makeCanvas(256, 128);
  const ctx = canvas.getContext('2d');
  if (ctx && ctx.fillRect) {
    ctx.fillStyle = '#e4cdae';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#c9a97f';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 112);
    ctx.fillStyle = '#8a6a48';
    ctx.font = '800 34px "SuSuGothicMW", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WELCOME', 128, 66);
  }
  const g = new THREE.Group();
  const mat = plane(w, h, clay('#ffffff', { map: canvasTexture(canvas), roughness: 1 }), 0, 0.022, 0);
  mat.rotation.x = -Math.PI / 2;
  g.add(mat);
  g.name = 'doormat';
  return g;
}

export function neonSign(text, opts = {}) {
  const g = new THREE.Group();
  const tex = signTexture(text, { w: 512, h: 150, bg: '#221f2b', fg: '#fff2d6', accent: opts.accent || C.mint, glow: true, border: true, radius: 22 });
  const w = opts.w || 1.8;
  const h = w * 0.29;
  const face = plane(w, h, clay('#ffffff', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 1.15, roughness: 0.5 }), 0, 0, 0.02);
  face.name = 'neonFace';
  g.add(board(w * 1.04, h * 1.1, 0.05, clay('#2a2430', { roughness: 0.6 }), 0, 0, 0, 0.03));
  g.add(face);
  const glow = new THREE.PointLight(new THREE.Color(opts.accent || C.mint), 0.5, 3.4, 2);
  glow.position.z = 0.3;
  g.add(glow);
  g.name = 'neonSign';
  return g;
}

export function whiteboard(w = 2.2, h = 1.3) {
  const g = new THREE.Group();
  g.add(board(w, h, 0.05, clay('#f7f4ec'), 0, 0, 0, 0.03));
  g.add(box(w + 0.06, 0.04, 0.07, clay('#cfc6b7'), 0, h / 2, 0));
  g.add(box(w + 0.06, 0.03, 0.18, clay('#cfc6b7'), 0, -h / 2 + 0.06, 0.06));
  const sketchMat = clay('#9fb6c9', { roughness: 0.9 });
  g.add(box(w * 0.3, h * 0.34, 0.01, sketchMat, -w * 0.24, h * 0.14, 0.03));
  g.add(box(w * 0.22, h * 0.22, 0.01, sketchMat, w * 0.16, -h * 0.1, 0.03));
  g.add(cyl(0.012, 0.012, 0.1, clay(C.rose), w * 0.34, h * 0.3, 0.04, 6));
  g.name = 'whiteboard';
  return g;
}

export function easel(w = 1.1, h = 1.3) {
  const g = new THREE.Group();
  const woodMat = clay(C.wood, { roughness: 0.86 });
  g.add(box(0.05, h, 0.05, woodMat, -w / 2, h / 2, 0.08));
  g.add(box(0.05, h, 0.05, woodMat, w / 2, h / 2, 0.08));
  g.add(box(0.05, h * 1.02, 0.05, woodMat, 0, h / 2, -0.16));
  const canvas = board(w * 0.9, h * 0.62, 0.04, clay('#fffaf1', { roughness: 0.95 }), 0, h * 0.62, 0.1, 0.02);
  g.add(canvas);
  const paintColors = [C.rose, C.butter, C.mint, C.lilac];
  paintColors.forEach((c, i) => {
    g.add(ball(0.06 + (i % 2) * 0.02, clay(c), -w * 0.25 + i * w * 0.17, h * 0.62 + 0.06, 0.13, 10));
  });
  g.name = 'easel';
  return g;
}

export function serverRack(h = 1.7) {
  const g = new THREE.Group();
  g.add(board(0.66, h, 0.62, clay('#4b5563', { roughness: 0.55 }), 0, h / 2, 0, 0.05));
  for (let i = 0; i < 6; i += 1) {
    g.add(box(0.54, 0.16, 0.02, clay('#5d6b7d', { roughness: 0.5 }), 0, 0.18 + i * 0.25, 0.32));
    g.add(ball(0.018, clay(i % 3 === 0 ? '#8fe0a6' : '#f2d27a', { emissive: i % 3 === 0 ? '#3fbf74' : '#c9a23a', emissiveIntensity: 1.2 }), 0.19, 0.21 + i * 0.25, 0.335, 6));
  }
  g.add(contactShadow(0.9, 0.85, 0.5));
  g.name = 'serverRack';
  return g;
}

export function approvalPapers() {
  const g = new THREE.Group();
  g.add(board(0.45, 0.02, 0.32, clay('#f4e7d3'), 0, 0, 0, 0.01));
  g.add(box(0.34, 0.06, 0.02, clay('#c9563f'), -0.02, 0.04, -0.08));
  g.add(box(0.28, 0.02, 0.02, clay('#8fb8c9'), 0.03, 0.06, 0.06));
  g.add(cyl(0.06, 0.06, 0.01, clay('#d8c4a6'), 0.14, 0.02, 0.1, 12));
  return g;
}

/* ── 마스코트 (클레이 캐릭터) ─────────────────────────────── */

const KIND_EARS = {
  bear: 'round', bunny: 'long', cat: 'triangle', fox: 'fox', duck: 'none',
  sprout: 'leaf', dino: 'spikes', penguin: 'none', pickle: 'leaf', turtle: 'leaf',
};

function limbPivot(parent, x, y, z) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  return pivot;
}

/**
 * 말랑한 3D 클레이 마스코트를 만듭니다.
 * conf: { kind, color, accessory, scale, name }
 */
export function makeMascot(conf = {}) {
  const kind = KIND_EARS[conf.kind] ? conf.kind : 'bear';
  const scale = conf.scale || 1;
  const color = conf.color || {
    bear: '#f6cf82', bunny: '#c9bce8', cat: '#f6c3a4', fox: '#f0b083',
    duck: '#f8e19a', sprout: '#a9d6c4', dino: '#c6b8ea', penguin: '#bcd6e6', pickle: '#9ccf9a',
    turtle: '#9edba1',
  }[kind];
  const accent = conf.accent || shade(color, -0.1);
  const skin = clay(color, { roughness: 0.98 });
  const skinDark = clay(accent, { roughness: 0.98 });
  const cream = clay('#fff7e6', { roughness: 0.95 });
  const ink = clay('#3d3230', { roughness: 0.7 });
  const pink = clay('#f5a8bb', { roughness: 0.9 });

  const root = new THREE.Group();
  root.name = 'mascot-' + kind;
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bodyR = 0.245 * scale;
  const body = ball(bodyR, skin, 0, bodyR * 1.06, 0, 22);
  body.scale.set(1, 1.14, 0.94);
  body.name = 'mascotBody';
  bodyGroup.add(body);

  if (kind === 'penguin') {
    const belly = ball(bodyR * 0.78, cream, 0, bodyR * 0.98, bodyR * 0.34, 18);
    belly.scale.set(0.92, 1.02, 0.55);
    bodyGroup.add(belly);
  }
  if (kind === 'turtle') {
    // 거북이 등껍질 (초록 돔 + 테두리 림 + 마디 돌기)
    const shellColor = conf.shellColor || '#3f7c4c';
    const shellMat = clay(shellColor, { roughness: 0.92 });
    const shellRimMat = clay(shade(shellColor, 0.08), { roughness: 0.9 });
    const shell = ball(bodyR * 0.9, shellMat, 0, bodyR * 1.05, -bodyR * 0.52, 16);
    shell.scale.set(0.96, 1.1, 0.65);
    shell.name = 'turtleShell';
    bodyGroup.add(shell);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(bodyR * 0.74, 0.034 * scale, 6, 16), shellRimMat);
    rim.position.set(0, bodyR * 1.05, -bodyR * 0.58);
    rim.rotation.x = Math.PI / 2;
    bodyGroup.add(rim);

    for (let i = 0; i < 3; i += 1) {
      const plate = ball(0.046 * scale, shellRimMat, (i - 1) * 0.09 * scale, bodyR * (1.05 + (i === 1 ? 0.05 : -0.04)), -bodyR * 0.82, 8);
      bodyGroup.add(plate);
    }
  }
  if (kind === 'pickle') {
    // 오이/피클 돌기
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const bump = ball(0.045 * scale, skinDark, Math.cos(a) * bodyR * 0.78, bodyR * (0.7 + (i % 3) * 0.22), Math.sin(a) * bodyR * 0.6, 8);
      bodyGroup.add(bump);
    }
  }

  // 얼굴 (head 그룹이 살짝 기울 수 있게)
  const head = new THREE.Group();
  head.position.set(0, bodyR * 1.24, 0);
  bodyGroup.add(head);

  const faceZ = bodyR * 0.82;
  const eyeY = 0.035 * scale;
  const eyeX = 0.088 * scale;
  const eyeR = 0.032 * scale;
  const eyes = [];
  [-1, 1].forEach((side) => {
    const eye = ball(eyeR, ink, side * eyeX, eyeY, faceZ, 12);
    eye.scale.set(1, 1.12, 0.6);
    eye.name = side < 0 ? 'eyeL' : 'eyeR';
    head.add(eye);
    eyes.push(eye);
    const shine = ball(eyeR * 0.36, clay('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.35 }), side * eyeX + 0.008 * scale, eyeY + 0.012 * scale, faceZ + eyeR * 0.5, 8);
    head.add(shine);
    // 볼터치
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.045 * scale, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color('#f39aae'), transparent: true, opacity: 0.55, depthWrite: false }));
    blush.position.set(side * (eyeX + 0.062 * scale), -0.032 * scale, faceZ + 0.008);
    blush.scale.x = 1.15;
    head.add(blush);
  });

  if (kind === 'duck' || kind === 'penguin') {
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045 * scale, 0.09 * scale, 10), clay('#f2a54a'));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.03 * scale, faceZ + 0.03 * scale);
    head.add(beak);
  } else if (kind === 'cat' || kind === 'fox') {
    // 입 + 수염
    const whiskerMat = clay('#8a7a68', { roughness: 0.8 });
    [-1, 1].forEach((side) => {
      for (let i = 0; i < 2; i += 1) {
        const whisker = cyl(0.004, 0.004, 0.11 * scale, whiskerMat, side * (0.11 * scale), -0.035 * scale + i * 0.02 * scale, faceZ * 0.95, 4);
        whisker.rotation.z = side * (Math.PI / 2 - (i === 0 ? 0.12 : -0.12));
        head.add(whisker);
      }
    });
    const nose = ball(0.016 * scale, pink, 0, -0.012 * scale, faceZ + 0.012, 8);
    head.add(nose);
  } else {
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.032 * scale, 0.008 * scale, 6, 12, Math.PI), ink);
    mouth.rotation.set(0, 0, Math.PI);
    mouth.position.set(0, -0.026 * scale, faceZ + 0.006);
    head.add(mouth);
  }

  // 귀·머리 장식
  const ears = KIND_EARS[kind];
  if (ears === 'round') {
    [-1, 1].forEach((side) => {
      const ear = ball(0.075 * scale, skin, side * 0.135 * scale, 0.19 * scale, -0.02 * scale, 14);
      ear.scale.set(1, 0.95, 0.7);
      head.add(ear);
      const inner = ball(0.045 * scale, pink, side * 0.135 * scale, 0.19 * scale, 0.012 * scale, 10);
      inner.scale.set(1, 1, 0.4);
      head.add(inner);
    });
  } else if (ears === 'long') {
    [-1, 1].forEach((side) => {
      const ear = capsule(0.055 * scale, 0.14 * scale, skin, side * 0.085 * scale, 0.27 * scale, -0.01);
      ear.rotation.z = side * 0.16;
      head.add(ear);
      const inner = capsule(0.03 * scale, 0.1 * scale, pink, side * 0.085 * scale, 0.27 * scale, 0.03);
      inner.rotation.z = side * 0.16;
      head.add(inner);
    });
  } else if (ears === 'triangle' || ears === 'fox') {
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.072 * scale, 0.16 * scale, 10), ears === 'fox' ? skinDark : skin);
      ear.position.set(side * 0.125 * scale, 0.19 * scale, 0);
      ear.rotation.z = side * -0.16;
      head.add(ear);
      if (ears === 'fox') {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035 * scale, 0.06 * scale, 8), cream);
        tip.position.set(side * 0.14 * scale, 0.26 * scale, 0);
        tip.rotation.z = side * -0.16;
        head.add(tip);
      }
    });
  } else if (ears === 'leaf') {
    const stem = cyl(0.012 * scale, 0.012 * scale, 0.1 * scale, clay('#7fae6d'), 0, 0.25 * scale, 0, 6);
    head.add(stem);
    const leaf = ball(0.09 * scale, clay('#8fc97f', { roughness: 0.95 }), 0.05 * scale, 0.32 * scale, 0, 12);
    leaf.scale.set(1.5, 0.36, 0.9);
    leaf.rotation.z = -0.5;
    head.add(leaf);
  } else if (ears === 'spikes') {
    [-0.13, 0, 0.13].forEach((x, i) => {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045 * scale, 0.1 * scale, 8), skinDark);
      spike.position.set(x * scale, (0.23 - Math.abs(i - 1) * 0.02) * scale, -0.06 * scale);
      head.add(spike);
    });
  }

  // 액세서리
  const accessory = conf.accessory || 'none';
  if (accessory === 'glasses') {
    [-1, 1].forEach((side) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055 * scale, 0.008 * scale, 6, 16), clay('#4a4038', { roughness: 0.6 }));
      ring.position.set(side * eyeX, eyeY, faceZ + 0.012);
      head.add(ring);
    });
    head.add(box(0.05 * scale, 0.008 * scale, 0.008 * scale, clay('#4a4038'), 0, eyeY, faceZ + 0.012));
  } else if (accessory === 'headset') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.16 * scale, 0.014 * scale, 6, 18, Math.PI), clay('#5b6d75', { roughness: 0.6 }));
    band.position.set(0, 0.03 * scale, 0);
    band.rotation.set(0, 0, 0);
    head.add(band);
    [-1, 1].forEach((side) => {
      const pad = ball(0.045 * scale, clay('#5b6d75', { roughness: 0.6 }), side * 0.16 * scale, 0.02 * scale, 0, 10);
      pad.scale.set(0.7, 1, 1);
      head.add(pad);
    });
    const mic = cyl(0.007 * scale, 0.007 * scale, 0.12 * scale, clay('#5b6d75'), 0.11 * scale, -0.08 * scale, 0.1 * scale, 5);
    mic.rotation.z = 0.7;
    head.add(mic);
  } else if (accessory === 'necktie') {
    const knot = box(0.06 * scale, 0.05 * scale, 0.03 * scale, clay('#4a6fa5'), 0, -0.11 * scale, bodyR * 0.88);
    bodyGroup.add(knot);
    const tie = new THREE.Mesh(new THREE.ConeGeometry(0.05 * scale, 0.16 * scale, 4), clay('#4a6fa5'));
    tie.rotation.x = Math.PI;
    tie.position.set(0, -0.22 * scale, bodyR * 0.86);
    bodyGroup.add(tie);
  }

  // 팔 (타이핑·인사)
  const armMat = kind === 'penguin' ? skinDark : skin;
  const armL = limbPivot(bodyGroup, -bodyR * 0.92, bodyR * 0.98, 0);
  const armR = limbPivot(bodyGroup, bodyR * 0.92, bodyR * 0.98, 0);
  const armGeoR = 0.062 * scale;
  const armLen = 0.09 * scale;
  const armMeshL = capsule(armGeoR, armLen, armMat, 0, -armLen * 0.7, 0.015);
  const armMeshR = capsule(armGeoR, armLen, armMat, 0, -armLen * 0.7, 0.015);
  armMeshL.name = 'armLMesh';
  armMeshR.name = 'armRMesh';
  armL.add(armMeshL);
  armR.add(armMeshR);
  armL.rotation.z = 0.3;
  armR.rotation.z = -0.3;

  // 발
  const footL = ball(0.075 * scale, kind === 'duck' ? clay('#f2a54a') : skinDark, -0.095 * scale, -bodyR * 0.92, 0.11 * scale, 12);
  footL.scale.set(1, 0.55, 1.25);
  const footR = footL.clone();
  footR.position.x = 0.095 * scale;
  bodyGroup.add(footL);
  bodyGroup.add(footR);

  if (kind === 'fox') {
    const tail = capsule(0.07 * scale, 0.2 * scale, skin, 0, -0.02 * scale, -bodyR * 0.95);
    tail.rotation.x = 0.9;
    bodyGroup.add(tail);
    const tailTip = ball(0.055 * scale, cream, 0, -0.12 * scale, -bodyR * 1.25, 10);
    bodyGroup.add(tailTip);
  }

  // 반짝이 (완료)
  const sparkles = new THREE.Group();
  sparkles.visible = false;
  for (let i = 0; i < 5; i += 1) {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.035 * scale, 0), clay('#ffe9a8', { emissive: '#ffd76a', emissiveIntensity: 1.2 }));
    const a = (i / 5) * Math.PI * 2;
    star.position.set(Math.cos(a) * 0.34 * scale, 0.3 * scale + (i % 2) * 0.12, Math.sin(a) * 0.3 * scale);
    sparkles.add(star);
  }
  root.add(sparkles);

  // 💤 자는 표시
  const zZz = new THREE.Group();
  zZz.visible = false;
  for (let i = 0; i < 3; i += 1) {
    const z = new THREE.Mesh(new THREE.TorusGeometry(0.05 * scale, 0.011 * scale, 4, 8, Math.PI * 1.4), clay('#8fa6c4', { emissive: '#6f8cb0', emissiveIntensity: 0.4 }));
    z.position.set(0.16 * scale + i * 0.07, 0.48 * scale + i * 0.1, 0.06 * scale);
    z.rotation.set(0.4, i * 0.4, 0.3);
    zZz.add(z);
  }
  root.add(zZz);

  root.add(contactShadow(0.72 * scale, 0.6 * scale, 0.6));

  const character = {
    kind, root, bodyGroup, head, eyes, armL, armR, sparkles, zBubble: zZz,
    footL, footR, name: conf.name || '', color, scale,
    look: null,
  };
  return character;
}
