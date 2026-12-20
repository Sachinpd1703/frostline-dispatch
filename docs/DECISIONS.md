# Architecture & Design Decisions

## ADR-001: Vite + React + R3F instead of Next.js
- **Date:** 2026-12-19
- **Context:** `idea.md` originally listed Next.js, but a 3D WebGL game gains nothing from SSR and SSR causes `window is not defined` hydration friction with Three.js.
- **Decision:** Use **Vite + React + TypeScript + `@react-three/fiber` + `@react-three/drei` + `zustand` + Tailwind CSS**.
- **Consequences:** Faster local HMR, smaller static bundle, effortless AWS Amplify Hosting SPA deploy.

## ADR-002: Node.js AWS CDK / Serverless (`npx`) instead of SAM CLI
- **Date:** 2026-12-19
- **Context:** Neither `aws` nor `sam` CLI is installed locally, and ~35.5h remain before deadline.
- **Decision:** Author backend in `backend/` (TypeScript Lambdas) with `infra/` using AWS CDK (`npx cdk`) / CloudFormation JSON export, plus a local `BroadcastChannel` mock adapter in `web/src/api/client.ts` so 60 FPS 3D and 2-tab race conditions can be tested immediately.

## ADR-003: Arcade WASD + Preset Waypoint Auto-Drive
- **Date:** 2026-12-19
- **Context:** Full 3D car physics + arbitrary navmesh pathfinding is too heavy for 60 FPS laptop targets and weekend scope.
- **Decision:** Use `WASD`/Arrows arcade steering with AABB building bounds + 1-click Auto-Drive to pinned shelter along preset road waypoints inside `useFrame`.

## ADR-004: HTTP API v2 + 1.2s Polling + Zustand Decoupling
- **Date:** 2026-12-19
- **Decision:** Poll `GET /rooms/{roomId}` every `1.2s` into Zustand rather than managing WebSocket reconnects. `claimBundle` uses DynamoDB `ConditionExpression: "#s = :ready"`; `rerouteBundle` uses `TransactWriteItems`.

## ADR-005: WASM Bundler Overrides (`@rollup/wasm-node` & `esbuild-wasm`)
- **Date:** 2026-12-19
- **Context:** Windows Application Control blocks unsigned native `.node` and `.exe` binaries inside `node_modules`.
- **Decision:** Use `esbuild-wasm` in `backend/` and npm `overrides` for `rollup` (`@rollup/wasm-node`) and `esbuild` (`esbuild-wasm`) in `web/`.

## ADR-006: 1200×1200 Organic District Upgrade & 60 FPS Draw-Call Consolidation
- **Date:** 2026-12-19
- **Context:** Upgrading from the initial `80×80` prototype to the full `1200×1200` 5-district organic map (`map(1200x1200).png`) with ~96 buildings, 300+ trees, bridges, chai stalls, AI cars, pedestrians, and Winter Chors while keeping >= 60 FPS.
- **Decision:**
  1. Consolidate all ~96 district buildings, snow roofs, lit window strips, and Chowk awnings into 5 `InstancedMesh` batches (`DistrictBuildings.tsx`).
  2. Replace the prototype's 10 dynamic `PointLight`s (bridges, chai stalls, hub, shelters) with emissive geometry and radial canvas ground-glow decals (`EnvironmentProps.tsx`).
  3. Keep high-frequency 60Hz vehicle, physics, and Chor state in `liveSim.ts` (mutated directly in `useFrame`) and throttle React HUD metrics to 10Hz and 2D radar draws to 15Hz with an offscreen static canvas cache.
  4. Increase van top speed to `30 u/s` (`34 u/s` on black ice) so traversing `1200×1200` stays snappy inside a 3-minute shift.
  5. Add `AssetModel` (`ModelLoader.tsx`) so optional `.glb` assets dropped into `web/public/assets/` load seamlessly with zero-latency procedural fallback.

## ADR-007: Client-Only Free Cam Map Inspector (`[4]` / `[F]`)
- **Date:** 2026-12-20
- **Context:** Needed a way to inspect the `1200×1200` map (river, roads, buildings, trees, sightlines, and lighting) up close and from above without changing the backend-synced `RoleId` (`1 | 2 | 3`) enum.
- **Decision:** Add a client-only `freeCam` and `freeCamFog` state in `useGameStore` with mutable flight state in `liveSim.ts`. Supports drag-to-look, `WASD`/`Arrows` fly, `E`/`Space` up, `Q`/`C`/`Ctrl` down, `Shift` boost, scroll wheel speed control, landmark quick-jump presets, and a Fog toggle (with `camera.far` raised to `2200`). Accessible both from the lobby (`Inspect Map`) and during a shift (`[4]` / `F`).
- **Consequences:** Zero backend schema changes, zero `useFrame` allocations, and clean input isolation from van/on-foot/packing controls while inspecting.

