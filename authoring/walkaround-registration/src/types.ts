import type { StudioState } from "./utils/walkaroundStudioState";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Vector2D {
  dx: number;
  dy: number;
  angle: number; // in degrees: 0 is Right, 90 is Down, 180 is Left, 270 is Up
}

export type PalettePresetId =
  | "original"
  | "monarch-amber"
  | "twilight-cobalt"
  | "iridescent-cyan"
  | "crimson-dusk"
  | "emerald-moss"
  | "ultraviolet"
  | "mono-ink"
  | "custom";

export interface ZonePalette {
  preset: PalettePresetId;
  tintHex: string; // e.g. "#ff9500"
  tintStrength: number; // 0.0 to 1.0
  hueShiftDeg: number; // -180 to 180
  saturation: number; // 0.0 to 2.0 (1.0 = normal)
  contrast: number; // 0.5 to 2.0 (1.0 = normal)
}

export interface FrameTransform {
  offsetXMm: number; // mm offset from anchor/zone center
  offsetYMm: number;
  scale: number; // 1.0 = fit to zone/anchor box
  rotationDeg: number; // degrees
  opacity: number; // 0.0 to 1.0
}

export interface FrameSource {
  id: string;
  name: string;
  kind: "gif" | "images" | "procedural";
  width: number;
  height: number;
  frames: string[]; // PNG data URLs with transparency intact
  frameDelaysMs?: number[];
  createdAt: string;
}

export interface ZoneSettings {
  zoneId: string; // The generated unique identifier, matches data-zone-id
  tagName: string; // e.g. path, rect, circle, polygon etc.
  originalId: string | null; // The id from the original SVG (if any)
  zoneName: string;
  frameCount: number; // e.g. 6
  windowWidth: number; // mm, e.g. 1.0 (transparent slit width)
  revealDirection: Vector2D;
  notes: string;

  // v2.0 Multi-zone optical & composition fields (optional for v1.0 backward compatibility)
  phase?: number; // 0.0 to 1.0 per-zone phase offset
  slitPitchMm?: number | null; // null/undefined = auto (frameCount * windowWidth)
  sourceId?: string | null; // references ProjectData.frameSources[sourceId]
  selectedFrameIndices?: number[]; // ordered list of frame indices from source
  lockToCommonAnchor?: boolean; // lock frame placement to project commonAnchor so parts don't drift
  frameTransform?: FrameTransform;
  palette?: ZonePalette;
  zOrder?: number; // explicit overlap stacking order (higher draws on top and owns mask conflicts)
  muted?: boolean; // excluded from composition & export when true
  isStatic?: boolean; // true for fixed un-sliced anchor elements (e.g. fixed butterfly body)
}

export interface SVGZoneInfo {
  id: string; // matches data-zone-id
  tagName: string;
  originalId: string | null;
  defaultName: string;
}

export interface PrintSpec {
  widthMm: number; // artwork physical width in mm (e.g. 200)
  heightMm: number; // artwork physical height in mm (e.g. 200)
  marginMm: number; // registration border margin in mm (e.g. 14)
  dpi: number; // PNG print export DPI (e.g. 300)
  plateGapMm: number; // physical spacer gap between bottom art and top mask (default 8)
  registerRearArtwork?: boolean; // opt in to matching rear boundaries and artwork, not just the pitch
  calibrationDistanceMm?: number; // optional eye distance for perspective-matched bottom pitch
  includeRegistrationMarks: boolean;
  paperColor: string; // substrate paper color for bottom print, e.g. "#ffffff"
}

export interface ViewerWaypoint {
  xMm: number; // viewer lateral offset relative to artwork center (mm)
  yMm: number; // viewer vertical offset relative to artwork center (mm)
}

export interface ViewerPath {
  id: string;
  name: string;
  preset?: "horizontal" | "vertical" | "diag-ne" | "diag-nw" | "custom";
  viewingDistanceMm: number; // perpendicular distance from bottom plate to viewer eye (mm)
  waypoints: ViewerWaypoint[];
}

