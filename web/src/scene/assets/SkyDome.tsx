import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../../store/gameStore';
import { getSkyTextures } from './proceduralTextures';

const STAR_COUNT = 1600;
const SHOOT_COUNT = 6;
const MOON_POS: [number, number, number] = [520, 415, -760];

// Pre-allocated scratch vectors for zero-allocation camera-aligned meteor orientation
const _dir = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _up = new THREE.Vector3();
const _basis = new THREE.Matrix4();

interface MeteorSlot {
  active: boolean;
  age: number;
  duration: number;
  wait: number;
  x0: number;
  y0: number;
  z0: number;
  vx: number;
  vy: number;
  vz: number;
  len: number;
  thick: number;
  hex: number;
}

const METEOR_PALETTE: Array<{ hex: number; weight: number }> = [
  { hex: 0xf0f9ff, weight: 0.42 }, // crisp ice-white
  { hex: 0x67e8f9, weight: 0.30 }, // pale cyan
  { hex: 0xfde68a, weight: 0.16 }, // warm gold-amber
  { hex: 0x34d399, weight: 0.12 }, // rare magnesium-emerald bolide
];

function pickMeteorHex(): number {
  let r = Math.random();
  for (const m of METEOR_PALETTE) {
    if (r < m.weight) return m.hex;
    r -= m.weight;
  }
  return METEOR_PALETTE[0].hex;
}

function respawnMeteor(s: MeteorSlot, cold: number, initialDelay?: number) {
  const az = Math.random() * Math.PI * 2;
  const radius = 820 + Math.random() * 240;
  const y0 = 260 + Math.random() * 380;
  s.x0 = Math.cos(az) * radius;
  s.y0 = y0;
  s.z0 = Math.sin(az) * radius;

  // Tangent velocity sweeping across the sky dome at varied downward diagonal angles
  const tangentSign = Math.random() > 0.5 ? 1 : -1;
  const tx = -Math.sin(az) * tangentSign;
  const tz = Math.cos(az) * tangentSign;
  const speed = 320 + Math.random() * 260;
  const drop = 110 + Math.random() * 190;
  s.vx = tx * speed;
  s.vz = tz * speed;
  s.vy = -drop;

  s.duration = 0.55 + Math.random() * 0.7;
  s.len = 75 + Math.random() * 115;
  s.thick = 2.4 + Math.random() * 2.6;
  s.hex = pickMeteorHex();
  s.age = 0;

  if (initialDelay !== undefined) {
    s.active = false;
    s.wait = initialDelay;
  } else {
    s.active = false;
    const minW = cold > 0.5 ? 0.7 : 1.2;
    const maxW = cold > 0.5 ? 2.1 : 3.5;
    s.wait = minW + Math.random() * (maxW - minW);
  }
}