## ADR-008: Cozy Alpine Night Map Overhaul & Procedural Canvas Texture Pack
- **Date:** 2026-12-20
- **Context:** The `1200×1200` map used flat solid colors (blue river ribbon, black road boxes, plain box buildings, sparse edge-only trees, and a static `±220` shadow camera).
- **Decision:**
  1. Add `proceduralTextures.ts` with cached offscreen `<canvas>` textures (`SRGBColorSpace` diffuse + roughness + emissive window atlases) for snow, cobble plazas, asphalt roads, junctions, crosswalks, river water/banks, bridge stone, 4 building archetypes, striped awnings, clock face, roof snow, and lodge wood.
  2. Fix `makeRibbonGeometry` to compute arc-length UVs (with clean closed seam) and add `makeRoadEdgesGeometry` to merge all `ROAD_EDGES` asphalt & snow shoulders into **2 draw calls total**.
  3. Split ~98 buildings into 4 instanced archetypes (`cottage` w/ gable prism roof + chimney + porch, `shop` w/ striped awning, `midrise` w/ penthouse, `industrial` w/ vents) and upgrade `H0`, `S1–S3` A-frame lodges, and `C1` clock tower with 4-sided clock faces.
  4. Replace single-cone pines with merged 3-tier snow-capped pines + bare winter birches, expand placement into town districts and riverbanks, and add floating ice floes, riverbank boulders, low-poly outer snow hills, and drifts.
  5. Keep 1 `DirectionalLight` (`1024×1024`) snapped to a 4-unit grid tracking the active camera/van focus, plus a lightweight moonlit starfield + soft gradient aurora sky dome.
- **Consequences:** Rich textured Cozy Alpine Night visuals with zero external assets, instant load, and tight instanced/merged draw calls.

## ADR-009: GLSL Aurora Curtains, Cratered Full Moon & Atmospheric Sky Dome
- **Date:** 2026-12-20
- **Context:** The initial sky dome used a flat cream sphere moon and two planar gradient aurora ribbons, which looked flat up close in Free Cam.
- **Decision:**
  1. Add `getSkyTextures()` in `proceduralTextures.ts` (`512×512` wrapped lunar surface with maria, ~70 shaded craters & ray craters, `256×256` soft corona glow, `256×256` delicate 22° winter ice-crystal halo).
  2. Create `SkyDome.tsx` containing a horizon-to-zenith gradient dome (with dither anti-banding), `920` GPU-twinkling multi-tint round star points, an occasional shooting star streak, a limb-darkened moon shader with billboarded corona/ice halo, and 3 curved `CatmullRomCurve3` GLSL aurora curtain ribbons (animated traveling waves, vertical ray striations, emerald→cyan→violet altitude gradient).
  3. Smoothly lerp a `uColdWave` uniform (`0→1`) in `useFrame` so the sky darkens slightly and the aurora intensifies/shifts faster toward cyan-violet during Cold Wave.
- **Consequences:** Zero `useFrame` allocations, 9 lightweight sky draw calls (`fog={false}`), and cohesive atmosphere from both driving view and Free Cam.

## ADR-010: Multi-Tier Spectral Stars, Milky Way Band & 6-Slot GLSL Meteor Shower
- **Date:** 2026-12-20
- **Context:** Wanted richer star variety and more frequent, dynamic shooting stars across the night sky without impacting 60 FPS WebGL performance.
- **Decision:**
  1. Expand the GPU-twinkling starfield from `920` uniform dots to `1,600` stars across 3 tiers (pinpoint dust, crisp mid, rare bright 4-point diffraction-spike hero stars) using an O/B/A/F/G/K/M spectral palette, varied twinkle speeds, and ~28% clustering along a diagonal Milky Way plane.
  2. Add a subtle procedural Milky Way galactic dust band directly inside the existing sky dome fragment shader (`0` extra draw calls).
  3. Replace the single shooting star plane with a staggered pool of `6` camera-aligned GLSL tapered head-to-tail streaks spawning every `1.2–3.5s` (`0.7–2.1s` during Cold Wave) across the full 360° sky in ice-white, cyan, warm amber, and rare emerald colors.
- **Consequences:** Zero `useFrame` allocations, richer alpine sky depth, and only `+5` lightweight additive draw calls (`14` total for the entire sky).

