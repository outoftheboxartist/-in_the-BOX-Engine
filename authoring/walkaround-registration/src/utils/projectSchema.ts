import { sanitizeStudio } from "./walkaroundStudioState";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DEFAULT_FRAME_TRANSFORM,
  DEFAULT_GRID_POSE_3D,
  DEFAULT_PRINT_SPEC,
  DEFAULT_SAVED_GRID_POSES,
  DEFAULT_VIEWER_PATHS,
  DEFAULT_ZONE_PALETTE,
  FrameSource,
  GridPose3D,
  PrintSpec,
  ProjectData,
  SavedGridPose,
  ViewerPath,
  ZoneSettings,
} from "../types";
import { instrumentSVG, createDefaultSettingsForZones } from "../svgParser";

export const CURRENT_SCHEMA_VERSION = "2.0" as const;

export interface ProjectValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  migratedFromVersion?: "1.0" | "2.0";
  project?: ProjectData;
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function parseSvgViewBoxFromText(svgText: string): {
  minX: number;
  minY: number;
  vbWidth: number;
  vbHeight: number;
} {
  const vbMatch = svgText.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (vbMatch) {
    const parts = vbMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map(parseFloat)
      .filter((n) => !Number.isNaN(n));
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      return { minX: parts[0], minY: parts[1], vbWidth: parts[2], vbHeight: parts[3] };
    }
  }
  return { minX: 0, minY: 0, vbWidth: 400, vbHeight: 400 };
}

/**
 * Validates and migrates a raw JSON object (either v1.0 legacy or v2.0 external/saved project).
 * Never mutates caller state; returns detailed field-level errors on failure.
 */
