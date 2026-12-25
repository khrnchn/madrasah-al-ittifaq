import * as THREE from 'three';
import amiriQuran from '@fontsource/amiri-quran/files/amiri-quran-arabic-400-normal.woff2?url';
import ayat from './ayat.json';

const PAGE_W = 1.08;
const PAGE_H = 1.5;
const COVER = 0.035;
const LEG = 1.2;
const OPEN = 0.6;
const CLOSED = 1.12;
const WALL = '#0c4022';

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const easeInOut = (t: number) => ((t = clamp(t)), t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
// Height of the page block above the cover, dipping into the gutter at s = 0
const swell = (s: number) => 0.13 * (1 - Math.exp(-s * 10)) * (1 - 0.3 * (s / PAGE_W) ** 2);

/* Ayat are drawn from ayat.json (quran.com Uthmani text). Never retype or edit them by hand. */
function drawPage(surah: string, verses: string[], basmalah?: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1422;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fbf4e0';
  c.fillRect(0, 0, 1024, 1422);
  const frame = (inset: number, width: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.strokeRect(inset, inset, 1024 - inset * 2, 1422 - inset * 2);
  };
  frame(72, 52, '#14582f');
  frame(44, 5, '#c8982a');
  frame(100, 5, '#c8982a');
  c.fillStyle = '#e2b745';
  const gem = (x: number, y: number) => {
    c.beginPath();
    c.moveTo(x, y - 13); c.lineTo(x + 13, y); c.lineTo(x, y + 13); c.lineTo(x - 13, y);
    c.fill();
  };
  for (let i = 0; i <= 20; i++) { gem(72 + i * 44, 72); gem(72 + i * 44, 1350); }
  for (let i = 1; i < 29; i++) { gem(72, 72 + i * 44.07); gem(952, 72 + i * 44.07); }

  c.fillStyle = '#14582f';
  c.fillRect(150, 146, 724, 128);
  c.strokeStyle = '#c8982a';
  c.lineWidth = 5;
  c.strokeRect(162, 158, 700, 104);
  c.direction = 'rtl';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#f6d774';
  c.font = '54px "Amiri Quran"';
  c.fillText(surah, 512, 228);

  const digits = '٠١٢٣٤٥٦٧٨٩';
  const words = verses.flatMap((v, i) => {
    // Pause marks are separate tokens in the source and must stay with the word before them
    const parts = v.replace(/ (?=[\u06d6-\u06dc])/g, '\u00a0').split(' ');
    parts[parts.length - 1] += `\u00a0\u06dd${digits[i + 1]}`;
    return parts;
  });
  const top = basmalah ? 480 : 370;
  let size = 66;
  let lines: string[] = [];
  for (; size > 30; size -= 2) {
    c.font = `${size}px "Amiri Quran"`;
    lines = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (c.measureText(next).width > 730 && line) { lines.push(line); line = w; } else line = next;
    }
    lines.push(line);
    if (top + (lines.length - 1) * size * 2.05 < 1270) break;
  }
  c.fillStyle = '#1b1a16';
  if (basmalah) c.fillText(basmalah, 512, 375);
  lines.forEach((l, i) => c.fillText(l, 512, top + i * size * 2.05));

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function boardGeometry() {
  // Shape axes: x runs along the spine, y runs up the board with the hinge at 0
  const s = new THREE.Shape();
  s.moveTo(-0.86, -LEG);
  s.lineTo(-0.5, -LEG);
  s.bezierCurveTo(-0.5, -0.72, -0.2, -0.7, 0, -0.42);
  s.bezierCurveTo(0.2, -0.7, 0.5, -0.72, 0.5, -LEG);
  s.lineTo(0.86, -LEG);
  s.lineTo(0.86, 0.98);
  s.bezierCurveTo(0.7, 1.2, 0.5, 1.06, 0.36, 1.18);
  s.bezierCurveTo(0.24, 1.3, 0.1, 1.28, 0, 1.4);
  s.bezierCurveTo(-0.1, 1.28, -0.24, 1.3, -0.36, 1.18);
  s.bezierCurveTo(-0.5, 1.06, -0.7, 1.2, -0.86, 0.98);
  s.closePath();
  for (const x of [-0.62, 0.62]) {
    const hole = new THREE.Path();
    hole.moveTo(x, -0.18);
    hole.quadraticCurveTo(x + 0.13, -0.36, x, -0.6);
    hole.quadraticCurveTo(x - 0.13, -0.36, x, -0.18);
    s.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.06, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 20,
  });
  g.translate(0, 0, -0.072);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0),
  ));
  return g;
}

