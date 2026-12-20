import * as THREE from 'three';

export interface VolunteerTexturePack {
  parkaFront: THREE.CanvasTexture;
  parkaBack: THREE.CanvasTexture;
  beanie: THREE.CanvasTexture;
  pants: THREE.CanvasTexture;
  beamGradient: THREE.CanvasTexture;
}

let cachedPack: VolunteerTexturePack | null = null;

function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toTex(c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createParkaFrontTex(): THREE.CanvasTexture {
  const rng = makeRng(22);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#ff5c2e');
  bg.addColorStop(0.55, '#f04b20');
  bg.addColorStop(1, '#cf3a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(80, 16, 4, 0.25)';
  [55, 112, 170, 222].forEach((y) => ctx.fillRect(0, y, 256, 3));

  const bar = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#E6C200';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x, y + h * 0.28, w, h * 0.44);
  };
  bar(0, 89, 256, 17);
  bar(0, 206, 256, 17);
  ctx.fillStyle = '#E6C200';
  ctx.fillRect(64, 0, 15, 98);
  ctx.fillRect(177, 0, 15, 98);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(68, 0, 7, 98);
  ctx.fillRect(181, 0, 7, 98);

  // Storm flap & snaps
  ctx.fillStyle = '#d93f17';
  ctx.fillRect(118, 0, 20, 256);
  ctx.strokeStyle = 'rgba(40, 10, 2, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(118, 0, 20, 256);
  ctx.fillStyle = '#363d48';
  [30, 65, 100, 138, 178, 218].forEach((y) => {
    ctx.beginPath();
    ctx.arc(128, y, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  // Chest name tape & blue dispatch badge
  ctx.fillStyle = '#232D3F';
  ctx.fillRect(46, 63, 48, 16);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 7px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VOLUNTEER', 70, 71);

  ctx.fillStyle = '#2563eb';
  ctx.fillRect(162, 63, 44, 16);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('DISPATCH', 184, 71);

  // Pocket flaps
  ctx.strokeStyle = 'rgba(50, 15, 5, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 145, 59, 41);
  ctx.strokeRect(171, 145, 59, 41);

  // Frost speckles
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(220, 232, 245, ${0.08 + rng() * 0.22})`;
    ctx.fillRect(rng() * 256, 165 + rng() * 91, 2, 2);
  }
  return toTex(c, true);
}

function createParkaBackTex(): THREE.CanvasTexture {
  const rng = makeRng(33);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#ff5c2e');
  bg.addColorStop(0.6, '#f04b20');
  bg.addColorStop(1, '#c93812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(80, 16, 4, 0.22)';
  [58, 120, 180, 222].forEach((y) => ctx.fillRect(0, y, 256, 3));

  ctx.fillStyle = '#E6C200';
  ctx.fillRect(0, 116, 256, 16);
  ctx.fillRect(0, 206, 256, 16);
  ctx.fillRect(36, 0, 14, 222);
  ctx.fillRect(206, 0, 14, 222);
  ctx.fillStyle = '#eef2f7';
  ctx.fillRect(0, 120, 256, 8);
  ctx.fillRect(0, 210, 256, 8);
  ctx.fillRect(40, 0, 6, 222);
  ctx.fillRect(210, 0, 6, 222);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 28px Inter, sans-serif';
  ctx.fillText('FROSTLINE', 128, 64);
  ctx.fillText('DISPATCH', 128, 92);

  ctx.fillStyle = '#18202c';
  ctx.font = '800 16px Inter, sans-serif';
  ctx.fillText('VOLUNTEER', 128, 154);
  ctx.font = '700 10px Inter, sans-serif';
  ctx.fillText('EMERGENCY SUPPLY', 128, 172);

  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(220, 234, 248, ${0.1 + rng() * 0.24})`;
    ctx.fillRect(rng() * 256, 150 + rng() * 106, 2, 2);
  }
  return toTex(c, true);
}

function createBeanieTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#253145';
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(x, 0, 2, 128);
  }
  ctx.fillStyle = '#e06024';
  ctx.fillRect(0, 63, 256, 18);
  ctx.fillStyle = '#1a2333';
  for (let x = 0; x < 256; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x + 8, 64);
    ctx.lineTo(x + 15, 72);
    ctx.lineTo(x + 8, 80);
    ctx.lineTo(x + 1, 72);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#738294';
  for (let x = 0; x < 256; x += 16) {
    ctx.beginPath();
    ctx.arc(x + 8, 72, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#d95820';
  ctx.fillRect(0, 24, 256, 7);
  ctx.fillStyle = '#7c8b9c';
  ctx.fillRect(0, 33, 256, 4);
  return toTex(c, true);
}

function createPantsTex(): THREE.CanvasTexture {
  const rng = makeRng(55);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#232D3F';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(218, 230, 244, ${rng() * 0.22})`;
    ctx.fillRect(rng() * 128, 85 + rng() * 43, 2, 2);
  }
  return toTex(c, true);
}

function createBeamGradientTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255, 245, 205, 0.48)');
  g.addColorStop(0.4, 'rgba(255, 232, 175, 0.18)');
  g.addColorStop(1, 'rgba(255, 225, 160, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  return toTex(c, true);
}

export function getVolunteerTextures(): VolunteerTexturePack {
  if (cachedPack) return cachedPack;
  cachedPack = {
    parkaFront: createParkaFrontTex(),
    parkaBack: createParkaBackTex(),
    beanie: createBeanieTex(),
    pants: createPantsTex(),
    beamGradient: createBeamGradientTex(),
  };
  return cachedPack;
}
