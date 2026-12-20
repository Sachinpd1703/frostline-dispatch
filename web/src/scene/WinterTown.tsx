import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import { DistrictBuildings } from './assets/DistrictBuildings';
import { CameraSnow, EnvironmentProps } from './assets/EnvironmentProps';
import { LivingStreets } from './assets/LivingStreets';
import { SkyDome } from './assets/SkyDome';
import { TownLogisticsVans } from './assets/TownLogisticsVans';
import { liveSim } from './liveSim';
import { NODES, type WorldLayout } from './worldGen';

export function WinterTown({ layout }: { layout: WorldLayout }) {
  const coldWaveActive = useGameStore((s) => s.meta?.coldWaveActive ?? false);
  const freeCam = useGameStore((s) => s.freeCam);
  const freeCamFog = useGameStore((s) => s.freeCamFog);
  const showFog = !(freeCam && !freeCamFog);

  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  const targetAddedRef = useRef(false);

  // Camera-following shadow frustum (stays at 1 DirectionalLight 1024x1024!)
  useFrame(() => {
    const light = dirLightRef.current;
    if (!light) return;
    if (!targetAddedRef.current) {
      scene.add(light.target);
      targetAddedRef.current = true;
    }

    const st = useGameStore.getState();
    let fx = 0;
    let fz = 0;
    if (st.freeCam) {
      fx = liveSim.freeCamX;
      fz = liveSim.freeCamZ;
    } else if (st.role === 1) {
      fx = NODES.H0.x;
      fz = NODES.H0.z;
    } else if (st.role === 2) {
      fx = st.mode === 'driving' ? liveSim.vanX : liveSim.walkerX;
      fz = st.mode === 'driving' ? liveSim.vanZ : liveSim.walkerZ;
    }

    // Snap to 4-unit grid to prevent shadow edge swimming
    const sx = Math.round(fx / 4) * 4;
    const sz = Math.round(fz / 4) * 4;
    light.target.position.set(sx, 0, sz);
    light.position.set(sx + 150, 250, sz + 115);
    light.target.updateMatrixWorld();
  });

  const skyHex = coldWaveActive ? '#060c18' : '#0f1c32';

  return (
    <>
      <color attach="background" args={[skyHex]} />
      {showFog && (
        <fogExp2 attach="fog" args={[skyHex, coldWaveActive ? 0.0031 : 0.0019]} />
      )}

      {/* Cozy Alpine Night lighting: brighter cool moonlit fill + warm windows/lamps contrast */}
      <hemisphereLight args={['#b8d4f5', '#24344d', coldWaveActive ? 0.85 : 1.08]} />
      <directionalLight
        ref={dirLightRef}
        position={[150, 250, 115]}
        intensity={coldWaveActive ? 1.0 : 1.3}
        color="#eef6ff"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={20}
        shadow-camera-far={620}
        shadow-camera-left={-220}
        shadow-camera-right={220}
        shadow-camera-top={220}
        shadow-camera-bottom={-220}
        shadow-bias={-0.0004}
      />

      <SkyDome />
      <EnvironmentProps layout={layout} />
      <DistrictBuildings layout={layout} />
      <LivingStreets layout={layout} />
      <TownLogisticsVans />
      <CameraSnow />
    </>
  );
}
