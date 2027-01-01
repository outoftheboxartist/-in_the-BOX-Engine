# `[INTHE] BOX` Versioned Project JSON Schema (`v2.0`)

Collaborators and external build pipelines can generate editable `[INTHE] BOX` scanimation projects outside the editor and load them in one step via **LOAD** (or drag-and-drop).

Legacy **`v1.0`** projects (omitting `schemaVersion`, `frameSources`, `printSpec`, `viewerPaths`, and `gridPose3D`) remain 100% supported and are migrated automatically in memory on import.

If validation fails on any imported JSON file, `[INTHE] BOX` reports the exact field-level errors and **leaves the currently open project untouched**.

---

## Top-Level Fields

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `schemaVersion` | `"2.0"` \| `"1.0"` | Recommended (`"2.0"`) | Schema version. Omitted defaults to `"1.0"` migration. |
| `projectName` | `string` | Yes | Human-readable artwork title. |
| `fileName` | `string` | Optional | Source SVG filename. |
| `originalSvgContent` | `string` | Yes | Valid `<svg viewBox="...">...</svg>` defining zone shapes. Shapes with `id="..."` can be matched cleanly by ID. |
| `svgContent` | `string` | Optional | Instrumented SVG (auto-generated from `originalSvgContent` on load). |
| `printSpec` | `PrintSpec` | Optional | Physical dimensions in `mm`, print margin, DPI, registration marks, and spacer gap. |
| `commonAnchor` | `{ x: number, y: number }` | Optional | Shared anchor point in SVG `viewBox` coordinates (prevents drift across wing/part zones). |
| `frameSources` | `Record<string, FrameSource>` | Optional | Reusable pose libraries containing base64 `data:image/png;base64,...` frames with transparency. |
| `settings` | `Record<string, ZoneSettings>` | Yes | Per-zone optical parameters keyed by `zone-N` or the shape's SVG `id`. |
| `viewerPaths` | `ViewerPath[]` | Optional | Saved physical viewer routes (`xMm`, `yMm`, `viewingDistanceMm`) replayed in 2D Viewer Path and 3D Walkaround. |
| `gridPose3D` | `GridPose3D` | Optional | Saved experimental 3D top-grid pose (`DIGITAL / 3D ONLY` — never baked into flat print exports). |
| `savedGridPoses` | `SavedGridPose[]` | Optional | Named 3D grid poses used for A/B walkaround comparisons (e.g., `8 mm` vs `16 mm`). |
| `updatedAt` | `string` | Optional | ISO-8601 timestamp. |

---

## Nested Objects

### `PrintSpec`
```json
{
  "widthMm": 200,
  "heightMm": 200,
  "marginMm": 14,
  "dpi": 300,
  "plateGapMm": 8,
  "includeRegistrationMarks": true,
  "paperColor": "#ffffff"
}
```

### `FrameSource`
```json
{
  "id": "src-wave",
  "name": "Orbital Pulse (4 poses)",
  "kind": "images",
  "width": 128,
  "height": 128,
  "frames": [
    "data:image/png;base64,...",
    "data:image/png;base64,..."
  ],
  "createdAt": "2026-01-01T00:00:00.000Z"
}
```

### `ZoneSettings`
```json
{
  "zoneId": "zone-0",
  "originalId": "left-panel",
  "zoneName": "Left Horizontal Band",
  "frameCount": 4,
  "windowWidth": 1.0,
  "slitPitchMm": null,
  "phase": 0,
  "revealDirection": { "angle": 0, "dx": 1, "dy": 0 },
  "sourceId": "src-wave",
  "selectedFrameIndices": [0, 1, 2, 3],
  "lockToCommonAnchor": false,
  "frameTransform": {
    "offsetXMm": 0,
    "offsetYMm": 0,
    "scale": 1.0,
    "rotationDeg": 0,
    "opacity": 1.0
  },
  "palette": {
    "preset": "original",
    "tintHex": "#00f0ff",
    "tintStrength": 0,
    "hueShiftDeg": 0,
    "saturation": 1.0,
    "contrast": 1.0
  },
  "zOrder": 0,
  "muted": false,
  "isStatic": false,
  "notes": "Horizontal reveal band"
}
```

### `ViewerPath`
```json
{
  "id": "route-gallery-pass",
  "name": "Gallery Horizontal Pass",
  "preset": "horizontal",
  "viewingDistanceMm": 600,
  "waypoints": [
    { "xMm": -300, "yMm": 0 },
    { "xMm": 300, "yMm": 0 }
  ]
}
```

### `GridPose3D` (Digital Preview Only)
```json
{
  "gapMm": 8,
  "shiftXMm": 0,
  "shiftYMm": 0,
  "tiltXDeg": 0,
  "tiltYDeg": 0,
  "twistZDeg": 0
}
```

---

## Example File

See `examples/external-project-example.json` for a complete, ready-to-load `v2.0` project built outside the editor with editable zones, embedded transparent frames, transforms, mask settings, saved viewer routes, and saved 3D grid poses.

`printSpec.calibrationDistanceMm` is optional (220–2000 mm). When set, the bottom strip pitch
and registration anchor are perspective-matched to that eye distance at `printSpec.plateGapMm`.
The top mask, art dimensions and registration marks are unchanged. Without this field older
projects retain their original optics. Turning calibration on or changing the print gap means
the matching bottom artwork should be exported again. Tilting or translating the physical grid
or viewing at a different distance changes the reveal.

### Walkaround Studio (optional, schema 2.0)

`walkaroundStudio` is optional and does not change slit definitions or older project exports.

- `marks[]`: stable ID, eye coordinates, look-at target and pause duration (seconds). Millimeters are relative to the rear artwork center: X right, Y up, Z forward. The map reports forward distance from the center of the front sheet.
- `ink[]`: named, editable front/back pose sequences. Each transparent PNG pose is paired with a mark ID. These are editable sources, not the exported sliced plate.
- `timing`: play speed and travel seconds by custom route ID; `@numbered-stops` stores timings for the route through marked views. Holds are additional time at 1×.
- Studio layer visibility and opacity are preview-only. Numbered poses render through the existing alpha mask at the calibrated closed, parallel gap. Temporary tilt and hatch movement preview parallax without changing fabrication geometry. Geometric cutting SVGs are unaffected by front ink.

### Projection drawing positions
Walkaround Studio reserves the mark ID `@home` for the saved face-on
view. It is persisted with the other viewing marks in `walkaroundStudio`.
Drawings reference position IDs through `ink[].markIds`. Changing the detail
zoom, panning the drawing workspace, or replacing a pose does not alter the
camera used to project the pose or the physical sheet size. Explicit demos
keep their original templates and save authored drawings in a local Library
draft for that demo.
