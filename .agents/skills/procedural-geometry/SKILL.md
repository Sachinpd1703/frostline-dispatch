---
name: procedural-geometry
description: >-
  Guide and architectural blueprint for building 3D environments, architecture,
  roads, props, and foliage using code-driven procedural and parametric geometry
  in Three.js (zero external 3D building models). Use when creating or refactoring
  procedural worlds, low-draw-call batched scenes, parametric rooms/streets, or
  stylized vertex-colored 3D environments.
---

# Procedural & Parametric Geometry (Three.js)

Build entire 3D buildings, interiors, streets, and landscapes directly in TypeScript/Three.js without external `.glb` architecture models—keeping bundle sizes small, physics 1:1 with visuals, and draw calls low.

---

## Core Architecture

1. **Single-Source Layout Specs (`layout.ts` / `plan.ts`)**
   - Define walls, floors, stairs, doors, and furniture as plain numeric data tuples (`[x, y, z, w, h, d, kind]`) and parametric descriptors (arches, wall-side colors, street limits).
   - Feed the **same data** to both the visual geometry builder and the physics engine (e.g., Rapier3D / Cannon / AABB collision).
   - See [Layout & Physics Reference](./references/layout-and-physics.md).

2. **Spatial-Batched Geometry Builder (`Workshop` Pattern)**
   - Provide ergonomic primitives: `box`, `cylinder`, `oval`, `wire` (tubes/cables), `decal`, `part`, and `moving`.
   - Bake flat/per-part colors into **vertex colors** (`color` attribute) and drop UVs on solid parts so hundreds of differently colored pieces merge into a single `Mesh` with **one** material.
   - Partition static geometry into a **spatial grid** (e.g. `4×4` indoors, `12×12` outdoors, `'shell'` for oversized walls/roofs) and merge each cell via `mergeGeometries` so frustum culling skips off-screen rooms.
   - Isolate hinged/sliding objects (`moving()`) into separate recentered meshes so they animate cleanly.
   - See [Workshop Pattern Reference](./references/workshop-pattern.md).

3. **Procedural Canvas Textures & 2D Horizon Strips**
   - Generate surface detail (concrete stains, grass meadows, wood grain, sidewalk decals, contact shadows) at load time on an offscreen `<canvas>` wrapped in `THREE.CanvasTexture`.
   - For distant neighborhoods/skylines beyond the playable boundary, paint 2D canvas-textured strips (`horizon`) instead of modeling hundreds of distant buildings.
   - See [Textures & Foliage Reference](./references/textures-and-foliage.md).

4. **Instanced Foliage & Shader Wind**
   - Batch repeating organic shapes (tree crowns, hedges, bushes) into spatially grouped `THREE.InstancedMesh` clusters.
   - Inject lightweight vertex wind-sway and baked top-to-bottom color ramps via `material.onBeforeCompile`.
   - See [Textures & Foliage Reference](./references/textures-and-foliage.md).

5. **Stylized Ink Outlines, Voxel AO & Light Culling**
   - Accumulate sharp edge segments (`EdgesGeometry`) into a batched `THREE.LineSegments` overlay, plus optional depth-buffer contour post-processing (`inkEdge`) and inverted-hull toon outlines.
   - Sample static bounding boxes into a 5 cm 3D voxel `Data3DTexture` for UV-free ambient occlusion, and cull out-of-range point lights in `lights_fragment_begin`.
   - See [Shading & Testing Reference](./references/shading-and-testing.md).

---

## Step-by-Step Workflow for a New Scene

1. **Define World Bounds & Layout Data**
   - Pick a consistent coordinate scale (`1 unit = 1 meter`, `Y` up).
   - Author room dimensions, wall panels (with `negative` / `positive` face colors), doorways/arches, and street/lot limits in pure data modules.
2. **Instantiate the `Workshop` Builder**
   - Accumulate static structural shells, trim, and props into spatial cells.
   - Use `moving(solid, build)` for doors, drawers, or interactive panels that rotate/slide.
   - Call `finish()` / `flush()` once all static builders have run to merge each cell and add the batched meshes and ink `LineSegments` to the `Scene`.
3. **Layer Ground, Roads & Decals**
   - Build roads and sidewalks from overlapping slabs (tucking asphalt edges slightly under curbs to avoid z-fighting).
   - Paint large ground planes (lawns, driveways, concrete floors) with deterministic pseudo-random `CanvasTexture`s and soft contact-shadow gradients under walls/planters.
4. **Add Distant Backdrop**
   - Place `InstancedMesh` foliage clusters around lots, then frame the playable block with 2D painted skyline/ridge strips.
5. **Verify Collisions & Bounds**
   - Write headless `node --test` unit tests directly against the layout tuples and physics controller to assert walkability, doorway clearance, and non-overlapping furniture before even booting WebGL (see [Shading & Testing Reference](./references/shading-and-testing.md)).
