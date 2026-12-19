---
name: game-system-architect
description: >-
  Use this skill when designing or modifying Frostline Dispatch gameplay systems,
  role balance, state machines, camera/control ergonomics, or procedural 3D low-poly
  assets to maintain 60 FPS WebGL performance.
---

# Game System Architect

Follow this blueprint whenever adding or tuning gameplay mechanics, controls, or 3D assets.

## 1. Core Loop & State Machine
- **States:** `LOBBY` -> `SHIFT_ACTIVE` (180s) -> `SHIFT_SUMMARY`.
- **Dynamic Events:**
  - `t = 45s` (or Demo Trigger): `WALKIN_FULL` flips an active shelter `full`, prompting an atomic `TransactWriteItems` reroute.
  - `t = 90s` (or Demo Trigger): `COLD_WAVE` intensifies snow, darkens `FogExp2`, triggers a critical red beacon, and enables **2x score** for 35 seconds.
- **3-Role Synergy (`1` / `2` / `3`):**
  - `1` **Supply Team:** `Q` (Blankets / Amber), `W` (Adult Jackets / Teal), `E` (Kids' Coats / Coral) packs bundles in `0.4s` onto the Ready Board.
  - `2` **Volunteer:** Claims a ready bundle (atomic DynamoDB conditional write), drives (`WASD` or Auto-Drive) to the target shelter, delivers.
  - `3` **Dispatcher:** Aerial orbit view, pins priority shelter, triggers reroutes/events.

## 2. 60 FPS Procedural Asset Rules
Read [threejs-60fps.md](./references/threejs-60fps.md) before writing or editing Three.js / R3F components.
- Never allocate vectors/matrices/colors or call React `setState` inside `useFrame`.
- Use `THREE.InstancedMesh` for trees, streetlamps, snow mounds, and stacked crates.
- Keep total draw calls `< 80` and `dpr={[1, 1.5]}`.
