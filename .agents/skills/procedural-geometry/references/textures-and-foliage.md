# Procedural Canvas Textures, Roads & Instanced Foliage

## 1. Procedural `CanvasTexture` Helper

Use HTML5 2D Canvas to synthesize floor slabs, concrete stains, grass meadows, and contact shadows deterministically at startup—zero image-asset downloads.

```ts
import * as T from 'three'

export function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}
```

### Techniques
- **Deterministic PRNG**: Pass a seeded PRNG (e.g. mulberry32) instead of `Math.random()` so textures and scatter look identical across runs and tests.
- **Concrete & Asphalt**: Base fill -> thousands of tiny 1–4px speckles -> organic radial stains/puddles (`createRadialGradient`) along wall corners.
- **Contact Shadows**: Paint soft dark radial gradients directly onto ground/floor decals beneath planters, cars, and recessed exterior corners to ground objects without expensive real-time shadow maps everywhere.
- **Decals**: Place a thin `PlaneGeometry` (`y = 0.002` to `0.012`) with `polygonOffset` or slight vertical separation above the base ground slab.

## 2. Parametric Roads & Sidewalks

Avoid z-fighting and UV stretching on long streets by layering slabs cleanly:
1. **Asphalt**: Wide slab centered on the street (`y = -0.051`, `h = 0.1`), extending slightly *under* the curb slabs.
2. **Sidewalks**: Two flanking slabs (`y = -0.038`, `h = 0.07`) raised slightly above the asphalt.
3. **Expansion Joints & Curbs**: Loop along the street axis every `2m` with thin `0.02m` dark joint strips (`ink = false`) and a continuous curb trim bar.
4. **2D Horizon Strips**: Beyond the playable street limits, place vertical `PlaneGeometry` billboards/strips painted with simplified 2D house silhouettes, trees, and ridgelines—leaving a central gap aligned with the road so the street appears to continue into the horizon.

## 3. Instanced Foliage with Vertex Wind

For trees, hedges, and bushes:
1. Build **one** deformed unit `SphereGeometry` with organic vertex bulges (`sin`/`cos` displacement) and a baked top-to-bottom vertex color gradient.
2. Paint a small `512×256` dappled leaf `CanvasTexture`.
3. Group leaf instances into spatial `12×12` chunks (`THREE.InstancedMesh`) so off-screen trees are frustum-culled as a chunk.
4. Inject subtle wind sway via `material.onBeforeCompile`:

```ts
const wind = { value: 0 }
material.onBeforeCompile = (shader) => {
  shader.uniforms.wind = wind
  shader.vertexShader =
    'uniform float wind;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 anchor = instanceMatrix[3].xyz;
       transformed.x += 0.027 * (position.y + 1.0) * sin(wind * 1.36 + anchor.x * 0.83 + anchor.z * 0.47);`,
    )
}
```
