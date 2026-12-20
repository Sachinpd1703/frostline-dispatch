import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Bundle } from '../../types/game';
import { getVanTextures } from './vanTextures';
import { getVolunteerTextures } from './volunteerTextures';

export interface VolunteerCourierHandle {
  pelvis: THREE.Group | null;
  spine: THREE.Group | null;
  head: THREE.Group | null;
  leftShoulder: THREE.Group | null;
  leftElbow: THREE.Group | null;
  rightShoulder: THREE.Group | null;
  rightElbow: THREE.Group | null;
  leftHip: THREE.Group | null;
  leftKnee: THREE.Group | null;
  rightHip: THREE.Group | null;
  rightKnee: THREE.Group | null;
  radioLedMat: THREE.MeshBasicMaterial | null;
  heldGroup: THREE.Group | null;
}

interface SharedMats {
  parka: THREE.MeshStandardMaterial;
  parkaFront: THREE.MeshStandardMaterial;
  parkaBack: THREE.MeshStandardMaterial;
  hiVisYellow: THREE.MeshStandardMaterial;
  hiVisSilver: THREE.MeshStandardMaterial;
  fur: THREE.MeshStandardMaterial;
  navy: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  slate: THREE.MeshStandardMaterial;
  darkSlate: THREE.MeshStandardMaterial;
  beanie: THREE.MeshStandardMaterial;
  orangeKnit: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  hairDark: THREE.MeshStandardMaterial;
  eyeWhite: THREE.MeshBasicMaterial;
  eyePupil: THREE.MeshBasicMaterial;
  leather: THREE.MeshStandardMaterial;
  leatherDark: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  metalBuckle: THREE.MeshStandardMaterial;
  goggleLens: THREE.MeshStandardMaterial;
  rolledBlanket: THREE.MeshStandardMaterial;
  headlampLens: THREE.MeshBasicMaterial;
  beamCone: THREE.MeshBasicMaterial;
}

let cachedMats: SharedMats | null = null;
function getMats(): SharedMats {
  if (cachedMats) return cachedMats;
  const tex = getVolunteerTextures();
  cachedMats = {
    parka: new THREE.MeshStandardMaterial({ color: 0xf24e22, roughness: 0.78, metalness: 0.04 }),
    parkaFront: new THREE.MeshStandardMaterial({ map: tex.parkaFront, roughness: 0.72, metalness: 0.05 }),
    parkaBack: new THREE.MeshStandardMaterial({ map: tex.parkaBack, roughness: 0.72, metalness: 0.05 }),
    hiVisYellow: new THREE.MeshStandardMaterial({ color: 0xe6c200, roughness: 0.42, metalness: 0.15 }),
    hiVisSilver: new THREE.MeshStandardMaterial({ color: 0xebf2f7, emissive: 0x475569, emissiveIntensity: 0.25, roughness: 0.25, metalness: 0.65 }),
    fur: new THREE.MeshStandardMaterial({ color: 0xd7c4ae, roughness: 0.96 }),
    navy: new THREE.MeshStandardMaterial({ color: 0x232d3f, roughness: 0.86 }),
    pants: new THREE.MeshStandardMaterial({ map: tex.pants, roughness: 0.85 }),
    slate: new THREE.MeshStandardMaterial({ color: 0x626e7a, roughness: 0.76 }),
    darkSlate: new THREE.MeshStandardMaterial({ color: 0x2e3642, roughness: 0.65, metalness: 0.25 }),
    beanie: new THREE.MeshStandardMaterial({ map: tex.beanie, roughness: 0.94 }),
    orangeKnit: new THREE.MeshStandardMaterial({ color: 0xde5c24, roughness: 0.95 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xe6b995, roughness: 0.68 }),
    hairDark: new THREE.MeshStandardMaterial({ color: 0x291e17, roughness: 0.85 }),
    eyeWhite: new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    eyePupil: new THREE.MeshBasicMaterial({ color: 0x1e293b }),
    leather: new THREE.MeshStandardMaterial({ color: 0x5b4433, roughness: 0.78 }),
    leatherDark: new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.82 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.92 }),
    metalBuckle: new THREE.MeshStandardMaterial({ color: 0x8f99a6, roughness: 0.35, metalness: 0.82 }),
    goggleLens: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x803500, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.85 }),
    rolledBlanket: new THREE.MeshStandardMaterial({ color: 0xd97d24, roughness: 0.88 }),
    headlampLens: new THREE.MeshBasicMaterial({ color: 0xfff3c4 }),
    beamCone: new THREE.MeshBasicMaterial({
      map: tex.beamGradient,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  };
  return cachedMats;
}

