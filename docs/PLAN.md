# Frostline Dispatch — Execution Plan

Deadline: **Sunday, Dec 20, 2026 at 23:59 IST**

## Phase 1: Workspace Setup & AWS Backend
- [x] Create `GEMINI.md`, `docs/PLAN.md`, `docs/DECISIONS.md`
- [x] Create `.agents/skills/game-system-architect/` and `.agents/skills/session-handoff/`
- [x] Initialize Git + `.gitignore`
- [x] Create `backend/` (DynamoDB single-table handlers, atomic `claimBundle` & `rerouteBundle`)
- [x] Create `infra/` (CloudFormation template for DynamoDB + HTTP API v2 + Lambdas)
- [x] Verify `backend` build & concurrency test script

## Phase 2: 1200×1200 Organic World & 60 FPS Asset Pipeline
- [x] Upgrade `backend/` & `client.ts` shelter coordinates to `S1 (-260,-320)`, `S2 (330,-90)`, `S3 (360,300)` + 6 starter dock bundles
- [x] Build seeded `worldGen.ts` (`WINTER-2026` PRNG, `CatmullRomCurve3` curved river, 3 bridges, ring road, 5 districts)
- [x] Build 60 FPS hybrid assets (`ModelLoader.tsx`, `EnvironmentProps.tsx`, `DistrictBuildings.tsx`) with `InstancedMesh` + radial glow decals
- [x] Build `LivingStreets.tsx` (AI traffic, pedestrians, chai stalls + steam, traffic lights, black ice, spikes, speed breakers, 3 Winter Chors)

## Phase 3: Driving ↔ On-Foot Loop, Hazards, Radar & HUD
- [x] Upgrade `VehicleController.tsx` (`28–32 u/s` driving, wobble/drop, flat tire + 3s repair, on-foot `[E]`, horn shockwave, Auto-Drive)
- [x] Upgrade `CameraRig.tsx` (`1` Dock, `2` Van/On-Foot Chase, `3` Zoomable/Orbitable Aerial Dispatcher)
- [x] Build `MiniMapRadar.tsx` (offscreen static map cache + 15Hz live overlay) & updated `HUD.tsx` + `sfx.ts`

