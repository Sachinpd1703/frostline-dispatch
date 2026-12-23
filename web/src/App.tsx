import { Canvas } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { CameraRig } from './scene/CameraRig';
import { DevToolsOverlay } from './scene/DevToolsOverlay';
import { VehicleController } from './scene/VehicleController';
import { WinterTown } from './scene/WinterTown';
import { generateWorldLayout } from './scene/worldGen';
import { useGameStore } from './store/gameStore';
import { useSocialStore } from './store/socialStore';
import { HUD } from './ui/HUD';

export function App() {
  const roomId = useGameStore((s) => s.roomId);
  const seed = useGameStore((s) => s.seed);
  const pollRoom = useGameStore((s) => s.pollRoom);
  const syncPositions = useGameStore((s) => s.syncPositions);
  const restoreSession = useSocialStore((s) => s.restoreSession);
  const pollSocial = useSocialStore((s) => s.pollSocial);
  const socialUser = useSocialStore((s) => s.user);

  const layout = useMemo(() => generateWorldLayout(seed), [seed]);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    if (!socialUser) return;
    const sid = setInterval(() => {
      void pollSocial();
    }, 3000);
    return () => clearInterval(sid);
  }, [socialUser, pollSocial]);

  useEffect(() => {
    if (!roomId) return;
    const pollId = setInterval(() => {
      void pollRoom();
    }, 1000);
    const posId = setInterval(() => {
      void syncPositions();
    }, 120);
    return () => {
      clearInterval(pollId);
      clearInterval(posId);
    };
  }, [roomId, pollRoom, syncPositions]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b1220]">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [-182, 18, 320], fov: 56, near: 1.5, far: 2200 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <WinterTown layout={layout} />
        <VehicleController layout={layout} />
        <DevToolsOverlay layout={layout} />
        <CameraRig />
      </Canvas>
      <HUD layout={layout} />
    </div>
  );
}
