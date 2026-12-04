# Found42 model sources

`working-objects.py` defines the nine tabletop mechanisms. `site-folio.py`
defines the wide folio, narrow leaf and section frame. Each file becomes a
self-contained 3D Agent Studio script by appending a small `build(kit)`
entry point. For example, the wide scene ends with:

```python
def build(kit):
    build_folio(kit, "folio")
```

For a tabletop study, call `build_object(kit, "workshops")`. Scene names
appear in `OBJECTS` in the source. For the portrait and section surfaces,
call `build_folio(kit, "leaf")` and `build_folio(kit, "chapter")`.

Use a square transparent brief at 840 × 840 for tabletop studies, a horizontal
transparent brief at 1344 × 756 for the folio and section, and a portrait
transparent brief at 800 × 1000 for the leaf. Draft at 24 fps and choose the
`png` extra if exporting the master. Frame one is the resting plate. Export
it as a transparent WebP to `public/assets/3d/` relative to this version.

Run the export script inside Blender against the Studio job's saved
`scene.blend` to keep the selected assembly, local materials and mechanisms:

```sh
blender -b /path/to/scene.blend --python-exit-code 1 \
  --python versions/current/artwork/export-object.py -- /path/to/study.glb
```

`lettering.py` converts Space Grotesk from the repository's installed
Fontsource dependency. Run with FontTools and brotli:

```sh
uv run --no-project --with fonttools --with brotli python \
  versions/current/artwork/lettering.py \
  node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2 \
  versions/current/public/assets/3d/space-grotesk-outline.json
```

The objects and scene designs are original. Space Grotesk is redistributed
under the [SIL Open Font License](SPACE-GROTESK-OFL.txt).

## Working press

The landscape and portrait press sources live in `foundry/`. Both open on
the three headline carriages. The Workflows key sends the same red-clipped
proof along its track to the reading station. The camera, the carriage, and
mechanical timing are authored together. Text faces and native action targets
share the keyed model nodes. Narrow browsers load the separately staged
portrait instrument.

Queue the scene in 3D Agent Studio with a four-second, 24 fps brief. Use
1344 × 756 for landscape and 1080 × 1920 for portrait. Render and inspect both
drafts. The first and final draft frames supply the two stills for each
orientation. Convert each to WebP for the browser's first paint.

Export the corresponding saved Blender scene, then pack the geometry while
retaining the action nodes, metadata, and the named camera animation:

```sh
blender -b /path/to/studio/scene.blend --python-exit-code 1 \
  --python versions/current/artwork/foundry/export-camera.py \
  -- /tmp/foundry-portrait.glb
npx --yes --package=gltfpack@1.3.0 gltfpack \
  -i /tmp/foundry-portrait.glb \
  -o versions/current/public/assets/3d/foundry-portrait.glb \
  -c -ce ext -kn -km -ke -vpf -vp 18
```

The same commands produce the landscape asset from the landscape scene.
Preserve the `opening-to-workflows` animation and `actionId` extras when
exporting. Their projected bounds register the modeled controls to the live
links. Use the built Pages preview for acceptance because the worker and
scene assets both use version-scoped URLs.
