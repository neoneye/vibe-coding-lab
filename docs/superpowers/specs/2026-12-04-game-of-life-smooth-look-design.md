# 3D Game of Life: smooth looks (Cells and Fluid), design (short)

Date: 2026-12-04
Directory: `game-of-life/` (one `index.html`; tests in its `shared-code` block, run by `test.mjs`).

## Intent and why

The owner wants the graphics smoothed out. Today every living cell is a separate, shrunken, flat-shaded polyhedron with a plain diffuse shader, so the world shows sharp edges and gaps. The owner wants:
- **various smoothness parameters**
- the look of the **ferrofluid in `magnetism/`**: glossy near-black liquid with sharp studio reflections

## Goals, non-goals, anti-goals

**Goals:**
- A **Look** switch:
  - **Cells:** one shape per cell, with gap and roundness controls.
  - **Fluid:** the living cells melt into one continuous surface.
- The ferrofluid material and lighting, usable in both looks.
- The existing colourings (by position, by state) still available.

**Non-goals:**
- Fluid physics or spikes: the surface follows the cells, it doesn't simulate a liquid.
- Changes to the simulation, rules or sound.

**Anti-goals:**
- Auto-rotate turning on by itself (pre-existing setting, untouched).
- A frame rate that collapses at the default 32³ grid.
- Fluid that hides the pattern so completely that still lifes, oscillators and chaos can no longer be told apart.

## Approaches (the owner picked 3)

1. **Fluid only.** A metaball iso-surface of the living cells. Smoothest result, but individual cells are lost.
2. **Rounded cells only.** The polyhedra are subdivided and pushed toward spheres, with a gap that can close to zero. Cells stay readable, but seams remain.
3. **Both behind a Look switch (chosen).** The owner can compare, and the sliders run from separate sharp cells to a fully melted surface.

## How it is built

**Material and lights** (copied from `magnetism/` ferrofluid):
- `MeshPhysicalMaterial`:
  - `roughness` is the Roughness slider, default 0.12, range 0.02–0.6
  - clearcoat 1, clearcoatRoughness 0.06, metalness 0, envMapIntensity 1.5
- `scene.environment` is `RoomEnvironment` through a PMREM, blur 0.04.
- One directional light, intensity 1.6.
- ACES filmic tone mapping, exposure 1.1.
- A new colour choice, **ferrofluid** (`0x050506`), joins *by position* and *by state*. Ferrofluid is the default.

**Cells:**
- The instanced polyhedra keep their per-instance `aCell` buffer, injected into the physical material with `onBeforeCompile`. The cell colour (position, state, fading) moves into the material's vertex colour.
- **Gap** (0–30%, default 16%, which is today's shrink of 0.84) scales each shape about its centroid.
- **Roundness** (0–100%, default 0) subdivides each face twice and blends every vertex from the flat face toward a sphere around the centroid. Above 0, the normals are smooth.

**Fluid:**
- Each visible living cell adds a Gaussian `exp(−r²/2σ²)` at its centroid into a 3D field. Dying states in many-state rules add a fading weight.
- The field is padded so the surface is closed at the box walls.
- three.js's `MarchingCubes` addon extracts the iso-surface, with gradient normals and per-field-point colours.
- The sliders:
  - **Smoothness** is σ, in voxels: how far cells reach to merge.
  - **Blob size** is the radius of a lone cell's blob. It sets the iso level to `exp(−b²/2σ²)`.
  - **Detail** is field samples per voxel, capped so the field stays at or below 128³.
- The surface is rebuilt at most once per animation frame, as the cells are today.
- Slicing works in both looks.

**Defaults:** Look Cells, Colour by position, Backdrop slate (the owner's choice after trying it, 2026-12-04; `?look=fluid` opens the Fluid look). Tuned by eye at 32³ on the default A15 lattice: Blob size 1.0, Smoothness 1.0, Detail 2, Roughness 0.12; Cells look Gap 16%, Roundness 0.

## As built (builder's calls)

- **Extraction:** marching tetrahedra (six Kuhn tetrahedra per cube, shared-vertex cache, gradient normals) instead of the `MarchingCubes` addon, so the mesh is closed and indexed and the build is tested in Node.
- **Fluid shows alive cells plus a 3-generation fading trail**, not every dying state: in 16-state rules the dying cells outnumbered the living about 4 to 1 and turned the box into one black block.
- **Backdrop** (light, slate, dark), first default light like the magnetism/ dish (the owner then picked slate): on the old near-black background the black fluid had no silhouette.
- **Detail 1 is visibly lumpy**, so the default stays 2. The field is capped at 125 samples per axis, so Detail adapts by itself at 64³.
- **Measured** (Chromium, this Mac): a fluid rebuild takes about 15–40 ms at 32³ and about 67 ms at 64³ (316k triangles), against 2 ms per simulation step.

## Testing

**Node:**
- the field splat: a lone cell's iso-surface radius equals Blob size
- the splat is symmetric about the cell
- the padding is zero
- the weights scale the field
- the rounded geometry: roundness 0 keeps the flat shape; roundness 1 puts every vertex at the sphere radius
- the gap scales about the centroid

**Browser:**
- Both looks render on all four lattices.
- Slicing works in both looks.
- The time per frame at 32³ and 64³ is measured and reported.
- A side-by-side screenshot with the ferrofluid.
- No console errors.
- Checked in Firefox if a window is available.

## Left to the builder

- The default slider values.
- Whether Detail adapts at large grids.
- Panel placement: a "Look" group near Colour.