## ADR-011: Reference-Accurate `A1–F6` Rebuild & GTA-Style Dijkstra GPS Minimap
- **Date:** 2026-12-20
- **Context:** Screenshots vs `reference-resources/map(1200x1200).png` revealed misplaced streetlights (`+8,+8` world offset), crooked hardcoded bridges, unbridged Ring Road crossings, boulders on asphalt, and sparse axis-aligned buildings.
- **Decision:**
  1. Re-align `NODES` & `ROAD_EDGES` to the exact `A1–F6` grid of `map(1200x1200).png` and sync shelter coordinates (`S1: 35,-405`, `S2: 335,-105`, `S3: 345,295`) in both `backend/src/handlers/room.ts` and `web/src/api/client.ts`.
  2. Integrate the Outer Ring Road directly into `ROAD_EDGES` and auto-derive `BRIDGE_DEFS` from `isBridge: true` segments (West, NE Ring, Central, East) for guaranteed `0°` flush alignment and zero asphalt over water.
  3. Add a variable-width river basin at `H0` + 4 riverfront dock piers, a road-aligned dense building stamper (~230 rotated lots facing streets + OBB colliders), perpendicular alternating streetlights with inward horizontal arms (including Ring Road), and strict road/bridge clearance for boulders & trees.
  4. Add `navigation.ts` (weighted Dijkstra shortest path), `GpsRouteRibbon.tsx` (1-draw-call scrolling 3D road ribbon), and upgrade `MiniMapRadar.tsx` into a rotating heading-up GTA radar + click/`[M]` full-screen North-Up map with click-anywhere custom GPS waypoint pinning.
- **Consequences:** Accurate district layout, zero misaligned bridges/streetlights/boulders, tight OBB driving physics, and full GTA-style 2D+3D GPS navigation.

## ADR-012: 2×2 Baked Smooth Road Layer, C1 Roundabout, Off-Road Shelters & 60 FPS Optimization
- **Date:** 2026-12-20
- **Context:** Screenshots vs `reference-resources/road-map(1200x1200).jpeg` showed clunky dark junction circles, overhanging bridge ends, `S1/S2/S3` shelters sitting on crossroads, `C1` clock tower blocking a 6-way intersection, and extra PBR/shadow overhead on minor props.
- **Decision:**
  1. Add `roadLayerBaker.ts` to bake the entire `1240×1240` road network (including `ROUNDABOUT_C1`, 6 curving `EXIT_HIGHWAYS`, and `SHELTER_DRIVEWAYS`) onto a master `2048×2048` canvas using multi-pass rounded strokes (curbs → asphalt → white edge stripes → interior fill → subtle grain → dashed amber centerlines → crosswalks → river cutout) sliced into **4 seamless `1024×1024` tiles**.
  2. Replace the `C1` 6-way node with a drivable `r = 30 u` roundabout (`CA_N/NE/SE/S/SW/NW`) around a raised `r = 18 u` cobblestone clock-tower island with 4 plaza lanterns.
  3. Move shelters strictly **off roads** onto dedicated side lots (`S1: 52,-352`, `S2: 382,-105`, `S3: 345,295` inside a `r = 32` courtyard loop) synced across `backend/src/handlers/room.ts` and `web/src/api/client.ts`; skip 0-edge landmark nodes in `navigation.ts` Dijkstra routing.
  4. Trim `BRIDGE_DEFS` decks inward by `16 u` so they stop flush at riverbanks with zero crossroads overhang, and add 6 striped winter exit barricades.
  5. Remove unused `asphalt`/`junction`/`crosswalk` textures from `proceduralTextures.ts`, disable `castShadow` on minor props (`birches`, `boulders`, `shrubs`, `drifts`), and switch distant terrain/hills/drifts/riverbank to `MeshLambertMaterial`.
- **Consequences:** Silky-smooth curved intersections in 4 draw calls, zero z-fighting or overhanging bridges, spacious driving around landmarks, and lower VRAM/shader/shadow cost.

## ADR-013: Restore Razor-Sharp Repeating Procedural Roads + Seamless Junction Pads
- **Date:** 2026-12-20
- **Context:** The `2×2` baked `1024px` road tiles covered `1240 u` across `2048 px` (`~0.6 u/px`), making amber dashes and edge stripes blurry and pixelated at bumper height.
- **Decision:**
  1. Remove `roadLayerBaker.ts` and restore repeating `256×512` `asphalt` (`anisotropy: 8`, `~12 px/u` — ~20× sharper!), `256×128` `crosswalk`, and add an exact-color `#202836` `asphaltPlain` (`256×256`, no dark vignette/ring) for invisible intersection blends and dash-free shelter driveways.
  2. Add `makeAllRoadsGeometries()` in `worldGen.ts` merging straight roads, the `64`-segment `C1` roundabout, 6 quadratic-Bezier exit highways, and 3 shelter driveways into just 3 draw calls with arc-length UVs.
  3. Add rounded snow shoulder caps + seamless `asphaltPlain` junction pads (`polygonOffset`) and pulled-back crosswalks while keeping off-road `S1/S2/S3`, trimmed bridges, exit barricades, and Lambert/shadow optimizations intact.
