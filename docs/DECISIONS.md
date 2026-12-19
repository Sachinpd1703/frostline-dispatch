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
