import * as THREE from 'three';

function makeRand(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toTex(
  canvas: HTMLCanvasElement,
  opts: { repeatX?: number; repeatY?: number; srgb?: boolean; wrapX?: THREE.Wrapping; wrapY?: THREE.Wrapping } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = opts.wrapX ?? THREE.RepeatWrapping;
  tex.wrapT = opts.wrapY ?? THREE.RepeatWrapping;
  if (opts.repeatX || opts.repeatY) tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeSnowDiffuse(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = makeRand(101);

  ctx.fillStyle = '#8fa6c2';
  ctx.fillRect(0, 0, 512, 512);

  // Soft wind-swept snow drift bands (seamless-ish horizontal wrap)
  for (let i = 0; i < 42; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rx = 45 + rand() * 90;
    const ry = 14 + rand() * 28;
    const bright = rand() > 0.45;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, bright ? 'rgba(218,232,248,0.22)' : 'rgba(92,118,150,0.20)');
    g.addColorStop(1, 'rgba(143,166,194,0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Fine granular frost & moonlight glints
  for (let i = 0; i < 4500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = rand() > 0.96 ? 1.8 : 0.9;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(241,248,255,0.28)' : 'rgba(71,94,124,0.18)';
    ctx.fillRect(x, y, r, r);
  }

  return toTex(c, { repeatX: 28, repeatY: 28 });
}

function makeSnowRoughness(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(102);
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const v = rand() > 0.92 ? 60 : Math.floor(170 + rand() * 70);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  return toTex(c, { repeatX: 28, repeatY: 28, srgb: false });
}

function makeCobblePlaza(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(205);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 12;
  const cols = 8;
  const bh = 256 / rows;
  const bw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 78 + Math.floor(rand() * 34);
      const blue = shade + 14;
      ctx.fillStyle = `rgb(${shade},${shade + 6},${blue})`;
      ctx.fillRect(col * bw + off + 1.5, r * bh + 1.5, bw - 3, bh - 3);
      if (rand() > 0.72) {
        ctx.fillStyle = 'rgba(203,213,225,0.28)';
        ctx.fillRect(col * bw + off + 2, r * bh + 2, bw - 6, 4);
      }
    }
  }
  return toTex(c, { repeatX: 10, repeatY: 10 });
}

function makeAsphaltRoad(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const rand = makeRand(303);

  ctx.fillStyle = '#202836';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle salted slushy road edges
  const edgeL = ctx.createLinearGradient(0, 0, 38, 0);
  edgeL.addColorStop(0, 'rgba(186,204,224,0.44)');
  edgeL.addColorStop(1, 'rgba(186,204,224,0)');
  ctx.fillStyle = edgeL;
  ctx.fillRect(0, 0, 38, 512);

  const edgeR = ctx.createLinearGradient(256, 0, 218, 0);
  edgeR.addColorStop(0, 'rgba(186,204,224,0.44)');
  edgeR.addColorStop(1, 'rgba(186,204,224,0)');
  ctx.fillStyle = edgeR;
  ctx.fillRect(218, 0, 38, 512);

  // Dual worn tire tracks
  ctx.fillStyle = 'rgba(10,14,22,0.34)';
  ctx.fillRect(58, 0, 24, 512);
  ctx.fillRect(174, 0, 24, 512);

  // Fine crisp aggregate speckle
  for (let i = 0; i < 4800; i++) {
    const bright = rand() > 0.55;
    ctx.fillStyle = bright ? 'rgba(148,163,184,0.13)' : 'rgba(8,11,18,0.26)';
    ctx.fillRect(rand() * 256, rand() * 512, 2, 2);
  }

  // Crisp solid white shoulder stripes
  ctx.fillStyle = 'rgba(226,232,240,0.68)';
  ctx.fillRect(16, 0, 6, 512);
  ctx.fillRect(234, 0, 6, 512);

  // Crisp warm amber dashed center line
  ctx.fillStyle = 'rgba(251,191,36,0.92)';
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(122, y, 12, 66);
  }

  const tex = toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.RepeatWrapping });
  tex.anisotropy = 8;
  return tex;
}