function pageGeometry(left: boolean) {
  const g = new THREE.PlaneGeometry(PAGE_W, PAGE_H, 40, 1);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) + PAGE_W / 2;
    const z = p.getY(i);
    p.setXYZ(i, s, COVER + swell(s) + 0.003, z);
    // The left half is the right half turned around, so its page is read from the other side
    uv.setXY(i, left ? 1 - s / PAGE_W : s / PAGE_W, left ? z / PAGE_H + 0.5 : 0.5 - z / PAGE_H);
  }
  // Laying the plane flat turns its faces downwards, so reverse the winding
  g.index!.array.reverse();
  g.computeVertexNormals();
  return g;
}

function blockGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, COVER);
  s.lineTo(PAGE_W, COVER);
  for (let i = 24; i >= 0; i--) s.lineTo((PAGE_W * i) / 24, COVER + swell((PAGE_W * i) / 24));
  const g = new THREE.ExtrudeGeometry(s, { depth: PAGE_H - 0.01, bevelEnabled: false });
  g.translate(0, 0, -PAGE_H / 2 + 0.005);
  return g;
}

function woodGrain() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#6b3d1c';
  c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 150; i++) {
    const x = Math.random() * 256;
    const bend = Math.random() * 14 - 7;
    c.strokeStyle = Math.random() < 0.6 ? 'rgba(45,21,8,0.28)' : 'rgba(166,104,54,0.22)';
    c.lineWidth = 0.6 + Math.random() * 2.4;
    c.beginPath();
    c.moveTo(x, 0);
    c.bezierCurveTo(x + bend, 170, x - bend, 340, x + bend / 2, 512);
    c.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  // Extruded shapes use world units as UVs
  texture.repeat.set(0.6, 0.4);
  return texture;
}

/* Morning light through arched windows, with coconut fronds moving outside */
function windowLight() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const c = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const frond = (x: number, y: number, len: number, angle: number) => {
    c.beginPath();
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      const a = angle + t * t * 0.9;
      const px = x + Math.cos(a) * len * t;
      const py = y + Math.sin(a) * len * t;
      const leaf = 46 * Math.sin(Math.PI * Math.min(1, t + 0.12)) + 4;
      for (const side of [-1, 1]) {
        c.moveTo(px, py);
        c.lineTo(px + Math.cos(a + side * 1.05) * leaf, py + Math.sin(a + side * 1.05) * leaf + 8);
      }
    }
    c.stroke();
  };
  const draw = (t: number) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 384, 384);
    c.fillStyle = '#fff';
    for (const x of [20, 142, 264]) {
      c.beginPath();
      c.moveTo(x, 340);
      c.lineTo(x, 150);
      c.quadraticCurveTo(x + 4, 78, x + 50, 40);
      c.quadraticCurveTo(x + 96, 78, x + 100, 150);
      c.lineTo(x + 100, 340);
      c.fill();
    }
    c.fillStyle = '#000';
    for (const x of [66, 188, 310]) c.fillRect(x, 30, 8, 320);
    c.fillRect(0, 150, 384, 8);
    c.fillRect(0, 244, 384, 8);
    c.strokeStyle = 'rgba(0,0,0,0.62)';
    c.lineWidth = 6;
    const gust = Math.sin(t * 0.55) * 0.09 + Math.sin(t * 1.3 + 1) * 0.04;
    frond(400, 20, 250, 2.5 + gust);
    frond(405, 60, 230, 2.95 + gust * 1.3);
    frond(-10, 90, 200, 0.35 - gust * 1.1);
    texture.needsUpdate = true;
  };
  return { texture, draw };
}

