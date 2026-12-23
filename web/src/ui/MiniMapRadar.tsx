import { useEffect, useMemo, useRef, useState } from 'react';
import { liveSim } from '../scene/liveSim';
import { findRoadPath, resolveGpsTarget } from '../scene/navigation';
import {
  BRIDGE_DEFS,
  EXIT_HIGHWAYS,
  getTerrainHeight,
  NODES,
  PIER_DEFS,
  RIVER_SAMPLES,
  ROAD_EDGES,
  ROUNDABOUT_C1,
  SHELTER_PLAZAS,
  WORLD_HALF,
  type WorldLayout,
} from '../scene/worldGen';
import { useGameStore } from '../store/gameStore';
import type { Shelter } from '../types/game';

const PREVIEW_MAP_SHELTERS: Shelter[] = SHELTER_PLAZAS.map((sp) => ({
  id: sp.id,
  name: sp.id,
  x: sp.x,
  z: sp.z,
  needed: { blankets: 3, jackets: 2, coats: 2 },
  filled: { blankets: 0, jackets: 0, coats: 0 },
  reserved: { blankets: 0, jackets: 0, coats: 0 },
  warmth: 80,
  status: 'normal',
}));

const RADAR_SIZE = 172;
const FULL_SIZE = 600;
const RADAR_VIEW_WORLD = 285;
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

const w2c = (wx: number, wz: number, size: number): [number, number] => [
  ((wx + WORLD_HALF) / (WORLD_HALF * 2)) * size,
  ((wz + WORLD_HALF) / (WORLD_HALF * 2)) * size,
];

