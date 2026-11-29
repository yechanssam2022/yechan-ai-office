/**
 * 3D 미니어처 AI 비서실
 * ------------------------------------------------------------
 * Three.js(ES 모듈)로 따뜻한 나무 바닥, 창문, 화분, 책상과
 * 귀여운 비서 캐릭터를 그립니다.
 *
 *  - assistants 목록을 받아 책상과 캐릭터를 자동 배치
 *  - status(대기/진행 중/검토 대기/완료)에 따라 움직임이 달라짐
 *  - 책상/캐릭터를 누르면 onSelect(id) 호출
 *  - 말풍선 좌표를 onProject()로 알려 주어 HTML 말풍선을 띄움
 */
import * as THREE from 'three';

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
};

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

function box(w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x || 0, y || 0, z || 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const HAIR_COLORS = ['#4a3529', '#2f2622', '#5c4033', '#3b2b28', '#6b4c3b'];
const SKIN_COLORS = ['#ffe1c9', '#ffd9bb', '#f7cfae'];

export class OfficeScene {
  constructor(container, options = {}) {
    if (!container) throw new Error('3D 컨테이너가 없습니다.');
    this.container = container;
    this.onSelect = options.onSelect || function () {};
    this.onProject = options.onProject || function () {};
    this.onReady = options.onReady || function () {};

    this.assistants = [];
    this.objects = new Map();
    this.characters = [];
    this.pickables = [];
    this.selectedId = null;

    this.azimuth = 0.62;
    this.elevation = 0.72;
    this.zoom = 1;
    this.baseFrustum = 8.6;
    this.target = new THREE.Vector3(0, 1.0, 0.1);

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
    this.scene.fog = new THREE.Fog('#f6e9da', 26, 46);

    this.camera = new THREE.OrthographicCamera(-6, 6, 4, -4, 0.1, 100);
    this.scene.add(this.camera);

    const hemisphere = new THREE.HemisphereLight(0xfff4e2, 0x8a6b4f, 1.15);
    this.scene.add(hemisphere);

    const sun = new THREE.DirectionalLight(0xffe7c7, 2.1);
    sun.position.set(6.5, 11, 7.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 40;
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0xdceaf6, 0.65);
    fill.position.set(-7, 6, -4);
    this.scene.add(fill);

    const warm = new THREE.PointLight(0xffcf9b, 26, 16, 2);
    warm.position.set(0, 3.6, 1.5);
    this.scene.add(warm);
  }

  _buildRoom() {
    const room = new THREE.Group();
    this.room = room;
    this.scene.add(room);

    const floorMat = standard('#ffffff', { map: woodTexture(), roughness: 0.9 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(9, 0.24, 7), floorMat);
    floor.position.set(0, -0.12, 0);
    floor.receiveShadow = true;
    room.add(floor);

    // 벽 (뒤 + 왼쪽)
    const wallMat = standard(COLORS.wall, { roughness: 0.95 });
    const backWall = box(9, 3.4, 0.18, wallMat, 0, 1.58, -3.5);
    backWall.castShadow = false;
    room.add(backWall);
    const leftWall = box(0.18, 3.4, 7, wallMat, -4.5, 1.58, 0);
    leftWall.castShadow = false;
    room.add(leftWall);

    // 벽 하단 몰딩
    const trimMat = standard(COLORS.trim);
    room.add(box(9, 0.16, 0.24, trimMat, 0, 0.08, -3.44));
    room.add(box(0.24, 0.16, 7, trimMat, -4.44, 0.08, 0));

    // 창문
    const windowGroup = new THREE.Group();
    windowGroup.position.set(1.5, 0, -3.36);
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

    // 벽시계
    const clockGroup = new THREE.Group();
    clockGroup.position.set(-1.05, 2.35, -3.36);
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

    // 액자 2개
    const artColors = ['#c9d9c1', '#e9c3ae'];
    [-2.6, -3.5].forEach((x, i) => {
      const frame = box(0.62, 0.8, 0.06, standard(COLORS.woodDark), x, 2.05, -3.38);
      const art = box(0.5, 0.68, 0.02, standard(artColors[i]), x, 2.05, -3.34);
      room.add(frame, art);
    });

    // 러그
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.75, 48), standard(COLORS.rug, { roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.012, 1.55);
    rug.receiveShadow = true;
    room.add(rug);
    const rugRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.45, 48), standard(COLORS.rugEdge));
    rugRing.rotation.x = -Math.PI / 2;
    rugRing.position.set(0, 0.015, 1.55);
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

    // 바닥 화분들
    const plantA = this._makePlant(0.5, 0.95, 0.55);
    plantA.position.set(-3.9, 0, 2.7);
    room.add(plantA);
    const plantB = this._makePlant(0.38, 0.7, 0.4);
    plantB.position.set(3.95, 0, 2.9);
    room.add(plantB);
    const plantC = this._makePlant(0.32, 0.6, 0.35);
    plantC.position.set(3.9, 0, -2.95);
    room.add(plantC);

    // 티 테이블과 의자 (오른쪽 앞)
    const tea = new THREE.Group();
    tea.position.set(3.15, 0, 1.9);
    room.add(tea);
    const teaTop = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24), standard(COLORS.wood));
    teaTop.position.y = 0.52;
    teaTop.castShadow = true;
    tea.add(teaTop);
    const teaLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.52, 16), standard(COLORS.woodDark));
    teaLeg.position.y = 0.26;
    tea.add(teaLeg);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.09, 16), standard('#fffaf2'));
    cup.position.set(0.16, 0.6, 0.1);
    tea.add(cup);
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.36, 20), standard('#e7b58f'));
    stool.position.set(-0.95, 0.18, 0.25);
    stool.castShadow = true;
    tea.add(stool);

    // 정수기 느낌의 작은 소품
    const cooler = new THREE.Group();
    cooler.position.set(4.0, 0, 0.2);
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

  _makeCharacter(assistant) {
    const color = new THREE.Color(assistant.color || '#e08a5b');
    const seed = String(assistant.id || 'a').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const skin = SKIN_COLORS[seed % SKIN_COLORS.length];
    const hair = HAIR_COLORS[seed % HAIR_COLORS.length];

    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const skinMat = standard(skin, { roughness: 0.75 });
    const bodyMat = standard(color, { roughness: 0.85 });
    const hairMat = standard(hair, { roughness: 0.9 });
    const darkMat = standard('#3b2f2a', { roughness: 0.5 });

    // 다리
    const legMat = standard('#6b5a4d');
    [-0.11, 0.11].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.14, 4, 10), legMat);
      leg.position.set(x, 0.14, 0.02);
      leg.castShadow = true;
      root.add(leg);
    });

    // 몸통
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.24, 6, 16), bodyMat);
    body.position.y = 0.5;
    body.castShadow = true;
    bodyGroup.add(body);

    // 목
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 10), skinMat);
    neck.position.y = 0.76;
    bodyGroup.add(neck);

    // 머리
    const head = new THREE.Group();
    head.position.y = 0.98;
    bodyGroup.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 20), skinMat);
    skull.castShadow = true;
    head.add(skull);

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.258, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairCap.position.y = 0.015;
    head.add(hairCap);
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), hairMat);
    bang.position.set(0.1, 0.16, 0.2);
    bang.scale.set(1.2, 0.6, 0.7);
    head.add(bang);

    // 눈
    [-0.085, 0.085].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), darkMat);
      eye.position.set(x, -0.01, 0.222);
      head.add(eye);
    });
    // 볼
    const cheekMat = standard('#f3a48f', { roughness: 0.9 });
    [-0.15, 0.15].forEach((x) => {
      const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.045, 12), cheekMat);
      cheek.position.set(x, -0.075, 0.206);
      head.add(cheek);
    });
    // 입
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), standard('#c9705c'));
    mouth.position.set(0, -0.1, 0.228);
    mouth.scale.set(1.4, 0.7, 0.5);
    head.add(mouth);

    // 팔
    const makeArm = (x, side) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.66, 0);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.2, 4, 10), bodyMat);
      arm.position.y = -0.14;
      arm.castShadow = true;
      pivot.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), skinMat);
      hand.position.y = -0.27;
      pivot.add(hand);
      pivot.rotation.z = side * 0.18;
      bodyGroup.add(pivot);
      return pivot;
    };
    const armL = makeArm(-0.235, -1);
    const armR = makeArm(0.235, 1);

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

    // 책상 위 모니터 화면 참조용
    return { root, bodyGroup, head, armL, armR, sparkles, phase: (seed % 100) / 100 * Math.PI * 2 };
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

    // 모니터
    const monitor = new THREE.Group();
    monitor.position.set(-0.08, 0.8, -0.17);
    monitor.rotation.x = -0.12;
    group.add(monitor);
    monitor.add(box(0.26, 0.03, 0.18, metal, 0, 0.015, 0));
    monitor.add(box(0.05, 0.2, 0.05, metal, 0, 0.12, -0.03));
    const screenMat = new THREE.MeshStandardMaterial({
      map: screenTexture('#' + accent.getHexString()),
      emissive: accent,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.4, 0.045), screenMat);
    screen.position.set(0, 0.42, 0);
    screen.castShadow = true;
    monitor.add(screen);
    const screenGlow = new THREE.PointLight(accent, 3.2, 2.2, 2);
    screenGlow.position.set(0, 0.35, 0.28);
    monitor.add(screenGlow);

    // 키보드·마우스
    group.add(box(0.48, 0.025, 0.15, standard('#f6f1e7'), 0, 0.82, 0.19));
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), standard('#f6f1e7'));
    mouse.scale.set(1, 0.6, 1.4);
    mouse.position.set(0.36, 0.83, 0.19);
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

    return { group, character, ring, screenMat, screenGlow, accent };
  }

  /* ── 공개 API ──────────────────────────────────────────── */

  setAssistants(list) {
    const active = (list || []).filter((a) => a && a.is_active !== false);
    const activeIds = new Set(active.map((a) => String(a.id)));

    this.objects.forEach((obj, id) => {
      if (!activeIds.has(String(id))) {
        this.room.remove(obj.group);
        this._disposeGroup(obj.group);
        this.pickables = this.pickables.filter((p) => p.userData.assistantId !== id);
        this.objects.delete(id);
      }
    });

    active.forEach((assistant, index) => {
      const id = String(assistant.id);
      let obj = this.objects.get(id);
      if (!obj) {
        obj = this._makeDesk(assistant);
        const position = this._deskPosition(assistant, index, active.length);
        obj.group.position.set(position.x, 0, position.z);
        obj.group.rotation.y = position.rotation || 0;
        obj.character.root.userData.assistantId = id;
        this.room.add(obj.group);
        this.characters.push(obj.character);
        this.objects.set(id, obj);
      } else {
        obj.group.position.set(Number(assistant.desk_x) || 0, 0, Number(assistant.desk_z) || 0);
      }
      obj.status = assistant.status || '대기';
      obj.assistant = assistant;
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
    const spots = [
      { x: -1.65, z: 0.35 }, { x: 1.65, z: 0.35 },
      { x: -2.2, z: 1.9 }, { x: 2.2, z: 1.9 },
      { x: 0, z: 2.3 },
    ];
    const spot = spots[index % spots.length];
    return { x: spot.x + Math.floor(index / spots.length) * 0.2, z: spot.z, rotation: 0 };
  }

  select(id) {
    this.selectedId = id === null || id === undefined ? null : String(id);
    this.objects.forEach((obj, key) => {
      if (obj.ring) obj.ring.visible = this.selectedId === key;
    });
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
    const aspect = width / Math.max(height, 1);
    const frustum = this.baseFrustum / this.zoom;
    this.camera.left = (-frustum * aspect) / 2;
    this.camera.right = (frustum * aspect) / 2;
    this.camera.top = frustum / 2;
    this.camera.bottom = -frustum / 2;
    this.camera.updateProjectionMatrix();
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
      this._updateCamera();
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
      this.zoom = THREE.MathUtils.clamp(this.zoom - event.deltaY * 0.0008, 0.72, 1.7);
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
        this.zoom = THREE.MathUtils.clamp(this.zoom * (next / state.pinch), 0.72, 1.7);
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
    if (hits && hits.length) {
      const id = hits[0].object.userData.assistantId;
      if (id) this.onSelect(String(id));
    }
  }

  _animateCharacter(character, obj, time) {
    const status = obj.status || '대기';
    const t = time + character.phase;
    const root = character.root;
    const body = character.bodyGroup;
    const head = character.head;
    let monitorPulse = 0;

    if (status === '진행 중') {
      character.armL.rotation.x = -0.55 + Math.sin(t * 13) * 0.38;
      character.armR.rotation.x = -0.55 + Math.cos(t * 13) * 0.38;
      character.armL.rotation.z = -0.1;
      character.armR.rotation.z = 0.1;
      head.rotation.x = -0.06 + Math.sin(t * 4) * 0.03;
      head.rotation.y = Math.sin(t * 1.2) * 0.06;
      body.rotation.x = 0.05;
      root.position.y = Math.sin(t * 2.2) * 0.012;
      monitorPulse = 0.12;
      character.sparkles.visible = false;
    } else if (status === '검토 대기') {
      character.armR.rotation.x = -2.15 + Math.sin(t * 2.6) * 0.22;
      character.armR.rotation.z = 0.55;
      character.armL.rotation.x = Math.sin(t * 1.4) * 0.06;
      character.armL.rotation.z = -0.22;
      head.rotation.z = Math.sin(t * 1.8) * 0.08;
      head.rotation.y = Math.sin(t * 0.8) * 0.18;
      body.rotation.x = -0.02 + Math.sin(t * 1.8) * 0.02;
      root.position.y = 0;
      character.sparkles.visible = false;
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
      character.sparkles.visible = false;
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
  }

  start() {
    if (this.disposed) return;
    this.clock.start();
    const loop = () => {
      if (this.disposed) return;
      const time = this.clock.getElapsedTime();
      this.objects.forEach((obj) => {
        if (obj.character) this._animateCharacter(obj.character, obj, time);
      });
      this.renderer.render(this.scene, this.camera);
      this.frameCount += 1;

      if (this.frameCount % 3 === 0 && this.assistants.length) {
        const list = this.assistants.map((assistant) => {
          const obj = this.objects.get(String(assistant.id));
          if (!obj) return null;
          const world = new THREE.Vector3();
          obj.group.localToWorld(world.set(0, 1.95, -0.5));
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
    group.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose && m.dispose());
        else if (child.material.dispose) child.material.dispose();
      }
    });
  }

  dispose() {
    this.disposed = true;
    this.stop();
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this.objects.forEach((obj) => this._disposeGroup(obj.group));
    this.objects.clear();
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