export async function mountRehal(canvas: HTMLCanvasElement, still: boolean) {
  const face = new FontFace('Amiri Quran', `url(${amiriQuran})`);
  document.fonts.add(await face.load());

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(WALL);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);

  const room = new THREE.MeshStandardMaterial({ color: WALL, roughness: 0.95 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), room);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const wood = new THREE.MeshStandardMaterial({ map: woodGrain(), roughness: 0.55 });
  const leather = new THREE.MeshStandardMaterial({ color: '#0f5c2b', roughness: 0.55 });
  const paper = new THREE.MeshStandardMaterial({ color: '#efe2bf', roughness: 0.9 });
  const board = boardGeometry();
  const block = blockGeometry();
  const cover = new THREE.BoxGeometry(PAGE_W + 0.05, COVER, PAGE_H + 0.09);
  cover.translate((PAGE_W + 0.05) / 2, COVER / 2, 0);

  const rehal = new THREE.Group();
  const halves = [false, true].map((left) => {
    const turn = new THREE.Group();
    const half = new THREE.Group();
    const page = new THREE.MeshStandardMaterial({
      map: left
        ? drawPage('سُورَةُ البَقَرَةِ', ayat.baqarah, ayat.fatihah[0])
        : drawPage('سُورَةُ الفَاتِحَةِ', ayat.fatihah),
      roughness: 0.85,
    });
    half.add(
      new THREE.Mesh(board, wood), new THREE.Mesh(cover, leather),
      new THREE.Mesh(block, paper), new THREE.Mesh(pageGeometry(left), page),
    );
    half.children.forEach((m) => { m.castShadow = m.receiveShadow = true; });
    if (left) turn.rotation.y = Math.PI;
    turn.add(half);
    rehal.add(turn);
    return half;
  });
  scene.add(rehal);

  scene.add(new THREE.HemisphereLight('#e8f5da', '#0a2c17', 1.1));
  const reading = new THREE.DirectionalLight('#fff1d0', 0.95);
  reading.position.set(1.5, 6, 4);
  scene.add(reading);
  const gobo = windowLight();
  const sun = new THREE.SpotLight('#ffe0a0', 620, 0, 0.5, 0.35, 2);
  sun.position.set(-5.5, 8.5, 7.5);
  sun.map = gobo.texture;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  const COUNT = 130;
  const seeds = Array.from({ length: COUNT }, () => [
    (Math.random() - 0.5) * 9, Math.random() * 4.5, (Math.random() - 0.5) * 5, Math.random() * 6.28,
  ]);
  const dust = new THREE.BufferGeometry();
  dust.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const dc = dot.getContext('2d')!;
  const glow = dc.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, 'rgba(255,236,180,1)');
  glow.addColorStop(1, 'rgba(255,236,180,0)');
  dc.fillStyle = glow;
  dc.fillRect(0, 0, 32, 32);
  const motes = new THREE.Points(dust, new THREE.PointsMaterial({
    size: 0.075, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.75,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  motes.frustumCulled = false;
  scene.add(motes);

  let distance = 8;
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    const phone = w <= 760;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit the 2.9 unit wide rehal to a share of the width, without outgrowing the height
    const perUnit = 2 * Math.tan((camera.fov * Math.PI) / 360);
    distance = Math.max(2.9 / ((phone ? 0.86 : 0.43) * perUnit * camera.aspect), 2.6 / ((phone ? 0.4 : 0.62) * perUnit));
    camera.setViewOffset(w, h, phone ? 0 : -w * 0.235, phone ? h * 0.235 : h * 0.01, w, h);
  };

  const pointer = { x: 0, y: 0 };
  let yaw = 0, pitch = 0, visible = true, frame = 0;
  let started = performance.now();
  if (!still) {
    canvas.parentElement!.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      pointer.x = e.clientX / innerWidth - 0.5;
      pointer.y = e.clientY / innerHeight - 0.5;
    });
  }

  const render = (now: number) => {
    frame = 0;
    const t = still ? 20 : (now - started) / 1000;
    const open = easeInOut((t - 0.35) / 2.1);
    const angle = CLOSED + (OPEN - CLOSED) * open;
    halves.forEach((h) => (h.rotation.z = angle));
    halves[0].parent!.position.y = halves[1].parent!.position.y = LEG * Math.sin(angle) + 0.06;

    const scrolled = still ? 0 : clamp(scrollY / canvas.clientHeight);
    yaw += (pointer.x * 0.5 - yaw) * 0.05;
    pitch += (pointer.y * 0.18 - pitch) * 0.05;
    rehal.rotation.y = -0.24 - (1 - open) * 0.9 + yaw + (still ? 0 : Math.sin(t * 0.25) * 0.05) + scrolled * 0.5;
    const tilt = 0.72 + pitch + scrolled * 0.35;
    camera.position.set(0, 0.75 + Math.sin(tilt) * distance, Math.cos(tilt) * distance);
    camera.lookAt(0, 0.75, 0);

    gobo.draw(t);
    sun.target.position.set(0.5 + Math.sin(t * 0.09) * 0.7, 0.4, -0.6);
    sun.intensity = 620 * (0.35 + 0.65 * open);

    const pos = dust.attributes.position as THREE.BufferAttribute;
    seeds.forEach(([x, y, z, s], i) => pos.setXYZ(i, x + Math.sin(t * 0.2 + s) * 0.3, (y + t * 0.05) % 4.5, z + Math.cos(t * 0.17 + s) * 0.3));
    pos.needsUpdate = true;
    renderer.render(scene, camera);
    if (visible && !still) frame = requestAnimationFrame(render);
  };
  const request = () => { if (!frame) frame = requestAnimationFrame(render); };

  new ResizeObserver(() => { resize(); request(); }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) request(); }).observe(canvas);
  resize();
  started = performance.now();
  request();
  canvas.classList.add('ready');
}
