import { Canvas } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { CameraRig } from './scene/CameraRig';
import { VehicleController } from './scene/VehicleController';
import { WinterTown } from './scene/WinterTown';
import { generateWorldLayout } from './scene/worldGen';
import { useGameStore } from './store/gameStore';
import { HUD } from './ui/HUD';

export function App() {
  const roomId = useGameStore((s) => s.roomId);
  const seed = useGameStore((s) => s.seed);
  const pollRoom = useGameStore((s) => s.pollRoom);

  const layout = useMemo(() => generateWorldLayout(seed), [seed]);

  useEffect(() => {
    if (!roomId) return;
    const id = setInterval(() => {
      void pollRoom();
    }, 1200);
    return () => clearInterval(id);
  }, [roomId, pollRoom]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b1220]">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [-140, 18, 345], fov: 56, near: 0.6, far: 850 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <WinterTown layout={layout} />
        <VehicleController layout={layout} />
        <CameraRig />
      </Canvas>
      <HUD />
    </div>
  );
}
