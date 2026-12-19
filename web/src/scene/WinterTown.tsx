import { useGameStore } from '../store/gameStore';
import { DistrictBuildings } from './assets/DistrictBuildings';
import { CameraSnow, EnvironmentProps } from './assets/EnvironmentProps';
import { LivingStreets } from './assets/LivingStreets';
import type { WorldLayout } from './worldGen';

export function WinterTown({ layout }: { layout: WorldLayout }) {
  const coldWaveActive = useGameStore((s) => s.meta?.coldWaveActive ?? false);

  return (
    <>
      <color attach="background" args={[coldWaveActive ? '#060a14' : '#0b1220']} />
      <fogExp2 attach="fog" args={[coldWaveActive ? '#060a14' : '#0b1220', coldWaveActive ? 0.0036 : 0.0026]} />

      <hemisphereLight args={['#93c5fd', '#0f172a', 0.78]} />
      <directionalLight
        position={[160, 260, 120]}
        intensity={1.05}
        color="#dbeafe"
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

      <EnvironmentProps layout={layout} />
      <DistrictBuildings layout={layout} />
      <LivingStreets layout={layout} />
      <CameraSnow />
    </>
  );
}
