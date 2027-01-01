# The Gallery Wall
An additive installation study in the existing In the Box Engine. No renderer or navigation change in the workbench. The existing library opens the first card in another tab to preserve the current workspace.

- Full-scale Cycles scene: 60 × 108 in, polished concrete, exposed brick, two localized ceiling spotlights, and a luminous rear panel. This is a concept, not a fabrication or lighting-performance specification.
- Browser gallery: three baked sightlines and a center-only backlight view; the gallery does not run the engine, and editing does not rerender the images.
- Editable engine project: 30 × 54 in (1:2), three zones, 5/7/5 poses, 0°/12°/−24° reveal axes, 45 mm nominal separation. Half scale keeps it within the engine's 2 m document limit. Real slit transport belongs to this project; the separate gallery images illustrate the visual design rather than simulating every individual ray through a built mask.
- `gallery-wall.html` is for showing. `gallery-wall-edit.html` is the engine entry; use Add to Projects to save variants separately. The first stock tile remains the gallery.
- To regenerate, use `python authoring/experiments/gallery-wall/art.py`, then `blender -b -t 6 --python authoring/experiments/gallery-wall/render.py`. Source textures and raw output use `/tmp/gallery-wall-plates`, or set `GALLERY_PLATES` and `GALLERY_OUTPUT`. Set `WALL_SAMPLES`/ `WALL_RES` for quality and `WALL_VIEWS` for targeted output. Pack images with `publish_images.py`. Do not copy a new renderer into the workbench bundle.

## Current entry and lighting
The pinned gallery-wall.html route opens the live 3D workbench directly, with the wall framed and its own backlight enabled. The archived pre-rendered images remain available as assets without starting or loading the old presentation screen. The lighter Gallery remains the normal studio. The Studio dropdown also offers Underground, which creates one masonry texture on demand and reuses existing stage lights. Front fill is a separate optional overhead fill that defaults to zero; none of these preview controls alter the optical plates or exports.
