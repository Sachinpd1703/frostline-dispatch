import * as THREE from 'three';

export interface HubTextures {
  corrugatedSteel: THREE.CanvasTexture;
  roofTin: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  hazardCurb: THREE.CanvasTexture;
  bayDoor: THREE.CanvasTexture;
  palletWood: THREE.CanvasTexture;
  cardboard: THREE.CanvasTexture;
  chainLink: THREE.CanvasTexture;
  containerRed: THREE.CanvasTexture;
  containerBlue: THREE.CanvasTexture;
  containerGreen: THREE.CanvasTexture;
  signH0: THREE.CanvasTexture;
  signDispatch: THREE.CanvasTexture;
  signMaint: THREE.CanvasTexture;
  signAnnex: THREE.CanvasTexture;
  apronMarkings: THREE.CanvasTexture;
  sodiumGlow: THREE.CanvasTexture;
  officeScreen: THREE.CanvasTexture;
  officeScreenCtx: CanvasRenderingContext2D;
}

let cached: HubTextures | null = null;

function makeCorrugatedTex(base: string, ribDark: string, ribLight: string, rustTint?: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = ribDark;
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = ribLight;
    ctx.fillRect(x + 6, 0, 4, 256);
  }
  if (rustTint) {
    const g = ctx.createLinearGradient(0, 175, 0, 256);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, rustTint);
    ctx.fillStyle = g;
    ctx.fillRect(0, 175, 256, 81);
  }
  // Subtle top frost dusting
  const frost = ctx.createLinearGradient(0, 0, 0, 40);
  frost.addColorStop(0, 'rgba(200, 214, 229, 0.30)');
  frost.addColorStop(1, 'rgba(200, 214, 229, 0)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, 0, 256, 40);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeRoofTinTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#475360';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = '#36404a';
    ctx.fillRect(x, 0, 3, 256);
    ctx.fillStyle = '#5c6a78';
    ctx.fillRect(x + 4, 0, 2, 256);
  }
  // Patchy snow accumulation streaks
  for (let i = 0; i < 18; i++) {
    const sx = (i * 53) % 256;
    const sy = (i * 71) % 256;
    const r = 24 + (i % 4) * 14;
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
    g.addColorStop(0, 'rgba(218, 232, 246, 0.85)');
    g.addColorStop(1, 'rgba(218, 232, 246, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeConcreteTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#737c86';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = (i * 97) % 256;
    const y = (i * 157) % 256;
    const light = i % 3 === 0;
    ctx.fillStyle = light ? 'rgba(200,210,222,0.12)' : 'rgba(28,36,48,0.14)';
    ctx.fillRect(x, y, 4 + (i % 5), 4 + (i % 4));
  }
  // Expansion joint grid
  ctx.strokeStyle = 'rgba(30, 38, 48, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeRect(128, 128, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeHazardCurbTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d99c26';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1f242c';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

function makeBayDoorTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#ffd47e');
  grad.addColorStop(0.55, '#d98c24');
  grad.addColorStop(1, '#9c6216');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = 'rgba(40, 24, 8, 0.35)';
    ctx.fillRect(0, y, 256, 3);
    ctx.fillStyle = 'rgba(255, 240, 200, 0.25)';
    ctx.fillRect(0, y + 3, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePalletWoodTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c4632';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 4; y < 128; y += 22) {
    ctx.fillStyle = y % 44 === 4 ? '#9e7e60' : '#8c6f54';
    ctx.fillRect(0, y, 128, 16);
    ctx.fillStyle = 'rgba(220,234,248,0.16)';
    ctx.fillRect(0, y, 128, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCardboardTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b5936b';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#c5a47c';
  ctx.fillRect(6, 6, 116, 116);
  // Taped center seam + shipping stamp
  ctx.fillStyle = 'rgba(130, 96, 56, 0.55)';
  ctx.fillRect(0, 58, 128, 12);
  ctx.fillRect(58, 0, 12, 128);
  ctx.strokeStyle = '#4a3520';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 82, 34, 24);
  ctx.fillStyle = '#4a3520';
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText('DONATE', 20, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChainLinkTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.strokeStyle = 'rgba(165, 180, 196, 0.85)';
  ctx.lineWidth = 2.6;
  for (let i = -64; i <= 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 64, 64);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + 64, 0);
    ctx.lineTo(i, 64);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 2);
  return tex;
}

