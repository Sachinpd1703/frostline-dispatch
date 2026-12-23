# Single-Source Layout & Physics Sync

Keeping collision geometry and visual geometry derived from one shared spec prevents invisible walls, misaligned doorways, and stairs that snag the camera.

## 1. The `Solid` Tuple Pattern

Represent static collidable boxes as a compact tuple:

```ts
export type Solid = [
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  kind: string,
]
```

- **Physics**: Loop over `layouts[room]` to spawn box colliders (`w/2, h/2, d/2` half-extents at `x, y, z`).
  - *Stair optimization*: Skip individual `tread` boxes in the physics world; instead generate a single continuous sloped `convexHull` prism under the stair noses so the first-person camera climbs smoothly without bouncing on every step.
  - *Floor optimization*: Replace tiled floor slabs with a single `HalfSpace` plane collider so lateral movement never snags on internal box seams.
- **Visuals**: Loop over the same `panels` / `solids` in `shell()` to generate painted walls, trim, and baseboards.

## 2. Dual-Leaf Walls (Independent Interior/Exterior Paint)

Interior rooms often need different paint on opposite sides of the same `0.16m` wall:

```ts
type WallPanel = {
  solid: Solid
  axis: 'x' | 'z'
  negative: string // color on -X or -Z face
  positive: string // color on +X or +Z face
}
```

Render two `0.08m`-thick slabs offset by `±0.04m` along `axis` with their respective `negative`/`positive` colors, and add ivory baseboards (`y = 0.068`) and crown molding (`y = 2.822`) on interior faces.

## 3. Extruded Arches & Doorways

For arched openings between rooms:
1. Build two `THREE.Shape` profiles in 2D:
   - **Spandrel corners**: Rectangle above `spring` height minus a semicircle (`absarc(0, 0, r, Math.PI, 0, true)`).
   - **Arch molding**: Concentric outer/inner `absarc` ring.
2. Extrude each with `THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false })` for each wall leaf, then place jamb pillars below `spring` height.

## 4. Playable Block Boundaries

Keep streetlimits in one exported object (`{ west, east, near, far, rear }`) used by:
- Invisible boundary colliders (`boundary`, `neighbors`).
- Movement soft-clamping near the street ends.
- Placement of horizon strips and distant scenery outside the playable bounds.
