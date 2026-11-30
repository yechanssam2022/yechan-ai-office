/**
 * 3D 미니어처 AI 비서실
 * ------------------------------------------------------------
 * Three.js(ES 모듈)로 따뜻한 나무 바닥, 창문, 화분, 책상과
 * 귀여운 비서 캐릭터를 그립니다.
 *
 *  - assistants 목록을 받아 책상과 캐릭터를 자동 배치
 *  - 뒤쪽 벽 중앙 상단에 다크 아크릴 네온 사인('느린학습자 배움연구소')을 붙이고,
 *    바로 아래에 '오늘의 메뉴' 네온 팻말(누르면 급식 상세 모달)을 답니다
 *  - 왼쪽 앞 코너에 파티션·타일 바닥으로 나뉜 탕비실(팬트리) 존을 둠
 *  - 사무실을 14.4m × 11.6m 로 넓혀 주요 통로를 1.5~2.0m 로 확보하고,
 *    앞쪽 전체를 스타벅스 감성 사내 카페('☕ 스타 오피스 카페')로 꾸밉니다:
 *    딥 그린(#1E3932·#00704A) 포인트 월 + 오크 바닥 + 황동 펜던트,
 *    백바 진열(원두·텀블러·머그) + 카운터 바 + 에스프레소 머신 2구 + 그라인더
 *    + 유리 디저트 쇼케이스 + 카페 메뉴보드 + 그린 네온 로고,
 *    원형/사각 우드 테이블 4개 + 마주 보는 의자 8석(넉넉한 통로),
 *    커뮤니티 바 테이블 · 창가 벤치 자리 · 화분.
 *    일이 없는 비서는 카페 의자에 마주 앉아 '☕ 티타임'을 갖고, 소장님도
 *    가끔 내려와 커피를 한 잔 합니다
 *  - 사람끼리 겹치지 않게(교착·진동 없이):
 *      ① 길찾기(A*)에서 다른 사람 자리(0.42m)를 피해 경로를 짭니다
 *      ② 앞 0.8m 에 사람이 있으면 우선순위가 낮은 쪽만 0.45초 멈춰 서고,
 *         이어서 오른쪽으로 반걸음 비키거나 우회 경로를 다시 찾습니다
 *      ③ 1.2초 넘게 걷는데 8cm 도 못 움직이면 다시 길을 찾고,
 *         그래도 안 되면 이번 일을 접고 책상으로 복귀합니다 (제자리 굳음 없음)
 *      ④ 매 프레임 힘으로 밀어내지 않고, 실제로 0.52m 안으로 겹쳤을 때만
 *         한 번에 최대 0.14m 떼어 놓습니다 (앉은 사람은 밀지 않음)
 *  - ☕ 티타임은 목표 카페 의자 0.22m 안에 실제로 도착했을 때만,
 *    업무 보고는 소장실 내부( x ≥ 5.05 && z ≤ 1.35 )에 도착했을 때만 시작합니다.
 *    도중에 막히거나 시간이 넘으면 즉시 책상으로 복귀합니다.
 *  - 오른쪽 구역은 유리·우드 프레임 파티션과 1.4m 열린 출입구로 나눈
 *    소장실(원목 책상·하이백 의자·책장·접견 소파·응접 안락의자)
 *  - status(대기/진행 중/검토 대기/완료)에 따라 움직임이 달라짐
 *  - 대기·완료일 때는 책상에만 있지 않고 책상↔탕비실↔라운지를 걷고,
 *    가까이 마주치면 서로 돌아보며 대화하는 자율 루틴을 돌림
 *  - 소장실에는 남자 소장(정장·넥타이) 캐릭터가 하이백 의자에 앉아 듀얼 모니터를
 *    정면으로 보며 일하고, 직원 관리·탕비실 커피·창가 산책은 의자 옆 통로로
 *    나가서 다닙니다 (의자·시선·모니터·키보드·마우스가 같은 방향)
 *  - 누르면 onDirector() 호출
 *  - 비서들은 주기적으로 소장실 출입구로 들어가 소장님께 보고하고 돌아옴
 *  - 뒤쪽 왼편 휴게실은 파티션 벽 + 1.4m 열린 출입구로 따로 나누고 침대는 하나만 둡니다.
 *    일이 없는 비서(대기·완료)만 빈 침대에 교대로 누워 쉬고(일하는 비서는 취침 금지),
 *    누군가 자면 휴게실 조명이 꺼지고 일어나 나오면 다시 켜집니다
 *  - 소장이 '전체 업무 지시'를 내리면(setFocusMode) 지시 내용에 맞춰 움직입니다:
 *    · "카페에서 티타임" → 모든 비서가 카페 8석으로 걸어가 마주 앉아 ☕ 티타임
 *    · "휴게실에서 낮잠"  → 한 명은 침대에서, 나머지는 라운지·휴게실 쪽에서 휴식
 *    · 그 밖의 업무 지시   → 각자 책상에 앉아 집중 근무 (타이핑 · 지시 말풍선)
 *    종료 시각이 지나면 자동으로 일반 자율 루틴으로 돌아갑니다
 *  - 책상/캐릭터/소장을 누르면 onSelect(id) · onDirector() 호출
 *  - 말풍선 좌표를 onProject()로 알려 주어 HTML 말풍선을 띄움
 */
import * as THREE from 'three';
import { readAvatar, directorAssistant } from './lib/avatar.js';

const COLORS = {
  floor: '#d9ab7a',
  floorDark: '#c08f5d',
  wall: '#f4e5d3',
  wallShade: '#e9d5c0',
  trim: '#fbf3e8',
  wood: '#c98d5a',
  woodDark: '#a46f42',
  metal: '#8d8781',
  paper: '#fffdf7',
  leaf: '#79ad6d',
  leafDark: '#5f9356',
  pot: '#c97b5e',
  rug: '#f1d7c3',
  rugEdge: '#e2b69d',
  sofa: '#8aa79b',
  sofaDark: '#6f8c81',
  cushion: '#f0dfca',
  leather: '#6f4c37',
  leatherDark: '#553a2a',
  brass: '#c9a15f',
  glassTint: '#e4f1ef',
};

/* 캐릭터 스타일별 바지·구두 색 */
const LOOK_COLORS = {
  classic: { trouser: '#43484f', shoe: '#4b3b31' },
  bob: { trouser: '#5b4a44', shoe: '#4b3b31' },
  ponytail: { trouser: '#9c8a72', shoe: '#6b5647' },
  parted: { trouser: '#3f434b', shoe: '#3a2f28' },
  glasses_pro: { trouser: '#3c4048', shoe: '#3a2f28' },
};