- **Consequences:** Razor-sharp close-up road quality, seamless color-matched intersections, lower VRAM (~16 MB saved), and ~6 draw calls for the entire road network.

## ADR-014: Full Drivable 3D Heightfield Terrain, Arched Bridges & Valley Depth
- **Date:** 2026-12-20
- **Context:** Everything previously sat on a flat `y = 0` plane (river, roads, Pine Ridge, town), lacking vertical depth and skyline framing.
- **Decision:**
  1. Add `terrain.ts` (strictly acyclic below `worldGen.ts`) defining `getTerrainHeight(x, z)` (carved `-5.6 u` river gorge with `-3.4 u` water, `+0.6 u` `H0` quay, `+2–5 u` Market/Civic terraces, `+3–9 u` rolling Residential, `+12–22 u` bold Pine Ridge, `+18–42 u` outer foothills, flattened gameplay aprons under hubs/roundabout/shelters), `getBridgeDeckHeight` (parabolic arch `+2.6 u` matching exact bank heights), `getDriveHeight`, and zero-allocation `getTerrainNormal`.
  2. Displace a `112×112` terrain mesh with elevation + steep-slope rocky cliff vertex colors, subdivide all roads onto terrain slopes, and build arched stone bridges with tall piers plunging to `-6.4 u` + tall `H0` dock pilings.
  3. Add a consolidated stone basement foundation `InstancedMesh` under all buildings (zero floating corners), two-ring jagged snow-capped alpine mountains around the horizon, and soft ground-contact AO shadow decals beneath buildings and pine trees.
  4. Snap all `LivingStreets` entities, hazards, stalls, dropped bundles, `VehicleController` (van smooth pitch/roll + mild slope gravity + walker Y), and `CameraRig` ground-safe floor clamps to `getDriveHeight`.
- **Consequences:** Dramatic vertical 3D depth across the entire `1200×1200` valley, zero floating corners or underground clips, zero `useFrame` allocations, and `< 80` draw calls preserved.

## ADR-015: Clean Road Topology, Zero River Clips, Chord-Flush Junctions & Shelter Plazas (2026-12-20)
- **Context:** Geometry audit and Free Cam inspection revealed 7 non-bridge road edges clipping/grazing the river (`CV_NW`, `CV_N`, `MK_S`), 18 acute `< 45°` scissor forks causing spiky white stripes on circular junction pads, `S2` sitting only `7.5 u` from `S2_RD-R5`, blunt black `SHELTER_DRIVEWAYS` stubs poking inside `S3` and off `S2_RD`, dark overlapping circles stamped over the `C1` roundabout (`CA_*` nodes), and jagged dark overlaps at bridge mouths.
- **Decision:**
  1. Removed river-clipping `CV_NW`/`CV_N`, shifted `CV_NE (300,-190)`, `MK_S (-225,62)`, `PR_N (-85,-395)`, `PR_S (15,-240)`, and `IND_SW (-245,385)`; reduced `M1` to 4 perpendicular avenues; pruned grazing ring diagonals (`R1-PR_W`, `S1_RD-R3`, `S2_RD-R5`, `CV_SE-R6`, `EB_E-CV_W`, `RS_SE-R8`, `RS_S-R9`, `IND_S-R10`, `IND_E-RS_NW`, `CV_S-RS_NW`).
  2. Replaced `SHELTER_DRIVEWAYS` and `drivewaysGeo` with rounded cobblestone `SHELTER_PLAZAS` (`S1` r=`19`, `S2` r=`19`, `S3` r=`23`) in both 3D (`EnvironmentProps.tsx`) and 2D (`MiniMapRadar.tsx`).
  3. Exported `ROUNDABOUT_NODE_KEYS` so `EnvironmentProps.tsx` skips `CA_*` circles on `C1`, and pulled radial roads cleanly inside the roundabout outer rim (`r = ROUNDABOUT_C1.radius + 1.5`).
  4. Applied exact chord-flush pullback math (`pull = sqrt(jR^2 - (w/2)^2) * 0.96` with `jR = maxW * 0.64`) so both asphalt corners kiss junction pads cleanly with zero spiky white stripes.
  5. Raised arched bridge deck edge height slightly (`+0.18 → +0.39`) and added stone bridge-abutment collars at both ends of all 4 bridges in `BRIDGE_DEFS` to frame bridge mouths flush onto road junction pads.
- **Consequences:** Automated Node audit verifies **0** river clips (`gap >= 8`), **0** nodes near river (`gap >= 14`), **0** acute forks (`minAngle >= 45°`), **0** shelter overlaps (`S1: 25.4`, `S2: 40.4`, `S3: 17.9`), and **0** disconnected nodes across 64 active nodes and 98 edges. Shelter coordinates (`S1/S2/S3/H0`) remain untouched (zero backend changes).