interface CourierGeos {
  pelvisBox: THREE.BufferGeometry;
  skirtBox: THREE.BufferGeometry;
  torsoBox: THREE.BufferGeometry;
  decalPlane: THREE.BufferGeometry;
  hemBandY: THREE.BufferGeometry;
  hemBandS: THREE.BufferGeometry;
  chestBandY: THREE.BufferGeometry;
  chestBandS: THREE.BufferGeometry;
  epaulet: THREE.BufferGeometry;
  collarTorus: THREE.BufferGeometry;
  hoodBox: THREE.BufferGeometry;
  strapVert: THREE.BufferGeometry;
  strapTop: THREE.BufferGeometry;
  beltBox: THREE.BufferGeometry;
  buckleBox: THREE.BufferGeometry;
  pouchBox: THREE.BufferGeometry;
  packBox: THREE.BufferGeometry;
  packPocket: THREE.BufferGeometry;
  rolledBlanket: THREE.BufferGeometry;
  headBox: THREE.BufferGeometry;
  gaiterBox: THREE.BufferGeometry;
  beanieDome: THREE.BufferGeometry;
  beanieCuff: THREE.BufferGeometry;
  earFlap: THREE.BufferGeometry;
  gogglesFrame: THREE.BufferGeometry;
  gogglesLens: THREE.BufferGeometry;
  lampCone: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  armBandY: THREE.BufferGeometry;
  foreArm: THREE.BufferGeometry;
  gloveBox: THREE.BufferGeometry;
  thighBox: THREE.BufferGeometry;
  shinBox: THREE.BufferGeometry;
  kneePatch: THREE.BufferGeometry;
  bootCuff: THREE.BufferGeometry;
  bootAnkle: THREE.BufferGeometry;
  bootToe: THREE.BufferGeometry;
  bootSole: THREE.BufferGeometry;
  bundleGeo: THREE.BufferGeometry;
}

