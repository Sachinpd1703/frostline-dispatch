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

## ADR-016: Detailed Unit 04 Delivery Van with Merged Geometries & Auto-Opening Cargo Bay (2026-12-20)
- **Context:** The placeholder two-box delivery van lacked winter emergency character and did not match `reference-resources/van-reference.png` or `frostline_dispatch_3d_van_inspector.html`.
- **Decision:**
  1. Add `vanTextures.ts` (lazy singleton cache) producing `1024×512` un-mirrored L/R liveries (crimson red Unit `04` for local player, deep purple/teal Unit `02` for remote players), hazard chevrons, `FD-04`/`FD-02` license plates, tagged `BLANKET`/`JACKET`/`KIDS` cargo labels with crossed nylon straps, and radial glow sprites for the pulsing amber beacon & warm interior dome.
  2. Add `DeliveryVan.tsx` merging all static `RoundedBoxGeometry` and primitive subparts **by material** via `BufferGeometryUtils.mergeGeometries` (cached once at module scope and shared across local + remote vans), rotated `Math.PI` around Y (`+Z → -Z`) and scaled `1.15×` to match road width and colliders.
  3. Keep zero extra real `PointLight`/`SpotLight`s (strict 60 FPS rule): emissive headlights/fog/LED bar/rear work lights/brake clusters + beacon billboard glow sprite + warm cargo bay dome glow planes + existing volumetric headlight cone.
  4. Keep `MAX_VAN_CARGO = 6` inside the hollowed cargo bay (`2×2` inner row + `2` lower outer row) with twin hinged rear doors (spare tire on left door, windows, chevrons) auto-opening (`±2.05 rad`) when on foot near the rear bumper, stopped near `H0`/shelters, or in lobby/summary.
  5. Wire live wheel spin, front steering, body turn-roll, suspension bob, brake/horn flashes, and Front-Right flat-tire drop/tilt aligned with the blinking orange ring at `[1.20, 0.26, -1.78]` inside `VehicleController.tsx` with zero `useFrame` allocations.
- **Consequences:** Hero-quality Unit 04 emergency van (and shared purple/teal remote vans) faithfully matching the reference sheet & HTML inspector while preserving 60 FPS, zero extra real lights, and zero `useFrame` allocations.

## ADR-017: Van-Local `[E]` Interaction Zones (Rear Cargo vs Front Cab/Bumper) (2026-12-20)
- **Context:** Overlapping radial checks around the van center made `[E]` unpredictable — players could accidentally enter the cab while trying to claim/load bundles near `H0`, and couldn't reliably tell where to stand to enter vs claim supply.
- **Decision:** Add shared zero-allocation van-local zone helpers in `liveSim.ts` (`toVanLocalXZ`, `isNearVanRear`, `isNearVanCabEntry`, `isNearVanFlatTire`) consumed identically by both `gameStore.ts` (`handleInteractPress`) and `VehicleController.tsx` (HUD prompts & auto-opening rear doors):
  - **Rear Cargo Zone** (`localZ ∈ [1.8, 6.2]`, `|localX| <= 3.2`): loads foot cargo, claims ready `H0` supply straight into the van (`claimBundle(..., 'van')`), or takes bundles out; opens twin rear doors automatically.
  - **Front Cab & Bumper Zone** (`localZ ∈ [-6.4, 0.8]`, `|localX| <= 4.2`): enters the van from either front door or directly in front of the bull bar.
  - **Flat-Tire Zone** (`localX ∈ [0.4, 3.8]`, `localZ ∈ [-3.8, -0.1]`): hugs the Front-Right tilted wheel.
- **Consequences:** Zero overlap between claiming supply and entering the van, 1:1 synced prompts and actions, zero `useFrame` allocations, and direct loading into the Unit 04 rear bay at `H0`.

## ADR-018: `[Shift + E]` Tire Repair Shortcut & Live Cargo HUD Visibility (2026-12-20)
- **Context:** Holding `[E]` near the flat Front-Right wheel triggered `handleInteractPress()` on keydown and entered the van immediately (since the flat wheel overlaps the cab entry zone). At `H0`, standing behind the van hid `Van Cargo X/6` behind `In Arms 0/2`, and `claimBundle` lacked a `try/catch` error toast.
- **Decision:**
  1. Rebind flat-tire repair to **`HOLD [Shift + E]`** beside the flat Front-Right wheel (`!e.shiftKey` guard on `keydown` blocks `handleInteractPress()` completely), and freeze walking velocity while holding `Shift + E` so the player never sprints away mid-repair.
  2. Widen `isNearVanRear` (`localZ ∈ [1.6, 7.2]`, `|localX| <= 4.0`), `isNearVanFlatTire`, and `nearH0` (`32/26 u`), wrap `apiClient.claimBundle` in `try/catch` with explicit `Loaded X into Van (N/6)` / error toasts, and always show `Van Cargo X/6` on the HUD (plus `In Arms Y/2` when on foot).
  3. Update HUD keybind bar to `E Enter/Exit/Claim` · `Shift+E Repair Tire`.