/** Exact-color matching asphalt grain (NO dark ring/vignette!) for seamless intersections & driveways */
function makeAsphaltPlain(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(309);
  ctx.fillStyle = '#202836';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.55 ? 'rgba(148,163,184,0.12)' : 'rgba(8,11,18,0.24)';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const tex = toTex(c, { wrapX: THREE.RepeatWrapping, wrapY: THREE.RepeatWrapping });
  tex.anisotropy = 8;
  return tex;
}

function makeCrosswalk(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(241,245,249,0.88)';
  for (let x = 14; x < 246; x += 36) {
    ctx.fillRect(x, 10, 20, 108);
  }
  const tex = toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
  tex.anisotropy = 8;
  return tex;
}

function makeRiverWater(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const rand = makeRand(404);

  // Across-channel gradient: icy slush banks -> bright teal shallows -> deep midnight channel
  const across = ctx.createLinearGradient(0, 0, 256, 0);
  across.addColorStop(0.0, '#cfe5f7');
  across.addColorStop(0.09, '#7dd3fc');
  across.addColorStop(0.24, '#0284c7');
  across.addColorStop(0.5, '#0c4a6e');
  across.addColorStop(0.76, '#0284c7');
  across.addColorStop(0.91, '#7dd3fc');
  across.addColorStop(1.0, '#cfe5f7');
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, 256, 512);

  // Flowing longitudinal currents & shimmering foam streaks (seamless vertical wrap)
  for (let i = 0; i < 64; i++) {
    const x = 22 + rand() * 212;
    const y = rand() * 512;
    const len = 35 + rand() * 90;
    const w = 1.5 + rand() * 3.5;
    const alpha = 0.08 + rand() * 0.22;
    ctx.strokeStyle = rand() > 0.35 ? `rgba(224,242,254,${alpha})` : `rgba(56,189,248,${alpha})`;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    for (const offY of [0, -512, 512]) {
      ctx.beginPath();
      ctx.moveTo(x, y + offY);
      ctx.bezierCurveTo(x + 8, y + offY + len * 0.33, x - 8, y + offY + len * 0.66, x, y + offY + len);
      ctx.stroke();
    }
  }

  // Soft shoreline frost speckles
  for (let i = 0; i < 700; i++) {
    const side = rand() > 0.5 ? rand() * 38 : 218 + rand() * 38;
    ctx.fillStyle = `rgba(241,248,255,${0.25 + rand() * 0.45})`;
    ctx.fillRect(side, rand() * 512, 3, 2);
  }

  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.RepeatWrapping });
}

function makeRiverBank(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(405);
  ctx.fillStyle = '#5c728a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const snow = rand() > 0.48;
    ctx.fillStyle = snow ? 'rgba(226,238,250,0.4)' : 'rgba(51,65,85,0.45)';
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 2 + rand() * 8, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.RepeatWrapping });
}

function makeBridgeStone(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(501);
  ctx.fillStyle = '#4a5568';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const off = ((y / 32) % 2) * 32;
    for (let x = -32; x < 256; x += 64) {
      const v = 76 + Math.floor(rand() * 28);
      ctx.fillStyle = `rgb(${v},${v + 5},${v + 12})`;
      ctx.fillRect(x + off + 2, y + 2, 60, 28);
    }
  }
  // Center worn deck strip
  ctx.fillStyle = 'rgba(24,32,44,0.42)';
  ctx.fillRect(46, 0, 164, 256);
  ctx.fillStyle = 'rgba(251,191,36,0.7)';
  for (let y = 16; y < 256; y += 64) ctx.fillRect(124, y, 8, 32);
  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.RepeatWrapping });
}

