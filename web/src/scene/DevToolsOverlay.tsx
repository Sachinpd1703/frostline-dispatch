import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useDevToolsStore } from '../store/devToolsStore';
import { useGameStore } from '../store/gameStore';
import { liveSim } from './liveSim';
import { getDriveHeight, NODES, ROAD_EDGES, SHELTER_PLAZAS, WORLD_HALF, type WorldLayout } from './worldGen';

/**
 * Free Cam Dev Tools 3D Visualizer.
 * Batches all static OBB colliders & road edges into single LineSegments draw calls.
 * Completely inactive & zero-overhead whenever `freeCam === false`.
 */
export function DevToolsOverlay({ layout }: { layout: WorldLayout }) {
  const freeCam = useGameStore((s) => s.freeCam);
  const open = useDevToolsStore((s) => s.open);
  const flags = useDevToolsStore((s) => s.flags);
  const setStats = useDevToolsStore((s) => s.setStats);
  const { scene, gl } = useThree();

  const sampleRef = useRef({ frames: 0, acc: 0 });
  const localVanFrontRef = useRef<THREE.Mesh>(null);
  const localVanRearRef = useRef<THREE.Mesh>(null);
  const localWalkerRingRef = useRef<THREE.Mesh>(null);
  const hitBoxRef = useRef<THREE.Mesh>(null);

  // Batched Building & Compound OBB Collider Hitboxes (1 draw call!)
  const colliderGeo = useMemo(() => {
    const verts: number[] = [];
    const pushBox = (cx: number, cz: number, hw: number, hd: number, rotY: number, y0: number, y1: number) => {
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const corners: Array<[number, number]> = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ].map(([lx, lz]) => [cx + lx * cos + lz * sin, cz - lx * sin + lz * cos]);

      for (let i = 0; i < 4; i++) {
        const [x1, z1] = corners[i];
        const [x2, z2] = corners[(i + 1) % 4];
        // Bottom edge
        verts.push(x1, y0, z1, x2, y0, z2);
        // Top edge
        verts.push(x1, y1, z1, x2, y1, z2);
        // Vertical post
        verts.push(x1, y0, z1, x1, y1, z1);
      }
    };

    for (let i = 0; i < layout.colliders.length; i++) {
      const c = layout.colliders[i];
      const gy = getDriveHeight(c.x, c.z);
      pushBox(c.x, c.z, c.hw, c.hd, c.rotY, gy, gy + 10);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    return g;
  }, [layout.colliders]);

  // Batched Road Graph & World Bounds (1 draw call!)
  const roadGraphGeo = useMemo(() => {
    const verts: number[] = [];
    for (const e of ROAD_EDGES) {
      const a = NODES[e.a];
      const b = NODES[e.b];
      if (!a || !b) continue;
      verts.push(a.x, getDriveHeight(a.x, a.z) + 1.8, a.z, b.x, getDriveHeight(b.x, b.z) + 1.8, b.z);
    }
    // World boundary box at y = 2
    const w = WORLD_HALF - 6;
    verts.push(-w, 2, -w, w, 2, -w, w, 2, -w, w, 2, w, w, 2, w, -w, 2, w, -w, 2, w, -w, 2, -w);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    return g;
  }, []);

  // Dispose geometries on unmount
  useEffect(() => {
    return () => {
      colliderGeo.dispose();
      roadGraphGeo.dispose();
    };
  }, [colliderGeo, roadGraphGeo]);

  // Global Wireframe Toggle (safely restores original material wireframe flags)
  useEffect(() => {
    const active = freeCam && flags.wireframe;
    if (!active) return;

    const saved = new Map<THREE.Material, boolean>();
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if ('wireframe' in m && !saved.has(m)) {
          const std = m as THREE.MeshStandardMaterial;
          saved.set(m, Boolean(std.wireframe));
          std.wireframe = true;
        }
      }
    });

    return () => {
      saved.forEach((orig, mat) => {
        if ('wireframe' in mat) {
          (mat as THREE.MeshStandardMaterial).wireframe = orig;
        }
      });
    };
  }, [freeCam, flags.wireframe, scene]);

  // Zero-alloc live ring updates + 0.5s perf sampling
  useFrame((_, delta) => {
    if (!freeCam) return;

    if (flags.colliders) {
      const sinA = Math.sin(liveSim.vanAngle);
      const cosA = Math.cos(liveSim.vanAngle);
      const vanY = getDriveHeight(liveSim.vanX, liveSim.vanZ) + 0.55;
      if (localVanFrontRef.current) {
        localVanFrontRef.current.position.set(
          liveSim.vanX - sinA * 1.35,
          vanY,
          liveSim.vanZ - cosA * 1.35
        );
      }
      if (localVanRearRef.current) {
        localVanRearRef.current.position.set(
          liveSim.vanX + sinA * 1.35,
          vanY,
          liveSim.vanZ + cosA * 1.35
        );
      }
      if (localWalkerRingRef.current) {
        localWalkerRingRef.current.position.set(
          liveSim.walkerX,
          getDriveHeight(liveSim.walkerX, liveSim.walkerZ) + 0.55 + liveSim.walkerJumpY,
          liveSim.walkerZ
        );
      }
      if (hitBoxRef.current) {
        const idx = liveSim.lastHitColliderIndex;
        const fresh = idx >= 0 && idx < layout.colliders.length && performance.now() - liveSim.lastHitAt < 2200;
        hitBoxRef.current.visible = fresh;
        if (fresh) {
          const c = layout.colliders[idx];
          const gy = getDriveHeight(c.x, c.z);
          hitBoxRef.current.position.set(c.x, gy + 5, c.z);
          hitBoxRef.current.rotation.set(0, c.rotY, 0);
          hitBoxRef.current.scale.set(c.hw * 2, 10, c.hd * 2);
        }
      }
    }

    if (open) {
      sampleRef.current.frames += 1;
      sampleRef.current.acc += delta;
      if (sampleRef.current.acc >= 0.5) {
        const fps = Math.round(sampleRef.current.frames / sampleRef.current.acc);
        setStats({
          fps,
          drawCalls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
          geometries: gl.info.memory.geometries,
        });
        sampleRef.current.frames = 0;
        sampleRef.current.acc = 0;
      }
    }
  });

  if (!freeCam) return null;

  return (
    <group>
      {/* Building & Compound OBB Collider Wireframes */}
      {flags.colliders && (
        <group>
          <lineSegments geometry={colliderGeo}>
            <lineBasicMaterial color="#38bdf8" transparent opacity={0.85} depthTest={false} />
          </lineSegments>
          {/* Local Van 2-Circle Capsule Hitbox (Front + Rear, 2.44 × 5.14 u) */}
          <mesh ref={localVanFrontRef} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.08, 1.28, 24]} />
            <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} depthTest={false} />
          </mesh>
          <mesh ref={localVanRearRef} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.08, 1.28, 24]} />
            <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} depthTest={false} />
          </mesh>
          {/* Local Courier collision radius */}
          <mesh ref={localWalkerRingRef} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.72, 0.92, 20]} />
            <meshBasicMaterial color="#f43f5e" side={THREE.DoubleSide} depthTest={false} />
          </mesh>
          {/* Bright Red Highlight on Last Touched Collider */}
          <mesh ref={hitBoxRef} visible={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.32} depthTest={false} />
          </mesh>
        </group>
      )}

      {/* Gameplay & Interaction Zones (H0 claim lock, Shelters, Spikes) */}
      {flags.zones && (
        <group>
          {/* H0 Claim-Lock Radius (96u client / 105u server) */}
          <mesh
            position={[NODES.H0.x, getDriveHeight(NODES.H0.x, NODES.H0.z) + 0.65, NODES.H0.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[95, 96.5, 64]} />
            <meshBasicMaterial color="#34d399" side={THREE.DoubleSide} depthTest={false} />
          </mesh>
          {/* H0 Near-HUD Button Radius (72u) */}
          <mesh
            position={[NODES.H0.x, getDriveHeight(NODES.H0.x, NODES.H0.z) + 0.65, NODES.H0.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[71, 72.3, 64]} />
            <meshBasicMaterial color="#fbbf24" side={THREE.DoubleSide} depthTest={false} />
          </mesh>
          {/* S1/S2/S3 Shelter Delivery Radii */}
          {SHELTER_PLAZAS.map((sp) => (
            <mesh
              key={sp.id}
              position={[sp.x, getDriveHeight(sp.x, sp.z) + 0.65, sp.z]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[sp.r - 0.6, sp.r + 0.6, 48]} />
              <meshBasicMaterial color="#f43f5e" side={THREE.DoubleSide} depthTest={false} />
            </mesh>
          ))}
          {/* Spike Trap Hazard Radii */}
          {layout.spikeHazards.map((sh, i) => (
            <mesh
              key={i}
              position={[sh.x, getDriveHeight(sh.x, sh.z) + 0.65, sh.z]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[2.0, 2.6, 20]} />
              <meshBasicMaterial color="#fb923c" side={THREE.DoubleSide} depthTest={false} />
            </mesh>
          ))}
        </group>
      )}

      {/* Road Graph & World Bounds */}
      {flags.roadGraph && (
        <lineSegments geometry={roadGraphGeo}>
          <lineBasicMaterial color="#c084fc" transparent opacity={0.9} depthTest={false} />
        </lineSegments>
      )}

      {/* 1200×1200 World Reference Grid + Origin Axes */}
      {flags.grid && (
        <group position={[0, 1.2, 0]}>
          <gridHelper args={[1200, 24, '#f59e0b', '#334155']} />
          <axesHelper args={[80]} />
        </group>
      )}
    </group>
  );
}