/** Builds a vertical undulating curtain mesh extruded upward along +Y from a 3D CatmullRom path. */
function makeAuroraCurtainGeo(
  ctrlPts: Array<[number, number, number]>,
  height: number,
  segsU = 96,
  segsV = 10
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(ctrlPts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pt = new THREE.Vector3();

  for (let iu = 0; iu <= segsU; iu++) {
    const u = iu / segsU;
    curve.getPointAt(u, pt);
    const endArch = Math.sin(u * Math.PI);
    const localH = height * (0.48 + 0.52 * endArch);
    for (let iv = 0; iv <= segsV; iv++) {
      const v = iv / segsV;
      const leanZ = -v * 34 * Math.sin(u * Math.PI * 1.3);
      positions.push(pt.x, pt.y + v * localH, pt.z + leanZ);
      uvs.push(u, v);
    }
  }

  const stride = segsV + 1;
  for (let iu = 0; iu < segsU; iu++) {
    for (let iv = 0; iv < segsV; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const c = (iu + 1) * stride + (iv + 1);
      const d = iu * stride + (iv + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform float uColdWave;
  varying vec3 vWorldDir;

  float hash12(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
        mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x),
        f.y
      ),
      mix(
        mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
        mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x),
        f.y
      ),
      f.z
    );
  }

  void main() {
    vec3 d = normalize(vWorldDir);
    float h = clamp(d.y, 0.0, 1.0);

    vec3 horizonDay = vec3(0.145, 0.245, 0.39);
    vec3 midDay     = vec3(0.062, 0.132, 0.25);
    vec3 zenithDay  = vec3(0.025, 0.052, 0.12);

    vec3 horizonCold = vec3(0.078, 0.138, 0.23);
    vec3 midCold     = vec3(0.032, 0.078, 0.16);
    vec3 zenithCold  = vec3(0.014, 0.030, 0.068);

    vec3 horizon = mix(horizonDay, horizonCold, uColdWave);
    vec3 mid     = mix(midDay, midCold, uColdWave);
    vec3 zenith  = mix(zenithDay, zenithCold, uColdWave);

    vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
    col = mix(col, zenith, smoothstep(0.22, 0.85, h));

    // Subtle diagonal Milky Way galactic dust band (zero extra draw calls!)
    vec3 mwNormal = normalize(vec3(0.56, 0.62, -0.55));
    float mwDist = abs(dot(d, mwNormal));
    float mwBand = exp(-mwDist * mwDist * 18.0) * smoothstep(0.06, 0.32, h);
    float n1 = noise3(d * 6.5);
    float n2 = noise3(d * 14.0 + vec3(3.1, 1.7, 4.9));
    float dustRift = smoothstep(0.32, 0.72, n1 * 0.65 + n2 * 0.35);
    vec3 mwColor = mix(vec3(0.18, 0.26, 0.42), vec3(0.28, 0.24, 0.44), n2);
    col += mwColor * mwBand * dustRift * mix(0.42, 0.26, uColdWave);

    // Tiny dither to eliminate 8-bit sky banding
    float dither = (hash12(gl_FragCoord.xy) - 0.5) * 0.006;
    gl_FragColor = vec4(col + dither, 1.0);
  }
`;

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aKind;
  attribute vec3 aColor;
  uniform float uTime;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;

  void main() {
    vColor = aColor;
    vKind = aKind;
    float tw1 = 0.62 + 0.38 * sin(uTime * aSpeed + aPhase * 6.2831);
    float tw2 = 0.86 + 0.14 * sin(uTime * (aSpeed * 2.9) + aPhase * 19.7);
    vAlpha = tw1 * tw2;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (1050.0 / max(-mvPosition.z, 1.0));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    if (vKind > 0.5) {
      // Hero sparkle star with delicate 4-point diffraction spikes
      float core = pow(max(1.0 - d * 2.3, 0.0), 2.2);
      float spikeH = exp(-abs(uv.y) * 34.0) * max(1.0 - abs(uv.x) * 2.0, 0.0);
      float spikeV = exp(-abs(uv.x) * 34.0) * max(1.0 - abs(uv.y) * 2.0, 0.0);
      float flare = (spikeH + spikeV) * 0.72;
      float alpha = clamp((core * 1.1 + flare) * vAlpha, 0.0, 1.0);
      vec3 bright = mix(vColor, vec3(1.0), core * 0.55);
      gl_FragColor = vec4(bright, alpha);
    } else {
      // Crisp round pinpoint / mid star
      float core = smoothstep(0.5, 0.06, d);
      float halo = pow(max(1.0 - d * 2.0, 0.0), 2.5);
      gl_FragColor = vec4(vColor, (core * 0.85 + halo * 0.32) * vAlpha);
    }
  }
`;

const METEOR_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const METEOR_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    // Head at u = 1.0, wispy tail fading to u = 0.0
    float along = smoothstep(0.0, 1.0, vUv.x);
    float halfWidth = mix(0.08, 0.5, pow(along, 0.8));
    float across = abs(vUv.y - 0.5) / max(halfWidth, 0.001);
    float core = exp(-across * across * 3.8);
    float tail = pow(along, 2.2) * (1.0 - smoothstep(0.95, 1.0, vUv.x));
    float head = exp(-pow((vUv.x - 0.92) / 0.055, 2.0)) * exp(-pow((vUv.y - 0.5) / 0.32, 2.0));

    float alpha = (tail * core * 0.95 + head * 1.25) * uOpacity;
    vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), clamp(head * 0.85 + core * 0.2, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

const MOON_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vNormalView = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MOON_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uColdWave;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);

    vec3 surf = texture2D(uMap, vUv).rgb;
    vec3 tint = mix(vec3(1.03, 1.0, 0.92), vec3(0.92, 0.97, 1.05), uColdWave);
    float limb = 0.56 + 0.44 * pow(ndv, 0.48);
    float rim = pow(1.0 - ndv, 3.0) * 0.42;

    vec3 col = surf * tint * limb + vec3(0.75, 0.88, 1.0) * rim;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const AURORA_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uColdWave;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vWave;

  void main() {
    vUv = uv;
    float speed = mix(0.28, 0.5, uColdWave);
    float amp = mix(22.0, 36.0, uColdWave);
    float w1 = sin(uv.x * 9.5 + uTime * speed + uSeed) * amp;
    float w2 = cos(uv.x * 16.0 - uTime * speed * 0.7 + uSeed * 1.7) * (amp * 0.42);
    float fold = w1 + w2;
    vWave = fold;

    vec3 displaced = position;
    float swayScale = 0.45 + 0.55 * uv.y;
    displaced.z += fold * swayScale;
    displaced.y += sin(uv.x * 6.0 + uTime * speed * 0.55 + uSeed) * 14.0 * uv.y;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const AURORA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uColdWave;
  uniform float uSeed;
  uniform float uIntensity;
  varying vec2 vUv;
  varying float vWave;

  float hash1(float n) {
    return fract(sin(n) * 43758.5453123);
  }

  float noise1(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(hash1(i), hash1(i + 1.0), u);
  }

  void main() {
    float u = vUv.x;
    float v = vUv.y;
    float speed = mix(0.16, 0.3, uColdWave);

    float edgeFade = smoothstep(0.0, 0.16, u) * smoothstep(1.0, 0.84, u);
    float lowerEdge = smoothstep(0.0, 0.13, v);
    float upperFade = pow(max(1.0 - v, 0.0), 1.55);
    float verticalProfile = lowerEdge * upperFade;

    float r1 = noise1(u * 26.0 + uTime * speed + uSeed * 3.1);
    float r2 = noise1(u * 54.0 - uTime * speed * 1.4 + uSeed * 7.3 + v * 0.25);
    float r3 = sin(u * 92.0 + uTime * speed * 2.1 + uSeed) * 0.5 + 0.5;
    float rays = smoothstep(0.18, 0.92, r1 * 0.52 + r2 * 0.34 + r3 * 0.14);
    float fineStreaks = 0.58 + 0.42 * pow(r2, 1.3);
    float shimmer = 0.72 + 0.28 * sin(u * 14.0 - uTime * (speed * 2.4) + vWave * 0.03);

    vec3 colEmerald = vec3(0.18, 0.92, 0.62);
    vec3 colCyan    = vec3(0.14, 0.82, 0.98);
    vec3 colViolet  = vec3(0.65, 0.46, 0.98);
    vec3 colColdTip = vec3(0.80, 0.42, 0.99);

    vec3 lowCol = mix(colEmerald, colCyan, 0.25 + uColdWave * 0.25);
    vec3 topCol = mix(colViolet, colColdTip, uColdWave);

    vec3 col = mix(lowCol, colCyan, smoothstep(0.08, 0.44, v));
    col = mix(col, topCol, smoothstep(0.42, 0.9, v));

    float rimGlow = exp(-pow((v - 0.12) / 0.075, 2.0)) * 0.55;
    float boost = mix(1.0, 1.48, uColdWave);
    float alpha = (verticalProfile * (0.35 + rays * 0.95) * fineStreaks + rimGlow * rays * 0.5)
      * edgeFade * shimmer * uIntensity * boost;

    gl_FragColor = vec4(col * (1.15 + rimGlow * 0.6), clamp(alpha, 0.0, 0.92));
  }
`;

export function SkyDome() {
  const skyTex = useMemo(() => getSkyTextures(), []);
  const coronaRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const meteorRefs = useRef<Array<THREE.Mesh | null>>([]);
  const coldBlendRef = useRef(0);

  // Staggered pool of 6 random shooting stars across the full sky
  const meteors = useMemo<MeteorSlot[]>(() => {
    const arr: MeteorSlot[] = [];
    for (let i = 0; i < SHOOT_COUNT; i++) {
      const slot: MeteorSlot = {
        active: false,
        age: 0,
        duration: 0.9,
        wait: 0,
        x0: 0,
        y0: 400,
        z0: -800,
        vx: 300,
        vy: -120,
        vz: 0,
        len: 110,
        thick: 3.2,
        hex: 0xf0f9ff,
      };
      respawnMeteor(slot, 0, i * 0.65 + Math.random() * 0.8);
      arr.push(slot);
    }
    return arr;
  }, []);

  const meteorGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const meteorMats = useMemo(
    () =>
      Array.from({ length: SHOOT_COUNT }, () =>
        new THREE.ShaderMaterial({
          vertexShader: METEOR_VERT,
          fragmentShader: METEOR_FRAG,
          uniforms: {
            uColor: { value: new THREE.Color(0xf0f9ff) },
            uOpacity: { value: 0 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          fog: false,
        })
      ),
    []
  );

  // Sky gradient + Milky Way dust band material
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: {
          uColdWave: { value: 0 },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    []
  );

  // 1,600 multi-tier, multi-spectral stars (dust + mid + 4-point diffraction hero stars)
  const { starGeo, starMat } = useMemo(() => {
    const pos = new Float32Array(STAR_COUNT * 3);
    const sizes = new Float32Array(STAR_COUNT);
    const phases = new Float32Array(STAR_COUNT);
    const speeds = new Float32Array(STAR_COUNT);
    const kinds = new Float32Array(STAR_COUNT);
    const colors = new Float32Array(STAR_COUNT * 3);

    // Realistic astronomical spectral palette (O/B blue, A white, F/G gold, K amber, M soft rose)
    const spectral = [
      new THREE.Color('#93c5fd'),
      new THREE.Color('#bfdbfe'),
      new THREE.Color('#f8fafc'),
      new THREE.Color('#e0f2fe'),
      new THREE.Color('#fef3c7'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#fdba74'),
      new THREE.Color('#fecdd3'),
    ];

    const mwNormal = new THREE.Vector3(0.56, 0.62, -0.55).normalize();
    const tmp = new THREE.Vector3();

    for (let i = 0; i < STAR_COUNT; i++) {
      let theta = Math.random() * Math.PI * 2;
      let phi = Math.acos(0.10 + Math.random() * 0.90);

      // Bias ~28% of stars closer to the diagonal Milky Way band for organic clustering
      if (Math.random() < 0.28) {
        for (let att = 0; att < 4; att++) {
          theta = Math.random() * Math.PI * 2;
          phi = Math.acos(0.12 + Math.random() * 0.88);
          tmp.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
          if (Math.abs(tmp.dot(mwNormal)) < 0.22) break;
        }
      }

      const r = 1220;
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.cos(phi) * r;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;

      const roll = Math.random();
      if (roll > 0.94) {
        // Rare bright 4-point sparkle hero stars
        kinds[i] = 1.0;
        sizes[i] = 14 + Math.random() * 8;
        speeds[i] = 0.75 + Math.random() * 0.8;
      } else if (roll > 0.70) {
        // Crisp mid stars
        kinds[i] = 0.0;
        sizes[i] = 4.6 + Math.random() * 2.8;
        speeds[i] = 1.1 + Math.random() * 1.4;
      } else {
        // Faint pinpoint dust stars
        kinds[i] = 0.0;
        sizes[i] = 2.2 + Math.random() * 1.9;
        speeds[i] = 1.6 + Math.random() * 2.4;
      }

      phases[i] = Math.random();
      const c = spectral[Math.floor(Math.random() * spectral.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    g.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    g.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    const m = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    return { starGeo: g, starMat: m };
  }, []);

  // Cratered full moon shader
  const moonMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: MOON_VERT,
        fragmentShader: MOON_FRAG,
        uniforms: {
          uMap: { value: skyTex.moonSurface },
          uColdWave: { value: 0 },
        },
        fog: false,
      }),
    [skyTex.moonSurface]
  );

  // 3 sweeping curved GLSL aurora curtains
  const curtains = useMemo(() => {
    const configs: Array<{
      pts: Array<[number, number, number]>;
      height: number;
      seed: number;
      intensity: number;
    }> = [
      {
        pts: [
          [-900, 155, -620],
          [-430, 195, -730],
          [0, 215, -760],
          [420, 190, -680],
          [900, 160, -520],
        ],
        height: 270,
        seed: 0.7,
        intensity: 0.56,
      },
      {
        pts: [
          [-700, 255, -480],
          [-240, 300, -580],
          [110, 315, -610],
          [480, 285, -520],
          [740, 240, -400],
        ],
        height: 225,
        seed: 2.3,
        intensity: 0.42,
      },
      {
        pts: [
          [-1080, 175, -860],
          [-520, 225, -940],
          [0, 245, -970],
          [520, 220, -930],
          [1060, 185, -810],
        ],
        height: 310,
        seed: 4.1,
        intensity: 0.36,
      },
    ];

    return configs.map((cfg) => ({
      geo: makeAuroraCurtainGeo(cfg.pts, cfg.height, 96, 10),
      mat: new THREE.ShaderMaterial({
        vertexShader: AURORA_VERT,
        fragmentShader: AURORA_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uColdWave: { value: 0 },
          uSeed: { value: cfg.seed },
          uIntensity: { value: cfg.intensity },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      }),
    }));
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const coldTarget = useGameStore.getState().meta?.coldWaveActive ? 1 : 0;
    coldBlendRef.current += (coldTarget - coldBlendRef.current) * Math.min(1, dt * 1.4);
    const cold = coldBlendRef.current;

    skyMat.uniforms.uColdWave.value = cold;
    starMat.uniforms.uTime.value = t;
    moonMat.uniforms.uColdWave.value = cold;

    for (let i = 0; i < curtains.length; i++) {
      const u = curtains[i].mat.uniforms;
      u.uTime.value = t;
      u.uColdWave.value = cold;
    }

    // Billboard corona & 22° ice halo toward camera (zero allocations)
    if (coronaRef.current) {
      coronaRef.current.quaternion.copy(state.camera.quaternion);
    }
    if (haloRef.current) {
      haloRef.current.quaternion.copy(state.camera.quaternion);
      (haloRef.current.material as THREE.MeshBasicMaterial).opacity = 0.42 + cold * 0.25 + Math.sin(t * 0.6) * 0.04;
    }

    // Update pool of 6 camera-aligned tapered shooting stars (zero allocations!)
    const camPos = state.camera.position;
    for (let i = 0; i < SHOOT_COUNT; i++) {
      const ss = meteors[i];
      const mesh = meteorRefs.current[i];
      const mat = meteorMats[i];
      if (!mesh) continue;

      if (!ss.active) {
        ss.wait -= dt;
        if (ss.wait <= 0) {
          ss.active = true;
          ss.age = 0;
          mat.uniforms.uColor.value.setHex(ss.hex);
        }
        mesh.visible = false;
        continue;
      }

      ss.age += dt;
      const p = ss.age / ss.duration;
      if (p >= 1) {
        mesh.visible = false;
        respawnMeteor(ss, cold);
        continue;
      }

      mesh.visible = true;
      const px = ss.x0 + ss.vx * p;
      const py = ss.y0 + ss.vy * p;
      const pz = ss.z0 + ss.vz * p;
      mesh.position.set(px, py, pz);

      // Build camera-facing billboard basis aligned with velocity (+X = head direction)
      _dir.set(ss.vx, ss.vy, ss.vz).normalize();
      _toCam.set(camPos.x - px, camPos.y - py, camPos.z - pz).normalize();
      _up.crossVectors(_toCam, _dir);
      if (_up.lengthSq() < 1e-4) {
        _up.set(0, 1, 0);
      } else {
        _up.normalize();
      }
      _basis.makeBasis(_dir, _up, _toCam);
      mesh.quaternion.setFromRotationMatrix(_basis);
      mesh.scale.set(ss.len, ss.thick, 1);

      mat.uniforms.uOpacity.value = Math.sin(p * Math.PI) * (0.78 + cold * 0.2);
    }
  });

  return (
    <group>
      {/* Atmospheric Gradient Dome + Subtle Milky Way Dust Band */}
      <mesh material={skyMat} renderOrder={-10}>
        <sphereGeometry args={[1450, 32, 18]} />
      </mesh>

      {/* 1,600 Multi-Tier Multi-Spectral Twinkling Stars */}
      <points geometry={starGeo} material={starMat} />

      {/* Pool of 6 Tapered GLSL Shooting Stars */}
      {meteors.map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meteorRefs.current[idx] = el;
          }}
          geometry={meteorGeo}
          material={meteorMats[idx]}
          visible={false}
          frustumCulled={false}
        />
      ))}

      {/* Detailed Cratered Full Moon + Billboard Corona + 22° Ice-Crystal Halo */}
      <group position={MOON_POS}>
        <mesh material={moonMat} rotation={[0.12, -2.4, 0.08]}>
          <sphereGeometry args={[44, 32, 24]} />
        </mesh>
        <mesh ref={coronaRef}>
          <planeGeometry args={[215, 215]} />
          <meshBasicMaterial
            map={skyTex.moonCorona}
            transparent
            opacity={0.78}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </mesh>
        <mesh ref={haloRef}>
          <planeGeometry args={[355, 355]} />
          <meshBasicMaterial
            map={skyTex.moonIceHalo}
            transparent
            opacity={0.44}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </mesh>
      </group>

      {/* 3 Curved GLSL Aurora Borealis Curtains */}
      {curtains.map((c, idx) => (
        <mesh key={idx} geometry={c.geo} material={c.mat} frustumCulled={false} />
      ))}
    </group>
  );
}