function makeCottageFacade(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(601);

  // Warm timber siding base (neutral light grey-tan so instanceColor tints cleanly!)
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal clapboard planks
  for (let y = 0; y < 256; y += 16) {
    const tone = 198 + Math.floor(rand() * 26);
    ctx.fillStyle = `rgb(${tone},${tone - 4},${tone - 8})`;
    ctx.fillRect(0, y, 256, 15);
    ctx.fillStyle = 'rgba(30,41,59,0.28)';
    ctx.fillRect(0, y + 14, 256, 2);
  }

  // Stone foundation plinth at bottom
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 224, 256, 32);
  ctx.fillStyle = 'rgba(15,23,42,0.35)';
  ctx.fillRect(0, 222, 256, 3);

  // Corner vertical timber trim
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 10, 256);
  ctx.fillRect(246, 0, 10, 256);

  // Framed multi-pane windows (2 rows x 2 cols)
  const wins = [
    { x: 42, y: 46, lit: true },
    { x: 162, y: 46, lit: false },
    { x: 42, y: 138, lit: true },
    { x: 162, y: 138, lit: true },
  ];
  for (const w of wins) {
    // Shutters
    ctx.fillStyle = '#334155';
    ctx.fillRect(w.x - 10, w.y, 10, 54);
    ctx.fillRect(w.x + 52, w.y, 10, 54);
    // Outer frame
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(w.x - 3, w.y - 3, 58, 60);
    // Glass
    ctx.fillStyle = w.lit ? '#fde68a' : '#1e293b';
    ctx.fillRect(w.x, w.y, 52, 54);
    if (w.lit) {
      const g = ctx.createRadialGradient(w.x + 26, w.y + 27, 4, w.x + 26, w.y + 27, 34);
      g.addColorStop(0, 'rgba(255,251,235,0.95)');
      g.addColorStop(1, 'rgba(245,158,11,0.55)');
      ctx.fillStyle = g;
      ctx.fillRect(w.x, w.y, 52, 54);
    }
    // Cross mullions
    ctx.fillStyle = '#475569';
    ctx.fillRect(w.x + 24, w.y, 4, 54);
    ctx.fillRect(w.x, w.y + 25, 52, 4);
    // Snow sill
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(w.x - 6, w.y + 52, 64, 6);
  }

  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeCottageEmissive(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 256);
  const lit = [
    { x: 42, y: 46 },
    { x: 42, y: 138 },
    { x: 162, y: 138 },
  ];
  for (const w of lit) {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(w.x + 2, w.y + 2, 48, 50);
  }
  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeShopFacade(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(602);

  // Upper stucco wall (light neutral so instanceColor tints each shop)
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(rand() * 256, rand() * 145, 5, 5);
  }

  // Upper decorative band / cornice
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 128, 256, 12);

  // Upper apartment windows
  for (let i = 0; i < 3; i++) {
    const x = 22 + i * 78;
    const lit = i !== 1;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(x - 3, 34, 62, 68);
    ctx.fillStyle = lit ? '#fde68a' : '#1e293b';
    ctx.fillRect(x, 37, 56, 62);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 26, 37, 4, 62);
    ctx.fillRect(x, 66, 56, 4);
  }

  // Ground-floor dark shopfront surround + bright glowing display windows
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 140, 256, 116);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(18, 156, 98, 72);
  ctx.fillRect(140, 156, 98, 72);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(120, 162, 16, 94); // doorway strip
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 232, 256, 24);

  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeShopEmissive(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(22, 37, 56, 62);
  ctx.fillRect(178, 37, 56, 62);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(18, 156, 98, 72);
  ctx.fillRect(140, 156, 98, 72);
  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeMidriseFacade(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(603);

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brick courses
  for (let y = 0; y < 256; y += 12) {
    const off = ((y / 12) % 2) * 16;
    for (let x = -16; x < 256; x += 32) {
      const shade = 190 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${shade},${shade - 2},${shade})`;
      ctx.fillRect(x + off + 1, y + 1, 30, 10);
    }
  }

  // 4x4 Window grid with warm/cool mix
  const cols = 4;
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = 18 + col * 60;
      const y = 20 + r * 58;
      const v = rand();
      ctx.fillStyle = '#334155';
      ctx.fillRect(x - 2, y - 2, 42, 40);
      ctx.fillStyle = v > 0.42 ? (v > 0.78 ? '#fef08a' : '#fdba74') : '#1e293b';
      ctx.fillRect(x, y, 38, 36);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 17, y, 3, 36);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x - 3, y + 36, 44, 4);
    }
  }

  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeMidriseEmissive(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(603);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 256);
  // Burn same rand sequence for bricks
  for (let y = 0; y < 256; y += 12) {
    for (let x = -16; x < 256; x += 32) {
      rand();
    }
  }
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const x = 18 + col * 60;
      const y = 20 + r * 58;
      const v = rand();
      if (v > 0.42) {
        ctx.fillStyle = v > 0.78 ? '#fde047' : '#f59e0b';
        ctx.fillRect(x + 1, y + 1, 36, 34);
      }
    }
  }
  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeIndustrialFacade(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 256, 256);

  // Corrugated vertical ribs
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = x % 24 === 0 ? 'rgba(226,232,240,0.22)' : 'rgba(15,23,42,0.24)';
    ctx.fillRect(x, 0, 6, 256);
  }

  // Hazard stripe band near base
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 206, 256, 50);

  // Upper clerestory lit windows
  for (let x = 18; x < 240; x += 56) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 2, 34, 44, 28);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(x, 36, 40, 24);
  }

  // Roll-up bay door
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(76, 132, 104, 124);
  for (let y = 144; y < 256; y += 16) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(82, y, 92, 12);
  }
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(74, 126, 108, 8);

  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeAwningStripes(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 64);
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = (x / 16) % 2 === 0 ? '#ffffff' : '#94a3b8';
    ctx.fillRect(x, 0, 16, 64);
  }
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  ctx.fillRect(0, 52, 128, 12);
  return toTex(c, { wrapX: THREE.RepeatWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeClockFace(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 256);

  // Outer brass bezel
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();

  // Glowing dial
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 106);
  grad.addColorStop(0, '#fffbeb');
  grad.addColorStop(1, '#fde68a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 104, 0, Math.PI * 2);
  ctx.fill();

  // Hour ticks
  ctx.strokeStyle = '#1e293b';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.lineWidth = i % 3 === 0 ? 7 : 3;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 76, 128 + Math.sin(a) * 76);
    ctx.lineTo(128 + Math.cos(a) * 94, 128 + Math.sin(a) * 94);
    ctx.stroke();
  }

  // Hands (10:10 aesthetic!)
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(84, 96);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(182, 78);
  ctx.stroke();
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.arc(128, 128, 9, 0, Math.PI * 2);
  ctx.fill();

  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeRoofSnow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(707);
  ctx.fillStyle = '#dbeafe';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 32; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 18 + rand() * 38;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rand() > 0.4 ? 'rgba(255,255,255,0.45)' : 'rgba(148,163,184,0.28)');
    g.addColorStop(1, 'rgba(219,234,254,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, { wrapX: THREE.RepeatWrapping, wrapY: THREE.RepeatWrapping });
}

function makeLodgeWood(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = makeRand(808);
  ctx.fillStyle = '#7c4d32';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 22) {
    const r = 112 + Math.floor(rand() * 26);
    const g = 70 + Math.floor(rand() * 18);
    const b = 46 + Math.floor(rand() * 14);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y + 1, 256, 19);
    ctx.fillStyle = 'rgba(28,16,10,0.45)';
    ctx.fillRect(0, y + 20, 256, 2);
  }
  return toTex(c, { wrapX: THREE.RepeatWrapping, wrapY: THREE.RepeatWrapping });
}

export interface ProceduralTexturePack {
  snow: THREE.CanvasTexture;
  snowRoughness: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  asphaltPlain: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  river: THREE.CanvasTexture;
  riverBank: THREE.CanvasTexture;
  bridgeStone: THREE.CanvasTexture;
  cottage: THREE.CanvasTexture;
  cottageEmissive: THREE.CanvasTexture;
  shop: THREE.CanvasTexture;
  shopEmissive: THREE.CanvasTexture;
  midrise: THREE.CanvasTexture;
  midriseEmissive: THREE.CanvasTexture;
  industrial: THREE.CanvasTexture;
  awning: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  roofSnow: THREE.CanvasTexture;
  lodgeWood: THREE.CanvasTexture;
}

let cachedPack: ProceduralTexturePack | null = null;

export function getProceduralTextures(): ProceduralTexturePack {
  if (cachedPack) return cachedPack;
  cachedPack = {
    snow: makeSnowDiffuse(),
    snowRoughness: makeSnowRoughness(),
    cobble: makeCobblePlaza(),
    asphalt: makeAsphaltRoad(),
    asphaltPlain: makeAsphaltPlain(),
    crosswalk: makeCrosswalk(),
    river: makeRiverWater(),
    riverBank: makeRiverBank(),
    bridgeStone: makeBridgeStone(),
    cottage: makeCottageFacade(),
    cottageEmissive: makeCottageEmissive(),
    shop: makeShopFacade(),
    shopEmissive: makeShopEmissive(),
    midrise: makeMidriseFacade(),
    midriseEmissive: makeMidriseEmissive(),
    industrial: makeIndustrialFacade(),
    awning: makeAwningStripes(),
    clockFace: makeClockFace(),
    roofSnow: makeRoofSnow(),
    lodgeWood: makeLodgeWood(),
  };
  return cachedPack;
}

function makeMoonSurface(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = makeRand(909);

  // Luminous cool ivory-silver lunar regolith base
  ctx.fillStyle = '#e5edf7';
  ctx.fillRect(0, 0, 512, 512);

  // Fine dusty regolith mottling (wrapped horizontally across seam)
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 6 + rand() * 24;
    const dark = rand() > 0.48;
    const alpha = 0.04 + rand() * 0.08;
    for (const wx of [0, -512, 512]) {
      const g = ctx.createRadialGradient(x + wx, y, 0, x + wx, y, r);
      g.addColorStop(0, dark ? `rgba(116,133,156,${alpha})` : `rgba(255,252,240,${alpha})`);
      g.addColorStop(1, 'rgba(229,237,247,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x + wx, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dark basaltic lunar maria (iconic "seas" visible from Earth)
  const maria: Array<{ x: number; y: number; rx: number; ry: number; a: number; rot: number }> = [
    { x: 205, y: 185, rx: 78, ry: 56, a: 0.42, rot: -0.3 },
    { x: 270, y: 215, rx: 64, ry: 52, a: 0.36, rot: 0.25 },
    { x: 165, y: 255, rx: 58, ry: 68, a: 0.38, rot: 0.4 },
    { x: 315, y: 165, rx: 48, ry: 42, a: 0.32, rot: -0.15 },
    { x: 235, y: 315, rx: 68, ry: 40, a: 0.34, rot: 0.1 },
    { x: 120, y: 195, rx: 42, ry: 34, a: 0.28, rot: -0.2 },
    { x: 365, y: 245, rx: 46, ry: 38, a: 0.3, rot: 0.35 },
  ];
  for (const m of maria) {
    for (const wx of [0, -512, 512]) {
      ctx.save();
      ctx.translate(m.x + wx, m.y);
      ctx.rotate(m.rot);
      ctx.scale(1, m.ry / m.rx);
      const g = ctx.createRadialGradient(0, 0, m.rx * 0.1, 0, 0, m.rx);
      g.addColorStop(0, `rgba(92,108,132,${m.a})`);
      g.addColorStop(0.65, `rgba(110,126,150,${m.a * 0.65})`);
      g.addColorStop(1, 'rgba(130,145,168,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Tycho-style bright radial ray craters
  const rayCraters = [
    { x: 248, y: 356, rays: 18, maxLen: 118 },
    { x: 174, y: 222, rays: 14, maxLen: 72 },
    { x: 326, y: 274, rays: 10, maxLen: 58 },
  ];
  for (const rc of rayCraters) {
    for (let i = 0; i < rc.rays; i++) {
      const ang = (i / rc.rays) * Math.PI * 2 + (rand() - 0.5) * 0.2;
      const len = rc.maxLen * (0.45 + rand() * 0.6);
      const ex = rc.x + Math.cos(ang) * len;
      const ey = rc.y + Math.sin(ang) * len;
      const g = ctx.createLinearGradient(rc.x, rc.y, ex, ey);
      g.addColorStop(0, 'rgba(255,253,245,0.42)');
      g.addColorStop(1, 'rgba(255,253,245,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5 + rand() * 2.8;
      ctx.beginPath();
      ctx.moveTo(rc.x, rc.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  }

  // ~70 shaded impact craters with oblique inner shadows + bright sunward rims
  for (let i = 0; i < 70; i++) {
    const x = rand() * 512;
    const y = 38 + rand() * 436;
    const r = 3 + Math.pow(rand(), 2.1) * 20;
    for (const wx of [0, -512, 512]) {
      const cx = x + wx;
      // Outer bright ejecta rim
      ctx.strokeStyle = `rgba(255,253,245,${0.26 + rand() * 0.2})`;
      ctx.lineWidth = Math.max(1, r * 0.14);
      ctx.beginPath();
      ctx.arc(cx, y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Crater floor
      const fg = ctx.createRadialGradient(cx - r * 0.22, y - r * 0.22, r * 0.08, cx, y, r * 0.96);
      fg.addColorStop(0, 'rgba(84,99,122,0.44)');
      fg.addColorStop(0.75, 'rgba(130,145,168,0.22)');
      fg.addColorStop(1, 'rgba(229,237,247,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(cx, y, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // High-frequency crisp micro-speckle
  for (let i = 0; i < 2400; i++) {
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.16)' : 'rgba(65,78,98,0.14)';
    ctx.fillRect(rand() * 512, rand() * 512, 1.5, 1.5);
  }

  return toTex(c, { wrapX: THREE.RepeatWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeMoonCorona(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 16, 128, 128, 128);
  g.addColorStop(0.0, 'rgba(255,252,232,0.85)');
  g.addColorStop(0.24, 'rgba(224,242,254,0.46)');
  g.addColorStop(0.48, 'rgba(147,197,253,0.18)');
  g.addColorStop(0.76, 'rgba(96,165,250,0.05)');
  g.addColorStop(1.0, 'rgba(56,189,248,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

function makeMoonIceHalo(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 70, 128, 128, 126);
  g.addColorStop(0.0, 'rgba(186,230,253,0)');
  g.addColorStop(0.55, 'rgba(254,243,199,0.08)');
  g.addColorStop(0.68, 'rgba(224,242,254,0.22)');
  g.addColorStop(0.8, 'rgba(125,211,252,0.14)');
  g.addColorStop(0.95, 'rgba(167,139,250,0.04)');
  g.addColorStop(1.0, 'rgba(167,139,250,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return toTex(c, { wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

export interface SkyTexturePack {
  moonSurface: THREE.CanvasTexture;
  moonCorona: THREE.CanvasTexture;
  moonIceHalo: THREE.CanvasTexture;
}

let cachedSkyPack: SkyTexturePack | null = null;

export function getSkyTextures(): SkyTexturePack {
  if (cachedSkyPack) return cachedSkyPack;
  cachedSkyPack = {
    moonSurface: makeMoonSurface(),
    moonCorona: makeMoonCorona(),
    moonIceHalo: makeMoonIceHalo(),
  };
  return cachedSkyPack;
}
