# Shared workspace: Animate and Frame Stack

Frame Stack is now a view inside the existing workbench instead of a modal.
The project header, workflow tabs, save and project controls stay accessible.
Animate and Frame Stack share their neutral canvas, control states, semantic
accents, and frame thumbnail styles. Cyan is selection, pink is the next art
action, and amber is an optical fit warning. The original app logo stays as-is.

- **Exploded** shows the assembled artwork, front/rear and frame strips. **Height
  map** estimates whole-project capacity. The same selected zone follows you
  between modes. View options holds the layer toggles, orbit reset, face-on and
  selected-only controls.
- Pick a zone by name or on the mini-map. **Edit zone** goes to that zone in
  Animate. **Add frames** opens Draw/Import/Generate directly when it has no art.
  **Walk around** enters Experience. Back and Escape return to the previous mode.
- Regular slit-spacing edits still update the height map. Halftone dimensions
  remain tied to their exact cut geometry and are edited in Line Halftone.
- Animate's combined Preview now waits for the front and rear raster canvases.
  Fabrication, calibration, saved projects and optical formulas are unchanged.

QA in desktop Chrome: 34-zone halftone, switch Exploded/Height map, jump back to
the selected zone, open combined preview. At 390 CSS px: workbench controls,
artwork, zone picker, and bottom actions remain visible; Add frames opens the
Draw/Import/Generate choices for the same zone. This is responsive browser QA,
not testing on an Android handset.

Branch: perf/engine-fast. No production deployment.