export function validateAndMigrateProjectJson(
  raw: unknown,
  fallbackFileName = "imported-project.json"
): ProjectValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Project file must contain a top-level JSON object."],
      warnings: [],
    };
  }

  const schemaVersionRaw = raw.schemaVersion;
  let detectedVersion: "1.0" | "2.0" = "1.0";
  if (schemaVersionRaw !== undefined) {
    if (schemaVersionRaw === "1.0" || schemaVersionRaw === "2.0") {
      detectedVersion = schemaVersionRaw;
    } else {
      errors.push(
        `Unsupported schemaVersion "${String(schemaVersionRaw)}". Supported versions: "1.0", "2.0".`
      );
    }
  } else {
    warnings.push("No schemaVersion field found; treating as legacy v1.0 project and migrating to v2.0.");
  }

  // SVG content validation (accept originalSvgContent or svgContent)
  const rawSvg =
    typeof raw.originalSvgContent === "string" && raw.originalSvgContent.trim().length > 0
      ? raw.originalSvgContent
      : typeof raw.svgContent === "string" && raw.svgContent.trim().length > 0
      ? raw.svgContent
      : null;

  if (!rawSvg) {
    errors.push('Missing required "originalSvgContent" (or "svgContent") SVG string.');
  } else if (!rawSvg.includes("<svg")) {
    errors.push('"originalSvgContent" does not contain a valid <svg> root tag.');
  }

  if (!isPlainObject(raw.settings)) {
    errors.push('Missing required "settings" object mapping zone IDs to zone settings.');
  }

  // Validate printSpec if present
  let printSpec: PrintSpec = { ...DEFAULT_PRINT_SPEC };
  if (raw.printSpec !== undefined) {
    if (!isPlainObject(raw.printSpec)) {
      errors.push('"printSpec" must be an object.');
    } else {
      const ps = raw.printSpec;
      if (ps.widthMm !== undefined) {
        if (!isFiniteNumber(ps.widthMm) || ps.widthMm <= 5 || ps.widthMm > 2000) {
          errors.push('"printSpec.widthMm" must be a finite number between 5 and 2000.');
        } else {
          printSpec.widthMm = ps.widthMm;
        }
      }
      if (ps.heightMm !== undefined) {
        if (!isFiniteNumber(ps.heightMm) || ps.heightMm <= 5 || ps.heightMm > 2000) {
          errors.push('"printSpec.heightMm" must be a finite number between 5 and 2000.');
        } else {
          printSpec.heightMm = ps.heightMm;
        }
      }
      if (ps.marginMm !== undefined) {
        if (!isFiniteNumber(ps.marginMm) || ps.marginMm < 0 || ps.marginMm > 100) {
          errors.push('"printSpec.marginMm" must be between 0 and 100.');
        } else {
          printSpec.marginMm = ps.marginMm;
        }
      }
      if (ps.dpi !== undefined) {
        if (!isFiniteNumber(ps.dpi) || ps.dpi < 72 || ps.dpi > 1200) {
          errors.push('"printSpec.dpi" must be between 72 and 1200.');
        } else {
          printSpec.dpi = ps.dpi;
        }
      }
      if (ps.plateGapMm !== undefined) {
        if (!isFiniteNumber(ps.plateGapMm) || ps.plateGapMm < 0 || ps.plateGapMm > 100) {
          errors.push('"printSpec.plateGapMm" must be between 0 and 100.');
        } else {
          printSpec.plateGapMm = ps.plateGapMm;
        }
      }
      if (typeof ps.registerRearArtwork === "boolean") printSpec.registerRearArtwork = ps.registerRearArtwork;
      if (ps.calibrationDistanceMm !== undefined) {
        if (!isFiniteNumber(ps.calibrationDistanceMm) || ps.calibrationDistanceMm < 220 || ps.calibrationDistanceMm > 2000) {
          errors.push('"printSpec.calibrationDistanceMm" must be between 220 and 2000.');
        } else {
          printSpec.calibrationDistanceMm = ps.calibrationDistanceMm;
        }
      }
      if (typeof ps.includeRegistrationMarks === "boolean") {
        printSpec.includeRegistrationMarks = ps.includeRegistrationMarks;
      }
      if (typeof ps.paperColor === "string" && ps.paperColor.trim()) {
        printSpec.paperColor = ps.paperColor;
      }
    }
  }

  // Validate frameSources if present
  const frameSources: Record<string, FrameSource> = {};
  if (raw.frameSources !== undefined) {
    if (!isPlainObject(raw.frameSources)) {
      errors.push('"frameSources" must be an object mapping source IDs to FrameSource objects.');
    } else {
      for (const [srcKey, srcVal] of Object.entries(raw.frameSources)) {
        if (!isPlainObject(srcVal)) {
          errors.push(`frameSources["${srcKey}"] must be an object.`);
          continue;
        }
        if (!Array.isArray(srcVal.frames) || srcVal.frames.length === 0) {
          errors.push(`frameSources["${srcKey}"].frames must be a non-empty array of image data URLs.`);
          continue;
        }
        let validFrames = true;
        for (let i = 0; i < srcVal.frames.length; i++) {
          const f = srcVal.frames[i];
          if (typeof f !== "string" || !f.startsWith("data:image/")) {
            errors.push(
              `frameSources["${srcKey}"].frames[${i}] must be a valid "data:image/..." data URL.`
            );
            validFrames = false;
            break;
          }
        }
        if (!validFrames) continue;

        frameSources[srcKey] = {
          id: typeof srcVal.id === "string" ? srcVal.id : srcKey,
          name: typeof srcVal.name === "string" ? srcVal.name : srcKey,
          kind:
            srcVal.kind === "gif" || srcVal.kind === "images" || srcVal.kind === "procedural"
              ? srcVal.kind
              : "images",
          width: isFiniteNumber(srcVal.width) && srcVal.width > 0 ? srcVal.width : 256,
          height: isFiniteNumber(srcVal.height) && srcVal.height > 0 ? srcVal.height : 256,
          frames: srcVal.frames as string[],
          frameDelaysMs: Array.isArray(srcVal.frameDelaysMs)
            ? (srcVal.frameDelaysMs as number[])
            : undefined,
          createdAt:
            typeof srcVal.createdAt === "string" ? srcVal.createdAt : new Date().toISOString(),
        };
      }
    }
  }

  // Validate viewerPaths if present
  let viewerPaths: ViewerPath[] = DEFAULT_VIEWER_PATHS.map((p) => ({
    ...p,
    waypoints: p.waypoints.map((w) => ({ ...w })),
  }));
  if (raw.viewerPaths !== undefined) {
    if (!Array.isArray(raw.viewerPaths)) {
      errors.push('"viewerPaths" must be an array.');
    } else {
      const parsedPaths: ViewerPath[] = [];
      raw.viewerPaths.forEach((vp, idx) => {
        if (!isPlainObject(vp)) {
          errors.push(`viewerPaths[${idx}] must be an object.`);
          return;
        }
        if (!Array.isArray(vp.waypoints) || vp.waypoints.length < 2) {
          errors.push(`viewerPaths[${idx}].waypoints must contain at least 2 points.`);
          return;
        }
        const waypoints: { xMm: number; yMm: number }[] = [];
        for (let w = 0; w < vp.waypoints.length; w++) {
          const pt = vp.waypoints[w];
          if (!isPlainObject(pt) || !isFiniteNumber(pt.xMm) || !isFiniteNumber(pt.yMm)) {
            errors.push(`viewerPaths[${idx}].waypoints[${w}] must have finite numeric xMm and yMm.`);
            return;
          }
          waypoints.push({ xMm: pt.xMm, yMm: pt.yMm });
        }
        const dist = isFiniteNumber(vp.viewingDistanceMm)
          ? Math.max(100, Math.min(5000, vp.viewingDistanceMm))
          : 600;
        parsedPaths.push({
          id: typeof vp.id === "string" ? vp.id : `path-${idx}`,
          name: typeof vp.name === "string" ? vp.name : `Route ${idx + 1}`,
          preset:
            vp.preset === "horizontal" ||
            vp.preset === "vertical" ||
            vp.preset === "diag-ne" ||
            vp.preset === "diag-nw" ||
            vp.preset === "custom"
              ? vp.preset
              : "custom",
          viewingDistanceMm: dist,
          waypoints,
        });
      });
      if (parsedPaths.length > 0) viewerPaths = parsedPaths;
    }
  }

  // Validate gridPose3D if present
  let gridPose3D: GridPose3D = { ...DEFAULT_GRID_POSE_3D, gapMm: printSpec.plateGapMm };
  if (raw.gridPose3D !== undefined) {
    if (!isPlainObject(raw.gridPose3D)) {
      errors.push('"gridPose3D" must be an object.');
    } else {
      const gp = raw.gridPose3D;
      const numericFields: (keyof GridPose3D)[] = [
        "gapMm",
        "shiftXMm",
        "shiftYMm",
        "tiltXDeg",
        "tiltYDeg",
        "twistZDeg",
      ];
      for (const field of numericFields) {
        if (gp[field] !== undefined) {
          if (!isFiniteNumber(gp[field])) {
            errors.push(`"gridPose3D.${field}" must be a finite number.`);
          } else {
            gridPose3D[field] = gp[field] as number;
          }
        }
      }
      if (gridPose3D.gapMm < 0) {
        errors.push('"gridPose3D.gapMm" cannot be negative.');
      }
    }
  }

  // Validate savedGridPoses if present
  let savedGridPoses: SavedGridPose[] = DEFAULT_SAVED_GRID_POSES.map((p) => ({
    ...p,
    pose: { ...p.pose },
  }));
  if (raw.savedGridPoses !== undefined) {
    if (!Array.isArray(raw.savedGridPoses)) {
      errors.push('"savedGridPoses" must be an array.');
    } else {
      const parsedPoses: SavedGridPose[] = [];
      raw.savedGridPoses.forEach((sp, idx) => {
        if (!isPlainObject(sp) || !isPlainObject(sp.pose)) {
          errors.push(`savedGridPoses[${idx}] must have a "pose" object.`);
          return;
        }
        const p = sp.pose;
        if (!isFiniteNumber(p.gapMm) || p.gapMm < 0) {
          errors.push(`savedGridPoses[${idx}].pose.gapMm must be a non-negative number.`);
          return;
        }
        parsedPoses.push({
          id: typeof sp.id === "string" ? sp.id : `grid-pose-${idx}`,
          name: typeof sp.name === "string" ? sp.name : `Grid Pose ${idx + 1}`,
          pose: {
            gapMm: p.gapMm,
            shiftXMm: isFiniteNumber(p.shiftXMm) ? p.shiftXMm : 0,
            shiftYMm: isFiniteNumber(p.shiftYMm) ? p.shiftYMm : 0,
            tiltXDeg: isFiniteNumber(p.tiltXDeg) ? p.tiltXDeg : 0,
            tiltYDeg: isFiniteNumber(p.tiltYDeg) ? p.tiltYDeg : 0,
            twistZDeg: isFiniteNumber(p.twistZDeg) ? p.twistZDeg : 0,
          },
        });
      });
      if (parsedPoses.length > 0) savedGridPoses = parsedPoses;
    }
  }

  // Validate individual settings entries
  if (isPlainObject(raw.settings)) {
    for (const [zId, zVal] of Object.entries(raw.settings)) {
      if (!isPlainObject(zVal)) {
        errors.push(`settings["${zId}"] must be an object.`);
        continue;
      }
      if (zVal.frameCount !== undefined) {
        if (!isFiniteNumber(zVal.frameCount) || zVal.frameCount < 1 || zVal.frameCount > 32) {
          errors.push(`settings["${zId}"].frameCount must be a number between 1 and 32.`);
        }
      }
      if (zVal.windowWidth !== undefined) {
        if (!isFiniteNumber(zVal.windowWidth) || zVal.windowWidth <= 0 || zVal.windowWidth > 50) {
          errors.push(`settings["${zId}"].windowWidth must be > 0 and <= 50 mm.`);
        }
      }
      if (zVal.slitPitchMm !== undefined && zVal.slitPitchMm !== null) {
        if (!isFiniteNumber(zVal.slitPitchMm) || zVal.slitPitchMm <= 0) {
          errors.push(`settings["${zId}"].slitPitchMm must be a positive number or null.`);
        }
      }
      if (zVal.phase !== undefined) {
        if (!isFiniteNumber(zVal.phase)) {
          errors.push(`settings["${zId}"].phase must be a finite number.`);
        }
      }
      if (zVal.sourceId !== undefined && zVal.sourceId !== null) {
        if (typeof zVal.sourceId !== "string") {
          errors.push(`settings["${zId}"].sourceId must be a string or null.`);
        } else if (!frameSources[zVal.sourceId]) {
          errors.push(
            `settings["${zId}"].sourceId references missing frameSource "${zVal.sourceId}".`
          );
        }
      }
      if (zVal.revealDirection !== undefined) {
        if (
          !isPlainObject(zVal.revealDirection) ||
          !isFiniteNumber(zVal.revealDirection.angle)
        ) {
          errors.push(`settings["${zId}"].revealDirection must include numeric "angle".`);
        }
      }
    }
  }

  if (errors.length > 0 || !rawSvg) {
    return { ok: false, errors, warnings };
  }

  // Parse and instrument SVG cleanly
  let instrumented: ReturnType<typeof instrumentSVG>;
  try {
    instrumented = instrumentSVG(rawSvg);
  } catch (err: any) {
    return {
      ok: false,
      errors: [`SVG parsing error: ${err?.message || "Invalid SVG XML"}`],
      warnings,
    };
  }

  const vb = parseSvgViewBoxFromText(instrumented.instrumentedSvgContent);
  let commonAnchor = { x: vb.minX + vb.vbWidth / 2, y: vb.minY + vb.vbHeight / 2 };
  if (isPlainObject(raw.commonAnchor)) {
    if (isFiniteNumber(raw.commonAnchor.x) && isFiniteNumber(raw.commonAnchor.y)) {
      commonAnchor = { x: raw.commonAnchor.x, y: raw.commonAnchor.y };
    } else {
      warnings.push("Invalid commonAnchor coordinates; defaulted to artwork center.");
    }
  }

  // Map settings back intelligently (supports lookup by zoneId OR originalId)
  const rawSettings = raw.settings as Record<string, ZoneSettings>;
  const restoredSettings = createDefaultSettingsForZones(instrumented.zones, rawSettings);

  // Hydrate v2 defaults on every zone setting cleanly
  instrumented.zones.forEach((z, idx) => {
    const s = restoredSettings[z.id];
    if (!s) return;
    const angle = s.revealDirection?.angle ?? 0;
    const rad = (angle * Math.PI) / 180;
    s.revealDirection = {
      angle,
      dx: parseFloat(Math.cos(rad).toFixed(4)),
      dy: parseFloat(Math.sin(rad).toFixed(4)),
    };
    if (s.phase === undefined) s.phase = 0;
    if (s.slitPitchMm === undefined) s.slitPitchMm = null;
    if (s.sourceId === undefined) s.sourceId = null;
    if (s.lockToCommonAnchor === undefined) s.lockToCommonAnchor = true;
    if (!s.frameTransform) s.frameTransform = { ...DEFAULT_FRAME_TRANSFORM };
    if (!s.palette) s.palette = { ...DEFAULT_ZONE_PALETTE };
    if (s.zOrder === undefined) s.zOrder = idx;
    if (s.muted === undefined) s.muted = false;
    if (s.isStatic === undefined) s.isStatic = false;
    if (s.sourceId && frameSources[s.sourceId] && (!s.selectedFrameIndices || s.selectedFrameIndices.length === 0)) {
      const total = frameSources[s.sourceId].frames.length;
      s.selectedFrameIndices = Array.from({ length: s.frameCount }, (_, i) =>
        Math.min(total - 1, Math.floor((i * total) / Math.max(1, s.frameCount)))
      );
    }
  });

  // Preserve explicit zone zOrder sorting in zones list if specified
  const orderedZones = [...instrumented.zones].sort((a, b) => {
    const za = restoredSettings[a.id]?.zOrder ?? 0;
    const zb = restoredSettings[b.id]?.zOrder ?? 0;
    return za - zb;
  });

  const project: ProjectData = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectName:
      typeof raw.projectName === "string" && raw.projectName.trim()
        ? raw.projectName.trim()
        : fallbackFileName.replace(/\.json$/i, ""),
    fileName:
      typeof raw.fileName === "string" && raw.fileName.trim() ? raw.fileName.trim() : "imported.svg",
    svgContent: instrumented.instrumentedSvgContent,
    originalSvgContent: rawSvg,
    zones: orderedZones,
    settings: restoredSettings,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
    printSpec,
    commonAnchor,
    frameSources,
    viewerPaths,
    gridPose3D,
    savedGridPoses,
    ...(raw.walkaroundStudio ? {walkaroundStudio:sanitizeStudio(raw.walkaroundStudio)} : {}),
  };

  return {
    ok: true,
    errors: [],
    warnings,
    migratedFromVersion: detectedVersion,
    project,
  };
}
