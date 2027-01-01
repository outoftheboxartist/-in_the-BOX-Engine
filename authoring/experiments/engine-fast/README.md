# Engine speed branch

Based on the live v87 source at `9ecb408fd0b94f31155e3ce27b25b08bfa742fb7`. Not deployed.

- Move four embedded demo projects and an optional wave calibration into demand-loaded modules. Image bytes, project names, routes and embedded data URLs are preserved, so demo JSON remains portable.
- Reuse the exact SVG-to-print zone geometry until its SVG or affine placement changes. Two entries maximum; print output does not use simplified polygons.
- Frame Stack reuses pose canvases and recent strip overlays; pointer updates batch at the display's paint rate. Canvas and print outputs keep their existing resolution.
- The inspector reports how many zones have more assigned frames than estimated fit and jumps to each without hiding the rest of the artwork.

Initial engine entry (bytes; raw / gzip level 6 / Brotli quality 5):
- v87: 9,756,562 / 6,579,749 / 4,705,497
- branch: 2,145,932 / 891,919 / 851,039

This measures the initial script, not end-to-end latency or device FPS. A demo still transfers its own media when opened. Test with `node --test authoring/experiments/engine-fast/fast-path.test.mjs` in the complete branch checkout. Test does not imply Android or physical fabrication verification.
