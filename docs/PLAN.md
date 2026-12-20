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
- [ ] Verify 60 FPS in browser & test two-tab race condition
- [ ] Deploy backend to AWS & frontend to AWS Amplify Hosting
- [ ] Record <3-min YouTube demo, update `README.md`, submit before midnight IST