/* 소장님 모습: 남성 오피스 룩 (깔끔한 숏컷 · 정장 재킷 · 버건디 넥타이) */
const DIRECTOR_LOOK = directorAssistant();

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function woodTexture() {
  const canvas = makeCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = COLORS.floor;
  ctx.fillRect(0, 0, 512, 512);
  const plank = 64;
  for (let y = 0; y < 512; y += plank) {
    const tone = 0.5 + ((y / plank) % 4) * 0.07;
    ctx.fillStyle = 'rgba(160, 110, 65, ' + (0.06 + tone * 0.05).toFixed(3) + ')';
    ctx.fillRect(0, y, 512, plank);
    ctx.strokeStyle = 'rgba(120, 80, 45, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    // 나뭇결
    for (let i = 0; i < 7; i += 1) {
      const yy = y + 6 + Math.random() * (plank - 12);
      ctx.strokeStyle = 'rgba(140, 95, 55, 0.10)';
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(140, yy + 3, 320, yy - 4, 512, yy + 2);
      ctx.stroke();
    }
    // 이음선
    ctx.strokeStyle = 'rgba(110, 72, 40, 0.18)';
    for (let x = (y / plank) % 2 === 0 ? 0 : 180; x < 512; x += 340) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + plank);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function skyTexture() {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#9fc9e8');
  gradient.addColorStop(0.55, '#cfe4f2');
  gradient.addColorStop(1, '#fbe7c9');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(255, 249, 228, 0.9)';
  ctx.beginPath();
  ctx.arc(190, 70, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  [[60, 80, 34], [95, 92, 26], [230, 140, 30]].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  // 멀리 보이는 나무
  ctx.fillStyle = 'rgba(146, 183, 143, 0.8)';
  [[30, 214, 22], [70, 220, 18], [215, 218, 24]].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function screenTexture(color) {
  const canvas = makeCanvas(256, 160);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fdfaf3';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(12, 8, 74, 10);
  ctx.fillStyle = 'rgba(96, 82, 70, 0.55)';
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect(16, 44 + i * 17, 120 + ((i * 37) % 90), 6);
  }
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(186, 44, 54, 92);
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function standard(color, options = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({
    color: new THREE.Color(color),
    roughness: 0.82,
    metalness: 0.02,
  }, options));
}

/* 러그: 크림 바탕에 테라코타 동심원·점 무늬 */
function rugTexture() {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f6e3ce';
  ctx.fillRect(0, 0, 256, 256);
  const rings = [
    [120, '#e8c3a4'],
    [104, '#f8ecdd'],
    [86, '#dca98c'],
    [70, '#f8ecdd'],
    [50, '#e6b79c'],
    [30, '#f8ecdd'],
  ];
  rings.forEach((ring) => {
    ctx.beginPath();
    ctx.arc(128, 128, ring[0], 0, Math.PI * 2);
    ctx.fillStyle = ring[1];
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(255, 251, 244, 0.9)';
  for (let i = 0; i < 26; i += 1) {
    const angle = (i / 26) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(angle) * 95, 128 + Math.sin(angle) * 95, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(160, 112, 84, 0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* 화이트보드: 손으로 쓴 체크리스트와 작은 막대 그래프 */
function whiteboardTexture() {
  const canvas = makeCanvas(320, 220);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, 320, 220);
  ctx.strokeStyle = 'rgba(140, 160, 170, 0.18)';
  ctx.lineWidth = 1;
  for (let x = 20; x < 320; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 220);
    ctx.stroke();
  }
  for (let y = 20; y < 220; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(320, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#d97a4f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(22, 30);
  ctx.lineTo(150, 30);
  ctx.stroke();
  const checks = ['#43a596', '#e0a13a', '#8f9bd4'];
  checks.forEach((color, i) => {
    const y = 58 + i * 26;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(24, y + 6);
    ctx.lineTo(32, y + 13);
    ctx.lineTo(44, y - 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(96, 82, 70, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(52, y + 4);
    ctx.lineTo(128 + i * 10, y + 4);
    ctx.stroke();
  });
  const bars = [['#8aa79b', 40], ['#d97a4f', 66], ['#e0c07a', 52], ['#8f9bd4', 78]];
  bars.forEach((bar, i) => {
    ctx.fillStyle = bar[0];
    ctx.fillRect(196 + i * 20, 150 - bar[1], 14, bar[1]);
  });
  ctx.strokeStyle = 'rgba(96, 82, 70, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(190, 152);
  ctx.lineTo(285, 152);
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* ── 오늘의 메뉴 팻말 ────────────────────────────────────────
 * 네온 간판 바로 아래에 다는 작은 아크릴 팻말. 메뉴 글자는 벽에 나열하지 않고,
 * 탭하면 앱의 오늘 급식 모달(openMealModal)을 엽니다.
 */
const MEAL_BOARD = {
  canvasWidth: 768,
  canvasHeight: 224,
  width: 1.72,
  height: 0.5,
  centerY: 1.66,
  z: -3.4,
  label: '오늘의 메뉴',
};

function mealFont(weight, px) {
  return weight + ' ' + px + 'px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
}

function drawMealPlacard(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  // 깔끔한 단색 바탕 (담백한 크림) + 얇은 우드 테 — 네온 발광 없음
  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d9c3a2';
  ctx.lineWidth = 6;
  ctx.strokeRect(9, 9, w - 18, h - 18);
  // 또렷한 글씨를 팻말 정확한 가운데에
  ctx.fillStyle = '#3f3529';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = mealFont(700, 60);
  ctx.fillText('🍱 ' + MEAL_BOARD.label, w / 2, h / 2 + 2);
  // 아래쪽 얇은 포인트 선
  ctx.strokeStyle = '#cbb08a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 74, h / 2 + 40);
  ctx.lineTo(w / 2 + 74, h / 2 + 40);
  ctx.stroke();
}

/* 회사 네온 간판: 다크 아크릴 패널에 시안·민트 네온 글자 */
function signTexture() {
  const canvas = makeCanvas(1024, 288);
  const ctx = canvas.getContext('2d');
  // 다크 차콜·네이비 아크릴
  const gradient = ctx.createLinearGradient(0, 0, 0, 288);
  gradient.addColorStop(0, '#1e2634');
  gradient.addColorStop(0.55, '#131a25');
  gradient.addColorStop(1, '#0a0f17');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 288);
  // 아크릴 광택
  ctx.strokeStyle = 'rgba(120, 160, 190, 0.05)';
  ctx.lineWidth = 26;
  for (let i = -288; i < 1024; i += 124) {
    ctx.beginPath();
    ctx.moveTo(i, 288);
    ctx.lineTo(i + 288, 0);
    ctx.stroke();
  }
  // 네온 테두리
  ctx.save();
  ctx.shadowColor = 'rgba(90, 245, 225, 0.9)';
  ctx.shadowBlur = 26;
  ctx.strokeStyle = '#6ff7e6';
  ctx.lineWidth = 7;
  ctx.strokeRect(24, 22, 976, 244);
  ctx.strokeStyle = 'rgba(190, 255, 246, 0.95)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(24, 22, 976, 244);
  ctx.restore();

  const title = '느린학습자 배움연구소';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontOf = (px) => '700 ' + px + 'px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  let size = 112;
  ctx.font = fontOf(size);
  while (ctx.measureText(title).width > 810 && size > 44) {
    size -= 4;
    ctx.font = fontOf(size);
  }
  // 웜화이트 글자 + 시안 네온 발광
  ctx.save();
  ctx.shadowColor = 'rgba(95, 245, 225, 0.95)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#f3fffb';
  ctx.fillText(title, 512, 118);
  ctx.shadowBlur = 62;
  ctx.fillStyle = 'rgba(150, 252, 238, 0.5)';
  ctx.fillText(title, 512, 118);
  ctx.restore();

  // 웜화이트 네온 밑줄
  ctx.save();
  ctx.shadowColor = 'rgba(255, 238, 190, 0.9)';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#ffecc4';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(330, 178);
  ctx.lineTo(694, 178);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = 'rgba(110, 245, 226, 0.75)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(160, 245, 232, 0.95)';
  ctx.font = '600 24px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('S L O W   L E A R N E R   L E A R N I N G   L A B', 512, 226);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* 네온 간판 뒤로 번지는 시안 빛 */
function neonGlowTexture() {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(120, 250, 232, 0.85)');
  gradient.addColorStop(0.4, 'rgba(96, 226, 220, 0.3)');
  gradient.addColorStop(1, 'rgba(80, 200, 210, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* 탕비실 바닥 타일 (아이보리·베이지 체크) */
function pantryTileTexture() {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  const size = 64;
  for (let y = 0; y < 256; y += size) {
    for (let x = 0; x < 256; x += size) {
      ctx.fillStyle = ((x + y) / size) % 2 === 0 ? '#f8efe2' : '#e6d2ba';
      ctx.fillRect(x, y, size, size);
    }
  }
  ctx.strokeStyle = 'rgba(186, 154, 121, 0.45)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += size) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 4);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* 탕비실 벽면 메뉴판 (칠판) */
function pantryMenuTexture() {
  const canvas = makeCanvas(256, 320);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2f3a36';
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = 'rgba(226, 214, 190, 0.55)';
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, 232, 296);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3e9d5';
  ctx.font = '600 34px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('PANTRY', 128, 62);
  ctx.strokeStyle = 'rgba(226, 214, 190, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(48, 84);
  ctx.lineTo(208, 84);
  ctx.stroke();
  ctx.font = '500 22px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(240, 231, 213, 0.9)';
  [['AMERICANO', '3.0'], ['LATTE', '3.5'], ['TEA', '2.5'], ['COOKIE', '1.5']].forEach(([name, price], i) => {
    const y = 128 + i * 42;
    ctx.textAlign = 'left';
    ctx.fillText(name, 36, y);
    ctx.textAlign = 'right';
    ctx.fillText(price, 220, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(240, 231, 213, 0.55)';
  ctx.font = '500 18px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('help yourself ☕', 128, 292);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* 탕비실 입구 명패 */
function pantryPlateTexture() {
  const canvas = makeCanvas(256, 96);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8a5f3d';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = 'rgba(238, 219, 189, 0.75)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 80);
  ctx.fillStyle = '#f7ecd9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 40px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  ctx.fillText('탕비실', 128, 40);
  ctx.font = '500 16px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(247, 236, 217, 0.8)';
  ctx.fillText('P A N T R Y', 128, 74);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* 사내 카페: 따뜻한 우드 체크 타일 */
function cafeTileTexture() {
  const canvas = makeCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  const size = 64;
  for (let y = 0; y < 512; y += size) {
    for (let x = 0; x < 512; x += size) {
      const dark = ((x + y) / size) % 2 === 0;
      ctx.fillStyle = dark ? '#c98d5a' : '#f0dcc0';
      ctx.fillRect(x, y, size, size);
      // 나뭇결 느낌의 결
      ctx.strokeStyle = dark ? 'rgba(120, 78, 44, 0.22)' : 'rgba(176, 137, 98, 0.22)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i < 4; i += 1) {
        const yy = y + (size / 4) * i;
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x + size, yy + (i % 2 ? 1.5 : -1.5));
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = 'rgba(150, 108, 70, 0.4)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += size) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* 사내 카페 메뉴판 (나무 프레임 안의 캔버스) */
function cafeMenuTexture() {
  const canvas = makeCanvas(320, 400);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#33413b';
  ctx.fillRect(0, 0, 320, 400);
  ctx.strokeStyle = 'rgba(233, 219, 195, 0.5)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 292, 372);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6ecd9';
  ctx.font = '700 40px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  ctx.fillText('☕ 카페 메뉴', 160, 78);
  ctx.strokeStyle = 'rgba(233, 219, 195, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(60, 100); ctx.lineTo(260, 100); ctx.stroke();
  [['아메리카노', '3.0'], ['카페라떼', '3.5'], ['바닐라라떼', '4.0'], ['캐모마일', '2.5'], ['치즈케이크', '4.5'], ['쿠키', '1.5']].forEach(([name, price], i) => {
    const y = 146 + i * 42;
    ctx.textAlign = 'left';
    ctx.font = '500 24px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.fillStyle = 'rgba(246, 236, 217, 0.94)';
    ctx.fillText(name, 44, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(240, 207, 158, 0.95)';
    ctx.fillText(price, 276, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(240, 231, 213, 0.5)';
  ctx.font = '500 18px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('take a break ☕', 160, 372);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* 사내 카페 입구 사인 (☕ STAR OFFICE CAFE) */
function cafeSignTexture() {
  const canvas = makeCanvas(512, 192);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1E3932';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = 'rgba(0, 112, 74, 0.95)';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 488, 168);
  ctx.fillStyle = '#f7ecd9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 54px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  ctx.fillText('☕ 스타 오피스 카페', 256, 76);
  ctx.font = '500 24px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(214, 240, 226, 0.9)';
  ctx.fillText('S T A R   O F F I C E   C A F E', 256, 138);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* 카페 그린 네온 로고 (☕ STAR OFFICE CAFE) — 스스로 빛나는 판 */
function cafeNeonTexture() {
  const canvas = makeCanvas(1024, 216);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f231e';
  ctx.fillRect(0, 0, 1024, 216);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 원형 로고
  ctx.strokeStyle = '#2fd39b';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(112, 108, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2fd39b';
  ctx.font = '700 58px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  ctx.fillText('☕', 112, 104);
  // 네온 글자
  ctx.shadowColor = '#2fd39b';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#eafff6';
  ctx.font = '800 76px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  ctx.fillText('STAR OFFICE CAFE', 576, 96);
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(160, 240, 210, 0.92)';
  ctx.font = '600 30px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('T I T A K   ·   C O F F E E   ·   T E A', 576, 172);
  ctx.shadowBlur = 0;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* 소장실 입구 위 명패 */
function directorPlateTexture() {
  const canvas = makeCanvas(512, 176);
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 176);
  gradient.addColorStop(0, '#7d5537');
  gradient.addColorStop(0.5, '#6b472c');
  gradient.addColorStop(1, '#5a3b24');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 176);
  // 나뭇결
  for (let i = 0; i < 46; i += 1) {
    ctx.fillStyle = 'rgba(255, 226, 186, ' + (0.02 + Math.random() * 0.03).toFixed(3) + ')';
    ctx.fillRect(0, Math.random() * 176, 512, 1);
  }
  ctx.strokeStyle = 'rgba(226, 190, 128, 0.92)';
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, 488, 152);
  ctx.strokeStyle = 'rgba(226, 190, 128, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(23, 23, 466, 130);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8ead2';
  ctx.font = '700 62px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  ctx.fillText('소장실', 256, 78);
  ctx.fillStyle = 'rgba(233, 205, 160, 0.85)';
  ctx.font = '600 19px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('D I R E C T O R   O F F I C E', 256, 133);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* 소장실 러그: 따뜻한 테라코타 바탕에 마름모 무늬 */
function directorRugTexture() {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ebcfb2';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i += 1) {
    ctx.fillStyle = 'rgba(198, 150, 110, ' + (0.02 + Math.random() * 0.03).toFixed(3) + ')';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 28, 1);
  }
  ctx.fillStyle = '#c9835c';
  ctx.fillRect(0, 0, 256, 20);
  ctx.fillRect(0, 236, 256, 20);
  ctx.fillRect(0, 0, 20, 256);
  ctx.fillRect(236, 0, 20, 256);
  ctx.fillStyle = 'rgba(255, 246, 231, 0.8)';
  ctx.fillRect(0, 24, 256, 4);
  ctx.fillRect(0, 228, 256, 4);
  ctx.fillRect(24, 0, 4, 256);
  ctx.fillRect(228, 0, 4, 256);
  ctx.strokeStyle = 'rgba(176, 108, 74, 0.72)';
  ctx.lineWidth = 4;
  [96, 70, 44].forEach((r) => {
    ctx.beginPath();
    ctx.moveTo(128, 128 - r);
    ctx.lineTo(128 + r, 128);
    ctx.lineTo(128, 128 + r);
    ctx.lineTo(128 - r, 128);
    ctx.closePath();
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(176, 108, 74, 0.55)';
  ctx.beginPath();
  ctx.arc(128, 128, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 248, 236, 0.85)';
  [[52, 52], [204, 52], [52, 204], [204, 204]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* 휴게실 러그: 포근한 세이지·크림 격자 무늬 */
function restRugTexture() {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2e8d8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(150, 176, 156, 0.5)';
  ctx.lineWidth = 6;
  for (let i = 0; i <= 256; i += 42) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(214, 170, 140, 0.32)';
  for (let y = 21; y < 256; y += 42) {
    for (let x = 21; x < 256; x += 42) {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(160, 138, 112, 0.45)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* 휴게실 명패 (벽에 거는 작은 판) */
function restSignTexture() {
  const canvas = makeCanvas(256, 320);
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 320);
  gradient.addColorStop(0, '#fdf7ec');
  gradient.addColorStop(1, '#f1e1cb');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = 'rgba(160, 132, 96, 0.85)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 300);
  ctx.strokeStyle = 'rgba(190, 142, 92, 0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 212, 276);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  contextFillRestText(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* 휴게실 명패 글자 (캔버스 도우미) */
function contextFillRestText(ctx) {
  ctx.fillStyle = '#4b3a2c';
  ctx.font = '700 62px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  ctx.fillText('휴게실', 128, 116);
  ctx.strokeStyle = 'rgba(190, 142, 92, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(72, 158);
  ctx.lineTo(184, 158);
  ctx.stroke();
  ctx.fillStyle = 'rgba(126, 94, 66, 0.9)';
  ctx.font = '600 21px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('R E S T   A R E A', 128, 190);
  // 달과 잠자는 표시
  ctx.fillStyle = '#c9d3e0';
  ctx.beginPath();
  ctx.arc(128, 240, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6eddf';
  ctx.beginPath();
  ctx.arc(118, 232, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(110, 128, 152, 0.9)';
  ctx.font = '700 22px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('z z z', 156, 270);
}

/* 결재 서류: 결재란과 빨간 도장이 찍힌 종이 */
function approvalPaperTexture() {
  const canvas = makeCanvas(256, 180);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fdfaf2';
  ctx.fillRect(0, 0, 256, 180);
  ctx.strokeStyle = 'rgba(150, 130, 110, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, 240, 164);
  ctx.fillStyle = '#5b4636';
  ctx.font = '700 17px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  ctx.fillText('결 재', 22, 36);
  ctx.strokeStyle = 'rgba(120, 100, 84, 0.5)';
  ctx.lineWidth = 1.5;
  [[70, 20, 44, 26], [122, 20, 44, 26], [174, 20, 44, 26]].forEach(([x, y, w, h]) => {
    ctx.strokeRect(x, y, w, h);
  });
  ctx.fillStyle = 'rgba(96, 82, 70, 0.55)';
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect(24, 68 + i * 17, 96 + ((i * 31) % 76), 5);
  }
  ctx.strokeStyle = 'rgba(198, 72, 60, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(196, 118, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(198, 72, 60, 0.8)';
  ctx.font = '700 20px "Apple SD Gothic Neo", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('소장', 196, 126);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* 대화 중 표시 (작은 말풍선) */
let speechMaterialCache = null;
function speechMaterial() {
  if (speechMaterialCache) return speechMaterialCache;
  const canvas = makeCanvas(128, 104);
  const ctx = canvas.getContext('2d');
  const x = 12;
  const y = 8;
  const w = 104;
  const h = 58;
  const r = 20;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + 44, y + h);
  ctx.lineTo(x + 30, y + h + 22);
  ctx.lineTo(x + 32, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = '#fffdf6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 96, 76, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(108, 88, 70, 0.95)';
  [40, 64, 88].forEach((cx) => {
    ctx.beginPath();
    ctx.arc(cx, y + 29, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  speechMaterialCache = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  speechMaterialCache.userData.shared = true;
  return speechMaterialCache;
}

/* 글자가 들어간 작은 이름표 (보고 중 · 업무 보고드려요) */
const tagMaterialCache = new Map();
function textTagMaterial(text) {
  const key = String(text || '');
  if (tagMaterialCache.has(key)) return tagMaterialCache.get(key);
  const canvas = makeCanvas(256, 96);
  const ctx = canvas.getContext('2d');
  const x = 8;
  const y = 6;
  const w = 240;
  const h = 58;
  const r = 24;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + 58, y + h);
  ctx.lineTo(x + 42, y + h + 22);
  ctx.lineTo(x + 44, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = '#fffdf6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 96, 76, 0.6)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#4a382c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 34px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  ctx.fillText(key, 128, 36);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  material.userData.shared = true;
  tagMaterialCache.set(key, material);
  return material;
}

/* 집중 근무 지시 말풍선 (예: 📢 오후 12시까지 집중 업무) */
const focusTagCache = new Map();
function focusTagMaterial(text) {
  const key = String(text || '집중 근무 중');
  if (focusTagCache.has(key)) return focusTagCache.get(key);
  const canvas = makeCanvas(512, 120);
  const ctx = canvas.getContext('2d');
  const x = 10;
  const y = 8;
  const w = 492;
  const h = 74;
  const r = 26;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + 62, y + h);
  ctx.lineTo(x + 46, y + h + 24);
  ctx.lineTo(x + 48, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = '#fff8e6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(191, 141, 62, 0.9)';
  ctx.lineWidth = 5;
  ctx.stroke();
  const fontOf = (px) => '700 ' + px + 'px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  let size = 40;
  ctx.font = fontOf(size);
  while (ctx.measureText(key).width > 430 && size > 18) {
    size -= 2;
    ctx.font = fontOf(size);
  }
  ctx.fillStyle = '#6b4318';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(key, 256, y + h / 2 + 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  material.userData.shared = true;
  focusTagCache.set(key, material);
  return material;
}

/* 잠자는 비서 머리 위 💤 */
let sleepMaterialCache = null;
function sleepMaterial() {
  if (sleepMaterialCache) return sleepMaterialCache;
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  ctx.beginPath();
  ctx.arc(64, 56, 46, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 253, 246, 0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 96, 76, 0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#5b6f8a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 56px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  ctx.fillText('💤', 64, 56);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  sleepMaterialCache = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  sleepMaterialCache.userData.shared = true;
  return sleepMaterialCache;
}

/* 소장님이 가슴에 다는 작은 금장 이름표 */
function directorBadgeTexture() {
  const canvas = makeCanvas(128, 48);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f6edda';
  ctx.fillRect(0, 0, 128, 48);
  ctx.strokeStyle = 'rgba(170, 132, 78, 0.9)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 44);
  ctx.fillStyle = '#8a5f2f';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 20px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  ctx.fillText('예찬쌤', 64, 26);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function box(w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x || 0, y || 0, z || 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const HAIR_COLORS = ['#4a3529', '#2f2622', '#5c4033', '#3b2b28', '#6b4c3b'];
const SKIN_COLORS = ['#ffe1c9', '#ffd9bb', '#f7cfae'];

/* 탕비실 존 (왼쪽 앞 코너) — 파티션·타일로 사무실과 구분 */
const PANTRY = {
  minX: -4.45,
  maxX: -2.95,
  minZ: 0.15,
  maxZ: 3.35,
};

/* 한 번 더 넓어진 사무실 (14.4m × 11.6m) — 주요 통로를 1.5~2.0m 로 확보 */
const ROOM = {
  minX: -4.5,
  maxX: 9.9,
  minZ: -3.5,
  maxZ: 8.1,
  height: 3.4,
};

/* 사내 카페 존 (앞쪽 전체) — 스타벅스 감성: 딥 그린 포인트 월 + 오크 바닥 + 황동 조명 */
const CAFE = {
  minX: -4.5,
  maxX: 9.9,
  minZ: 4.35,
  maxZ: 8.1,
  partitionZ: 4.4,     // 낮은 우드 슬랫 파티션 (사무실과 카페 경계)
  openings: [[-2.55, -0.75], [0.75, 1.95], [3.15, 4.35]],   // 넓은 오픈 통로 3곳
  counterX1: -4.34,    // 백바 패널 (왼쪽 벽)
  counterX2: -3.45,    // 카운터 앞면
  counterZ1: 4.72,
  counterZ2: 7.72,
  windowBarX1: 9.18,   // 창가 벤치 (오른쪽 벽)
  windowBarX2: 9.82,
  windowBarZ1: 5.3,
  windowBarZ2: 7.0,
};

/* 카페 테이블 4개 (원형 2 + 사각 2) — 넉넉한 통로 간격 */
const CAFE_TABLES = [
  { id: 'cafeTable1', shape: 'round', x: -1.9, z: 5.95, top: 0.72 },
  { id: 'cafeTable2', shape: 'square', x: 0.1, z: 5.95, top: 0.74 },
  { id: 'cafeTable3', shape: 'round', x: 2.1, z: 5.95, top: 0.72 },
  { id: 'cafeTable4', shape: 'square', x: 4.1, z: 5.95, top: 0.74 },
];

/* 카페 의자 8개 — 테이블을 사이에 두고 마주 보는 두 자리씩 (8석) */
const CAFE_CHAIRS = [
  { key: 'cafe-1', id: 'cafeChair1', table: 0, x: -1.9, z: 5.3, yaw: 0, pair: 'cafe-2' },
  { key: 'cafe-2', id: 'cafeChair2', table: 0, x: -1.9, z: 6.6, yaw: Math.PI, pair: 'cafe-1' },
  { key: 'cafe-3', id: 'cafeChair3', table: 1, x: 0.1, z: 5.3, yaw: 0, pair: 'cafe-4' },
  { key: 'cafe-4', id: 'cafeChair4', table: 1, x: 0.1, z: 6.6, yaw: Math.PI, pair: 'cafe-3' },
  { key: 'cafe-5', id: 'cafeChair5', table: 2, x: 2.1, z: 5.3, yaw: 0, pair: 'cafe-6' },
  { key: 'cafe-6', id: 'cafeChair6', table: 2, x: 2.1, z: 6.6, yaw: Math.PI, pair: 'cafe-5' },
  { key: 'cafe-7', id: 'cafeChair7', table: 3, x: 4.1, z: 5.3, yaw: 0, pair: 'cafe-8' },
  { key: 'cafe-8', id: 'cafeChair8', table: 3, x: 4.1, z: 6.6, yaw: Math.PI, pair: 'cafe-7' },
];

/* 카메라가 한눈에 담아야 하는 범위 (벽 두께·소품 여유 포함) */
const ROOM_BOUNDS = {
  minX: ROOM.minX - 0.08,
  maxX: ROOM.maxX + 0.08,
  minZ: ROOM.minZ - 0.08,
  maxZ: ROOM.maxZ + 0.08,
  minY: 0,
  maxY: ROOM.height + 0.1,
};

/* 소장실: 오른쪽 벽·뒤쪽 벽 + 유리 파티션(서쪽·남쪽)으로 나뉜 독립 공간 */
const DIRECTOR = {
  minX: 4.85,    // 서쪽 유리 파티션
  maxX: 9.78,    // 오른쪽 벽 안쪽면
  minZ: -3.41,   // 뒤쪽 벽 안쪽면
  maxZ: 1.55,    // 남쪽 유리 파티션
  doorX1: 4.97,  // 열린 출입구 (남쪽 벽 · 1.4m 넓게 — 마주 오는 두 명도 지나감)
  doorX2: 6.37,
  glassTop: 2.92,
  doorTop: 2.12,
};

/*
 * 자율 루틴이 찾아가는 장소들.
 * wait: 그 자리에서 머무는 시간(초) 범위, yaw: 그 자리에서 바라보는 방향.
 * 넓어진 12.2×7.8m 사무실 곳곳(왼쪽 탕비실·책장 옆, 가운데 통로, 왼쪽 라운지·창가,
 * 오른쪽 오픈 라운지·햇빛 창가 코너)에 골고루 흩어 놓아 네 명이 같은 곳으로 몰리지 않게 합니다.
 */
const ROAM_SPOTS = [
  { key: 'coffee-1', id: 'coffee', x: -3.48, z: 0.95, yaw: -Math.PI / 2, wait: [5, 9] },
  { key: 'coffee-2', id: 'coffee', x: -3.48, z: 1.75, yaw: -Math.PI / 2, wait: [4, 7.5] },
  { key: 'tea-1', id: 'tea', x: -3.45, z: 2.92, yaw: -Math.PI / 2, wait: [4, 7] },
  { key: 'quiet-1', id: 'quiet', x: -2.35, z: 3.15, yaw: -Math.PI * 0.75, wait: [5, 8] },  // 왼쪽 앞 조용한 모서리
  { key: 'lounge-1', id: 'lounge', x: 2.55, z: -1.85, yaw: Math.PI, wait: [6, 10] },
  { key: 'lounge-2', id: 'lounge', x: 4.2, z: -1.45, yaw: Math.PI * 0.78, wait: [5, 8] },
  { key: 'window-1', id: 'window', x: 1.55, z: -2.9, yaw: Math.PI, wait: [4, 7] },
  { key: 'window-2', id: 'window', x: 8.9, z: 3.4, yaw: Math.PI * 0.3, wait: [4, 7] },   // 오른쪽 앞 큰 창가
  { key: 'window-4', id: 'window', x: 8.95, z: 3.45, yaw: Math.PI * 0.3, wait: [4, 7] },   // 오른쪽 앞 큰 창가
  { key: 'aisle-1', id: 'aisle', x: 0.5, z: 0.45, yaw: 0, wait: [3, 6] },                // 가운데 통로
  { key: 'aisle-2', id: 'aisle', x: 3.3, z: 0.5, yaw: 0, wait: [3, 6] },
  { key: 'lounge-3', id: 'lounge', x: 2.3, z: 2.95, yaw: Math.PI * 0.88, wait: [5, 8] },
  { key: 'lounge-4', id: 'lounge', x: 4.15, z: 2.15, yaw: -Math.PI * 0.7, wait: [4, 7.5] },
  { key: 'window-3', id: 'window', x: 7.35, z: 3.0, yaw: Math.PI * 0.32, wait: [5, 8] },  // 소장실 앞 오른쪽 창가
  { key: 'lounge-5', id: 'lounge', x: 5.55, z: 2.12, yaw: Math.PI * 0.9, wait: [4, 7] },    // 넓어진 앞쪽 오픈 라운지
  { key: 'lounge-6', id: 'lounge', x: 7.0, z: 1.95, yaw: Math.PI, wait: [4, 7] },
  // 사내 카페 의자 8석 — 마주 보는 짝과 함께 앉아 차/커피를 마심
  { key: 'cafe-1', id: 'cafe', x: -1.9, z: 5.3, yaw: 0, wait: [10, 16], seatKey: 'cafe-1', seedX: -1.9, seedZ: 5.3, pair: 'cafe-2' },
  { key: 'cafe-2', id: 'cafe', x: -1.9, z: 6.6, yaw: Math.PI, wait: [10, 16], seatKey: 'cafe-2', seedX: -1.9, seedZ: 6.6, pair: 'cafe-1' },
  { key: 'cafe-3', id: 'cafe', x: 0.1, z: 5.3, yaw: 0, wait: [10, 16], seatKey: 'cafe-3', seedX: 0.1, seedZ: 5.3, pair: 'cafe-4' },
  { key: 'cafe-4', id: 'cafe', x: 0.1, z: 6.6, yaw: Math.PI, wait: [10, 16], seatKey: 'cafe-4', seedX: 0.1, seedZ: 6.6, pair: 'cafe-3' },
  { key: 'cafe-5', id: 'cafe', x: 2.1, z: 5.3, yaw: 0, wait: [10, 16], seatKey: 'cafe-5', seedX: 2.1, seedZ: 5.3, pair: 'cafe-6' },
  { key: 'cafe-6', id: 'cafe', x: 2.1, z: 6.6, yaw: Math.PI, wait: [10, 16], seatKey: 'cafe-6', seedX: 2.1, seedZ: 6.6, pair: 'cafe-5' },
  { key: 'cafe-7', id: 'cafe', x: 4.1, z: 5.3, yaw: 0, wait: [10, 16], seatKey: 'cafe-7', seedX: 4.1, seedZ: 5.3, pair: 'cafe-8' },
  { key: 'cafe-8', id: 'cafe', x: 4.1, z: 6.6, yaw: Math.PI, wait: [10, 16], seatKey: 'cafe-8', seedX: 4.1, seedZ: 6.6, pair: 'cafe-7' },
];

/* 휴게실: 뒤쪽 왼편의 아늑한 자리 — 파티션 벽 + 넓은 열린 출입구로 따로 나눈 공간 */
const REST_AREA = {
  minX: -2.06,
  maxX: 0.62,
  minZ: -3.36,
  maxZ: -1.93,
};

/* 휴게실 파티션 (서쪽 벽 + 남쪽 벽, 남쪽 가운데는 1.4m 열린 출입구) */
const REST_PARTITION = {
  westX: -2.06,       // 서쪽 파티션 벽
  southZ: -1.93,      // 남쪽 파티션 벽
  doorX1: -1.15,      // 열린 출입구 (넓게 · 책상 뒤 통로와 이어짐)
  doorX2: 0.25,
  height: 1.62,       // 사람 어깨~머리 높이의 우드 슬랫 파티션 (위에서 침대가 보이도록)
  thickness: 0.1,
};

/* 침대는 딱 하나 — 머리는 서쪽 벽, 발치는 동쪽(출입구 쪽). 일하는 비서는 절대 눕지 않음 */
const REST_BEDS = [
  {
    id: 'daybed', label: '침대', kind: 'bed', index: 0,
    x: -1.15, z: -2.92, yaw: 0, surfaceY: 0.55,
    axis: 'x',                       // 누우면 머리는 -x (서쪽)
    sleepX: -0.55, sleepZ: -2.92,
    approach: { x: -0.02, z: -2.32 },
  },
];

/* 휴게실 조명 (아무도 안 잘 때 켜짐 · 누군가 자면 꺼짐) */
const REST_LIGHT = {
  x: 0.12, y: 1.98, z: -2.62,
  warm: 0xffdba8,
  warmIntensity: 5.2,
  night: 0x9fb6d8,
  nightIntensity: 0.55,
};

/* 소장실 책상 앞 보고 자리 (출입구로만 들어옴 · 소장실 내부) */
const REPORT_SPOTS = [
  { key: 'report-1', id: 'report', x: 5.45, z: -0.95, yaw: 1.9, wait: [6, 9] },
  { key: 'report-2', id: 'report', x: 7.05, z: -0.85, yaw: -2.05, wait: [5, 8] },
];

const REPORT_LINES = ['보고 중', '업무 보고드려요'];

/* 소장님 의자 업무 시간 — 한 번 앉으면 오래 일합니다 (55~85초) */
const DIRECTOR_DESK_WAIT = [55, 85];
/* 일어설 때마다 한 번 더 앉아서 업무를 이어 볼 확률 (밖에 나가는 빈도를 더 줄임) */
const DIRECTOR_STAY_CHANCE = 0.5;
/* 밖에 나갔을 때는 한 곳만 짧게 (4~7초) 들렀다 곧바로 의자로 복귀 */
const DIRECTOR_OUTING_WAIT = [4, 7];

/* 소장 자리·산책 자리 */
const DIRECTOR_SPOTS = {
  // 하이백 의자에 실제로 앉아 듀얼 모니터를 정면으로 보는 자리 (yaw π = 화면 쪽 -z)
  desk: { id: 'desk', x: 6.18, z: -1.5, yaw: Math.PI, wait: DIRECTOR_DESK_WAIT },
  coffee: { id: 'coffee', x: -3.45, z: 1.4, yaw: -Math.PI / 2, wait: [6, 10] },
  lounge: { id: 'lounge', x: 2.5, z: -1.9, yaw: Math.PI, wait: [6, 10] },
  window: { id: 'window', x: 1.55, z: -2.45, yaw: Math.PI, wait: [5, 8] },
  tea: { id: 'tea', x: 3.4, z: 2.7, yaw: -Math.PI * 0.7, wait: [4, 7] },
  // 사내 카페 — 가끔 내려와 카운터 앞에서 커피를 한 잔
  cafe: { id: 'cafe', x: -3.0, z: 5.2, yaw: -Math.PI / 2, wait: [5, 8] },
};

/* 소장님이 의자에서 일어나 나설 때 거치는 통로 웨이포인트 (의자 바로 뒤) */
const DIRECTOR_EXIT = { x: 6.18, z: -0.9 };

const DIRECTOR_ROAM_SPOTS = [DIRECTOR_SPOTS.coffee, DIRECTOR_SPOTS.lounge, DIRECTOR_SPOTS.window, DIRECTOR_SPOTS.tea, DIRECTOR_SPOTS.cafe];

/* 길찾기 격자에 늘 막힘으로 놓는 고정 가구 (x1, z1, x2, z2) */
const FIXED_OBSTACLES = [
  [-4.45, 0.3, -3.8, 2.6],     // 탕비실 카운터
  [-4.45, 2.62, -3.85, 3.35],  // 탕비실 냉장고
  [2.3, -3.3, 4.1, -2.5],      // 라운지 소파
  [1.9, -3.2, 2.5, -2.6],      // 플로어 램프
  [8.0, 2.05, 8.6, 2.7],       // 정수기 (오른쪽 앞 라운지)
  [-4.5, -2.5, -3.85, -0.6],   // 책장
  [-2.05, 3.78, -1.15, 4.34],  // 카페 파티션 앞 큰 화분
  [5.55, 3.55, 6.35, 4.3],     // 오른쪽 앞 화분
  [-4.45, -3.4, -3.55, -2.65], // 뒤 화분
  // 소장실 가구
  [5.18, -2.6, 7.22, -1.6],    // 소장 책상
  [5.0, -3.41, 7.45, -2.65],   // 소장 책상 뒤편(벽과 책상 사이)은 지나갈 수 없는 공간
  [5.85, -1.86, 6.55, -1.24],   // 하이백 의자 (책상 앞 의자)
  [9.28, -1.24, 9.78, 0.54],   // 책장 (오른쪽 벽)
  [5.84, 0.6, 7.4, 1.36],      // 접견 소파
  [5.78, -0.31, 6.52, 0.43],   // 티테이블
  [4.92, -3.42, 5.48, -2.86],  // 소장실 화분
  [7.55, 0.62, 8.35, 1.4],     // 소장실 응접 안락의자 1
  [8.65, 0.62, 9.25, 1.4],     // 소장실 응접 안락의자 2
  [7.85, -0.12, 8.42, 0.32],   // 소장실 사이드 테이블
  // 휴게실 가구 (자리는 비워 두고 침대만 막음)
  [-1.95, -3.33, -0.36, -2.5],  // 휴게실 침대 (하나뿐)
  [0.2, -3.25, 0.6, -2.85],     // 휴게실 협탁
  [-1.97, -2.34, -1.71, -2.06], // 휴게실 플로어 스탠드
  // ── 사내 카페 (앞쪽) ──
  [CAFE.counterX1, CAFE.counterZ1 - 0.06, CAFE.counterX2, CAFE.counterZ2 + 0.06], // 카운터 바 + 백바
  [-2.26, 5.59, -1.54, 6.31],   // 카페 테이블 1 (원형)
  [-0.28, 5.59, 0.48, 6.31],    // 카페 테이블 2 (사각)
  [1.72, 5.59, 2.48, 6.31],     // 카페 테이블 3 (원형)
  [3.72, 5.59, 4.48, 6.31],     // 카페 테이블 4 (사각)
  [CAFE.windowBarX1, CAFE.windowBarZ1, CAFE.windowBarX2, CAFE.windowBarZ2],  // 창가 벤치 (오른쪽 벽)
  [8.43, 5.83, 9.07, 6.47],     // 창가 사이드 테이블
  [5.6, 6.0, 7.8, 6.8],         // 카페 커뮤니티 바 테이블
  [9.2, 4.35, 9.8, 4.9],        // 카페 화분 (오른쪽 아래)
  [9.15, 7.3, 9.8, 7.9],        // 창가 자리 화분
  [-2.92, 7.52, -2.28, 8.08],   // 카페 화분 (왼쪽 앞)
  [5.0, 4.45, 5.32, 4.75],      // 카페 스탠드 조명
];

/* 벽·파티션·구조물 — 캐릭터 반경(0.35m)만큼 떨어져야 지나갈 수 있게 막습니다.
 * 출입구(문)는 이 사각형에 넣지 않아 그 폭만 열립니다. */
const WALL_OBSTACLES = [
  // 사무실 바꿈 바닥 경계 (바꿈 벽)
  [ROOM.minX - 0.2, ROOM.minZ - 0.2, ROOM.minX + 0.09, ROOM.maxZ + 0.2],
  [ROOM.maxX - 0.09, ROOM.minZ - 0.2, ROOM.maxX + 0.2, ROOM.maxZ + 0.2],
  [ROOM.minX - 0.2, ROOM.minZ - 0.2, ROOM.maxX + 0.2, ROOM.minZ + 0.09],
  // 소장실 유리·우드 파티션 (출입구 x 4.97~6.37 은 비워 둠 · 1.4m)
  [4.85, -3.41, 4.91, 1.55],   // 서쪽 유리벽
  [4.85, 1.49, 4.97, 1.61],    // 남쪽 유리벽 · 문 서쪽 기둥
  [6.37, 1.49, 9.84, 1.61],    // 남쪽 유리벽 · 문 동쪽
  // 휴게실 파티션 (출입구 x -1.15~0.25 은 비워 둠 · 1.4m)
  [-2.11, -3.41, -1.99, -1.88], // 서쪽 파티션
  [-2.11, -1.98, -1.15, -1.88],  // 남쪽 파티션 (출입구 서쪽)
  [0.25, -1.98, 0.67, -1.88],     // 남쪽 파티션 (출입구 동쪽)
  // 탕비실 파티션 — 낮은 슬랫 화면만 남기고 동·남쪽은 활짝 열어 둠 (통로 확보)
  [-3.0, -0.52, -2.9, 1.1, 0.26],    // 낮은 슬랫 파티션 (동쪽 화면)
  [-4.45, -0.58, -3.95, -0.46, 0.26],  // 북서쪽 짧은 슬랫 화면
  // ── 사내 카페 파티션 (넓은 오픈 통로 세 곳은 비워 둠) ──
  [CAFE.minX, CAFE.partitionZ - 0.06, CAFE.openings[0][0], CAFE.partitionZ + 0.06, 0.28],
  [CAFE.openings[0][1], CAFE.partitionZ - 0.06, CAFE.openings[1][0], CAFE.partitionZ + 0.06, 0.28],
  [CAFE.openings[1][1], CAFE.partitionZ - 0.06, CAFE.openings[2][0], CAFE.partitionZ + 0.06, 0.28],
  [CAFE.openings[2][1], CAFE.partitionZ - 0.06, 5.45, CAFE.partitionZ + 0.06, 0.28],
];

/* 이동·충돌 기본값 */
const BODY_RADIUS = 0.2;          // 캐릭터 몸 반경 (프레임마다 위치 검사)
const NAV_CELL = 0.05;            // 길찾기 격자 한 칸
const WALL_CLEARANCE = 0.35;      // 벽·파티션에서 띄우는 여유 (요청된 캐릭터 반경)
const FURNITURE_CLEARANCE = 0.24; // 가구 잎을 스치는 정도 (몸 반경 0.2m + 여유)
/* 좁은 통로 목록 — 넓어진 평수에서는 한 명씩 지나갈 병목이 없습니다.
 * (예전에는 탕비실·소장실 문·휴게실 문을 한 명씩 통과시켰지만,
 *  문을 1.4m 로 넓히고 서로 비켜서는 규칙으로 바꾸면서 모두 없앴습니다.) */
const NARROW_ZONES = [];
const WALK_SPEED = 1.05;
const RETURN_SPEED = 2.2;

/* ── 소장님 지시 내용 → 행동 모드 ─────────────────────────────
 * "카페에서 티타임" · "스타벅스에서 커피" → 'cafe'
 * "휴게실에서 낮잠" · "잠깐 쉬어"        → 'rest'
 * 그 밖의 업무 지시                      → 'work'
 * 카페 낱말이 함께 있으면 카페가 우선입니다. */
export function parseDirectiveMode(text) {
  const raw = String(text || '');
  const s = raw.toLowerCase();
  if (!s.trim()) return 'work';
  const cafeWords = ['카페', '티타임', '티 타임', '커피', '라떼', '아메리카노', '에스프레소', '스타벅스',
    '차 한잔', '차한잔', '한잔', '마시', '브레이크타임', 'coffee', 'cafe', 'latte', 'tea time'];
  const restWords = ['휴게실', '낮잠', '취침', '수면', '휴식', '쉬어', '쉬자', '쉽시다', '쉬는', '충전',
    'rest', 'nap', 'sleep', 'break'];
  if (cafeWords.some((k) => s.indexOf(k) >= 0)) return 'cafe';
  if (restWords.some((k) => s.indexOf(k) >= 0)) return 'rest';
  return 'work';
}

export class OfficeScene {
  constructor(container, options = {}) {
    if (!container) throw new Error('3D 컨테이너가 없습니다.');
    this.container = container;
    this.onSelect = options.onSelect || function () {};
    this.onProject = options.onProject || function () {};
    this.onReady = options.onReady || function () {};
    this.onMeal = options.onMeal || function () {}; // 급식 보드를 눌렀을 때
    this.onDirector = options.onDirector || function () {}; // 소장님을 눌렀을 때
    this.onFocusEnd = options.onFocusEnd || function () {}; // 집중 근무 시간이 끝났을 때

    this.assistants = [];
    this.objects = new Map();
    this.characters = [];
    this.pickables = [];
    this.selectedId = null;
    this.roamSpots = ROAM_SPOTS;
    this.reportSpots = REPORT_SPOTS;
    this._nav = null;
    this._solids = null;
    this._ownBlocks = new Map();   // 캐릭터별 격자 캐시
    this._claims = new Map();   // 자리 예약 (spot.key → assistant id)
    this.director = null;
    this._directorVisitCursor = 0;
    this._beds = REST_BEDS.map((bed) => Object.assign({}, bed, { occupant: null }));
    // 소장님의 '전체 업무 지시(집중 근무 모드)' 상태
    this.focus = { active: false, until: null, directive: '' };

    this.azimuth = 0.6;
    this.elevation = 0.74;
    this.zoom = 1;
    this.baseFrustum = 11.2;
    this.target = new THREE.Vector3(1.6, 1.0, 0.4);

    this.clock = new THREE.Clock();
    this.frameCount = 0;
    this.disposed = false;

    this._initRenderer();
    this._initScene();
    this._buildRoom();
    this._bindEvents();
    this.resize();
    this.start();
    this.onReady();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'default' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.setAttribute('aria-label', '3D AI 비서실');
    this.container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f6e9da');
    this.scene.fog = new THREE.Fog('#f6e9da', 42, 78);

    this.camera = new THREE.OrthographicCamera(-6, 6, 4, -4, 0.1, 100);
    this.scene.add(this.camera);

    const hemisphere = new THREE.HemisphereLight(0xfff4e2, 0x8a6b4f, 1.15);
    this.scene.add(hemisphere);

    const sun = new THREE.DirectionalLight(0xffe7c7, 2.1);
    sun.position.set(8, 13, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -11;
    sun.shadow.camera.right = 11;
    sun.shadow.camera.top = 11;
    sun.shadow.camera.bottom = -11;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 48;
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.02;
    sun.target.position.set(1.6, 0, 0.4);
    this.scene.add(sun);
    this.scene.add(sun.target);

    const fill = new THREE.DirectionalLight(0xdceaf6, 0.65);
    fill.position.set(-7, 6, -4);
    this.scene.add(fill);

    const warm = new THREE.PointLight(0xffcf9b, 26, 16, 2);
    warm.position.set(0, 3.6, 1.5);
    this.scene.add(warm);

    // 소장실 앞쪽을 밝히는 은은한 보조광 (조명 수는 이 정도로 제한)
    const warmDirector = new THREE.PointLight(0xffd9b0, 13, 11, 2);
    warmDirector.position.set(6.1, 2.9, -0.4);
    this.scene.add(warmDirector);
  }

  _buildRoom() {
    const room = new THREE.Group();
    this.room = room;
    this.scene.add(room);

    const floorMat = standard('#ffffff', { map: woodTexture(), roughness: 0.9 });
    const roomWidth = ROOM.maxX - ROOM.minX;
    const roomDepth = ROOM.maxZ - ROOM.minZ;
    const midX = (ROOM.minX + ROOM.maxX) / 2;
    const midZ = (ROOM.minZ + ROOM.maxZ) / 2;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(roomWidth, 0.24, roomDepth), floorMat);
    floor.name = 'officeFloor';
    floor.position.set(midX, -0.12, midZ);
    floor.receiveShadow = true;
    room.add(floor);

    // 벽 (뒤 + 왼쪽 + 오른쪽) — 넓어진 평수에 맞춰 문·현판 자리는 그대로
    const wallMat = standard(COLORS.wall, { roughness: 0.95 });
    const backWall = box(roomWidth, ROOM.height, 0.18, wallMat, midX, ROOM.height / 2 - 0.12, ROOM.minZ);
    backWall.castShadow = false;
    room.add(backWall);
    const leftWall = box(0.18, ROOM.height, roomDepth, wallMat, ROOM.minX, ROOM.height / 2 - 0.12, midZ);
    leftWall.castShadow = false;
    room.add(leftWall);
    const rightWall = box(0.18, ROOM.height, roomDepth, wallMat, ROOM.maxX, ROOM.height / 2 - 0.12, midZ);
    rightWall.castShadow = false;
    room.add(rightWall);

    // 벽 하단 몰딩
    const trimMat = standard(COLORS.trim);
    room.add(box(roomWidth, 0.16, 0.24, trimMat, midX, 0.08, ROOM.minZ + 0.06));
    room.add(box(0.24, 0.16, roomDepth, trimMat, ROOM.minX + 0.06, 0.08, midZ));
    room.add(box(0.24, 0.16, roomDepth, trimMat, ROOM.maxX - 0.06, 0.08, midZ));

    // 창문 (현판 자리를 비켜 오른쪽으로 이동)
    const windowGroup = new THREE.Group();
    windowGroup.name = 'windowGroup';
    windowGroup.position.set(3.02, 0, -3.36);
    room.add(windowGroup);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 1.35),
      new THREE.MeshBasicMaterial({ map: skyTexture(), toneMapped: false })
    );
    glass.position.set(0, 2.05, 0);
    windowGroup.add(glass);

    const frameMat = standard(COLORS.trim, { roughness: 0.6 });
    windowGroup.add(box(2.55, 0.12, 0.14, frameMat, 0, 2.78, 0.02));
    windowGroup.add(box(2.55, 0.12, 0.14, frameMat, 0, 1.32, 0.02));
    windowGroup.add(box(0.12, 1.58, 0.14, frameMat, 1.22, 2.05, 0.02));
    windowGroup.add(box(0.12, 1.58, 0.14, frameMat, -1.22, 2.05, 0.02));
    windowGroup.add(box(0.07, 1.35, 0.1, frameMat, 0, 2.05, 0.03));
    windowGroup.add(box(2.3, 0.07, 0.1, frameMat, 0, 2.05, 0.03));
    // 창턱과 커튼
    windowGroup.add(box(2.75, 0.1, 0.4, frameMat, 0, 1.24, 0.16));
    const curtainMat = standard('#f6ddc8', { roughness: 1 });
    const curtainL = box(0.34, 1.75, 0.1, curtainMat, -1.35, 2.05, 0.22);
    const curtainR = box(0.34, 1.75, 0.1, curtainMat, 1.35, 2.05, 0.22);
    windowGroup.add(curtainL, curtainR);

    // 벽시계 (현판과 겹치지 않게 왼쪽 벽으로 옮김)
    const clockGroup = new THREE.Group();
    clockGroup.name = 'wallClock';
    clockGroup.position.set(-4.4, 2.42, -0.18);
    clockGroup.rotation.y = Math.PI / 2;
    room.add(clockGroup);
    const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32), standard('#fffaf0'));
    clockGroup.add(clockFace);
    const clockRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 32), standard(COLORS.woodDark));
    clockRing.position.z = 0.01;
    clockGroup.add(clockRing);
    const handMat = standard('#5b4636');
    const handH = box(0.03, 0.16, 0.02, handMat, 0, 0.08, 0.02);
    const handM = box(0.025, 0.21, 0.02, handMat, 0.06, 0.08, 0.02);
    handM.rotation.z = -1.1;
    handM.position.set(0.05, 0.05, 0.02);
    clockGroup.add(handH, handM);

    // 액자 (왼쪽 모서리 작은 액자 + 책장 위 큰 액자)
    const boardFrameMat = standard(COLORS.trim, { roughness: 0.6 });
    const artColors = ['#c9d9c1', '#e9c3ae'];
    const artA = box(0.56, 0.7, 0.06, standard(COLORS.woodDark), -4.05, 2.1, -3.38);
    const artAIn = box(0.44, 0.58, 0.02, standard(artColors[0]), -4.05, 2.1, -3.34);
    room.add(artA, artAIn);
    const artBGroup = new THREE.Group();
    artBGroup.name = 'wallArt';
    artBGroup.position.set(-4.4, 2.6, -1.55);
    artBGroup.rotation.y = Math.PI / 2;
    artBGroup.add(box(0.9, 1.02, 0.07, standard(COLORS.woodDark), 0, 0, 0));
    artBGroup.add(box(0.74, 0.86, 0.02, standard(artColors[1]), 0, 0, 0.045));
    room.add(artBGroup);

    // 화이트보드 + 작은 스티키 노트
    const boardGroup = new THREE.Group();
    boardGroup.name = 'whiteboard';
    boardGroup.position.set(-2.58, 1.92, -3.4);
    room.add(boardGroup);
    boardGroup.add(box(1.64, 1.1, 0.06, boardFrameMat, 0, 0, 0));
    const boardFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 0.98),
      new THREE.MeshBasicMaterial({ map: whiteboardTexture() })
    );
    boardFace.position.set(0, 0, 0.036);
    boardGroup.add(boardFace);
    boardGroup.add(box(1.52, 0.05, 0.13, boardFrameMat, 0, -0.585, 0.06));
    ['#d97a4f', '#2f7d72', '#8f9bd4'].forEach((color, i) => {
      const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), standard(color));
      marker.position.set(-0.4 + i * 0.16, -0.552, 0.06);
      marker.rotation.z = Math.PI / 2;
      boardGroup.add(marker);
    });
    const stickyColors = ['#ffe9a8', '#ffd2e0', '#cfe8ff'];
    [[-0.52, 0.3, -0.06], [0.52, 0.26, 0.05], [0.46, -0.3, 0.04]].forEach(([sx, sy, rot], i) => {
      const note = box(0.17, 0.15, 0.012, standard(stickyColors[i]), sx, sy, 0.048);
      note.rotation.z = rot;
      boardGroup.add(note);
    });

    // 러그 (무늬 있는 크림·테라코타)
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.78, 56), standard('#ffffff', { map: rugTexture(), roughness: 1 }));
    rug.name = 'rug';
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.012, 1.55);
    rug.receiveShadow = true;
    room.add(rug);
    const rugRing = new THREE.Mesh(new THREE.RingGeometry(1.72, 1.82, 56), standard(COLORS.rugEdge));
    rugRing.rotation.x = -Math.PI / 2;
    rugRing.position.set(0, 0.016, 1.55);
    room.add(rugRing);

    // 책장 (왼쪽 벽)
    const shelf = new THREE.Group();
    shelf.position.set(-4.18, 0, -1.55);
    shelf.rotation.y = Math.PI / 2;
    room.add(shelf);
    shelf.add(box(1.8, 2.1, 0.42, standard(COLORS.wood), 0, 1.05, 0));
    shelf.add(box(1.66, 1.98, 0.34, standard('#8a5f3d'), 0, 1.05, 0.06));
    [0.35, 0.85, 1.35, 1.82].forEach((y) => {
      shelf.add(box(1.66, 0.05, 0.36, standard(COLORS.woodDark), 0, y, 0.06));
    });
    const bookColors = ['#c9705c', '#7ba7a0', '#d9b25f', '#8b90c7', '#b58a72', '#93b177'];
    for (let row = 0; row < 3; row += 1) {
      const y = 0.4 + row * 0.5;
      let x = -0.72;
      for (let i = 0; i < 7; i += 1) {
        const w = 0.07 + ((i * 13) % 5) * 0.012;
        const h = 0.24 + ((i * 7) % 4) * 0.03;
        const book = box(w, h, 0.26, standard(bookColors[(i + row) % bookColors.length]), x, y + h / 2, 0.08);
        book.rotation.z = i % 5 === 0 ? 0.06 : 0;
        shelf.add(book);
        x += w + 0.035;
      }
    }
    // 화분 (책장 위)
    shelf.add(this._makePlant(0.42, 0.42, 0.2));

    // 바닥 화분들 (탕비실 존과 겹치지 않게 배치)
    const plantA = this._makePlant(0.5, 0.95, 0.55);
    plantA.position.set(-1.6, 0, 4.06);
    room.add(plantA);
    const plantB = this._makePlant(0.38, 0.7, 0.4);
    plantB.position.set(5.95, 0, 3.92);
    room.add(plantB);
    const plantC = this._makePlant(0.32, 0.6, 0.35);
    plantC.position.set(-4.02, 0, -3.02);
    room.add(plantC);

    // ── 소장실 앞 오픈 라운지 러그 (넓어진 오른쪽 통로) ──
    const hallRug = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), standard('#ffffff', { map: rugTexture(), roughness: 1 }));
    hallRug.name = 'hallRug';
    hallRug.rotation.x = -Math.PI / 2;
    hallRug.position.set(7.4, 0.012, 2.95);
    hallRug.receiveShadow = true;
    room.add(hallRug);
    const hallRugRing = new THREE.Mesh(new THREE.RingGeometry(1.44, 1.54, 48), standard(COLORS.rugEdge));
    hallRugRing.rotation.x = -Math.PI / 2;
    hallRugRing.position.set(7.4, 0.016, 2.95);
    room.add(hallRugRing);

    // ── 라운지 소파 (뒷벽 오른쪽) ─────────────────────────
    const sofa = new THREE.Group();
    sofa.name = 'loungeSofa';
    sofa.position.set(3.2, 0, -2.92);
    room.add(sofa);
    const sofaMat = standard(COLORS.sofa, { roughness: 0.95 });
    const sofaDarkMat = standard(COLORS.sofaDark, { roughness: 0.95 });
    const cushionMat = standard(COLORS.cushion, { roughness: 1 });
    sofa.add(box(1.62, 0.4, 0.7, sofaMat, 0, 0.22, 0));
    sofa.add(box(1.66, 0.14, 0.74, sofaDarkMat, 0, 0.46, 0));
    [-0.38, 0.38].forEach((x) => {
      const seat = box(0.72, 0.16, 0.62, cushionMat, x, 0.55, 0.03);
      sofa.add(seat);
    });
    sofa.add(box(1.62, 0.56, 0.18, sofaMat, 0, 0.72, -0.28));
    [-0.38, 0.38].forEach((x) => {
      const back = box(0.7, 0.4, 0.13, cushionMat, x, 0.66, -0.16);
      back.rotation.x = -0.12;
      sofa.add(back);
    });
    [-0.78, 0.78].forEach((x) => {
      sofa.add(box(0.14, 0.44, 0.72, sofaDarkMat, x, 0.42, 0));
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.72, 12), sofaDarkMat);
      roll.position.set(x, 0.64, 0);
      roll.rotation.x = Math.PI / 2;
      sofa.add(roll);
    });
    [[-0.6, -0.22], [0.6, -0.22], [-0.6, 0.22], [0.6, 0.22]].forEach(([x, z]) => {
      sofa.add(box(0.08, 0.18, 0.08, standard(COLORS.woodDark), x, 0.09, z));
    });
    const throwPillow = box(0.3, 0.3, 0.1, standard('#d97a4f', { roughness: 1 }), -0.46, 0.7, -0.02);
    throwPillow.rotation.z = 0.28;
    sofa.add(throwPillow);
    const throwBlanket = box(0.5, 0.06, 0.44, standard('#f4e3cf', { roughness: 1 }), 0.45, 0.66, 0.08);
    throwBlanket.rotation.z = -0.06;
    sofa.add(throwBlanket);

    // 소파 옆 플로어 램프 (따뜻한 불빛)
    const floorLamp = new THREE.Group();
    floorLamp.name = 'floorLamp';
    floorLamp.position.set(2.08, 0, -2.9);
    room.add(floorLamp);
    floorLamp.add(box(0.24, 0.05, 0.24, standard(COLORS.metal), 0, 0.025, 0));
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.5, 8), standard(COLORS.metal));
    lampPole.position.y = 0.78;
    floorLamp.add(lampPole);
    const floorShade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.3, 18, 1, true), standard('#f3dfc7', { side: THREE.DoubleSide, roughness: 0.9 }));
    floorShade.position.y = 1.56;
    floorLamp.add(floorShade);
    const floorBulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), new THREE.MeshBasicMaterial({ color: '#fff2d2' }));
    floorBulb.position.y = 1.48;
    floorLamp.add(floorBulb);
    const lampGlow = new THREE.PointLight(0xffd9a3, 7, 4.2, 2);
    lampGlow.position.set(2.08, 1.45, -2.8);
    room.add(lampGlow);

    // ── 커피 코너 (왼쪽 벽) ──────────────────────────────
    const counter = new THREE.Group();
    counter.name = 'coffeeCounter';
    counter.position.set(-4.1, 0, 1.1);
    room.add(counter);
    const counterWood = standard('#b9855a', { roughness: 0.8 });
    counter.add(box(0.5, 0.86, 1.34, counterWood, 0, 0.43, 0));
    counter.add(box(0.56, 0.06, 1.4, standard('#e4c39d', { roughness: 0.7 }), 0, 0.89, 0));
    counter.add(box(0.46, 0.04, 1.22, standard(COLORS.woodDark), 0, 0.26, 0));
    // 에스프레소 머신
    const machine = new THREE.Group();
    machine.position.set(0, 0.92, -0.34);
    counter.add(machine);
    machine.add(box(0.34, 0.3, 0.3, standard('#6b625c', { roughness: 0.45, metalness: 0.4 }), 0, 0.15, 0));
    machine.add(box(0.36, 0.05, 0.32, standard('#8d8781', { roughness: 0.3, metalness: 0.6 }), 0, 0.32, 0));
    machine.add(box(0.3, 0.04, 0.22, standard('#4c4642'), 0, 0.03, 0.06));
    const groupHead = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 12), standard('#b9b2a8', { metalness: 0.6, roughness: 0.3 }));
    groupHead.position.set(0, 0.16, 0.17);
    machine.add(groupHead);
    const portafilter = box(0.05, 0.03, 0.16, standard('#3b3430'), 0, 0.13, 0.26);
    machine.add(portafilter);
    const steamWand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), standard('#b9b2a8', { metalness: 0.6, roughness: 0.3 }));
    steamWand.position.set(0.15, 0.12, 0.14);
    steamWand.rotation.z = 0.2;
    machine.add(steamWand);
    const espressoCup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.06, 12), standard('#fffaf2'));
    espressoCup.position.set(0, 0.03, 0.24);
    machine.add(espressoCup);
    // 카운터 위 머그잔들
    ['#fffaf2', '#e2a08a', '#a8c4bb'].forEach((color, i) => {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.09, 12), standard(color));
      mug.position.set(0.02, 0.965, 0.16 + i * 0.18);
      mug.castShadow = true;
      counter.add(mug);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 6, 10), standard(color));
      handle.position.set(0.07, 0.97, 0.16 + i * 0.18);
      handle.rotation.y = Math.PI / 2;
      counter.add(handle);
    });
    // 아래 칸의 컵·원두
    const cupStack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), standard('#fffaf2'));
    cupStack.position.set(0, 0.32, 0.3);
    counter.add(cupStack);
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 12), standard('#c9a78c', { roughness: 0.6 }));
    jar.position.set(0, 0.34, -0.1);
    counter.add(jar);
    // 벽 선반 + 머그
    const wallShelf = new THREE.Group();
    wallShelf.name = 'mugShelf';
    wallShelf.position.set(-4.34, 1.72, 1.1);
    room.add(wallShelf);
    wallShelf.add(box(0.3, 0.045, 1.0, standard(COLORS.wood), 0, 0, 0));
    [-0.28, 0.28].forEach((z) => {
      wallShelf.add(box(0.06, 0.16, 0.06, standard(COLORS.woodDark), -0.1, -0.1, z));
    });
    ['#d9b25f', '#7ba7a0', '#c9705c', '#fffaf2'].forEach((color, i) => {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.08, 12), standard(color));
      mug.position.set(0.02, 0.06, -0.36 + i * 0.24);
      wallShelf.add(mug);
    });

    // 정수기 느낌의 작은 소품
    const cooler = new THREE.Group();
    cooler.position.set(8.3, 0, 2.35);
    room.add(cooler);
    cooler.add(box(0.42, 0.92, 0.42, standard('#eef1ee'), 0, 0.46, 0));
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.36, 16), standard('#bcd9e6', { transparent: true, opacity: 0.85 }));
    bottle.position.set(0, 1.1, 0);
    cooler.add(bottle);

    // 천장 없이 아늑한 조명
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.42, 20, 1, true), standard('#f0d9c2', { side: THREE.DoubleSide }));
    lampShade.position.set(0, 3.25, 0.6);
    room.add(lampShade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), new THREE.MeshBasicMaterial({ color: '#fff3d6' }));
    bulb.position.set(0, 3.12, 0.6);
    room.add(bulb);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6), standard('#7c6653'));
    cord.position.set(0, 3.45, 0.6);
    room.add(cord);

    this._buildSign(room);
    this._buildMealBoard(room);
    this._buildPantry(room);
    this._buildCafe(room);
    this._buildReadingNook(room);
    this._buildDirectorOffice(room);
    this._buildRestArea(room);
    this._buildDirector(room);
  }

  /* ── 네온 간판 바로 아래 '오늘의 메뉴' 팻말 ─────────────── */

  _buildMealBoard(room) {
    const group = new THREE.Group();
    group.name = 'mealBoard';
    group.position.set(0, MEAL_BOARD.centerY, MEAL_BOARD.z);
    room.add(group);

    // 깔끔한 단색 판 + 얇은 우드 테 (네온 발광 테두리 없음)
    const panelMat = standard('#fffdf7', { roughness: 0.62, metalness: 0.03 });
    const frameMat = standard('#c2a077', { roughness: 0.72 });
    group.add(box(MEAL_BOARD.width, MEAL_BOARD.height, 0.07, panelMat, 0, 0, -0.045));
    group.add(box(MEAL_BOARD.width - 0.03, 0.032, 0.075, frameMat, 0, MEAL_BOARD.height / 2 - 0.016, -0.03));
    group.add(box(MEAL_BOARD.width - 0.03, 0.032, 0.075, frameMat, 0, -MEAL_BOARD.height / 2 + 0.016, -0.03));
    group.add(box(0.032, MEAL_BOARD.height - 0.02, 0.075, frameMat, -MEAL_BOARD.width / 2 + 0.016, 0, -0.03));
    group.add(box(0.032, MEAL_BOARD.height - 0.02, 0.075, frameMat, MEAL_BOARD.width / 2 - 0.016, 0, -0.03));
    // 위쪽 걸이
    group.add(box(0.16, 0.03, 0.05, standard('#9a9184', { roughness: 0.45, metalness: 0.3 }), 0, MEAL_BOARD.height / 2 + 0.016, -0.02));

    this._mealCanvas = makeCanvas(MEAL_BOARD.canvasWidth, MEAL_BOARD.canvasHeight);
    this._mealTexture = new THREE.CanvasTexture(this._mealCanvas);
    this._mealTexture.colorSpace = THREE.SRGBColorSpace;
    this._mealTexture.anisotropy = 4;

    const faceWidth = MEAL_BOARD.width - 0.12;
    const faceHeight = faceWidth * (MEAL_BOARD.canvasHeight / MEAL_BOARD.canvasWidth);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(faceWidth, faceHeight),
      new THREE.MeshStandardMaterial({
        map: this._mealTexture,
        roughness: 0.76,
        metalness: 0.02,
        emissiveIntensity: 0,
      })
    );
    face.name = 'mealBoardFace';
    face.position.set(0, 0, 0.03);
    group.add(face);

    // 눌러서 오늘 급식 상세 모달 열기
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(MEAL_BOARD.width + 0.06, MEAL_BOARD.height + 0.06, 0.2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.name = 'mealBoardHit';
    hit.userData.mealBoard = true;
    group.add(hit);
    this.pickables.push(hit);

    this._mealBoard = { group, face, canvas: this._mealCanvas, texture: this._mealTexture, hit };
    this.meal = null;
    drawMealPlacard(this._mealCanvas);
    this._mealTexture.needsUpdate = true;
  }

  /**
   * 오늘의 급식 자료를 기억해 둡니다 (벽에는 메뉴를 나열하지 않고, 팻말을 누르면 모달로 보여 줘요).
   * @param {{ dateLabel?:string, items?:string[], emptyMessage?:string,
   *           emptyHint?:string, calories?:string, schoolName?:string, mealType?:string, loading?:boolean }} menu
   */
  setMealMenu(menu) {
    this.meal = menu && typeof menu === 'object' ? menu : null;
    return this.meal;
  }

  /* ── 뒤쪽 벽 네온 간판 (다크 아크릴 + 시안 네온 글자) ───── */

  _buildSign(room) {
    const sign = new THREE.Group();
    sign.name = 'officeSign';
    sign.position.set(0, 2.62, -3.4);
    room.add(sign);

    // 네온 빛 번짐
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 0.94),
      new THREE.MeshBasicMaterial({
        map: neonGlowTexture(),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    glow.name = 'officeSignGlow';
    glow.position.set(0, -0.02, -0.04);
    sign.add(glow);

    // 다크 차콜·네이비 아크릴 패널 + 네온 테
    const panelMat = standard('#1a2130', { roughness: 0.34, metalness: 0.42 });
    const insetMat = standard('#0d1320', { roughness: 0.42, metalness: 0.28 });
    const neonMat = new THREE.MeshBasicMaterial({ color: '#7cf3e4', toneMapped: false });
    const neonWarm = new THREE.MeshBasicMaterial({ color: '#fff0c8', toneMapped: false });
    sign.add(box(2.96, 0.9, 0.1, panelMat, 0, 0, -0.05));
    sign.add(box(2.82, 0.76, 0.08, insetMat, 0, 0, 0));
    // 네온 테 (시안 위·아래, 민트 좌·우)
    sign.add(box(2.86, 0.045, 0.06, neonMat, 0, 0.45, 0.04));
    sign.add(box(2.86, 0.045, 0.06, neonMat, 0, -0.45, 0.04));
    sign.add(box(0.045, 0.9, 0.06, neonMat, -1.44, 0, 0.04));
    sign.add(box(0.045, 0.9, 0.06, neonMat, 1.44, 0, 0.04));
    // 걸이 브래킷
    [-0.9, 0.9].forEach((x) => {
      sign.add(box(0.06, 0.08, 0.12, standard('#2a3242', { roughness: 0.4, metalness: 0.5 }), x, 0.49, 0.02));
    });

    const texture = signTexture();
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 0.72),
      new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.36,
        metalness: 0.12,
        emissive: new THREE.Color('#ffffff'),
        emissiveMap: texture,
        emissiveIntensity: 0.9,
      })
    );
    face.name = 'officeSignFace';
    face.position.set(0, 0, 0.052);
    sign.add(face);

    // 위에서 비추는 작은 네온 조명 두 개
    [-1.1, 1.1].forEach((x) => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.042, 0.08, 12), standard('#2a3242', { metalness: 0.4, roughness: 0.4 }));
      body.position.set(x, 0.56, 0.12);
      sign.add(body);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), neonWarm);
      lamp.position.set(x, 0.52, 0.13);
      sign.add(lamp);
    });
  }

  /* ── 탕비실(팬트리) 존 ──────────────────────────────── */

  _buildPantry(room) {
    const zone = new THREE.Group();
    zone.name = 'pantryZone';
    room.add(zone);

    const wood = standard('#b9855a', { roughness: 0.8 });
    const woodDark = standard(COLORS.woodDark, { roughness: 0.8 });
    const metal = standard('#b9b2a8', { roughness: 0.3, metalness: 0.6 });

    // 타일 바닥 + 나무 테두리 (남쪽은 책장까지 이어짐)
    const tile = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.02, 3.85),
      standard('#ffffff', { map: pantryTileTexture(), roughness: 0.55 })
    );
    tile.name = 'pantryFloor';
    tile.position.set(-3.68, 0.012, 1.42);
    tile.receiveShadow = true;
    zone.add(tile);
    [-0.48, 3.33].forEach((z) => {
      zone.add(box(1.54, 0.03, 0.06, woodDark, -3.68, 0.015, z));
    });
    zone.add(box(0.06, 0.03, 3.85, woodDark, -2.95, 0.015, 1.42));

    // 우드 슬랫 파티션 — 짧은 화면만 남기고 동·남쪽은 활짝 열어 통로를 넓힘
    const partition = new THREE.Group();
    partition.name = 'pantryPartition';
    partition.position.set(-2.95, 0, 0);
    zone.add(partition);
    [-0.42, 1.05].forEach((z) => {
      partition.add(box(0.12, 1.66, 0.12, woodDark, 0, 0.83, z));
    });
    partition.add(box(0.09, 0.1, 1.52, wood, 0, 1.62, 0.315));
    for (let i = 0; i < 7; i += 1) {
      partition.add(box(0.055, 1.5, 0.08, wood, 0, 0.79, -0.31 + i * 0.2));
    }

    // 북서쪽 모서리의 짧은 슬랫 화면 (책장 앞)
    const southPanel = new THREE.Group();
    southPanel.name = 'pantrySouth';
    zone.add(southPanel);
    for (let i = 0; i < 3; i += 1) {
      southPanel.add(box(0.08, 1.5, 0.055, wood, -4.32 + i * 0.2, 0.79, -0.52));
    }
    southPanel.add(box(0.56, 0.1, 0.09, wood, -4.12, 1.62, -0.52));

    // 입구 명패
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.245),
      new THREE.MeshBasicMaterial({ map: pantryPlateTexture() })
    );
    plate.name = 'pantryPlate';
    plate.position.set(-2.9, 1.86, 1.95);
    plate.rotation.y = Math.PI / 2;
    zone.add(plate);
    [-0.22, 0.22].forEach((dz) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 6), metal);
      rod.position.set(-2.93, 1.78, 1.95 + dz);
      zone.add(rod);
    });

    // 카운터 끝에 붙박이 스툴 (하이 카운터에 앉아 마시는 자리)
    const stool = new THREE.Group();
    stool.name = 'pantryStool';
    stool.position.set(-3.74, 0, 0.62);
    zone.add(stool);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 16), standard('#e7b58f'));
    seat.position.y = 0.66;
    seat.castShadow = true;
    stool.add(seat);
    stool.add(box(0.05, 0.64, 0.05, woodDark, 0, 0.32, 0));
    const stoolBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), woodDark);
    stoolBase.position.y = 0.015;
    stool.add(stoolBase);

    // 싱크대 카운터 + 수도꼭지 + 정수기
    const sink = new THREE.Group();
    sink.name = 'pantrySink';
    sink.position.set(-4.1, 0, 2.18);
    zone.add(sink);
    sink.add(box(0.5, 0.86, 0.7, wood, 0, 0.43, 0));
    sink.add(box(0.56, 0.06, 0.76, standard('#e4c39d', { roughness: 0.7 }), 0, 0.89, 0));
    sink.add(box(0.42, 0.04, 0.6, standard('#e4c39d'), 0, 0.3, 0));
    sink.add(box(0.32, 0.14, 0.36, standard('#cfd6d4', { metalness: 0.4, roughness: 0.35 }), 0, 0.86, -0.08));
    sink.add(box(0.25, 0.1, 0.3, standard('#aab4b1'), 0, 0.855, -0.08));
    const tapPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 10), metal);
    tapPole.position.set(0, 1.05, -0.28);
    sink.add(tapPole);
    sink.add(box(0.028, 0.028, 0.18, metal, 0, 1.18, -0.2));
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.08, 8), metal);
    nozzle.position.set(0, 1.14, -0.12);
    sink.add(nozzle);
    const soap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.13, 10), standard('#e9d9c2'));
    soap.position.set(0.16, 0.985, -0.02);
    sink.add(soap);
    // 정수기
    const purifier = new THREE.Group();
    purifier.name = 'pantryPurifier';
    purifier.position.set(0.02, 0.92, 0.27);
    sink.add(purifier);
    purifier.add(box(0.22, 0.44, 0.24, standard('#eef1ee', { roughness: 0.45 }), 0, 0.22, 0));
    purifier.add(box(0.18, 0.16, 0.02, standard('#bcd9e6', { roughness: 0.3 }), 0, 0.3, 0.125));
    purifier.add(box(0.05, 0.05, 0.06, metal, -0.05, 0.06, 0.14));
    purifier.add(box(0.05, 0.05, 0.06, metal, 0.05, 0.06, 0.14));

    // 벽면 메뉴판
    const menu = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.7),
      new THREE.MeshStandardMaterial({ map: pantryMenuTexture(), roughness: 0.85 })
    );
    menu.name = 'pantryMenu';
    menu.position.set(-4.4, 1.58, 2.25);
    menu.rotation.y = Math.PI / 2;
    zone.add(menu);
    zone.add(box(0.04, 0.78, 0.64, woodDark, -4.42, 1.58, 2.25));

    // 미니 냉장고 (안쪽 끝)
    const fridge = new THREE.Group();
    fridge.name = 'pantryFridge';
    fridge.position.set(-4.16, 0, 3.0);
    zone.add(fridge);
    fridge.add(box(0.56, 1.3, 0.58, standard('#f3f1ea', { roughness: 0.45, metalness: 0.15 }), 0, 0.65, 0));
    fridge.add(box(0.5, 0.025, 0.02, standard('#cfcabf'), 0, 0.92, 0.295));
    fridge.add(box(0.035, 0.42, 0.035, metal, 0.2, 1.06, 0.3));
    fridge.add(box(0.09, 0.09, 0.015, standard('#e2a08a'), -0.12, 1.14, 0.3));
    fridge.add(box(0.09, 0.09, 0.015, standard('#a8c4bb'), 0.02, 1.05, 0.3));

    // 카운터 위 소품 · 허브 화분
    const herb = this._makePlant(0.09, 0.2, 0.12);
    herb.position.set(-4.06, 0.92, 1.55);
    zone.add(herb);
    ['#fffaf2', '#a8c4bb'].forEach((color, i) => {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.085, 12), standard(color));
      mug.position.set(-4.02, 0.965, 2.0 + i * 0.14);
      zone.add(mug);
    });
    // 접시 정리대
    for (let i = 0; i < 3; i += 1) {
      const plateMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 16), standard('#fffdf6'));
      plateMesh.position.set(-4.12, 0.95 + i * 0.018, 2.3);
      plateMesh.rotation.z = 0.06;
      zone.add(plateMesh);
    }

    // 팬던트 조명 두 개 (따뜻한 전구)
    [0.85, 2.05].forEach((z) => {
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 6), standard('#7c6653'));
      string.position.set(-3.7, 2.68, z);
      zone.add(string);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.14, 16, 1, true), standard('#e9c8a1', { side: THREE.DoubleSide, roughness: 0.9 }));
      shade.position.set(-3.7, 2.3, z);
      zone.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), new THREE.MeshBasicMaterial({ color: '#fff0cc' }));
      bulb.position.set(-3.7, 2.24, z);
      zone.add(bulb);
    });
  }

  /* ── 사내 카페 (앞쪽) — 체크 타일·아치·카운터·티테이블 ──── */

  _buildCafe(room) {
    const zone = new THREE.Group();
    zone.name = 'cafeZone';
    room.add(zone);

    const wood = standard('#b9855a', { roughness: 0.78 });
    const woodLight = standard('#d9b98f', { roughness: 0.82 });
    const woodDark = standard(COLORS.woodDark, { roughness: 0.8 });
    const walnut = standard('#6b4a33', { roughness: 0.7 });
    const metal = standard('#b9b2a8', { roughness: 0.3, metalness: 0.6 });
    const brass = standard(COLORS.brass, { roughness: 0.35, metalness: 0.5 });
    const cream = standard('#f6e8d4', { roughness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#dcecf2', transparent: true, opacity: 0.3, roughness: 0.12 });
    const greenDeep = standard('#1E3932', { roughness: 0.75 });
    const green = standard('#00704A', { roughness: 0.6 });

    // ── 바닥: 따뜻한 오크 플랭크 (카페 존 전체) ──
    const cafeFloor = new THREE.Mesh(
      new THREE.BoxGeometry(CAFE.maxX - CAFE.minX, 0.02, CAFE.maxZ - CAFE.minZ),
      standard('#f2d9b4', { map: woodTexture(), roughness: 0.58 })
    );
    cafeFloor.name = 'cafeFloor';
    cafeFloor.position.set((CAFE.minX + CAFE.maxX) / 2, 0.013, (CAFE.minZ + CAFE.maxZ) / 2);
    cafeFloor.receiveShadow = true;
    zone.add(cafeFloor);
    // 바닥 테두리 (월넛)
    zone.add(box(CAFE.maxX - CAFE.minX, 0.035, 0.07, walnut, (CAFE.minX + CAFE.maxX) / 2, 0.018, CAFE.maxZ));
    zone.add(box(0.07, 0.035, CAFE.maxZ - CAFE.minZ, walnut, CAFE.minX, 0.018, (CAFE.minZ + CAFE.maxZ) / 2));
    zone.add(box(0.07, 0.035, CAFE.maxZ - CAFE.minZ, walnut, CAFE.maxX, 0.018, (CAFE.minZ + CAFE.maxZ) / 2));

    // ── 딥 그린 포인트 월 (왼쪽 벽 + 카운터 뒤) ──
    const wallPanel = new THREE.Group();
    wallPanel.name = 'cafeGreenWall';
    zone.add(wallPanel);
    wallPanel.add(box(0.09, 2.74, CAFE.maxZ - CAFE.minZ - 0.06, greenDeep, CAFE.minX + 0.12, 1.37, (CAFE.minZ + CAFE.maxZ) / 2));
    // 그린 월 상단 몰딩 · 하단 우드 걸레받이
    wallPanel.add(box(0.13, 0.1, CAFE.maxZ - CAFE.minZ - 0.04, brass, CAFE.minX + 0.13, 2.72, (CAFE.minZ + CAFE.maxZ) / 2));
    wallPanel.add(box(0.13, 0.16, CAFE.maxZ - CAFE.minZ - 0.04, walnut, CAFE.minX + 0.13, 0.09, (CAFE.minZ + CAFE.maxZ) / 2));
    // 세로 슬랫 장식 (그린 패널 위)
    for (let i = 0; i < 12; i += 1) {
      const z = CAFE.minZ + 0.42 + i * 0.29;
      wallPanel.add(box(0.03, 2.2, 0.05, green, CAFE.minX + 0.17, 1.42, z));
    }

    // ── 낮은 우드 슬랫 파티션 (사무실과 카페 경계, 넓은 오픈 통로 세 곳은 비움) ──
    const partition = new THREE.Group();
    partition.name = 'cafePartition';
    zone.add(partition);
    const zP = CAFE.partitionZ;
    const segments = [
      [CAFE.minX, CAFE.openings[0][0]],
      [CAFE.openings[0][1], CAFE.openings[1][0]],
      [CAFE.openings[1][1], CAFE.openings[2][0]],
      [CAFE.openings[2][1], 5.45],
    ];
    segments.forEach(([x1, x2]) => {
      const w = x2 - x1;
      if (w <= 0.05) return;
      const cx = (x1 + x2) / 2;
      partition.add(box(0.13, 1.2, 0.13, walnut, x1 + 0.065, 0.6, zP));
      partition.add(box(0.13, 1.2, 0.13, walnut, x2 - 0.065, 0.6, zP));
      partition.add(box(w, 0.11, 0.11, wood, cx, 1.16, zP));     // 상판 레일
      partition.add(box(w, 0.07, 0.09, walnut, cx, 0.2, zP));
      const slats = Math.max(1, Math.round((w - 0.1) / 0.17));
      for (let i = 0; i < slats; i += 1) {
        const x = x1 + 0.12 + (w - 0.24) * (slats === 1 ? 0.5 : i / (slats - 1));
        partition.add(box(0.06, 0.9, 0.06, woodLight, x, 0.68, zP));
      }
      // 상판 위 화분 · 작은 램프
      const pot = this._makePlant(0.09, 0.26, 0.12);
      pot.position.set(cx, 1.16, zP);
      partition.add(pot);
    });

    // ── 카페 입구 사인 (가운데 오픈 통로 위) ──
    const archCx = (CAFE.openings[1][0] + CAFE.openings[1][1]) / 2;
    const sign = new THREE.Group();
    sign.name = 'cafeSign';
    sign.position.set(archCx, 2.98, zP);
    zone.add(sign);
    sign.add(box(1.32, 0.46, 0.06, greenDeep, 0, 0, 0));
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 0.38),
      new THREE.MeshStandardMaterial({ map: cafeSignTexture(), roughness: 0.8, emissive: new THREE.Color('#0b3b2c'), emissiveIntensity: 0.25 })
    );
    signFace.name = 'cafeSignFace';
    signFace.position.set(0, 0, 0.036);
    sign.add(signFace);
    [-0.54, 0.54].forEach((x) => {
      sign.add(box(0.012, 0.36, 0.012, brass, x, 0.36, 0));
    });

    // ── 스타벅스 스타일 카운터: 백바 + 바 + 머신 2구 + 그라인더 + 디저트 쇼케이스 ──
    const counter = new THREE.Group();
    counter.name = 'cafeCounter';
    zone.add(counter);
    const barZ = (CAFE.counterZ1 + CAFE.counterZ2) / 2;
    const barLen = CAFE.counterZ2 - CAFE.counterZ1;
    // 백바 선반 (왼쪽 벽 · 원두/텀블러/머그 진열)
    [1.42, 1.78, 2.14].forEach((y, si) => {
      counter.add(box(0.2, 0.04, barLen - 0.1, woodDark, CAFE.counterX1 + 0.1, y, barZ));
      // 선반 위 소품: 원두 자루 · 텀블러 · 머그
      for (let i = 0; i < 4; i += 1) {
        const z = barZ - 1.2 + i * 0.8;
        if (si === 0) {
          const bag = box(0.12, 0.2, 0.14, standard(i % 2 ? '#7a4d2c' : '#5d3a22', { roughness: 0.85 }), CAFE.counterX1 + 0.12, y + 0.12, z);
          counter.add(bag);
          counter.add(box(0.1, 0.05, 0.05, green, CAFE.counterX1 + 0.12, y + 0.16, z + 0.07));
        } else if (si === 1) {
          const tumbler = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.19, 14), standard(i % 2 ? '#e9e4dc' : '#1E3932', { roughness: 0.35, metalness: 0.25 }));
          tumbler.position.set(CAFE.counterX1 + 0.12, y + 0.115, z);
          counter.add(tumbler);
          const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.03, 14), metal);
          lid.position.set(CAFE.counterX1 + 0.12, y + 0.225, z);
          counter.add(lid);
        } else {
          const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.043, 0.09, 14), standard(['#fffaf2', '#c98f6b', '#a8c4bb', '#d9b25f'][i], { roughness: 0.6 }));
          mug.position.set(CAFE.counterX1 + 0.12, y + 0.065, z);
          counter.add(mug);
          const handle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 10), mug.material);
          handle.position.set(CAFE.counterX1 + 0.12, y + 0.07, z + 0.05);
          handle.rotation.y = Math.PI / 2;
          counter.add(handle);
        }
      }
    });
    // 백바 뒤 유리 진열 (원두 통)
    [0.6, 0.95].forEach((y, si) => {
      for (let i = 0; i < 3; i += 1) {
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.17, 12), standard('#a8c4bb', { roughness: 0.5, transparent: true, opacity: 0.9 }));
        jar.position.set(CAFE.counterX1 + 0.28, y, barZ - 1.25 + i * 0.28 + (si ? 0.14 : 0));
        counter.add(jar);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), brass);
        lid.position.set(CAFE.counterX1 + 0.28, y + 0.1, jar.position.z);
        counter.add(lid);
      }
    });
    // 카운터 본체 (월넛 · 황동 발받침대)
    const counterCx = (CAFE.counterX2 + CAFE.counterX1 + 0.3) / 2;
    counter.add(box(0.62, 1.02, barLen, walnut, counterCx, 0.51, barZ));
    counter.add(box(0.74, 0.07, barLen + 0.06, standard('#e8cfad', { roughness: 0.55 }), counterCx, 1.05, barZ));
    counter.add(box(0.03, 0.6, barLen - 0.14, greenDeep, CAFE.counterX2 - 0.01, 0.55, barZ));   // 앞면 그린 패널
    counter.add(box(0.04, 0.04, barLen - 0.2, brass, CAFE.counterX2 + 0.06, 0.16, barZ));       // 발받침대
    counter.add(box(0.05, 0.02, barLen - 0.2, woodDark, counterCx, 0.03, barZ));
    // 카운터 상판 앞쪽 좁은 바 (서서 마시는 자리 느낌)
    counter.add(box(0.16, 0.04, barLen - 0.2, standard('#f2e2c8', { roughness: 0.5 }), CAFE.counterX2 + 0.1, 1.08, barZ));

    // 에스프레소 머신 2구
    const machineAt = (z, name) => {
      const machine = new THREE.Group();
      machine.name = name || 'cafeEspresso';
      machine.position.set(counterCx + 0.02, 1.085, z);
      counter.add(machine);
      machine.add(box(0.34, 0.32, 0.4, standard('#c9ccce', { roughness: 0.3, metalness: 0.55 }), 0, 0.16, 0));
      machine.add(box(0.38, 0.05, 0.44, metal, 0, 0.335, 0));
      machine.add(box(0.3, 0.05, 0.3, standard('#3f3a36'), 0, 0.02, 0.03));
      // 2구 그룹 헤드 + 포터필터
      [-0.1, 0.1].forEach((dz) => {
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 12), metal);
        head.position.set(0.14, 0.16, dz);
        head.rotation.z = Math.PI / 2;
        machine.add(head);
        const handle = box(0.16, 0.025, 0.04, standard('#3b3430'), 0.24, 0.135, dz);
        machine.add(handle);
      });
      machine.add(box(0.06, 0.02, 0.24, brass, -0.16, 0.2, 0));
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.06, 12), cream);
      cup.position.set(0.2, 0.03, 0.22);
      machine.add(cup);
      const steam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), metal);
      steam.position.set(0.16, 0.14, -0.19);
      steam.rotation.z = 0.2;
      machine.add(steam);
      return machine;
    };
    machineAt(5.08, 'cafeEspresso');
    machineAt(5.56, 'cafeEspresso2');
    // 원두 그라인더
    const grinder = new THREE.Group();
    grinder.name = 'cafeGrinder';
    grinder.position.set(counterCx + 0.02, 1.085, 6.0);
    counter.add(grinder);
    grinder.add(box(0.17, 0.26, 0.17, standard('#5d544e', { roughness: 0.5 }), 0, 0.13, 0));
    const hopper = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 14, 1, true), glassMat);
    hopper.position.y = 0.34;
    grinder.add(hopper);
    grinder.add(box(0.11, 0.02, 0.11, metal, 0, 0.02, 0.11));
    // 디저트 · 샌드위치 쇼케이스 (유리)
    const showcase = new THREE.Group();
    showcase.name = 'cafeShowcase';
    showcase.position.set(counterCx + 0.02, 1.085, 6.85);
    counter.add(showcase);
    showcase.add(box(0.54, 0.07, 0.86, walnut, 0, 0.035, 0));
    showcase.add(box(0.5, 0.02, 0.82, cream, 0, 0.08, 0));
    const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.4, 0.84), glassMat);
    caseGlass.position.set(0, 0.29, 0);
    showcase.add(caseGlass);
    showcase.add(box(0.5, 0.02, 0.82, glassMat, 0, 0.29, 0));
    showcase.add(box(0.54, 0.04, 0.86, woodDark, 0, 0.5, 0));
    const desserts = ['#e9b981', '#f0c9d4', '#c98f6b', '#f4e2c2', '#d9a86b', '#c8b18c'];
    desserts.forEach((color, i) => {
      const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.08, 12), standard(color, { roughness: 0.7 }));
      cake.position.set(-0.14 + (i % 2) * 0.28, i < 2 ? 0.14 : (i < 4 ? 0.3 : 0.44), -0.3 + Math.floor(i / 2) * 0.24);
      showcase.add(cake);
      showcase.add(box(0.13, 0.012, 0.13, cream, cake.position.x, cake.position.y - 0.045, cake.position.z));
    });
    // 카운터 위 머그 · 컵 정리대 · 팁 자
    ['#fffaf2', '#e2a08a', '#a8c4bb'].forEach((color, i) => {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.09, 12), standard(color));
      mug.position.set(CAFE.counterX2 - 0.16, 1.13, 5.86 + i * 0.13);
      counter.add(mug);
    });
    const cupStack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), cream);
    cupStack.position.set(CAFE.counterX2 - 0.16, 1.18, 6.34);
    counter.add(cupStack);
    const tip = new THREE.Group();
    tip.name = 'cafeTipJar';
    tip.position.set(CAFE.counterX2 - 0.14, 1.11, 7.36);
    counter.add(tip);
    const tipJar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), glassMat);
    tipJar.position.y = 0.06;
    tip.add(tipJar);
    tip.add(box(0.09, 0.01, 0.005, standard('#f0cf9e'), 0, 0.08, 0.055));

    // ── 카페 메뉴보드 (벽면 · 캔버스) ──
    const menuBoard = new THREE.Group();
    menuBoard.name = 'cafeMenuBoard';
    zone.add(menuBoard);
    const menuZ = 5.2;
    menuBoard.add(box(0.06, 0.96, 0.84, walnut, CAFE.minX + 0.22, 1.72, menuZ));
    const menuFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.78, 0.9),
      new THREE.MeshStandardMaterial({ map: cafeMenuTexture(), roughness: 0.85 })
    );
    menuFace.name = 'cafeMenuFace';
    menuFace.position.set(CAFE.minX + 0.26, 1.72, menuZ);
    menuFace.rotation.y = Math.PI / 2;
    menuBoard.add(menuFace);

    // ── 그린 네온 로고 간판 (☕ STAR OFFICE CAFE) ──
    const neon = new THREE.Group();
    neon.name = 'cafeNeonSign';
    zone.add(neon);
    const neonTex = cafeNeonTexture();
    const neonPlate = box(0.05, 0.5, 2.06, greenDeep, CAFE.minX + 0.24, 2.52, 6.7);
    neon.add(neonPlate);
    const neonFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.98, 0.42),
      new THREE.MeshStandardMaterial({ map: neonTex, roughness: 0.35, emissive: new THREE.Color('#2fd39b'), emissiveMap: neonTex, emissiveIntensity: 1.35 })
    );
    neonFace.name = 'cafeNeonFace';
    neonFace.position.set(CAFE.minX + 0.28, 2.52, 6.7);
    neonFace.rotation.y = Math.PI / 2;
    neon.add(neonFace);
    const neonGlow = new THREE.PointLight(0x3ee6a8, 6.5, 4.6, 2);
    neonGlow.position.set(CAFE.minX + 0.6, 2.5, 6.7);
    neon.add(neonGlow);

    // ── 테이블 4개 (원형 2 + 사각 2) + 의자 8개 ──
    CAFE_TABLES.forEach((table, ti) => {
      const group = new THREE.Group();
      group.name = table.id;
      group.position.set(table.x, 0, table.z);
      zone.add(group);
      if (table.shape === 'square') {
        group.add(box(0.64, 0.05, 0.64, standard('#e8cfad', { roughness: 0.55 }), 0, table.top, 0));
        group.add(box(0.6, 0.03, 0.6, woodDark, 0, table.top - 0.035, 0));
        [0.26, -0.26].forEach((x) => {
          [0.26, -0.26].forEach((z) => {
            group.add(box(0.05, table.top - 0.06, 0.05, walnut, x, (table.top - 0.06) / 2, z));
          });
        });
        group.add(box(0.5, 0.04, 0.5, woodDark, 0, 0.04, 0));
      } else {
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 28), standard('#e8cfad', { roughness: 0.55 }));
        top.position.y = table.top;
        top.castShadow = true;
        top.receiveShadow = true;
        group.add(top);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 28), walnut);
        rim.position.y = table.top;
        rim.rotation.x = Math.PI / 2;
        group.add(rim);
        const column = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, table.top - 0.06, 14), metal);
        column.position.y = (table.top - 0.06) / 2;
        group.add(column);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 0.04, 20), walnut);
        base.position.y = 0.02;
        group.add(base);
      }
      // 테이블 위 소품 (머그 · 접시 · 작은 화분)
      ['#fffaf2', '#e2a08a'].forEach((color, i) => {
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.043, 0.085, 12), standard(color));
        mug.position.set(-0.12 + i * 0.24, table.top + 0.068, 0.1);
        group.add(mug);
      });
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 16), cream);
      plate.position.set(0, table.top + 0.031, -0.12);
      group.add(plate);
      group.add(box(0.08, 0.03, 0.08, standard('#d9a86b', { roughness: 0.8 }), 0, table.top + 0.05, -0.12));
      if (ti % 2 === 1) {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.09, 14), standard('#a8c4bb'));
        pot.position.set(0.2, table.top + 0.07, -0.18);
        group.add(pot);
      }
    });
    CAFE_CHAIRS.forEach((chair) => {
      const group = new THREE.Group();
      group.name = chair.id;
      group.position.set(chair.x, 0, chair.z);
      group.rotation.y = chair.yaw;
      zone.add(group);
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.185, 0.05, 20), standard('#d9b98f', { roughness: 0.7 }));
      seat.position.y = 0.45;
      seat.castShadow = true;
      group.add(seat);
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.035, 20), standard('#c98f6b', { roughness: 0.95 }));
      cushion.position.y = 0.487;
      group.add(cushion);
      [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]].forEach(([x, z]) => {
        const leg = box(0.035, 0.44, 0.035, walnut, x, 0.22, z);
        leg.rotation.x = z > 0 ? -0.05 : 0.05;
        group.add(leg);
      });
      // 낮은 등받이 (테이블 반대쪽)
      [-0.15, 0.15].forEach((x) => {
        group.add(box(0.032, 0.26, 0.032, walnut, x, 0.58, -0.15));
      });
      group.add(box(0.34, 0.12, 0.04, standard('#d9b98f', { roughness: 0.7 }), 0, 0.7, -0.15));
      const rest = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 16), brass);
      rest.position.y = 0.22;
      rest.rotation.x = Math.PI / 2;
      group.add(rest);
    });

    // ── 따뜻한 황동 펜던트 조명 (테이블 위) ──
    const pendants = new THREE.Group();
    pendants.name = 'cafePendant';
    zone.add(pendants);
    CAFE_TABLES.forEach((table) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.8, 6), standard('#5d4636'));
      cord.position.set(table.x, 2.95, table.z);
      pendants.add(cord);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.18, 18, 1, true), standard('#3f5a4e', { side: THREE.DoubleSide, roughness: 0.55, metalness: 0.35 }));
      shade.position.set(table.x, 2.47, table.z);
      pendants.add(shade);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.014, 6, 20), brass);
      rim.position.set(table.x, 2.38, table.z);
      rim.rotation.x = Math.PI / 2;
      pendants.add(rim);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), new THREE.MeshBasicMaterial({ color: '#fff0cc' }));
      bulb.position.set(table.x, 2.41, table.z);
      pendants.add(bulb);
      const glow = new THREE.PointLight(0xffd6a4, 4.2, 3.4, 2);
      glow.position.set(table.x, 2.2, table.z);
      pendants.add(glow);
    });
    const cafeLight = new THREE.PointLight(0xffe0b8, 14, 11, 2);
    cafeLight.position.set(-1.0, 2.6, 6.2);
    zone.add(cafeLight);

    // ── 커뮤니티 바 테이블 (가운데 · 서서 마시는 자리) ──
    const community = new THREE.Group();
    community.name = 'cafeCommunityTable';
    community.position.set(6.7, 0, 6.4);
    zone.add(community);
    community.add(box(2.2, 0.06, 0.8, standard('#c99a68', { roughness: 0.55 }), 0, 1.02, 0));
    community.add(box(2.14, 0.04, 0.74, walnut, 0, 0.97, 0));
    [[-0.95, 0], [0.95, 0]].forEach(([x]) => {
      community.add(box(0.08, 0.96, 0.7, walnut, x, 0.48, 0));
      [-0.28, 0.28].forEach((z) => community.add(box(0.16, 0.03, 0.05, brass, x, 0.16, z)));
    });
    [-0.7, -0.2, 0.35, 0.85].forEach((x) => {
      const stool = new THREE.Group();
      stool.position.set(x, 0, -0.72);
      community.add(stool);
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16), standard('#c98f6b', { roughness: 0.9 }));
      seat.position.y = 0.68;
      stool.add(seat);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.66, 10), metal);
      pole.position.y = 0.33;
      stool.add(pole);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.03, 16), walnut);
      foot.position.y = 0.015;
      stool.add(foot);
    });

    // 스탠드 조명 (카페 입구 옆)과 화분
    const lamp = new THREE.Group();
    lamp.name = 'cafeLamp';
    lamp.position.set(5.16, 0, 4.6);
    zone.add(lamp);
    lamp.add(box(0.26, 0.05, 0.26, brass, 0, 0.025, 0));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.46, 8), brass);
    pole.position.y = 0.75;
    lamp.add(pole);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.27, 16, 1, true), standard('#f3dfc7', { side: THREE.DoubleSide, roughness: 0.9 }));
    lampShade.position.y = 1.52;
    lamp.add(lampShade);
    const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), new THREE.MeshBasicMaterial({ color: '#fff2d2' }));
    lampBulb.position.y = 1.45;
    lamp.add(lampBulb);

    const plantA = this._makePlant(0.26, 0.86, 0.34);
    plantA.name = 'cafePlant1';
    plantA.position.set(-2.6, 0, 7.82);
    zone.add(plantA);
    const plantB = this._makePlant(0.3, 0.92, 0.36);
    plantB.name = 'cafePlant2';
    plantB.position.set(9.5, 0, 4.62);
    zone.add(plantB);

    // 카운터 앞 작은 러그
    const rug = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), standard('#ffffff', { map: rugTexture(), roughness: 1 }));
    rug.name = 'cafeRug';
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-2.55, 0.024, 6.2);
    rug.receiveShadow = true;
    zone.add(rug);
  }

  /* ── 오른쪽 앞 창가 코너 (넓어진 평수의 햇빛 자리) ──────── */

  _buildReadingNook(room) {
    const nook = new THREE.Group();
    nook.name = 'readingNook';
    room.add(nook);

    const wood = standard('#b9855a', { roughness: 0.72 });
    const woodDark = standard(COLORS.woodDark, { roughness: 0.72 });
    const frameMat = standard(COLORS.trim, { roughness: 0.6 });

    // 오른쪽 벽 창문 (벽 안쪽면 x = 9.84) — 카페 창가 자리
    const win = new THREE.Group();
    win.name = 'rightWindow';
    win.position.set(9.84, 0, 6.15);
    win.rotation.y = -Math.PI / 2;
    nook.add(win);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.3),
      new THREE.MeshBasicMaterial({ map: skyTexture(), toneMapped: false })
    );
    glass.position.set(0, 2.02, 0.01);
    win.add(glass);
    win.add(box(2.34, 0.12, 0.16, frameMat, 0, 2.72, 0.03));
    win.add(box(2.34, 0.12, 0.16, frameMat, 0, 1.32, 0.03));
    win.add(box(0.12, 1.52, 0.16, frameMat, 1.11, 2.02, 0.03));
    win.add(box(0.12, 1.52, 0.16, frameMat, -1.11, 2.02, 0.03));
    win.add(box(0.07, 1.3, 0.11, frameMat, 0, 2.02, 0.04));
    win.add(box(2.1, 0.07, 0.11, frameMat, 0, 2.02, 0.04));
    // 창틱·커튼
    win.add(box(2.5, 0.1, 0.36, frameMat, 0, 1.24, 0.18));
    const curtainMat = standard('#f3ddc8', { roughness: 1 });
    win.add(box(0.32, 1.7, 0.1, curtainMat, -1.24, 2.04, 0.24));
    win.add(box(0.32, 1.7, 0.1, curtainMat, 1.24, 2.04, 0.24));

    // 둥근 러그
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(0.98, 40),
      standard('#ffffff', { map: directorRugTexture(), roughness: 1 })
    );
    rug.name = 'nookRug';
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(8.55, 0.013, 6.15);
    rug.receiveShadow = true;
    nook.add(rug);

    // 창가 벤치 (수납 서랍 + 쿠션)
    const bench = new THREE.Group();
    bench.name = 'windowBench';
    bench.position.set(9.5, 0, 6.15);
    bench.rotation.y = -Math.PI / 2;
    nook.add(bench);
    bench.add(box(1.46, 0.34, 0.56, wood, 0, 0.17, 0));
    bench.add(box(1.5, 0.05, 0.6, woodDark, 0, 0.36, 0));
    const benchCushion = standard('#e9c9a8', { roughness: 1 });
    bench.add(box(1.36, 0.12, 0.5, benchCushion, 0, 0.44, 0));
    [-0.3, 0.34].forEach((x) => {
      bench.add(box(0.2, 0.34, 0.02, standard('#a46f42', { roughness: 0.7 }), x, 0.17, 0.29));
      bench.add(box(0.08, 0.025, 0.02, standard(COLORS.brass), x, 0.19, 0.305));
    });
    [[-0.44, 0.44], [0.44, 0.46]].forEach(([x, y], i) => {
      const pillow = box(0.3, 0.28, 0.12, standard(i ? '#a8c4bb' : '#d97a4f', { roughness: 1 }), x, y, -0.14);
      pillow.rotation.z = i ? -0.14 : 0.18;
      bench.add(pillow);
    });
    const throwBlanket = box(0.44, 0.05, 0.42, standard('#f4e3cf', { roughness: 1 }), 0.5, 0.52, 0.04);
    throwBlanket.rotation.z = -0.05;
    bench.add(throwBlanket);

    // 사이드 테이블 + 화분·머그 (카페 창가)
    const side = new THREE.Group();
    side.name = 'nookTable';
    side.position.set(8.75, 0, 6.15);
    nook.add(side);
    const sideTop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 24), standard(COLORS.wood));
    sideTop.position.y = 0.44;
    sideTop.castShadow = true;
    side.add(sideTop);
    side.add(box(0.05, 0.42, 0.05, woodDark, 0, 0.21, 0));
    side.add(box(0.34, 0.03, 0.34, woodDark, 0, 0.015, 0));
    const sideMug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.09, 14), standard('#fffaf2'));
    sideMug.position.set(0.1, 0.51, 0.04);
    side.add(sideMug);
    const sideBook = box(0.2, 0.03, 0.26, standard('#8f9bd4'), -0.09, 0.48, -0.02);
    sideBook.rotation.y = 0.3;
    side.add(sideBook);

    const plant = this._makePlant(0.28, 0.78, 0.36);
    plant.name = 'nookPlant';
    plant.position.set(9.42, 0, 7.6);
    nook.add(plant);
  }

  /* ── 소장실: 유리·우드 프레임 파티션 + 열린 출입구 ──────── */

  _buildDirectorOffice(room) {
    const D = DIRECTOR;
    const office = new THREE.Group();
    office.name = 'directorOffice';
    room.add(office);

    const wood = standard('#c08a58', { roughness: 0.68 });
    const woodDark = standard('#8a5f3d', { roughness: 0.62 });
    const brass = standard(COLORS.brass, { roughness: 0.3, metalness: 0.6 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: COLORS.glassTint,
      transparent: true,
      opacity: 0.2,
      roughness: 0.06,
      metalness: 0.05,
      emissive: new THREE.Color('#dfeeea'),
      emissiveIntensity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const partition = new THREE.Group();
    partition.name = 'directorPartition';
    office.add(partition);

    /* 축에 맞춘 유리벽 한 구간: 아래·위 레일, 유리판, 기둥·멀리언 */
    const addGlassWall = (x1, z1, x2, z2) => {
      const alongZ = Math.abs(z2 - z1) >= Math.abs(x2 - x1);
      const length = alongZ ? Math.abs(z2 - z1) : Math.abs(x2 - x1);
      if (length < 0.05) return;
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const top = D.glassTop;
      // 아래 · 위 레일
      partition.add(box(alongZ ? 0.1 : length, 0.14, alongZ ? length : 0.1, woodDark, cx, 0.07, cz));
      partition.add(box(alongZ ? 0.1 : length, 0.09, alongZ ? length : 0.1, woodDark, cx, top - 0.045, cz));
      // 유리판
      const pane = box(
        alongZ ? 0.035 : length,
        top - 0.23,
        alongZ ? length : 0.035,
        glassMat, cx, (top + 0.14) / 2, cz
      );
      pane.name = 'directorGlass';
      pane.castShadow = false;
      pane.receiveShadow = false;
      partition.add(pane);
      // 중간 멀리언
      const bays = Math.max(1, Math.round(length / 1.15));
      for (let i = 1; i < bays; i += 1) {
        const t = i / bays;
        partition.add(box(0.07, top, 0.07, wood, x1 + (x2 - x1) * t, top / 2, z1 + (z2 - z1) * t));
      }
      // 양 끝 기둥
      [[x1, z1], [x2, z2]].forEach(([px, pz]) => {
        partition.add(box(0.1, top + 0.08, 0.1, woodDark, px, (top + 0.08) / 2, pz));
      });
    };

    // 서쪽 유리벽 (사무실 쪽에서 소장실 안이 들여다보임)
    addGlassWall(D.minX, D.minZ, D.minX, D.maxZ);
    // 남쪽 유리벽 — 출입구(문틀) 자리는 비움
    addGlassWall(D.doorX2, D.maxZ, D.maxX, D.maxZ);
    addGlassWall(D.minX, D.maxZ, D.doorX1, D.maxZ);

    // 열린 출입구 문틀 + 상인방 위 트랜섬 유리
    const doorway = new THREE.Group();
    doorway.name = 'directorDoorway';
    office.add(doorway);
    [D.doorX1, D.doorX2].forEach((x) => {
      doorway.add(box(0.09, D.doorTop, 0.16, woodDark, x, D.doorTop / 2, D.maxZ));
    });
    const doorMidX = (D.doorX1 + D.doorX2) / 2;
    const doorWidth = D.doorX2 - D.doorX1;
    doorway.add(box(doorWidth + 0.1, 0.12, 0.18, woodDark, doorMidX, D.doorTop + 0.06, D.maxZ));
    const transom = box(doorWidth - 0.02, 0.66, 0.035, glassMat, doorMidX, 2.57, D.maxZ);
    transom.name = 'directorTransom';
    transom.castShadow = false;
    doorway.add(transom);
    doorway.add(box(doorWidth + 0.1, 0.09, 0.16, woodDark, doorMidX, D.glassTop + 0.02, D.maxZ));

    // 입구 위 명패 (캔버스 텍스처)
    const plateBack = box(0.86, 0.33, 0.05, woodDark, doorMidX, 2.44, D.maxZ + 0.03);
    office.add(plateBack);
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.78, 0.27),
      new THREE.MeshStandardMaterial({
        map: directorPlateTexture(),
        roughness: 0.6,
        emissive: new THREE.Color('#ffe6bf'),
        emissiveIntensity: 0.1,
      })
    );
    plate.name = 'directorPlate';
    plate.position.set(doorMidX, 2.44, D.maxZ + 0.058);
    office.add(plate);
    [-0.34, 0.34].forEach((offset) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.14, 6), brass);
      rod.position.set(doorMidX + offset, 2.66, D.maxZ + 0.045);
      office.add(rod);
    });

    // 바닥 러그 (따뜻한 테라코타)
    const rug = box(
      2.31, 0.02, 2.16,
      standard('#ffffff', { map: directorRugTexture(), roughness: 1 }),
      6.175, 0.014, -0.53
    );
    rug.name = 'directorRug';
    rug.castShadow = false;
    office.add(rug);

    // 소장님 책상 · 하이백 의자
    this._buildDirectorDesk(office);
    this._buildDirectorChair(office);

    // 책장 (오른쪽 벽)
    const shelf = new THREE.Group();
    shelf.name = 'directorBookshelf';
    shelf.position.set(9.55, 0, -0.35);
    shelf.rotation.y = -Math.PI / 2;
    office.add(shelf);
    shelf.add(box(1.76, 2.02, 0.4, wood, 0, 1.01, 0));
    shelf.add(box(1.62, 1.88, 0.34, standard('#8a5f3d', { roughness: 0.7 }), 0, 1.01, 0.05));
    [0.06, 0.56, 1.06, 1.56, 1.98].forEach((y) => {
      shelf.add(box(1.62, 0.05, 0.36, woodDark, 0, y, 0.06));
    });
    const bookColors = ['#b6674f', '#6f9b93', '#d9b25f', '#8b90c7', '#b58a72', '#93b177'];
    for (let row = 0; row < 3; row += 1) {
      const y = 0.6 + row * 0.5;
      let x = -0.72;
      for (let i = 0; i < 6; i += 1) {
        const w = 0.06 + ((i * 11) % 5) * 0.013;
        const h = 0.22 + ((i * 7) % 4) * 0.03;
        const book = box(w, h, 0.24, standard(bookColors[(i + row) % bookColors.length]), x, y + h / 2, 0.09);
        book.rotation.z = i % 5 === 0 ? 0.05 : 0;
        shelf.add(book);
        x += w + 0.03;
      }
    }
    // 서류 보관함 · 화분 · 트로피 · 액자
    shelf.add(box(0.3, 0.26, 0.26, standard('#cdbfa8', { roughness: 0.8 }), 0.6, 1.98 + 0.13, 0.08));
    shelf.add(box(0.24, 0.02, 0.2, standard('#b9a68c'), 0.6, 2.0, 0.08));
    const shelfPlant = this._makePlant(0.11, 0.26, 0.14);
    shelfPlant.position.set(-0.6, 2.03, 0.06);
    shelf.add(shelfPlant);
    const trophy = new THREE.Group();
    trophy.name = 'directorTrophy';
    trophy.position.set(0.16, 2.04, 0.06);
    shelf.add(trophy);
    trophy.add(box(0.13, 0.04, 0.13, standard('#5b4636'), 0, 0.02, 0));
    trophy.add(box(0.05, 0.08, 0.05, brass, 0, 0.08, 0));
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.05, 0.16, 16, 1, true), standard(COLORS.brass, { roughness: 0.3, metalness: 0.65, side: THREE.DoubleSide }));
    cup.position.y = 0.2;
    trophy.add(cup);
    [-1, 1].forEach((s) => {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), brass);
      handle.position.set(s * 0.085, 0.21, 0);
      handle.rotation.y = Math.PI / 2;
      handle.rotation.z = s > 0 ? Math.PI * 0.5 : Math.PI * 1.5;
      trophy.add(handle);
    });
    const frame = new THREE.Group();
    frame.name = 'directorFrame';
    frame.position.set(-0.3, 1.72, 0.16);
    frame.rotation.x = -0.12;
    shelf.add(frame);
    frame.add(box(0.3, 0.38, 0.02, woodDark, 0, 0, 0));
    frame.add(box(0.24, 0.32, 0.01, standard('#e7dcc8'), 0, 0, 0.016));
    frame.add(box(0.18, 0.14, 0.005, standard('#b9cdb2'), 0, 0.04, 0.024));

    // 벽면 액자 (오른쪽 벽, 책장 위)
    const art = new THREE.Group();
    art.name = 'directorWallArt';
    art.position.set(9.72, 2.34, -0.35);
    art.rotation.y = -Math.PI / 2;
    office.add(art);
    art.add(box(0.76, 0.94, 0.05, woodDark, 0, 0, 0));
    art.add(box(0.64, 0.82, 0.02, standard('#efe4d2'), 0, 0, 0.035));
    art.add(box(0.5, 0.5, 0.01, standard('#c8d8c0'), 0, 0.08, 0.05));
    art.add(box(0.42, 0.02, 0.01, standard('#a98a6a'), 0, -0.26, 0.05));

    // 접견 소파 (2인)
    this._buildDirectorSofa(office);

    // 넓어진 소장실 — 응접 안락의자 · 사이드 테이블 · 플로어 램프
    this._buildDirectorReception(office);

    // 티테이블 + 다과
    const tea = new THREE.Group();
    tea.name = 'directorTeaTable';
    tea.position.set(6.15, 0, 0.06);
    office.add(tea);
    const teaTop = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 26), standard(COLORS.wood));
    teaTop.position.y = 0.44;
    teaTop.castShadow = true;
    tea.add(teaTop);
    const teaEdge = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.016, 8, 26), woodDark);
    teaEdge.position.y = 0.465;
    teaEdge.rotation.x = Math.PI / 2;
    tea.add(teaEdge);
    tea.add(box(0.055, 0.42, 0.055, woodDark, 0, 0.21, 0));
    tea.add(box(0.36, 0.03, 0.36, woodDark, 0, 0.015, 0));
    // 찻잔 두 개 + 다기
    [[-0.12, 0.02], [0.13, -0.03]].forEach(([x, z]) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.06, 12), standard('#fffaf2'));
      cup.position.set(x, 0.5, z);
      tea.add(cup);
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.012, 14), standard('#f4ece0'));
      saucer.position.set(x, 0.472, z);
      tea.add(saucer);
    });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.11, 14), standard('#e2ddc9', { roughness: 0.4 }));
    pot.position.set(0.0, 0.52, 0.16);
    tea.add(pot);

    // 화분 (뒤 왼쪽 모서리) · 천장 팬던트
    const plant = this._makePlant(0.26, 0.74, 0.34);
    plant.name = 'directorPlant';
    plant.position.set(5.2, 0, -3.14);
    office.add(plant);

    const pendant = new THREE.Group();
    pendant.name = 'directorPendant';
    office.add(pendant);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), standard('#7c6653'));
    cord.position.set(6.15, 3.15, -0.6);
    pendant.add(cord);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.24, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: '#f2ddc2', roughness: 0.8, side: THREE.DoubleSide, emissive: new THREE.Color('#ffdcae'), emissiveIntensity: 0.25 })
    );
    shade.position.set(6.15, 2.78, -0.6);
    pendant.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), new THREE.MeshBasicMaterial({ color: '#fff2d2' }));
    bulb.position.set(6.15, 2.7, -0.6);
    pendant.add(bulb);
  }

  /* 소장님 전용 원목 책상 (듀얼 모니터 · 결재 서류 · 스탠드) */

  _buildDirectorDesk(office) {
    const group = new THREE.Group();
    group.name = 'directorDesk';
    group.position.set(6.2, 0, -2.1);
    office.add(group);

    const woodTop = standard('#b07a4e', { roughness: 0.55 });
    const wood = standard('#c08a58', { roughness: 0.65 });
    const woodDark = standard('#8a5f3d', { roughness: 0.6 });
    const brass = standard(COLORS.brass, { roughness: 0.3, metalness: 0.6 });
    const metal = standard(COLORS.metal, { roughness: 0.35, metalness: 0.55 });

    // 상판과 받침
    group.add(box(2.0, 0.075, 0.95, woodTop, 0, 0.775, 0));
    group.add(box(2.04, 0.035, 0.99, woodDark, 0, 0.73, 0));
    group.add(box(1.9, 0.1, 0.86, woodDark, 0, 0.68, 0));
    // 옆판 · 서랍장
    group.add(box(0.09, 0.7, 0.9, wood, -0.93, 0.35, 0));
    group.add(box(0.52, 0.7, 0.9, wood, 0.7, 0.35, 0));
    [0.18, 0.4, 0.62].forEach((y) => {
      const drawer = box(0.44, 0.17, 0.03, woodTop, 0.7, y, 0.465);
      group.add(drawer);
      group.add(box(0.16, 0.022, 0.025, brass, 0.7, y, 0.487));
    });
    // 가운데 발판
    group.add(box(0.24, 0.05, 0.6, woodDark, 0, 0.06, 0.02));

    // 듀얼 모니터 (화면이 의자에 앉은 소장님을 정면으로 향하게, 가운데로 살짝 모음)
    [-0.4, 0.4].forEach((x, i) => {
      const monitor = new THREE.Group();
      monitor.name = 'directorMonitor' + i;
      monitor.position.set(x, 0.81, 0.02);
      monitor.rotation.y = (i === 0 ? 0.3 : -0.3);
      group.add(monitor);
      monitor.add(box(0.26, 0.02, 0.17, metal, 0, 0.01, -0.01));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 10), metal);
      pole.position.set(0, 0.1, -0.04);
      monitor.add(pole);
      const screenMat = new THREE.MeshStandardMaterial({
        map: screenTexture(i === 0 ? '#d99a6c' : '#7aa8a0'),
        emissive: new THREE.Color(i === 0 ? '#d99a6c' : '#7aa8a0'),
        emissiveIntensity: 0.32,
        roughness: 0.35,
      });
      const bezel = box(0.74, 0.44, 0.012, standard('#3b3a38', { roughness: 0.6 }), 0, 0.4, -0.008);
      bezel.rotation.x = -0.06;
      monitor.add(bezel);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.4), screenMat);
      screen.name = 'directorScreen' + i;
      screen.position.set(0, 0.4, 0);
      screen.rotation.x = -0.06;
      monitor.add(screen);
    });
    // 웹캠(모니터 위) · 키보드 · 마우스 (의자에 앉은 소장님 손 앞)
    group.add(box(0.09, 0.03, 0.03, standard('#3b3a38'), 0, 1.45, 0.02));
    const keyboard = box(0.62, 0.025, 0.17, standard('#f3ede1'), 0, 0.82, 0.36);
    keyboard.name = 'directorKeyboard';
    group.add(keyboard);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), standard('#f3ede1'));
    mouse.name = 'directorMouse';
    mouse.scale.set(1, 0.6, 1.4);
    mouse.position.set(0.42, 0.83, 0.32);
    group.add(mouse);

    // 스탠드 조명 (따뜻한 불빛)
    const lamp = new THREE.Group();
    lamp.name = 'directorLamp';
    lamp.position.set(-0.86, 0.81, -0.2);
    group.add(lamp);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.03, 16), brass);
    base.position.y = 0.015;
    lamp.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.46, 8), brass);
    pole.position.y = 0.25;
    lamp.add(pole);
    const arm = box(0.02, 0.02, 0.16, brass, 0.07, 0.47, 0.02);
    arm.rotation.z = -0.6;
    lamp.add(arm);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.12, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: '#c9a15f', roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide, emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0.45 })
    );
    shade.position.set(0.14, 0.46, 0.03);
    shade.rotation.z = -0.5;
    lamp.add(shade);
    const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: '#fff2cf' }));
    lampBulb.position.set(0.15, 0.43, 0.03);
    lamp.add(lampBulb);

    // 결재 서류 · 도장 · 노트 · 머그컵 · 작은 화분
    const tray = new THREE.Group();
    tray.name = 'directorApprovalTray';
    tray.position.set(0.74, 0.81, 0.14);
    group.add(tray);
    tray.add(box(0.42, 0.02, 0.32, woodDark, 0, 0.01, 0));
    tray.add(box(0.42, 0.02, 0.32, woodDark, 0, 0.1, 0));
    [[-0.19, -0.15], [0.19, -0.15], [-0.19, 0.15], [0.19, 0.15]].forEach(([x, z]) => {
      tray.add(box(0.02, 0.1, 0.02, brass, x, 0.05, z));
    });
    const paperStack = box(0.34, 0.03, 0.24, standard(COLORS.paper), 0.0, 0.12, 0.0);
    paperStack.rotation.y = 0.05;
    tray.add(paperStack);
    const approval = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.225),
      new THREE.MeshStandardMaterial({ map: approvalPaperTexture(), roughness: 0.85 })
    );
    approval.name = 'directorApprovalPaper';
    approval.rotation.x = -Math.PI / 2;
    approval.rotation.z = 0.05;
    approval.position.set(0, 0.137, 0);
    tray.add(approval);
    // 도장 · 인주
    const stamp = new THREE.Group();
    stamp.name = 'directorStamp';
    stamp.position.set(0.52, 0.81, -0.3);
    group.add(stamp);
    const stampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.055, 12), standard('#9c3b32', { roughness: 0.6 }));
    stampBody.position.y = 0.028;
    stamp.add(stampBody);
    stamp.add(box(0.05, 0.06, 0.05, standard('#5d3b2a', { roughness: 0.6 }), 0, 0.085, 0));
    const inkPad = box(0.1, 0.028, 0.1, standard('#b3453f', { roughness: 0.7 }), 0.36, 0.825, -0.32);
    group.add(inkPad);
    // 노트 · 펜
    group.add(box(0.3, 0.03, 0.22, standard('#7d5a43', { roughness: 0.8 }), -0.62, 0.825, -0.1));
    group.add(box(0.28, 0.012, 0.2, standard('#fdf8ee'), -0.62, 0.845, -0.1));
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 8), standard('#6b625c'));
    pen.position.set(-0.55, 0.855, -0.14);
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = 0.2;
    group.add(pen);
    // 머그컵
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.1, 14), standard('#fffaf2'));
    mug.position.set(0.9, 0.855, -0.34);
    mug.castShadow = true;
    group.add(mug);
    const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.01, 6, 10), standard('#fffaf2'));
    mugHandle.position.set(0.955, 0.86, -0.34);
    mugHandle.rotation.y = Math.PI / 2;
    group.add(mugHandle);
    const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 12), standard('#8a5a3b'));
    coffee.position.set(0.9, 0.905, -0.34);
    group.add(coffee);
    // 작은 화분 · 상패
    const tiny = this._makePlant(0.1, 0.22, 0.13);
    tiny.position.set(0.0, 0.81, -0.36);
    group.add(tiny);
    const nameCard = new THREE.Group();
    nameCard.name = 'directorDeskPlate';
    nameCard.position.set(-0.55, 0.81, 0.38);
    group.add(nameCard);
    nameCard.add(box(0.3, 0.02, 0.09, woodDark, 0, 0.01, 0));
    const card = box(0.26, 0.09, 0.02, standard('#f7eedd'), 0, 0.06, 0);
    card.rotation.x = -0.12;
    nameCard.add(card);
    nameCard.add(box(0.2, 0.012, 0.005, standard('#a98a6a'), 0, 0.075, 0.012));

    return group;
  }

  /* 하이백 가죽풍 소장님 의자 (책상 앞에서 모니터 쪽을 바라보고 앉는 자리) */

  _buildDirectorChair(office) {
    const chair = new THREE.Group();
    chair.name = 'directorChair';
    chair.position.set(6.2, 0, -1.5);
    chair.rotation.y = Math.PI;
    office.add(chair);

    const leather = standard(COLORS.leather, { roughness: 0.48, metalness: 0.06 });
    const leatherDark = standard(COLORS.leatherDark, { roughness: 0.5 });
    const metal = standard('#7d7975', { roughness: 0.35, metalness: 0.6 });

    // 다섯 발 바퀴
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2;
      const arm = box(0.055, 0.035, 0.3, metal, Math.sin(angle) * 0.15, 0.045, Math.cos(angle) * 0.15);
      arm.rotation.y = angle;
      chair.add(arm);
      const caster = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), standard('#4a4643', { roughness: 0.6 }));
      caster.position.set(Math.sin(angle) * 0.3, 0.032, Math.cos(angle) * 0.3);
      chair.add(caster);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), metal);
      hub.position.y = 0.06;
      chair.add(hub);
    }
    // 가스 실린더
    const lift = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.3, 12), metal);
    lift.position.y = 0.24;
    chair.add(lift);
    // 좌판
    chair.add(box(0.6, 0.11, 0.58, leather, 0, 0.5, 0));
    chair.add(box(0.56, 0.06, 0.54, leatherDark, 0, 0.57, 0.01));
    // 하이백 (머리 받침까지)
    const back = new THREE.Group();
    back.position.set(0, 0.58, -0.26);
    back.rotation.x = -0.1;
    chair.add(back);
    back.add(box(0.58, 0.78, 0.12, leather, 0, 0.39, 0));
    back.add(box(0.5, 0.62, 0.05, leatherDark, 0, 0.4, 0.07));
    back.add(box(0.42, 0.2, 0.1, leather, 0, 0.86, -0.03));
    back.add(box(0.53, 0.02, 0.02, standard('#c9a15f', { roughness: 0.4, metalness: 0.4 }), 0, 0.75, 0.06));
    // 팔걸이
    [-1, 1].forEach((s) => {
      chair.add(box(0.07, 0.05, 0.44, leatherDark, s * 0.31, 0.72, -0.02));
      chair.add(box(0.05, 0.2, 0.05, metal, s * 0.31, 0.6, 0.16));
    });
    return chair;
  }

  /* 접견용 2인 소파 */

  _buildDirectorSofa(office) {
    const sofa = new THREE.Group();
    sofa.name = 'directorSofa';
    sofa.position.set(6.62, 0, 0.98);
    office.add(sofa);

    const fabric = standard('#c2865f', { roughness: 0.96 });
    const fabricDark = standard('#a96f4c', { roughness: 0.96 });
    const cushion = standard('#f2e3d0', { roughness: 1 });
    const woodDark = standard(COLORS.woodDark, { roughness: 0.7 });

    sofa.add(box(1.5, 0.36, 0.72, fabric, 0, 0.2, 0));
    sofa.add(box(1.54, 0.12, 0.76, fabricDark, 0, 0.42, 0));
    [-0.34, 0.34].forEach((x) => {
      sofa.add(box(0.66, 0.16, 0.6, cushion, x, 0.52, 0.03));
    });
    sofa.add(box(1.5, 0.52, 0.16, fabric, 0, 0.68, -0.28));
    [-0.34, 0.34].forEach((x) => {
      const backCushion = box(0.64, 0.38, 0.12, cushion, x, 0.62, -0.16);
      backCushion.rotation.x = -0.12;
      sofa.add(backCushion);
    });
    [-0.71, 0.71].forEach((x) => {
      sofa.add(box(0.13, 0.42, 0.74, fabricDark, x, 0.42, 0));
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.74, 12), fabricDark);
      roll.position.set(x, 0.62, 0);
      roll.rotation.x = Math.PI / 2;
      sofa.add(roll);
    });
    [[-0.56, -0.24], [0.56, -0.24], [-0.56, 0.24], [0.56, 0.24]].forEach(([x, z]) => {
      sofa.add(box(0.07, 0.16, 0.07, woodDark, x, 0.08, z));
    });
    const pillow = box(0.28, 0.28, 0.1, standard('#8fae9f', { roughness: 1 }), -0.44, 0.66, -0.02);
    pillow.rotation.z = 0.26;
    sofa.add(pillow);
    return sofa;
  }

  /* ── 휴게실: 파티션 벽 + 열린 출입구 · 침대 하나 (일 없는 비서만 교대 취침) ── */


  /* 소장실 응접 코너 (넓어진 오른쪽 공간) — 안락의자 2 + 사이드 테이블 + 램프 */
  _buildDirectorReception(office) {
    const wood = standard('#b07a4e', { roughness: 0.6 });
    const woodDark = standard('#8a5f3d', { roughness: 0.62 });
    const brass = standard(COLORS.brass, { roughness: 0.3, metalness: 0.6 });
    const fabric = standard('#c9c3b4', { roughness: 1 });
    const accent = standard('#7d8f86', { roughness: 1 });

    [[7.95, 1.01], [8.95, 1.01]].forEach(([x, z], i) => {
      const chair = new THREE.Group();
      chair.name = 'directorArmchair' + (i + 1);
      chair.position.set(x, 0, z);
      chair.rotation.y = Math.PI;
      office.add(chair);
      chair.add(box(0.66, 0.16, 0.62, fabric, 0, 0.44, 0.02));
      chair.add(box(0.7, 0.5, 0.14, accent, 0, 0.66, -0.28));
      [-0.31, 0.31].forEach((ax) => {
        chair.add(box(0.1, 0.26, 0.6, accent, ax, 0.5, 0));
        chair.add(box(0.09, 0.42, 0.09, woodDark, ax, 0.21, 0.24));
      });
      [-0.28, 0.28].forEach((xz) => {
        chair.add(box(0.09, 0.42, 0.09, woodDark, xz, 0.21, -0.24));
      });
      const pillow = box(0.26, 0.24, 0.1, standard(i ? '#d97a4f' : '#e9d3a8', { roughness: 1 }), 0, 0.62, -0.18);
      pillow.rotation.z = i ? -0.12 : 0.1;
      chair.add(pillow);
    });

    const side = new THREE.Group();
    side.name = 'directorSideTable';
    side.position.set(8.13, 0, 0.1);
    office.add(side);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 24), standard(COLORS.wood));
    top.position.y = 0.5;
    top.castShadow = true;
    side.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.014, 8, 24), brass);
    rim.position.y = 0.52;
    rim.rotation.x = Math.PI / 2;
    side.add(rim);
    side.add(box(0.05, 0.48, 0.05, woodDark, 0, 0.24, 0));
    side.add(box(0.32, 0.03, 0.32, woodDark, 0, 0.015, 0));
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.075, 12), standard('#fffaf2'));
    cup.position.set(0.06, 0.56, 0.02);
    side.add(cup);
    const book = box(0.18, 0.03, 0.24, standard('#8f9bd4'), -0.08, 0.54, -0.02);
    book.rotation.y = 0.35;
    side.add(book);

    const lamp = new THREE.Group();
    lamp.name = 'directorFloorLamp';
    lamp.position.set(9.2, 0, 1.15);
    office.add(lamp);
    lamp.add(box(0.26, 0.04, 0.26, brass, 0, 0.02, 0));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.5, 8), brass);
    pole.position.y = 0.78;
    lamp.add(pole);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.28, 16, 1, true), standard('#f3dfc7', { side: THREE.DoubleSide, roughness: 0.9 }));
    shade.position.y = 1.56;
    lamp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), new THREE.MeshBasicMaterial({ color: '#fff2d2' }));
    bulb.position.y = 1.49;
    lamp.add(bulb);
    const glow = new THREE.PointLight(0xffd7a6, 5, 3.6, 2);
    glow.position.set(9.2, 1.45, 1.15);
    office.add(glow);

    const plant = this._makePlant(0.24, 0.8, 0.34);
    plant.name = 'directorPlant2';
    plant.position.set(9.35, 0, -2.95);
    office.add(plant);
  }

  _buildRestArea(room) {
    const wood = standard('#b9855a', { roughness: 0.78 });
    const woodDark = standard(COLORS.woodDark, { roughness: 0.74 });
    const linen = standard('#f7ecdb', { roughness: 1 });
    const sage = standard('#c3d2c6', { roughness: 1 });
    const sageDeep = standard('#a9bcac', { roughness: 1 });
    const metal = standard('#b9b2a8', { roughness: 0.32, metalness: 0.55 });

    /* 파티션 벽 — 사무실과 따로 나뉜 공간, 남쪽 가운데는 열린 출입구 */
    const partition = new THREE.Group();
    partition.name = 'restPartition';
    room.add(partition);
    const P = REST_PARTITION;
    const slatWall = (x1, z1, x2, z2) => {
      const alongZ = Math.abs(z2 - z1) >= Math.abs(x2 - x1);
      const length = Math.abs(alongZ ? z2 - z1 : x2 - x1);
      if (length < 0.06) return;
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const th = P.thickness;
      const h = P.height;
      // 위 · 아래 레일
      partition.add(box(alongZ ? th : length + 0.06, 0.09, alongZ ? length + 0.06 : th, wood, cx, h - 0.045, cz));
      partition.add(box(alongZ ? th : length, 0.07, alongZ ? length : th, woodDark, cx, 0.055, cz));
      // 우드 슬랫
      const count = Math.max(2, Math.round(length / 0.19));
      for (let i = 0; i < count; i += 1) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const x = alongZ ? cx : x1 + (x2 - x1) * t;
        const z = alongZ ? z1 + (z2 - z1) * t : cz;
        partition.add(box(alongZ ? 0.055 : 0.05, h - 0.16, alongZ ? 0.05 : 0.055, wood, x, (h - 0.16) / 2 + 0.07, z));
      }
      // 양 끝 기둥
      [[x1, z1], [x2, z2]].forEach(([px, pz]) => {
        partition.add(box(0.12, h + 0.05, 0.12, woodDark, px, (h + 0.05) / 2, pz));
      });
    };
    // 서쪽 벽 (뒤쪽 벽 ~ 남쪽 벽)
    slatWall(P.westX, REST_AREA.minZ, P.westX, P.southZ);
    // 남쪽 벽 — 가운데는 열린 출입구
    slatWall(P.westX, P.southZ, P.doorX1, P.southZ);
    slatWall(P.doorX2, P.southZ, REST_AREA.maxX, P.southZ);

    // 열린 출입구 문틀 (위쪽 상인방만 있고 가운데는 뚫려 있음)
    const doorway = new THREE.Group();
    doorway.name = 'restDoorway';
    partition.add(doorway);
    doorway.add(box(P.doorX2 - P.doorX1 + 0.16, 0.12, 0.16, woodDark, (P.doorX1 + P.doorX2) / 2, P.height - 0.02, P.southZ));
    [P.doorX1, P.doorX2].forEach((x) => {
      doorway.add(box(0.07, 0.16, 0.07, wood, x, P.height - 0.16, P.southZ));
    });

    const zone = new THREE.Group();
    zone.name = 'restArea';
    room.add(zone);

    // 아늑한 러그
    const rug = box(2.5, 0.02, 1.45, standard('#ffffff', { map: restRugTexture(), roughness: 1 }), -0.72, 0.013, -2.55);
    rug.name = 'restRug';
    rug.castShadow = false;
    zone.add(rug);

    // 침대 하나 (머리는 서쪽 벽, 발치는 동쪽 출입구 쪽)
    const bed = new THREE.Group();
    bed.name = 'restDaybed';
    bed.position.set(REST_BEDS[0].x, 0, REST_BEDS[0].z);
    bed.rotation.y = Math.PI / 2;
    zone.add(bed);
    bed.add(box(0.74, 0.16, 1.46, wood, 0, 0.26, 0));
    [-0.66, 0.66].forEach((z) => {
      [-0.3, 0.3].forEach((x) => {
        bed.add(box(0.08, 0.18, 0.08, woodDark, x, 0.1, z));
      });
    });
    bed.add(box(0.7, 0.05, 1.4, sageDeep, 0, 0.35, 0));
    bed.add(box(0.68, 0.19, 1.36, linen, 0, 0.45, 0));
    // 머리판
    bed.add(box(0.74, 0.52, 0.08, wood, 0, 0.62, -0.72));
    bed.add(box(0.6, 0.3, 0.06, sage, 0, 0.6, -0.68));
    [-0.32, 0.32].forEach((x) => bed.add(box(0.05, 0.3, 0.05, woodDark, x, 0.4, -0.7)));
    // 베개 · 담요
    const pillow = box(0.42, 0.13, 0.26, standard('#fffaf0', { roughness: 1 }), 0, 0.6, -0.5);
    pillow.rotation.x = 0.06;
    bed.add(pillow);
    bed.add(box(0.66, 0.07, 0.68, sage, 0, 0.58, 0.24));
    bed.add(box(0.62, 0.035, 0.2, standard('#f2ddc6', { roughness: 1 }), 0, 0.62, 0.04));
    // 발치 발판
    bed.add(box(0.7, 0.06, 0.06, woodDark, 0, 0.3, 0.71));

    // 협탁 + 차 한 잔 · 잠자는 책
    const table = new THREE.Group();
    table.name = 'restTable';
    table.position.set(0.4, 0, -3.05);
    zone.add(table);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 20), standard(COLORS.wood));
    top.position.y = 0.44;
    top.castShadow = true;
    table.add(top);
    table.add(box(0.05, 0.42, 0.05, woodDark, 0, 0.21, 0));
    table.add(box(0.24, 0.03, 0.24, woodDark, 0, 0.015, 0));
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.08, 14), standard('#fffaf2'));
    cup.position.set(0.05, 0.5, 0.02);
    table.add(cup);
    const book = box(0.2, 0.03, 0.26, standard('#8f9bd4'), -0.06, 0.48, -0.03);
    book.rotation.y = 0.28;
    table.add(book);

    // 은은한 플로어 스탠드 (휴게실 조명 역할)
    const lamp = new THREE.Group();
    lamp.name = 'restLamp';
    lamp.position.set(-1.79, 0, -2.2);
    zone.add(lamp);
    lamp.add(box(0.24, 0.04, 0.24, metal, 0, 0.02, 0));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.42, 8), metal);
    pole.position.y = 0.74;
    lamp.add(pole);
    const shadeMat = new THREE.MeshStandardMaterial({
      color: '#f2e0c8', roughness: 0.9, side: THREE.DoubleSide,
      emissive: new THREE.Color('#ffdcaa'), emissiveIntensity: 0.35,
    });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.28, 18, 1, true), shadeMat);
    shade.position.y = 1.5;
    lamp.add(shade);
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff2d2' });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), bulbMat);
    bulb.position.y = 1.42;
    lamp.add(bulb);

    // 휴게실 조명: 아무도 안 잘 때 따뜻한 불이 켜지고, 누군가 자면 꺼집니다
    const warmLight = new THREE.PointLight(REST_LIGHT.warm, REST_LIGHT.warmIntensity, 4.6, 2);
    warmLight.position.set(REST_LIGHT.x, REST_LIGHT.y, REST_LIGHT.z);
    zone.add(warmLight);
    const nightLight = new THREE.PointLight(REST_LIGHT.night, 0, 4.4, 2);
    nightLight.position.set(REST_LIGHT.x, 1.6, REST_LIGHT.z);
    zone.add(nightLight);
    this.restLight = warmLight;
    this.restNightLight = nightLight;
    this._restLampShadeMat = shadeMat;
    this._restLampBulbMat = bulbMat;
    this.restLit = true;
    this._restLightLevel = 1;
    this.restSleepers = 0;

    // 벽면 '휴게실' 명패
    const sign = new THREE.Group();
    sign.name = 'restSign';
    sign.position.set(-1.58, 0, -3.36);
    zone.add(sign);
    sign.add(box(0.34, 0.4, 0.05, standard('#8a5f3d', { roughness: 0.6 }), 0, 1.9, 0));
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.35),
      new THREE.MeshStandardMaterial({ map: restSignTexture(), roughness: 0.7, emissive: new THREE.Color('#ffe6bf'), emissiveIntensity: 0.08 })
    );
    plate.name = 'restSignFace';
    plate.position.set(0, 1.9, 0.03);
    sign.add(plate);
    [-0.1, 0.1].forEach((offset) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 6), metal);
      rod.position.set(offset, 2.02, 0.02);
      sign.add(rod);
    });

    // 입구 옆 작은 화분
    const plant = this._makePlant(0.16, 0.4, 0.22);
    plant.name = 'restPlant';
    plant.position.set(0.42, 0, -1.95);
    zone.add(plant);
  }

  /* 휴게실 조명: 자는 사람이 한 명이라도 있으면 OFF, 일어나 나오면 다시 ON */
  _updateRestLight(dt) {
    if (!this.restLight) return;
    let sleepers = 0;
    this.objects.forEach((obj) => {
      if (obj.routine && obj.routine.mode === 'sleep') sleepers += 1;
    });
    this.restSleepers = sleepers;
    const shouldBeLit = sleepers === 0;
    this.restLit = shouldBeLit;
    const target = shouldBeLit ? 1 : 0;
    const k = Math.min(1, Math.max(0.05, dt * 3.4));
    this._restLightLevel += (target - this._restLightLevel) * k;
    const level = this._restLightLevel;
    this.restLight.intensity = REST_LIGHT.warmIntensity * level;
    if (this.restNightLight) this.restNightLight.intensity = REST_LIGHT.nightIntensity * (1 - level);
    if (this._restLampShadeMat) this._restLampShadeMat.emissiveIntensity = 0.35 * level;
    if (this._restLampBulbMat) {
      const on = new THREE.Color('#fff2d2');
      const off = new THREE.Color('#2b3140');
      this._restLampBulbMat.color.copy(off).lerp(on, level);
    }
  }

  /* ── 남자 소장 캐릭터 (소장실 주인) ───────────────────────── */

  _buildDirector(room) {
    const character = this._makeCharacter(DIRECTOR_LOOK, { focusTag: false, cafeTag: false });
    character.root.name = 'directorCharacter';
    character.root.userData.name = DIRECTOR_LOOK.name;
    character.root.userData.director = true;
    character.root.userData.male = true;
    character.hit.name = 'directorHit';
    delete character.hit.userData.assistantId;
    character.hit.userData.director = true;
    room.add(character.root);

    // 정장 넥타이를 또렷한 버건디로 바꾸고, 가슴에 금장 이름표·라펠 핀
    const tieMat = standard('#8d3f42', { roughness: 0.55 });
    ['necktieKnot', 'necktieBlade'].forEach((name) => {
      const mesh = character.root.getObjectByName(name);
      if (mesh) mesh.material = tieMat;
    });
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.1, 0.038),
      new THREE.MeshStandardMaterial({ map: directorBadgeTexture(), roughness: 0.6 })
    );
    badge.name = 'directorBadge';
    badge.position.set(0.11, 0.6, 0.222);
    character.bodyGroup.add(badge);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), standard(COLORS.brass, { roughness: 0.3, metalness: 0.6 }));
    pin.position.set(-0.12, 0.63, 0.202);
    pin.scale.z = 0.4;
    character.bodyGroup.add(pin);

    this.director = { character, routine: null, name: DIRECTOR_LOOK.name, label: '예찬쌤 소장' };
    this._initDirectorRoutine();
    this._animateDirector(0);
  }

  /* 소장 자율 루틴: 책상 업무 → 직원 관리 → 탕비실 → 창가/라운지 */

  _initDirectorRoutine() {
    const d = this.director;
    if (!d) return;
    const spot = DIRECTOR_SPOTS.desk;
    d.routine = {
      mode: 'desk',
      x: spot.x, z: spot.z,
      yaw: spot.yaw, targetYaw: spot.yaw,
      target: { x: spot.x, z: spot.z },
      path: [{ x: spot.x, z: spot.z }], pathIndex: 0,
      next: 'desk', spot, lastSpot: null,
      manageId: null,
      timer: 20,          // 처음엔 잠깐 앉아 업무 보는 모습을 보여 주고, 그 뒤로는 55~85초씩
      walk: null,         // 걷는 중이면 경로, 의자에 앉아 있으면 null
      walkPhase: 0,
      sit: 1,          // 1 = 의자에 앉음, 0 = 일어나 섬
      sitTarget: 1,
      rng: this._rng(9182),
    };
    d.character.root.position.set(spot.x, 0, spot.z);
    d.character.root.rotation.set(0, spot.yaw, 0);
  }

  /* 소장님 의자에 앉아 있는 시간 (55~85초) */
  _directorDeskWait() {
    const r = this.director && this.director.routine;
    const rng = r ? r.rng : Math.random;
    return DIRECTOR_DESK_WAIT[0] + rng() * (DIRECTOR_DESK_WAIT[1] - DIRECTOR_DESK_WAIT[0]);
  }

  /* 소장님이 지금 의자에 앉아 계신지 (걷는 중·일어서는 중·다른 자리면 false) */
  _directorSeated() {
    const d = this.director;
    const r = d && d.routine;
    if (!r) return false;
    if (r.walk) return false;
    if (r.mode !== 'desk') return false;
    return (r.sit === undefined ? 1 : r.sit) > 0.5;
  }

  _beginDirectorWalk(spot, next) {
    const r = this.director.routine;
    if (!spot) return;
    // 의자에서 일어나 옆 통로 웨이포인트로 나온 뒤 A* 로 이동 (책상·의자에 갇히지 않음)
    if (r.mode === 'desk') {
      r.mode = 'exit';
      r.spot = spot;
      r.next = next || spot.id;
      r.path = [{ x: DIRECTOR_EXIT.x, z: DIRECTOR_EXIT.z }];
      r.pathIndex = 0;
      r.target = r.path[0];
      r.walk = r.path;
      r.sitTarget = 0;
      return;
    }
    // 돌아올 때는 통로 웨이포인트를 거쳐 의자로
    if (spot.id === 'desk') {
      const back = this._findPath({ x: r.x, z: r.z }, DIRECTOR_EXIT);
      r.path = (back || []).concat([{ x: spot.x, z: spot.z }]);
      r.pathIndex = 0;
      r.mode = 'walk';
      r.spot = spot;
      r.next = 'desk';
      r.target = r.path[0];
      r.walk = r.path;
      return;
    }
    const path = this._findPath({ x: r.x, z: r.z }, { x: spot.x, z: spot.z });
    if (!path || !path.length) {
      // 갈 수 없는 자리면 그 자리에 가지 않고 잠시 쉼 (벽을 뚫지 않음)
      r.timer = 2 + r.rng() * 2;
      return;
    }
    r.path = path;
    r.pathIndex = 0;
    r.mode = 'walk';
    r.spot = spot;
    r.next = next || spot.id;
    r.target = r.path[0];
    r.walk = r.path;
  }

  _updateDirector(dt) {
    const d = this.director;
    if (!d || !d.routine) return;
    const r = d.routine;
    // 걷는 중이면 경로, 앉아 있으면 null (비서는 이 값으로 보고 가능 여부를 봅니다)
    r.walk = (r.mode === 'walk' || r.mode === 'exit') ? (r.path || null) : null;
    // 앉기/서기 자세를 부드럽게 섞음
    if (r.sit === undefined) r.sit = 1;
    r.sitTarget = r.mode === 'desk' ? 1 : 0;
    r.sit += (r.sitTarget - r.sit) * Math.min(1, dt * 7);
    if (r.mode === 'walk' || r.mode === 'exit') {
      this._moveDirector(dt);
    } else {
      r.timer -= dt;
      if (r.timer <= 0) this._decideDirector();
    }
    r.yaw = this._towardAngle(r.yaw, r.targetYaw, dt * 8);
    d.character.root.position.x = r.x;
    d.character.root.position.z = r.z;
    d.character.root.rotation.y = r.yaw;
  }

  _moveDirector(dt) {
    const r = this.director.routine;
    const target = r.path[r.pathIndex] || r.target;
    r.target = target;
    const dx = target.x - r.x;
    const dz = target.z - r.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) {
      if (r.pathIndex < r.path.length - 1) {
        r.pathIndex += 1;
        return;
      }
      if (r.mode === 'exit') { this._departDirectorExit(); return; }
      this._arriveDirector();
      return;
    }
    const step = Math.min(dist, 1.15 * dt);
    const dirX = dx / dist;
    const dirZ = dz / dist;
    // 앞에 사람이 있으면 잠깐 서서 비켜 주기를 기다림 (1초 넘으면 지나감)
    const blocked = this._directorBlocked(r, dirX, dirZ);
    if (blocked && (r.blockWait || 0) < 1.0) {
      r.blockWait = (r.blockWait || 0) + dt;
      r.targetYaw = Math.atan2(dirX, dirZ);
      return;
    }
    if (!blocked) r.blockWait = 0;
    const nx = r.x + dirX * step;
    const nz = r.z + dirZ * step;
    // 벽·파티션은 소장도 절대 통과하지 않음
    if (this._hitsWall(nx, nz) && !this._hitsWall(r.x, r.z)) {
      r.targetYaw = Math.atan2(dx, dz);
      return;
    }
    r.x = nx;
    r.z = nz;
    r.walkPhase += step * 4.6;
    r.targetYaw = Math.atan2(dx, dz);
  }

  /* 소장님 앞을 막고 있는 비서가 있는지 (잠깐 기다렸다 지나감) */
  _directorBlocked(r, dirX, dirZ) {
    let blocked = false;
    this.objects.forEach((obj) => {
      if (blocked || !obj.routine) return;
      const ox = obj.routine.x - r.x;
      const oz = obj.routine.z - r.z;
      const d = Math.hypot(ox, oz);
      if (d > 0.62 || d < 1e-4) return;
      if ((ox * dirX + oz * dirZ) / d > 0.35) blocked = true;
    });
    return blocked;
  }

  /* 의자에서 일어나 통로 웨이포인트에 도착하면 원래 가려던 자리로 A* 이동 */
  _departDirectorExit() {
    const r = this.director.routine;
    const spot = r.spot;
    if (!spot) {
      this._arriveDirector();
      return;
    }
    const path = this._findPath({ x: r.x, z: r.z }, { x: spot.x, z: spot.z });
    if (!path || !path.length) {
      // 길이 없으면 제자리에서 잠시 (벽 너머로 직진하지 않음)
      r.mode = 'desk';
      r.timer = 2 + r.rng() * 2;
      return;
    }
    r.path = path;
    r.pathIndex = 0;
    r.mode = 'walk';
    r.target = r.path[0];
    r.walk = r.path;
  }

  _arriveDirector() {
    const r = this.director.routine;
    r.x = r.target.x;
    r.z = r.target.z;
    r.walk = null;
    const spot = r.spot;
    const backToDesk = r.next === 'desk' || !spot || spot.id === 'desk';
    r.mode = backToDesk ? 'desk' : spot.id;
    r.targetYaw = spot ? spot.yaw : 0;
    if (backToDesk) {
      // 의자에 돌아오면 오래 앉아 업무를 봅니다
      r.timer = this._directorDeskWait();
    } else {
      // 밖에서는 한 곳만 짧게
      const range = DIRECTOR_OUTING_WAIT;
      r.timer = range[0] + r.rng() * (range[1] - range[0]);
    }
    if (spot && spot.id !== 'desk') r.lastSpot = spot;
    r.manageId = spot && spot.assistantId ? spot.assistantId : null;
  }

  _decideDirector() {
    const r = this.director.routine;
    // 볼일을 본 자리(책상 밖)에서는 한 곳만 들렀으니 곧바로 의자로 복귀
    if (r.mode !== 'desk') {
      this._beginDirectorWalk(DIRECTOR_SPOTS.desk, 'desk');
      return;
    }
    const roll = r.rng();
    // 절반은 자리에서 한 번 더 업무를 봄 (밖에 나가는 빈도를 크게 줄임)
    if (roll < DIRECTOR_STAY_CHANCE) {
      r.timer = this._directorDeskWait();
      return;
    }
    const ids = Array.from(this.objects.keys());
    if (ids.length && roll < DIRECTOR_STAY_CHANCE + 0.2) {
      this._directorVisitAssistant(ids);
      return;
    }
    if (roll < DIRECTOR_STAY_CHANCE + 0.4) {
      this._beginDirectorWalk(DIRECTOR_SPOTS.coffee, 'coffee');
      return;
    }
    // 가끔은 사내 카페에도 들름 (풀에 한 번 더 넣어 조금 더 자주)
    const pool = DIRECTOR_ROAM_SPOTS.concat([DIRECTOR_SPOTS.cafe]).filter((spot) => spot !== r.lastSpot);
    const spot = pool[Math.floor(r.rng() * pool.length)] || DIRECTOR_ROAM_SPOTS[0];
    this._beginDirectorWalk(spot, spot.id);
  }

  /* 비서 책상 곁으로 가서 직원 관리·대화 (비서를 마주 봄) */
  _directorVisitAssistant(ids) {
    const id = ids[this._directorVisitCursor % ids.length];
    this._directorVisitCursor += 1;
    const obj = this.objects.get(id);
    if (!obj || !obj.routine) {
      this._beginDirectorWalk(DIRECTOR_SPOTS.desk, 'desk');
      return;
    }
    const seat = this._seatWorld(obj);
    let dx = seat.x - 1.6;
    let dz = seat.z - 0.4;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const free = this._freeSpot(seat.x + dx * 0.95, seat.z + dz * 0.95, 1.1);
    const spot = {
      id: 'manage',
      x: free.x,
      z: free.z,
      yaw: Math.atan2(seat.x - free.x, seat.z - free.z),
      wait: [4, 7],
      assistantId: id,
    };
    this._beginDirectorWalk(spot, 'manage');
  }

  /* 길찾기 격자에서 막힌 자리면 가까운 빈 칸으로 */
  _freeSpot(x, z, maxR) {
    const nav = this._navGrid();
    const [c, r] = this._navCell(nav, x, z);
    if (!nav.blocked[r * nav.cols + c]) return { x, z };
    const idx = this._nearestFree(nav, nav.blocked, x, z, maxR || 1);
    if (idx < 0) return { x, z };
    const col = idx % nav.cols;
    const row = (idx - col) / nav.cols;
    return { x: nav.minX + col * nav.cell, z: nav.minZ + row * nav.cell };
  }

  _animateDirector(time) {
    const d = this.director;
    if (!d || !d.character || !d.routine) return;
    const c = d.character;
    const r = d.routine;
    const t = time + c.phase;
    c.mug.visible = false;
    c.speech.visible = false;
    c.sparkles.visible = false;
    c.legL.rotation.x = 0;
    c.legR.rotation.x = 0;
    if (c.kneeL) c.kneeL.rotation.x = 0;
    if (c.kneeR) c.kneeR.rotation.x = 0;
    c.bodyGroup.rotation.x = 0;
    c.bodyGroup.rotation.z = 0;
    c.head.rotation.set(0, 0, 0);
    c.root.position.y = 0;
    c.root.rotation.x = 0;

    if (r.mode === 'walk') {
      const swing = Math.sin(r.walkPhase);
      c.legL.rotation.x = swing * 0.52;
      c.legR.rotation.x = -swing * 0.52;
      c.armL.rotation.x = -swing * 0.46;
      c.armR.rotation.x = swing * 0.46;
      c.armL.rotation.z = -0.12;
      c.armR.rotation.z = 0.12;
      c.head.rotation.y = Math.sin(t * 0.7) * 0.1;
      c.root.position.y = Math.abs(Math.sin(r.walkPhase)) * 0.03;
    } else if (r.mode === 'manage') {
      // 비서를 마주 보고 고개를 끄덕이며 이야기
      c.speech.visible = true;
      const nod = Math.sin(t * 3);
      c.armR.rotation.x = -0.62 + Math.sin(t * 2.3) * 0.28;
      c.armR.rotation.z = 0.5 + Math.sin(t * 2.3) * 0.12;
      c.armL.rotation.x = -0.24 + Math.sin(t * 1.8 + 1.2) * 0.14;
      c.armL.rotation.z = -0.26;
      c.head.rotation.x = nod * 0.1;
      c.head.rotation.y = Math.sin(t * 0.9) * 0.07;
      c.bodyGroup.rotation.z = Math.sin(t * 1.5) * 0.02;
    } else if (r.mode === 'coffee' || r.mode === 'cafe') {
      // 탕비실·사내 카페에서 커피 한 잔
      c.mug.visible = true;
      const sip = Math.max(0, Math.sin(t * 0.8 + 0.9));
      const drinking = sip > 0.6;
      c.armR.rotation.x = drinking ? -2.45 + Math.sin(t * 8) * 0.02 : -0.95 + Math.sin(t * 1.5) * 0.06;
      c.armR.rotation.z = 0.32;
      c.armL.rotation.x = -0.12 + Math.sin(t * 1.2) * 0.06;
      c.armL.rotation.z = -0.24;
      c.head.rotation.x = drinking ? -0.22 : 0.02;
      c.head.rotation.y = Math.sin(t * 0.6) * 0.14;
    } else if (r.mode === 'window') {
      c.armL.rotation.z = -0.5;
      c.armR.rotation.z = 0.5;
      c.armL.rotation.x = -0.9 + Math.sin(t * 0.9) * 0.12;
      c.armR.rotation.x = -0.9 + Math.sin(t * 0.9 + 1.4) * 0.12;
      c.head.rotation.x = -0.14;
      c.head.rotation.y = Math.sin(t * 0.4) * 0.16;
      c.root.position.y = Math.sin(t * 1.1) * 0.006;
    } else if (r.mode === 'lounge' || r.mode === 'tea') {
      const sway = Math.sin(t * 0.9);
      c.armL.rotation.x = -0.18 + sway * 0.1;
      c.armR.rotation.x = -0.18 - sway * 0.1;
      c.armL.rotation.z = -0.24;
      c.armR.rotation.z = 0.24;
      c.head.rotation.y = Math.sin(t * 0.5) * 0.24;
      c.bodyGroup.rotation.x = Math.sin(t * 1.1) * 0.016;
    } else {
      // 책상 업무: 서류를 살피고 손짓하며 검토
      c.armR.rotation.x = -0.62 + Math.sin(t * 1.9) * 0.2;
      c.armR.rotation.z = 0.3;
      c.armL.rotation.x = -0.42 + Math.sin(t * 1.3 + 0.8) * 0.12;
      c.armL.rotation.z = -0.2;
      c.head.rotation.x = 0.1 + Math.sin(t * 1.1) * 0.05;
      c.head.rotation.y = Math.sin(t * 0.55) * 0.14;
      c.bodyGroup.rotation.x = 0.03;
    }

    /* 하이백 의자에 앉은 자세 — 일어나는 동안에는 부드럽게 섞음 */
    const sit = Math.max(0, Math.min(1, r.sit === undefined ? 1 : r.sit));
    if (sit > 0.01) {
      const typing = Math.sin(t * 12);
      const mix = (standing, seated) => standing * (1 - sit) + seated * sit;
      c.root.position.y = mix(c.root.position.y, 0.27);
      c.bodyGroup.rotation.x = mix(c.bodyGroup.rotation.x, 0.08);
      c.legL.rotation.x = mix(c.legL.rotation.x, -1.42);
      c.legR.rotation.x = mix(c.legR.rotation.x, -1.36);
      if (c.kneeL) c.kneeL.rotation.x = 1.38 * sit;
      if (c.kneeR) c.kneeR.rotation.x = 1.42 * sit;
      c.armL.rotation.x = mix(c.armL.rotation.x, -1.2 + typing * 0.14);
      c.armR.rotation.x = mix(c.armR.rotation.x, -1.2 - typing * 0.14);
      c.armL.rotation.z = -0.2 * sit + (1 - sit) * c.armL.rotation.z;
      c.armR.rotation.z = 0.2 * sit + (1 - sit) * c.armR.rotation.z;
      // 고개를 들어 모니터 화면을 바라봄
      c.head.rotation.x = mix(c.head.rotation.x, -0.04 + Math.sin(t * 0.9) * 0.03);
      c.head.rotation.y = mix(c.head.rotation.y, Math.sin(t * 0.5) * 0.06);
    }
    this.directorSit = sit;
  }

  _makePlant(potRadius, height, potHeight) {
    const group = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(potRadius * 0.8, potRadius, potHeight, 18), standard(COLORS.pot));
    pot.position.y = potHeight / 2;
    pot.castShadow = true;
    pot.receiveShadow = true;
    group.add(pot);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(potRadius * 0.72, potRadius * 0.72, 0.04, 16), standard('#6b4b34'));
    soil.position.y = potHeight;
    group.add(soil);
    const leafMat = standard(COLORS.leaf, { roughness: 0.9 });
    const leafMat2 = standard(COLORS.leafDark, { roughness: 0.9 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, height * 0.55, 8), standard('#6c8a52'));
    stem.position.y = potHeight + height * 0.26;
    group.add(stem);
    const blobs = [
      [0, height * 0.72, 0, potRadius * 0.95],
      [potRadius * 0.55, height * 0.58, 0.1, potRadius * 0.65],
      [-potRadius * 0.5, height * 0.62, -0.08, potRadius * 0.6],
      [0.1, height * 0.92, -0.12, potRadius * 0.55],
    ];
    blobs.forEach(([x, y, z, r], i) => {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), i % 2 ? leafMat2 : leafMat);
      leaf.position.set(x, y, z);
      leaf.scale.y = 0.85;
      leaf.castShadow = true;
      group.add(leaf);
    });
    return group;
  }

  /* ── 캐릭터 & 책상 ─────────────────────────────────────── */

  _makeCharacter(assistant, options = {}) {
    const avatar = readAvatar(assistant);
    const style = LOOK_COLORS[avatar.style] ? avatar.style : 'classic';
    const accessory = avatar.accessory || 'none';
    const look = LOOK_COLORS[style];
    const accent = new THREE.Color(assistant.color || '#e08a5b');
    const seed = String(assistant.id || 'a').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const skin = SKIN_COLORS[seed % SKIN_COLORS.length];
    const hairColor = HAIR_COLORS[(seed + style.length + 1) % HAIR_COLORS.length];

    const root = new THREE.Group();
    root.userData.style = style;
    root.userData.accessory = accessory;
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const mats = {
      skin: standard(skin, { roughness: 0.72 }),
      hair: standard(hairColor, { roughness: 0.9 }),
      dark: standard('#3b2f2a', { roughness: 0.45 }),
      accent: standard(accent, { roughness: 0.85 }),
      accentDeep: standard(accent.clone().lerp(new THREE.Color('#2f2620'), 0.45), { roughness: 0.8 }),
      accentLight: standard(accent.clone().lerp(new THREE.Color('#ffffff'), 0.62), { roughness: 0.9 }),
      shirt: standard('#fdfaf4', { roughness: 0.88 }),
      shirtShade: standard('#eadcce', { roughness: 0.92 }),
      trousers: standard(look.trouser, { roughness: 0.94 }),
      shoes: standard(look.shoe, { roughness: 0.55 }),
      metal: standard('#bdb7ad', { roughness: 0.35, metalness: 0.6 }),
      glass: new THREE.MeshStandardMaterial({ color: '#d5e9f2', transparent: true, opacity: 0.38, roughness: 0.15 }),
    };

    // 다리 · 구두 (걷기 스윙을 위해 다리마다 피벗을 두고, 의자에 앉을 때 굽힐 수 있게 무릎 관절도 둡니다)
    const legs = [-0.105, 0.105].map((x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.32, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.06, 4, 10), mats.trousers);
      thigh.position.set(0, -0.085, 0.008);
      thigh.castShadow = true;
      pivot.add(thigh);
      const knee = new THREE.Group();
      knee.position.set(0, -0.165, 0.012);
      pivot.add(knee);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.05, 4, 10), mats.trousers);
      shin.position.set(0, -0.075, 0);
      shin.castShadow = true;
      knee.add(shin);
      knee.add(box(0.115, 0.07, 0.2, mats.shoes, 0, -0.13, 0.04));
      root.add(pivot);
      return { pivot, knee };
    });

    const addTorso = (radius, length, material, y) => {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 6, 16), material);
      mesh.position.y = y;
      mesh.castShadow = true;
      bodyGroup.add(mesh);
      return mesh;
    };

    let sleeveMat = mats.accentDeep;
    let cuffMat = mats.shirt;
    let headLift = 0;

    if (style === 'bob') {
      // 카라 블라우스 + 오픈 자켓 + 펜슬 스커트
      addTorso(0.2, 0.24, mats.accentLight, 0.5);
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.245, 0.3, 20), mats.accentDeep);
      skirt.position.y = 0.32;
      skirt.castShadow = true;
      bodyGroup.add(skirt);
      [-1, 1].forEach((s) => {
        const collar = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), mats.shirt);
        collar.position.set(s * 0.062, 0.705, 0.17);
        collar.scale.set(1, 0.72, 0.55);
        bodyGroup.add(collar);
      });
      bodyGroup.add(box(0.026, 0.3, 0.02, mats.shirtShade, 0, 0.53, 0.198));
      [0.6, 0.52, 0.44].forEach((y) => {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), mats.metal);
        btn.position.set(0, y, 0.208);
        bodyGroup.add(btn);
      });
      [-1, 1].forEach((s) => {
        const panel = box(0.085, 0.34, 0.055, mats.accentDeep, s * 0.148, 0.51, 0.13);
        panel.rotation.y = -s * 0.12;
        bodyGroup.add(panel);
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), mats.accentDeep);
        shoulder.position.set(s * 0.185, 0.675, 0);
        shoulder.scale.set(1.1, 0.72, 1.0);
        shoulder.castShadow = true;
        bodyGroup.add(shoulder);
      });
      sleeveMat = mats.accentDeep;
      cuffMat = mats.shirt;
    } else if (style === 'ponytail') {
      // 티셔츠 + 오픈 가디건 (스마트 캐주얼)
      addTorso(0.192, 0.22, mats.shirt, 0.5);
      [-1, 1].forEach((s) => {
        const panel = box(0.1, 0.4, 0.05, mats.accentLight, s * 0.13, 0.5, 0.165);
        panel.rotation.y = -s * 0.1;
        bodyGroup.add(panel);
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), mats.accentLight);
        shoulder.position.set(s * 0.175, 0.67, 0);
        shoulder.scale.set(1.1, 0.75, 1.0);
        shoulder.castShadow = true;
        bodyGroup.add(shoulder);
      });
      bodyGroup.add(box(0.35, 0.4, 0.07, mats.accentLight, 0, 0.5, -0.14));
      bodyGroup.add(box(0.4, 0.035, 0.3, mats.accent, 0, 0.31, 0));
      [-1, 1].forEach((s) => {
        const strip = box(0.028, 0.2, 0.02, mats.accent, s * 0.072, 0.6, 0.198);
        strip.rotation.z = -s * 0.2;
        bodyGroup.add(strip);
      });
      sleeveMat = mats.accentLight;
      cuffMat = mats.accent;
    } else if (style === 'parted') {
      // 크루넥 니트
      addTorso(0.228, 0.26, mats.accent, 0.5);
      const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.028, 8, 20), mats.accentDeep);
      neckRing.position.set(0, 0.712, 0.02);
      neckRing.rotation.x = Math.PI / 2;
      bodyGroup.add(neckRing);
      bodyGroup.add(box(0.44, 0.042, 0.36, mats.accentDeep, 0, 0.3, 0));
      [-1, 1].forEach((s) => {
        const collar = box(0.05, 0.07, 0.02, mats.shirt, s * 0.042, 0.725, 0.158);
        collar.rotation.z = -s * 0.45;
        bodyGroup.add(collar);
      });
      sleeveMat = mats.accent;
      cuffMat = mats.accentDeep;
    } else if (style === 'glasses_pro') {
      // 셔츠 + 조끼
      addTorso(0.196, 0.24, mats.shirt, 0.5);
      [-1, 1].forEach((s) => {
        bodyGroup.add(box(0.1, 0.36, 0.06, mats.accentDeep, s * 0.096, 0.5, 0.15));
      });
      bodyGroup.add(box(0.36, 0.36, 0.06, mats.accentDeep, 0, 0.5, -0.13));
      [-1, 1].forEach((s) => {
        const collar = box(0.055, 0.1, 0.03, mats.shirt, s * 0.045, 0.71, 0.162);
        collar.rotation.z = -s * 0.5;
        bodyGroup.add(collar);
      });
      [0.58, 0.5, 0.42].forEach((y) => {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), mats.metal);
        btn.position.set(0, y, 0.187);
        bodyGroup.add(btn);
      });
      sleeveMat = mats.shirt;
      cuffMat = mats.shirt;
      headLift = 0.012;
    } else {
      // 기본: 셔츠 + 재킷
      addTorso(0.215, 0.24, mats.accentDeep, 0.5);
      bodyGroup.add(box(0.15, 0.31, 0.035, mats.shirt, 0, 0.52, 0.2));
      [-1, 1].forEach((s) => {
        const lapel = box(0.078, 0.26, 0.03, mats.accent, s * 0.088, 0.6, 0.199);
        lapel.rotation.z = -s * 0.32;
        bodyGroup.add(lapel);
        const collar = box(0.06, 0.1, 0.03, mats.shirt, s * 0.045, 0.705, 0.188);
        collar.rotation.z = -s * 0.5;
        bodyGroup.add(collar);
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), mats.accentDeep);
        shoulder.position.set(s * 0.19, 0.68, 0);
        shoulder.scale.set(1.15, 0.72, 1.05);
        shoulder.castShadow = true;
        bodyGroup.add(shoulder);
      });
      [0.45, 0.56].forEach((y) => {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), mats.metal);
        btn.position.set(0, y, 0.224);
        bodyGroup.add(btn);
      });
      sleeveMat = mats.accentDeep;
      cuffMat = mats.shirt;
    }

    // 목
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.08, 10), mats.skin);
    neck.position.y = 0.755;
    bodyGroup.add(neck);

    // 머리
    const head = new THREE.Group();
    head.position.y = 0.975 + headLift;
    bodyGroup.add(head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 20), mats.skin);
    skull.castShadow = true;
    head.add(skull);

    // 귀
    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), mats.skin);
      ear.position.set(s * 0.236, -0.01, 0);
      ear.scale.set(0.55, 0.9, 0.75);
      head.add(ear);
    });

    // 눈 · 눈썹
    const glintMat = new THREE.MeshBasicMaterial({ color: '#fffdf6' });
    [-0.082, 0.082].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), mats.dark);
      eye.position.set(x, -0.005, 0.222);
      eye.scale.set(0.85, 1.1, 0.6);
      head.add(eye);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), glintMat);
      glint.position.set(x + 0.012, 0.012, 0.246);
      head.add(glint);
      const brow = box(0.062, 0.012, 0.014, mats.hair, x, 0.063, 0.222);
      brow.rotation.z = x > 0 ? -0.08 : 0.08;
      head.add(brow);
    });

    // 볼 · 코 · 입
    const cheekMat = standard('#f3a48f', { roughness: 0.9 });
    [-0.15, 0.15].forEach((x) => {
      const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.042, 12), cheekMat);
      cheek.position.set(x, -0.072, 0.209);
      head.add(cheek);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), mats.skin);
    nose.position.set(0, -0.032, 0.244);
    nose.scale.set(1, 0.8, 0.7);
    head.add(nose);
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), standard('#c9705c'));
    mouth.position.set(0, -0.098, 0.23);
    mouth.scale.set(1.3, 0.65, 0.45);
    head.add(mouth);

    // 헤어 · 액세서리
    const hairParts = this._addHair(head, style, mats);
    this._addAccessory(head, bodyGroup, style, accessory, mats);

    // 팔
    const makeArm = (x, side) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.665, 0);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 4, 10), sleeveMat);
      arm.position.y = -0.14;
      arm.castShadow = true;
      pivot.add(arm);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.032, 12), cuffMat);
      cuff.position.y = -0.243;
      pivot.add(cuff);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), mats.skin);
      hand.position.y = -0.284;
      hand.castShadow = true;
      pivot.add(hand);
      pivot.rotation.z = side * 0.16;
      bodyGroup.add(pivot);
      return pivot;
    };
    const armL = makeArm(-0.238, -1);
    const armR = makeArm(0.238, 1);

    // 탕비실 커피 타임에 손에 드는 머그컵 (평소엦 안보임)
    const mug = new THREE.Group();
    mug.name = 'handMug';
    mug.position.set(0.005, -0.33, 0.075);
    mug.visible = false;
    const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.09, 12), standard('#fffaf2', { roughness: 0.6 }));
    mugBody.castShadow = true;
    mug.add(mugBody);
    const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 10), standard('#fffaf2', { roughness: 0.6 }));
    mugHandle.position.set(0.055, 0, 0);
    mugHandle.rotation.y = Math.PI / 2;
    mug.add(mugHandle);
    const mugCoffee = new THREE.Mesh(new THREE.CircleGeometry(0.042, 12), standard('#8a5a3b', { roughness: 0.9 }));
    mugCoffee.rotation.x = -Math.PI / 2;
    mugCoffee.position.y = 0.046;
    mug.add(mugCoffee);
    armR.add(mug);

    // 캐릭터 클릭 영역 (사무실을 걸어다녀도 따라다님)
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 1.3, 0.62),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.set(0, 0.65, 0.02);
    hit.userData.assistantId = String(assistant.id || '');
    root.add(hit);
    this.pickables.push(hit);

    // 완료 반짝이
    const sparkles = new THREE.Group();
    sparkles.position.y = 1.15;
    sparkles.visible = false;
    const sparkleMat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.9 });
    for (let i = 0; i < 5; i += 1) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), sparkleMat);
      const angle = (i / 5) * Math.PI * 2;
      star.position.set(Math.cos(angle) * 0.36, Math.sin(angle * 1.3) * 0.16, Math.sin(angle) * 0.2);
      sparkles.add(star);
    }
    root.add(sparkles);

    // 대화 중 머리 위에 뜨는 작은 말풍선
    const speech = new THREE.Sprite(speechMaterial());
    speech.name = 'chatBubble';
    speech.scale.set(0.4, 0.33, 1);
    speech.position.set(0.2, 1.46, 0.04);
    speech.visible = false;
    root.add(speech);

    // 소장실 보고 중에 뜨는 글자표 ('보고 중' · '업무 보고드려요')
    const reportTag = new THREE.Sprite(textTagMaterial(REPORT_LINES[0]));
    reportTag.name = 'reportTag';
    reportTag.scale.set(0.64, 0.24, 1);
    reportTag.position.set(0, 1.62, 0.02);
    reportTag.visible = false;
    root.add(reportTag);

    // 휴게실에서 잘 때 머리 위에 뜨는 💤
    const zBubble = new THREE.Sprite(sleepMaterial());
    zBubble.name = 'sleepBubble';
    zBubble.scale.set(0.42, 0.42, 1);
    zBubble.position.set(0.26, 1.5, 0);
    zBubble.visible = false;
    root.add(zBubble);

    // 집중 근무 모드에서 머리 위에 뜨는 소장님 지시 말풍선 (소장님 본인은 제외)
    let focusTag = null;
    if (options.focusTag !== false) {
      focusTag = new THREE.Sprite(focusTagMaterial('📢 집중 근무 중'));
      focusTag.name = 'focusTag';
      focusTag.scale.set(1.2, 0.28, 1);
      focusTag.position.set(0, 1.78, 0.03);
      focusTag.visible = false;
      root.add(focusTag);
    }

    // 사내 카페 티타임 말풍선 (☕ 티타임) — 카페 의자에 앉았을 때만
    let cafeTag = null;
    if (options.cafeTag !== false) {
      cafeTag = new THREE.Sprite(textTagMaterial('☕ 티타임'));
      cafeTag.name = 'cafeTag';
      cafeTag.scale.set(0.66, 0.25, 1);
      cafeTag.position.set(0, 1.36, 0.03);
      cafeTag.visible = false;
      root.add(cafeTag);
    }

    return {
      root,
      bodyGroup,
      head,
      armL,
      armR,
      legL: legs[0].pivot,
      legR: legs[1].pivot,
      kneeL: legs[0].knee,
      kneeR: legs[1].knee,
      mug,
      speech,
      reportTag,
      zBubble,
      focusTag,
      cafeTag,
      hit,
      sparkles,
      hairTail: hairParts.tail,
      hairTailBase: hairParts.tailBase || 0,
      style,
      accessory,
      phase: (seed % 100) / 100 * Math.PI * 2,
    };
  }

  /* 사람 캐릭터 헤어스타일: 5가지 스타일이 서로 다르게 보이도록 */
  _addHair(head, style, mats) {
    const hair = mats.hair;
    const result = { tail: null, tailBase: 0 };

    const cap = (radius, thetaLen) => {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 24, 18, 0, Math.PI * 2, 0, Math.PI * thetaLen),
        hair
      );
      mesh.position.y = 0.012;
      mesh.castShadow = true;
      head.add(mesh);
      return mesh;
    };

    if (style === 'bob') {
      // 단발: 턱선까지 오는 둥근 단발 + 앞머리
      cap(0.268, 0.62);
      [-1, 1].forEach((s) => {
        const side = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), hair);
        side.position.set(s * 0.175, -0.035, 0.03);
        side.scale.set(0.72, 1.5, 0.98);
        side.castShadow = true;
        head.add(side);
      });
      const back = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), hair);
      back.position.set(0, -0.03, -0.1);
      back.scale.set(1.05, 1.15, 0.9);
      head.add(back);
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), hair);
      fringe.position.set(0, 0.14, 0.172);
      fringe.scale.set(2.1, 0.58, 0.9);
      head.add(fringe);
    } else if (style === 'ponytail') {
      // 포니테일: 한쪽으로 묶은 머리
      cap(0.258, 0.55);
      const sweep = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), hair);
      sweep.position.set(0.02, 0.145, 0.172);
      sweep.scale.set(1.7, 0.52, 0.9);
      head.add(sweep);
      [-1, 1].forEach((s) => {
        const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hair);
        wisp.position.set(s * 0.215, -0.02, 0.07);
        wisp.scale.set(0.7, 1.5, 0.9);
        head.add(wisp);
      });
      const tail = new THREE.Group();
      tail.position.set(0, 0.055, -0.245);
      tail.rotation.x = 0.38;
      head.add(tail);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.017, 8, 14), mats.accent);
      tie.rotation.x = Math.PI / 2;
      tail.add(tie);
      const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 6, 12), hair);
      strand.position.set(0, -0.14, -0.03);
      strand.rotation.x = -0.16;
      strand.castShadow = true;
      tail.add(strand);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), hair);
      tip.position.set(0, -0.27, -0.07);
      tip.scale.set(1, 0.85, 1);
      tail.add(tip);
      result.tail = tail;
      result.tailBase = 0.38;
    } else if (style === 'parted') {
      // 가르마: 가운데로 갈라 양쪽으로 부피를 준 웨이브
      cap(0.26, 0.58);
      [-1, 1].forEach((s) => {
        const volume = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), hair);
        volume.position.set(s * 0.092, 0.1, 0.035);
        volume.scale.set(0.92, 0.85, 1.04);
        volume.rotation.z = -s * 0.22;
        volume.castShadow = true;
        head.add(volume);
        const front = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), hair);
        front.position.set(s * 0.098, 0.112, 0.172);
        front.scale.set(0.95, 0.44, 0.72);
        front.rotation.z = -s * 0.42;
        head.add(front);
      });
      const back = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), hair);
      back.position.set(0, 0.0, -0.1);
      back.scale.set(1.05, 1.05, 0.9);
      head.add(back);
    } else if (style === 'glasses_pro') {
      // 안경 쓴 매니저: 단정한 가르마 + 둥근 안경
      cap(0.253, 0.52);
      const part = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), hair);
      part.position.set(0.085, 0.13, 0.165);
      part.scale.set(1.4, 0.47, 0.85);
      part.rotation.z = -0.22;
      head.add(part);
      const other = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), hair);
      other.position.set(-0.1, 0.12, 0.15);
      other.scale.set(1.1, 0.38, 0.8);
      other.rotation.z = 0.3;
      head.add(other);
      [-1, 1].forEach((s) => {
        const sideburn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), hair);
        sideburn.position.set(s * 0.222, 0.015, 0.05);
        sideburn.scale.set(0.7, 1.5, 0.8);
        head.add(sideburn);
      });
      const frameMat = standard('#5d4a3c', { roughness: 0.45 });
      [-1, 1].forEach((s) => {
        const lens = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 8, 22), frameMat);
        lens.position.set(s * 0.084, 0.0, 0.226);
        head.add(lens);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.062, 18), mats.glass);
        glass.position.set(s * 0.084, 0.0, 0.225);
        head.add(glass);
      });
      head.add(box(0.03, 0.011, 0.014, frameMat, 0, 0.01, 0.232));
      [-1, 1].forEach((s) => {
        const temple = box(0.011, 0.011, 0.14, frameMat, s * 0.16, 0.012, 0.15);
        temple.rotation.y = s * 0.16;
        head.add(temple);
      });
    } else {
      // 깔끔한 숏컷
      cap(0.258, 0.55);
      const bang = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), hair);
      bang.position.set(-0.055, 0.145, 0.168);
      bang.scale.set(1.55, 0.5, 0.88);
      bang.rotation.z = 0.2;
      head.add(bang);
      const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), hair);
      quiff.position.set(0.105, 0.165, 0.09);
      quiff.scale.set(1.0, 0.6, 0.9);
      head.add(quiff);
      [-1, 1].forEach((s) => {
        const sideburn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), hair);
        sideburn.position.set(s * 0.225, 0.0, 0.045);
        sideburn.scale.set(0.75, 1.25, 0.8);
        head.add(sideburn);
      });
    }
    return result;
  }

  /* 액세서리: 안경 · 헤드셋 · 넥타이 */
  _addAccessory(head, bodyGroup, style, accessory, mats) {
    if (!accessory || accessory === 'none') return;
    const frameMat = standard('#6b5545', { roughness: 0.5 });

    if (accessory === 'glasses') {
      if (style === 'glasses_pro') return; // 이 스타일은 이미 둥근 안경을 쓰고 있어요.
      [-1, 1].forEach((s) => {
        const lens = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.013, 8, 20), frameMat);
        lens.position.set(s * 0.082, 0.0, 0.232);
        lens.scale.set(1, 0.92, 1);
        head.add(lens);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.058, 16), mats.glass);
        glass.position.set(s * 0.082, 0.0, 0.231);
        head.add(glass);
      });
      head.add(box(0.028, 0.012, 0.014, frameMat, 0, 0.012, 0.24));
      [-1, 1].forEach((s) => {
        const temple = box(0.011, 0.011, 0.14, frameMat, s * 0.158, 0.014, 0.15);
        temple.rotation.y = s * 0.16;
        head.add(temple);
      });
    } else if (accessory === 'headset') {
      const bandMat = standard('#4d4a4f', { roughness: 0.5, metalness: 0.3 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.016, 8, 28, Math.PI), bandMat);
      band.position.set(0, 0.02, -0.012);
      head.add(band);
      [-1, 1].forEach((s) => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.045, 14), bandMat);
        cup.position.set(s * 0.258, -0.03, 0);
        cup.rotation.z = Math.PI / 2;
        head.add(cup);
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 12), standard('#8c7f74', { roughness: 0.95 }));
        pad.position.set(s * 0.236, -0.03, 0);
        pad.rotation.z = Math.PI / 2;
        head.add(pad);
      });
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 8), bandMat);
      arm.position.set(-0.2, -0.12, 0.1);
      arm.rotation.set(0.72, 0, 1.05);
      head.add(arm);
      const mic = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), mats.accent);
      mic.position.set(-0.135, -0.155, 0.215);
      head.add(mic);
    } else if (accessory === 'necktie') {
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), mats.accentDeep);
      knot.name = 'necktieKnot';
      knot.position.set(0, 0.702, 0.2);
      knot.scale.set(1, 0.85, 0.7);
      bodyGroup.add(knot);
      const bladeGeometry = new THREE.ConeGeometry(0.05, 0.22, 4);
      bladeGeometry.rotateY(Math.PI / 4);
      const blade = new THREE.Mesh(bladeGeometry, mats.accentDeep);
      blade.position.set(0, 0.588, 0.198);
      blade.rotation.x = Math.PI;
      blade.scale.set(1, 1, 0.32);
      blade.castShadow = true;
      blade.name = 'necktieBlade';
      bodyGroup.add(blade);
    }
  }

  _makeDesk(assistant) {
    const group = new THREE.Group();
    const wood = standard(COLORS.wood, { roughness: 0.7 });
    const woodDark = standard(COLORS.woodDark, { roughness: 0.75 });
    const metal = standard(COLORS.metal, { roughness: 0.4, metalness: 0.5 });
    const accent = new THREE.Color(assistant.color || '#e08a5b');

    // 상판
    const top = box(1.55, 0.075, 0.78, wood, 0, 0.77, 0);
    group.add(top);
    const edge = box(1.57, 0.03, 0.8, woodDark, 0, 0.725, 0);
    group.add(edge);
    // 다리
    [[-0.68, -0.3], [0.68, -0.3], [-0.68, 0.3], [0.68, 0.3]].forEach(([x, z]) => {
      group.add(box(0.07, 0.73, 0.07, metal, x, 0.365, z));
    });
    // 서랍
    const drawer = box(0.42, 0.26, 0.6, woodDark, 0.5, 0.56, 0);
    group.add(drawer);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), metal);
    knob.position.set(0.5, 0.56, 0.31);
    group.add(knob);

    // 모니터 (화면은 의자에 앉은 비서 쪽을 향함 → 그룹을 180° 돌려 놓음)
    const monitor = new THREE.Group();
    monitor.name = 'deskMonitor';
    monitor.position.set(-0.08, 0.8, 0.22);
    monitor.rotation.y = Math.PI;
    group.add(monitor);
    monitor.add(box(0.26, 0.03, 0.18, metal, 0, 0.015, -0.01));
    monitor.add(box(0.05, 0.2, 0.05, metal, 0, 0.12, -0.04));
    const screenMat = new THREE.MeshStandardMaterial({
      map: screenTexture('#' + accent.getHexString()),
      emissive: accent,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });
    const screenBack = box(0.7, 0.44, 0.03, standard('#3b3a38', { roughness: 0.6 }), 0, 0.4, -0.006);
    screenBack.castShadow = true;
    monitor.add(screenBack);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.38), screenMat);
    screen.name = 'deskScreen';
    screen.position.set(0, 0.4, 0.012);
    screen.rotation.x = -0.05;
    monitor.add(screen);
    const screenGlow = new THREE.PointLight(accent, 3.2, 2.2, 2);
    screenGlow.position.set(0, 0.35, 0.24);
    monitor.add(screenGlow);

    // 키보드·마우스 (모니터 앞, 앉은 사람 손 닿는 쪽)
    const keyboard = box(0.48, 0.025, 0.15, standard('#f6f1e7'), 0, 0.82, -0.1);
    keyboard.name = 'deskKeyboard';
    group.add(keyboard);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), standard('#f6f1e7'));
    mouse.name = 'deskMouse';
    mouse.scale.set(1, 0.6, 1.4);
    mouse.position.set(0.3, 0.83, -0.08);
    group.add(mouse);

    // 머그컵
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.062, 0.11, 14), standard('#fffaf2'));
    mug.position.set(0.46, 0.865, -0.02);
    mug.castShadow = true;
    group.add(mug);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 6, 10), standard('#fffaf2'));
    handle.position.set(0.53, 0.87, -0.02);
    handle.rotation.y = Math.PI / 2;
    group.add(handle);
    const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.01, 12), standard('#8a5a3b'));
    coffee.position.set(0.46, 0.92, -0.02);
    group.add(coffee);

    // 서류
    const paperMat = standard(COLORS.paper);
    for (let i = 0; i < 3; i += 1) {
      const paper = box(0.26, 0.008, 0.19, paperMat, -0.48 + i * 0.01, 0.815 + i * 0.009, 0.17);
      paper.rotation.y = 0.18 + i * 0.05;
      group.add(paper);
    }

    // 노트 · 펜 · 스티키 메모
    group.add(box(0.24, 0.022, 0.18, standard('#8aa79b'), -0.34, 0.808, 0.12));
    group.add(box(0.21, 0.008, 0.15, standard('#fdfaf4'), -0.34, 0.823, 0.12));
    group.add(box(0.028, 0.012, 0.16, standard(accent), -0.25, 0.826, 0.12));
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.15, 8), standard('#6b625c'));
    pen.position.set(-0.31, 0.835, 0.22);
    pen.rotation.z = Math.PI / 2;
    group.add(pen);
    const sticky = box(0.11, 0.012, 0.11, standard('#ffe9a8'), 0.31, 0.812, -0.26);
    sticky.rotation.y = 0.22;
    group.add(sticky);
    const stickyTop = box(0.1, 0.008, 0.1, standard('#ffd9e4'), 0.33, 0.821, -0.25);
    stickyTop.rotation.y = -0.12;
    group.add(stickyTop);

    // 작은 화분
    const tinyPlant = this._makePlant(0.11, 0.24, 0.14);
    tinyPlant.position.set(0.55, 0.8, -0.28);
    group.add(tinyPlant);

    // 스탠드
    const lamp = new THREE.Group();
    lamp.position.set(-0.58, 0.8, -0.18);
    group.add(lamp);
    lamp.add(box(0.16, 0.025, 0.16, metal, 0, 0.012, 0));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), metal);
    pole.position.set(0, 0.22, 0);
    lamp.add(pole);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 14, 1, true), standard(accent, { side: THREE.DoubleSide }));
    shade.position.set(0.04, 0.44, 0.02);
    shade.rotation.z = -0.35;
    lamp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: '#fff2cf' }));
    bulb.position.set(0.06, 0.41, 0.03);
    lamp.add(bulb);

    // 의자
    const chair = new THREE.Group();
    chair.position.set(0, 0, -0.62);
    group.add(chair);
    const cushion = standard('#7c9c94', { roughness: 0.95 });
    chair.add(box(0.52, 0.09, 0.5, cushion, 0, 0.45, 0));
    chair.add(box(0.5, 0.5, 0.09, cushion, 0, 0.71, -0.21));
    [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([x, z]) => {
      chair.add(box(0.045, 0.42, 0.045, metal, x, 0.21, z));
    });

    // 클릭 영역 (투명)
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.7, 1.55),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.set(0, 0.85, -0.12);
    hit.userData.assistantId = assistant.id;
    group.add(hit);
    this.pickables.push(hit);

    const character = this._makeCharacter(assistant);
    character.root.position.set(0, 0, -0.52);
    group.add(character.root);

    // 선택 표시 링
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.06, 40),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.02, -0.15);
    ring.visible = false;
    group.add(ring);

    return { group, character, ring, screenMat, screenGlow, accent, lookKey: this._lookKey(assistant) };
  }

  /* ── 자율 루틴 (책상 · 탕비실 · 라운지 · 동료와 대화) ──────── */

  /* 캐릭터마다 고정된 작은 난수기 (아이폰에서도 가벼운 정수 연산) */
  _rng(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  /* 책상 앞 의자 자리(월드 좌표) */
  _seatWorld(obj) {
    const rot = obj.group.rotation.y || 0;
    const lz = -0.52;
    return {
      x: obj.group.position.x + lz * Math.sin(rot),
      z: obj.group.position.z + lz * Math.cos(rot),
    };
  }

  _initRoutine(obj, assistant, index) {
    const seed = String(assistant.id || 'a').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const seat = this._seatWorld(obj);
    const slot = Number.isFinite(index) ? index : 0;
    const rng = this._rng(seed || 11);
    // 캐릭터마다 '좋아하는 자리'와 취향 가중치를 다르게 — 같은 곳으로 몰리지 않게
    const favorite = ['coffee', 'lounge', 'window', 'quiet'][slot % 4];
    const ids = ['coffee', 'tea', 'lounge', 'window', 'aisle', 'quiet'];
    const bias = {};
    ids.forEach((id) => { bias[id] = 0.7 + rng() * 0.6; });
    bias[favorite] = 1.75 + rng() * 0.35;
    // 사내 카페는 '티타임'용 — 짝자리에 동료가 있을 때 더 끌림 (혼자면 드물게)
    bias.cafe = 0.9;
    obj.routine = {
      mode: 'desk',
      x: seat.x,
      z: seat.z,
      yaw: 0,
      targetYaw: 0,
      target: { x: seat.x, z: seat.z },
      path: [{ x: seat.x, z: seat.z }],
      pathIndex: 0,
      next: 'desk',
      spot: null,
      lastSpot: null,
      partner: null,
      claim: null,
      blockedSpots: null,
      idCounts: {},
      stuck: 0,
      priority: slot,
      favorite,
      bias,
      // 첫 산책도 서로 엇갈린 시점에 출발
      timer: 2.4 + slot * 1.45 + rng() * 2.2,
      walkPhase: 0,
      returnTime: 0,
      chatCooldown: 6 + slot * 2.5 + rng() * 4,
      bedIndex: null,
      reportLabel: REPORT_LINES[0],
      // 소장실 보고·휴게실 낮잠은 주기적으로 찾아옴 (사람마다 시점을 벌려 둠)
      reportCooldown: 16 + slot * 19 + rng() * 18,
      sleepCooldown: 28 + slot * 27 + rng() * 24,
      rng,
    };
    this._applyCharacterTransform(obj);
  }

  /* 루틴의 월드 좌표를 책상 그룹 기준 로컬 좌표로 바꿔 캐릭터를 움직임 */
  _applyCharacterTransform(obj) {
    const r = obj.routine;
    if (!r || !obj.character) return;
    const rot = obj.group.rotation.y || 0;
    const dx = r.x - obj.group.position.x;
    const dz = r.z - obj.group.position.z;
    obj.character.root.position.x = dx * Math.cos(rot) - dz * Math.sin(rot);
    obj.character.root.position.z = dx * Math.sin(rot) + dz * Math.cos(rot);
    obj.character.root.rotation.y = r.yaw - rot;
  }

  _towardAngle(current, target, t) {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * Math.min(1, Math.max(0, t));
  }

  /* ── 길찾기 격자 ─────────────────────────────────────────────
   * 캐릭터 몸 반경만큼 모든 벽·가구를 부풀려 막고, 4방향으로 이어진
   * 같은 연결 성분(방) 안에서만 A* 를 돌립니다. 길이 없으면 절대로
   * 직선으로 뚫고 가지 않고 '갈 수 없음'을 돌려줍니다. */

  /* 충돌 판정에 쓰는 단단한 사각형들 (벽·파티션·가구·책상·의자) */
  _solidRects() {
    if (this._solids) return this._solids;
    const rects = [];
    WALL_OBSTACLES.forEach((r) => {
      // 다섯 번째 값이 있으면 그 벽만 다른 여유폭 (낮은 슬랫 파티션 등)
      const pad = Number.isFinite(r[4]) ? r[4] : WALL_CLEARANCE;
      rects.push({ x1: r[0], z1: r[1], x2: r[2], z2: r[3], pad, kind: 'wall' });
    });
    FIXED_OBSTACLES.forEach((r) => {
      rects.push({ x1: r[0], z1: r[1], x2: r[2], z2: r[3], pad: FURNITURE_CLEARANCE, kind: 'furniture' });
    });
    // 카페 의자는 '그 의자에 앉는 비서'만 들어갈 수 있는 좌석 (책상 의자와 같은 방식)
    CAFE_CHAIRS.forEach((chair) => {
      rects.push({
        x1: chair.x - 0.19, z1: chair.z - 0.19, x2: chair.x + 0.19, z2: chair.z + 0.19,
        pad: FURNITURE_CLEARANCE, kind: 'cafeChair', seatKey: chair.key,
      });
    });
    this.objects.forEach((obj) => {
      const x = obj.group.position.x;
      const z = obj.group.position.z;
      // 책상 상판 — 어떤 경우에도 몸이 지나갈 수 없음
      rects.push({ x1: x - 0.8, z1: z - 0.42, x2: x + 0.8, z2: z + 0.42, pad: FURNITURE_CLEARANCE, kind: 'desk' });
      // 의자 — 그 책상 주인만 앉으러 들어갈 수 있음
      rects.push({ x1: x - 0.32, z1: z - 0.95, x2: x + 0.32, z2: z - 0.31, pad: FURNITURE_CLEARANCE, kind: 'chair', owner: obj });
    });
    this._solids = rects;
    return rects;
  }

  /* 한 점에 몸(반경)이 겹치지 않고 설 수 있는지 */
  _isFreeFor(obj, x, z, radius) {
    const rad = radius || BODY_RADIUS;
    const r2 = rad * rad;
    // 사무실 바닥을 벗어나지 않음 (앞쪽은 벽이 없어 특히 — 바닥 끝에서 0.12m까지)
    if (x < ROOM_BOUNDS.minX + rad || x > ROOM_BOUNDS.maxX - rad
      || z < ROOM_BOUNDS.minZ + rad || z > ROOM_BOUNDS.maxZ - 0.02) return false;
    // 자기 의자(앉는 자리)는 몸이 들어가도 됨 — 무릎이 책상 밑으로 들어가는 자리
    if (obj && obj.routine) {
      const seat = this._seatWorld(obj);
      const sx = x - seat.x;
      const sz = z - seat.z;
      if (sx * sx + sz * sz < 0.3025) return true;
      // 자기가 앉을 카페 의자도 몸이 들어가도 됨 (책상 의자와 같은 방식)
      const cafeSeat = obj.routine.cafeSeat;
      if (cafeSeat) {
        const cx = x - cafeSeat.x;
        const cz = z - cafeSeat.z;
        if (cx * cx + cz * cz < 0.1764) return true;
      }
    }
    const rects = this._solidRects();
    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (rect.owner && rect.owner === obj) continue;
      const dx = x < rect.x1 ? rect.x1 - x : (x > rect.x2 ? x - rect.x2 : 0);
      if (dx * dx >= r2) continue;
      const dz = z < rect.z1 ? rect.z1 - z : (z > rect.z2 ? z - rect.z2 : 0);
      if (dx * dx + dz * dz < r2) return false;
    }
    return true;
  }

  /* 벽·파티션만 검사 (소장 등 자기 의자에 앉는 캐릭터용) */
  _hitsWall(x, z, radius) {
    const rad = radius || BODY_RADIUS;
    const r2 = rad * rad;
    const rects = this._solidRects();
    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (rect.kind !== 'wall') continue;
      const dx = x < rect.x1 ? rect.x1 - x : (x > rect.x2 ? x - rect.x2 : 0);
      if (dx * dx >= r2) continue;
      const dz = z < rect.z1 ? rect.z1 - z : (z > rect.z2 ? z - rect.z2 : 0);
      if (dx * dx + dz * dz < r2) return true;
    }
    return false;
  }

  /* obj 기준으로 두 점 사이를 몸이 지나갈 수 있는지 (가구 모서리도 확인) */
  _clearFor(obj, x1, z1, x2, z2) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.04));
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      if (!this._isFreeFor(obj, x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return false;
    }
    return true;
  }

  /* 책상·가구를 피해 걷는 길을 찾는 격자 (처음 한 번만 계산) */
  _navGrid() {
    if (this._nav) return this._nav;
    const cell = NAV_CELL;
    const minX = ROOM.minX;
    const minZ = ROOM.minZ;
    const cols = Math.round((ROOM.maxX - ROOM.minX) / cell) + 1;
    const rows = Math.round((ROOM.maxZ - ROOM.minZ) / cell) + 1;
    const blocked = new Uint8Array(cols * rows);
    const solid = this._solidRects();
    for (let s = 0; s < solid.length; s += 1) {
      const rect = solid[s];
      const pad = rect.pad;
      const c0 = Math.max(0, Math.floor((rect.x1 - pad - minX) / cell));
      const c1 = Math.min(cols - 1, Math.ceil((rect.x2 + pad - minX) / cell));
      const r0 = Math.max(0, Math.floor((rect.z1 - pad - minZ) / cell));
      const r1 = Math.min(rows - 1, Math.ceil((rect.z2 + pad - minZ) / cell));
      const p2 = pad * pad;
      for (let r = r0; r <= r1; r += 1) {
        const z = minZ + r * cell;
        const dz = z < rect.z1 ? rect.z1 - z : (z > rect.z2 ? z - rect.z2 : 0);
        if (dz * dz > p2) continue;
        for (let c = c0; c <= c1; c += 1) {
          const idx = r * cols + c;
          if (blocked[idx]) continue;
          const x = minX + c * cell;
          const dx = x < rect.x1 ? rect.x1 - x : (x > rect.x2 ? x - rect.x2 : 0);
          if (dx * dx + dz * dz <= p2) blocked[idx] = 1;
        }
      }
    }
    // 4방향 연결 성분 라벨 — 서로 다른 방이면 길이 없다고 바로 판단
    const label = new Int32Array(cols * rows).fill(-1);
    const stack = [];
    let comp = 0;
    for (let i = 0; i < blocked.length; i += 1) {
      if (blocked[i] || label[i] >= 0) continue;
      label[i] = comp;
      stack.push(i);
      while (stack.length) {
        const cur = stack.pop();
        const c = cur % cols;
        const r = (cur - c) / cols;
        let next = -1;
        if (c > 0 && !blocked[cur - 1] && label[cur - 1] < 0) next = cur - 1;
        else if (c < cols - 1 && !blocked[cur + 1] && label[cur + 1] < 0) next = cur + 1;
        else if (r > 0 && !blocked[cur - cols] && label[cur - cols] < 0) next = cur - cols;
        else if (r < rows - 1 && !blocked[cur + cols] && label[cur + cols] < 0) next = cur + cols;
        if (next >= 0) {
          label[next] = comp;
          stack.push(cur);
          stack.push(next);
        }
      }
      comp += 1;
    }
    this._nav = { cell, minX, minZ, cols, rows, blocked, label, components: comp };
    return this._nav;
  }

  _navCell(nav, x, z) {
    return [
      Math.min(nav.cols - 1, Math.max(0, Math.round((x - nav.minX) / nav.cell))),
      Math.min(nav.rows - 1, Math.max(0, Math.round((z - nav.minZ) / nav.cell))),
    ];
  }

  /* 캐릭터별 격자 — 자기 책상 의자 주머니(앉는 자리)만 열어 둔 사본
   * (다른 비서에게는 그 자리가 그대로 막혀 있어 남의 책상을 가로지르지 못함) */
  _blocksFor(obj) {
    const nav = this._navGrid();
    if (!obj || !obj.routine) return nav.blocked;
    const seat = this._seatWorld(obj);
    const cafeSeat = obj.routine.cafeSeat;
    const key = seat.x.toFixed(2) + ',' + seat.z.toFixed(2) + ',' + nav.cols
      + (cafeSeat ? '|' + cafeSeat.key : '');
    this._ownBlocks = this._ownBlocks || new Map();
    const cached = this._ownBlocks.get(key);
    if (cached) return cached;
    const block = Uint8Array.from(nav.blocked);
    const rad = 0.62;
    const c0 = Math.max(0, Math.floor((seat.x - rad - nav.minX) / nav.cell));
    const c1 = Math.min(nav.cols - 1, Math.ceil((seat.x + rad - nav.minX) / nav.cell));
    const r0 = Math.max(0, Math.floor((seat.z - rad - nav.minZ) / nav.cell));
    const r1 = Math.min(nav.rows - 1, Math.ceil((seat.z + rad - nav.minZ) / nav.cell));
    for (let rr = r0; rr <= r1; rr += 1) {
      const z = nav.minZ + rr * nav.cell;
      for (let cc = c0; cc <= c1; cc += 1) {
        const x = nav.minX + cc * nav.cell;
        if ((x - seat.x) * (x - seat.x) + (z - seat.z) * (z - seat.z) <= rad * rad) block[rr * nav.cols + cc] = 0;
      }
    }
    // 카페 의자 주머니 — 의자(내 좌석)와 그 주변만 열고, 테이블·파티션 같은
    // 다른 가구의 막힌 칸은 그대로 둡니다 (테이블을 뚫고 지나가지 않도록)
    if (cafeSeat) {
      const cr = 0.6;
      const cc0 = Math.max(0, Math.floor((cafeSeat.x - cr - nav.minX) / nav.cell));
      const cc1 = Math.min(nav.cols - 1, Math.ceil((cafeSeat.x + cr - nav.minX) / nav.cell));
      const cr0 = Math.max(0, Math.floor((cafeSeat.z - cr - nav.minZ) / nav.cell));
      const cr1 = Math.min(nav.rows - 1, Math.ceil((cafeSeat.z + cr - nav.minZ) / nav.cell));
      const solids = this._solidRects();
      for (let rr = cr0; rr <= cr1; rr += 1) {
        const z = nav.minZ + rr * nav.cell;
        for (let cc = cc0; cc <= cc1; cc += 1) {
          const x = nav.minX + cc * nav.cell;
          const d2 = (x - cafeSeat.x) * (x - cafeSeat.x) + (z - cafeSeat.z) * (z - cafeSeat.z);
          if (d2 > cr * cr) continue;
          let blockedByOther = false;
          for (let s = 0; s < solids.length; s += 1) {
            const rect = solids[s];
            if (rect.kind === 'cafeChair' && rect.seatKey === cafeSeat.key) continue;
            const dx = x < rect.x1 ? rect.x1 - x : (x > rect.x2 ? x - rect.x2 : 0);
            if (dx * dx > rect.pad * rect.pad) continue;
            const dz = z < rect.z1 ? rect.z1 - z : (z > rect.z2 ? z - rect.z2 : 0);
            if (dx * dx + dz * dz <= rect.pad * rect.pad) { blockedByOther = true; break; }
          }
          if (!blockedByOther) block[rr * nav.cols + cc] = 0;
        }
      }
    }
    this._ownBlocks.set(key, block);
    return block;
  }

  _lineClear(nav, x1, z1, x2, z2, block) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.04));
    const offs = [[0, 0], [0.08, 0], [-0.08, 0], [0, 0.08], [0, -0.08], [0.07, 0.07], [-0.07, 0.07], [0.07, -0.07], [-0.07, -0.07]];
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t;
      // 몸 폭(반경 0.2m)을 고려해 점 하나가 아니라 옆까지 함께 확인합니다
      // (가구 모서리를 스치는 직선은 몸이 걸리므로 미리 걸러 냄)
      for (let k = 0; k < offs.length; k += 1) {
        const [c, r] = this._navCell(nav, x + offs[k][0], z + offs[k][1]);
        if (block[r * nav.cols + c]) return false;
      }
    }
    return true;
  }

  _nearestFree(nav, block, x, z, maxR) {
    const [c0, r0] = this._navCell(nav, x, z);
    const maxCells = Math.ceil((maxR || 1.2) / nav.cell);
    let best = -1;
    let bestD = Infinity;
    let bestOpen = -1;
    for (let dr = -maxCells; dr <= maxCells; dr += 1) {
      for (let dc = -maxCells; dc <= maxCells; dc += 1) {
        const c = c0 + dc;
        const r = r0 + dr;
        if (c < 0 || c >= nav.cols || r < 0 || r >= nav.rows) continue;
        const idx = r * nav.cols + c;
        if (block[idx]) continue;
        const d = dc * dc + dr * dr;
        if (d > bestD) continue;
        // 가구 사이에 껴서 빠져나갈 수 없는 칸보다 사방이 트인 칸을 우선
        let open = 0;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([ox, oz]) => {
          const cc = c + ox;
          const rr = r + oz;
          if (cc < 0 || cc >= nav.cols || rr < 0 || rr >= nav.rows) return;
          if (!block[rr * nav.cols + cc]) open += 1;
        });
        if (d < bestD || (d === bestD && open > bestOpen)) { bestD = d; bestOpen = open; best = idx; }
      }
    }
    return best;
  }

  /* 걷는 길을 찾을 때 다른 사람이 서 있는 자리는 잠시 비켜 감 (몸 겹침 방지) */
  _blocksWithPeople(nav, block, obj) {
    if (!obj) return block;
    const out = Uint8Array.from(block);
    // 실제 이동 하한(0.52m)보다 조금 넉넉하게 비켜서 계획합니다
    const rad = 0.56;
    this._otherPeople(obj).forEach((p) => {
      const c0 = Math.max(0, Math.floor((p.x - rad - nav.minX) / nav.cell));
      const c1 = Math.min(nav.cols - 1, Math.ceil((p.x + rad - nav.minX) / nav.cell));
      const r0 = Math.max(0, Math.floor((p.z - rad - nav.minZ) / nav.cell));
      const r1 = Math.min(nav.rows - 1, Math.ceil((p.z + rad - nav.minZ) / nav.cell));
      for (let rr = r0; rr <= r1; rr += 1) {
        const z = nav.minZ + rr * nav.cell;
        for (let cc = c0; cc <= c1; cc += 1) {
          const x = nav.minX + cc * nav.cell;
          if ((x - p.x) * (x - p.x) + (z - p.z) * (z - p.z) <= rad * rad) out[rr * nav.cols + cc] = 1;
        }
      }
    });
    return out;
  }

  /* 시작·끝을 잊는 A* (걷기 시작할 때 한 번만 계산)
   * - 대각선은 양옆 두 칸이 모두 트여 있을 때만 허용 (코너 컷 금지)
   * - 경로가 없으면 null — 직선 fallback 없음 */
  _findPath(from, to, obj) {
    const nav = this._navGrid();
    const baseBlock = this._blocksFor(obj);
    const block = this._blocksWithPeople(nav, baseBlock, obj);
    const { cols, cell, minX, minZ } = nav;
    const startCell = this._navCell(nav, from.x, from.z);
    const goalCell = this._navCell(nav, to.x, to.z);
    let start = startCell[1] * cols + startCell[0];
    let goal = goalCell[1] * cols + goalCell[0];
    if (block[start]) start = this._nearestFree(nav, block, from.x, from.z, 1.2);
    if (block[goal]) goal = this._nearestFree(nav, block, to.x, to.z, 1.2);
    if (start < 0 || goal < 0) return null;
    const goalPoint = goal === goalCell[1] * cols + goalCell[0] ? { x: to.x, z: to.z } : null;
    const goalCenter = { x: minX + (goal % cols) * cell, z: minZ + Math.floor(goal / cols) * cell };
    const tail = (path) => {
      if (!path) return path;
      // 원래 목적지(책상 자리·침대 앞 등)까지 몸이 지나갈 수 있으면 마지막 점으로 붙임
      const last = path[path.length - 1];
      if (Math.hypot(last.x - to.x, last.z - to.z) < 0.02) return path;
      const ok = obj ? this._clearFor(obj, last.x, last.z, to.x, to.z) : this._lineClear(nav, last.x, last.z, to.x, to.z, block);
      if (ok) path.push({ x: to.x, z: to.z });
      return path;
    };

    if (start === goal) {
      if (this._lineClear(nav, from.x, from.z, to.x, to.z, block)) return tail([{ x: to.x, z: to.z }]);
      return tail([{ x: goalCenter.x, z: goalCenter.z }]);
    }
    // 서로 다른 방(연결 성분)이면 길이 없음 (양 귀 모두 열린 칸일 때만 빠르게 판단)
    const startIdx = startCell[1] * cols + startCell[0];
    const goalIdx = goalCell[1] * cols + goalCell[0];
    if (!nav.blocked[startIdx] && !nav.blocked[goalIdx] && nav.label[startIdx] !== nav.label[goalIdx]) return null;

    if (this._lineClear(nav, from.x, from.z, to.x, to.z, block)) {
      // 몸이 걸리는 구간이 없을 때만 직선으로 (의자에 앉는 마지막 한 걸음은 아래 격자 경로가 처리)
      if (!obj || this._clearFor(obj, from.x, from.z, to.x, to.z)) return [{ x: to.x, z: to.z }];
    }

    const rows = nav.rows;
    const size = cols * rows;
    const cost = new Float32Array(size).fill(Infinity);
    const prev = new Int32Array(size).fill(-1);
    const closed = new Uint8Array(size);
    cost[start] = 0;

    const heapIdx = [];
    const heapF = [];
    const push = (idx, f) => {
      heapIdx.push(idx);
      heapF.push(f);
      let i = heapIdx.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= heapF[i]) break;
        [heapF[p], heapF[i]] = [heapF[i], heapF[p]];
        [heapIdx[p], heapIdx[i]] = [heapIdx[i], heapIdx[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heapIdx[0];
      const lastIdx = heapIdx.pop();
      const lastF = heapF.pop();
      if (heapIdx.length) {
        heapIdx[0] = lastIdx;
        heapF[0] = lastF;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < heapF.length && heapF[l] < heapF[m]) m = l;
          if (r < heapF.length && heapF[r] < heapF[m]) m = r;
          if (m === i) break;
          [heapF[m], heapF[i]] = [heapF[i], heapF[m]];
          [heapIdx[m], heapIdx[i]] = [heapIdx[i], heapIdx[m]];
          i = m;
        }
      }
      return top;
    };

    const goalC = goal % cols;
    const goalR = Math.floor(goal / cols);
    const heuristic = (idx) => {
      const c = idx % cols;
      const r = (idx - c) / cols;
      const dx = Math.abs(c - goalC);
      const dz = Math.abs(r - goalR);
      return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
    };
    push(start, heuristic(start));

    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    let found = false;
    let guard = 0;
    while (heapIdx.length && guard < size * 4) {
      guard += 1;
      const current = pop();
      if (current === goal) { found = true; break; }
      if (closed[current]) continue;
      closed[current] = 1;
      const c = current % cols;
      const r = (current - c) / cols;
      for (let d = 0; d < dirs.length; d += 1) {
        const nc = c + dirs[d][0];
        const nr = r + dirs[d][1];
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const next = nr * cols + nc;
        if (block[next] || closed[next]) continue;
        // 대각선 코너 컷 금지 — 양옆 두 칸이 모두 트여 있어야 함
        if (dirs[d][0] && dirs[d][1]) {
          if (block[r * cols + nc] || block[nr * cols + c]) continue;
        }
        const nextCost = cost[current] + dirs[d][2];
        if (nextCost < cost[next]) {
          cost[next] = nextCost;
          prev[next] = current;
          push(next, nextCost + heuristic(next));
        }
      }
    }
    if (!found) return null;

    const cells = [];
    let cursor = goal;
    while (cursor !== -1 && cursor !== start) {
      cells.push(cursor);
      cursor = prev[cursor];
    }
    cells.reverse();
    const points = cells.map((idx) => {
      const c = idx % cols;
      const r = (idx - c) / cols;
      return { x: minX + c * cell, z: minZ + r * cell };
    });
    points.unshift({ x: from.x, z: from.z });
    points.push(goalPoint || { x: goalCenter.x, z: goalCenter.z });

    // 직선으로 지날 수 있는 곳은 건너뛰어 부드럽게
    const smooth = [];
    let anchorX = from.x;
    let anchorZ = from.z;
    let i = 0;
    while (i < points.length) {
      let far = i;
      for (let j = points.length - 1; j >= i; j -= 1) {
        if (this._lineClear(nav, anchorX, anchorZ, points[j].x, points[j].z, block)) {
          far = j;
          break;
        }
      }
      smooth.push(points[far]);
      anchorX = points[far].x;
      anchorZ = points[far].z;
      i = far + 1;
    }
    if (!smooth.length) return null;
    return tail(smooth);
  }

  _buildPath(from, to, obj) {
    return this._findPath(from, to, obj) || [];
  }

  /* ── 자리 예약(점유) ──────────────────────────────────────
   * 다른 비서가 이미 가고 있거나 머무는 자리는 비워 둡니다. */
  _isClaimedByOther(spot, myId) {
    if (!spot || !spot.key) return false;
    const owner = this._claims.get(spot.key);
    return !!owner && owner !== myId;
  }

  _claimSpot(obj, spot) {
    this._releaseSpot(obj);
    if (!spot || !spot.key) return;
    const myId = String(obj.assistant.id);
    const owner = this._claims.get(spot.key);
    if (owner && owner !== myId) return;   // 남의 자리는 절대 빼앗지 않음
    this._claims.set(spot.key, myId);
    obj.routine.claim = spot.key;
  }

  _releaseSpot(obj) {
    const r = obj && obj.routine;
    if (!r || !r.claim) return;
    if (this._claims.get(r.claim) === String(obj.assistant.id)) this._claims.delete(r.claim);
    r.claim = null;
  }

  /* 이 자리가 한 명씩만 지나가는 좁은 통로 안인지 */
  _inNarrowZone(x, z) {
    const list = this._narrowZones();
    for (let i = 0; i < list.length; i += 1) {
      const zone = list[i];
      if (x > zone[0] && x < zone[2] && z > zone[1] && z < zone[3]) return true;
    }
    return false;
  }

  /* 좁은 통로 목록 — 고정 통로 + 책상 사이 틈(두 명이 끼지 않도록) */
  _narrowZones() {
    if (this._zones && this._zones.nav === this._nav) return this._zones.list;
    const list = NARROW_ZONES.slice();
    const desks = [...this.objects.values()].map((o) => o.group.position).sort((a, b) => a.x - b.x);
    for (let i = 1; i < desks.length; i += 1) {
      const a = desks[i - 1];
      const b = desks[i];
      if (Math.abs(a.z - b.z) > 0.2) continue;      // 같은 줄 책상만
      const x1 = a.x + 0.8;
      const x2 = b.x - 0.8;
      if (x2 - x1 < 0.1 || x2 - x1 > 0.95) continue;
      list.push([x1, a.z - 0.42, x2, a.z + 0.42]);
    }
    this._zones = { nav: this._nav, list };
    return list;
  }

  _beginWalk(obj, spot, next) {
    const r = obj.routine;
    if (!spot) return false;
    // 카페 의자 자리로 가면 그 의자만 내 좌석으로 열어 둠 (도착 전부터)
    const prevSeat = r.cafeSeat || null;
    const nextSeat = spot.seatKey
      ? { key: spot.seatKey, x: spot.seedX !== undefined ? spot.seedX : spot.x, z: spot.seedZ !== undefined ? spot.seedZ : spot.z }
      : null;
    if (nextSeat) r.cafeSeat = nextSeat;
    const path = this._findPath({ x: r.x, z: r.z }, spot, obj);
    if (!path || !path.length) {            // 길이 없으면 가지 않음 (벽을 뚫지 않음)
      r.cafeSeat = prevSeat;
      return false;
    }
    this._releaseSpot(obj);
    r.cafeSeat = nextSeat;                  // 다른 자리로 가면 카페 좌석은 놓아 줌
    r.path = path;
    r.pathIndex = 0;
    r.mode = 'walk';
    r.spot = spot;
    r.next = next;
    r.target = r.path[0];
    r.returnTime = 0;
    r.stuck = 0;
    r.stallCount = 0;
    r.blockWait = 0;
    r.progressTime = 0;
    r.progressAcc = 0;
    r.yieldTime = 0;
    r.yieldTries = 0;
    if (spot.key) this._claimSpot(obj, spot);
    return true;
  }

  /* 갈 수 있는 산책 자리를 골라 출발 (세 번까지 다른 자리 시도, 안 되면 제자리 대기) */
  _startRoam(obj) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const spot = this._pickSpot(obj);
      if (!spot) break;
      if (this._beginWalk(obj, spot, spot.id)) return true;
      const r = obj.routine;
      r.blockedSpots = r.blockedSpots || [];
      if (r.blockedSpots.indexOf(spot) < 0) r.blockedSpots.push(spot);
    }
    this._waitInPlace(obj);
    return false;
  }

  /* 지금 갈 곳이 없으면 제자리에서 잠깐 (벽 너머로 밀고 가지 않음) */
  _waitInPlace(obj) {
    const r = obj.routine;
    this._releaseSpot(obj);
    r.cafeSeat = null;
    r.mode = 'idle';
    r.next = 'idle';
    r.spot = null;
    r.partner = null;
    r.path = [{ x: r.x, z: r.z }];
    r.pathIndex = 0;
    r.target = r.path[0];
    r.timer = 1.6 + r.rng() * 2.4;
    this._stepAway(obj);
  }

  _beginReturn(obj) {
    const r = obj.routine;
    this._releaseBed(obj);
    this._releaseSpot(obj);
    const seat = this._seatWorld(obj);
    const path = this._findPath({ x: r.x, z: r.z }, seat, obj);
    r.next = 'desk';
    r.spot = null;
    r.partner = null;
    r.cafeSeat = null;
    r.returnTime = 0;
    if (path && path.length) {
      r.path = path;
      r.pathIndex = 0;
      r.mode = 'return';
      r.target = r.path[0];
      r.stuck = 0;
      return true;
    }
    // 길이 없으면 제자리에서 잠시 기다렸다 다시 시도 (벽을 뚫고 가지 않음)
    r.path = [{ x: r.x, z: r.z }];
    r.pathIndex = 0;
    r.target = r.path[0];
    r.mode = 'idle';
    r.timer = 0.5 + r.rng() * 0.6;
    r.stuck = (r.stuck || 0) + 1;
    if (r.stuck > 16) this._snapToSeat(obj);   // 아주 드문 고립 상태만 복구
    return false;
  }

  _snapToSeat(obj) {
    const r = obj.routine;
    if (!r) return;
    this._releaseBed(obj);
    this._releaseSpot(obj);
    const seat = this._seatWorld(obj);
    r.x = seat.x;
    r.z = seat.z;
    r.mode = 'desk';
    r.next = 'desk';
    r.spot = null;
    r.partner = null;
    r.path = [{ x: seat.x, z: seat.z }];
    r.pathIndex = 0;
    r.target = { x: seat.x, z: seat.z };
    r.yaw = 0;
    r.targetYaw = 0;
    r.cafeSeat = null;
    r.stuck = 0;
    r.timer = 6 + r.rng() * 8;
    this._applyCharacterTransform(obj);
  }

  _deskSpot(obj) {
    const seat = this._seatWorld(obj);
    return { id: 'desk', x: seat.x, z: seat.z, yaw: 0, wait: [6, 12] };
  }

  /* 동료 곁(0.7~1.5m)의 비어 있는 다른 자리 — 마주 보고 이야기하러 갈 곳 */
  _chatSpot(obj) {
    const r = obj.routine;
    const myId = String(obj.assistant.id);
    const blocked = r.blockedSpots || [];
    let best = null;
    let bestD = Infinity;
    this.objects.forEach((other) => {
      if (other === obj || !other.routine) return;
      const or = other.routine;
      const om = or.mode;
      // 이미 둘이 이야기 중인 동료 곁으로 세 번째가 끼어들지 않음
      if (or.partner || om === 'chat') return;
      const standing = om === 'coffee' || om === 'lounge' || om === 'tea' || om === 'window' || om === 'aisle' || om === 'quiet';
      // 서 있는 동료 곁, 또는 곧 도착할 동료(2.5m 이내)가 가는 자리 곁
      const walking = om === 'walk' && or.spot && !or.spot.seatKey
        && Math.hypot(or.spot.x - or.x, or.spot.z - or.z) < 4.5;
      if (!standing && !walking) return;
      const refX = standing ? or.x : or.spot.x;
      const refZ = standing ? or.z : or.spot.z;
      ROAM_SPOTS.forEach((spot) => {
        if (blocked.indexOf(spot) >= 0) return;
        if (spot.seatKey) return;                 // 카페 의자는 티타임 자리 (대화 자리로는 안 씀)
        if (this._isClaimedByOther(spot, myId)) return;
        const d = Math.hypot(spot.x - refX, spot.z - refZ);
        if (d < 0.7 || d > 1.5) return;
        let free = true;
        this.objects.forEach((o2) => {
          if (o2 === obj || !o2.routine) return;
          if (Math.hypot(spot.x - o2.routine.x, spot.z - o2.routine.z) < 0.62) free = false;
        });
        if (!free) return;
        if (d < bestD) { bestD = d; best = spot; }
      });
    });
    return best;
  }

  /* 비어 있는 산책 자리 고르기
   * - 다른 비서가 예약했거나 바로 옆(0.62m)에 서 있는 자리는 제외
   * - 캐릭터마다 다른 취향 가중치 × 동료와 멀어지는 정도(분산) 로 점수를 매김
   * - 가끔은 동료 곁(0.7~1.5m)의 '다른' 자리로 걸어가 이야기를 나눔 */
  _pickSpot(obj) {
    const r = obj.routine;
    const myId = String(obj.assistant.id);
    const blocked = r.blockedSpots || [];
    const lastKey = r.lastSpot ? r.lastSpot.key : null;
    // 그 자리에 몸이 부딪히지 않는지, 다른 비서와 얼마나 떨어져 있는지
    const clearance = (spot) => {
      if (blocked.indexOf(spot) >= 0) return -1;
      if (this._isClaimedByOther(spot, myId)) return -1;
      let nearest = 99;
      let free = true;
      this.objects.forEach((other) => {
        if (other === obj || !other.routine) return;
        const d = Math.hypot(spot.x - other.routine.x, spot.z - other.routine.z);
        // 이야기 중인 동료 곁은 조금 더 띄워 앉음 (네 명이 한곳에 몰리지 않게)
        const limit = other.routine.mode === 'chat' ? 1.2 : 0.62;
        if (d < limit) free = false;
        if (d < nearest) nearest = d;
      });
      return free ? nearest : -1;
    };
    // 오래 이야기하지 못했으면 동료 곁의 다른 자리로 (도착하면 마주 보고 대화)
    if (r.chatCooldown <= 0 && r.rng() < 0.75) {
      const chatSpot = this._chatSpot(obj);
      if (chatSpot) return chatSpot;
    }
    // 마주 보는 카페 짝자리에 동료가 앉아 있으면 같이 티타임하러 감
    const teaSpots = ROAM_SPOTS.filter((s) => s.id === 'cafe' && s.pair
      && this._cafePartnerWaiting(s.pair, obj)
      && !this._isClaimedByOther(s, myId)
      && clearance(s) >= 0);
    if ((r.cafeCooldown || 0) <= 0 && teaSpots.length && (r.idCounts.cafe || 0) < 14 && r.rng() < 0.85) return teaSpots[0];
    const scored = [];
    ROAM_SPOTS.forEach((spot) => {
      if (spot.key === lastKey) return;
      if (spot.id === 'cafe' && (r.cafeCooldown || 0) > 0) return;   // 방금 티타임 자리로 못 갔으면 잠시 쉼
      const near = clearance(spot);
      if (near < 0) return;
      const bias = (r.bias && r.bias[spot.id]) || 1;
      const spread = 0.55 + Math.min(1.45, near / 2.0);
      // 아직 가 보지 않은 종류의 자리·오래 못 간 자리를 조금 더 선호 (한 곳만 계속 가지 않게)
      const seen = r.idCounts ? (r.idCounts[spot.id] || 0) : 0;
      const fresh = 1 / (1 + seen * 0.7);
      // 카페는 마주 보는 짝자리에 동료가 앉아 있으면 같이 티타임하러 감
      let cafeBonus = 1;
      if (spot.id === 'cafe' && spot.pair && this._cafePartnerWaiting(spot.pair, obj)) cafeBonus = 5.0;
      scored.push({ spot, score: bias * spread * fresh * cafeBonus * (0.7 + r.rng() * 0.6) });
    });
    if (!scored.length) return null;
    scored.sort((a, b) => b.score - a.score);
    // 늘 같은 1등만 고르지 않도록 상위 3곳 중 무작위
    const top = scored.slice(0, Math.min(3, scored.length));
    return top[Math.min(top.length - 1, Math.floor(r.rng() * top.length))].spot;
  }

  /* 마주 보는 카페 짝자리에 이미 동료가 앉아 있는지 */
  _cafePartnerWaiting(key, obj) {
    let found = false;
    this.objects.forEach((other) => {
      if (found || other === obj || !other.routine) return;
      const o = other.routine;
      if (o.mode === 'cafe' && o.spot && o.spot.key === key) found = true;
    });
    return found;
  }

  /* 일이 있는 비서 (진행 중·검토 대기 / working·review)인지 */
  _isBusy(obj) {    const status = obj && obj.status;
    return status === '진행 중' || status === '검토 대기' || status === 'working' || status === 'review';
  }

  /* 휴게실 침대 점유 해제 */
  _releaseBed(obj) {
    const r = obj && obj.routine;
    if (!r) return;
    const index = r.bedIndex;
    if (index === null || index === undefined) return;
    if (this._beds[index]) this._beds[index].occupant = null;
    r.bedIndex = null;
  }

  /* 빈 침대 하나를 차지 (이미 누가 누웠거나 가는 중이면 null) */
  _claimBed(obj) {
    if (!this._beds || !this._beds.length) return null;
    for (let i = 0; i < this._beds.length; i += 1) {
      const bed = this._beds[i];
      if (!bed.occupant) {
        bed.occupant = String(obj.assistant && obj.assistant.id ? obj.assistant.id : 'a');
        obj.routine.bedIndex = i;
        return bed;
      }
    }
    return null;
  }

  /* 소장실 보고: 일이 없고 주기가 됐으며, 소장님이 의자에 앉아 계실 때만 */
  _canReport(obj) {
    const r = obj.routine;
    if (!r || this._isBusy(obj)) return false;
    if (this.focus && this.focus.active) return false;
    if (r.reportCooldown > 0) return false;
    // 소장님이 밖에 나가 있거나 걸어가는 중이면 보고 출발 금지 (빈 의자에 보고하지 않도록)
    if (!this._directorSeated()) return false;
    return r.mode === 'desk' || r.mode === 'idle' || r.mode === 'coffee' || r.mode === 'lounge' || r.mode === 'tea' || r.mode === 'window' || r.mode === 'cafe';
  }

  _goReport(obj) {
    const r = obj.routine;
    const myId = String(obj.assistant.id);
    // 다른 비서가 서 있거나 가고 있는 보고 자리는 피함 — 둘 다 차 있으면 잠시 뒤 다시
    const free = REPORT_SPOTS.filter((spot) => !this._isClaimedByOther(spot, myId));
    if (!free.length) {
      r.reportCooldown = 6 + r.rng() * 6;
      this._waitInPlace(obj);
      return;
    }
    const spot = free[Math.floor(r.rng() * free.length)] || free[0];
    r.reportLabel = REPORT_LINES[Math.floor(r.rng() * REPORT_LINES.length)] || REPORT_LINES[0];
    if (!this._beginWalk(obj, spot, 'report')) {
      r.reportCooldown = 5 + r.rng() * 6;   // 자리가 나면 곷 다시
      this._waitInPlace(obj);
      return;
    }
    r.reportCooldown = 105 + r.rng() * 85;
  }

  /* 교대 취침: 일 없는 비서(대기·완료)만, 빈 자리가 있을 때만 */
  _canSleep(obj) {
    const r = obj.routine;
    if (!r || this._isBusy(obj)) return false;
    if (this.focus && this.focus.active) return false;
    if (r.sleepCooldown > 0) return false;
    return r.mode === 'desk' || r.mode === 'idle' || r.mode === 'coffee' || r.mode === 'lounge'
      || r.mode === 'tea' || r.mode === 'window' || r.mode === 'aisle' || r.mode === 'quiet' || r.mode === 'cafe';
  }

  _goSleep(obj, bed) {
    const r = obj.routine;
    r.sleepCooldown = 95 + r.rng() * 105;
    if (!this._beginWalk(obj, { key: 'rest-bed', id: 'rest', x: bed.approach.x, z: bed.approach.z, yaw: bed.yaw, wait: [1, 1] }, 'sleep')) {
      this._releaseBed(obj);
      this._waitInPlace(obj);
    }
  }

  _startSleep(obj) {
    const r = obj.routine;
    let bed = r.bedIndex !== null && r.bedIndex !== undefined ? this._beds[r.bedIndex] : null;
    const owner = bed && bed.occupant ? String(bed.occupant) : null;
    const mine = String(obj.assistant && obj.assistant.id ? obj.assistant.id : 'a');
    if (!bed || (owner && owner !== mine)) {
      // 가는 사이에 자리가 바뀌었으면 다시 빈 자리를 찾음
      this._releaseBed(obj);
      bed = this._claimBed(obj);
      if (!bed) {
        r.mode = 'idle';
        r.timer = 2 + r.rng() * 3;
        r.spot = null;
        r.next = 'idle';
        return;
      }
    }
    bed.occupant = mine;
    r.mode = 'sleep';
    r.next = 'sleep';
    r.spot = null;
    r.partner = null;
    r.cafeSeat = null;
    r.x = bed.sleepX;
    r.z = bed.sleepZ;
    r.yaw = bed.yaw;
    r.targetYaw = bed.yaw;
    r.path = [{ x: r.x, z: r.z }];
    r.pathIndex = 0;
    r.target = { x: r.x, z: r.z };
    r.timer = 14 + r.rng() * 18;
    this._applyCharacterTransform(obj);
  }

  /* 스스로 일어나 책상으로 (규칙에 따라 중간에 새 업무가 오면 _beginReturn 사용) */
  _wakeUp(obj) {
    const r = obj.routine;
    this._releaseBed(obj);
    r.sleepCooldown = 70 + r.rng() * 80;
    if (!this._beginWalk(obj, this._deskSpot(obj), 'desk')) this._waitInPlace(obj);
  }

  _decideRoutine(obj) {
    const r = obj.routine;
    // 자던 중이면 일어나 책상으로
    if (r.mode === 'sleep') {
      this._wakeUp(obj);
      return;
    }
    // 보고를 마쳤으면 책상으로 돌아감
    if (r.mode === 'report') {
      if (!this._beginWalk(obj, this._deskSpot(obj), 'desk')) this._waitInPlace(obj);
      return;
    }
    // 주기적인 소장실 보고
    if (this._canReport(obj)) {
      this._goReport(obj);
      return;
    }
    // 일이 없으면 휴게실 빈 자리로
    if (this._canSleep(obj)) {
      const bed = this._claimBed(obj);
      if (bed) {
        this._goSleep(obj, bed);
        return;
      }
    }
    const roll = r.rng();
    // 가끔은 책상 대신 동료 곁으로 걸어가 이야기를 나눔 (단, 너무 자주 쫓아다니지 않게)
    if (r.chatCooldown <= 0 && (r.chatSeekCooldown || 0) <= 0) {
      const chatSpot = this._chatSpot(obj);
      if (chatSpot && this._beginWalk(obj, chatSpot, chatSpot.id)) {
        r.chatSeekCooldown = 40 + r.rng() * 25;
        return;
      }
    }
    if (r.mode === 'desk') {
      this._startRoam(obj);
      return;
    }
    if (roll < 0.42) {
      if (!this._beginWalk(obj, this._deskSpot(obj), 'desk')) this._waitInPlace(obj);
      return;
    }
    this._startRoam(obj);
  }

  _arrive(obj) {
    const r = obj.routine;
    // ── 엄격 검증: 목적지 좌표에서 벗어난 채로 티타임·보고를 시작하지 않음 ──
    if (r.spot && (r.spot.id === 'cafe' || r.spot.id === 'report') && !this._atGoal(obj)) {
      this._failErrand(obj);
      return;
    }
    r.x = r.target.x;
    r.z = r.target.z;
    if (r.next === 'sleep') {
      this._startSleep(obj);
      return;
    }
    if (r.next === 'desk' || !r.spot) {
      r.mode = 'desk';
      r.next = 'desk';
      r.spot = null;
      r.targetYaw = 0;
      r.timer = 9 + r.rng() * 9;
    } else {
      r.mode = r.spot.id;
      r.targetYaw = r.spot.yaw;
      r.timer = r.spot.wait[0] + r.rng() * (r.spot.wait[1] - r.spot.wait[0]);
      // 보고 자리는 산책 자리로 기억하지 않음 (다음 산책은 다른 곳으로)
      if (r.spot.id !== 'report' && !r.spot.dynamic) {
        r.lastSpot = r.spot;
        r.idCounts = r.idCounts || {};
        r.idCounts[r.spot.id] = (r.idCounts[r.spot.id] || 0) + 1;
      }
    }
    r.stallCount = 0;
    r.blockWait = 0;
    r.progressTime = 0;
    r.progressAcc = 0;
    r.blockedSpots = null;
    this._applyCharacterTransform(obj);
  }

  /* ── 사람끼리 겹치지 않게: 공용 도우미 ─────────────────────
   * 캐릭터(비서 전원 + 소장)를 한 목록으로 다룹니다. */

  _otherPeople(obj) {
    const list = [];
    this.objects.forEach((other) => {
      if (other === obj || !other.routine) return;
      const o = other.routine;
      list.push({ x: o.x, z: o.z, id: String(other.assistant.id), moving: o.mode === 'walk' || o.mode === 'return' });
    });
    const d = this.director && this.director.routine;
    if (d) list.push({ x: d.x, z: d.z, id: '000', moving: d.mode === 'walk' || d.mode === 'exit' });
    return list;
  }

  /* 이 자리로 한 걸음 옮겨도 다른 사람 몸과 부딪지 않는지
   * · 서 있는 사람과는 0.52m, 걸어오는 사람과는 0.64m 를 비워 둡니다
   *   (두 사람이 동시에 다가와도 0.52m 아래로 좁혀지지 않게) */
  _gapOk(obj, x, z, min) {
    const base = min || 0.52;
    let ok = true;
    this._otherPeople(obj).forEach((other) => {
      if (!ok) return;
      const need = other.moving ? Math.max(base, 0.58) : base;
      if (Math.hypot(other.x - x, other.z - z) < need) ok = false;
    });
    return ok;
  }

  /* 다른 사람 바로 옆에 서 있으면 조금 떨어진 빈 자리로 물러섬 (제자리 대기용) */
  _stepAway(obj) {
    const r = obj.routine;
    let nxPerson = null;
    let nd = Infinity;
    this._otherPeople(obj).forEach((o) => {
      const d = Math.hypot(o.x - r.x, o.z - r.z);
      if (d < nd) { nd = d; nxPerson = o; }
    });
    if (!nxPerson || nd >= 0.72) return;
    const ux = (r.x - nxPerson.x) / (nd || 1);
    const uz = (r.z - nxPerson.z) / (nd || 1);
    const need = 0.72 - nd;
    const amounts = [need, need * 1.6, 0.35];
    const angles = [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5];
    for (let a = 0; a < amounts.length; a += 1) {
      for (let i = 0; i < angles.length; i += 1) {
        const c = Math.cos(angles[i]);
        const s = Math.sin(angles[i]);
        const dx = ux * c - uz * s;
        const dz = ux * s + uz * c;
        const tx = r.x + dx * amounts[a];
        const tz = r.z + dz * amounts[a];
        if (!this._standOk(obj, tx, tz)) continue;
        if (!this._gapOk(obj, tx, tz, 0.68)) continue;
        r.x = tx;
        r.z = tz;
        this._applyCharacterTransform(obj);
        return;
      }
    }
  }

  /* 캐릭터가 그 자리에 설 수 있는지 (비서: 벽·가구, 소장: 벽·가구 + 자기 의자) */
  _agentCanStand(agent, x, z) {
    if (agent.director) return this._directorCanStand(x, z);
    return this._standOk(agent.obj, x, z);
  }

  /* 밀어내기·비켜서기에 쓰는 엄격한 자리 검사 — 벽·파티션은 절대 침범 금지.
   * (자기 책상·카페 의자 같은 '앉는 자리'만 가구 예외 */
  _standOk(obj, x, z) {
    const rad = BODY_RADIUS;
    const r2 = rad * rad;
    if (x < ROOM_BOUNDS.minX + rad || x > ROOM_BOUNDS.maxX - rad
      || z < ROOM_BOUNDS.minZ + rad || z > ROOM_BOUNDS.maxZ - 0.02) return false;
    const seat = obj && obj.routine ? this._seatWorld(obj) : null;
    const cs = obj && obj.routine ? obj.routine.cafeSeat : null;
    const rects = this._solidRects();
    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (rect.kind !== 'wall') {
        if (rect.owner && rect.owner === obj) continue;
        if (rect.kind === 'cafeChair' && cs && rect.seatKey === cs.key) continue;
        if (seat) {
          const sx = x - seat.x;
          const sz = z - seat.z;
          if (sx * sx + sz * sz < 0.3025) continue;
        }
      } else if (seat) {
        // 벽은 항상 검사 (좌석 주머니로도 벽을 넘지 못함)
      }
      const dx = x < rect.x1 ? rect.x1 - x : (x > rect.x2 ? x - rect.x2 : 0);
      if (dx * dx >= r2) continue;
      const dz = z < rect.z1 ? rect.z1 - z : (z > rect.z2 ? z - rect.z2 : 0);
      if (dx * dx + dz * dz < r2) return false;
    }
    return true;
  }

  _directorCanStand(x, z) {
    if (this._hitsWall(x, z)) return false;
    if (x < ROOM_BOUNDS.minX + BODY_RADIUS || x > ROOM_BOUNDS.maxX - BODY_RADIUS
      || z < ROOM_BOUNDS.minZ + BODY_RADIUS || z > ROOM_BOUNDS.maxZ - BODY_RADIUS) return false;
    const ds = DIRECTOR_SPOTS.desk;
    if (Math.hypot(x - ds.x, z - ds.z) < 0.55) return true;   // 자기 의자 자리
    const rects = this._solidRects();
    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (rect.kind === 'wall') continue;
      const dx = x < rect.x1 ? rect.x1 - x : (x > rect.x2 ? x - rect.x2 : 0);
      const dz = z < rect.z1 ? rect.z1 - z : (z > rect.z2 ? z - rect.z2 : 0);
      if (dx * dx + dz * dz < BODY_RADIUS * BODY_RADIUS) return false;
    }
    return true;
  }

  /* 매 프레임 위치 적용 뒤 — 0.42m 안으로 실제로 겹쳤을 때만 아주 작게 떼어 놓습니다.
   *  · 예전처럼 매 프레임 힘으로 밀어내지 않으므로 제자리에서 밀고 굳거나 진동하지 않습니다.
   *  · 앉아 있는 사람(책상·카페 의자·보고 자리·침대)은 절대 밀지 않습니다.
   *  · 한 번에 최대 0.05m 씩만, 벽·가구를 침범하지 않는 자리로만 옮깁니다. */
  _resolveOverlaps() {
    const agents = [];
    this.objects.forEach((obj) => {
      if (!obj.routine) return;
      agents.push({ obj, r: obj.routine, id: String(obj.assistant.id), director: false });
    });
    const director = this.director && this.director.routine ? this.director : null;
    if (director) agents.push({ obj: director, r: director.routine, id: '000', director: true });

    const MIN_GAP = 0.52;
    const TARGET_GAP = 0.56;
    const isAnchored = (a) => a.r.mode === 'desk' || a.r.mode === 'cafe'
      || a.r.mode === 'report' || a.r.mode === 'sleep';

    // 한 쌍을 떼어 놓으면 다른 쌍이 가까워질 수 있어 세 번까지 다듬습니다
    for (let pass = 0; pass < 3; pass += 1) {
      let acted = false;
      for (let i = 0; i < agents.length; i += 1) {
      for (let j = i + 1; j < agents.length; j += 1) {
        const a = agents[i];
        const b = agents[j];
        let dx = b.r.x - a.r.x;
        let dz = b.r.z - a.r.z;
        let dist = Math.hypot(dx, dz);
        if (dist >= MIN_GAP) continue;
        if (isAnchored(a) && isAnchored(b)) continue;
        if (dist < 1e-4) {
          const ang = ((i * 7 + j * 13) % 8) * (Math.PI / 4) + 0.4;
          dx = Math.cos(ang);
          dz = Math.sin(ang);
        } else {
          dx /= dist;
          dz /= dist;
        }
        const need = Math.min(0.2, TARGET_GAP - dist + 0.01);
        // 밀리는 쪽(움직이는 사람)이 먼저 비켜서고, 안 되면 반대쪽이 비켜섬
        let first;
        let second;
        if (a.director) { first = b; second = a; }
        else if (b.director) { first = a; second = b; }
        else if (isAnchored(a)) { first = b; second = a; }
        else if (isAnchored(b)) { first = a; second = b; }
        else if (a.id > b.id) { first = a; second = b; }
        else { first = b; second = a; }
        const other = (agent) => (agent === a ? b : a);
        const tryPush = (agent, awayX, awayZ, amount) => {
          const angles = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8];
          const base = Math.hypot(awayX, awayZ) || 1;
          let bestRes = null;
          for (let k = 0; k < angles.length; k += 1) {
            const c = Math.cos(angles[k]);
            const sn = Math.sin(angles[k]);
            const ux = (awayX * c - awayZ * sn) / base;
            const uz = (awayX * sn + awayZ * c) / base;
            for (let m = 0; m < 2; m += 1) {
              const amt = amount * (m ? 1.6 : 1);
              const nx = agent.r.x + ux * amt;
              const nz = agent.r.z + uz * amt;
              if (!this._agentCanStand(agent, nx, nz)) continue;
              const o = other(agent);
              const gap = Math.hypot(nx - o.r.x, nz - o.r.z);
              if (gap >= MIN_GAP - 0.005) {
                agent.r.x = nx;
                agent.r.z = nz;
                agent.moved = true;
                return true;
              }
              if (!bestRes || gap > bestRes.gap) bestRes = { gap, x: nx, z: nz };
            }
          }
          if (bestRes) {
            agent.r.x = bestRes.x;
            agent.r.z = bestRes.z;
            agent.moved = true;
          }
          return false;
        };
        const firstSign = first === a ? -1 : 1;
        if (tryPush(first, dx * firstSign, dz * firstSign, need)) { acted = true; continue; }
        const gapNow = () => Math.hypot(b.r.x - a.r.x, b.r.z - a.r.z);
        if (gapNow() >= MIN_GAP - 0.005) continue;
        const secondSign = second === a ? -1 : 1;
        if (tryPush(second, dx * secondSign, dz * secondSign, need)) acted = true;
      }
      }
      if (!acted) break;
    }
    agents.forEach((agent) => {
      if (!agent.moved) return;
      agent.moved = false;
      if (agent.director) {
        const ch = agent.obj.character;
        if (ch) {
          ch.root.position.x = agent.r.x;
          ch.root.position.z = agent.r.z;
        }
      } else {
        this._applyCharacterTransform(agent.obj);
      }
    });
  }

  /* 앞쪽(dist 안)에 있는 사람 중 가장 가까운 한 명 — 양보 판단용 */
  _personAhead(obj, dirX, dirZ, dist) {
    const r = obj.routine;
    let best = null;
    this._otherPeople(obj).forEach((other) => {
      const ox = other.x - r.x;
      const oz = other.z - r.z;
      const d = Math.hypot(ox, oz);
      if (d > (dist || 0.8) || d < 1e-4) return;
      const ahead = (ox * dirX + oz * dirZ) / d;
      if (ahead < 0.55) return;                       // 정면 ±약 55도 안쪽만
      if (best && d >= best.d) return;
      best = { d, ox, oz, id: other.id, moving: other.moving };
    });
    return best;
  }

  /* 지금 가려는 최종 목적지 (중간 경유지가 아니라 진짜 목적지) */
  _spotGoal(obj) {
    const r = obj.routine;
    if (r.spot && r.spot.id === 'cafe') return { x: r.spot.x, z: r.spot.z, tol: 0.22, kind: 'cafe' };
    if (r.spot && r.spot.id === 'report') return { x: r.spot.x, z: r.spot.z, tol: 0.35, kind: 'report' };
    if (r.spot && r.spot.id === 'rest') return { x: r.spot.x, z: r.spot.z, tol: 0.3, kind: 'rest' };
    if (r.next === 'desk' || !r.spot) {
      const seat = this._seatWorld(obj);
      return { x: seat.x, z: seat.z, tol: 0.3, kind: 'desk' };
    }
    return { x: r.spot.x, z: r.spot.z, tol: 0.4, kind: 'spot' };
  }

  /* 소장실 내부인지 (보고는 반드시 이 안에서만) */
  _inDirectorOffice(x, z) {
    return x >= 5.05 && z <= 1.35 && x <= DIRECTOR.maxX - 0.08 && z >= DIRECTOR.minZ + 0.02;
  }

  /* 카페 의자 스팟 0.25m 안인지 (티타임은 반드시 의자에서만) */
  _nearCafeChair(x, z, tol) {
    const limit = tol || 0.25;
    for (let i = 0; i < CAFE_CHAIRS.length; i += 1) {
      const chair = CAFE_CHAIRS[i];
      if (Math.hypot(x - chair.x, z - chair.z) <= limit) return true;
    }
    return false;
  }

  /* 진짜 목적지에 도착했는지 (티타임·보고는 좌표를 엄격하게 확인) */
  _atGoal(obj) {
    const r = obj.routine;
    const g = this._spotGoal(obj);
    if (Math.hypot(r.x - g.x, r.z - g.z) > g.tol) return false;
    if (g.kind === 'cafe' && !this._nearCafeChair(r.x, r.z, 0.25)) return false;
    if (g.kind === 'report' && !this._inDirectorOffice(r.x, r.z)) return false;
    return true;
  }

  /* 경로를 최종 목적지 기준으로 다시 찾기 */
  _replan(obj) {
    const r = obj.routine;
    const g = this._spotGoal(obj);
    const path = this._findPath({ x: r.x, z: r.z }, { x: g.x, z: g.z }, obj);
    if (!path || !path.length) return false;
    r.path = path;
    r.pathIndex = 0;
    r.target = r.path[0];
    r.stuck = 0;
    return true;
  }

  /* 경로 끝에 닿았지만 목적지가 아닐 때 — 남은 틈을 메우거나 다시 길을 찾음 */
  _recloseGap(obj) {
    const r = obj.routine;
    const g = this._spotGoal(obj);
    const d = Math.hypot(r.x - g.x, r.z - g.z);
    if (d <= 0.45 && this._isFreeFor(obj, g.x, g.z)) {
      r.path = [{ x: g.x, z: g.z }];
      r.pathIndex = 0;
      r.target = r.path[0];
      return true;
    }
    return this._replan(obj);
  }

  /* 오른쪽 → 왼쪽 → 뒤쪽 순서로 반걸음 비켜설 자리를 찾습니다 */
  _stepAside(obj) {
    const r = obj.routine;
    const to = (r.path && r.path[r.pathIndex]) || r.target || { x: r.x, z: r.z - 1 };
    let dx = to.x - r.x;
    let dz = to.z - r.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-3) { dx = 0; dz = 1; } else { dx /= d; dz /= d; }
    const dirs = [[-dz, dx], [dz, -dx], [-dx, -dz]];
    const amounts = [0.26, 0.4, 0.18];
    for (let a = 0; a < amounts.length; a += 1) {
      for (let i = 0; i < dirs.length; i += 1) {
        const nx = r.x + dirs[i][0] * amounts[a];
        const nz = r.z + dirs[i][1] * amounts[a];
        if (!this._isFreeFor(obj, nx, nz)) continue;
        if (!this._gapOk(obj, nx, nz, 0.52)) continue;
        r.x = nx;
        r.z = nz;
        this._applyCharacterTransform(obj);
        return true;
      }
    }
    return false;
  }

  /* 일을 접고 책상으로 복귀 (보고·티타임은 여기로 실패 처리) */
  _failErrand(obj) {
    const r = obj.routine;
    const kind = r.spot ? r.spot.id : (r.next || '');
    // 가지 못한 자리는 잠시 잊어 버리고 다른 곳으로 (같은 자리로 계속 몰리지 않게)
    if (r.spot && r.spot.key) {
      r.blockedSpots = r.blockedSpots || [];
      if (r.blockedSpots.indexOf(r.spot) < 0) r.blockedSpots.push(r.spot);
      if (r.blockedSpots.length > 6) r.blockedSpots.shift();
    }
    this._releaseBed(obj);
    this._releaseSpot(obj);
    r.spot = null;
    r.partner = null;
    r.cafeSeat = null;
    r.yieldTime = 0;
    r.yieldTries = 0;
    r.stallCount = 0;
    r.blockWait = 0;
    r.progressTime = 0;
    r.progressAcc = 0;
    r.stuck = 0;
    if (kind === 'report') r.reportCooldown = Math.max(r.reportCooldown || 0, 25 + r.rng() * 25);
    if (kind === 'cafe') r.cafeCooldown = Math.max(r.cafeCooldown || 0, 20 + r.rng() * 20);
    // 지시 모드(카페 티타임·휴식) 중에는 책상으로 돌아가지 않고 잠시 뒤 다시 시도합니다
    const dirMode = this.focus && this.focus.active ? this.focus.mode : null;
    if (dirMode === 'cafe' || dirMode === 'rest') {
      r.mode = 'idle';
      r.next = 'idle';
      r.path = [{ x: r.x, z: r.z }];
      r.pathIndex = 0;
      r.target = { x: r.x, z: r.z };
      r.timer = 1.2 + r.rng() * 1.2;
      r.directiveWait = 0.8 + r.rng();
      return;
    }
    this._beginReturn(obj);
  }

  /* 걷기 — 경로 점을 따라가되 벽·가구를 침범하지 않는지 검사합니다.
   * 사람이 앞을 막으면
   *   1) 우선순위가 낮은 쪽이 0.45초 멈춰 섬 (제자리에서 밀지 않음)
   *   2) 그래도 막혀 있으면 그 사람을 피해 우회 경로를 다시 찾음
   *   3) 우회 길도 없으면 오른쪽으로 반걸음 비켜섬
   *   4) 1.2초 넘게 걷는데 자리만 바뀌지 않으면 다시 길을 찾고, 그래도 안 되면
   *      이번 일을 접고 책상으로 복귀합니다 (제자리에 굳는 일 없음) */
  _moveToward(obj, dt) {
    const r = obj.routine;
    const target = r.path[r.pathIndex] || r.target;
    r.target = target;
    const dx = target.x - r.x;
    const dz = target.z - r.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.06) {
      if (r.pathIndex < r.path.length - 1) {
        r.pathIndex += 1;
        return;
      }
      // 경로 끝 — 진짜 목적지인지 확인 (중간에서 경로가 끊긴 경우와 구분)
      if (!this._atGoal(obj)) {
        if (!this._recloseGap(obj)) this._failErrand(obj);
        return;
      }
      this._arrive(obj);
      return;
    }

    let dirX = dx / dist;
    let dirZ = dz / dist;
    const speed = r.mode === 'return' ? RETURN_SPEED : WALK_SPEED;
    let step = Math.min(dist, speed * dt);

    // ── 앞을 막는 사람 처리: 우선순위가 낮은 쪽만 양보 ──
    const ahead = this._personAhead(obj, dirX, dirZ, 0.8);
    if (ahead) {
      const myId = String(obj.assistant.id);
      const iYield = myId > ahead.id;              // 소장('000')이 항상 가장 높음
      if (iYield) {
        r.yieldTime = (r.yieldTime || 0) + dt;
        if (r.yieldTime < 0.45) {
          r.targetYaw = Math.atan2(ahead.ox, ahead.oz);
          return;                                   // 잠깐 멈춰 서서 길을 비켜 줌
        }
        r.yieldTime = 0;
        r.yieldTries = (r.yieldTries || 0) + 1;
        if (r.yieldTries <= 3) {
          if (this._stepAside(obj)) return;
          if (this._replan(obj)) return;
          return;
        }
        this._failErrand(obj);                      // 여러 번 비켜도 안 되면 이번 일은 접음
        return;
      }
      if (ahead.d < 0.55) step *= 0.55;             // 우선순위가 높은 쪽은 살짝 늦추며 지나감
    } else {
      r.yieldTime = 0;
      r.yieldTries = 0;
    }

    // 스칠 때 아주 약하게 상대 반대쪽으로 흐르게 (진동 없이 한 방향으로만)
    if (r.mode === 'walk' && !ahead) {
      const near = this._personAhead(obj, dirX, dirZ, 1.05);
      if (near && near.d < 0.95) {
        const cross = dirX * near.oz - dirZ * near.ox;   // >0 이면 상대가 내 오른쪽
        const side = cross > 0 ? -1 : 1;
        const ax = -dirZ * side;
        const az = dirX * side;
        dirX = dirX * 0.94 + ax * 0.3;
        dirZ = dirZ * 0.94 + az * 0.3;
        const len = Math.hypot(dirX, dirZ) || 1;
        dirX /= len;
        dirZ /= len;
      }
    }

    const hereOk = this._isFreeFor(obj, r.x, r.z);
    const nx = r.x + dirX * step;
    const nz = r.z + dirZ * step;
    let moved = 0;
    if ((!hereOk || this._isFreeFor(obj, nx, nz)) && this._gapOk(obj, nx, nz, 0.52)) {
      moved = Math.hypot(nx - r.x, nz - r.z);
      r.x = nx;
      r.z = nz;
    } else if ((!hereOk || this._isFreeFor(obj, nx, r.z)) && this._gapOk(obj, nx, r.z, 0.52)) {
      moved = Math.abs(nx - r.x);
      r.x = nx;
    } else if ((!hereOk || this._isFreeFor(obj, r.x, nz)) && this._gapOk(obj, r.x, nz, 0.52)) {
      moved = Math.abs(nz - r.z);
      r.z = nz;
    } else {
      // 그 자리로는 못 감 — 지나가는 사람이 비켜 갈 시간을 0.6초 주고,
      // 그래도 막혀 있으면 비켜서거나 길을 다시 찾음
      r.blockWait = (r.blockWait || 0) + dt;
      if (r.blockWait < 0.6) {
        r.targetYaw = Math.atan2(dirX, dirZ);
        return;
      }
      r.blockWait = 0;
      r.stallCount = (r.stallCount || 0) + 1;
      if (r.stallCount <= 5) {
        if (!this._stepAside(obj)) this._replan(obj);
      } else {
        this._failErrand(obj);
      }
      return;
    }
    r.blockWait = 0;

    r.walkPhase += step * 4.6;
    r.targetYaw = Math.atan2(dirX, dirZ);
    if (r.mode === 'return') {
      r.returnTime += dt;
      if (r.returnTime > 8) {
        this._failErrand(obj);
        return;
      }
    }
    // 1.2초 동안 8cm 도 못 움직였으면 '제자리 굳음'으로 보고 다시 길을 찾음
    r.progressTime = (r.progressTime || 0) + dt;
    r.progressAcc = (r.progressAcc || 0) + moved;
    if (r.progressTime >= 1.2) {
      const movedInWindow = r.progressAcc;
      r.progressTime = 0;
      r.progressAcc = 0;
      if (movedInWindow < 0.08) {
        r.stallCount = (r.stallCount || 0) + 1;
        if (r.stallCount <= 4) {
          if (!this._stepAside(obj)) this._replan(obj);
        } else {
          this._failErrand(obj);
        }
      } else if (movedInWindow > 0.2) {
        r.stallCount = 0;
      }
    }
  }

  _startChat(idA, a, idB, b) {
    const ra = a.routine;
    const rb = b.routine;
    const dx = rb.x - ra.x;
    const dz = rb.z - ra.z;
    ra.mode = 'chat';
    rb.mode = 'chat';
    ra.partner = idB;
    rb.partner = idA;
    ra.spot = null;
    rb.spot = null;
    ra.targetYaw = Math.atan2(dx, dz);
    rb.targetYaw = Math.atan2(-dx, -dz);
    ra.timer = 6 + ra.rng() * 3;
    rb.timer = ra.timer + 0.8 + rb.rng() * 1.4;
  }

  _endChat(obj) {
    const r = obj.routine;
    r.mode = 'idle';
    r.partner = null;
    r.chatCooldown = 16 + r.rng() * 10;
    r.timer = 1 + r.rng() * 2;
    r.targetYaw = r.yaw;
  }

  /* 서로 가까이 선 두 비서가 마주 보며 대화를 시작 */
  _updateChats() {
    if (this.focus && this.focus.active) return;
    const standing = [];
    this.objects.forEach((obj, id) => {
      const r = obj.routine;
      if (!r) return;
      if (r.mode === 'coffee' || r.mode === 'lounge' || r.mode === 'tea' || r.mode === 'window'
        || r.mode === 'aisle' || r.mode === 'quiet') {
        // 좁은 통로 안에서는 이야기를 시작하지 않음 (길을 막지 않게)
        if (this._inNarrowZone(r.x, r.z)) return;
        if (r.chatCooldown <= 0 && r.timer > 0.6) standing.push({ id, obj });
      }
    });
    for (let i = 0; i < standing.length; i += 1) {
      for (let j = i + 1; j < standing.length; j += 1) {
        const a = standing[i].obj.routine;
        const b = standing[j].obj.routine;
        if (a.mode === 'chat' || b.mode === 'chat') continue;
        const distance = Math.hypot(b.x - a.x, b.z - a.z);
        if (distance > 1.75 || distance < 0.62) continue;
        // 지나가는 사람이 바로 옆(0.75m)에 있으면 대화를 시작하지 않음 (길을 막지 않게)
        let tooClose = false;
        this.objects.forEach((o3) => {
          if (tooClose || !o3.routine || o3 === standing[i].obj || o3 === standing[j].obj) return;
          // 서 있는 사람 곁에서 또 대화를 시작하면 네 명이 한곳에 몰리므로 1.5m 띄움
          const limit = (o3.routine.mode === 'walk' || o3.routine.mode === 'return') ? 0.75 : 1.5;
          if (Math.hypot(o3.routine.x - a.x, o3.routine.z - a.z) < limit) tooClose = true;
          if (Math.hypot(o3.routine.x - b.x, o3.routine.z - b.z) < limit) tooClose = true;
        });
        const dr = this.director && this.director.routine;
        if (dr && (Math.hypot(dr.x - a.x, dr.z - a.z) < 1.2 || Math.hypot(dr.x - b.x, dr.z - b.z) < 1.2)) tooClose = true;
        if (tooClose) continue;
        this._startChat(standing[i].id, standing[i].obj, standing[j].id, standing[j].obj);
        return;
      }
    }
  }

  _updateRoutine(obj, dt) {
    const r = obj.routine;
    if (!r) return;
    r.chatCooldown = Math.max(0, r.chatCooldown - dt);
    r.chatSeekCooldown = Math.max(0, (r.chatSeekCooldown || 0) - dt);
    r.reportCooldown = Math.max(0, (r.reportCooldown || 0) - dt);
    r.sleepCooldown = Math.max(0, (r.sleepCooldown || 0) - dt);
    r.cafeCooldown = Math.max(0, (r.cafeCooldown || 0) - dt);

    // ── 소장님 지시 모드 (💼 집중 근무 · ☕ 카페 티타임 · 🛋️ 휴식) ──
    // 지시가 내려지면 일반 산책·탕비실·휴게실 취침을 멈추고 지시대로 움직입니다.
    const focusOn = !!(this.focus && this.focus.active && this.focus.mode);
    const locked = this._isBusy(obj) || focusOn;
    r.focus = focusOn;
    if (focusOn) {
      this._updateDirectiveMode(obj, dt);
      r.yaw = this._towardAngle(r.yaw, r.targetYaw, dt * 8);
      this._applyCharacterTransform(obj);
      return;
    }

    // 동료가 곧 내 옆으로 오고 있으면 조금 더 기다려 줌 (마주 보고 이야기하도록)
    //  — 멀리서 오는 중이거나 오래 기다리지는 않음 (서로 길을 막지 않게)
    if (r.mode !== 'walk' && r.mode !== 'return' && r.mode !== 'desk' && r.mode !== 'sleep' && r.timer < 2) {
      let waited = false;
      this.objects.forEach((other) => {
        if (other === obj || !other.routine) return;
        const o = other.routine;
        if (o.mode !== 'walk' || !o.spot || !o.spot.key) return;
        const toMe = Math.hypot(o.spot.x - r.x, o.spot.z - r.z);
        const remaining = Math.hypot(o.spot.x - o.x, o.spot.z - o.z);
        if (toMe > 1.6 || remaining > 4.5) return;   // 아직 멀리서 오는 중이면 기다리지 않음
        waited = true;
      });
      if (waited && (r.friendWait || 0) < 6) {
        r.timer = Math.max(r.timer, 2.2);
        r.friendWait = (r.friendWait || 0) + dt;
      } else if (!waited) {
        r.friendWait = 0;
      }
    }
    // 마주 보는 카페 자리로 동료가 오고 있으면 조금 더 기다려 마주 앉아 티타임
    if (r.mode === 'cafe' && r.spot && r.spot.pair && r.timer < 8) {
      let coming = false;
      this.objects.forEach((other) => {
        if (coming || other === obj || !other.routine) return;
        const o = other.routine;
        if (o.mode !== 'walk' || !o.spot || o.spot.key !== r.spot.pair) return;
        if (Math.hypot(o.spot.x - o.x, o.spot.z - o.z) < 6) coming = true;
      });
      if (coming) r.timer = Math.max(r.timer, 8);
    }
    // 보고하러 가던 중에 소장님이 자리를 비우면 보고를 미루고 책상으로 돌아감
    if (r.mode === 'walk' && r.next === 'report' && !this._directorSeated()) {
      this._beginReturn(obj);
      r.reportCooldown = Math.min(r.reportCooldown || Infinity, 12 + r.rng() * 10);
    }
    // 빈 의자에 대고 오래 보고하지 않음 — 소장님이 나가시면 곧 마무리
    if (r.mode === 'report' && !this._directorSeated()) {
      r.timer = Math.min(r.timer, 1.2);
    }

    if (locked && r.mode !== 'desk' && r.mode !== 'return') {
      // 복귀 길을 찾는 동안(제자리 대기)에는 잠깐 기다렸다 다시 시도
      if (r.mode === 'idle' && r.timer > 0) {
        // 기다리는 중 — 아래 타이머 감소가 이어서 처리
      } else {
        this._beginReturn(obj);
      }
    }

    if (r.mode === 'walk' || r.mode === 'return') {
      this._moveToward(obj, dt);
    } else if (r.mode === 'chat') {
      const partner = r.partner ? this.objects.get(r.partner) : null;
      if (!partner || !partner.routine || partner.routine.mode !== 'chat') {
        this._endChat(obj);
      } else {
        r.timer -= dt;
        if (r.timer <= 0) this._endChat(obj);
      }
    } else {
      r.timer -= dt;
      if (r.timer <= 0 && !locked) this._decideRoutine(obj);
    }

    r.yaw = this._towardAngle(r.yaw, r.targetYaw, dt * 8);
    this._applyCharacterTransform(obj);
  }

  /* ── 소장님 지시 내용에 맞춘 행동 ─────────────────────────────
   *  💼 work : 각자 책상에 앉아 집중 근무 (타이핑 · 지시 말풍선)
   *  ☕ cafe : 카페 8석으로 걸어가 마주 앉아 '☕ 티타임'
   *  🛋️ rest : 휴게실 침대·라운지 쪽으로 가서 쉼
   *  지시가 풀리면(until 경과) 바로 일반 자율 루틴으로 돌아갑니다. */
  _updateDirectiveMode(obj, dt) {
    const r = obj.routine;
    const mode = this.focus.mode || 'work';
    r.focus = true;
    // 지시가 바뀌면 자던 비서도 바로 일어나 지시를 따릅니다 (휴식 지시일 때만 계속 잠)
    if (r.mode === 'sleep' && mode !== 'rest') {
      this._releaseBed(obj);
      r.mode = 'idle';
      r.timer = 0;
      r.path = [{ x: r.x, z: r.z }];
      r.pathIndex = 0;
      r.target = { x: r.x, z: r.z };
    }
    if (r.mode === 'chat' && mode !== 'rest') this._endChat(obj);

    if (mode === 'cafe') {
      const spot = this._directiveCafeSpot(obj);
      if (r.mode === 'walk' || r.mode === 'return') {
        // 가던 길이 엉뚱한 곳이면 다시 출발
        if (r.mode === 'walk' && spot && (!r.spot || r.spot.key !== spot.key)) {
          this._beginWalk(obj, spot, 'cafe');
        }
        this._moveToward(obj, dt);
        return;
      }
      if (r.mode === 'cafe' && r.spot && spot && r.spot.key === spot.key) {
        r.timer = Math.max(r.timer, 8);        // 계속 티타임
        r.targetYaw = r.spot.yaw;
        return;
      }
      if (r.mode === 'cafe' && !spot) { r.timer = Math.max(r.timer, 4); return; }
      r.directiveWait = Math.max(0, (r.directiveWait || 0) - dt);
      if (r.directiveWait > 0) return;
      if (!spot) {                              // 자리가 없으면 책상에서 대기
        if (r.mode !== 'desk') this._beginReturn(obj);
        else r.timer = 4;
        return;
      }
      if (!this._beginWalk(obj, spot, 'cafe')) {
        r.directiveWait = 1.2 + r.rng() * 1.2;
      }
      return;
    }

    if (mode === 'rest') {
      const spot = this._directiveRestSpot(obj);
      if (r.mode === 'walk' || r.mode === 'return') {
        if (r.mode === 'walk' && spot && (!r.spot || r.spot.key !== spot.key)) {
          if (spot.id === 'rest') this._goSleep(obj, this._beds[0]);
          else this._beginWalk(obj, spot, spot.id);
        }
        this._moveToward(obj, dt);
        return;
      }
      if (r.mode === 'sleep') { r.timer = Math.max(r.timer, 10); return; }
      if (spot && r.mode === spot.id && r.spot && r.spot.key === spot.key) {
        r.timer = Math.max(r.timer, 8);
        r.targetYaw = r.spot.yaw;
        return;
      }
      r.directiveWait = Math.max(0, (r.directiveWait || 0) - dt);
      if (r.directiveWait > 0) return;
      if (!spot) { if (r.mode !== 'desk') this._beginReturn(obj); else r.timer = 4; return; }
      if (spot.id === 'rest') {
        const bed = this._beds[0];
        if (!bed.occupant || bed.occupant === String(obj.assistant.id)) this._goSleep(obj, bed);
        else r.directiveWait = 2;
        return;
      }
      if (!this._beginWalk(obj, spot, spot.id)) r.directiveWait = 1.2 + r.rng() * 1.2;
      return;
    }

    // 💼 집중 근무 — 각자 책상으로 복귀해 앉아 집중
    if (r.mode === 'walk' || r.mode === 'return') {
      this._moveToward(obj, dt);
      return;
    }
    if (r.mode === 'desk') {
      r.timer = Math.max(r.timer, 6);
      return;
    }
    this._releaseBed(obj);
    this._releaseSpot(obj);
    r.spot = null;
    r.partner = null;
    r.cafeSeat = null;
    r.next = 'desk';
    if (!this._beginWalk(obj, this._deskSpot(obj), 'desk')) this._beginReturn(obj);
  }

  /* 지시 모드에서 이 비서가 앉을 카페 의자 (8석 중 내 몫) */
  _directiveCafeSpot(obj) {
    const myId = String(obj.assistant.id);
    const list = this.assistants && this.assistants.length
      ? this.assistants.map((a) => String(a.id))
      : [...this.objects.keys()];
    const index = Math.max(0, list.indexOf(myId));
    const chairs = ROAM_SPOTS.filter((spot) => spot.id === 'cafe');
    // 내 순번 자리부터 빈 의자를 찾음 (남의 자리는 절대 빼앗지 않음)
    for (let i = 0; i < chairs.length; i += 1) {
      const spot = chairs[(index + i) % chairs.length];
      if (!this._isClaimedByOther(spot, myId)) return spot;
    }
    return null;
  }

  /* 지시 모드에서 이 비서가 쉴 자리 (침대 하나 + 라운지·휴게실 쪽 자리) */
  _directiveRestSpot(obj) {
    const myId = String(obj.assistant.id);
    const list = this.assistants && this.assistants.length
      ? this.assistants.map((a) => String(a.id))
      : [...this.objects.keys()];
    const index = Math.max(0, list.indexOf(myId));
    const bed = this._beds[0];
    if (bed && (!bed.occupant || bed.occupant === myId) && index === 0) {
      return { key: 'rest-bed', id: 'rest', x: bed.approach.x, z: bed.approach.z, yaw: bed.yaw, wait: [20, 30] };
    }
    const restSpots = ROAM_SPOTS.filter((spot) => ['lounge-1', 'lounge-2', 'quiet-1', 'tea-1', 'window-1', 'window-2']
      .indexOf(spot.key) >= 0 && !this._isClaimedByOther(spot, myId));
    if (!restSpots.length) return null;
    return restSpots[(index + restSpots.length) % restSpots.length];
  }

  /* 업무 상태가 바뀌었을 때: 진행 중·검토 대기는 곧 책상으로 복귀 */
  _onStatusChange(obj, status) {
    const r = obj.routine;
    if (!r) return;
    if (status === '진행 중' || status === '검토 대기') {
      if (r.mode !== 'desk') this._beginReturn(obj);
      r.next = 'desk';
    } else if (r.mode === 'desk') {
      r.timer = Math.max(r.timer, 1.2 + r.rng() * 2);
    }
  }

  /* ── 공개 API ──────────────────────────────────────────── */

  setAssistants(list) {
    const active = (list || []).filter((a) => a && a.is_active !== false);
    const activeIds = new Set(active.map((a) => String(a.id)));
    // 책상 배치가 그대로면 길찾기 격자를 다시 만들지 않음 (상태 업데이트마다 계산하지 않도록)
    const layout = active.map((a) => String(a.id) + '@' + String(a.desk_x || '') + ',' + String(a.desk_z || '')).join('|');
    if (layout !== this._layout) {
      this._nav = null;
      this._solids = null;
      this._ownBlocks = new Map();
      this._layout = layout;
    }
    // 배치가 바뀌면 자리 예약을 새로 (남아 있는 비서는 다시 예약하며 이동)
    this._claims = new Map();
    this.objects.forEach((obj) => { if (obj.routine) obj.routine.claim = null; });

    this.objects.forEach((obj, id) => {
      if (!activeIds.has(String(id))) {
        this._releaseBed(obj);
        this.room.remove(obj.group);
        if (obj.character && obj.character.hit) {
          this.pickables = this.pickables.filter((p) => p !== obj.character.hit);
        }
        const index = this.characters.indexOf(obj.character);
        if (index >= 0) this.characters.splice(index, 1);
        this._disposeGroup(obj.group);
        this.pickables = this.pickables.filter((p) => p.userData.assistantId !== id);
        this.objects.delete(id);
      }
    });

    active.forEach((assistant, index) => {
      const id = String(assistant.id);
      let obj = this.objects.get(id);
      let seatMoved = false;
      if (!obj) {
        obj = this._makeDesk(assistant);
        const position = this._deskPosition(assistant, index, active.length);
        obj.group.position.set(position.x, 0, position.z);
        obj.group.rotation.y = position.rotation || 0;
        obj.character.root.userData.assistantId = id;
        this.room.add(obj.group);
        this.characters.push(obj.character);
        this.objects.set(id, obj);
        this._initRoutine(obj, assistant, index);
      } else {
        // 책상 자리를 직접 지정한 경우에만 옮김 (자동 배치는 그대로)
        const px = Number(assistant.desk_x);
        const pz = Number(assistant.desk_z);
        const hasSeat = Number.isFinite(px) && Number.isFinite(pz) && (px !== 0 || pz !== 0);
        if (hasSeat && (obj.group.position.x !== px || obj.group.position.z !== pz)) {
          obj.group.position.set(px, 0, pz);
          seatMoved = true;
        }
      }
      const nextStatus = assistant.status || '대기';
      const statusChanged = obj.status !== nextStatus;
      obj.status = nextStatus;
      obj.assistant = assistant;
      const lookKey = this._lookKey(assistant);
      if (obj.lookKey !== lookKey) {
        obj.lookKey = lookKey;
        this._rebuildCharacter(obj, assistant);
      }
      if (obj.screenMat) {
        const statusColor = {
          '대기': '#b9a892',
          '진행 중': assistant.color || '#7aa8a0',
          '검토 대기': '#e0a13a',
          '완료': '#6aa86f',
        }[obj.status] || '#b9a892';
        obj.screenMat.emissive.set(statusColor);
        obj.screenMat.emissiveIntensity = obj.status === '진행 중' ? 0.55 : 0.22;
        if (obj.screenGlow) {
          obj.screenGlow.color.set(statusColor);
          obj.screenGlow.intensity = obj.status === '진행 중' ? 4.5 : 2.2;
        }
      }
      if (obj.ring) obj.ring.visible = this.selectedId === id;

      if (statusChanged) this._onStatusChange(obj, nextStatus);
      if (seatMoved) {
        if (obj.routine && (obj.routine.mode === 'desk' || obj.routine.mode === 'return')) {
          this._snapToSeat(obj);
        }
      }
    });

    this.assistants = active;
    this.resize();
  }

  _deskPosition(assistant, index, total) {
    const x = Number(assistant.desk_x);
    const z = Number(assistant.desk_z);
    if (Number.isFinite(x) && Number.isFinite(z) && (x !== 0 || z !== 0)) {
      return { x, z, rotation: 0 };
    }
    // 1열(z -0.55) 3명 + 2열 앞줄(z 1.85) 3명 — 이후 추가되는 비서도 앞줄에 이어서
    const spots = [
      { x: -1.6, z: -0.55 }, { x: 0.65, z: -0.55 }, { x: 2.9, z: -0.55 },
      { x: 0.65, z: 1.85 }, { x: -1.6, z: 1.85 }, { x: 2.9, z: 1.85 },
    ];
    const spot = spots[index % spots.length];
    return { x: spot.x + Math.floor(index / spots.length) * 0.2, z: spot.z, rotation: 0 };
  }

  /* 캐릭터 모습(스타일·액세서리·색)이 바뀌었는지 비교하는 키 */
  _lookKey(assistant) {
    const avatar = readAvatar(assistant);
    return avatar.style + '|' + avatar.accessory + '|' + String(assistant.color || '');
  }

  /* 스타일을 바꾸면 그 자리에서 캐릭터만 다시 만듭니다. */
  _rebuildCharacter(obj, assistant) {
    if (obj.character) {
      if (obj.character.hit) this.pickables = this.pickables.filter((p) => p !== obj.character.hit);
      obj.group.remove(obj.character.root);
      this._disposeGroup(obj.character.root);
      const index = this.characters.indexOf(obj.character);
      if (index >= 0) this.characters.splice(index, 1);
    }
    const character = this._makeCharacter(assistant);
    character.root.userData.assistantId = String(assistant.id);
    obj.group.add(character.root);
    obj.character = character;
    this.characters.push(character);
    if (obj.routine) this._applyCharacterTransform(obj);
  }

  select(id) {
    this.selectedId = id === null || id === undefined ? null : String(id);
    this.objects.forEach((obj, key) => {
      if (obj.ring) obj.ring.visible = this.selectedId === key;
    });
  }

  /**
   * 소장님의 '전체 업무 지시(집중 근무 모드)'.
   * - active 이면 모든 비서가 돌아다니기·탕비실·휴게실 취침을 멈추고
   *   즉시 각자 책상으로 복귀해 타이핑 모션과 지시 말풍선만 유지합니다.
   * - until(밀리초 타임스탬프)이 지나면 자동으로 일반 자율 행동으로 돌아갑니다.
   * @param {{ active?:boolean, until?:number|string|null, directive?:string }} mode
   */
  setFocusMode(mode) {
    // 예전처럼 true/false 로 부르는 곳도 그대로 동작
    if (typeof mode === 'boolean') mode = { active: mode };
    const requested = !!(mode && mode.active);
    const rawUntil = mode ? mode.until : null;
    let until = null;
    if (rawUntil !== null && rawUntil !== undefined && rawUntil !== '') {
      const parsed = typeof rawUntil === 'number' ? rawUntil : new Date(String(rawUntil)).getTime();
      until = Number.isFinite(parsed) ? parsed : null;
    }
    const directive = mode && (mode.directive || mode.text) ? String(mode.directive || mode.text) : '';
    // 지시 내용에 맞는 행동 모드 (직접 지정이 있으면 그대로)
    const modeName = mode && (mode.mode === 'cafe' || mode.mode === 'rest' || mode.mode === 'work')
      ? mode.mode
      : parseDirectiveMode(directive);
    const on = requested && (!until || until > Date.now());
    this.focus = {
      active: on,
      until: on ? until : null,
      directive: on ? directive : '',
      mode: on ? modeName : 'work',
    };
    this.objects.forEach((obj) => {
      if (!obj.routine) return;
      const r = obj.routine;
      r.focus = on;
      if (on) {
        r.directiveWait = 0;
        r.stallCount = 0;
        if (r.mode === 'chat') this._endChat(obj);
        if (on && this.focus.mode === 'work') {
          this._releaseBed(obj);
          if (r.mode !== 'desk') this._beginReturn(obj);
          r.next = 'desk';
        }
        // 카페·휴식 지시는 _updateDirectiveMode 가 알아서 출발시킵니다.
      } else {
        this._releaseSpot(obj);
        r.cafeSeat = null;
        r.timer = Math.min(r.timer || 0, 1.5);
      }
    });
    return this.focus;
  }

  /* 설정한 종료 시각이 지나면 스스로 해제 */
  _updateFocusState() {
    if (!this.focus || !this.focus.active) return;
    if (this.focus.until && Date.now() > this.focus.until) {
      const ended = this.focus;
      this.setFocusMode({ active: false });
      if (this.onFocusEnd) this.onFocusEnd(ended);
    }
  }

  pulse(assistantId) {
    const obj = this.objects.get(String(assistantId));
    if (!obj) return;
    obj.pulse = 1;
  }

  resize() {
    if (!this.renderer) return;
    const width = this.container.clientWidth || 640;
    const height = this.container.clientHeight || 420;
    this.renderer.setSize(width, height, false);
    this._applyProjection();
  }

  /* 화면비와 시점에 맞춰 사무실 전체(+소장실)가 한눈에 들어오는 크기로 */
  _fitFrustum(aspect) {
    const right = new THREE.Vector3(Math.cos(this.azimuth), 0, -Math.sin(this.azimuth));
    const up = new THREE.Vector3(
      -Math.sin(this.azimuth) * Math.sin(this.elevation),
      Math.cos(this.elevation),
      -Math.cos(this.azimuth) * Math.sin(this.elevation)
    );
    let minR = Infinity;
    let maxR = -Infinity;
    let minU = Infinity;
    let maxU = -Infinity;
    [ROOM_BOUNDS.minX, ROOM_BOUNDS.maxX].forEach((x) => {
      [ROOM_BOUNDS.minY, ROOM_BOUNDS.maxY].forEach((y) => {
        [ROOM_BOUNDS.minZ, ROOM_BOUNDS.maxZ].forEach((z) => {
          const r = x * right.x + y * right.y + z * right.z;
          const u = x * up.x + y * up.y + z * up.z;
          if (r < minR) minR = r;
          if (r > maxR) maxR = r;
          if (u < minU) minU = u;
          if (u > maxU) maxU = u;
        });
      });
    });
    const margin = 1.05;
    const needH = (maxU - minU) * margin;
    const needW = (maxR - minR) * margin;
    this._viewCenter = {
      r: (minR + maxR) / 2,
      u: (minU + maxU) / 2,
      right,
      up,
    };
    return Math.max(needH, needW / Math.max(aspect, 0.35));
  }

  _applyProjection() {
    const width = this.container.clientWidth || 640;
    const height = this.container.clientHeight || 420;
    const aspect = width / Math.max(height, 1);
    const frustum = Math.max(this.baseFrustum, this._fitFrustum(aspect)) / this.zoom;
    this.camera.left = (-frustum * aspect) / 2;
    this.camera.right = (frustum * aspect) / 2;
    this.camera.top = frustum / 2;
    this.camera.bottom = -frustum / 2;
    this.camera.updateProjectionMatrix();
    // 넓어진 사무실의 한가운데가 화면 중심에 오게 타깃 보정
    const center = this._viewCenter;
    if (center) {
      this.target.set(
        center.right.x * center.r + center.up.x * center.u,
        center.right.y * center.r + center.up.y * center.u,
        center.right.z * center.r + center.up.z * center.u
      );
    }
    this._updateCamera();
  }

  _updateCamera() {
    const distance = 26;
    const target = this.target;
    this.camera.position.set(
      target.x + distance * Math.cos(this.elevation) * Math.sin(this.azimuth),
      target.y + distance * Math.sin(this.elevation),
      target.z + distance * Math.cos(this.elevation) * Math.cos(this.azimuth)
    );
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
  }

  project(x, y, z) {
    if (!this.camera || !this.renderer) return null;
    const vector = new THREE.Vector3(x, y, z);
    vector.project(this.camera);
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    return {
      x: (vector.x * 0.5 + 0.5) * width,
      y: (-vector.y * 0.5 + 0.5) * height,
      visible: vector.z < 1,
    };
  }

  _bindEvents() {
    const canvas = this.canvas;
    const state = { down: false, moved: false, lastX: 0, lastY: 0, pointerId: null, pinch: null };

    const onPointerDown = (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      state.down = true;
      state.moved = false;
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      state.pointerId = event.pointerId;
      try { canvas.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
    };

    const onPointerMove = (event) => {
      if (!state.down) return;
      const dx = event.clientX - state.lastX;
      const dy = event.clientY - state.lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) state.moved = true;
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      this.azimuth -= dx * 0.006;
      this.elevation = THREE.MathUtils.clamp(this.elevation + dy * 0.004, 0.35, 1.15);
      this._applyProjection();
    };

    const onPointerUp = (event) => {
      if (state.down && !state.moved && event.pointerId === state.pointerId) {
        this._pick(event.clientX, event.clientY);
      }
      state.down = false;
      try { canvas.releasePointerCapture(event.pointerId); } catch (err) { /* ignore */ }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', () => { state.down = false; });

    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.zoom = THREE.MathUtils.clamp(this.zoom - event.deltaY * 0.0008, 0.82, 1.9);
      this.resize();
    }, { passive: false });

    // 두 손가락 확대/축소
    const distance = (touches) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.sqrt(dx * dx + dy * dy);
    };
    canvas.addEventListener('touchstart', (event) => {
      if (event.touches.length === 2) state.pinch = distance(event.touches);
    }, { passive: true });
    canvas.addEventListener('touchmove', (event) => {
      if (event.touches.length === 2 && state.pinch) {
        const next = distance(event.touches);
        this.zoom = THREE.MathUtils.clamp(this.zoom * (next / state.pinch), 0.82, 1.9);
        state.pinch = next;
        this.resize();
      }
    }, { passive: true });
    canvas.addEventListener('touchend', () => { state.pinch = null; }, { passive: true });

    this._resizeObserver = new ResizeObserver(() => this.resize());
    this._resizeObserver.observe(this.container);
  }

  _pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, this.camera);
    const hits = raycaster.intersectObjects(this.pickables, false);
    if (!hits || !hits.length) return;
    const data = hits[0].object.userData || {};
    if (data.mealBoard) {
      this.onMeal();
      return;
    }
    if (data.director) {
      this.onDirector();
      return;
    }
    if (data.assistantId) this.onSelect(String(data.assistantId));
  }

  _animateCharacter(character, obj, time) {
    const status = obj.status || '대기';
    const t = time + character.phase;
    const root = character.root;
    const body = character.bodyGroup;
    const head = character.head;
    const routine = obj.routine;
    const action = routine ? routine.mode : 'desk';
    let monitorPulse = 0;

    // 앞 프레임의 자세가 남지 않게 초기화
    character.mug.visible = false;
    character.speech.visible = false;
    character.sparkles.visible = false;
    if (character.zBubble) character.zBubble.visible = false;
    if (character.reportTag) character.reportTag.visible = false;
    if (character.focusTag) character.focusTag.visible = false;
    if (character.cafeTag) character.cafeTag.visible = false;
    character.legL.rotation.x = 0;
    character.legR.rotation.x = 0;
    if (character.kneeL) character.kneeL.rotation.x = 0;
    if (character.kneeR) character.kneeR.rotation.x = 0;
    body.rotation.x = 0;
    body.rotation.z = 0;
    body.scale.y = 1;
    head.rotation.x = 0;
    head.rotation.z = 0;
    root.position.y = 0;
    root.rotation.x = 0;
    root.rotation.z = 0;

    if (action === 'sleep') {
      // 휴게실 침대에 누워 자는 자세 (침대 방향에 맞춰 누움)
      const bed = routine.bedIndex !== null && routine.bedIndex !== undefined ? this._beds[routine.bedIndex] : null;
      const axis = bed && bed.axis ? bed.axis : 'z';
      const breath = Math.sin(t * 1.15);
      const surfaceY = bed ? bed.surfaceY : 0.55;
      if (axis === 'x') {
        // 머리는 -x (서쪽), 배를 위로 하고 침대에 누움
        root.rotation.x = -Math.PI / 2;
        root.rotation.z = Math.PI / 2;
        root.position.y = surfaceY + 0.22 + Math.abs(breath) * 0.012;
        character.legL.rotation.x = 0.03;
        character.legR.rotation.x = -0.03;
        character.armL.rotation.x = 0.3;
        character.armR.rotation.x = 0.36;
        character.armL.rotation.z = -0.32;
        character.armR.rotation.z = 0.26;
        head.rotation.x = -0.06 + breath * 0.02;
        head.rotation.z = 0.07;
        head.rotation.y = Math.sin(t * 0.35) * 0.1;
        if (character.zBubble) {
          character.zBubble.visible = true;
          character.zBubble.position.set(0.2, 0.06, 1.05);
        }
      } else {
        root.rotation.x = -Math.PI / 2 + breath * 0.015;
        root.position.y = surfaceY + 0.26 + Math.abs(breath) * 0.012;
        character.armL.rotation.x = 0.5;
        character.armR.rotation.x = 0.62;
        character.armL.rotation.z = -0.34;
        character.armR.rotation.z = 0.26;
        character.legL.rotation.x = 0.03;
        character.legR.rotation.x = -0.03;
        head.rotation.x = -0.08 + breath * 0.02;
        head.rotation.z = 0.08;
        head.rotation.y = Math.sin(t * 0.35) * 0.12;
        if (character.zBubble) {
          character.zBubble.visible = true;
          character.zBubble.position.set(0.2, 1.05, 0.1);
        }
      }
    } else if (action === 'report') {
      // 소장님께 업무 보고: 말풍선 + 고개 숙여 보고하는 손짓
      character.speech.visible = true;
      if (character.reportTag) {
        character.reportTag.visible = true;
        if (routine.reportLabel) character.reportTag.material = textTagMaterial(routine.reportLabel);
      }
      const bow = Math.max(0, Math.sin(t * 1.5));
      character.armR.rotation.x = -1.15 + Math.sin(t * 2.2) * 0.22;
      character.armR.rotation.z = 0.28;
      character.armL.rotation.x = -0.3 + Math.sin(t * 1.7 + 0.6) * 0.16;
      character.armL.rotation.z = -0.22;
      head.rotation.x = -0.1 + bow * 0.18;
      head.rotation.y = Math.sin(t * 0.8) * 0.05;
      body.rotation.x = 0.05 + bow * 0.05;
      character.sparkles.visible = status === '완료';
    } else if (action === 'walk' || action === 'return') {
      // 걷기: 팔다리를 번갈아 흔들고, 이동 방향은 루틴이 회전시켜 둠
      const swing = Math.sin(routine.walkPhase);
      character.legL.rotation.x = swing * 0.58;
      character.legR.rotation.x = -swing * 0.58;
      character.armL.rotation.x = -swing * 0.52;
      character.armR.rotation.x = swing * 0.52;
      character.armL.rotation.z = -0.12;
      character.armR.rotation.z = 0.12;
      head.rotation.x = 0.02;
      head.rotation.y = Math.sin(t * 0.7) * 0.12;
      body.rotation.x = 0.03;
      root.position.y = Math.abs(Math.sin(routine.walkPhase)) * 0.03;
      character.sparkles.visible = status === '완료';
    } else if (action === 'coffee') {
      // 탕비실에서 머그컵을 들고 한 모금
      character.mug.visible = true;
      const sip = Math.max(0, Math.sin(t * 0.85 + 1.1));
      const drinking = sip > 0.58;
      character.armR.rotation.x = drinking ? -2.5 + Math.sin(t * 9) * 0.015 : -0.98 + Math.sin(t * 1.6) * 0.07;
      character.armR.rotation.z = 0.34;
      character.armL.rotation.x = -0.16 + Math.sin(t * 1.3) * 0.08;
      character.armL.rotation.z = -0.26;
      head.rotation.x = drinking ? -0.24 : 0.04;
      head.rotation.y = Math.sin(t * 0.6) * 0.18;
      body.rotation.x = 0.02;
      character.sparkles.visible = status === '완료';
    } else if (action === 'cafe') {
      // 카페 의자에 앉아 마주 앉은 동료와 차/커피를 마시는 티타임
      character.mug.visible = true;
      const sip = Math.max(0, Math.sin(t * 0.8 + 0.9));
      const drinking = sip > 0.55;
      character.legL.rotation.x = -1.46;
      character.legR.rotation.x = -1.4;
      if (character.kneeL) character.kneeL.rotation.x = 1.44;
      if (character.kneeR) character.kneeR.rotation.x = 1.38;
      root.position.y = 0.2 + Math.sin(t * 1.2) * 0.004;
      body.rotation.x = 0.06;
      character.armR.rotation.x = drinking ? -2.5 + Math.sin(t * 9) * 0.02 : -1.12 + Math.sin(t * 1.5) * 0.07;
      character.armR.rotation.z = 0.3;
      character.armL.rotation.x = -0.74 + Math.sin(t * 1.1) * 0.06;
      character.armL.rotation.z = -0.3;
      head.rotation.x = drinking ? -0.2 : 0.02;
      head.rotation.y = Math.sin(t * 0.5) * 0.12;
      if (character.cafeTag) {
        character.cafeTag.visible = true;
        character.cafeTag.position.set(0, 1.36 + Math.sin(t * 1.6) * 0.015, 0.03);
      }
      character.sparkles.visible = status === '완료';
    } else if (action === 'chat') {
      // 동료와 마주 보며 고개를 끄덕이고 손짓
      character.speech.visible = true;
      const nod = Math.sin(t * 3.4);
      character.armR.rotation.x = -0.52 + Math.sin(t * 2.4) * 0.36;
      character.armR.rotation.z = 0.52 + Math.sin(t * 2.4) * 0.18;
      character.armL.rotation.x = -0.2 + Math.sin(t * 1.9 + 1.3) * 0.16;
      character.armL.rotation.z = -0.3;
      head.rotation.x = nod * 0.1;
      head.rotation.y = Math.sin(t * 1.1) * 0.1;
      body.rotation.x = 0.02;
      body.rotation.z = Math.sin(t * 1.6) * 0.02;
      character.sparkles.visible = status === '완료';
    } else if (action === 'lounge' || action === 'tea' || action === 'window' || action === 'idle') {
      // 라운지·창가에서 잠깐 서성이며 쉬기
      const stretch = action === 'lounge' ? Math.max(0, (Math.sin(t * 0.37 + 0.6) - 0.72) / 0.28) : 0;
      const sway = Math.sin(t * 0.8);
      character.armL.rotation.x = stretch > 0 ? -2.45 * stretch : -0.1 + sway * 0.07;
      character.armR.rotation.x = stretch > 0 ? -2.45 * stretch : -0.1 - sway * 0.07;
      character.armL.rotation.z = -0.2 - stretch * 0.5;
      character.armR.rotation.z = 0.2 + stretch * 0.5;
      const lookUp = action === 'window' ? -0.16 : 0;
      head.rotation.x = stretch > 0 ? -0.22 * stretch : lookUp + Math.sin(t * 0.9) * 0.03;
      head.rotation.y = action === 'window' ? Math.sin(t * 0.45) * 0.18 : Math.sin(t * 0.5) * 0.34;
      body.rotation.x = Math.sin(t * 1.2) * 0.018;
      root.position.y = Math.sin(t * 1.2) * 0.006;
      character.sparkles.visible = status === '완료';
    } else if (status === '진행 중') {
      character.armL.rotation.x = -0.55 + Math.sin(t * 13) * 0.38;
      character.armR.rotation.x = -0.55 + Math.cos(t * 13) * 0.38;
      character.armL.rotation.z = -0.1;
      character.armR.rotation.z = 0.1;
      head.rotation.x = -0.06 + Math.sin(t * 4) * 0.03;
      head.rotation.y = Math.sin(t * 1.2) * 0.06;
      body.rotation.x = 0.05;
      root.position.y = Math.sin(t * 2.2) * 0.012;
      monitorPulse = 0.12;
    } else if (status === '검토 대기') {
      character.armR.rotation.x = -2.15 + Math.sin(t * 2.6) * 0.22;
      character.armR.rotation.z = 0.55;
      character.armL.rotation.x = Math.sin(t * 1.4) * 0.06;
      character.armL.rotation.z = -0.22;
      head.rotation.z = Math.sin(t * 1.8) * 0.08;
      head.rotation.y = Math.sin(t * 0.8) * 0.18;
      body.rotation.x = -0.02 + Math.sin(t * 1.8) * 0.02;
      root.position.y = 0;
      monitorPulse = 0.06;
    } else if (status === '완료') {
      const hop = Math.abs(Math.sin(t * 2.6));
      root.position.y = hop * 0.085;
      character.armL.rotation.x = -2.4 + Math.sin(t * 5) * 0.2;
      character.armR.rotation.x = -2.4 + Math.cos(t * 5) * 0.2;
      character.armL.rotation.z = -0.7;
      character.armR.rotation.z = 0.7;
      head.rotation.z = Math.sin(t * 3) * 0.06;
      head.rotation.y = 0;
      body.rotation.x = 0;
      character.sparkles.visible = true;
      character.sparkles.rotation.y = t * 0.8;
      character.sparkles.position.y = 1.15 + hop * 0.1;
      monitorPulse = 0.05;
    } else {
      character.armL.rotation.x = Math.sin(t * 0.9) * 0.05;
      character.armR.rotation.x = -0.1 + Math.cos(t * 0.9) * 0.05;
      character.armL.rotation.z = -0.22;
      character.armR.rotation.z = 0.22;
      head.rotation.x = 0;
      head.rotation.y = Math.sin(t * 0.55) * 0.3;
      head.rotation.z = Math.sin(t * 0.4) * 0.03;
      body.rotation.x = Math.sin(t * 1.6) * 0.012;
      body.scale.y = 1 + Math.sin(t * 1.8) * 0.008;
      root.position.y = 0;
    }

    /* 집중 근무 모드: 책상에서 타이핑만, 머리 위에 소장님 지시 말풍선 */
    const focusOn = !!(this.focus && this.focus.active);
    obj.focusActive = focusOn;
    if (focusOn && action === 'desk' && character.focusTag) {
      const label = '📢 ' + ((this.focus && this.focus.directive) || '집중 근무 중');
      if (character.focusTagLabel !== label) {
        character.focusTagLabel = label;
        character.focusTag.material = focusTagMaterial(label);
        // 지시가 길면 말풍선도 넓게 (비율 유지)
        const width = Math.min(2.2, Math.max(1.2, 0.55 + label.length * 0.06));
        character.focusTag.scale.set(width, width * (120 / 512), 1);
      }
      character.focusTag.visible = true;
      const typing = Math.sin(t * 11);
      character.armL.rotation.x = -0.6 + typing * 0.32;
      character.armR.rotation.x = -0.6 - typing * 0.32;
      character.armL.rotation.z = -0.1;
      character.armR.rotation.z = 0.1;
      character.head.rotation.x = -0.05 + Math.sin(t * 3) * 0.02;
      character.head.rotation.y = Math.sin(t * 1.1) * 0.05;
      body.rotation.x = 0.05;
      character.sparkles.visible = false;
      root.position.y = Math.sin(t * 2.2) * 0.01;
    }

    if (obj.screenMat) {
      const base = status === '진행 중' ? 0.55 : 0.22;
      obj.screenMat.emissiveIntensity = base + Math.sin(t * 3) * monitorPulse;
    }
    if (obj.pulse) {
      obj.pulse = Math.max(0, obj.pulse - 0.02);
      const s = 1 + Math.sin((1 - obj.pulse) * Math.PI) * 0.08;
      obj.character.root.scale.set(s, s, s);
    } else {
      obj.character.root.scale.set(1, 1, 1);
    }

    // 포니테일은 상태에 따라 살랑살랑 흔들려요.
    if (character.hairTail) {
      const sway = status === '완료' ? 0.22 : status === '진행 중' ? 0.15 : 0.09;
      character.hairTail.rotation.z = Math.sin(t * 2.1) * sway;
      character.hairTail.rotation.x = character.hairTailBase + Math.sin(t * 1.7) * sway * 0.35;
    }
  }

  start() {
    if (this.disposed) return;
    this.clock.start();
    const loop = () => {
      if (this.disposed) return;
      const time = this.clock.getElapsedTime();
      let dt = this._lastTime === undefined ? 0 : time - this._lastTime;
      this._lastTime = time;
      if (!(dt > 0)) dt = 0;
      if (dt > 0.1) dt = 0.1;

      // 자율 루틴(위치·방향) 먼저, 그 다음 모션 · 대화
      this.objects.forEach((obj) => this._updateRoutine(obj, dt));
      this._updateChats();
      this._updateDirector(dt);
      this._updateFocusState();
      this._updateRestLight(dt);
      // 모든 위치가 정해진 뒤 — 실제로 0.42m 안으로 겹쳤을 때만 살짝 떼어 놓음
      this._resolveOverlaps();

      this.objects.forEach((obj) => {
        if (obj.character) this._animateCharacter(obj.character, obj, time);
      });
      this._animateDirector(time);
      this.renderer.render(this.scene, this.camera);
      this.frameCount += 1;

      if (this.frameCount % 3 === 0 && this.assistants.length) {
        const list = this.assistants.map((assistant) => {
          const obj = this.objects.get(String(assistant.id));
          if (!obj) return null;
          const world = new THREE.Vector3();
          if (obj.character && obj.character.head) {
            obj.character.head.getWorldPosition(world);
            world.y += 0.42;
          } else {
            obj.group.localToWorld(world.set(0, 1.95, -0.5));
          }
          const point = this.project(world.x, world.y, world.z);
          return point ? { id: String(assistant.id), x: point.x, y: point.y, visible: point.visible } : null;
        }).filter(Boolean);
        this.onProject(list);
      }
    };
    this.renderer.setAnimationLoop(loop);
  }

  stop() {
    if (this.renderer) this.renderer.setAnimationLoop(null);
  }

  _disposeGroup(group) {
    if (!group) return;
    group.traverse((child) => {
      if (child.isSprite) return; // 스프라이트는 공용 지오메트리·재질을 함께 씀
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((mat) => {
          if (!mat || typeof mat.dispose !== 'function') return;
          if (mat.userData && mat.userData.shared) return; // 여러 캐릭터가 함께 쓰는 재질은 남겨 둠
          mat.dispose();
        });
      }
    });
  }

  dispose() {
    this.disposed = true;
    this.stop();
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this.objects.forEach((obj) => this._disposeGroup(obj.group));
    this.objects.clear();
    if (this.director && this.director.character) {
      this.pickables = this.pickables.filter((p) => !(p.userData && p.userData.director));
      if (this.director.character.root.parent) this.director.character.root.parent.remove(this.director.character.root);
      this._disposeGroup(this.director.character.root);
      this.director = null;
    }
    (this._beds || []).forEach((bed) => { bed.occupant = null; });
    this.characters = [];
    this.pickables = [];
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }
  }
}
