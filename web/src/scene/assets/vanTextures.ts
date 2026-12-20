import * as THREE from 'three';
import type { BundleCategory } from '../../types/game';

export interface VanTextures {
  liveryLeft: THREE.CanvasTexture;
  liveryRight: THREE.CanvasTexture;
  remoteLiveryLeft: THREE.CanvasTexture;
  remoteLiveryRight: THREE.CanvasTexture;
  chevrons: THREE.CanvasTexture;
  plateLocal: THREE.CanvasTexture;
  plateRemote: THREE.CanvasTexture;
  bundles: Record<BundleCategory, THREE.CanvasTexture>;
  beaconGlow: THREE.CanvasTexture;
  domeGlow: THREE.CanvasTexture;
}

let cached: VanTextures | null = null;

function makeLiveryTexture(
  mirror: boolean,
  opts: {
    baseHex: string;
    stripeSecondary: string;
    subtitle: string;
    unitNumber: string;
  }
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = opts.baseHex;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle weathered lower road-grime gradient
  const grime = ctx.createLinearGradient(0, 368, 0, 512);
  grime.addColorStop(0, 'rgba(0,0,0,0)');
  grime.addColorStop(1, 'rgba(20,16,22,0.34)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 368, 1024, 144);

  // Subtle top frost sheen
  const frost = ctx.createLinearGradient(0, 0, 0, 74);
  frost.addColorStop(0, 'rgba(226,240,255,0.20)');
  frost.addColorStop(1, 'rgba(226,240,255,0)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, 0, 1024, 74);

  // Horizontal white & accent stripes
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 295, 1024, 34);
  ctx.fillStyle = opts.stripeSecondary;
  ctx.fillRect(0, 336, 1024, 18);

  // Diagonal accent stripe near rear/cab
  ctx.save();
  if (mirror) {
    ctx.translate(1024, 0);
    ctx.scale(-1, 1);
  }
  ctx.fillStyle = '#f2efe9';
  ctx.beginPath();
  ctx.moveTo(640, 0);
  ctx.lineTo(705, 0);
  ctx.lineTo(595, 512);
  ctx.lineTo(530, 512);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = opts.stripeSecondary;
  ctx.beginPath();
  ctx.moveTo(715, 0);
  ctx.lineTo(742, 0);
  ctx.lineTo(632, 512);
  ctx.lineTo(605, 512);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp un-mirrored lettering on both sides
  const tx = mirror ? 40 : 68;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 84px Inter, system-ui, sans-serif';
  ctx.fillText('FROSTLINE', tx, 150);
  ctx.fillText('DISPATCH', tx, 232);

  ctx.fillStyle = '#fef3c7';
  ctx.font = '700 32px Inter, system-ui, sans-serif';
  ctx.fillText(opts.subtitle, tx, 415);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 72px ui-monospace, monospace';
  ctx.fillText(opts.unitNumber, mirror ? 840 : 815, 430);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function makeChevronTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2b830';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1a1e24';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 56, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makePlateTexture(label: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 66px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 88);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeBundleTexture(hex: string, label: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);

  // Fabric vignette shading
  const g = ctx.createRadialGradient(128, 128, 30, 128, 128, 160);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Crossed dark nylon straps
  ctx.fillStyle = 'rgba(20, 24, 30, 0.72)';
  ctx.fillRect(42, 0, 22, 256);
  ctx.fillRect(192, 0, 22, 256);
  ctx.fillRect(0, 118, 256, 20);

  // White shipping tag
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(74, 88, 108, 80);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 21px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 136);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeRadialGlowTexture(stops: Array<[number, string]>): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  for (const [offset, color] of stops) {
    g.addColorStop(offset, color);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Lazy singleton cache for Unit 04 & remote support van procedural textures */
export function getVanTextures(): VanTextures {
  if (cached) return cached;

  const localOpts = {
    baseHex: '#b0322c',
    stripeSecondary: '#f2b830',
    subtitle: 'VOLUNTEER SUPPLY UNIT',
    unitNumber: '04',
  };
  const remoteOpts = {
    baseHex: '#5b21b6',
    stripeSecondary: '#2dd4bf',
    subtitle: 'SUPPORT UNIT',
    unitNumber: '02',
  };

  cached = {
    liveryLeft: makeLiveryTexture(false, localOpts),
    liveryRight: makeLiveryTexture(true, localOpts),
    remoteLiveryLeft: makeLiveryTexture(false, remoteOpts),
    remoteLiveryRight: makeLiveryTexture(true, remoteOpts),
    chevrons: makeChevronTexture(),
    plateLocal: makePlateTexture('FD-04'),
    plateRemote: makePlateTexture('FD-02'),
    bundles: {
      blankets: makeBundleTexture('#e69f28', 'BLANKET'),
      jackets: makeBundleTexture('#2f8f9d', 'JACKET'),
      coats: makeBundleTexture('#d96b5c', 'KIDS'),
    },
    beaconGlow: makeRadialGlowTexture([
      [0, 'rgba(255, 210, 96, 0.95)'],
      [0.35, 'rgba(245, 158, 11, 0.52)'],
      [0.7, 'rgba(245, 158, 11, 0.14)'],
      [1, 'rgba(245, 158, 11, 0)'],
    ]),
    domeGlow: makeRadialGlowTexture([
      [0, 'rgba(255, 224, 150, 0.72)'],
      [0.5, 'rgba(255, 198, 102, 0.25)'],
      [1, 'rgba(255, 180, 80, 0)'],
    ]),
  };

  return cached;
}