let cachedGeos: CourierGeos | null = null;
function getGeos(): CourierGeos {
  if (cachedGeos) return cachedGeos;
  const lampCone = new THREE.ConeGeometry(0.7, 2.3, 14, 1, true);
  lampCone.translate(0, -1.15, 0);
  lampCone.rotateX(-Math.PI / 2);
  cachedGeos = {
    pelvisBox: new RoundedBoxGeometry(0.41, 0.16, 0.25, 2, 0.05),
    skirtBox: new RoundedBoxGeometry(0.51, 0.28, 0.34, 2, 0.07),
    torsoBox: new RoundedBoxGeometry(0.52, 0.44, 0.33, 2, 0.08),
    decalPlane: new THREE.PlaneGeometry(0.44, 0.49),
    hemBandY: new RoundedBoxGeometry(0.525, 0.055, 0.355, 2, 0.015),
    hemBandS: new RoundedBoxGeometry(0.53, 0.024, 0.36, 2, 0.008),
    chestBandY: new RoundedBoxGeometry(0.535, 0.05, 0.34, 2, 0.012),
    chestBandS: new RoundedBoxGeometry(0.54, 0.022, 0.345, 2, 0.006),
    epaulet: new RoundedBoxGeometry(0.055, 0.04, 0.31, 2, 0.01),
    collarTorus: new THREE.TorusGeometry(0.145, 0.042, 7, 14),
    hoodBox: new RoundedBoxGeometry(0.28, 0.17, 0.14, 2, 0.055),
    strapVert: new RoundedBoxGeometry(0.046, 0.5, 0.03, 1, 0.008),
    strapTop: new RoundedBoxGeometry(0.046, 0.035, 0.36, 1, 0.008),
    beltBox: new RoundedBoxGeometry(0.545, 0.068, 0.37, 2, 0.015),
    buckleBox: new RoundedBoxGeometry(0.082, 0.078, 0.036, 1, 0.008),
    pouchBox: new RoundedBoxGeometry(0.092, 0.105, 0.056, 2, 0.012),
    packBox: new RoundedBoxGeometry(0.36, 0.41, 0.18, 2, 0.055),
    packPocket: new RoundedBoxGeometry(0.3, 0.28, 0.07, 2, 0.03),
    rolledBlanket: new THREE.CylinderGeometry(0.068, 0.068, 0.38, 12),
    headBox: new RoundedBoxGeometry(0.22, 0.25, 0.22, 2, 0.075),
    gaiterBox: new RoundedBoxGeometry(0.242, 0.125, 0.24, 2, 0.05),
    beanieDome: new THREE.SphereGeometry(0.138, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    beanieCuff: new THREE.CylinderGeometry(0.138, 0.143, 0.075, 14),
    earFlap: new RoundedBoxGeometry(0.042, 0.14, 0.095, 2, 0.018),
    gogglesFrame: new RoundedBoxGeometry(0.22, 0.08, 0.068, 2, 0.025),
    gogglesLens: new RoundedBoxGeometry(0.195, 0.056, 0.026, 2, 0.016),
    lampCone,
    upperArm: new RoundedBoxGeometry(0.165, 0.28, 0.165, 2, 0.06),
    armBandY: new RoundedBoxGeometry(0.178, 0.044, 0.178, 1, 0.01),
    foreArm: new RoundedBoxGeometry(0.148, 0.245, 0.148, 2, 0.052),
    gloveBox: new RoundedBoxGeometry(0.115, 0.12, 0.125, 2, 0.04),
    thighBox: new RoundedBoxGeometry(0.185, 0.43, 0.195, 2, 0.06),
    shinBox: new RoundedBoxGeometry(0.172, 0.34, 0.185, 2, 0.055),
    kneePatch: new RoundedBoxGeometry(0.135, 0.155, 0.04, 1, 0.016),
    bootCuff: new THREE.CylinderGeometry(0.104, 0.102, 0.065, 10),
    bootAnkle: new RoundedBoxGeometry(0.16, 0.14, 0.175, 2, 0.04),
    bootToe: new RoundedBoxGeometry(0.175, 0.098, 0.285, 2, 0.045),
    bootSole: new RoundedBoxGeometry(0.19, 0.052, 0.31, 1, 0.016),
    bundleGeo: new RoundedBoxGeometry(0.58, 0.32, 0.34, 2, 0.05),
  };
  return cachedGeos;
}

export const VolunteerCourier = forwardRef<VolunteerCourierHandle, { footCargo: Bundle[] }>(
  function VolunteerCourier({ footCargo }, ref) {
    const mats = useMemo(() => getMats(), []);
    const geos = useMemo(() => getGeos(), []);
    const vanTex = useMemo(() => getVanTextures(), []);

    const pelvisRef = useRef<THREE.Group>(null);
    const spineRef = useRef<THREE.Group>(null);
    const headRef = useRef<THREE.Group>(null);
    const lShoulderRef = useRef<THREE.Group>(null);
    const lElbowRef = useRef<THREE.Group>(null);
    const rShoulderRef = useRef<THREE.Group>(null);
    const rElbowRef = useRef<THREE.Group>(null);
    const lHipRef = useRef<THREE.Group>(null);
    const lKneeRef = useRef<THREE.Group>(null);
    const rHipRef = useRef<THREE.Group>(null);
    const rKneeRef = useRef<THREE.Group>(null);
    const heldRef = useRef<THREE.Group>(null);
    const radioLedMatRef = useRef<THREE.MeshBasicMaterial>(null);

    useImperativeHandle(ref, () => ({
      get pelvis() { return pelvisRef.current; },
      get spine() { return spineRef.current; },
      get head() { return headRef.current; },
      get leftShoulder() { return lShoulderRef.current; },
      get leftElbow() { return lElbowRef.current; },
      get rightShoulder() { return rShoulderRef.current; },
      get rightElbow() { return rElbowRef.current; },
      get leftHip() { return lHipRef.current; },
      get leftKnee() { return lKneeRef.current; },
      get rightHip() { return rHipRef.current; },
      get rightKnee() { return rKneeRef.current; },
      get heldGroup() { return heldRef.current; },
      get radioLedMat() { return radioLedMatRef.current; },
    }));

    const renderArm = (side: 1 | -1) => (
      <group
        ref={side > 0 ? lShoulderRef : rShoulderRef}
        position={[side * 0.325, 0.455, 0]}
      >
        <mesh geometry={geos.upperArm} material={mats.parka} position={[0, -0.135, 0]} castShadow />
        <mesh geometry={geos.armBandY} material={mats.hiVisYellow} position={[0, -0.195, 0]} />
        <group ref={side > 0 ? lElbowRef : rElbowRef} position={[0, -0.255, 0]}>
          <mesh geometry={geos.foreArm} material={mats.parka} position={[0, -0.12, 0]} castShadow />
          <mesh geometry={geos.armBandY} material={mats.hiVisYellow} position={[0, -0.17, 0]} />
          <mesh geometry={geos.gloveBox} material={mats.leather} position={[0, -0.312, 0.005]} castShadow />
        </group>
      </group>
    );

    const renderLeg = (side: 1 | -1) => (
      <group ref={side > 0 ? lHipRef : rHipRef} position={[side * 0.135, -0.02, 0]}>
        <mesh geometry={geos.thighBox} material={mats.pants} position={[0, -0.2, 0]} castShadow />
        <group ref={side > 0 ? lKneeRef : rKneeRef} position={[0, -0.4, 0]}>
          <mesh geometry={geos.shinBox} material={mats.pants} position={[0, -0.165, 0]} castShadow />
          <mesh geometry={geos.kneePatch} material={mats.slate} position={[0, -0.01, 0.088]} />
          {/* Heavy-duty winter boot (rests cleanly at local y = 0!) */}
          <group position={[0, -0.34, 0.025]}>
            <mesh geometry={geos.bootCuff} material={mats.fur} position={[0, 0.032, -0.015]} />
            <mesh geometry={geos.bootAnkle} material={mats.leather} position={[0, -0.04, -0.01]} castShadow />
            <mesh geometry={geos.bootToe} material={mats.leather} position={[0, -0.065, 0.045]} castShadow />
            <mesh geometry={geos.bootSole} material={mats.rubber} position={[0, -0.096, 0.045]} />
          </group>
        </group>
      </group>
    );

    // Outer rotY = PI aligns HTML's +Z front with VehicleController's -Z forward vector!
    return (
      <group rotation={[0, Math.PI, 0]} scale={1.32}>
        <group ref={pelvisRef} position={[0, 0.88, 0]}>
          <mesh geometry={geos.pelvisBox} material={mats.navy} position={[0, -0.02, 0]} castShadow />

          {/* Spine / Parka */}
          <group ref={spineRef} position={[0, 0.06, 0]}>
            <mesh geometry={geos.skirtBox} material={mats.parka} position={[0, 0.04, 0]} castShadow />
            <mesh geometry={geos.torsoBox} material={mats.parka} position={[0, 0.33, 0]} castShadow />
            <mesh geometry={geos.decalPlane} material={mats.parkaFront} position={[0, 0.25, 0.172]} />
            <mesh geometry={geos.decalPlane} material={mats.parkaBack} position={[0, 0.25, -0.172]} rotation={[0, Math.PI, 0]} />

            {/* 3D Hi-Vis Reflective Bands */}
            <mesh geometry={geos.hemBandY} material={mats.hiVisYellow} position={[0, -0.035, 0]} />
            <mesh geometry={geos.hemBandS} material={mats.hiVisSilver} position={[0, -0.035, 0]} />
            <mesh geometry={geos.chestBandY} material={mats.hiVisYellow} position={[0, 0.31, 0]} />
            <mesh geometry={geos.chestBandS} material={mats.hiVisSilver} position={[0, 0.31, 0]} />
            <mesh geometry={geos.epaulet} material={mats.hiVisYellow} position={[-0.145, 0.545, 0]} />
            <mesh geometry={geos.epaulet} material={mats.hiVisYellow} position={[0.145, 0.545, 0]} />

            {/* Plush Shearling Collar & Hood */}
            <mesh geometry={geos.collarTorus} material={mats.fur} position={[0, 0.555, 0.005]} rotation={[Math.PI / 2, 0, 0]} />
            <mesh geometry={geos.hoodBox} material={mats.parka} position={[0, 0.53, -0.14]} rotation={[-0.22, 0, 0]} />

            {/* Utility Harness Straps & Shoulder 2-Way Radio */}
            {[-0.155, 0.155].map((hx) => (
              <group key={hx}>
                <mesh geometry={geos.strapVert} material={mats.leatherDark} position={[hx, 0.31, 0.176]} />
                <mesh geometry={geos.strapTop} material={mats.leatherDark} position={[hx, 0.548, 0]} />
              </group>
            ))}
            <group position={[0.165, 0.425, 0.2]} rotation={[-0.08, -0.12, -0.05]}>
              <mesh>
                <boxGeometry args={[0.056, 0.105, 0.038]} />
                <primitive object={mats.darkSlate} attach="material" />
              </mesh>
              <mesh position={[0.016, 0.095, 0]}>
                <cylinderGeometry args={[0.006, 0.008, 0.11, 5]} />
                <primitive object={mats.rubber} attach="material" />
              </mesh>
              <mesh position={[-0.016, 0.052, 0.02]}>
                <sphereGeometry args={[0.009, 6, 6]} />
                <meshBasicMaterial ref={radioLedMatRef} color="#22c55e" />
              </mesh>
            </group>

            {/* Utility Belt & Pouches */}
            <mesh geometry={geos.beltBox} material={mats.leatherDark} position={[0, 0.04, 0]} />
            <mesh geometry={geos.buckleBox} material={mats.metalBuckle} position={[0, 0.04, 0.188]} />
            <mesh geometry={geos.pouchBox} material={mats.leather} position={[-0.145, 0.028, 0.188]} />
            <mesh geometry={geos.pouchBox} material={mats.leather} position={[0.145, 0.028, 0.188]} />
            <mesh geometry={geos.pouchBox} material={mats.leather} position={[-0.275, 0.028, 0.04]} rotation={[0, Math.PI / 2, 0]} />
            <mesh geometry={geos.pouchBox} material={mats.leather} position={[0.275, 0.028, 0.04]} rotation={[0, -Math.PI / 2, 0]} />

            {/* Compact Winter Backpack & Rolled Emergency Blanket */}
            <group position={[0, 0.31, -0.255]}>
              <mesh geometry={geos.packBox} material={mats.navy} castShadow />
              <mesh geometry={geos.packPocket} material={mats.slate} position={[0, -0.04, -0.088]} />
              <mesh geometry={geos.rolledBlanket} material={mats.rolledBlanket} position={[0, -0.245, -0.01]} rotation={[0, 0, Math.PI / 2]} />
            </group>

            {/* Head, Gaiter, Nordic Beanie, Goggles & Headlamp (zero real SpotLight!) */}
            <group ref={headRef} position={[0, 0.59, 0.01]}>
              <mesh geometry={geos.headBox} material={mats.skin} position={[0, 0.16, 0]} castShadow />
              <mesh geometry={geos.gaiterBox} material={mats.navy} position={[0, 0.095, 0.006]} />
              {[-0.048, 0.048].map((ex, i) => (
                <group key={ex}>
                  <mesh material={mats.eyeWhite} position={[ex, 0.185, 0.104]}>
                    <sphereGeometry args={[0.02, 7, 7]} />
                  </mesh>
                  <mesh material={mats.eyePupil} position={[ex, 0.185, 0.118]}>
                    <sphereGeometry args={[0.0115, 6, 6]} />
                  </mesh>
                  <mesh material={mats.hairDark} position={[ex, 0.214, 0.11]} rotation={[0, 0, i === 0 ? -0.14 : 0.14]}>
                    <boxGeometry args={[0.046, 0.013, 0.016]} />
                  </mesh>
                </group>
              ))}
              {/* Knit Nordic Beanie + Cuff + Earflaps + Pom-Pom */}
              <mesh geometry={geos.beanieDome} material={mats.beanie} position={[0, 0.225, -0.006]} castShadow />
              <mesh geometry={geos.beanieCuff} material={mats.navy} position={[0, 0.232, -0.004]} />
              <mesh geometry={geos.earFlap} material={mats.navy} position={[-0.128, 0.155, -0.012]} rotation={[0, 0, 0.1]} />
              <mesh geometry={geos.earFlap} material={mats.navy} position={[0.128, 0.155, -0.012]} rotation={[0, 0, -0.1]} />
              <mesh material={mats.orangeKnit} position={[0, 0.375, -0.025]}>
                <sphereGeometry args={[0.048, 9, 8]} />
              </mesh>
              {/* Forehead Snow Goggles */}
              <group position={[0, 0.258, 0.125]} rotation={[-0.34, 0, 0]}>
                <mesh geometry={geos.gogglesFrame} material={mats.darkSlate} />
                <mesh geometry={geos.gogglesLens} material={mats.goggleLens} position={[0, 0, 0.032]} />
              </group>
              {/* Emissive Headlamp + Soft Volumetric Cone (zero real lights!) */}
              <group position={[0, 0.225, 0.145]}>
                <mesh material={mats.darkSlate}>
                  <boxGeometry args={[0.072, 0.044, 0.036]} />
                </mesh>
                <mesh material={mats.headlampLens} position={[0, 0, 0.019]}>
                  <boxGeometry args={[0.04, 0.026, 0.01]} />
                </mesh>
                <mesh geometry={geos.lampCone} material={mats.beamCone} position={[0, 0, 0.025]} rotation={[0.2, 0, 0]} />
              </group>
            </group>

            {/* Held Relief Bundles (cradled cleanly inside arms using strapped van textures!) */}
            <group ref={heldRef} position={[0, 0.16, 0.36]} rotation={[0.12, 0, 0]}>
              {footCargo.map((item, i) => (
                <mesh
                  key={item.id ?? i}
                  geometry={geos.bundleGeo}
                  position={[0, i * 0.34, 0]}
                  castShadow
                >
                  <meshStandardMaterial map={vanTex.bundles[item.category]} roughness={0.78} />
                </mesh>
              ))}
            </group>

            {renderArm(1)}
            {renderArm(-1)}
          </group>

          {renderLeg(1)}
          {renderLeg(-1)}
        </group>
      </group>
    );
  }
);
