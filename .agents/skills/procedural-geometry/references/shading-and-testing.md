# Shading, Voxel AO, Outlines & Headless Testing

## 1. World-Space Voxel Ambient Occlusion (`occlusion.ts`)

Because procedural solid meshes drop UVs to share one vertex-colored material, baked UV2 lightmaps aren't available. Instead, sample a lightweight 3D occupancy grid (`Uint8Array`) in the fragment shader:

- **Voxel Grid**: Allocate a `Uint8Array(nx * ny * nz)` at ~5 cm resolution (`scale = 20`).
- **Auto-Fill on Placement**: Inside `Workshop.part()`, rasterize each static bounding box (or local-space test for rotated boxes) into the `Uint8Array` (`255` = solid).
- **Shader Sampling**: Upload the `Uint8Array` as a `THREE.Data3DTexture` (linear filtering) and sample nearby offsets in `onBeforeCompile` to darken crevices, corners, and under-furniture floors.

## 2. Point-Light Range Culling (`limitPointLights`)

Interior scenes with many rooms often need dozens of `PointLight`s. Patch Three.js's `#include <lights_fragment_begin>` so fragments outside `pointLight.distance` or facing away (`dot(delta, geometryNormal) <= 0.0`) skip the full BRDF evaluation:

```ts
const localLights = T.ShaderChunk.lights_fragment_begin.replace(
  /getPointLightInfo\([\s\S]*?RE_Direct\([^;]+;/,
  `{
    vec3 delta = pointLight.position - geometryPosition;
    if (dot(delta, geometryNormal) > 0.0 &&
        (pointLight.distance <= 0.0 || dot(delta, delta) < pointLight.distance * pointLight.distance)) {
      $&
    }
  }`,
)
```

## 3. Stylized Outlines: Depth Contour + Inverted Hull

Combine two complementary outline techniques:
1. **Post-Process Depth Contour (`IllustratedView`)**:
   - Render the scene to a multisampled `WebGLRenderTarget` with a `DepthTexture`.
   - In a `FullScreenQuad` pass, compare 4-neighbor depth deltas (`(neighbor - d) / (1.0 - d)`) to draw silhouette and crease lines on the near side of edges, scaling smoothly with screen resolution.
2. **Inverted-Hull Toon Outlines (Characters & Props)**:
   - Use a 1D `DataTexture` (`RedFormat`, `LinearFilter`) as a stepped toon gradient ramp.
   - Render a second `BackSide` mesh whose vertex shader pushes vertices along `normalMatrix * normal` in clip space (`min(0.003, gl_Position.w * 0.0026)`) for consistent screen-space line thickness.

## 4. Headless Walkability & Clearance Testing

Because the layout (`Solid` tuples) and physics controller (`Motion`) have no DOM or WebGL dependency, you can test navigation in pure Node (`node --test`):

```ts
test('Archway connects rooms at walking speed', () => {
  const sim = new Motion({ x: 8.7, y: 0, z: -3.39 })
  for (let i = 0; i < 120; i++) {
    sim.step({ right: 0, forward: 1, yaw: 0, jump: false, sprint: false })
  }
  assert.ok(sim.position.z < -12.5)
})
```

Use this to verify every doorway, stair flight, furniture gap, and room boundary whenever you edit layout coordinates.