export interface GridPose3D {
  gapMm: number; // Z separation from bottom plate (mm), clamped >= 0 at all 4 corners
  shiftXMm: number; // lateral X shift of top grid (mm)
  shiftYMm: number; // vertical Y shift of top grid (mm)
  tiltXDeg: number; // pitch around X axis (degrees)
  tiltYDeg: number; // yaw around Y axis (degrees)
  twistZDeg: number; // in-plane rotation around Z axis (degrees)
}

export interface SavedGridPose {
  id: string;
  name: string;
  pose: GridPose3D;
}

export interface ProjectData {
  schemaVersion?: "1.0" | "2.0";
  projectName: string;
  fileName: string;
  svgContent: string; // The full instrumented SVG string
  originalSvgContent: string; // The original uploaded SVG string
  zones: SVGZoneInfo[];
  settings: Record<string, ZoneSettings>; // key is zoneId
  updatedAt: string;

  // v2.0 Workbench & Print fields (optional so v1.0 JSONs load cleanly)
  printSpec?: PrintSpec;
  commonAnchor?: { x: number; y: number }; // in SVG viewBox coordinates
  frameSources?: Record<string, FrameSource>;
  viewerPaths?: ViewerPath[];
  gridPose3D?: GridPose3D;
  savedGridPoses?: SavedGridPose[];
  walkaroundStudio?: StudioState;
}

export interface MaskConflict {
  id: string;
  zoneAId: string;
  zoneBId: string;
  zoneAName: string;
  zoneBName: string;
  winnerZoneId: string;
  winnerZoneName: string;
  overlapRatio: number; // 0..1 approximate overlap
  reasons: string[]; // e.g. ["Reveal axis differs (0° vs 90°)", "Slit pitch differs"]
}

export interface ZoneOpticalDiagnostic {
  zoneId: string;
  zoneName: string;
  isStatic: boolean;
  angleDeg: number;
  frameCount: number;
  pitchMm: number;
  slitWidthMm: number;
  shiftMm: number; // parallax shift along zone reveal axis at zone center
  continuousFrame: number; // 0..frameCount continuous
  primaryPoseIndex: number; // 0..frameCount-1
  secondaryPoseIndex: number; // adjacent pose leaking most
  primaryPurity: number; // 0..1 fraction of slit aperture showing primary pose
  leakageRatio: number; // 0..1 fraction of slit aperture leaking adjacent pose(s)
  perspectiveFanFrames: number; // frame drift across the span of the zone due to perspective
  hasLeakage: boolean;
  centerMm: { x: number; y: number };
}

export interface DrawPoint {
  x: number;
  y: number;
}

export interface DrawStroke {
  id: string;
  points: DrawPoint[];
  color: string;
  width: number;
  isEraser?: boolean;
}

export type StopMotionFrames = Record<number, DrawStroke[]>;

export const DEFAULT_PRINT_SPEC: PrintSpec = {
  widthMm: 200,
  heightMm: 200,
  marginMm: 14,
  dpi: 300,
  plateGapMm: 8,
  includeRegistrationMarks: true,
  paperColor: "#ffffff",
};

export const DEFAULT_GRID_POSE_3D: GridPose3D = {
  gapMm: 8,
  shiftXMm: 0,
  shiftYMm: 0,
  tiltXDeg: 0,
  tiltYDeg: 0,
  twistZDeg: 0,
};

export const DEFAULT_FRAME_TRANSFORM: FrameTransform = {
  offsetXMm: 0,
  offsetYMm: 0,
  scale: 1.0,
  rotationDeg: 0,
  opacity: 1.0,
};

export const DEFAULT_ZONE_PALETTE: ZonePalette = {
  preset: "original",
  tintHex: "#00f0ff",
  tintStrength: 0,
  hueShiftDeg: 0,
  saturation: 1.0,
  contrast: 1.0,
};

export const PALETTE_PRESETS: Record<
  PalettePresetId,
  { label: string; swatch: string; values: Omit<ZonePalette, "preset"> }
