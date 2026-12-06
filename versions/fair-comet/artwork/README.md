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

`lettering.py` converts the same Chivo Latin variable font that Fair Comet
uses in its CSS. The file comes from `@fontsource-variable/chivo@5.3.0`.
Run with FontTools and brotli:

```sh
uv run --no-project --with fonttools --with brotli python \
  versions/fair-comet/artwork/lettering.py \
  node_modules/@fontsource-variable/chivo/files/chivo-latin-wght-normal.woff2 \
  versions/fair-comet/public/assets/3d/chivo-outline.json
```

The objects and scene designs are original. Chivo is redistributed under the
[SIL Open Font License](../public/assets/chivo-OFL.txt).

## Working press

The factory source lives in `foundry/factory.py`. Both orientations open
on the strike bay. The Workflows lever sends the red case through an arch
to the assembly table. Free Resources continues to dispatch. The three
rooms share the same floor, rails and carrier. Headings, page keys, service
tabs and drawer labels are beveled meshes. The same native links provide
focus and real destinations.

Queue a six-second, 24 fps Studio brief. Use 1440 × 810 for landscape and
1080 × 1920 for portrait. The source selects a camera layout and cabinet
proportions from the brief's orientation. Inspect the opening, assembly
and dispatch poses in the draft. Convert the corresponding stills to WebP
for the frames that can precede the live worker canvas.

Export each saved Blender scene, then pack the geometry while retaining the
action nodes, metadata and the named camera animation:

```sh
blender -b /path/to/studio/scene.blend --python-exit-code 1 \
  --python versions/current/artwork/foundry/export-camera.py \
  -- /tmp/foundry-portrait.glb
npx --yes --package=gltfpack@1.3.0 gltfpack \
  -i /tmp/foundry-portrait.glb \
  -o versions/current/public/assets/3d/foundry-portrait.glb \
  -c -ce ext -kn -km -ke -vpf -vp 18
```

Use the same commands for landscape. Keep the named Blender clip and
`actionId` extras. Their projected bounds register physical controls to
their links. Verify the build with the static Pages preview because the
worker and scene assets use version-scoped URLs.

The Services workshop also uses `foundry/factory.py`. Use a brief titled
**Services landscape** or **Services portrait** to select the separate
Services composition. About and Blog use `foundry/editorial.py`. The
three industry stops use `foundry/industries.py`. These sources export
through the same camera script. Update each portrait or landscape still
alongside its scene when camera or control geometry changes.

## Factory illumination

Append `foundry/lighting.py` to `foundry/factory.py` for the lit Studio
brief. The second entry point dresses the space around the original
factory and assigns distinct finishes to the metal and the lettering.
The Services workshop continues to use the factory script on its own.

Bake the saved Studio scene from Blender's background process. Keep the
second UV channel in the optimized GLB. The browser reads the packed
linear illumination atlas separately from the geometry.

```sh
cat versions/current/artwork/foundry/factory.py \
  versions/current/artwork/foundry/lighting.py > /tmp/found42-lit-factory.py
blender -b /path/to/scene.blend --python-exit-code 1 \
  --python versions/current/artwork/foundry/bake-illumination.py -- /tmp/found42-light
```

Export `foundry-web-light.blend` with `export-camera.py`. Add `-kv` to
the gltfpack command above to retain the light coordinates. Convert the
1024 × 1024 linear RGB data to lossless WebP. The existing portrait and
landscape atlas normalization rounds to 7.9. Keep that scale in sync
with the shader if the light rig changes.

## Workshop, briefing, consultation and departure

`foundry/service-floor.py` builds the three working bays with their own
rails, shutters, training benches, approval mechanisms and controls.
`foundry/briefing.py` builds the opening brief and participant record.
`foundry/consultation.py` builds the inquiry ledger and meeting key.
`foundry/departure.py` builds the exit drawers for the site's contact,
company and legal destinations. Each source uses the Studio brief to
select separate portrait or landscape blocking.

Export these scenes with `foundry/export-camera.py`. Pack them with
Meshopt compressed attributes (`-cc -ce ext -kn -km -ke -vpi -vp 16`).
Workshop Floor also has an orientation-specific illumination atlas, so
keep the second UV set in its source scene. Briefing and consultation text registers
use the `lettering`, `lineWidth`, `columnHeight` and `typeSize` extras
to cast text from the underlying page. Authored `actionId` and
`hitSurface` extras align the link targets to the modeled keys.

The directory is procedural geometry in the camera's scene. Inspect
the closed latch, moving drawers and final key locations in both
orientations. The worker sends the rendered frame with its projected
coordinates. The browser presents the image before applying the
corresponding action targets.

## Audience workbench and reading rooms

`foundry/audience-workbench.py` authors the three inspection cradles. The
scroll position drives their keyframes as the reader enters the audience
stories. `foundry/archive-machine.py` supplies the carriage and gearing
above the route's reading corridor. The browser casts the actual route copy
and projects the directory controls in the same room as each mechanism.

Use a horizontal, four-second Studio brief at 24 fps. Inspect the three
probe poses, then pack the saved animation for the browser. These
mechanisms do not use the Blender camera in the live room.

```sh
blender -b /path/to/studio/scene.blend --python-exit-code 1 \
  --python versions/current/artwork/foundry/export-camera.py \
  -- /tmp/audience-workbench.glb
npx --yes --package=gltfpack@1.3.0 gltfpack \
  -i /tmp/audience-workbench.glb \
  -o versions/current/public/assets/3d/audience-workbench.glb \
  -c -ce ext -kn -km -ke -vpf -vp 18
```

Use the same export and pack steps for `archive-machine.glb`.

## Company register, testimonial carrier, and resource dispatch

Use the same Studio export and packing steps for the mechanisms authored in
`foundry/company-register.py`, `foundry/testimonial-carousel.py`, and
`foundry/dispatch-rack.py`. Preserve node names during packing. The testimonial
carrier seats one of the five quotes on each stop. The company register uses
the current company marks and names on its 3D plates. The dispatch rack is used
at the entrance to the resource library and the service catalog.

The published type assets use Chivo outlines. Generate `chivo-reading.json`
with the optional `500` weight argument to `lettering.py`. The company artwork
uses separate geometry and color sampling, so sampling the height field leaves
the original marks legible.
