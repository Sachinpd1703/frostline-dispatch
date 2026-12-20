import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { getBuildingAtlas } from '../scene/assets/buildingAtlas';
import { DeliveryVan, type DeliveryVanHandle } from '../scene/assets/DeliveryVan';
import { ShelterDiorama } from '../scene/assets/ShelterCampuses';
import { BUILDING_VARIANT_MAP } from '../scene/assets/townBuildingPrototypes';
import { VolunteerCourier, type VolunteerCourierHandle } from '../scene/assets/VolunteerCourier';
import type { BuildingArchetype } from '../scene/worldGen';
import { MAX_VAN_CARGO, useGameStore } from '../store/gameStore';
import type { Bundle, BundleCategory } from '../types/game';

type ViewerTab = 'van' | 'shelter' | 'buildings' | 'volunteer';
type CamPresetId = 'hero' | 'front' | 'rear' | 'side' | 'top';
type VolunteerPose = 'idle' | 'walk' | 'carry' | 'sprint';

interface BuildingCatalogItem {
  code: string;
  archetype: BuildingArchetype;
  variant: 0 | 1 | 2;
  label: string;
  district: string;
  w: number;
  h: number;
  d: number;
}

const BUILDING_CATALOG: BuildingCatalogItem[] = [
  { code: '1A', archetype: 'woodsman', variant: 0, label: 'Woodsman Cabin', district: 'Pine Ridge', w: 9.0, h: 6.2, d: 7.4 },
  { code: '1B', archetype: 'woodsman', variant: 1, label: 'Timber Shed', district: 'Pine Ridge', w: 8.6, h: 5.4, d: 6.8 },
  { code: '1C', archetype: 'woodsman', variant: 2, label: 'Ranger Outpost', district: 'Pine Ridge', w: 9.6, h: 6.8, d: 7.8 },
  { code: '2A', archetype: 'alpine', variant: 0, label: 'Alpine Chalet', district: 'Pine Ridge', w: 10.6, h: 8.2, d: 8.6 },
  { code: '2B', archetype: 'alpine', variant: 1, label: 'Steep A-Frame', district: 'Pine Ridge', w: 9.4, h: 8.8, d: 8.2 },
  { code: '2C', archetype: 'alpine', variant: 2, label: 'Stone Lodge', district: 'Pine Ridge', w: 11.4, h: 7.8, d: 8.8 },
  { code: 'MA', archetype: 'shop', variant: 0, label: 'Corner Bakery', district: 'Old Market', w: 10.8, h: 7.4, d: 9.0 },
  { code: 'MB', archetype: 'shop', variant: 1, label: 'Woolens Shop', district: 'Old Market', w: 10.2, h: 7.6, d: 8.6 },
  { code: 'MC', archetype: 'shop', variant: 2, label: 'Chai & Provisions', district: 'Old Market', w: 11.0, h: 7.2, d: 9.2 },
  { code: '3A', archetype: 'civic', variant: 0, label: 'Civic Hall', district: 'Civic Square', w: 14.0, h: 10.2, d: 10.8 },
  { code: '3B', archetype: 'civic', variant: 1, label: 'Corner Mercantile', district: 'Civic Square', w: 12.6, h: 9.6, d: 10.2 },
  { code: '3C', archetype: 'civic', variant: 2, label: 'Town Annex', district: 'Civic Square', w: 13.4, h: 10.0, d: 10.6 },
  { code: '4A', archetype: 'residential', variant: 0, label: 'Family Cottage', district: 'Residential', w: 9.6, h: 7.2, d: 8.2 },
  { code: '4B', archetype: 'residential', variant: 1, label: 'Gable Duplex', district: 'Residential', w: 11.2, h: 7.8, d: 8.6 },
  { code: '4C', archetype: 'residential', variant: 2, label: 'Rowhouse', district: 'Residential', w: 10.4, h: 8.6, d: 8.4 },
  { code: '5A', archetype: 'industrial', variant: 0, label: 'Brick Depot', district: 'Industrial', w: 15.2, h: 9.0, d: 11.2 },
  { code: '5B', archetype: 'industrial', variant: 1, label: 'Steel Hangar', district: 'Industrial', w: 16.4, h: 8.4, d: 12.0 },
  { code: '5C', archetype: 'industrial', variant: 2, label: 'Dock Warehouse', district: 'Industrial', w: 15.6, h: 9.2, d: 11.4 },
];

