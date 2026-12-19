import { Canvas } from '@react-three/fiber';
import { useEffect } from 'react';
import { CameraRig } from './scene/CameraRig';
import { VehicleController } from './scene/VehicleController';
import { WinterTown } from './scene/WinterTown';
import { useGameStore } from './store/gameStore';
import { HUD } from './ui/HUD';

export function App() {
  const roomId = useGameStore((s) => s.roomId);
  const pollRoom = useGameStore((s) => s.pollRoom);

  useEffect(() => {
    if (!roomId) return;
    const id = setInterval(() => {
      void pollRoom();
    }, 1200);
    return () => clearInterval(id);
  }, [roomId, pollRoom]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#060b16]">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [0, 44, 34], fov: 48, near: 0.5, far: 140 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <WinterTown />
        <VehicleController />
        <CameraRig />
      </Canvas>
      <HUD />
    </div>
  );
}
