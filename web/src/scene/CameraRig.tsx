import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import { liveSim } from './liveSim';
import { NODES } from './worldGen';

const _desiredPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _currentLook = new THREE.Vector3(NODES.H0.x, 0, NODES.H0.z);

const keysHeld: Record<string, boolean> = {};

export function CameraRig() {
  const { camera, gl } = useThree();

  useEffect(() => {
    let dragging = false;
    let lastX = 0;

    const onMouseDown = (e: MouseEvent) => {
      if (useGameStore.getState().role === 3) {
        dragging = true;
        lastX = e.clientX;
      }
    };
    const onMouseUp = () => {
      dragging = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (dragging && useGameStore.getState().role === 3) {
        liveSim.dispAngle -= (e.clientX - lastX) * 0.005;
        lastX = e.clientX;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (useGameStore.getState().role === 3) {
        liveSim.dispDist = THREE.MathUtils.clamp(liveSim.dispDist + e.deltaY * 0.35, 160, 620);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      keysHeld[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysHeld[e.code] = false;
    };

    const dom = gl.domElement;
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    dom.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const { role, mode, meta } = useGameStore.getState();
    const isEnded = meta?.status === 'ended';

    if (isEnded) {
      const angle = state.clock.elapsedTime * 0.22;
      _desiredPos.set(Math.cos(angle) * 380, 210, Math.sin(angle) * 380);
      _lookAt.set(0, 0, 0);
    } else if (role === 1) {
      // [1] Supply Team — Angled H0 Dock camera
      _desiredPos.set(NODES.H0.x + 28, 26, NODES.H0.z - 38);
      _lookAt.set(NODES.H0.x - 8, 3, NODES.H0.z + 4);
    } else if (role === 2) {
      // [2] Volunteer — Chase cam for van or elevated follower for on-foot
      if (mode === 'driving') {
        _desiredPos.set(
          liveSim.vanX + Math.sin(liveSim.vanAngle) * 18.5,
          10.5,
          liveSim.vanZ + Math.cos(liveSim.vanAngle) * 18.5
        );
        _lookAt.set(
          liveSim.vanX - Math.sin(liveSim.vanAngle) * 6,
          2.0,
          liveSim.vanZ - Math.cos(liveSim.vanAngle) * 6
        );
      } else {
        _desiredPos.set(liveSim.walkerX, 12, liveSim.walkerZ + 15);
        _lookAt.set(liveSim.walkerX, 1.5, liveSim.walkerZ);
      }
    } else {
      // [3] Dispatcher — Orbitable & zoomable aerial town camera
      if (keysHeld['KeyQ']) liveSim.dispAngle += dt * 0.8;
      if (keysHeld['KeyE']) liveSim.dispAngle -= dt * 0.8;
      _desiredPos.set(
        Math.sin(liveSim.dispAngle) * liveSim.dispDist,
        liveSim.dispDist * 0.72,
        Math.cos(liveSim.dispAngle) * liveSim.dispDist
      );
      _lookAt.set(0, 0, 0);
    }

    const alpha = Math.min(1, dt * 6);
    camera.position.lerp(_desiredPos, alpha);
    _currentLook.lerp(_lookAt, alpha);
    camera.lookAt(_currentLook);
  });

  return null;
}
