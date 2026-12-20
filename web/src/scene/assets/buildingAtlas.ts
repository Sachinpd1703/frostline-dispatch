import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type AtlasTile =
  | 'brickRed'
  | 'brickCivic'
  | 'log'
  | 'vWood'
  | 'limestone'
  | 'stone'
  | 'stucco'
  | 'slateRoof'
  | 'corrugated'
  | 'rollDoor'
  | 'hazard'
  | 'snow'
  | 'awningStripe'
  | 'smooth'
  | 'winLit'
  | 'winTall'
  | 'winDim'
  | 'solar'
  | 'clockFace'
  | 'beaconAmber'
  | 'beaconRed';

interface UVRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

const ATLAS_SIZE = 1024;
const CELL = 256;
const GUTTER = 8;
const INNER = CELL - GUTTER * 2; // 240

/** Copy 1px border out into gutters so mipmaps/bilinear filtering never bleed across cells */
function bleedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pad: number) {
  // Left & Right strips
  ctx.drawImage(ctx.canvas, x, y, 1, h, x - pad, y, pad, h);
  ctx.drawImage(ctx.canvas, x + w - 1, y, 1, h, x + w, y, pad, h);
  // Top & Bottom strips (includes filled left/right corners!)
  ctx.drawImage(ctx.canvas, x - pad, y, w + pad * 2, 1, x - pad, y - pad, w + pad * 2, pad);
  ctx.drawImage(ctx.canvas, x - pad, y + h - 1, w + pad * 2, 1, x - pad, y + h, w + pad * 2, pad);
}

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

function cellOrigin(col: number, row: number): [number, number] {
  return [col * CELL + GUTTER, row * CELL + GUTTER];
}

function pxToUvRect(x: number, y: number, w: number, h: number, inset = 2): UVRect {
  const x0 = x + inset;
  const x1 = x + w - inset;
  const y0 = y + inset;
  const y1 = y + h - inset;
  return {
    u0: x0 / ATLAS_SIZE,
    u1: x1 / ATLAS_SIZE,
    v0: 1 - y1 / ATLAS_SIZE,
    v1: 1 - y0 / ATLAS_SIZE,
  };
}

const TILE_RECTS: Record<AtlasTile, UVRect> = {
  brickRed: pxToUvRect(0 * CELL + GUTTER, 0 * CELL + GUTTER, INNER, INNER),
  brickCivic: pxToUvRect(1 * CELL + GUTTER, 0 * CELL + GUTTER, INNER, INNER),
  log: pxToUvRect(2 * CELL + GUTTER, 0 * CELL + GUTTER, INNER, INNER),
  vWood: pxToUvRect(3 * CELL + GUTTER, 0 * CELL + GUTTER, INNER, INNER),

  limestone: pxToUvRect(0 * CELL + GUTTER, 1 * CELL + GUTTER, INNER, INNER),
  stone: pxToUvRect(1 * CELL + GUTTER, 1 * CELL + GUTTER, INNER, INNER),
  stucco: pxToUvRect(2 * CELL + GUTTER, 1 * CELL + GUTTER, INNER, INNER),
  slateRoof: pxToUvRect(3 * CELL + GUTTER, 1 * CELL + GUTTER, INNER, INNER),

  corrugated: pxToUvRect(0 * CELL + GUTTER, 2 * CELL + GUTTER, INNER, INNER),
  rollDoor: pxToUvRect(1 * CELL + GUTTER, 2 * CELL + GUTTER, INNER, 112),
  hazard: pxToUvRect(1 * CELL + GUTTER, 2 * CELL + GUTTER + 128, INNER, 112),
  snow: pxToUvRect(2 * CELL + GUTTER, 2 * CELL + GUTTER, INNER, INNER),
  awningStripe: pxToUvRect(3 * CELL + GUTTER, 2 * CELL + GUTTER, INNER, 112),
  smooth: pxToUvRect(3 * CELL + GUTTER, 2 * CELL + GUTTER + 128, INNER, 112),

  winLit: pxToUvRect(0 * CELL + GUTTER, 3 * CELL + GUTTER, INNER, INNER),
  winTall: pxToUvRect(1 * CELL + GUTTER, 3 * CELL + GUTTER, INNER, INNER),
  winDim: pxToUvRect(2 * CELL + GUTTER, 3 * CELL + GUTTER, INNER, INNER),

  solar: pxToUvRect(3 * CELL + GUTTER, 3 * CELL + GUTTER, 112, 112),
  clockFace: pxToUvRect(3 * CELL + GUTTER + 128, 3 * CELL + GUTTER, 112, 112),
  beaconAmber: pxToUvRect(3 * CELL + GUTTER, 3 * CELL + GUTTER + 128, 112, 112),
  beaconRed: pxToUvRect(3 * CELL + GUTTER + 128, 3 * CELL + GUTTER + 128, 112, 112),
};

