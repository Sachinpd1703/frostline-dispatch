import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { localVehicle, useGameStore } from '../store/gameStore';
import { HUB_POS } from './worldData';

const _desiredPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 0, 0);

export function CameraRig() {
  const { camera } = useThree();

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const { role, meta } = useGameStore.getState();
    const isEnded = meta?.status === 'ended';

    if (isEnded) {
      // Shift-end cinematic orbit around glowing winter town
      const angle = state.clock.elapsedTime * 0.25;
      _desiredPos.set(Math.cos(angle) * 42, 26, Math.sin(angle) * 42);
      _lookAt.set(0, 2, 0);
    } else if (role === 1) {
      // Role 1: Supply Team — Angled Hub dock camera
      _desiredPos.set(HUB_POS.x + 17, 11, HUB_POS.z + 13);
      _lookAt.set(HUB_POS.x + 2, 2, HUB_POS.z - 1);
    } else if (role === 2) {
      // Role 2: Volunteer — Third-person van chase camera
      const backX = Math.sin(localVehicle.rotY) * 10;
      const backZ = Math.cos(localVehicle.rotY) * 10;
      _desiredPos.set(localVehicle.x - backX, 6.5, localVehicle.z - backZ);
      _lookAt.set(localVehicle.x, 1.2, localVehicle.z);
    } else {
      // Role 3: Dispatcher — Elevated aerial overview
      _desiredPos.set(0, 44, 34);
      _lookAt.set(0, 0, 0);
    }

    const alpha = Math.min(1, dt * 4.5);
    camera.position.lerp(_desiredPos, alpha);
    _currentLook.lerp(_lookAt, alpha);
    camera.lookAt(_currentLook);
  });

  return null;
}