## Phase 4: Verification, Polish & Deployment
- [x] Run `npm run build` on `backend/` and `web/`
- [x] Run concurrency test (`test-concurrency.mjs`)
- [x] Add Free Cam map inspector (`[4]` / `[F]`) + Cozy Alpine Night procedural map overhaul (textures, river, roads, bridges, 4 building archetypes, landmarks, 3-tier pines, birches, hills, aurora sky dome, tracking shadow camera)
- [x] Reference-accurate `A1–F6` map rebuild (synced `S1/S2/S3` in backend + client, auto-derived bridges, ~230 road-aligned buildings + OBB colliders, perpendicular arm streetlights, `H0` piers) + GTA rotating minimap, `[M]` full interactive map & 2D/3D Dijkstra GPS ribbon
- [x] Road network v2 (`2×2` baked `1024px` smooth road tiles, 6 highway exits w/ barricades, `C1` roundabout, off-road `S1/S2/S3` shelters, trimmed bridges, Lambert/shadow 60 FPS optimization pass)
- [x] Razor-sharp repeating procedural 3D roads + zero-flicker trimmed junctions + Full Drivable 3D Heightfield Terrain (carved river gorge, arched bridges, Pine Ridge overlook, stone foundation skirts, 2-ring alpine mountains, contact AO, van pitch/roll & slope gravity)
- [x] Clean road topology audit (`0` river clips, `0` `<45°` forks, `0` shelter overlaps), chord-flush junction pads, `C1` roundabout T-flares, stone bridge abutment collars, and cobble `S1/S2/S3` shelter courtyards
- [x] Detailed Frostline Dispatch Unit 04 delivery van (`DeliveryVan.tsx` + `vanTextures.ts`: merged geometries, open cargo bay w/ 6 tagged bundles, auto-opening rear doors, snow-chain wheels, spinning/steering/tilt, emissive beacon & dome glow, shared remote van variant)
- [x] Collection Point H0 Industrial Logistics Yard overhaul (`CollectionHubH0.tsx` + `hubTextures.ts`: off-road fenced compound, `H0_GATE` perimeter roads, Main Warehouse, raised Loading Dock w/ 3 color-coded staging pads, Dispatch Office live screen & beacon, Maintenance Bay `1.5s` quick repair, containers, sodium floodlights, Role `[1]` hero camera & minimap sync)
- [x] Expanded H0 Riverfront Campus (`~180×120 u`, flush `H0_GATE` driveway, Annex B, Container Terminal, gantry crane, forklift, parked fleet van, 2 working AI shuttle vans, 8 animated hi-vis workers) & Solo Auto-Fill restocking (`AUTO-STOCK`)
- [x] Stateful randomized H0 supply-flow NPCs (dock placers, Annex B carriers, yard inspectors), town-wide AI logistics vans (`TownLogisticsVans.tsx`), and unified strapped/labeled bundle textures across all in-world crates
- [x] Detailed & living Emergency Winter Shelter Campuses (`ShelterCampuses.tsx` + `shelterTextures.ts`, expanded `S3` diamond loop `32→44 u`, live delivered strapped crates in Drop-Off Bay, brazier/smoke/beacon, 12 stateful NPCs & minimap sync)
- [x] Expanded `S1` Pine Ridge Sanctuary Campus (`ShelterS1Expansion.tsx`, `114×86 u`: Dormitory, Soup Kitchen/Dining Hall, Medical Tent, Barn, 2nd Fire Pit Courtyard, Water Tower, Fuel Tank, 6 extra stateful NPCs & minimap sync)
- [x] All 497 town buildings upgraded to 18 4-sided variants (`buildingAtlas.ts` `1024×1024` `4×4` PBR atlas + `townBuildingPrototypes.ts` + `DistrictBuildings.tsx` net `22` draw calls), split `residential` archetype, world-baked fenced Residential gardens, Civic Square plaza borders, upgraded `C1` Clock Tower plaza courtyard & `MiniMapRadar.tsx` tints
- [x] Minimal diegetic UI redesign (`index.css`, `HUD.tsx`, `MiniMapRadar.tsx` — removed glassmorphic capsule floods, consolidated top bar into inline timer/score + underline tabs + `Menu` popover, unified single-line role/Free Cam toolbars, bare typographic speedometer/cargo, borderless radar, and flat hairline modals)
- [x] Winter-relief story, 4-character Radio Dialogue system (`storyContent.ts`, `RadioDialogue.tsx`), and 100% procedural Web Audio relaxing/dopamine soundscape (`soundEngine.ts`, `sfx.ts` facade, `Audio` mixer popover, streak chimes, snow footsteps, hearth crackle)
- [x] Unified 3D Model Viewer / Inspector (`ModelViewerModal.tsx` — Van, Shelter S1–S3 diorama, all 18 Town Buildings, Volunteer Courier) + Menu `Exit Shift` w/ inline confirmation + 5-minute shift duration
- [x] Right-side flat operational dashboards for `1 Supply` (`SupplyDashboard`) & `3 Dispatcher` (`DispatcherDashboard`) matching ADR-028 `.hud-surface` style + balanced `Role 1` camera framing
- [x] Built-in Vite LAN Multiplayer API server (`lanApiPlugin.ts`), real room-join validation (`404 ROOM_NOT_FOUND`), `?room=CODE` invite links, Waiting Lobby, Co-op + Competitive Room Race Scoreboard, Winner podium, floating player name tags, remote on-foot couriers, & colored minimap/full-map player dots
- [x] Dual-rate `~8 Hz` LAN position sync w/ dead-reckoning prediction & shortest-arc yaw interpolation, client+server `H0` proximity lock (`403 TOO_FAR_FROM_HUB`), and `6 → 8` van cargo capacity
- [x] Persistent remote parked vans + `1:1` courier scale + live remote walk/sprint/jump gait animations
- [x] Optional User Accounts (`scrypt` hashed passwords + unique Friend Tag), persistent JSON store (`web/.frostline-social.json`), Mutual Friends list w/ live presence, and 1-click Room Invites (`AuthModal`, `FriendsDrawer`, `InviteBanner`)
- [ ] Verify 60 FPS in browser & test two-tab race condition
- [ ] Deploy backend to AWS & frontend to AWS Amplify Hosting
- [ ] Record <3-min YouTube demo, update `README.md`, submit before midnight IST