const ARCHETYPE_FILTERS: Array<{ id: 'all' | BuildingArchetype; label: string }> = [
  { id: 'all', label: 'All (18)' },
  { id: 'woodsman', label: 'Woodsman' },
  { id: 'alpine', label: 'Alpine' },
  { id: 'shop', label: 'Market' },
  { id: 'civic', label: 'Civic' },
  { id: 'residential', label: 'Residential' },
  { id: 'industrial', label: 'Industrial' },
];

const ATLAS_PRESETS: Record<CamPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [54, 48, 86], target: [0, 3.0, 0] },
  front: { pos: [0, 32, 106], target: [0, 2.5, 0] },
  rear: { pos: [0, 36, -106], target: [0, 2.5, 0] },
  side: { pos: [108, 30, 0], target: [0, 2.5, 0] },
  top: { pos: [0, 126, 10], target: [0, 0, 0] },
};

const S1_PRESETS: Record<CamPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [66, 44, 86], target: [2, 3.5, -2] },
  front: { pos: [0, 32, 108], target: [0, 3.5, -2] },
  rear: { pos: [0, 36, -108], target: [0, 3.5, -2] },
  side: { pos: [112, 30, 0], target: [0, 3.5, -2] },
  top: { pos: [0, 128, 12], target: [0, 0, -2] },
};

const TAB_PRESETS: Record<ViewerTab, Record<CamPresetId, { pos: [number, number, number]; target: [number, number, number] }>> = {
  van: {
    hero: { pos: [6.8, 3.8, -7.2], target: [0, 1.5, 0] },
    front: { pos: [0, 2.5, -8.8], target: [0, 1.4, 0] },
    rear: { pos: [0, 2.7, 9.2], target: [0, 1.5, 0] },
    side: { pos: [9.2, 2.3, 0], target: [0, 1.4, 0] },
    top: { pos: [0, 12.5, 1.4], target: [0, 1.0, 0] },
  },
  shelter: {
    hero: { pos: [28, 17, 34], target: [0, 3.5, 0] },
    front: { pos: [0, 11, 38], target: [0, 3.5, -1] },
    rear: { pos: [0, 14, -36], target: [0, 3.5, -2] },
    side: { pos: [38, 11, 2], target: [0, 3.2, 0] },
    top: { pos: [0, 48, 6], target: [0, 0, 0] },
  },
  buildings: {
    hero: { pos: [16, 10.5, 18], target: [0, 3.8, 0] },
    front: { pos: [0, 7.2, 22], target: [0, 3.8, 0] },
    rear: { pos: [0, 7.5, -22], target: [0, 3.8, 0] },
    side: { pos: [22, 7.2, 0], target: [0, 3.8, 0] },
    top: { pos: [0, 28, 3], target: [0, 1.5, 0] },
  },
  volunteer: {
    hero: { pos: [3.6, 2.2, 4.4], target: [0, 1.2, 0] },
    front: { pos: [0, 1.7, 4.8], target: [0, 1.2, 0] },
    rear: { pos: [0, 1.8, -4.8], target: [0, 1.2, 0] },
    side: { pos: [4.8, 1.6, 0], target: [0, 1.2, 0] },
    top: { pos: [0, 6.6, 0.8], target: [0, 1.0, 0] },
  },
};

function makePreviewBundle(category: BundleCategory, idx: number): Bundle {
  return {
    id: `preview-${idx}-${category}`,
    category,
    status: 'claimed',
    claimedBy: 'preview',
    targetShelterId: 'shelter-a',
    createdAt: 0,
  };
}

const _camDest = new THREE.Vector3();
const _targetDest = new THREE.Vector3();

