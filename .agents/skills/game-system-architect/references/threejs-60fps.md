# Three.js / React Three Fiber 60 FPS Patterns

1. **Pre-allocate Scratch Objects Outside Components:**
   ```ts
   const _vec = new THREE.Vector3();
   const _dummy = new THREE.Object3D();
   ```
2. **Read Zustand Imperatively in `useFrame`:**
   ```ts
   useFrame((_, delta) => {
     const dt = Math.min(delta, 0.05);
     const state = useGameStore.getState();
     // mutate mesh.current.position directly
   });
   ```
3. **Fake Streetlamp Glow (Zero PointLights):**
   - Use an emissive `MeshBasicMaterial` bulb + a flat `CircleGeometry` on `y = 0.02` with radial alpha or low-opacity additive `MeshBasicMaterial`.
4. **InstancedMesh Static Setup:**
   - Populate `instanceMatrix` once in `useLayoutEffect`, call `mesh.instanceMatrix.needsUpdate = true`, and set `frustumCulled={false}` only if instances span the whole map.
5. **Particle Snow (`THREE.Points`):**
   - Update `position` `Float32Array` in-place inside `useFrame` and set `posAttr.needsUpdate = true`.
