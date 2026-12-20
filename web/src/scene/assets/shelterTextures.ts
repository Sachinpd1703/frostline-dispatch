import * as THREE from 'three';

export interface ShelterTextures {
  brick: THREE.CanvasTexture;
  woodSiding: THREE.CanvasTexture;
  apronDelivery: THREE.CanvasTexture;
  signS1: THREE.CanvasTexture;
  signS2: THREE.CanvasTexture;
  signS3: THREE.CanvasTexture;
  signDropOff: THREE.CanvasTexture;
  signPower: THREE.CanvasTexture;
}

let cached: ShelterTextures | null = null;

function makeBrickTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3d332f';
  ctx.fillRect(0, 0, 256, 256);

  const bh = 16;
  const bw = 42;
  const shades = ['#6e3b30', '#7a4236', '#5e322a', '#824739', '#67372d'];
  for (let row = 0; row < 256 / bh; row++) {
    const off = (row % 2) * (bw / 2);
    for (let col = -1; col < 256 / bw + 1; col++) {
      ctx.fillStyle = shades[(row * 7 + col * 3 + 100) % shades.length];
      ctx.fillRect(col * bw + off + 2, row * bh + 2, bw - 3, bh - 3);
    }
  }
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(200,214,229,0.07)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect((i * 83) % 256, (i * 149) % 256, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1.5);
  return tex;
}

function makeWoodSidingTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4a3d33';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    ctx.fillStyle = (x / 24) % 2 === 0 ? '#5a4a3d' : '#43372d';
    ctx.fillRect(x, 0, 22, 256);
    ctx.fillStyle = '#29201a';
    ctx.fillRect(x + 22, 0, 2, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

function makeSignTex(line1: string, line2: string, bg: string, fg: string, border: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 40px Inter, system-ui, sans-serif';
  ctx.fillText(line1, 256, line2 ? 56 : 80);
  if (line2) {
    ctx.font = '700 28px Inter, system-ui, sans-serif';
    ctx.fillText(line2, 256, 108);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeDeliveryApronTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c4d3e3';
  ctx.fillRect(0, 0, 512, 512);

  // Weathered dark asphalt delivery bay in front-center
  ctx.fillStyle = '#2d3748';
  ctx.fillRect(108, 220, 296, 250);

  // Soft snow dusting around apron edges
  for (let i = 0; i < 120; i++) {
    const x = 90 + ((i * 73) % 330);
    const y = 210 + ((i * 101) % 270);
    const r = 14 + (i % 4) * 10;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(200, 214, 229, 0.25)');
    g.addColorStop(1, 'rgba(200, 214, 229, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Painted parking stall + stencil
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
  ctx.lineWidth = 6;
  ctx.strokeRect(156, 265, 200, 175);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHELTER', 256, 330);
  ctx.fillText('DELIVERY', 256, 360);
  ctx.fillText('ONLY', 256, 390);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Lazy singleton cache for Emergency Winter Shelter campus textures */
export function getShelterTextures(): ShelterTextures {
  if (cached) return cached;
  cached = {
    brick: makeBrickTex(),
    woodSiding: makeWoodSidingTex(),
    apronDelivery: makeDeliveryApronTex(),
    signS1: makeSignTex('EMERGENCY SHELTER S1', '— PINE RIDGE —', '#dce4ec', '#1e293b', '#334155'),
    signS2: makeSignTex('EMERGENCY SHELTER S2', '— CIVIC SQUARE —', '#dce4ec', '#1e293b', '#334155'),
    signS3: makeSignTex('EMERGENCY SHELTER S3', '— RESIDENTIAL —', '#dce4ec', '#1e293b', '#334155'),
    signDropOff: makeSignTex('VOLUNTEER', 'DROP-OFF HERE', '#f59e0b', '#0f172a', '#24292e'),
    signPower: makeSignTex('EMERGENCY', 'POWER', '#eab308', '#1e293b', '#24292e'),
  };
  return cached;
}
