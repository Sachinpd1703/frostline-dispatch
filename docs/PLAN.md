# Frostline Dispatch — Execution Plan

Deadline: **Sunday, Dec 20, 2026 at 23:59 IST**

## Phase 1: Workspace Setup & AWS Backend
- [x] Create `GEMINI.md`, `docs/PLAN.md`, `docs/DECISIONS.md`
- [x] Create `.agents/skills/game-system-architect/` and `.agents/skills/session-handoff/`
- [ ] Initialize Git + `.gitignore`
- [x] Create `backend/` (DynamoDB single-table handlers, atomic `claimBundle` & `rerouteBundle`)
- [x] Create `infra/` (CloudFormation template for DynamoDB + HTTP API v2 + Lambdas)
- [x] Verify `backend` build & concurrency test script

## Phase 2: Vite + R3F Frontend & 60 FPS 3D Town
- [x] Scaffold `web/` (Vite + React + TypeScript + R3F + Drei + Zustand + Tailwind)
- [x] Build `WinterTown.tsx` (1 Hub, 3 Shelters, road grid, instanced trees/lamps/crates, `Points` snow, festive tree)
- [x] Build `CameraRig.tsx` (`1` Supply Dock, `2` Van Chase, `3` Aerial Orbit + Shift-End Orbit)
- [x] Build `VehicleController.tsx` (`WASD`/Arrows + AABB bounds + 1-click Waypoint Auto-Drive + multiplayer lerp)

## Phase 3: Gameplay Loop, Events & HUD
- [x] Wire Zustand store + `ApiClient` (live AWS API + local `BroadcastChannel` mock fallback)
- [x] Implement HUD (`3:00` timer, role switcher, `Q/W/E` quick-pack, Auto-Drive, Demo Trigger bar, toasts)
- [x] Implement `WALKIN_FULL` atomic reroute modal & `COLD_WAVE` 2x bonus surge
- [x] Implement Shift Summary + Leaderboard + procedural Web Audio SFX

## Phase 4: Verification, Polish & Deployment
- [x] Run `npm run build` on `backend/` and `web/`
- [x] Run concurrency test (`test-concurrency.mjs`)
- [ ] Verify 60 FPS in browser & test two-tab race condition
- [ ] Deploy backend to AWS & frontend to AWS Amplify Hosting
- [ ] Record <3-min YouTube demo, update `README.md`, submit before midnight IST
