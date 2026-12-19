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
- [ ] Verify 60 FPS in browser & test two-tab race condition
- [ ] Deploy backend to AWS & frontend to AWS Amplify Hosting
- [ ] Record <3-min YouTube demo, update `README.md`, submit before midnight IST