function makeSignTex(text: string, bg: string, fg: string, border: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 88);
  ctx.fillStyle = fg;
  ctx.font = '900 36px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeApronMarkingsTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c6672';
  ctx.fillRect(0, 0, 512, 256);
  // Subtle concrete wear + snow drift rim
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(195,212,232,0.08)' : 'rgba(20,28,38,0.12)';
    ctx.fillRect((i * 89) % 512, (i * 131) % 256, 12, 6);
  }
  // White parking bay lines (BAY 1 & BAY 2)
  ctx.strokeStyle = 'rgba(226, 236, 248, 0.72)';
  ctx.lineWidth = 6;
  ctx.strokeRect(64, 18, 120, 175);
  ctx.strokeRect(204, 18, 120, 175);
  // Diagonal safety hatch box beside office stairs
  ctx.save();
  ctx.beginPath();
  ctx.rect(344, 18, 92, 118);
  ctx.clip();
  ctx.strokeStyle = 'rgba(242, 184, 48, 0.65)';
  ctx.lineWidth = 6;
  for (let i = -120; i < 240; i += 22) {
    ctx.beginPath();
    ctx.moveTo(344 + i, 18);
    ctx.lineTo(344 + i - 90, 136);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(242, 184, 48, 0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(344, 18, 92, 118);

  // Stenciled BAY 1 & BAY 2 labels
  ctx.fillStyle = 'rgba(242, 245, 250, 0.78)';
  ctx.font = '800 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BAY 1', 124, 224);
  ctx.fillText('BAY 2', 264, 224);

  // Subtle curved tire tracks out the south gate
  ctx.strokeStyle = 'rgba(25, 32, 42, 0.34)';
  ctx.lineWidth = 10;
  for (const bx of [104, 144, 244, 284]) {
    ctx.beginPath();
    ctx.moveTo(bx, 20);
    ctx.quadraticCurveTo(bx, 185, 256 + (bx - 194) * 0.45, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeSodiumGlowTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 196, 102, 0.72)');
  g.addColorStop(0.45, 'rgba(255, 168, 60, 0.28)');
  g.addColorStop(1, 'rgba(255, 160, 48, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Lazy singleton cache for Collection Point H0 textures matching texture-refernece.png */
export function getHubTextures(): HubTextures {
  if (cached) return cached;

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 256;
  screenCanvas.height = 128;
  const screenCtx = screenCanvas.getContext('2d')!;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;

  cached = {
    corrugatedSteel: makeCorrugatedTex('#586776', '#3d4854', '#748494', 'rgba(110, 56, 36, 0.28)'),
    roofTin: makeRoofTinTex(),
    concrete: makeConcreteTex(),
    hazardCurb: makeHazardCurbTex(),
    bayDoor: makeBayDoorTex(),
    palletWood: makePalletWoodTex(),
    cardboard: makeCardboardTex(),
    chainLink: makeChainLinkTex(),
    containerRed: makeCorrugatedTex('#8c3e32', '#682b22', '#a85245', 'rgba(40, 20, 14, 0.28)'),
    containerBlue: makeCorrugatedTex('#385573', '#273d54', '#4e7196', 'rgba(30, 36, 48, 0.25)'),
    containerGreen: makeCorrugatedTex('#3b5d4f', '#284237', '#4e7565', 'rgba(30, 36, 30, 0.24)'),
    signH0: makeSignTex('COLLECTION POINT H0', '#cbd5e1', '#1e242b', '#4c5760'),
    signDispatch: makeSignTex('SUPPLY & DISPATCH', '#cbd5e1', '#1e242b', '#4c5760'),
    signMaint: makeSignTex('MAINTENANCE BAY — SPARES', '#2d333b', '#f8fafc', '#d98c24'),
    signAnnex: makeSignTex('ANNEX B — OVERFLOW STORAGE', '#cbd5e1', '#1e242b', '#d98c24'),
    apronMarkings: makeApronMarkingsTex(),
    sodiumGlow: makeSodiumGlowTex(),
    officeScreen: screenTex,
    officeScreenCtx: screenCtx,
  };

  drawOfficeScreen(cached, 0, 'S1', 100, false);
  return cached;
}

/** Updates the live Dispatch Office digital display texture (called only on store updates, never in useFrame) */
export function drawOfficeScreen(
  tex: HubTextures,
  readyCount: number,
  urgentLabel: string,
  urgentWarmth: number,
  coldWave: boolean
): void {
  const ctx = tex.officeScreenCtx;
  ctx.fillStyle = '#0c1524';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = coldWave ? '#f43f5e' : '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 16px ui-monospace, monospace';
  ctx.fillText('H0 DISPATCH QUEUE', 16, 28);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 28px ui-monospace, monospace';
  ctx.fillText(`READY: ${readyCount}`, 16, 62);

  ctx.fillStyle = urgentWarmth < 40 || coldWave ? '#fb7185' : '#34d399';
  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.fillText(`URGENT: ${urgentLabel} (${urgentWarmth}%)`, 16, 94);

  if (coldWave) {
    ctx.fillStyle = '#f43f5e';
    ctx.font = 'bold 14px ui-monospace, monospace';
    ctx.fillText('COLD WAVE 2X ACTIVE', 16, 114);
  }
  tex.officeScreen.needsUpdate = true;
}