export interface BuildingAtlasPack {
  material: THREE.MeshStandardMaterial;
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

let cachedAtlas: BuildingAtlasPack | null = null;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function drawBrick(
  dc: CanvasRenderingContext2D,
  bc: CanvasRenderingContext2D,
  rc: CanvasRenderingContext2D,
  col: number,
  row: number,
  shades: string[],
  mortar: string,
  roughByte: number,
  seed: number
) {
  const [ox, oy] = cellOrigin(col, row);
  const rng = makeRng(seed);
  dc.fillStyle = mortar;
  dc.fillRect(ox, oy, INNER, INNER);
  bc.fillStyle = '#2c2c2c';
  bc.fillRect(ox, oy, INNER, INNER);
  rc.fillStyle = `rgb(${roughByte},${roughByte},${roughByte})`;
  rc.fillRect(ox, oy, INNER, INNER);

  const bh = 20;
  const bw = 40;
  for (let r = 0; r < INNER / bh; r++) {
    const off = (r % 2) * (bw / 2);
    for (let k = -1; k < INNER / bw + 1; k++) {
      const bx = Math.max(ox, ox + k * bw + off + 1.5);
      const bx1 = Math.min(ox + INNER, ox + k * bw + off + bw - 1.5);
      if (bx1 <= bx) continue;
      dc.fillStyle = shades[Math.floor(rng() * shades.length)];
      dc.fillRect(bx, oy + r * bh + 1.5, bx1 - bx, bh - 3);
      const bv = Math.floor(170 + rng() * 68);
      bc.fillStyle = `rgb(${bv},${bv},${bv})`;
      bc.fillRect(bx, oy + r * bh + 1.5, bx1 - bx, bh - 3);
    }
  }
  for (let i = 0; i < 420; i++) {
    dc.fillStyle = rng() > 0.5 ? 'rgba(216,228,242,0.08)' : 'rgba(0,0,0,0.09)';
    dc.fillRect(ox + rng() * INNER, oy + rng() * INNER, 3, 2);
  }
  bleedRect(dc, ox, oy, INNER, INNER, GUTTER);
  bleedRect(bc, ox, oy, INNER, INNER, GUTTER);
  bleedRect(rc, ox, oy, INNER, INNER, GUTTER);
}

function drawWindowCell(
  dc: CanvasRenderingContext2D,
  bc: CanvasRenderingContext2D,
  rc: CanvasRenderingContext2D,
  ec: CanvasRenderingContext2D,
  col: number,
  row: number,
  lit: boolean,
  panesX: number,
  panesY: number,
  emissiveTop: string,
  emissiveBot: string
) {
  const [ox, oy] = cellOrigin(col, row);
  const frameHex = '#2a221c';
  dc.fillStyle = frameHex;
  dc.fillRect(ox, oy, INNER, INNER);
  bc.fillStyle = '#d8d8d8';
  bc.fillRect(ox, oy, INNER, INNER);
  rc.fillStyle = lit ? '#363636' : '#242424';
  rc.fillRect(ox, oy, INNER, INNER);
  ec.fillStyle = '#000000';
  ec.fillRect(ox, oy, INNER, INNER);

  const pad = 16;
  const gx = ox + pad;
  const gy = oy + pad;
  const gw = INNER - pad * 2;
  const gh = INNER - pad * 2;

  const dg = dc.createLinearGradient(0, gy, 0, gy + gh);
  if (lit) {
    dg.addColorStop(0, '#fff0b8');
    dg.addColorStop(0.55, '#ffc25c');
    dg.addColorStop(1, '#e88f2e');
  } else {
    dg.addColorStop(0, '#365270');
    dg.addColorStop(1, '#142334');
  }
  dc.fillStyle = dg;
  dc.fillRect(gx, gy, gw, gh);
  bc.fillStyle = '#505050';
  bc.fillRect(gx, gy, gw, gh);

  if (lit) {
    const eg = ec.createLinearGradient(0, gy, 0, gy + gh);
    eg.addColorStop(0, emissiveTop);
    eg.addColorStop(1, emissiveBot);
    ec.fillStyle = eg;
    ec.fillRect(gx, gy, gw, gh);
  } else {
    ec.fillStyle = '#0d1a2c';
    ec.fillRect(gx, gy, gw, gh);
  }

  // Mullions block glow & bump slightly forward
  dc.fillStyle = frameHex;
  bc.fillStyle = '#dcdcdc';
  ec.fillStyle = '#000000';
  for (let i = 1; i < panesX; i++) {
    const mx = ox + (INNER / panesX) * i - 4;
    dc.fillRect(mx, gy, 8, gh);
    bc.fillRect(mx, gy, 8, gh);
    ec.fillRect(mx, gy, 8, gh);
  }
  for (let j = 1; j < panesY; j++) {
    const my = oy + (INNER / panesY) * j - 4;
    dc.fillRect(gx, my, gw, 8);
    bc.fillRect(gx, my, gw, 8);
    ec.fillRect(gx, my, gw, 8);
  }
  bleedRect(dc, ox, oy, INNER, INNER, GUTTER);
  bleedRect(bc, ox, oy, INNER, INNER, GUTTER);
  bleedRect(rc, ox, oy, INNER, INNER, GUTTER);
  bleedRect(ec, ox, oy, INNER, INNER, GUTTER);
}

export function getBuildingAtlas(): BuildingAtlasPack {
  if (cachedAtlas) return cachedAtlas;

  const [dCan, dc] = makeCanvas(ATLAS_SIZE, ATLAS_SIZE);
  const [bCan, bc] = makeCanvas(ATLAS_SIZE, ATLAS_SIZE);
  const [rCan, rc] = makeCanvas(ATLAS_SIZE, ATLAS_SIZE);
  const [eCan, ec] = makeCanvas(ATLAS_SIZE, ATLAS_SIZE);

  // Neutral dark base fill so gutters start clean
  dc.fillStyle = '#334155';
  dc.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  bc.fillStyle = '#808080';
  bc.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  rc.fillStyle = '#d4d4d4';
  rc.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  ec.fillStyle = '#000000';
  ec.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  // (0,0) Red Brick (slightly light neutral so vertexColors tint richly)
  drawBrick(dc, bc, rc, 0, 0, ['#b89c94', '#c9aba2', '#a88c84', '#d4b8af'], '#665b56', 224, 101);
  // (1,0) Civic Brick
  drawBrick(dc, bc, rc, 1, 0, ['#c4a298', '#b08e84', '#cfaea3', '#a38278'], '#706560', 218, 109);

  // (2,0) Stacked Horizontal Logs (neutral wood shade tinted by vertexColor)
  {
    const [ox, oy] = cellOrigin(2, 0);
    const rng = makeRng(202);
    rc.fillStyle = '#dedede';
    rc.fillRect(ox, oy, INNER, INNER);
    const logH = 30;
    for (let y = 0; y < INNER; y += logH) {
      const g = dc.createLinearGradient(0, oy + y, 0, oy + y + logH);
      g.addColorStop(0, '#6a584a');
      g.addColorStop(0.24, '#c9b4a0');
      g.addColorStop(0.55, rng() > 0.5 ? '#d9c4af' : '#cab49e');
      g.addColorStop(0.84, '#a6907c');
      g.addColorStop(1, '#4a3b30');
      dc.fillStyle = g;
      dc.fillRect(ox, oy + y, INNER, logH);

      const bg = bc.createLinearGradient(0, oy + y, 0, oy + y + logH);
      bg.addColorStop(0, '#161616');
      bg.addColorStop(0.5, '#f0f0f0');
      bg.addColorStop(1, '#161616');
      bc.fillStyle = bg;
      bc.fillRect(ox, oy + y, INNER, logH);

      for (let i = 0; i < 10; i++) {
        dc.fillStyle = rng() > 0.5 ? 'rgba(30,18,10,0.2)' : 'rgba(255,240,220,0.12)';
        dc.fillRect(ox, oy + y + rng() * logH, INNER, 1.5);
      }
    }
    bleedRect(dc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(bc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(rc, ox, oy, INNER, INNER, GUTTER);
  }

  // (3,0) Vertical Timber Planks (neutral -> tints light/dark wood, doors, fences)
  {
    const [ox, oy] = cellOrigin(3, 0);
    const rng = makeRng(303);
    dc.fillStyle = '#605246';
    dc.fillRect(ox, oy, INNER, INNER);
    bc.fillStyle = '#242424';
    bc.fillRect(ox, oy, INNER, INNER);
    rc.fillStyle = '#dcdcdc';
    rc.fillRect(ox, oy, INNER, INNER);
    for (let x = 0; x < INNER; x += 20) {
      dc.fillStyle = rng() > 0.45 ? '#d4c8bc' : '#beb2a6';
      dc.fillRect(ox + x, oy, 18, INNER);
      bc.fillStyle = '#d4d4d4';
      bc.fillRect(ox + x, oy, 18, INNER);
      for (let i = 0; i < 10; i++) {
        dc.fillStyle = rng() > 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,250,240,0.08)';
        dc.fillRect(ox + x + rng() * 16, oy, 1.5, INNER);
      }
    }
    bleedRect(dc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(bc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(rc, ox, oy, INNER, INNER, GUTTER);
  }

  // (0,1) Ashlar Limestone
  {
    const [ox, oy] = cellOrigin(0, 1);
    const rng = makeRng(404);
    dc.fillStyle = '#999288';
    dc.fillRect(ox, oy, INNER, INNER);
    bc.fillStyle = '#383838';
    bc.fillRect(ox, oy, INNER, INNER);
    rc.fillStyle = '#d4d4d4';
    rc.fillRect(ox, oy, INNER, INNER);
    const tones = ['#e2ddd4', '#ede8df', '#d4cec4', '#dcd6cc'];
    for (let r = 0; r < 8; r++) {
      const y = oy + r * 30;
      const off = (r % 2) * 30;
      for (let k = -1; k < 5; k++) {
        const bx = Math.max(ox, ox + k * 60 + off + 2);
        const bx1 = Math.min(ox + INNER, ox + k * 60 + off + 58);
        if (bx1 <= bx) continue;
        dc.fillStyle = tones[Math.floor(rng() * tones.length)];
        dc.fillRect(bx, y + 2, bx1 - bx, 26);
        bc.fillStyle = '#dedede';
        bc.fillRect(bx, y + 2, bx1 - bx, 26);
      }
    }
    for (let i = 0; i < 420; i++) {
      dc.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(40,35,28,0.08)';
      dc.fillRect(ox + rng() * INNER, oy + rng() * INNER, 3, 3);
    }
    bleedRect(dc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(bc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(rc, ox, oy, INNER, INNER, GUTTER);
  }

  // (1,1) Fieldstone Cobble
  {
    const [ox, oy] = cellOrigin(1, 1);
    const rng = makeRng(505);
    dc.fillStyle = '#70757c';
    dc.fillRect(ox, oy, INNER, INNER);
    bc.fillStyle = '#282828';
    bc.fillRect(ox, oy, INNER, INNER);
    rc.fillStyle = '#e8e8e8';
    rc.fillRect(ox, oy, INNER, INNER);
    const tones = ['#d2cdc3', '#babfc4', '#a8a6a0', '#dcd8d0', '#969ca3'];
    dc.save();
    bc.save();
    dc.beginPath();
    dc.rect(ox, oy, INNER, INNER);
    dc.clip();
    bc.beginPath();
    bc.rect(ox, oy, INNER, INNER);
    bc.clip();
    for (let i = 0; i < 82; i++) {
      const x = ox + rng() * INNER;
      const y = oy + rng() * INNER;
      const w = 24 + rng() * 34;
      const h = 16 + rng() * 24;
      dc.fillStyle = tones[Math.floor(rng() * tones.length)];
      dc.beginPath();
      dc.roundRect(x - w / 2, y - h / 2, w, h, 7);
      dc.fill();
      dc.strokeStyle = 'rgba(40,42,46,0.45)';
      dc.lineWidth = 2;
      dc.stroke();
      const bv = Math.floor(155 + rng() * 82);
      bc.fillStyle = `rgb(${bv},${bv},${bv})`;
      bc.beginPath();
      bc.roundRect(x - w / 2, y - h / 2, w, h, 7);
      bc.fill();
    }
    dc.restore();
    bc.restore();
    bleedRect(dc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(bc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(rc, ox, oy, INNER, INNER, GUTTER);
  }

  // (2,1) Stucco Plaster (neutral light alabaster -> tinted cleanly by vertex colors!)
  {
    const [ox, oy] = cellOrigin(2, 1);
    const rng = makeRng(606);
    dc.fillStyle = '#e6e2da';
    dc.fillRect(ox, oy, INNER, INNER);
    bc.fillStyle = '#999999';
    bc.fillRect(ox, oy, INNER, INNER);
    rc.fillStyle = '#e4e4e4';
    rc.fillRect(ox, oy, INNER, INNER);
    for (let i = 0; i < 1600; i++) {
      const x = ox + rng() * INNER;
      const y = oy + rng() * INNER;
      const s = 2 + rng() * 4;
      dc.fillStyle = rng() > 0.5 ? 'rgba(255,255,250,0.08)' : 'rgba(55,48,38,0.08)';
      dc.fillRect(x, y, s, s);
      bc.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)';
      bc.fillRect(x, y, s, s);
    }
    bleedRect(dc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(bc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(rc, ox, oy, INNER, INNER, GUTTER);
  }

  // (3,1) Slate Roof Shingles (neutral -> tints dark slate, oxidized copper, charcoal)
  {
    const [ox, oy] = cellOrigin(3, 1);
    const rng = makeRng(808);
    dc.fillStyle = '#6c7480';
    dc.fillRect(ox, oy, INNER, INNER);
    bc.fillStyle = '#242424';
    bc.fillRect(ox, oy, INNER, INNER);
    rc.fillStyle = '#c8c8c8';
    rc.fillRect(ox, oy, INNER, INNER);
    const shades = ['#b4bcc8', '#c4cdd9', '#9ea7b4', '#d0d8e4'];
    for (let r = 0; r < 15; r++) {
      const off = (r % 2) * 16;
      for (let k = -1; k < 9; k++) {
        const bx = Math.max(ox, ox + k * 32 + off + 1);
        const bx1 = Math.min(ox + INNER, ox + k * 32 + off + 31);
        if (bx1 <= bx) continue;
        dc.fillStyle = shades[Math.floor(rng() * shades.length)];
        dc.fillRect(bx, oy + r * 16 + 1, bx1 - bx, 14);
        bc.fillStyle = '#dcdcdc';
        bc.fillRect(bx, oy + r * 16 + 1, bx1 - bx, 14);
      }
    }
    bleedRect(dc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(bc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(rc, ox, oy, INNER, INNER, GUTTER);
  }

  // (0,2) Corrugated Metal (neutral -> tints steel, tin roof, red/teal containers)
  {
    const [ox, oy] = cellOrigin(0, 2);
    const rng = makeRng(707);
    dc.fillStyle = '#cfd6de';
    dc.fillRect(ox, oy, INNER, INNER);
    bc.fillStyle = '#383838';
    bc.fillRect(ox, oy, INNER, INNER);
    rc.fillStyle = '#9e9e9e';
    rc.fillRect(ox, oy, INNER, INNER);
    for (let k = 0; k < INNER; k += 15) {
      dc.fillStyle = '#9ea8b4';
      dc.fillRect(ox + k, oy, 7, INNER);
      bc.fillStyle = '#f0f0f0';
      bc.fillRect(ox + k, oy, 7, INNER);
    }
    for (let i = 0; i < 400; i++) {
      dc.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      dc.fillRect(ox + rng() * INNER, oy + rng() * INNER, 3, 5);
    }
    bleedRect(dc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(bc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(rc, ox, oy, INNER, INNER, GUTTER);
  }

  // (1,2) Split: TOP = Roll-up horizontal slats (neutral -> amber/gray tinted), BOTTOM = Hazard stripes
  {
    const [ox, oy] = cellOrigin(1, 2);
    // Top half: roll door slats (h = 112)
    dc.fillStyle = '#d4d8dc';
    dc.fillRect(ox, oy, INNER, 112);
    bc.fillStyle = '#404040';
    bc.fillRect(ox, oy, INNER, 112);
    rc.fillStyle = '#848484';
    rc.fillRect(ox, oy, INNER, 112);
    for (let y = 0; y < 112; y += 14) {
      dc.fillStyle = '#a0a8b0';
      dc.fillRect(ox, oy + y, INNER, 5);
      bc.fillStyle = '#efefef';
      bc.fillRect(ox, oy + y + 5, INNER, 8);
    }
    bleedRect(dc, ox, oy, INNER, 112, 6);
    bleedRect(bc, ox, oy, INNER, 112, 6);
    bleedRect(rc, ox, oy, INNER, 112, 6);

    // Bottom half: hazard amber/charcoal stripes (y = oy + 128, h = 112)
    const hy = oy + 128;
    dc.save();
    dc.beginPath();
    dc.rect(ox, hy, INNER, 112);
    dc.clip();
    dc.fillStyle = '#d98c24';
    dc.fillRect(ox, hy, INNER, 112);
    dc.fillStyle = '#1f262e';
    for (let x = -112; x < INNER + 112; x += 48) {
      dc.beginPath();
      dc.moveTo(ox + x, hy + 112);
      dc.lineTo(ox + x + 22, hy + 112);
      dc.lineTo(ox + x + 56, hy);
      dc.lineTo(ox + x + 34, hy);
      dc.closePath();
      dc.fill();
    }
    dc.restore();
    bc.fillStyle = '#909090';
    bc.fillRect(ox, hy, INNER, 112);
    rc.fillStyle = '#bcbcbc';
    rc.fillRect(ox, hy, INNER, 112);
    bleedRect(dc, ox, hy, INNER, 112, 6);
    bleedRect(bc, ox, hy, INNER, 112, 6);
    bleedRect(rc, ox, hy, INNER, 112, 6);
  }

  // (2,2) Snow & Frost Grain
  {
    const [ox, oy] = cellOrigin(2, 2);
    const rng = makeRng(909);
    dc.fillStyle = '#e6eef6';
    dc.fillRect(ox, oy, INNER, INNER);
    bc.fillStyle = '#909090';
    bc.fillRect(ox, oy, INNER, INNER);
    rc.fillStyle = '#ededed';
    rc.fillRect(ox, oy, INNER, INNER);
    for (let i = 0; i < 60; i++) {
      const x = ox + rng() * INNER;
      const y = oy + rng() * INNER;
      const r = 10 + rng() * 28;
      const g = dc.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rng() > 0.4 ? 'rgba(255,255,255,0.45)' : 'rgba(170,190,214,0.22)');
      g.addColorStop(1, 'rgba(230,238,246,0)');
      dc.fillStyle = g;
      dc.beginPath();
      dc.arc(x, y, r, 0, Math.PI * 2);
      dc.fill();
    }
    bleedRect(dc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(bc, ox, oy, INNER, INNER, GUTTER);
    bleedRect(rc, ox, oy, INNER, INNER, GUTTER);
  }

  // (3,2) Split: TOP = Striped Awning (neutral white/gray -> tinted per shop!), BOTTOM = Smooth Matte White
  {
    const [ox, oy] = cellOrigin(3, 2);
    dc.fillStyle = '#f8fafc';
    dc.fillRect(ox, oy, INNER, 112);
    bc.fillStyle = '#9e9e9e';
    bc.fillRect(ox, oy, INNER, 112);
    rc.fillStyle = '#cecece';
    rc.fillRect(ox, oy, INNER, 112);
    for (let x = 0; x < INNER; x += 30) {
      dc.fillStyle = '#8b99aa';
      dc.fillRect(ox + x, oy, 15, 112);
      bc.fillStyle = '#c8c8c8';
      bc.fillRect(ox + x, oy, 15, 112);
    }
    bleedRect(dc, ox, oy, INNER, 112, 6);
    bleedRect(bc, ox, oy, INNER, 112, 6);
    bleedRect(rc, ox, oy, INNER, 112, 6);

    const sy = oy + 128;
    dc.fillStyle = '#f4f6f8';
    dc.fillRect(ox, sy, INNER, 112);
    bc.fillStyle = '#808080';
    bc.fillRect(ox, sy, INNER, 112);
    rc.fillStyle = '#bababa';
    rc.fillRect(ox, sy, INNER, 112);
    bleedRect(dc, ox, sy, INNER, 112, 6);
    bleedRect(bc, ox, sy, INNER, 112, 6);
    bleedRect(rc, ox, sy, INNER, 112, 6);
  }

  // (0,3) Lit Window 2x2
  drawWindowCell(dc, bc, rc, ec, 0, 3, true, 2, 2, '#ffd984', '#e8952e');
  // (1,3) Lit Tall Window / Shop Display 2x3
  drawWindowCell(dc, bc, rc, ec, 1, 3, true, 2, 3, '#ffe7a8', '#f5a93b');
  // (2,3) Dim Twilight Window 2x2
  drawWindowCell(dc, bc, rc, ec, 2, 3, false, 2, 2, '#000', '#000');

  // (3,3) Special 2x2 Sub-quads: TL Solar, TR Clock Face, BL Amber Beacon, BR Red/Orange Beacon
  {
    const [ox, oy] = cellOrigin(3, 3);
    // TL: Solar panel (112x112)
    dc.fillStyle = '#142a4a';
    dc.fillRect(ox, oy, 112, 112);
    dc.strokeStyle = '#7cb3e8';
    dc.lineWidth = 3;
    for (let i = 0; i <= 112; i += 28) {
      dc.beginPath();
      dc.moveTo(ox + i, oy);
      dc.lineTo(ox + i, oy + 112);
      dc.stroke();
      dc.beginPath();
      dc.moveTo(ox, oy + i);
      dc.lineTo(ox + 112, oy + i);
      dc.stroke();
    }
    rc.fillStyle = '#383838';
    rc.fillRect(ox, oy, 112, 112);
    ec.fillStyle = '#08182e';
    ec.fillRect(ox, oy, 112, 112);
    bleedRect(dc, ox, oy, 112, 112, 5);
    bleedRect(rc, ox, oy, 112, 112, 5);
    bleedRect(ec, ox, oy, 112, 112, 5);

    // TR: Clock Face (ox+128, oy)
    const cx0 = ox + 128;
    const cxm = cx0 + 56;
    const cym = oy + 56;
    dc.fillStyle = '#1f2937';
    dc.fillRect(cx0, oy, 112, 112);
    ec.fillStyle = '#000000';
    ec.fillRect(cx0, oy, 112, 112);

    dc.fillStyle = '#d97706';
    dc.beginPath();
    dc.arc(cxm, cym, 52, 0, Math.PI * 2);
    dc.fill();
    dc.fillStyle = '#fff3c4';
    dc.beginPath();
    dc.arc(cxm, cym, 45, 0, Math.PI * 2);
    dc.fill();
    ec.fillStyle = '#ffe596';
    ec.beginPath();
    ec.arc(cxm, cym, 44, 0, Math.PI * 2);
    ec.fill();

    dc.strokeStyle = '#1e293b';
    ec.strokeStyle = '#1e293b';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      dc.lineWidth = i % 3 === 0 ? 4 : 2;
      dc.beginPath();
      dc.moveTo(cxm + Math.cos(a) * 32, cym + Math.sin(a) * 32);
      dc.lineTo(cxm + Math.cos(a) * 40, cym + Math.sin(a) * 40);
      dc.stroke();
      ec.strokeStyle = '#111111';
      ec.lineWidth = i % 3 === 0 ? 4 : 2;
      ec.beginPath();
      ec.moveTo(cxm + Math.cos(a) * 32, cym + Math.sin(a) * 32);
      ec.lineTo(cxm + Math.cos(a) * 40, cym + Math.sin(a) * 40);
      ec.stroke();
    }
    dc.lineWidth = 5;
    dc.beginPath();
    dc.moveTo(cxm, cym);
    dc.lineTo(cxm - 18, cym - 12);
    dc.stroke();
    dc.lineWidth = 3.5;
    dc.beginPath();
    dc.moveTo(cxm, cym);
    dc.lineTo(cxm + 24, cym - 20);
    dc.stroke();
    ec.strokeStyle = '#000000';
    ec.lineWidth = 5;
    ec.beginPath();
    ec.moveTo(cxm, cym);
    ec.lineTo(cxm - 18, cym - 12);
    ec.stroke();
    ec.lineWidth = 3.5;
    ec.beginPath();
    ec.moveTo(cxm, cym);
    ec.lineTo(cxm + 24, cym - 20);
    ec.stroke();
    bleedRect(dc, cx0, oy, 112, 112, 5);
    bleedRect(ec, cx0, oy, 112, 112, 5);

    // BL: Warm Amber Beacon / Lantern (ox, oy+128)
    const by0 = oy + 128;
    dc.fillStyle = '#ffe69a';
    dc.fillRect(ox, by0, 112, 112);
    ec.fillStyle = '#ffc04d';
    ec.fillRect(ox, by0, 112, 112);
    bleedRect(dc, ox, by0, 112, 112, 5);
    bleedRect(ec, ox, by0, 112, 112, 5);

    // BR: Red / Orange Warning Beacon (ox+128, oy+128)
    dc.fillStyle = '#ff6b42';
    dc.fillRect(cx0, by0, 112, 112);
    ec.fillStyle = '#ff4422';
    ec.fillRect(cx0, by0, 112, 112);
    bleedRect(dc, cx0, by0, 112, 112, 5);
    bleedRect(ec, cx0, by0, 112, 112, 5);
  }

  const mkTex = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  const map = mkTex(dCan, true);
  const bumpMap = mkTex(bCan, false);
  const roughnessMap = mkTex(rCan, false);
  const emissiveMap = mkTex(eCan, true);

  const material = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.06,
    roughnessMap,
    roughness: 1.0,
    metalness: 0.08,
    emissive: '#ffffff',
    emissiveMap,
    emissiveIntensity: 1.32,
    vertexColors: true,
  });

  cachedAtlas = { material, map, bumpMap, roughnessMap, emissiveMap };
  return cachedAtlas;
}

const _colTmp = new THREE.Color();
const _mat4Tmp = new THREE.Matrix4();
const _quatTmp = new THREE.Quaternion();
const _eulTmp = new THREE.Euler();
const _posTmp = new THREE.Vector3();
const _sclTmp = new THREE.Vector3();

/** Prepare a single BufferGeometry chunk for merging into the shared 1024x1024 PBR Atlas */
export function prepAtlasGeo(
  raw: THREE.BufferGeometry,
  tile: AtlasTile,
  hexColor: string | number,
  px = 0,
  py = 0,
  pz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();

  _eulTmp.set(rx, ry, rz, 'YXZ');
  _quatTmp.setFromEuler(_eulTmp);
  _posTmp.set(px, py, pz);
  _sclTmp.set(sx, sy, sz);
  _mat4Tmp.compose(_posTmp, _quatTmp, _sclTmp);
  g.applyMatrix4(_mat4Tmp);

  if (!g.getAttribute('normal')) g.computeVertexNormals();

  // Remap UV attribute into the tile's padded sub-rectangle
  const rect = TILE_RECTS[tile];
  const uvAttr = g.getAttribute('uv');
  const posAttr = g.getAttribute('position');
  const count = posAttr.count;
  const newUv = new Float32Array(count * 2);
  if (uvAttr) {
    for (let i = 0; i < count; i++) {
      const u = THREE.MathUtils.clamp(uvAttr.getX(i), 0, 1);
      const v = THREE.MathUtils.clamp(uvAttr.getY(i), 0, 1);
      newUv[i * 2] = rect.u0 + u * (rect.u1 - rect.u0);
      newUv[i * 2 + 1] = rect.v0 + v * (rect.v1 - rect.v0);
    }
  } else {
    for (let i = 0; i < count; i++) {
      newUv[i * 2] = (rect.u0 + rect.u1) * 0.5;
      newUv[i * 2 + 1] = (rect.v0 + rect.v1) * 0.5;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(newUv, 2));

  // Assign linear vertex colors (THREE.Color.set converts sRGB hex -> linear!)
  _colTmp.set(hexColor);
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = _colTmp.r;
    cols[i * 3 + 1] = _colTmp.g;
    cols[i * 3 + 2] = _colTmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));

  // Keep only exact matching attributes for mergeGeometries
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

export function mergeAtlasParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) return new THREE.BufferGeometry();
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge building atlas geometries');
  return merged;
}

/** Fast fluent builder for normalized 3D building prototypes and world-baked yards */
export class AtlasBuilder {
  parts: THREE.BufferGeometry[] = [];
  glows: Array<{ lx: number; lz: number; r: number }> = [];

  box(
    w: number,
    h: number,
    d: number,
    tile: AtlasTile,
    color: string | number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    this.parts.push(prepAtlasGeo(new THREE.BoxGeometry(w, h, d), tile, color, x, y, z, rx, ry, rz));
    return this;
  }

  cyl(
    rt: number,
    rb: number,
    h: number,
    segs: number,
    tile: AtlasTile,
    color: string | number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    this.parts.push(prepAtlasGeo(new THREE.CylinderGeometry(rt, rb, h, segs), tile, color, x, y, z, rx, ry, rz));
    return this;
  }

  cone(
    r: number,
    h: number,
    segs: number,
    tile: AtlasTile,
    color: string | number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    this.parts.push(prepAtlasGeo(new THREE.ConeGeometry(r, h, segs), tile, color, x, y, z, rx, ry, rz));
    return this;
  }

  gablePrism(
    w: number,
    d: number,
    h: number,
    tile: AtlasTile,
    color: string | number,
    x: number,
    yBase: number,
    z: number,
    ry = 0
  ) {
    const shape = new THREE.Shape();
    shape.moveTo(-d / 2, 0);
    shape.lineTo(d / 2, 0);
    shape.lineTo(0, h);
    shape.closePath();
    const raw = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    raw.translate(0, 0, -w / 2);
    raw.rotateY(Math.PI / 2);
    // Normalize extruded UVs into [0, 1] so brick/plank texture stays uniform
    const pos = raw.getAttribute('position');
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getZ(i) + d / 2) / Math.max(d, 0.01);
      uv[i * 2 + 1] = pos.getY(i) / Math.max(h, 0.01);
    }
    raw.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    raw.computeVertexNormals();
    this.parts.push(prepAtlasGeo(raw, tile, color, x, yBase, z, 0, ry, 0));
    return this;
  }

  chamferPrism(
    w: number,
    d: number,
    chamfer: number,
    h: number,
    tile: AtlasTile,
    color: string | number,
    x: number,
    yBase: number,
    z: number
  ) {
    const hw = w / 2;
    const hd = d / 2;
    const c = Math.min(chamfer, hw * 0.45, hd * 0.45);
    const shape = new THREE.Shape();
    shape.moveTo(-hw, -hd);
    shape.lineTo(hw, -hd);
    shape.lineTo(hw, hd - c);
    shape.lineTo(hw - c, hd);
    shape.lineTo(-hw + c, hd);
    shape.lineTo(-hw, hd - c);
    shape.closePath();
    const raw = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
    raw.rotateX(-Math.PI / 2);
    // rotateX(-pi/2) maps shape +Y -> -Z; rotateY(pi) flips chamfered corner back to +Z (front/road!)
    raw.rotateY(Math.PI);
    const pos = raw.getAttribute('position');
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      const py = pos.getY(i);
      uv[i * 2] = (px + pz + hw + hd) / Math.max(w + d, 0.01);
      uv[i * 2 + 1] = py / Math.max(h, 0.01);
    }
    raw.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    raw.computeVertexNormals();
    this.parts.push(prepAtlasGeo(raw, tile, color, x, yBase, z));
    return this;
  }

  gableRoof(
    w: number,
    d: number,
    yBase: number,
    pitch: number,
    roofTile: AtlasTile,
    roofColor: string | number,
    x = 0,
    z = 0,
    addSnow = true,
    snowThick = 0.22,
    overhangX = 0.55,
    overhangZ = 0.45
  ) {
    const slopeLen = (d / 2) / Math.cos(pitch) + overhangZ;
    const dropY = Math.sin(pitch) * (slopeLen / 2);
    const offZ = Math.cos(pitch) * (slopeLen / 2);
    const peakY = Math.sin(pitch) * (d / 2);

    this.box(w + overhangX, 0.2, slopeLen, roofTile, roofColor, x, yBase + peakY - dropY, z + offZ, pitch, 0, 0);
    this.box(w + overhangX, 0.2, slopeLen, roofTile, roofColor, x, yBase + peakY - dropY, z - offZ, -pitch, 0, 0);
    this.box(w + overhangX + 0.08, 0.2, 0.34, 'smooth', '#222831', x, yBase + peakY + 0.1, z);

    if (addSnow) {
      this.box(
        w + overhangX * 0.85,
        snowThick,
        slopeLen * 0.88,
        'snow',
        '#e8f0f8',
        x,
        yBase + peakY - dropY + 0.19,
        z + offZ * 0.94,
        pitch,
        0,
        0
      );
      this.box(
        w + overhangX * 0.85,
        snowThick,
        slopeLen * 0.92,
        'snow',
        '#dce7f2',
        x,
        yBase + peakY - dropY + 0.19,
        z - offZ * 0.94,
        -pitch,
        0,
        0
      );
    }
    return peakY;
  }

  /** Build a 3D window oriented outward along rotY (0 = +Z front, Math.PI = -Z back, +-Math.PI/2 = sides) */
  win(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY: number,
    mode: 'lit' | 'tall' | 'dim' = 'lit',
    shutterColor?: string,
    snowSill = true
  ) {
    const s = Math.sin(rotY);
    const c = Math.cos(rotY);
    const tile: AtlasTile = mode === 'tall' ? 'winTall' : mode === 'lit' ? 'winLit' : 'winDim';
    this.box(w, h, 0.1, tile, '#ffffff', x, y, z, 0, rotY, 0);
    // Sill
    this.box(w + 0.22, 0.12, 0.22, 'vWood', '#4f3a2c', x + s * 0.06, y - h / 2 - 0.05, z + c * 0.06, 0, rotY, 0);
    if (snowSill) {
      this.box(w + 0.18, 0.07, 0.18, 'snow', '#e8f0f8', x + s * 0.08, y - h / 2 + 0.04, z + c * 0.08, 0, rotY, 0);
    }
    if (shutterColor) {
      const shW = w * 0.34;
      const off = w * 0.5 + shW * 0.56;
      this.box(shW, h, 0.08, 'vWood', shutterColor, x + c * off + s * 0.02, y, z - s * off + c * 0.02, 0, rotY, 0);
      this.box(shW, h, 0.08, 'vWood', shutterColor, x - c * off + s * 0.02, y, z + s * off + c * 0.02, 0, rotY, 0);
    }
    return this;
  }

  /** Exterior vertical downpipe hugging a building corner */
  downpipe(x: number, z: number, h: number, color = '#28313b') {
    this.cyl(0.065, 0.065, h, 5, 'smooth', color, x, h / 2, z);
    return this;
  }

  chimney(x: number, y: number, z: number, h: number, tile: AtlasTile = 'brickRed', color = '#9c5d4c') {
    this.box(0.86, h, 0.86, tile, color, x, y + h / 2, z);
    this.box(1.08, 0.18, 1.08, 'limestone', '#b4bcc4', x, y + h + 0.09, z);
    this.box(0.55, 0.16, 0.55, 'smooth', '#222831', x, y + h + 0.24, z);
    return this;
  }

  door(x: number, y: number, z: number, w: number, h: number, rotY: number, color = '#5e3d28') {
    const s = Math.sin(rotY);
    const c = Math.cos(rotY);
    this.box(w, h, 0.12, 'vWood', color, x, y, z, 0, rotY, 0);
    // Door frame lintel
    this.box(w + 0.24, 0.16, 0.18, 'smooth', '#322b26', x + s * 0.04, y + h / 2 + 0.06, z + c * 0.04, 0, rotY, 0);
    // Tiny warm porch sconce above door
    this.box(0.22, 0.24, 0.18, 'beaconAmber', '#ffe49a', x + s * 0.12, y + h / 2 + 0.28, z + c * 0.12, 0, rotY, 0);
    return this;
  }

  porch(x: number, z: number, w: number, d: number, h: number, rotY = 0, timberHex = '#8c694a', addGlow = true) {
    const s = Math.sin(rotY);
    const c = Math.cos(rotY);
    const tx = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];

    const [dx, dz] = tx(0, 0);
    this.box(w, 0.34, d, 'vWood', timberHex, dx, 0.17, dz, 0, rotY, 0);
    const [sx, sz] = tx(0, d / 2 + 0.28);
    this.box(w * 0.56, 0.18, 0.55, 'vWood', '#6b4d34', sx, 0.09, sz, 0, rotY, 0);
    for (const side of [-1, 1]) {
      const [px, pz] = tx(side * (w / 2 - 0.18), d / 2 - 0.18);
      this.box(0.18, h, 0.18, 'vWood', '#5d432e', px, 0.34 + h / 2, pz, 0, rotY, 0);
    }
    const [rxL, rzL] = tx(-w * 0.23, 0.04);
    const [rxR, rzR] = tx(w * 0.23, 0.04);
    this.box(w * 0.62, 0.18, d + 0.42, 'snow', '#e8f0f8', rxL, h + 0.55, rzL, 0, rotY, 0.32);
    this.box(w * 0.62, 0.18, d + 0.42, 'snow', '#dce7f2', rxR, h + 0.55, rzR, 0, rotY, -0.32);
    if (addGlow) this.glows.push({ lx: x + s * 0.5, lz: z + c * 0.5, r: Math.max(w, d) * 1.15 });
    return this;
  }

  firewood(x: number, y: number, z: number, rotY = 0, cols = 4, rows = 3) {
    const s = Math.sin(rotY);
    const c = Math.cos(rotY);
    for (let r = 0; r < rows; r++) {
      const n = cols - (r === rows - 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const lx = (i - (n - 1) / 2) * 0.26;
        const [wx, wz] = [x + lx * c, z - lx * s];
        this.cyl(
          0.11,
          0.11,
          0.85,
          5,
          'vWood',
          i % 2 === 0 ? '#7a5233' : '#9c7350',
          wx,
          y + 0.11 + r * 0.19,
          wz,
          Math.PI / 2,
          rotY,
          0
        );
      }
    }
    // Tiny snow dusting on top log row
    this.box(cols * 0.24, 0.08, 0.72, 'snow', '#e6eef6', x + s * 0.02, y + rows * 0.19 + 0.06, z + c * 0.02, 0, rotY, 0);
    return this;
  }

  generator(x: number, y: number, z: number, rotY = 0, scale = 1.0) {
    const s = Math.sin(rotY);
    const c = Math.cos(rotY);
    this.box(1.35 * scale, 0.1 * scale, 0.92 * scale, 'smooth', '#232830', x, y + 0.05 * scale, z, 0, rotY, 0);
    this.box(1.22 * scale, 0.88 * scale, 0.8 * scale, 'corrugated', '#e5a824', x, y + 0.5 * scale, z, 0, rotY, 0);
    this.box(0.45 * scale, 0.45 * scale, 0.08 * scale, 'smooth', '#1f252c', x - c * 0.28 * scale + s * 0.4 * scale, y + 0.52 * scale, z + s * 0.28 * scale + c * 0.4 * scale, 0, rotY, 0);
    return this;
  }

  radioMast(x: number, y: number, z: number, h: number, beaconTile: 'beaconAmber' | 'beaconRed' = 'beaconRed') {
    this.cyl(0.05, 0.13, h, 4, 'smooth', '#2c343e', x, y + h / 2, z);
    this.box(0.85, 0.07, 0.07, 'smooth', '#c2ccd6', x, y + h - 0.55, z);
    this.cyl(0.15, 0.18, 0.28, 6, beaconTile, '#ffffff', x, y + h + 0.12, z);
    return this;
  }

  drum(x: number, y: number, z: number, hex = '#a12b26') {
    this.cyl(0.28, 0.28, 0.9, 8, 'smooth', hex, x, y + 0.45, z);
    this.cyl(0.295, 0.295, 0.08, 8, 'smooth', '#282e35', x, y + 0.65, z);
    return this;
  }

  tires(x: number, y: number, z: number, count = 2) {
    for (let i = 0; i < count; i++) {
      this.cyl(0.34, 0.34, 0.22, 8, 'smooth', '#1c2026', x, y + 0.11 + i * 0.22, z);
    }
    return this;
  }

  pine(x: number, y: number, z: number, s = 1.0) {
    this.cyl(0.14 * s, 0.22 * s, 1.1 * s, 5, 'vWood', '#4f3827', x, y + 0.55 * s, z);
    this.cone(1.1 * s, 2.0 * s, 6, 'smooth', '#194a3d', x, y + 1.85 * s, z);
    this.cone(0.84 * s, 1.6 * s, 6, 'smooth', '#1f5a49', x, y + 2.75 * s, z);
    this.cone(0.55 * s, 0.92 * s, 6, 'snow', '#e4edf7', x, y + 3.25 * s, z);
    return this;
  }

  hedge(x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) {
    this.box(w, h, d, 'stucco', '#214d3d', x, y + h / 2, z, 0, ry, 0);
    this.box(w * 0.92, 0.12, d * 0.88, 'snow', '#e3edf7', x, y + h + 0.05, z, 0, ry, 0);
    return this;
  }

  bench(x: number, y: number, z: number, ry = 0) {
    const s = Math.sin(ry);
    const c = Math.cos(ry);
    this.box(1.75, 0.1, 0.52, 'vWood', '#7a5436', x, y + 0.42, z, 0, ry, 0);
    this.box(1.75, 0.42, 0.09, 'vWood', '#6b482e', x - s * 0.22, y + 0.72, z - c * 0.22, 0, ry, 0);
    this.box(0.1, 0.42, 0.48, 'smooth', '#222831', x - c * 0.72, y + 0.21, z + s * 0.72, 0, ry, 0);
    this.box(0.1, 0.42, 0.48, 'smooth', '#222831', x + c * 0.72, y + 0.21, z - s * 0.72, 0, ry, 0);
    return this;
  }

  mailbox(x: number, y: number, z: number, ry = 0, hex = '#1d4ed8') {
    this.box(0.1, 0.65, 0.1, 'smooth', '#232a32', x, y + 0.325, z, 0, ry, 0);
    this.box(0.32, 0.3, 0.46, 'smooth', hex, x, y + 0.74, z, 0, ry, 0);
    this.box(0.3, 0.06, 0.44, 'snow', '#e6eef6', x, y + 0.91, z, 0, ry, 0);
    return this;
  }

  /** Build normalized geometry scaled so bounding box fits main footprint (baseW x baseH x baseD -> 1x1x1) */
  buildNormalized(baseW: number, baseH: number, baseD: number): {
    geometry: THREE.BufferGeometry;
    glows: Array<{ lx: number; lz: number; r: number }>;
  } {
    const geo = mergeAtlasParts(this.parts);
    geo.scale(1 / baseW, 1 / baseH, 1 / baseD);
    const glows = this.glows.map((g) => ({
      lx: g.lx / baseW,
      lz: g.lz / baseD,
      r: g.r,
    }));
    return { geometry: geo, glows };
  }

  buildRaw(): THREE.BufferGeometry {
    return mergeAtlasParts(this.parts);
  }
}