- **Consequences:** Flat-tire repair never conflicts with entering the van, players can watch `Van Cargo` increment live while claiming behind the van at `H0`, and network/API errors surface clearly.

## ADR-019: Collection Point H0 Industrial Logistics Yard Overhaul (2026-12-20)
- **Context:** `H0 (-200, 290)` previously consisted of a single plain warehouse box with 4 road edges slicing through its center and ready bundles lying on the road.
- **Decision:**
  1. Rerouted the 4 road edges out of `H0` to a clean south gate anchor `H0_GATE (-200, 342)` (shifting `IND_S` to `(-200, 428)` and dropping `IND_SW-H0_GATE`), keeping `H0` as an off-road fenced compound (`nearLandmark` clear radius `46`) with compound OBB colliders (leaving the wide `22 u` south gate and open-front Maintenance Bay drivable).
  2. Added `hubTextures.ts` matching `texture-refernece.png` (corrugated slate steel, ribbed roofing tin, weathered concrete, hazard curb striping, amber roll-up bay doors, timber pallets, raw cardboard, chain-link alpha texture, rust-red/steel-blue shipping containers, signage, apron `BAY 1`/`BAY 2` markings, sodium glow, and dynamic Dispatch Office live screen).
  3. Added `CollectionHubH0.tsx` with static parts merged by material via `mergeGeometries`, live DynamoDB `READY` bundles stacked physically on 3 color-coded Loading Dock staging pads (Blankets Amber / Jackets Teal / Kids' Coats Coral), Cold-Wave-scaling raw donation intake stacks, Dispatch Office beacon + live display, Maintenance Bay (spare tires, red tool chest, workbench, warm floor glow), stacked shipping containers, perimeter chain-link fence, and 4 twin-head sodium floodlights (zero extra real `PointLight`/`SpotLight`s).
  4. Added `getH0DockPadCategoryAt` & `isInMaintenanceBay` in `liveSim.ts`: `[E]` picks up matching `READY` bundles directly off dock staging pads into arms (while preserving rear-van fast-claim!), `HOLD [Shift + E]` inside the Maintenance Bay grants **faster `1.5s` pit-stop tire repair**, van spawns cleanly inside `BAY 1` facing South (`-205, 302, Math.PI`), Role `[1]` camera moved to the South-East front apron hero angle, and `MiniMapRadar.tsx` draws the compound footprint.
- **Consequences:** Automated `audit_roads.mjs` passes with **0** river clips, **0** nodes near river, **0** `<45°` forks, **0** shelter overlaps, and **0** disconnected nodes (`64` nodes, `95` edges); zero extra real lights added.

## ADR-020: Expanded H0 Riverfront Campus, Living Yard AI & Solo Auto-Fill (2026-12-20)
- **Context:** The initial `60×54 u` H0 compound looked compact against the wide empty riverfront beside `PIER_DEFS` and left 4 random white-roofed buildings and a floating spike strip inside the sketched yard zone, with no ambient workers/vans or solo restocking.
- **Decision:**
  1. Expanded `H0` across the stepped riverfront zone (`~180 × 120 u`, `x ∈ [-268, -88]`, `z ∈ [200, 320]`) with rectangular `isInsideH0Campus()` exclusion (removing the 4 stray buildings), expanded `FLAT_APRONS[0]` (`x: -178, z: 266, rInner: 96, rOuter: 132`), relocated `spikeHazards[0]` to `(-60, 250)` outside the east fence, and laid a wide paved driveway bridging the south gate **flush** onto `H0_GATE (-200, 342)`.
  2. Added the **Overflow Storage Annex (`ANNEX B`)**, multi-color stacked **Container Terminal**, **yellow riverfront gantry crane**, **forklift prop**, **1 parked fleet van**, expanded chain-link fence (wide south & west service gates), and 8 twin-head sodium floodlights (zero extra real `PointLight`/`SpotLight`s).
  3. Added **8 animated hi-vis dock workers** (carrying cardboard boxes / inspecting Maintenance Bay / walking piers) and **2 working AI shuttle vans** (reusing shared `<DeliveryVan />` cached geometries) cruising the wide East Logistics Loop clear of `BAY 1`.
  4. Added **Solo Auto-Fill** latch in `gameStore.ts`: when `players.length <= 1` and `ready < 3`, auto-packs a balanced mix every `4s` (`2.5s` during Cold Wave) up to `6` ready bundles with a subtle `AUTO-STOCK` HUD badge.
- **Consequences:** Bustling, full-scale riverfront logistics hub with zero road overlaps, zero extra real lights, zero `useFrame` allocations, and seamless solo playability.

## ADR-021: Stateful Randomized H0 NPCs, Town-Wide AI Logistics Vans & Unified Bundle Textures (2026-12-20)
- **Context:** Fixed modulo ping-pong loops made H0 workers look repetitive, shuttle vans only circled a small empty East Yard loop, and in-world supply bundles still rendered as plain colored boxes instead of matching the strapped/labeled Unit 04 van cargo textures.
- **Decision:**
  1. Replaced H0 worker pacing with a zero-allocation `useRef` state machine (`walk` / `pause` with randomized speeds and `2–6.5s` dwell/crouch timers): **2 Dock Placers** carry tagged bundles from the amber bay doors onto the 3 color-coded staging pads and return empty-handed; **2 Overflow (`ANNEX B`) Carriers** move tagged bundles across the boulevard into the Main Warehouse; **4 Yard Inspectors** roam randomly across Maintenance Bay, West Intake, Gantry/Containers, and River Piers.
  2. Added `TownLogisticsVans.tsx` mounted in `WinterTown.tsx`: **2 ambient `<DeliveryVan variant="remote" />` vans** follow real `findRoadPath()` routes (`H0_GATE ↔ S2_RD ↔ C1 Roundabout ↔ H0_GATE` and `H0_GATE ↔ Old Market ↔ S1_RD ↔ H0_GATE`) with `5–10s` stop pauses, wheel spin, pulsing beacons, and smooth terrain pitch/roll (purely visual — never competes with DynamoDB score).
  3. Replaced all plain colored supply boxes (H0 Loading Dock staging pads, NPC carried bundles, Volunteer arm bundles, dropped road bundles, and stolen Winter Chor bundle) with `RoundedBoxGeometry` + `getVanTextures().bundles[category]`.
- **Consequences:** Organic, purposeful logistics life across the whole `1200×1200` map, unified visual crate identity matching the Unit 04 van cargo bay, zero extra real lights, and zero `useFrame` allocations.

## ADR-022: Detailed & Living Emergency Winter Shelter Campuses (`S1`, `S2`, `S3`) (2026-12-20)
- **Context:** Shelters previously rendered as small plain wooden lodges lacking the warmth, detail, and activity shown in `reference-resources/shelter/`.
- **Decision:**
  1. Expanded `S3`'s diamond road loop (`32 → 44 u`, shifting `RS_E` to `(445, 265)` to keep `audit_roads.mjs` at `0` `<45°` forks!) and widened `S1/S2/S3` `FLAT_APRONS`, `SHELTER_PLAZAS`, `nearLandmark` clear radii, and compound OBB colliders so **all 3 shelters** host the exact same spacious `~38 × 34 u` fenced campus (zero backend changes!).
  2. Added `shelterTextures.ts` (weathered brick, dark timber siding, `S1`/`S2`/`S3` district signboards, `VOLUNTEER DROP-OFF`, `EMERGENCY POWER`, and `SHELTER DELIVERY ONLY` apron).
  3. Added `ShelterCampuses.tsx` sharing merged geometry buckets across all 3 shelters (brick/timber 2-story lodge, tin gable roof + snow, gabled porch w/ fairy lights & ramp, right-side Drop-Off Bay stacking **live delivered strapped/labeled crates**, generator shed + fuel drums + firewood, crackling fire brazier + smoke puffs + pulsing roof beacon, red shipping container, chain-link perimeter fence, and **4 stateful NPCs per shelter** = 12 total). Zero extra real `PointLight`/`SpotLight`s added.
  4. Synced shelter lodge footprints and fenced borders onto `MiniMapRadar.tsx`.
- **Consequences:** Uniformly detailed, warm, bustling winter shelter campuses across Pine Ridge, Civic Square, and Residential with `0/0/0/0/0` road audit violations and 60 FPS preserved.

## ADR-023: Expanded `S1` Pine Ridge Sanctuary Campus Wing (2026-12-20)
- **Context:** Shelter `S1 (52, -352)` has over `110 u` of open hillside to the North and East, offering room for a full multi-building mountain sanctuary campus without altering any roads or backend coordinates.
- **Decision:**
  1. Added `isInsideS1Campus()` (`x ∈ [30, 152]`, `z ∈ [-418, -324]`) in `worldGen.ts`, widened `S1`'s `FLAT_APRONS` entry (`x: 92, z: -368, rInner: 62, rOuter: 98`) in `terrain.ts`, and added OBB colliders for all new structures and outer `114×86 u` fence (keeping the wide south gate open).
  2. Added `ShelterS1Expansion.tsx` with merged static buckets and zero extra real `PointLight`/`SpotLight`s: **Dormitory Cabin**, **Soup Kitchen / Dining Hall** (`DINING HALL — SOUP KITCHEN` sign + chimney smoke), **Medical / First-Aid Tent** (red cross emblem), **Wood-Storage Barn** + firewood racks, **second Fire Pit Courtyard** w/ benches & flickering flames, elevated **Water Tower**, horizontal **Fuel Tank**, 3 inside pine trees, internal drive-through loop, 3 sodium floodlights, and **6 extra stateful NPCs** (`10` total at `S1`!).
  3. Hid `S1`'s inner East/North fence inside `ShelterCampuses.tsx` so the main lodge flows seamlessly into the sanctuary wing, and synced all new `S1` buildings onto `MiniMapRadar.tsx`.
- **Consequences:** Signature multi-building Pine Ridge sanctuary landmark with zero road edits, `0/0/0/0/0` road audit violations, zero extra real lights, and 60 FPS preserved.

## ADR-024: All-Town 18-Variant 4-Sided Building Upgrade, Shared PBR Atlas & Private Gardens (2026-12-20)
- **Context:** Town buildings previously used 4 single-box archetypes (with `residential` falling through to `'cottage'`), leaving rear/side walls plain and lacking Residential yard fences or Civic Square plaza borders. The HTML prototype atlas (`reference-resources/house-models/`) also detailed only the front facade.
- **Decision:**
  1. Created `buildingAtlas.ts`: lazy singleton `1024×1024` `4×4` PBR texture atlas (`map`, `bumpMap`, `roughnessMap`, `emissiveMap`) with `8px` edge-replicated bleed gutters and linear per-part vertex colors so neutral tiles (stucco, timber, slate, corrugated steel, awnings, roll doors) tint richly inside one `MeshStandardMaterial`.
  2. Expanded `worldGen.ts` `BuildingArchetype` to `'woodsman' | 'alpine' | 'shop' | 'civic' | 'residential' | 'industrial'` with seeded `variant: 0 | 1 | 2`, tuned per-variant height ranges matching prototype aspect ratios, and `isSpotClearForYard()` preventing any yard fence/prop from touching roads or neighbors.
  3. Created `townBuildingPrototypes.ts` with all **18 normalized 4-sided variants** (`1A–C`, `2A–C`, `M_A–C`, `3A–C`, `4A–C`, `5A–C` — side/rear windows, shutters, doors, balconies, dormers, fire escapes, firewood, downpipes, utility boxes; `5C` adapted cleanly for inland lots without fake water), world-baked terrain-snapped Residential fenced gardens (`81` lots) & Civic plaza curbs/planters/benches (`130` lots) with `castShadow = false`, and an upgraded `C1` Clock Tower Plaza Courtyard (`4` corner garden beds, balustrade ring, radial walkways, benches, bollard lanterns).
  4. Refactored `DistrictBuildings.tsx` down to **`22` runtime draw calls** (net `-2` vs `24` before!), added 1-draw-call shared warm porch/portico radial glow decals, kept `H0` and `S1–S3` untouched, and updated `MiniMapRadar.tsx` footprint tints.
- **Consequences:** All `497` town buildings now feature rich 360° 4-sided architecture, real brick/log/limestone/slate/corrugated PBR texture grain, private fenced yards, and an upgraded `C1` plaza with `0/0/0/0/0` road audit violations, `0` extra real lights, `0` `useFrame` loops/allocations, and `0` net draw-call growth.

## ADR-025: Curbside Traffic Lights, Off-Road Chai Kiosks, Low-Profile Spike Strips & Interior Block Fill (2026-12-20)
- **Context:** Free Cam inspection found a traffic light on asphalt (`+8/+8` hardcoded offset in `LivingStreets.tsx`), an Old Market chai stall sitting straight on road asphalt, oversized orange spike barricades (`5.2×0.9×1.4` w/ `1.2 u` floating red cones), and large empty interior snow pockets inside Residential/Civic/South blocks.
- **Decision:**
  1. Removed the `+8/+8` offset on traffic lights and derived all `4` signal poles along perpendicular road shoulders (`roadGap = +2.4 u`), facing oncoming traffic with zero extra real lights.
  2. Replaced hardcoded chai stall coordinates with a verified off-road picker (`roadGap` `7.2–39 u`) facing nearby intersections, and upgraded stalls to cozy wooden winter chai kiosks with timber deck, counter, snow-capped sloped awning, hanging lantern glow, and soft round steam puffs.
  3. Replaced oversized orange spike barricades with low-profile `3.2×0.12×0.56` dark steel single-lane spike strips (`5` small metallic cones + amber end reflectors) aligned strictly perpendicular to road lanes (`r = 2.2`, drivers can weave around them).
  4. Added interior pocket building configs (`497 → 544` buildings) and pine/birch mini-park scatter (`331` pines, `78` birches) inside the empty interior blocks using existing `InstancedMesh`es (`0` extra draw calls).
- **Consequences:** Clean streets with zero floating/blocking props, readable single-lane hazards, lively filled interior blocks, `0/0/0/0/0` road audit violations, and `0` extra real lights.

## ADR-026: Auto-Drive Fix, Mudguard Alignment & Articulated Volunteer Field Courier (2026-12-20)
- **Context:** Auto-Drive spun in place at turns and cut through `S1`'s roof, the roof compass arrow cluttered the van view, Unit 04's mudguards projected sideways, and the on-foot Volunteer was a 3-box red stack.
- **Decision:**
  1. Cached Dijkstra routes once per trip in `autoDriveRouteRef` with strict forward waypoint progression (`8.5 u`), shortest-arc smooth steering with turn slowdown, and open south-gate shelter approaches (`PR_S → S1`, `S3_S → S3`, `S2_RD → S2`) parking cleanly on the outdoor `DELIVERY ONLY` apron (`shZ + 10.5`, stop radius `4.5 u`).
  2. Removed the floating 3D roof compass arrow (`compassRef`).
  3. Replaced Unit 04's sideways-rotated `CylinderGeometry` mudguards with compact curved `TorusGeometry(0.49, 0.058, 6, 14, Math.PI)` half-arches rotated `[0, π/2, 0]` hugging all 4 tires.
  4. Added `volunteerTextures.ts` and `VolunteerCourier.tsx` (faithful 14-pivot articulated rig from the reference HTML: quilted `FROSTLINE DISPATCH` parka front/back, hi-vis bands, shearling collar, Nordic beanie, forehead goggles, emissive headlamp cone, backpack + rolled amber blanket, blinking green radio LED, strapped carried bundles, zero extra real lights) animated smoothly in `VehicleController.tsx`'s existing `useFrame` (Idle Breath, Walk, Walk Carry, Sprint, Tire-Repair Crouch).
- **Consequences:** Silky Auto-Drive parking, cleaner Unit 04 silhouette, expressive articulated Volunteer courier, zero extra real lights, and zero `useFrame` allocations.

## ADR-027: Closer On-Foot Camera/FOV & Distance-Synced Courier Gait (2026-12-20)
- **Context:** On-foot Volunteer shared the wide driving camera (`volCamDist = 20`, min `10`), and the walk cycle drove `elapsed * 7.0 / 10.5` at `12.5 / 18.5 u/s`, causing ice-skating and mid-stride snapping on `Shift`.
- **Decision:**
  1. Added dedicated `footCamDist: 8.5` (`[4.5, 18]` scroll zoom), `footCamPitch: 0.24` (`[0.06, 1.05]` drag), chest/head aim (`wY + 2.35`), and smooth dynamic FOV (`48°` on foot / `55°` driving / `50°` other modes) in `CameraRig.tsx` and `liveSim.ts`.
  2. Replaced the wall-clock `elapsed` walk cycle in `VehicleController.tsx` with a continuous distance-synced `liveSim.gaitPhase` integrator (`strideUnits`: `2.15` walk / `2.65` sprint), balanced pace (`7.8 u/s` walk / `12.6 u/s` sprint), speed-scaled stride amplitude (`amp`), and synced carried-bundle sway.
- **Consequences:** Heroic close third-person framing on foot, grounded planted footsteps with zero `Shift` mid-stride snap, smooth stop transitions, and zero `useFrame` allocations.

## ADR-028: Minimal Diegetic UI Redesign (Zero Capsule Floods) (2026-12-20)
- **Context:** The HUD relied heavily on stacked `rounded-2xl`/`rounded-full` `backdrop-blur-md` glassmorphic pills, cyan gradient buttons, persistent 7-keybind strips, lobby badge floods, and redundant `TIRES OK` / `AUTO-STOCK` tags, obscuring the 3D alpine night town.
- **Decision:**
  1. Added lightweight flat HUD utilities in `web/src/index.css` (`.hud-text-shadow`, `.hud-scrim-top`, `.hud-scrim-bottom`, `.hud-surface` at `2px` radius with `1px` hairline border).
  2. Refactored `web/src/ui/HUD.tsx`: ultra-lean top bar (inline `SHIFT`/`WARMTH`/`DELIVERED` + underline role/Free Cam tabs + `Audio` + `Menu` popover hiding Room Code, Seed/Regen, Shelter statuses, and Controls reference), left-border inline toasts, bare amber action prompt, removed persistent bottom keybind bar, unified `FreeCamToolbar`, single-line hairline role toolbars (`Supply`/`Volunteer`/`Dispatcher`), bare typographic bottom-right speedometer + thin cargo/stability bars (`FLAT TIRE` shown only when flat), stripped lobby prose/badges, and flat hairline modals for Reroute & Shift Summary.
  3. Refactored `web/src/ui/MiniMapRadar.tsx`: removed rounded card frame and floating distance pill, rendering a crisp `1px`-edged square radar with bare district/GPS text beneath, and flattened the `[M]` full map modal to `hud-surface`.
- **Consequences:** Significantly cleaner, unobstructed 3D viewport with consistent flat typographic hierarchy, zero 3D/backend changes, and intact keyboard shortcuts (`1–4`, `F`, `M`, `Q/W/E`, `Esc`, `?`).

## ADR-029: Lobby Free Cam Shelter Preview & Free Cam Minimap/Teleport (2026-12-20)
- **Context:** Inspecting the map from the lobby (`Inspect Map [F]`) left `S1`, `S2`, and `S3` shelter campuses missing because `useGameStore.shelters` is `[]` until a room starts, and Free Cam lacked a minimap in lobby mode (and tracked the van instead of the Free Cam position/yaw in-shift).
- **Decision:**
  1. Added `PREVIEW_SHELTERS` fallback from `SHELTER_PLAZAS` in `ShelterCampuses.tsx` and `MiniMapRadar.tsx` so all 3 full shelter campuses (buildings, braziers, beacons, smoke, NPCs) and map dots render whenever room shelters aren't loaded yet.
  2. Mounted `<MiniMapRadar layout={layout} />` in lobby Free Cam (`HUD.tsx`), switched radar tracking in Free Cam to `liveSim.freeCamX/Z/Yaw` (`CAM · M` label, GPS route hidden), and wired clicking the `[M]` expanded map in Free Cam to teleport Free Cam (`Math.max(freeCamY, getTerrainHeight + 28)`) while keeping current yaw/pitch and auto-closing the map.
- **Consequences:** Complete, faithful map inspection from the lobby and seamless Free Cam navigation with zero backend changes.

## ADR-030: Winter-Relief Story, 4-Character Radio Dialogues & Procedural Dopamine Sound Engine (2026-12-20)
- **Context:** The game lacked narrative context explaining why people need warm clothes in winter, how shelters care for them, and how volunteers help. Audio was limited to bare oscillator SFX (`sfx.ts`) with no ambient music, reverb, wind, hearth warmth, or footsteps.
- **Decision:**
  1. Added `web/src/story/storyContent.ts` with 4 warm, grounded characters (**Asha** `H0`, **Rohan** `S1`, **Dr. Meera** `S2`, **Nani Kavita** `S3`), trigger-keyed dialogue pools (`shift_start`, `first_pack`, `first_claim`, `deliver_S1..S3`, repeat thank-yous, `cold_wave`, `walkin_full`, `reroute_done`, `streak_3`, `deliveries_6`, `halfway_shift`, `final_30s`), lobby story lines, and dynamic `getShiftEpilogue()`.
  2. Added `web/src/ui/RadioDialogue.tsx` matching ADR-028's flat `.hud-surface` design: bottom-left above minimap, geometric inline SVG speaker badges, typewriter reveal with character-voiced radio blips, priority preemption, countdown hairline, and click/`Enter` skip.
  3. Added `web/src/audio/soundEngine.ts` (100% procedural Web Audio API, zero external downloads) with `DynamicsCompressor`, procedural `2.6s` alpine convolution reverb, adaptive warm pad chords (`Fmaj7 → Am7 → Dm7 → Bbmaj7`), sparse pentatonic kalimba/celesta plucks, breathing winter wind, proximity-faded shelter hearth crackle, speed-reactive van hum, gait-synced snow footsteps, and streak-climbing major-9th delivery blooms.
  4. Turned `web/src/audio/sfx.ts` into a backwards-compatible facade, wired `audioMix` (`Master`/`Music`/`Ambience`/`SFX` persisted in `localStorage`) into a flat top-bar `Audio` popover in `HUD.tsx`, and added the optional `Why We Drive` lobby panel and Shift Summary epilogue.
- **Consequences:** Rich emotional storytelling and relaxing, dopamine-rewarding adaptive audio with zero backend/DynamoDB schema changes, zero external audio assets, zero `useFrame` allocations, and zero extra WebGL lights or draw calls.

## ADR-031: Unified 3D Model Viewer / Inspector, Menu Exit Shift & 5-Min Shift (2026-12-20)
- **Context:** Wanted an interactive in-app 3D turntable viewer matching the HTML reference prototypes (Van Inspector, Shelter S2 Diorama, Complete Building Atlas), an Exit Shift option inside the Menu popover, and a slightly longer 5-minute shift.
- **Decision:**
  1. Added `web/src/ui/ModelViewerModal.tsx` with an isolated R3F `<Canvas>` (unmounted when closed → zero live-game draw-call/memory overhead), `OrbitControls`, `Auto-Orbit`, 5 camera presets (`Hero`, `Front`, `Rear`, `Side`, `Top`), and 4 tabs reusing existing cached procedural builders/textures: **Van** (`DeliveryVan` Unit 04/02, doors, cargo `0–6`, beacon, flat tire), **Shelter** (new exported `ShelterDiorama` for `S1/S2/S3` + brazier fire toggle), **Buildings (18)** (`BUILDING_VARIANT_MAP` + `getBuildingAtlas()` with archetype filter and `←/→` keyboard cycling), and **Volunteer** (`VolunteerCourier` `Idle/Walk/Carry/Sprint` poses).
  2. Accessible from both Lobby (`View Models`) and in-game Menu (`Model Viewer`).
  3. Added inline-confirmed `Exit Shift` (`Confirm Exit` / `Cancel`) at the bottom of the Menu popover calling `resetToLobby()`.
  4. Extended shift duration from `180_000 ms` (3 min) to `300_000 ms` (5 min) across `backend/src/handlers/room.ts` and `web/src/api/client.ts` (moving `halfway_shift` radio dialogue to `2:25–2:45`).
- **Consequences:** Zero extra draw calls during gameplay, full prototype-style model inspection built directly inside the app, safe shift exit flow, and relaxed 5-minute pacing.

## ADR-032: Right-Side Supply & Dispatcher Operational Dashboards (2026-12-20)
- **Context:** In `1 Supply` and `3 Dispatcher` modes, only a slim bottom-center strip was shown while the right side of the screen stayed empty, making it harder to see live shelter demands, the ready queue, event triggers, and radio history at a glance.
- **Decision:**
  1. Added `web/src/ui/RoleDashboards.tsx` containing `<SupplyDashboard />` and `<DispatcherDashboard />` docked as crisp `320–340px` right-side rails (`right-4 top-14 bottom-[112px]`) using strictly the existing ADR-028 `.hud-surface` hairline aesthetic (clearing the top bar and bottom-right speedometer, auto-hidden in Free Cam, `[M]` Map, and Model Viewer).
  2. Supply rail exposes `Ready X/10` / `Blocked` / `Auto-Stock`, 3 color-coded `[Q]/[W]/[E]` Pack buttons, live scrollable Ready Dock Queue, and `S1–S3` Shelter Demand bars.
  3. Dispatcher rail exposes `Ready / Transit / Done` counts, `S1–S3` shelter status cards with 1-click `Pin` priority, `Walk-In Full (S2)` / `Cold Wave ×2` triggers, and a compact 6-entry `Radio Log` backed by `useGameStore.radioLog`.
  4. Shifted Role `1` (`Supply`) camera look-at slightly east (`NODES.H0.x + 18 → +42`) in `CameraRig.tsx` so `H0` sits balanced in the open left space beside the Supply rail.
- **Consequences:** Purposeful, zero-clutter operational dashboards for both desk roles without leaving the minimal diegetic UI system or affecting Volunteer driving space.

## ADR-033: Built-In Vite LAN Multiplayer Server, Competitive Race Scoreboard & Remote Couriers (2026-12-22)
- **Context:** Joining a friend's room code locally started a brand-new room because `web/src/api/client.ts` fell back to browser-only `localStorage`/`BroadcastChannel` when `VITE_API_URL` was unset, and `getRoomState()` silently created a new room when missing.
- **Decision:**
  1. Added `web/lanApiPlugin.ts` mounted at `/api/*` inside `vite.config.ts` (`server: { host: true, port: 5173 }`) matching the exact AWS Lambda route contract so one command (`npm run dev -- --host`) serves both the 3D frontend and an authoritative in-memory LAN game server (with atomic bundle claiming, rerouting, room feed events, and per-player scores).
  2. Updated `client.ts` to auto-route to `/api` in dev mode (AWS `VITE_API_URL` still takes precedence), throw `ROOM_NOT_FOUND` on `404` instead of creating a new room, and added `POST /rooms/:roomId/start`.
  3. Added Waiting Room Lobby (`status: 'lobby'`) with `?room=CODE` auto-fill, 1-click **Copy Invite Link**, joined player list with assigned colors, live **Room Race** scoreboard during active shifts (`players.length > 1`), and a **Winner 🏆 Podium** on Shift Summary.
  4. Added `PlayerNameTag.tsx` billboarded canvas sprites, remote on-foot `<VolunteerCourier />` rendering in `VehicleController.tsx` (`p.mode === 'onFoot'`), colored player dots + names on `MiniMapRadar.tsx`, and inline Lobby error toasts.
- **Consequences:** Seamless cross-device roommate LAN multiplayer with zero extra setup, real atomic conflict races, competitive + co-op scoring, and 100% API parity with the AWS Lambda backend.

## ADR-034: Dual-Rate 8 Hz Position Sync, H0 Claim Anti-Exploit & 8-Bundle Van (2026-12-23)
- **Context:** LAN playtesting uncovered three issues: (1) remote vans/couriers teleported/rubberbanded because `pollRoom()` sent positions only every `1.2s` with naive lerp and snapped yaw, (2) Volunteer HUD `Claim` buttons stayed clickable inside shelters allowing infinite auto-deliver scoring, and (3) `6`-bundle van capacity felt tight during competitive races.
- **Decision:**
  1. Added `POST /api/rooms/:roomId/pos` in `lanApiPlugin.ts` (`120 ms` / `~8 Hz` lightweight transform+velocity sync writing directly into `liveSim.remoteTargets` with zero React re-renders) while keeping full room-state `pollRoom()` at `1.0s`.
  2. Replaced naive remote lerp in `VehicleController.tsx` with velocity dead-reckoning prediction (`age <= 0.28s`), frame-rate-independent exponential interpolation (`1 - exp(-10 * dt)`), shortest-arc yaw blending, and snap-on-large-drift (`> 45 u`), all with zero `useFrame` allocations.
  3. Locked `claimBundle` to `H0` proximity on both client (`hudMetrics.nearH0 <= 72 u` hiding HUD buttons, store check `<= 96 u`) and server (`403 TOO_FAR_FROM_HUB` when `> 105 u`, exempting room-creation `isStarterLoad`).
  4. Increased `MAX_VAN_CARGO` from `6` to `8`, added upper-outer slots `[±0.38, 1.57, -1.86]` in `DeliveryVan.tsx`, and widened the HUD cargo bar to `grid-cols-8`.
- **Consequences:** Silky-smooth remote players across Wi-Fi/hotspot, closed shelter-camping exploit on both UI and server, and richer 8-crate delivery runs.

## ADR-035: Optional User Accounts, Mutual Friends & 1-Click Room Invites (2026-12-23)
- **Context:** Wanted simple persistent accounts for hostel/LAN players to add friends, see online/in-room status, and send 1-click room invites without typing room codes or needing external auth services.
- **Decision:**
  1. Added `web/lanSocialRoutes.ts` hooked into `web/lanApiPlugin.ts` using Node `crypto.scryptSync` (16-byte random salt per user + `timingSafeEqual`), session tokens persisted to gitignored `web/.frostline-social.json`, unique `username#1000..9999` Friend Tags, mutual friend requests (`accept`/`decline`/`remove`), `15s` Online/In-Room/Offline presence, and `90s` expiring room invites.
  2. Added `web/src/api/socialClient.ts` and `web/src/store/socialStore.ts` polling `/api/social/heartbeat` every `3s` while signed in (`Continue as Guest` always remains available).
  3. Built flat ADR-028 UI overlays: `AuthModal.tsx`, `FriendsDrawer.tsx`, and `InviteBanner.tsx`, wired into `HUD.tsx` (Lobby top-right, Waiting Lobby quick-invite buttons, and in-game top bar).
- **Consequences:** Full zero-dependency LAN social loop that survives server restarts and keeps guest play instant.

## ADR-036: 1:1 Port of LAN Multiplayer, H0 Lock & Social Auth to AWS Lambda + DynamoDB (2026-12-24)
- **Context:** The local Vite LAN plugin had features not yet mirrored in `backend/` (Waiting Lobby, `/start`, fast `/pos` sync w/ `vanX/vanZ/vanRotY/jumpY/jumpVy`, server-side `H0` lock, per-player race scores, and `/auth/*`, `/social/*`, `/friends/*`, `/invites/*`).
- **Decision:**
  1. Ported all room, gameplay, and social auth routes cleanly into `backend/src/handlers/` (`room.ts`, `gameplay.ts`, `social.ts`, `router.ts`) reusing the **existing single `FrostlineTable`** (zero CloudFormation redeploy needed!).
  2. Avoided `DeleteItem` IAM actions completely by using soft `status` flags (`closed`/`removed`/`dismissed`/`revoked`) and TTL (`30d` sessions, `90s` invites) so the existing Lambda execution role works out of the box.
  3. Updated `Authorization` in CORS headers (`backend/src/db/dynamo.ts`), enabled `syncPlayerPos` on live AWS inside `web/src/api/client.ts`, and rebuilt `backend/dist/frostline-lambda.zip`.
- **Consequences:** Exact 1:1 feature parity between local LAN play and AWS Lambda + DynamoDB + Amplify Hosting.