/** Builds a smooth closed polygon ribbon from variable-width river samples (no scalloped segments!). */
function traceRiverPolygon(ctx: CanvasRenderingContext2D, size: number, extraWidth: number) {
  const scale = size / (WORLD_HALF * 2);
  const left: Array<[number, number]> = [];
  const right: Array<[number, number]> = [];

  for (let i = 0; i < RIVER_SAMPLES.length; i++) {
    const prev = RIVER_SAMPLES[Math.max(0, i - 1)];
    const curr = RIVER_SAMPLES[i];
    const next = RIVER_SAMPLES[Math.min(RIVER_SAMPLES.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const hw = (curr.width + extraWidth) * 0.5;
    left.push(w2c(curr.x + nx * hw, curr.z + nz * hw, size));
    right.push(w2c(curr.x - nx * hw, curr.z - nz * hw, size));
  }

  ctx.beginPath();
  left.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  for (let i = right.length - 1; i >= 0; i--) {
    ctx.lineTo(right[i][0], right[i][1]);
  }
  ctx.closePath();
  void scale;
}

function renderStaticTown(layout: WorldLayout, size: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d')!;
  const scale = size / (WORLD_HALF * 2);

  // Dark-alpine terrain base
  ctx.fillStyle = '#0d1627';
  ctx.fillRect(0, 0, size, size);

  // Subtle A1-F6 reference grid lines
  ctx.strokeStyle = 'rgba(148,163,184,0.06)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const p = (i / 6) * size;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Smooth two-pass river polygons (clean shoreline, zero banding/ribs!)
  traceRiverPolygon(ctx, size, 12);
  ctx.fillStyle = '#1e3a5f';
  ctx.fill();

  traceRiverPolygon(ctx, size, 0);
  ctx.fillStyle = '#0284c7';
  ctx.fill();

  // Cobblestone plazas (C1, M1, H0, S1, S2, S3)
  ctx.fillStyle = 'rgba(148,163,184,0.22)';
  for (const [k, r] of [
    ['C1', 42],
    ['M1', 32],
    ['H0', 34],
  ] as const) {
    const [px, py] = w2c(NODES[k].x, NODES[k].z, size);
    ctx.beginPath();
    ctx.arc(px, py, r * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(203,213,225,0.28)';
  for (const sp of SHELTER_PLAZAS) {
    const [px, py] = w2c(sp.x, sp.z, size);
    ctx.beginPath();
    ctx.arc(px, py, sp.r * scale, 0, Math.PI * 2);
    ctx.fill();
    // Main 2-story shelter lodge footprint + fenced yard border
    if (sp.id === 'S1') {
      // Expanded S1 Pine Ridge Sanctuary Campus (114x86)
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(px - 18 * scale, py - 62 * scale, 114 * scale, 86 * scale);
      ctx.fillStyle = 'rgba(180, 198, 217, 0.22)';
      ctx.fillRect(px - 18 * scale, py - 62 * scale, 114 * scale, 86 * scale);
      ctx.fillStyle = '#7a4236';
      ctx.fillRect(px - 10 * scale, py - 9 * scale, 20 * scale, 10 * scale); // Main lodge
      ctx.fillStyle = '#5a4a3d';
      ctx.fillRect(px + 28 * scale, py - 33 * scale, 20 * scale, 10 * scale); // Dorm
      ctx.fillStyle = '#6e3b30';
      ctx.fillRect(px + 57 * scale, py - 32 * scale, 22 * scale, 12 * scale); // Dining Hall
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(px + 29 * scale, py - 1 * scale, 13 * scale, 9 * scale); // Medical Tent
      ctx.fillStyle = '#8f7259';
      ctx.fillRect(px + 66 * scale, py - 1 * scale, 16 * scale, 10 * scale); // Barn
    } else {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px - 18 * scale, py - 14 * scale, 36 * scale, 28 * scale);
      ctx.fillStyle = '#7a4236';
      ctx.fillRect(px - 10 * scale, py - 9 * scale, 20 * scale, 10 * scale);
    }
    ctx.fillStyle = 'rgba(203,213,225,0.28)';
  }

  // H0 Riverfront dock piers
  ctx.fillStyle = '#927963';
  for (const pd of PIER_DEFS) {
    const [px, py] = w2c(pd.x, pd.z, size);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-pd.rot);
    ctx.fillRect((-pd.w * scale) / 2, (-pd.len * scale) / 2, pd.w * scale, pd.len * scale);
    ctx.restore();
  }

  // Road shoulders (including 6 exit highways & C1 roundabout!)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const e of ROAD_EDGES) {
    if (e.isRoundabout) continue;
    const [x1, y1] = w2c(NODES[e.a].x, NODES[e.a].z, size);
    const [x2, y2] = w2c(NODES[e.b].x, NODES[e.b].z, size);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = (e.w + 3) * scale;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  for (const hw of EXIT_HIGHWAYS) {
    const [x0, y0] = w2c(hw.pts[0].x, hw.pts[0].z, size);
    const [x1, y1] = w2c(hw.pts[1].x, hw.pts[1].z, size);
    const [x2, y2] = w2c(hw.pts[2].x, hw.pts[2].z, size);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = (hw.w + 3) * scale;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1, y1, x2, y2);
    ctx.stroke();
  }
  const [rcx, rcy] = w2c(ROUNDABOUT_C1.x, ROUNDABOUT_C1.z, size);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = (ROUNDABOUT_C1.width + 3) * scale;
  ctx.beginPath();
  ctx.arc(rcx, rcy, ROUNDABOUT_C1.radius * scale, 0, Math.PI * 2);
  ctx.stroke();

  // Road asphalt lanes
  for (const e of ROAD_EDGES) {
    if (e.isRoundabout) continue;
    const [x1, y1] = w2c(NODES[e.a].x, NODES[e.a].z, size);
    const [x2, y2] = w2c(NODES[e.b].x, NODES[e.b].z, size);
    ctx.strokeStyle = e.isBridge ? '#64748b' : '#475569';
    ctx.lineWidth = Math.max(1.8, e.w * scale);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  for (const hw of EXIT_HIGHWAYS) {
    const [x0, y0] = w2c(hw.pts[0].x, hw.pts[0].z, size);
    const [x1, y1] = w2c(hw.pts[1].x, hw.pts[1].z, size);
    const [x2, y2] = w2c(hw.pts[2].x, hw.pts[2].z, size);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(1.8, hw.w * scale);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1, y1, x2, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = ROUNDABOUT_C1.width * scale;
  ctx.beginPath();
  ctx.arc(rcx, rcy, ROUNDABOUT_C1.radius * scale, 0, Math.PI * 2);
  ctx.stroke();

  // All ~230 rotated building footprints
  for (const b of layout.buildings) {
    const [bx, by] = w2c(b.x, b.z, size);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-b.rotY);
    ctx.fillStyle =
      b.archetype === 'shop'
        ? 'rgba(251,191,36,0.34)'
        : b.archetype === 'civic'
          ? 'rgba(148,163,184,0.48)'
          : b.archetype === 'industrial'
            ? 'rgba(56,189,248,0.30)'
            : b.archetype === 'residential'
              ? 'rgba(214,200,178,0.42)'
              : b.archetype === 'woodsman'
                ? 'rgba(180,140,104,0.40)'
                : 'rgba(203,213,225,0.40)';
    ctx.fillRect((-b.w * scale) / 2, (-b.d * scale) / 2, b.w * scale, b.d * scale);
    ctx.restore();
  }

  // Bridge outlines
  for (const bd of BRIDGE_DEFS) {
    const [bx, by] = w2c(bd.x, bd.z, size);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-bd.rot);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect((-bd.w * scale) / 2, (-bd.len * scale) / 2, bd.w * scale, bd.len * scale);
    ctx.restore();
  }

  // Expanded H0 Riverfront Industrial Campus footprint (West Core + East Annex + Flush H0_GATE driveway!)
  {
    // West Core slab: local x∈[-68,32], z∈[-48,24]
    const [wx0, wy0] = w2c(NODES.H0.x - 68, NODES.H0.z - 48, size);
    ctx.fillStyle = 'rgba(130, 142, 155, 0.34)';
    ctx.fillRect(wx0, wy0, 100 * scale, 72 * scale);
    ctx.strokeStyle = 'rgba(217, 140, 36, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(wx0, wy0, 100 * scale, 72 * scale);
    // East Riverfront Annex slab: local x∈[32,112], z∈[-86,24]
    const [ex0, ey0] = w2c(NODES.H0.x + 32, NODES.H0.z - 86, size);
    ctx.fillStyle = 'rgba(110, 124, 140, 0.34)';
    ctx.fillRect(ex0, ey0, 80 * scale, 110 * scale);
    ctx.strokeRect(ex0, ey0, 80 * scale, 110 * scale);
    // Flush south gate driveway connecting to H0_GATE
    const [gx0, gy0] = w2c(NODES.H0.x - 14, NODES.H0.z + 24, size);
    ctx.fillStyle = '#475569';
    ctx.fillRect(gx0, gy0, 28 * scale, 28 * scale);
    // Main Sorting Warehouse
    const [whx, why] = w2c(NODES.H0.x - 21, NODES.H0.z - 25, size);
    ctx.fillStyle = '#4c5760';
    ctx.fillRect(whx, why, 24 * scale, 14 * scale);
    // Overflow Storage Annex B
    const [anx, any] = w2c(NODES.H0.x + 69, NODES.H0.z - 31, size);
    ctx.fillStyle = '#5a6978';
    ctx.fillRect(anx, any, 26 * scale, 14 * scale);
    // Maintenance Bay
    const [mx, my] = w2c(NODES.H0.x + 12.5, NODES.H0.z - 7.5, size);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(mx, my, 12 * scale, 11 * scale);
    // Yellow gantry crane indicator
    const [crx, cry] = w2c(NODES.H0.x + 44, NODES.H0.z - 80, size);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(crx, cry, 16 * scale, 8 * scale);
  }

  // H0 Hub dot (centered on open yard apron)
  const [hx, hy] = w2c(NODES.H0.x, NODES.H0.z + 10, size);
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath();
  ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  return off;
}

function clampPan(panX: number, panY: number, zoom: number): [number, number] {
  const maxOffset = ((zoom - 1) * FULL_SIZE) / 2;
  return [
    Math.max(-maxOffset, Math.min(maxOffset, panX)),
    Math.max(-maxOffset, Math.min(maxOffset, panY)),
  ];
}

export function MiniMapRadar({ layout }: { layout: WorldLayout }) {
  const radarCanvasRef = useRef<HTMLCanvasElement>(null);
  const fullCanvasRef = useRef<HTMLCanvasElement>(null);

  const district = useGameStore((s) => s.hudMetrics.district);
  const mode = useGameStore((s) => s.mode);
  const freeCam = useGameStore((s) => s.freeCam);
  const mapExpanded = useGameStore((s) => s.mapExpanded);
  const toggleMapExpanded = useGameStore((s) => s.toggleMapExpanded);
  const setMapExpanded = useGameStore((s) => s.setMapExpanded);
  const teleportFreeCam = useGameStore((s) => s.teleportFreeCam);
  const customWaypoint = useGameStore((s) => s.customWaypoint);
  const setCustomWaypoint = useGameStore((s) => s.setCustomWaypoint);
  const clearCustomWaypoint = useGameStore((s) => s.clearCustomWaypoint);

  const [navText, setNavText] = useState('');
  const [navColor, setNavColor] = useState('#22d3ee');
  const [zoomUi, setZoomUi] = useState(1);

  // Full map pan/zoom kept in ref so 12Hz redraws stay buttery smooth
  const viewRef = useRef({ zoom: 1, panX: 0, panY: 0, dragging: false, moved: false, lastX: 0, lastY: 0 });

  const bgCanvas = useMemo(() => renderStaticTown(layout, FULL_SIZE), [layout]);

  const applyZoom = (nextZoom: number, pivotCanvasX = FULL_SIZE / 2, pivotCanvasY = FULL_SIZE / 2) => {
    const v = viewRef.current;
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    if (clamped === v.zoom) return;
    const ratio = clamped / v.zoom;
    const cx = FULL_SIZE / 2;
    const cy = FULL_SIZE / 2;
    const nextPanX = (v.panX + (cx - pivotCanvasX)) * ratio - (cx - pivotCanvasX);
    const nextPanY = (v.panY + (cy - pivotCanvasY)) * ratio - (cy - pivotCanvasY);
    const [cpX, cpY] = clampPan(nextPanX, nextPanY, clamped);
    v.zoom = clamped;
    v.panX = cpX;
    v.panY = cpY;
    setZoomUi(Math.round(clamped * 10) / 10);
  };

  const resetView = () => {
    viewRef.current.zoom = 1;
    viewRef.current.panX = 0;
    viewRef.current.panY = 0;
    setZoomUi(1);
  };

  useEffect(() => {
    const id = setInterval(() => {
      const state = useGameStore.getState();
      const mapShelters = state.shelters.length > 0 ? state.shelters : PREVIEW_MAP_SHELTERS;
      const pxWorld = state.freeCam
        ? liveSim.freeCamX
        : state.mode === 'driving'
          ? liveSim.vanX
          : liveSim.walkerX;
      const pzWorld = state.freeCam
        ? liveSim.freeCamZ
        : state.mode === 'driving'
          ? liveSim.vanZ
          : liveSim.walkerZ;
      const heading = state.freeCam
        ? liveSim.freeCamYaw
        : state.mode === 'driving'
          ? liveSim.vanAngle
          : liveSim.walkerAngle;

      const target = state.freeCam
        ? null
        : resolveGpsTarget({
            customWaypoint: state.customWaypoint,
            vanCargo: state.vanCargo,
            footCargo: state.footCargo,
            shelters: mapShelters,
          });

      const gps = target ? findRoadPath(pxWorld, pzWorld, target.x, target.z) : null;
      if (target && gps) {
        setNavText(`${Math.round(gps.distance)}m → ${target.label}`);
        setNavColor(target.color);
      } else {
        setNavText('');
      }

      // 1) Compact GTA Heading-Up Rotating Radar
      const radar = radarCanvasRef.current;
      if (radar) {
        const ctx = radar.getContext('2d')!;
        const half = RADAR_SIZE / 2;
        const pxPerWorld = half / RADAR_VIEW_WORLD;

        ctx.save();
        ctx.clearRect(0, 0, RADAR_SIZE, RADAR_SIZE);
        ctx.fillStyle = '#090f1d';
        ctx.fillRect(0, 0, RADAR_SIZE, RADAR_SIZE);

        ctx.translate(half, half + 10);
        ctx.rotate(heading);
        ctx.scale(pxPerWorld, pxPerWorld);
        ctx.translate(-pxWorld, -pzWorld);

        ctx.drawImage(bgCanvas, -WORLD_HALF, -WORLD_HALF, WORLD_HALF * 2, WORLD_HALF * 2);

        if (gps && target && gps.points.length > 1) {
          ctx.strokeStyle = target.color;
          ctx.lineWidth = 10;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          gps.points.forEach((pt, i) => {
            if (i === 0) ctx.moveTo(pt.x, pt.z);
            else ctx.lineTo(pt.x, pt.z);
          });
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        for (const s of mapShelters) {
          ctx.fillStyle = s.status === 'full' ? '#22c55e' : s.status === 'critical' || s.warmth < 35 ? '#f43f5e' : '#f59e0b';
          ctx.beginPath();
          ctx.arc(s.x, s.z, 12, 0, Math.PI * 2);
          ctx.fill();
        }

        if (state.customWaypoint) {
          ctx.fillStyle = '#c084fc';
          ctx.beginPath();
          ctx.arc(state.customWaypoint.x, state.customWaypoint.z, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        ctx.fillStyle = '#fde047';
        for (const d of liveSim.droppedBundles) {
          ctx.fillRect(d.x - 6, d.z - 6, 12, 12);
        }

        ctx.fillStyle = '#c084fc';
        for (const c of liveSim.chors) {
          ctx.beginPath();
          ctx.arc(c.x, c.z, 9, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const p of state.players) {
          if (p.id === state.playerId) continue;
          ctx.fillStyle = p.color || '#38bdf8';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(p.x, p.z, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();

        // Orbiting North indicator badge
        const nAngle = heading - Math.PI / 2;
        const cnx = Math.max(10, Math.min(RADAR_SIZE - 10, half + Math.cos(nAngle) * (half - 11)));
        const cny = Math.max(10, Math.min(RADAR_SIZE - 10, half + 10 + Math.sin(nAngle) * (half - 11)));
        ctx.fillStyle = 'rgba(15,23,42,0.92)';
        ctx.beginPath();
        ctx.arc(cnx, cny, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('N', cnx, cny + 0.5);

        // Centered directional player chevron
        ctx.save();
        ctx.translate(half, half + 10);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(6, 6);
        ctx.lineTo(0, 3);
        ctx.lineTo(-6, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 2) Expanded Zoomable/Pannable North-Up Full Map
      const full = fullCanvasRef.current;
      if (state.mapExpanded && full) {
        const ctx = full.getContext('2d')!;
        const v = viewRef.current;
        const invZ = 1 / v.zoom;

        ctx.save();
        ctx.fillStyle = '#0d1627';
        ctx.fillRect(0, 0, FULL_SIZE, FULL_SIZE);

        ctx.translate(FULL_SIZE / 2 + v.panX, FULL_SIZE / 2 + v.panY);
        ctx.scale(v.zoom, v.zoom);
        ctx.translate(-FULL_SIZE / 2, -FULL_SIZE / 2);

        ctx.drawImage(bgCanvas, 0, 0);

        // Hazards
        for (const ic of layout.icePatches) {
          const [ix, iy] = w2c(ic.x, ic.z, FULL_SIZE);
          ctx.fillStyle = 'rgba(56,189,248,0.28)';
          ctx.beginPath();
          ctx.arc(ix, iy, ic.r * (FULL_SIZE / 1200), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f97316';
        for (const sp of layout.spikeHazards) {
          const [sx, sy] = w2c(sp.x, sp.z, FULL_SIZE);
          const s = 4.5 * Math.max(0.55, invZ);
          ctx.beginPath();
          ctx.moveTo(sx, sy - s);
          ctx.lineTo(sx + s, sy + s);
          ctx.lineTo(sx - s, sy + s);
          ctx.closePath();
          ctx.fill();
        }

        // District Labels (kept readable across zoom levels)
        ctx.font = `bold ${Math.round(11 * Math.max(0.5, invZ))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(226,232,240,0.82)';
        const labels: Array<[string, number, number]> = [
          ['PINE RIDGE', -120, -340],
          ['OLD MARKET', -255, -110],
          ['CIVIC SQUARE', 225, -120],
          ['RESIDENTIAL', 300, 375],
          ['INDUSTRIAL HUB', -195, 385],
        ];
        for (const [text, wx, wz] of labels) {
          const [lx, ly] = w2c(wx, wz, FULL_SIZE);
          ctx.fillText(text, lx, ly);
        }

        // Live GPS route polyline (only on 2D map!)
        if (gps && target && gps.points.length > 1) {
          ctx.strokeStyle = target.color;
          ctx.lineWidth = Math.max(2.2, 4.5 * invZ);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          gps.points.forEach((pt, i) => {
            const [gx, gy] = w2c(pt.x, pt.z, FULL_SIZE);
            if (i === 0) ctx.moveTo(gx, gy);
            else ctx.lineTo(gx, gy);
          });
          ctx.stroke();
        }

        // Shelters with labels
        ctx.font = `bold ${Math.round(10 * Math.max(0.55, invZ))}px sans-serif`;
        const markerR = 7 * Math.max(0.55, invZ);
        for (const s of mapShelters) {
          const [sx, sy] = w2c(s.x, s.z, FULL_SIZE);
          ctx.fillStyle = s.status === 'full' ? '#22c55e' : s.status === 'critical' || s.warmth < 35 ? '#f43f5e' : '#f59e0b';
          ctx.beginPath();
          ctx.arc(sx, sy, markerR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2 * Math.max(0.55, invZ);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillText(s.name.split(' ')[0], sx, sy - markerR - 4 * Math.max(0.55, invZ));
        }

        // H0 Hub label
        const [hx, hy] = w2c(NODES.H0.x, NODES.H0.z, FULL_SIZE);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(hx, hy, markerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ecfeff';
        ctx.fillText('H0 HUB', hx, hy - markerR - 4 * Math.max(0.55, invZ));

        // Custom Waypoint Pin
        if (state.customWaypoint) {
          const [wx, wy] = w2c(state.customWaypoint.x, state.customWaypoint.z, FULL_SIZE);
          ctx.fillStyle = '#c084fc';
          ctx.beginPath();
          ctx.arc(wx, wy, markerR * 1.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2 * Math.max(0.55, invZ);
          ctx.stroke();
          ctx.fillStyle = '#f3e8ff';
          ctx.fillText('PIN', wx, wy - markerR - 5 * Math.max(0.55, invZ));
        }

        // Winter Chors
        ctx.fillStyle = '#c084fc';
        for (const c of liveSim.chors) {
          const [cx, cy] = w2c(c.x, c.z, FULL_SIZE);
          ctx.beginPath();
          ctx.arc(cx, cy, 4.5 * Math.max(0.55, invZ), 0, Math.PI * 2);
          ctx.fill();
        }

        // Remote multiplayer players with color dots + names
        for (const p of state.players) {
          if (p.id === state.playerId) continue;
          const [rx, ry] = w2c(p.x, p.z, FULL_SIZE);
          const pr = 5.5 * Math.max(0.55, invZ);
          ctx.fillStyle = p.color || '#38bdf8';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6 * Math.max(0.55, invZ);
          ctx.beginPath();
          ctx.arc(rx, ry, pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = `600 ${Math.round(9 * Math.max(0.65, invZ))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(p.name.slice(0, 12), rx, ry - pr - 3 * Math.max(0.55, invZ));
        }

        // Local player rotated chevron
        const [px, py] = w2c(pxWorld, pzWorld, FULL_SIZE);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-heading);
        ctx.scale(Math.max(0.55, invZ), Math.max(0.55, invZ));
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(6, 7);
        ctx.lineTo(0, 3);
        ctx.lineTo(-6, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.restore();
      }
    }, 80);

    return () => clearInterval(id);
  }, [bgCanvas, layout]);

  const screenToCanvas = (e: React.MouseEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) / rect.width) * FULL_SIZE,
      ((e.clientY - rect.top) / rect.height) * FULL_SIZE,
    ];
  };

  const handleFullWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const [cx, cy] = screenToCanvas(e);
    const factor = e.deltaY > 0 ? 0.84 : 1.2;
    applyZoom(viewRef.current.zoom * factor, cx, cy);
  };

  const handleFullMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const v = viewRef.current;
    v.dragging = true;
    v.moved = false;
    v.lastX = e.clientX;
    v.lastY = e.clientY;
  };

  const handleFullMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const v = viewRef.current;
    if (!v.dragging) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - v.lastX) / rect.width) * FULL_SIZE;
    const dy = ((e.clientY - v.lastY) / rect.height) * FULL_SIZE;
    if (Math.hypot(e.clientX - v.lastX, e.clientY - v.lastY) > 3) v.moved = true;
    v.lastX = e.clientX;
    v.lastY = e.clientY;
    const [cpX, cpY] = clampPan(v.panX + dx, v.panY + dy, v.zoom);
    v.panX = cpX;
    v.panY = cpY;
  };

  const handleFullMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const v = viewRef.current;
    const wasDrag = v.moved;
    v.dragging = false;
    v.moved = false;
    if (wasDrag || e.button !== 0) return;

    // Regular click teleports in Free Cam, or drops custom GPS waypoint in gameplay
    const [cx, cy] = screenToCanvas(e);
    const mapX = (cx - FULL_SIZE / 2 - v.panX) / v.zoom + FULL_SIZE / 2;
    const mapY = (cy - FULL_SIZE / 2 - v.panY) / v.zoom + FULL_SIZE / 2;
    const wx = (mapX / FULL_SIZE) * (WORLD_HALF * 2) - WORLD_HALF;
    const wz = (mapY / FULL_SIZE) * (WORLD_HALF * 2) - WORLD_HALF;
    if (useGameStore.getState().freeCam) {
      const targetY = Math.max(liveSim.freeCamY, getTerrainHeight(wx, wz) + 28);
      teleportFreeCam(wx, targetY, wz, liveSim.freeCamYaw, liveSim.freeCamPitch);
      setMapExpanded(false);
      return;
    }
    setCustomWaypoint({ x: Math.round(wx), z: Math.round(wz), label: 'PIN' });
  };

  return (
    <>
      {/* Compact Bottom-Left Borderless Rotating Radar */}
      <button
        type="button"
        onClick={toggleMapExpanded}
        className="pointer-events-auto group text-left transition"
        title="Click or press M to open full interactive map"
      >
        <canvas
          ref={radarCanvasRef}
          width={RADAR_SIZE}
          height={RADAR_SIZE}
          className="block rounded-[2px] border border-slate-400/30 group-hover:border-slate-200/70 bg-slate-950/90 transition"
        />
        <div className="hud-text-shadow flex items-baseline justify-between gap-2 pt-1 text-[10px] tabular-nums">
          <span className="truncate max-w-[92px] font-medium text-slate-200">{district}</span>
          {navText ? (
            <span className="font-mono font-semibold whitespace-nowrap" style={{ color: navColor }}>
              {navText}
            </span>
          ) : (
            <span className="font-mono text-slate-400 group-hover:text-slate-200 transition">
              {freeCam ? 'CAM' : mode === 'driving' ? 'VAN' : 'FOOT'} · M
            </span>
          )}
        </div>
      </button>

      {/* Expandable Full-Screen Interactive North-Up Map with Zoom & Pan */}
      {mapExpanded && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#060b16]/80 p-4"
          onClick={toggleMapExpanded}
        >
          <div
            className="hud-surface flex max-w-[92vw] flex-col gap-2.5 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-400/15 pb-2.5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-100">
                  Town Map
                </div>
                <div className="text-[11px] text-slate-400">
                  {freeCam
                    ? 'Click teleport · Scroll zoom · Drag pan'
                    : 'Click pin · Scroll zoom · Drag pan · Right-click clear'}
                </div>
              </div>
              <div className="flex items-center gap-2.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => applyZoom(viewRef.current.zoom * 0.8)}
                  className="px-1.5 py-0.5 font-mono text-slate-300 hover:text-white transition"
                  title="Zoom Out"
                >
                  −
                </button>
                <span className="min-w-[34px] text-center font-mono tabular-nums text-slate-200">
                  {zoomUi.toFixed(1)}×
                </span>
                <button
                  type="button"
                  onClick={() => applyZoom(viewRef.current.zoom * 1.25)}
                  className="px-1.5 py-0.5 font-mono text-slate-300 hover:text-white transition"
                  title="Zoom In"
                >
                  +
                </button>
                {zoomUi > 1 && (
                  <button
                    type="button"
                    onClick={resetView}
                    className="text-slate-400 hover:text-white transition"
                  >
                    Reset
                  </button>
                )}
                {customWaypoint && (
                  <button
                    type="button"
                    onClick={clearCustomWaypoint}
                    className="text-purple-300 hover:text-purple-200 transition"
                  >
                    Clear Pin
                  </button>
                )}
                <span className="h-3 w-px bg-slate-600/60" />
                <button
                  type="button"
                  onClick={toggleMapExpanded}
                  className="font-semibold text-slate-200 hover:text-white transition"
                >
                  Close [M]
                </button>
              </div>
            </div>

            <canvas
              ref={fullCanvasRef}
              width={FULL_SIZE}
              height={FULL_SIZE}
              onWheel={handleFullWheel}
              onMouseDown={handleFullMouseDown}
              onMouseMove={handleFullMouseMove}
              onMouseUp={handleFullMouseUp}
              onMouseLeave={() => {
                viewRef.current.dragging = false;
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                clearCustomWaypoint();
              }}
              className="block h-[min(78vw,66vh)] w-[min(78vw,66vh)] select-none rounded-[2px] border border-slate-400/20 cursor-grab active:cursor-grabbing"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full bg-cyan-400" /> H0 Hub</span>
                <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full bg-amber-400" /> Shelter</span>
                <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full bg-emerald-400" /> Full</span>
                <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full bg-purple-400" /> Pin / Chor</span>
                <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 bg-orange-500" /> Spikes</span>
                <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full bg-sky-400/60" /> Ice</span>
              </div>
              {navText && (
                <span className="font-mono font-semibold tabular-nums" style={{ color: navColor }}>
                  {navText}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
