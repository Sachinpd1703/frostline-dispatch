# Workshop Pattern: Spatial Batching & Primitives

The `Workshop` builder turns thousands of small parametric calls (`box`, `cylinder`, `oval`, `wire`) into a handful of draw calls while preserving frustum culling and interactive sub-meshes.

## 1. Core Data Flow

```ts
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function workshop(scene: T.Scene) {
  const cells = new Map<string, T.BufferGeometry[]>()
  const edges: number[] = []
  const center = new T.Vector3()
  const span = new T.Vector3()
  let panel: T.BufferGeometry[] | undefined

  function part(geometry: T.BufferGeometry, color: string, matrix: T.Matrix4) {
    const g = geometry.clone()
    g.applyMatrix4(matrix)
    g.computeBoundingBox()

    // Bake solid color into vertex attributes so all colors share 1 material
    const n = g.getAttribute('position').count
    const rgb = new T.Color(color)
    const colors = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) rgb.toArray(colors, 3 * i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.deleteAttribute('uv')
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i))

    if (panel) {
      panel.push(g)
      return
    }

    // Spatial grid key: small cells indoors, larger outdoors, 'shell' for huge slabs
    const bounds = g.boundingBox!
    bounds.getCenter(center)
    bounds.getSize(span)
    const size = center.x < -4 || center.x > 27 ? 12 : 4
    const key =
      Math.max(span.x, span.z) > size
        ? 'shell'
        : `${size}/${Math.floor(center.x / size)}/${Math.floor(center.z / size)}`

    let list = cells.get(key)
    if (!list) cells.set(key, (list = []))
    list.push(g)
  }

  return { part, /* box, cylinder, oval, wire, moving, flush */ }
}
```

## 2. Ergonomic Primitives

- **`box(x, y, z, w, h, d, color, roll = 0, pitch = 0, ink = true)`**:
  Builds a unit `BoxGeometry` transformed by `Matrix4.makeRotationFromEuler(...).scale(w, h, d).setPosition(x, y, z)`.
  - Optionally pushes `EdgesGeometry` line segments into `edges` for architectural/furniture outlines (skipping tiny trims `< 0.03m` to avoid visual noise).
- **`cylinder(x, y, z, radiusTop, height, color, radiusBottom = radiusTop, axis = 'y')`**:
  Rotates onto `'x'` or `'z'` when needed (e.g., pipes, hoops, horizontal rods).
- **`oval(x, y, z, rx, ry, rz, color)`**:
  Non-uniformly scaled `SphereGeometry` for cushions, foliage puffs, lampshades, or rounded props.
- **`wire(points, radius, color)`**:
  `TubeGeometry(new CatmullRomCurve3(points), ...)` for cables, hoses, railings, and basketball nets.

## 3. Interactive / Hinged Sub-Meshes (`moving`)

When a door, cabinet, or slider needs to rotate or translate at runtime:
1. Author its parts in world/room coordinates inside `moving(solid, () => { ... })`.
2. Capture its geometries in `panel = []` instead of `cells`.
3. Merge `panel`, translate by `(-pivotX, 0, -pivotZ)` so the mesh origin sits on its hinge/slide axis, and set `mesh.position.set(pivotX, 0, pivotZ)`.
4. Attach any `edges` slice created during `build()` as a child `LineSegments` with the same `(-pivotX, 0, -pivotZ)` offset so outlines move with the door.

## 4. Flushing the Scene

At the end of scene construction, iterate `cells`:
- `mergeGeometries(geometries, false)` per cell.
- Create one `THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true }))`.
- Dispose intermediate unmerged geometries.
- Add one batched `THREE.LineSegments` for all static `edges`.
