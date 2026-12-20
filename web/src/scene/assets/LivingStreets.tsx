import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sfx } from '../../audio/sfx';
import { useGameStore } from '../../store/gameStore';
import { liveSim } from '../liveSim';
import { CATEGORY_COLORS, getDriveHeight, getTerrainHeight, type WorldLayout } from '../worldGen';
import { getVanTextures } from './vanTextures';

const MAX_DROPPED_POOL = 8;

export function LivingStreets({ layout }: { layout: WorldLayout }) {
  const vanTex = useMemo(() => getVanTextures(), []);
  const droppedGeo = useMemo(() => new RoundedBoxGeometry(1.18, 0.88, 1.18, 2, 0.1), []);
  const steamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const tlRefs = useRef<
    Array<{
      timer: number;
      rMat: THREE.MeshBasicMaterial | null;
      yMat: THREE.MeshBasicMaterial | null;
      gMat: THREE.MeshBasicMaterial | null;
    }>
  >(
    layout.trafficLightPositions.map((_, idx) => ({
      timer: idx * 4,
      rMat: null,
      yMat: null,
      gMat: null,
    }))
  );
  const aiCarState = useMemo(
    () => layout.aiCarPairs.map((cp) => ({ ...cp, t: cp.offset, dir: 1 })),
    [layout.aiCarPairs]
  );
  const aiCarRefs = useRef<Array<THREE.Mesh | null>>([]);
  const pedRefs = useRef<Array<THREE.Mesh | null>>([]);
  const chorGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const chorBadgeRefs = useRef<Array<THREE.Mesh | null>>([]);
  const chorStolenRefs = useRef<Array<THREE.Mesh | null>>([]);
  const droppedRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const store = useGameStore.getState();
    const isShiftActive = store.meta?.status === 'active';

    // 1. Chai stall rising steam puffs
    for (let i = 0; i < steamRefs.current.length; i++) {
      const m = steamRefs.current[i];
      if (!m) continue;
      const phase = (elapsed * 1.4 + i * 1.1) % 4.5;
      const stallIdx = Math.floor(i / 3);
      const stall = layout.chaiCoords[stallIdx];
      const baseY = stall ? getTerrainHeight(stall.x, stall.z) : 0;
      m.position.y = baseY + 3.5 + phase;
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.45 - phase * 0.1);
    }

    // 2. Traffic light cycle
    for (let i = 0; i < tlRefs.current.length; i++) {
      const tl = tlRefs.current[i];
      tl.timer = (tl.timer + dt) % 14;
      const st = tl.timer < 6.5 ? 'GREEN' : tl.timer < 8.5 ? 'YELLOW' : 'RED';
      tl.gMat?.color.setHex(st === 'GREEN' ? 0x22c55e : 0x0a3f1a);
      tl.yMat?.color.setHex(st === 'YELLOW' ? 0xeab308 : 0x3f2e0a);
      tl.rMat?.color.setHex(st === 'RED' ? 0xef4444 : 0x3f0a0a);
    }

    // 3. AI Traffic Cars
    for (let i = 0; i < aiCarState.length; i++) {
      const c = aiCarState[i];
      const m = aiCarRefs.current[i];
      if (!m) continue;
      const segLen = Math.hypot(c.b.x - c.a.x, c.b.z - c.a.z) || 1;
      c.t += c.dir * (14 / segLen) * dt;
      if (c.t > 1) {
        c.t = 1;
        c.dir = -1;
      } else if (c.t < 0) {
        c.t = 0;
        c.dir = 1;
      }
      const ax = c.a.x + (c.b.x - c.a.x) * c.t;
      const az = c.a.z + (c.b.z - c.a.z) * c.t;
      m.position.set(ax, getDriveHeight(ax, az) + 1.05, az);
      m.rotation.y = Math.atan2(c.b.x - c.a.x, c.b.z - c.a.z);
    }

    // 4. Ambient Pedestrians
    for (let i = 0; i < layout.pedestrianBases.length; i++) {
      const p = layout.pedestrianBases[i];
      const m = pedRefs.current[i];
      if (!m) continue;
      const angle = p.ph + elapsed * 0.55;
      const px = p.bx + Math.cos(angle) * p.rad;
      const pz = p.bz + Math.sin(angle) * p.rad;
      m.position.set(px, getDriveHeight(px, pz) + 0.9, pz);
    }

    // 5. Dropped Bundle Bounce Physics (pooled meshes, zero React re-renders)
    for (let i = 0; i < MAX_DROPPED_POOL; i++) {
      const mesh = droppedRefs.current[i];
      if (!mesh) continue;
      const db = liveSim.droppedBundles[i];
      if (!db) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      const groundY = getDriveHeight(db.x, db.z) + 0.55;
      if (db.y > groundY || db.vy > 0) {
        db.vy -= 18 * dt;
        db.x += db.vx * dt;
        db.y += db.vy * dt;
        db.z += db.vz * dt;
        if (db.y < groundY) {
          db.y = groundY;
          db.vy *= -0.3;
          db.vx *= 0.6;
          db.vz *= 0.6;
        }
      }
      mesh.position.set(db.x, db.y, db.z);
      mesh.rotation.y += dt * 2.2;
      const dropMat = mesh.material as THREE.MeshStandardMaterial;
      const dropTex = vanTex.bundles[db.bundle.category];
      if (dropMat.map !== dropTex) {
        dropMat.map = dropTex;
        dropMat.needsUpdate = true;
      }
      dropMat.emissive.set(CATEGORY_COLORS[db.bundle.category]);
    }

    // 6. Winter Chors State Machine
    if (!isShiftActive) return;
    for (let i = 0; i < liveSim.chors.length; i++) {
      const c = liveSim.chors[i];
      const grp = chorGroupRefs.current[i];
      const badge = chorBadgeRefs.current[i];
      const stolen = chorStolenRefs.current[i];
      if (!grp) continue;

      const distVan = Math.hypot(c.x - liveSim.vanX, c.z - liveSim.vanZ);

      if (c.state === 'PATROL') {
        if (store.vanCargo.length > 0 && distVan < 28 && Math.abs(liveSim.vanSpeed) < 11) {
          c.state = 'STALK';
          sfx.alert();
          store.pushToast('Winter Chor stalking your van! Press Space to Honk!', 'error');
        } else {
          const dx = c.targetX - c.x;
          const dz = c.targetZ - c.z;
          const l = Math.hypot(dx, dz) || 1;
          if (l < 3) {
            c.targetX = c.homeX + (Math.random() - 0.5) * 60;
            c.targetZ = c.homeZ + (Math.random() - 0.5) * 60;
          } else {
            c.x += (dx / l) * 5.2 * dt;
            c.z += (dz / l) * 5.2 * dt;
            c.angle = Math.atan2(-dx, -dz);
          }
        }
      } else if (c.state === 'STALK') {
        const dx = liveSim.vanX - c.x;
        const dz = liveSim.vanZ - c.z;
        const l = Math.hypot(dx, dz) || 1;
        c.x += (dx / l) * 9.5 * dt;
        c.z += (dz / l) * 9.5 * dt;
        c.angle = Math.atan2(-dx, -dz);
        if (distVan < 3.8 && store.vanCargo.length > 0) {
          const stolenBundle = store.stealTopBundle();
          if (stolenBundle) {
            c.stolenBundle = stolenBundle;
            c.state = 'FLEE';
            c.timer = 14;
            if (stolen) {
              const sMat = stolen.material as THREE.MeshStandardMaterial;
              const sTex = vanTex.bundles[stolenBundle.category];
              if (sMat.map !== sTex) {
                sMat.map = sTex;
                sMat.needsUpdate = true;
              }
            }
          }
        } else if (distVan > 40) {
          c.state = 'PATROL';
        }
      } else if (c.state === 'FLEE') {
        c.timer -= dt;
        const dx = c.x - liveSim.vanX;
        const dz = c.z - liveSim.vanZ;
        const l = Math.hypot(dx, dz) || 1;
        c.x += (dx / l) * 10.5 * dt;
        c.z += (dz / l) * 10.5 * dt;
        c.angle = Math.atan2(-dx, -dz);

        const bumpDist =
          store.mode === 'driving'
            ? distVan
            : Math.hypot(c.x - liveSim.walkerX, c.z - liveSim.walkerZ);
        if (bumpDist < 4.8 && c.stolenBundle) {
          store.recoverChorBundle(c.stolenBundle);
          c.stolenBundle = null;
          c.state = 'SCARED';
          c.timer = 6;
        } else if (c.timer <= 0) {
          c.stolenBundle = null;
          c.state = 'PATROL';
        }
      } else if (c.state === 'SCARED') {
        c.timer -= dt;
        const dx = c.x - liveSim.vanX;
        const dz = c.z - liveSim.vanZ;
        const l = Math.hypot(dx, dz) || 1;
        c.x += (dx / l) * 13 * dt;
        c.z += (dz / l) * 13 * dt;
        c.angle = Math.atan2(-dx, -dz);
        if (c.timer <= 0) c.state = 'PATROL';
      }

      grp.position.set(c.x, getDriveHeight(c.x, c.z), c.z);
      grp.rotation.y = c.angle;
      if (badge) badge.visible = c.state === 'STALK' || c.state === 'FLEE';
      if (stolen) stolen.visible = c.state === 'FLEE';
    }
  });

  return (
    <group>
      {/* Chai Stalls + Soft Steam Puffs (strictly off-road!) */}
      {layout.chaiCoords.map((cc, idx) => {
        const gy = getTerrainHeight(cc.x, cc.z);
        return (
        <group key={idx} position={[cc.x, gy, cc.z]} rotation={[0, cc.rotY, 0]}>
          {/* Timber deck & counter */}
          <mesh position={[0, 0.14, 0]} receiveShadow>
            <boxGeometry args={[4.4, 0.28, 3.4]} />
            <meshLambertMaterial color="#5c402b" />
          </mesh>
          <mesh position={[0, 1.0, -0.4]} castShadow>
            <boxGeometry args={[3.8, 1.5, 2.1]} />
            <meshLambertMaterial color="#7c3d22" />
          </mesh>
          <mesh position={[0, 1.12, 0.72]} castShadow>
            <boxGeometry args={[3.9, 0.16, 0.75]} />
            <meshLambertMaterial color="#b08962" />
          </mesh>
          {/* Corner awning posts */}
          {[-1.75, 1.75].map((px) => (
            <mesh key={px} position={[px, 1.9, 1.05]}>
              <boxGeometry args={[0.16, 2.8, 0.16]} />
              <meshLambertMaterial color="#4a3322" />
            </mesh>
          ))}
          {/* Sloped warm canopy + snow cap */}
          <mesh position={[0, 3.15, 0.25]} rotation={[0.18, 0, 0]} castShadow>
            <boxGeometry args={[4.4, 0.2, 3.4]} />
            <meshLambertMaterial color="#d97706" />
          </mesh>
          <mesh position={[0, 3.3, 0.25]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[4.2, 0.14, 3.1]} />
            <meshLambertMaterial color="#e2ebf5" />
          </mesh>
          {/* Warm hanging kiosk lantern */}
          <mesh position={[0, 2.75, 0.95]}>
            <sphereGeometry args={[0.22, 8, 8]} />
            <meshBasicMaterial color="#fde68a" />
          </mesh>
          {/* Soft round steam puffs */}
          {[0, 1, 2].map((s) => (
            <mesh
              key={s}
              ref={(el) => {
                steamRefs.current[idx * 3 + s] = el;
              }}
              position={[(s - 1) * 0.4, 3.5 + s * 1.1, -0.3]}
            >
              <sphereGeometry args={[0.38, 7, 7]} />
              <meshBasicMaterial color="#e2e8f0" transparent opacity={0.38} depthWrite={false} />
            </mesh>
          ))}
        </group>
        );
      })}

      {/* Black Ice Patches */}
      {layout.icePatches.map((p, idx) => (
        <mesh key={idx} position={[p.x, getDriveHeight(p.x, p.z) + 0.34, p.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[p.r, 24]} />
          <meshStandardMaterial color="#7dd3fc" emissive="#0369a1" emissiveIntensity={0.35} roughness={0.08} metalness={0.75} />
        </mesh>
      ))}

      {/* Low-profile single-lane road spike strips (aligned strictly perpendicular to lane!) */}
      {layout.spikeHazards.map((sp, idx) => (
        <group key={idx} position={[sp.x, getDriveHeight(sp.x, sp.z) + 0.31, sp.z]} rotation={[0, sp.rot, 0]}>
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[3.2, 0.12, 0.56]} />
            <meshStandardMaterial color="#1f2937" roughness={0.5} metalness={0.75} />
          </mesh>
          {[-1.2, -0.6, 0, 0.6, 1.2].map((ox) => (
            <mesh key={ox} position={[ox, 0.22, 0]}>
              <coneGeometry args={[0.1, 0.26, 6]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.85} />
            </mesh>
          ))}
          {[-1.52, 1.52].map((ox) => (
            <mesh key={ox} position={[ox, 0.12, 0]}>
              <boxGeometry args={[0.16, 0.16, 0.48]} />
              <meshBasicMaterial color="#f59e0b" />
            </mesh>
          ))}
        </group>
      ))}

      {/* Speed Breakers */}
      {layout.speedBreakers.map((sb, idx) => (
        <mesh key={idx} position={[sb.x, getDriveHeight(sb.x, sb.z) + 0.32, sb.z]} rotation={[0, sb.rot, 0]}>
          <boxGeometry args={[9, 0.45, 1.6]} />
          <meshBasicMaterial color="#facc15" />
        </mesh>
      ))}

      {/* Curbside Traffic Lights (zero +8/+8 offset — strictly off-asphalt on road shoulders!) */}
      {layout.trafficLightPositions.map((pos, idx) => (
        <group key={idx} position={[pos.x, getTerrainHeight(pos.x, pos.z), pos.z]} rotation={[0, pos.rotY, 0]}>
          <mesh position={[0, 3.2, 0]}>
            <cylinderGeometry args={[0.18, 0.24, 6.4, 6]} />
            <meshLambertMaterial color="#475569" />
          </mesh>
          <mesh position={[0, 6.1, 0]}>
            <boxGeometry args={[0.95, 2.5, 0.68]} />
            <meshLambertMaterial color="#111827" />
          </mesh>
          <mesh position={[0, 6.85, 0.38]}>
            <sphereGeometry args={[0.25, 8, 8]} />
            <meshBasicMaterial
              ref={(m) => {
                tlRefs.current[idx].rMat = m;
              }}
              color="#3f0a0a"
            />
          </mesh>
          <mesh position={[0, 6.1, 0.38]}>
            <sphereGeometry args={[0.25, 8, 8]} />
            <meshBasicMaterial
              ref={(m) => {
                tlRefs.current[idx].yMat = m;
              }}
              color="#3f2e0a"
            />
          </mesh>
          <mesh position={[0, 5.35, 0.38]}>
            <sphereGeometry args={[0.25, 8, 8]} />
            <meshBasicMaterial
              ref={(m) => {
                tlRefs.current[idx].gMat = m;
              }}
              color="#22c55e"
            />
          </mesh>
        </group>
      ))}

      {/* AI Traffic Cars */}
      {layout.aiCarPairs.map((cp, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            aiCarRefs.current[idx] = el;
          }}
          castShadow
        >
          <boxGeometry args={[2.1, 1.5, 4.0]} />
          <meshLambertMaterial color={cp.color} flatShading />
        </mesh>
      ))}

      {/* Ambient Pedestrians */}
      {layout.pedestrianBases.map((p, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            pedRefs.current[idx] = el;
          }}
          position={[p.bx, 0.9, p.bz]}
        >
          <cylinderGeometry args={[0.35, 0.5, 1.8, 6]} />
          <meshLambertMaterial color={p.color} flatShading />
        </mesh>
      ))}

      {/* Pooled Dropped Bundles (strapped & labeled van textures!) */}
      {Array.from({ length: MAX_DROPPED_POOL }).map((_, idx) => (
        <mesh
          key={idx}
          geometry={droppedGeo}
          ref={(el) => {
            droppedRefs.current[idx] = el;
          }}
          visible={false}
        >
          <meshStandardMaterial map={vanTex.bundles.blankets} emissive="#f59e0b" emissiveIntensity={0.22} roughness={0.78} />
        </mesh>
      ))}

      {/* 3 Winter Chors */}
      {liveSim.chors.map((c, idx) => (
        <group
          key={c.id}
          ref={(el) => {
            chorGroupRefs.current[idx] = el;
          }}
          position={[c.x, 0, c.z]}
        >
          <mesh position={[0, 1.15, 0]} castShadow>
            <cylinderGeometry args={[0.55, 0.85, 2.3, 6]} />
            <meshStandardMaterial color="#581c87" emissive="#3b0764" emissiveIntensity={0.7} flatShading />
          </mesh>
          <mesh position={[0, 2.6, 0]}>
            <coneGeometry args={[0.75, 1.2, 6]} />
            <meshLambertMaterial color="#3b0764" flatShading />
          </mesh>
          {[-0.22, 0.22].map((ex) => (
            <mesh key={ex} position={[ex, 2.15, -0.58]}>
              <boxGeometry args={[0.16, 0.12, 0.12]} />
              <meshBasicMaterial color="#ff2a55" />
            </mesh>
          ))}
          <mesh
            ref={(el) => {
              chorBadgeRefs.current[idx] = el;
            }}
            position={[0, 4.2, 0]}
            visible={false}
          >
            <octahedronGeometry args={[0.55, 0]} />
            <meshBasicMaterial color="#f43f5e" />
          </mesh>
          <mesh
            ref={(el) => {
              chorStolenRefs.current[idx] = el;
            }}
            geometry={droppedGeo}
            position={[0, 3.4, 0]}
            visible={false}
          >
            <meshStandardMaterial map={vanTex.bundles.blankets} roughness={0.78} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
