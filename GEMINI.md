# Frostline Dispatch — Workspace Rules

## Session Continuity & Decision Logging
- At the start of every task, read `docs/PLAN.md` and `docs/DECISIONS.md` to restore current phase, completed milestones, and architectural decisions.
- Whenever you complete a milestone or make an architectural/gameplay trade-off, update `docs/PLAN.md` and append a dated entry to `docs/DECISIONS.md`.

## 60 FPS WebGL / React Three Fiber Budget
- **Zero allocations in `useFrame`:** Never call `new THREE.Vector3()`, `new THREE.Matrix4()`, `new THREE.Color()`, or React `setState()` inside `useFrame`. Reuse module-level pre-allocated scratch objects.
- **Decoupled State:** Network polling (`1.2s`) and high-frequency vehicle motion write to Zustand (`useGameStore.getState()`), never passing live server snapshots down as React props to 3D meshes.
- **Draw Call Budget (< 80):** Use `THREE.InstancedMesh` for repeated props (trees, streetlamps, crates, snow mounds) and a single `THREE.Points` buffer for falling snow.
- **Lighting Budget:** Maximum 1 shadow-casting `DirectionalLight` (`1024x1024`). Never place real `PointLight`s on streetlamps; use emissive bulbs + fake radial ground glow decals.
- **Canvas Settings:** Clamp `dpr={[1, 1.5]}` and use `FogExp2` (`#091020`) with `far={140}`.

## Winter Hacks Hackathon Constraints
- Public GitHub repo with commit history spanning Dec 17–20, 2026.
- Real AWS integration: DynamoDB `ConditionExpression` (atomic bundle claim) + `TransactWriteItems` (atomic mid-route reroute) + Lambda + API Gateway HTTP API v2 + Amplify Hosting.
- Disclose AI tool usage in `README.md`.