> = {
  original: {
    label: "Original",
    swatch: "#e5e7eb",
    values: { tintHex: "#ffffff", tintStrength: 0, hueShiftDeg: 0, saturation: 1.0, contrast: 1.0 },
  },
  "monarch-amber": {
    label: "Monarch Amber",
    swatch: "#f97316",
    values: { tintHex: "#ff7b00", tintStrength: 0.42, hueShiftDeg: 0, saturation: 1.25, contrast: 1.08 },
  },
  "twilight-cobalt": {
    label: "Twilight Cobalt",
    swatch: "#4f46e5",
    values: { tintHex: "#3b5bff", tintStrength: 0.55, hueShiftDeg: -20, saturation: 1.2, contrast: 1.1 },
  },
  "iridescent-cyan": {
    label: "Iridescent Cyan",
    swatch: "#06b6d4",
    values: { tintHex: "#00e5ff", tintStrength: 0.52, hueShiftDeg: 10, saturation: 1.3, contrast: 1.08 },
  },
  "crimson-dusk": {
    label: "Crimson Dusk",
    swatch: "#e11d48",
    values: { tintHex: "#ff1e6e", tintStrength: 0.48, hueShiftDeg: -10, saturation: 1.2, contrast: 1.1 },
  },
  "emerald-moss": {
    label: "Emerald Moss",
    swatch: "#10b981",
    values: { tintHex: "#10b981", tintStrength: 0.48, hueShiftDeg: 0, saturation: 1.15, contrast: 1.05 },
  },
  ultraviolet: {
    label: "Ultraviolet",
    swatch: "#9333ea",
    values: { tintHex: "#a855f7", tintStrength: 0.55, hueShiftDeg: 25, saturation: 1.3, contrast: 1.12 },
  },
  "mono-ink": {
    label: "Mono Ink",
    swatch: "#18181b",
    values: { tintHex: "#111827", tintStrength: 0.15, hueShiftDeg: 0, saturation: 0.0, contrast: 1.25 },
  },
  custom: {
    label: "Custom",
    swatch: "#00f0ff",
    values: { tintHex: "#00f0ff", tintStrength: 0.35, hueShiftDeg: 0, saturation: 1.0, contrast: 1.0 },
  },
};

export const DEFAULT_VIEWER_PATHS: ViewerPath[] = [
  {
    id: "preset-horizontal",
    name: "Horizontal Walk (L → R)",
    preset: "horizontal",
    viewingDistanceMm: 600,
    waypoints: [
      { xMm: -320, yMm: 0 },
      { xMm: 320, yMm: 0 },
    ],
  },
  {
    id: "preset-vertical",
    name: "Vertical Walk (Low → High)",
    preset: "vertical",
    viewingDistanceMm: 600,
    waypoints: [
      { xMm: 0, yMm: 300 },
      { xMm: 0, yMm: -300 },
    ],
  },
  {
    id: "preset-diag-ne",
    name: "Diagonal 45° (SW → NE)",
    preset: "diag-ne",
    viewingDistanceMm: 600,
    waypoints: [
      { xMm: -260, yMm: 260 },
      { xMm: 260, yMm: -260 },
    ],
  },
  {
    id: "preset-diag-nw",
    name: "Diagonal 135° (SE → NW)",
    preset: "diag-nw",
    viewingDistanceMm: 600,
    waypoints: [
      { xMm: 260, yMm: 260 },
      { xMm: -260, yMm: -260 },
    ],
  },
];

export const DEFAULT_SAVED_GRID_POSES: SavedGridPose[] = [
  {
    id: "pose-8mm",
    name: "Parallel 8 mm",
    pose: { gapMm: 8, shiftXMm: 0, shiftYMm: 0, tiltXDeg: 0, tiltYDeg: 0, twistZDeg: 0 },
  },
  {
    id: "pose-16mm",
    name: "Parallel 16 mm",
    pose: { gapMm: 16, shiftXMm: 0, shiftYMm: 0, tiltXDeg: 0, tiltYDeg: 0, twistZDeg: 0 },
  },
];