function CameraRigController({
  preset,
  autoOrbit,
  presetVersion,
}: {
  preset: { pos: [number, number, number]; target: [number, number, number] };
  autoOrbit: boolean;
  presetVersion: number;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const animatingRef = useRef(true);

  useEffect(() => {
    animatingRef.current = true;
  }, [preset, presetVersion]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    if (animatingRef.current) {
      _camDest.set(preset.pos[0], preset.pos[1], preset.pos[2]);
      _targetDest.set(preset.target[0], preset.target[1], preset.target[2]);
      const k = Math.min(1, dt * 6.5);
      camera.position.lerp(_camDest, k);
      ctrl.target.lerp(_targetDest, k);
      if (camera.position.distanceTo(_camDest) < 0.08 && ctrl.target.distanceTo(_targetDest) < 0.05) {
        animatingRef.current = false;
      }
      ctrl.update();
    } else if (autoOrbit) {
      ctrl.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      autoRotate={autoOrbit}
      autoRotateSpeed={1.6}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={2.4}
      maxDistance={185}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

function VanStage({
  variant,
  doorsOpen,
  flatTire,
  beaconOn,
  cargo,
}: {
  variant: 'local' | 'remote';
  doorsOpen: boolean;
  flatTire: boolean;
  beaconOn: boolean;
  cargo: Bundle[];
}) {
  const handleRef = useRef<DeliveryVanHandle | null>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const vh = handleRef.current;
    if (!vh) return;
    const targetDoor = doorsOpen ? 2.05 : 0;
    if (vh.leftDoorPivot) vh.leftDoorPivot.rotation.y = THREE.MathUtils.lerp(vh.leftDoorPivot.rotation.y, targetDoor, dt * 6);
    if (vh.rightDoorPivot) vh.rightDoorPivot.rotation.y = THREE.MathUtils.lerp(vh.rightDoorPivot.rotation.y, -targetDoor, dt * 6);
    const pulse = beaconOn ? 0.5 + 0.5 * Math.sin(t * 8.0) : 0;
    if (vh.beaconMat) vh.beaconMat.emissiveIntensity = beaconOn ? 0.9 + pulse * 2.8 : 0.15;
    if (vh.beaconGlowMat) vh.beaconGlowMat.opacity = beaconOn ? 0.25 + pulse * 0.65 : 0;
    if (vh.beaconGlowSprite) {
      const gs = 1.4 + pulse * 0.9;
      vh.beaconGlowSprite.scale.set(gs, gs, 1);
    }
    if (vh.tiltGroup) {
      vh.tiltGroup.rotation.z = THREE.MathUtils.lerp(vh.tiltGroup.rotation.z, flatTire ? -0.095 : 0, dt * 8);
      vh.tiltGroup.rotation.x = THREE.MathUtils.lerp(vh.tiltGroup.rotation.x, flatTire ? 0.042 : 0, dt * 8);
      vh.tiltGroup.position.y = THREE.MathUtils.lerp(vh.tiltGroup.position.y, flatTire ? -0.14 : 0, dt * 8);
    }
  });

  return (
    <group position={[0, 0.02, 0]} scale={[1.15, 1.15, 1.15]}>
      <DeliveryVan ref={handleRef} variant={variant} cargo={cargo} />
      {flatTire && (
        <mesh position={[1.2, 0.26, -1.78]} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.56, 0.72, 24]} />
          <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

function getWarmGlowTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 200, 110, 0.55)');
  grad.addColorStop(0.55, 'rgba(255, 170, 75, 0.16)');
  grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function BuildingStage({ item }: { item: BuildingCatalogItem }) {
  const atlas = useMemo(() => getBuildingAtlas(), []);
  const glowTex = useMemo(() => getWarmGlowTex(), []);
  const proto = BUILDING_VARIANT_MAP[item.archetype][item.variant];
  return (
    <group position={[0, 0, 0]}>
      <mesh
        geometry={proto.geometry}
        material={atlas.material}
        scale={[item.w, item.h, item.d]}
        castShadow
        receiveShadow
      />
      {proto.glows.map((g, gi) => (
        <mesh
          key={gi}
          position={[g.lx * item.w, 0.04, g.lz * item.d]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[g.r * 2.2, g.r * 2.2]} />
          <meshBasicMaterial map={glowTex} transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

const ARCH_ORDER: BuildingArchetype[] = ['woodsman', 'alpine', 'shop', 'civic', 'residential', 'industrial'];

function AllBuildingsGrid({ onSelect }: { onSelect: (code: string) => void }) {
  const atlas = useMemo(() => getBuildingAtlas(), []);
  const glowTex = useMemo(() => getWarmGlowTex(), []);

  return (
    <group>
      {BUILDING_CATALOG.map((item) => {
        const row = ARCH_ORDER.indexOf(item.archetype);
        const col = item.variant;
        // 3 columns (A, B, C) x 6 rows (archetypes), centered around [0, 0, 0]
        const x = (col - 1) * 24;
        const z = (row - 2.5) * 20;
        const proto = BUILDING_VARIANT_MAP[item.archetype][item.variant];
        return (
          <group
            key={item.code}
            position={[x, 0, z]}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(item.code);
            }}
          >
            {/* Subtle pad under each building */}
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[18.5, 14.5]} />
              <meshStandardMaterial color="#b9cadb" roughness={0.95} />
            </mesh>
            <mesh
              geometry={proto.geometry}
              material={atlas.material}
              scale={[item.w, item.h, item.d]}
              castShadow
              receiveShadow
            />
            {proto.glows.map((g, gi) => (
              <mesh
                key={gi}
                position={[g.lx * item.w, 0.05, g.lz * item.d]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <planeGeometry args={[g.r * 2.0, g.r * 2.0]} />
                <meshBasicMaterial map={glowTex} transparent depthWrite={false} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

function VolunteerStage({ pose }: { pose: VolunteerPose }) {
  const rigRef = useRef<VolunteerCourierHandle | null>(null);
  const footCargo = useMemo<Bundle[]>(
    () => (pose === 'carry' ? [makePreviewBundle('blankets', 0), makePreviewBundle('coats', 1)] : []),
    [pose],
  );

  useFrame((state, delta) => {
    const rig = rigRef.current;
    if (!rig) return;
    const t = state.clock.elapsedTime;
    const k = Math.min(1, delta * 10);
    const moving = pose === 'walk' || pose === 'sprint' || pose === 'carry';
    const spd = pose === 'sprint' ? 9.5 : 5.4;
    const phase = t * spd;
    const step = moving ? Math.sin(phase) : 0;
    const legAmp = pose === 'sprint' ? 0.72 : pose === 'walk' || pose === 'carry' ? 0.48 : 0;
    const armAmp = pose === 'sprint' ? 0.65 : pose === 'walk' ? 0.36 : 0;
    const bob = moving ? Math.abs(Math.cos(phase)) * (pose === 'sprint' ? 0.08 : 0.04) : Math.sin(t * 2.1) * 0.012;

    if (rig.pelvis) rig.pelvis.position.y = THREE.MathUtils.lerp(rig.pelvis.position.y, 0.86 + bob, k);
    if (rig.spine) {
      rig.spine.rotation.x = THREE.MathUtils.lerp(
        rig.spine.rotation.x,
        pose === 'sprint' ? 0.22 : pose === 'carry' ? 0.08 : 0,
        k,
      );
    }
    if (rig.leftHip) rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, step * legAmp, k);
    if (rig.rightHip) rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -step * legAmp, k);
    if (rig.leftKnee) rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, Math.max(0, -step) * legAmp * 0.8, k);
    if (rig.rightKnee) rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, Math.max(0, step) * legAmp * 0.8, k);

    const carryRaise = pose === 'carry' ? -1.05 : 0;
    if (rig.leftShoulder) rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, carryRaise - step * armAmp, k);
    if (rig.rightShoulder) rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, carryRaise + step * armAmp, k);
    if (rig.radioLedMat) {
      rig.radioLedMat.color.setHex(Math.sin(t * 5.0) > 0.65 ? 0x4ade80 : 0x166534);
    }
  });

  return (
    <group position={[0, 0.02, 0]} scale={[1.32, 1.32, 1.32]}>
      <VolunteerCourier ref={rigRef} footCargo={footCargo} />
    </group>
  );
}

export function ModelViewerModal() {
  const open = useGameStore((s) => s.modelViewerOpen);
  const setOpen = useGameStore((s) => s.setModelViewerOpen);

  const [tab, setTab] = useState<ViewerTab>('van');
  const [presetId, setPresetId] = useState<CamPresetId>('hero');
  const [presetVersion, setPresetVersion] = useState(0);
  const [autoOrbit, setAutoOrbit] = useState(true);

  // Van state
  const [vanVariant, setVanVariant] = useState<'local' | 'remote'>('local');
  const [doorsOpen, setDoorsOpen] = useState(true);
  const [flatTire, setFlatTire] = useState(false);
  const [beaconOn, setBeaconOn] = useState(true);
  const [vanCargo, setVanCargo] = useState<Bundle[]>([
    makePreviewBundle('blankets', 0),
    makePreviewBundle('jackets', 1),
    makePreviewBundle('coats', 2),
  ]);

  // Shelter state
  const [shelterId, setShelterId] = useState<'S1' | 'S2' | 'S3'>('S2');
  const [shelterFire, setShelterFire] = useState(true);

  // Buildings state
  const [archFilter, setArchFilter] = useState<'all' | BuildingArchetype>('all');
  const [buildingCode, setBuildingCode] = useState<string>('1A');
  const [showAllBuildings, setShowAllBuildings] = useState<boolean>(false);

  // Volunteer state
  const [pose, setPose] = useState<VolunteerPose>('carry');

  const filteredBuildings = useMemo(
    () =>
      archFilter === 'all'
        ? BUILDING_CATALOG
        : BUILDING_CATALOG.filter((b) => b.archetype === archFilter),
    [archFilter],
  );

  const currentBuilding = useMemo(() => {
    const found = filteredBuildings.find((b) => b.code === buildingCode);
    return found ?? filteredBuildings[0] ?? BUILDING_CATALOG[0];
  }, [filteredBuildings, buildingCode]);

  const stepBuilding = (dir: -1 | 1) => {
    const idx = filteredBuildings.findIndex((b) => b.code === currentBuilding.code);
    const next = filteredBuildings[(idx + dir + filteredBuildings.length) % filteredBuildings.length];
    if (next) setBuildingCode(next.code);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      } else if (tab === 'buildings' && e.key === 'ArrowRight') {
        stepBuilding(1);
      } else if (tab === 'buildings' && e.key === 'ArrowLeft') {
        stepBuilding(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!open) return null;

  const activePreset =
    tab === 'shelter' && shelterId === 'S1'
      ? S1_PRESETS[presetId]
      : tab === 'buildings' && showAllBuildings
        ? ATLAS_PRESETS[presetId]
        : TAB_PRESETS[tab][presetId];
  const plinthRadius =
    tab === 'shelter'
      ? shelterId === 'S1'
        ? 68
        : 24
      : tab === 'buildings'
        ? showAllBuildings
          ? 70
          : 13
        : tab === 'van'
          ? 7
          : 3;

  const switchTab = (next: ViewerTab) => {
    setTab(next);
    setPresetId('hero');
    setPresetVersion((v) => v + 1);
  };

  const applyPreset = (id: CamPresetId) => {
    setPresetId(id);
    setPresetVersion((v) => v + 1);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 bg-[#070e1c]">
      {/* Isolated 3D Inspector Canvas */}
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ fov: 42, near: 0.2, far: 360, position: activePreset.pos }}
      >
        <color attach="background" args={['#081020']} />
        <fog attach="fog" args={['#081020', 110, 320]} />
        <hemisphereLight args={['#a9c8f0', '#1a2232', 0.85]} />
        <directionalLight
          position={[36, 48, 34]}
          intensity={1.55}
          color="#e8f1ff"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-65}
          shadow-camera-right={65}
          shadow-camera-top={65}
          shadow-camera-bottom={-65}
        />

        {/* Snow Turntable Plinth */}
        <mesh position={[0, -0.35, 0]} receiveShadow>
          <cylinderGeometry args={[plinthRadius, plinthRadius + 0.6, 0.7, 48]} />
          <meshStandardMaterial color="#1d2b40" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[plinthRadius - 0.15, 48]} />
          <meshStandardMaterial color="#c9d7e6" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[plinthRadius - 0.55, plinthRadius - 0.35, 64]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.45} />
        </mesh>

        {tab === 'van' && (
          <VanStage
            variant={vanVariant}
            doorsOpen={doorsOpen}
            flatTire={flatTire}
            beaconOn={beaconOn}
            cargo={vanCargo}
          />
        )}
        {tab === 'shelter' && <ShelterDiorama variantId={shelterId} fireOn={shelterFire} />}
        {tab === 'buildings' && (
          showAllBuildings ? (
            <AllBuildingsGrid
              onSelect={(code) => {
                setBuildingCode(code);
                setShowAllBuildings(false);
                setPresetId('hero');
                setPresetVersion((v) => v + 1);
              }}
            />
          ) : (
            <BuildingStage item={currentBuilding} />
          )
        )}
        {tab === 'volunteer' && <VolunteerStage pose={pose} />}

        <CameraRigController
          preset={activePreset}
          autoOrbit={autoOrbit}
          presetVersion={presetVersion}
        />
      </Canvas>

      {/* Top Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 flex items-center justify-between gap-4 px-5 py-3.5 hud-scrim-top">
        <div className="flex items-baseline gap-4">
          <span className="hud-text-shadow text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
            Model Viewer
          </span>
          <nav className="pointer-events-auto flex items-center gap-4">
            {([
              ['van', 'Van'],
              ['shelter', 'Shelter'],
              ['buildings', 'Buildings (18)'],
              ['volunteer', 'Volunteer'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`border-b-2 pb-0.5 text-xs transition ${
                  tab === id
                    ? 'border-slate-100 font-semibold text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setOpen(false)}
          className="pointer-events-auto hud-surface px-3 py-1 text-[11px] font-medium text-slate-200 hover:border-slate-200 hover:text-white transition"
        >
          Close [Esc]
        </button>
      </div>

      {/* Right Inspector Panel */}
      <aside className="hud-surface fixed right-4 top-14 w-60 p-3.5 text-xs text-slate-200 space-y-3.5 shadow-2xl">
        {/* Camera Presets */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Camera</span>
            <button
              type="button"
              onClick={() => setAutoOrbit((v) => !v)}
              className={`border-b text-[10px] font-medium transition ${
                autoOrbit ? 'border-amber-400 text-amber-300' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Auto-Orbit {autoOrbit ? 'On' : 'Off'}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {([
              ['hero', 'Hero'],
              ['front', 'Front'],
              ['rear', 'Rear'],
              ['side', 'Side'],
              ['top', 'Top'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => applyPreset(id)}
                className={`rounded-[2px] border py-1 text-[10px] font-medium transition ${
                  presetId === id
                    ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                    : 'border-slate-500/30 text-slate-300 hover:border-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Van Controls */}
        {tab === 'van' && (
          <div className="border-t border-slate-400/15 pt-3 space-y-2.5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Unit Settings</div>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setVanVariant('local')}
                className={`rounded-[2px] border py-1 text-[10px] ${vanVariant === 'local' ? 'border-amber-400 text-amber-200' : 'border-slate-500/30 text-slate-300'}`}
              >
                Unit 04
              </button>
              <button
                type="button"
                onClick={() => setVanVariant('remote')}
                className={`rounded-[2px] border py-1 text-[10px] ${vanVariant === 'remote' ? 'border-amber-400 text-amber-200' : 'border-slate-500/30 text-slate-300'}`}
              >
                Unit 02
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => setDoorsOpen((v) => !v)}
                className={`rounded-[2px] border py-1 text-[10px] ${doorsOpen ? 'border-amber-400 text-amber-200' : 'border-slate-500/30 text-slate-300'}`}
              >
                Doors {doorsOpen ? 'Open' : 'Shut'}
              </button>
              <button
                type="button"
                onClick={() => setBeaconOn((v) => !v)}
                className={`rounded-[2px] border py-1 text-[10px] ${beaconOn ? 'border-amber-400 text-amber-200' : 'border-slate-500/30 text-slate-300'}`}
              >
                Beacon
              </button>
              <button
                type="button"
                onClick={() => setFlatTire((v) => !v)}
                className={`rounded-[2px] border py-1 text-[10px] ${flatTire ? 'border-rose-400 text-rose-300' : 'border-slate-500/30 text-slate-300'}`}
              >
                {flatTire ? 'Flat FR' : 'Tires OK'}
              </button>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Cargo Bay</span>
                <span className="font-mono text-slate-200">{vanCargo.length}/{MAX_VAN_CARGO}</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['blankets', 'jackets', 'coats'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setVanCargo((prev) =>
                        prev.length < MAX_VAN_CARGO ? [...prev, makePreviewBundle(cat, prev.length)] : prev,
                      )
                    }
                    className="rounded-[2px] border border-slate-500/30 py-1 text-[10px] text-slate-200 hover:border-amber-400 transition"
                  >
                    + {cat === 'blankets' ? 'Blanket' : cat === 'jackets' ? 'Jacket' : 'Coat'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setVanCargo([])}
                className="w-full rounded-[2px] border border-slate-500/25 py-1 text-[10px] text-slate-400 hover:text-white transition"
              >
                Clear Cargo
              </button>
            </div>
          </div>
        )}

        {/* Shelter Controls */}
        {tab === 'shelter' && (
          <div className="border-t border-slate-400/15 pt-3 space-y-2.5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Shelter Campus</div>
            <div className="grid grid-cols-3 gap-1">
              {(['S1', 'S2', 'S3'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setShelterId(id);
                    setPresetVersion((v) => v + 1);
                  }}
                  className={`rounded-[2px] border py-1 text-[11px] font-semibold ${shelterId === id ? 'border-amber-400 text-amber-200' : 'border-slate-500/30 text-slate-300'}`}
                >
                  {id}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShelterFire((v) => !v)}
              className={`w-full rounded-[2px] border py-1 text-[10px] ${shelterFire ? 'border-amber-400 text-amber-200' : 'border-slate-500/30 text-slate-300'}`}
            >
              Brazier Fire: {shelterFire ? 'On' : 'Off'}
            </button>
          </div>
        )}

        {/* Buildings Controls */}
        {tab === 'buildings' && (
          <div className="border-t border-slate-400/15 pt-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setShowAllBuildings(false);
                  setPresetId('hero');
                  setPresetVersion((v) => v + 1);
                }}
                className={`rounded-[2px] border py-1 text-[10px] font-medium transition ${
                  !showAllBuildings
                    ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                    : 'border-slate-500/30 text-slate-300 hover:border-slate-300'
                }`}
              >
                Solo View
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAllBuildings(true);
                  setPresetId('hero');
                  setPresetVersion((v) => v + 1);
                }}
                className={`rounded-[2px] border py-1 text-[10px] font-medium transition ${
                  showAllBuildings
                    ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                    : 'border-slate-500/30 text-slate-300 hover:border-slate-300'
                }`}
              >
                Show All (18)
              </button>
            </div>
            {showAllBuildings ? (
              <p className="text-[10px] leading-relaxed text-slate-400">
                Showing all 18 town variants (6 archetypes × 3). Click any building to inspect solo.
              </p>
            ) : (
              <>
                <div className="flex items-baseline justify-between">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Variant</span>
                  <span className="font-mono text-[10px] text-amber-300">
                    {currentBuilding.code} · {currentBuilding.district}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-50">{currentBuilding.label}</div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => stepBuilding(-1)}
                    className="rounded-[2px] border border-slate-500/30 py-1 text-[10px] hover:border-amber-400 transition"
                  >
                    ← Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => stepBuilding(1)}
                    className="rounded-[2px] border border-slate-500/30 py-1 text-[10px] hover:border-amber-400 transition"
                  >
                    Next →
                  </button>
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {ARCHETYPE_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setArchFilter(f.id)}
                      className={`rounded-[2px] border px-2 py-0.5 text-[10px] ${
                        archFilter === f.id
                          ? 'border-amber-400 text-amber-200'
                          : 'border-slate-500/25 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Volunteer Controls */}
        {tab === 'volunteer' && (
          <div className="border-t border-slate-400/15 pt-3 space-y-2">
            <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Courier Pose</div>
            <div className="grid grid-cols-2 gap-1">
              {(['idle', 'walk', 'carry', 'sprint'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPose(p)}
                  className={`rounded-[2px] border py-1 text-[10px] capitalize ${pose === p ? 'border-amber-400 text-amber-200' : 'border-slate-500/30 text-slate-300'}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Bottom Controls Hint */}
      <div className="pointer-events-none fixed bottom-3 left-5 hud-text-shadow text-[10px] tracking-wide text-slate-400">
        Drag: Orbit · Scroll: Zoom · Right-Drag: Pan{tab === 'buildings' ? ' · ←/→: Cycle Variants' : ''}
      </div>
    </div>
  );
}
