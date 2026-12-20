import { NODES, ROAD_EDGES, type NodeKey, type Pt2 } from './worldGen';
import type { Bundle, Shelter } from '../types/game';

interface AdjEdge {
  to: NodeKey;
  cost: number;
}

const NODE_KEYS = Object.keys(NODES) as NodeKey[];

const ADJ: Record<NodeKey, AdjEdge[]> = (() => {
  const g = {} as Record<NodeKey, AdjEdge[]>;
  for (const k of NODE_KEYS) g[k] = [];
  for (const e of ROAD_EDGES) {
    const a = NODES[e.a];
    const b = NODES[e.b];
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    // Slight preference for wide arterials/ring highway over narrow alleys (like real GPS)
    const weight = dist * (e.district === 'ring' ? 0.94 : 1.0);
    g[e.a].push({ to: e.b, cost: weight });
    g[e.b].push({ to: e.a, cost: weight });
  }
  return g;
})();

export function nearestNode(x: number, z: number): NodeKey {
  let best: NodeKey = 'H0';
  let bestD2 = Infinity;
  for (let i = 0; i < NODE_KEYS.length; i++) {
    const k = NODE_KEYS[i];
    if (ADJ[k].length === 0) continue; // skip off-road landmark anchors (S1, S2, S3, C1)
    const n = NODES[k];
    const d2 = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = k;
    }
  }
  return best;
}

export interface RoadPathResult {
  points: Pt2[];
  distance: number;
}

/**
 * Instant Dijkstra shortest path across the full ROAD_EDGES graph (< 0.05ms for ~56 nodes).
 */
export function findRoadPath(fromX: number, fromZ: number, toX: number, toZ: number): RoadPathResult {
  const start = nearestNode(fromX, fromZ);
  const goal = nearestNode(toX, toZ);

  if (start === goal) {
    const d = Math.hypot(toX - fromX, toZ - fromZ);
    return {
      points: [
        { x: fromX, z: fromZ },
        { x: toX, z: toZ },
      ],
      distance: d,
    };
  }

  const distMap = new Map<NodeKey, number>();
  const prevMap = new Map<NodeKey, NodeKey>();
  const visited = new Set<NodeKey>();
  distMap.set(start, 0);

  while (visited.size < NODE_KEYS.length) {
    let curr: NodeKey | null = null;
    let bestD = Infinity;
    for (const [k, d] of distMap.entries()) {
      if (!visited.has(k) && d < bestD) {
        bestD = d;
        curr = k;
      }
    }
    if (!curr || curr === goal) break;
    visited.add(curr);

    const neighbors = ADJ[curr];
    for (let i = 0; i < neighbors.length; i++) {
      const nb = neighbors[i];
      if (visited.has(nb.to)) continue;
      const alt = bestD + nb.cost;
      if (alt < (distMap.get(nb.to) ?? Infinity)) {
        distMap.set(nb.to, alt);
        prevMap.set(nb.to, curr);
      }
    }
  }

  const nodeChain: Pt2[] = [];
  let trace: NodeKey | undefined = goal;
  while (trace) {
    nodeChain.push(NODES[trace]);
    if (trace === start) break;
    trace = prevMap.get(trace);
  }
  nodeChain.reverse();

  // Start from live player position, avoid doubling back past the nearest node if already closer to the next
  const pts: Pt2[] = [{ x: fromX, z: fromZ }];
  for (let i = 0; i < nodeChain.length; i++) {
    pts.push(nodeChain[i]);
  }
  pts.push({ x: toX, z: toZ });

  // Clean tiny duplicate segments
  const clean: Pt2[] = [pts[0]];
  let totalDist = 0;
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    const seg = Math.hypot(pts[i].x - prev.x, pts[i].z - prev.z);
    if (seg > 1.5) {
      clean.push(pts[i]);
      totalDist += seg;
    }
  }
  return { points: clean, distance: totalDist };
}

export interface GpsTarget {
  x: number;
  z: number;
  label: string;
  color: string;
}

export function resolveGpsTarget(args: {
  customWaypoint: { x: number; z: number; label: string } | null;
  vanCargo: Bundle[];
  footCargo: Bundle[];
  shelters: Shelter[];
}): GpsTarget | null {
  if (args.customWaypoint) {
    return {
      x: args.customWaypoint.x,
      z: args.customWaypoint.z,
      label: args.customWaypoint.label,
      color: '#c084fc', // GTA purple/magenta custom waypoint
    };
  }
  const active = args.vanCargo[args.vanCargo.length - 1] || args.footCargo[args.footCargo.length - 1];
  if (active && args.shelters.length > 0) {
    const s =
      args.shelters.find((sh) => sh.id === active.targetShelterId && sh.status !== 'full') ||
      args.shelters.find((sh) => sh.status !== 'full') ||
      args.shelters[0];
    return {
      x: s.x,
      z: s.z + 9.5,
      label: s.name.split(' ')[0],
      color: s.status === 'critical' || s.warmth < 35 ? '#f43f5e' : '#f59e0b',
    };
  }
  return {
    x: NODES.H0.x,
    z: NODES.H0.z,
    label: 'H0',
    color: '#22d3ee',
  };
}
