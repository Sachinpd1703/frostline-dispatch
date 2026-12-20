import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import { liveSim } from './liveSim';
import { districtNameAt, getDriveHeight, NODES } from './worldGen';

const _desiredPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _currentLook = new THREE.Vector3(NODES.H0.x, 0, NODES.H0.z);
const _lookDir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const keysHeld: Record<string, boolean> = {};

export function CameraRig() {
  const { camera, gl } = useThree();
  const readoutTimerRef = useRef(0);

  useEffect(() => {
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onMouseDown = (e: MouseEvent) => {
      const { role, freeCam } = useGameStore.getState();
      if (freeCam || role === 2 || role === 3) {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        if (role === 2 && !freeCam) {
          liveSim.volCamLastDragAt = performance.now();
        }
      }
    };
    const onMouseUp = () => {
      dragging = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const { role, freeCam } = useGameStore.getState();
      if (freeCam) {
        liveSim.freeCamYaw -= dx * 0.0045;
        liveSim.freeCamPitch = THREE.MathUtils.clamp(liveSim.freeCamPitch - dy * 0.0045, -1.52, 1.52);
      } else if (role === 2) {
        liveSim.volCamYawOffset -= dx * 0.006;
        liveSim.volCamPitch = THREE.MathUtils.clamp(liveSim.volCamPitch + dy * 0.005, 0.06, 1.25);
        liveSim.volCamLastDragAt = performance.now();
      } else if (role === 3) {
        liveSim.dispAngle -= dx * 0.005;
      }
    };
    const onWheel = (e: WheelEvent) => {
      const { role, freeCam } = useGameStore.getState();
      if (freeCam) {
        const factor = e.deltaY > 0 ? 0.85 : 1.18;
        liveSim.freeCamSpeed = THREE.MathUtils.clamp(liveSim.freeCamSpeed * factor, 12, 320);
      } else if (role === 2) {
        liveSim.volCamDist = THREE.MathUtils.clamp(liveSim.volCamDist + e.deltaY * 0.03, 10, 44);
      } else if (role === 3) {
        liveSim.dispDist = THREE.MathUtils.clamp(liveSim.dispDist + e.deltaY * 0.35, 160, 620);
      }
    };
    const onDoubleClick = () => {
      const { role, freeCam, mode } = useGameStore.getState();
      if (role === 2 && !freeCam) {
        liveSim.volCamYawOffset = mode === 'onFoot' ? liveSim.walkerAngle : 0;
        liveSim.volCamPitch = 0.42;
        liveSim.volCamDist = 20;
      }
    };
    const onContextMenu = (e: MouseEvent) => {
      const { role, freeCam } = useGameStore.getState();
      if (freeCam || role === 2) e.preventDefault();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName !== 'INPUT') {
        const st = useGameStore.getState();
        if (e.code === 'Space' && st.freeCam) e.preventDefault();
        if (e.code === 'KeyV' && st.role === 2 && !st.freeCam) {
          liveSim.volCamYawOffset = st.mode === 'onFoot' ? liveSim.walkerAngle : 0;
          liveSim.volCamPitch = 0.42;
          liveSim.volCamDist = 20;
        }
      }
      keysHeld[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysHeld[e.code] = false;
    };

    const dom = gl.domElement;
    dom.addEventListener('mousedown', onMouseDown);
    dom.addEventListener('dblclick', onDoubleClick);
    dom.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    dom.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      dom.removeEventListener('mousedown', onMouseDown);
      dom.removeEventListener('dblclick', onDoubleClick);
      dom.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const store = useGameStore.getState();
    const { role, mode, meta, freeCam } = store;

    if (freeCam) {
      if (liveSim.freeCamNeedsInit) {
        liveSim.freeCamX = camera.position.x;
        liveSim.freeCamY = Math.max(4, camera.position.y);
        liveSim.freeCamZ = camera.position.z;
        camera.getWorldDirection(_lookDir);
        liveSim.freeCamPitch = Math.asin(THREE.MathUtils.clamp(_lookDir.y, -0.999, 0.999));
        liveSim.freeCamYaw = Math.atan2(-_lookDir.x, -_lookDir.z);
        liveSim.freeCamNeedsInit = false;
      }

      _euler.set(liveSim.freeCamPitch, liveSim.freeCamYaw, 0, 'YXZ');
      _forward.set(0, 0, -1).applyEuler(_euler).normalize();
      _right.crossVectors(_forward, _worldUp);
      if (_right.lengthSq() < 1e-4) {
        _right.set(Math.cos(liveSim.freeCamYaw), 0, -Math.sin(liveSim.freeCamYaw));
      } else {
        _right.normalize();
      }

      if (document.activeElement?.tagName !== 'INPUT') {
        const boost = keysHeld['ShiftLeft'] || keysHeld['ShiftRight'] ? 2.8 : 1.0;
        const step = liveSim.freeCamSpeed * boost * dt;

        let fwd = 0;
        let strafe = 0;
        let vert = 0;
        if (keysHeld['KeyW'] || keysHeld['ArrowUp']) fwd += 1;
        if (keysHeld['KeyS'] || keysHeld['ArrowDown']) fwd -= 1;
        if (keysHeld['KeyD'] || keysHeld['ArrowRight']) strafe += 1;
        if (keysHeld['KeyA'] || keysHeld['ArrowLeft']) strafe -= 1;
        if (keysHeld['KeyE'] || keysHeld['Space']) vert += 1;
        if (keysHeld['KeyQ'] || keysHeld['KeyC'] || keysHeld['ControlLeft']) vert -= 1;

        if (fwd !== 0) {
          liveSim.freeCamX += _forward.x * fwd * step;
          liveSim.freeCamY += _forward.y * fwd * step;
          liveSim.freeCamZ += _forward.z * fwd * step;
        }
        if (strafe !== 0) {
          liveSim.freeCamX += _right.x * strafe * step;
          liveSim.freeCamZ += _right.z * strafe * step;
        }
        if (vert !== 0) {
          liveSim.freeCamY += vert * step;
        }
      }

      liveSim.freeCamX = THREE.MathUtils.clamp(liveSim.freeCamX, -900, 900);
      const minCamY = getDriveHeight(liveSim.freeCamX, liveSim.freeCamZ) + 1.8;
      liveSim.freeCamY = THREE.MathUtils.clamp(liveSim.freeCamY, minCamY, 650);
      liveSim.freeCamZ = THREE.MathUtils.clamp(liveSim.freeCamZ, -900, 900);

      camera.position.set(liveSim.freeCamX, liveSim.freeCamY, liveSim.freeCamZ);
      camera.quaternion.setFromEuler(_euler);

      // Keep _currentLook synced so exiting freeCam blends smoothly
      _currentLook.copy(camera.position).addScaledVector(_forward, 40);

      readoutTimerRef.current += dt;
      if (readoutTimerRef.current >= 0.12) {
        readoutTimerRef.current = 0;
        const d = districtNameAt(liveSim.freeCamX, liveSim.freeCamZ);
        store.setHudMetrics({
          freeCamReadout: `X ${Math.round(liveSim.freeCamX)} · Y ${Math.round(liveSim.freeCamY)} · Z ${Math.round(liveSim.freeCamZ)} · ${d} · ${Math.round(liveSim.freeCamSpeed)} u/s`,
        });
      }
      return;
    }

    const isEnded = meta?.status === 'ended';

    if (isEnded) {
      const angle = state.clock.elapsedTime * 0.22;
      _desiredPos.set(Math.cos(angle) * 380, 210, Math.sin(angle) * 380);
      _lookAt.set(0, 0, 0);
    } else if (role === 1) {
      // [1] Supply Team — Angled H0 Dock camera
      const h0Y = getDriveHeight(NODES.H0.x, NODES.H0.z);
      _desiredPos.set(NODES.H0.x + 28, h0Y + 26, NODES.H0.z - 38);
      _lookAt.set(NODES.H0.x - 8, h0Y + 3, NODES.H0.z + 4);
    } else if (role === 2) {
      // [2] Volunteer — Mouse-orbitable & zoomable chase cam (driving + on-foot)
      const idleMs = performance.now() - liveSim.volCamLastDragAt;
      if (mode === 'driving') {
        if (idleMs > 2400 && Math.abs(liveSim.vanSpeed) > 4) {
          liveSim.volCamYawOffset = THREE.MathUtils.lerp(liveSim.volCamYawOffset, 0, Math.min(1, dt * 2.2));
        }
        const orbitAngle = liveSim.vanAngle + liveSim.volCamYawOffset;
        const vanY = getDriveHeight(liveSim.vanX, liveSim.vanZ);
        const horiz = Math.cos(liveSim.volCamPitch) * liveSim.volCamDist;
        const cx = liveSim.vanX + Math.sin(orbitAngle) * horiz;
        const cz = liveSim.vanZ + Math.cos(orbitAngle) * horiz;
        const camY = Math.max(getDriveHeight(cx, cz) + 2.0, vanY + Math.sin(liveSim.volCamPitch) * liveSim.volCamDist + 2.1);
        _desiredPos.set(cx, camY, cz);
        _lookAt.set(
          liveSim.vanX - Math.sin(orbitAngle) * 5,
          vanY + (liveSim.volCamPitch < 0.2 ? 3.4 : 2.3),
          liveSim.vanZ - Math.cos(orbitAngle) * 5
        );
      } else {
        const wY = getDriveHeight(liveSim.walkerX, liveSim.walkerZ);
        const horiz = Math.cos(liveSim.volCamPitch) * Math.min(liveSim.volCamDist, 32);
        const cx = liveSim.walkerX + Math.sin(liveSim.volCamYawOffset) * horiz;
        const cz = liveSim.walkerZ + Math.cos(liveSim.volCamYawOffset) * horiz;
        const camY = Math.max(getDriveHeight(cx, cz) + 1.8, wY + Math.sin(liveSim.volCamPitch) * Math.min(liveSim.volCamDist, 32) + 1.8);
        _desiredPos.set(cx, camY, cz);
        _lookAt.set(liveSim.walkerX, wY + 2.0, liveSim.walkerZ);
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
