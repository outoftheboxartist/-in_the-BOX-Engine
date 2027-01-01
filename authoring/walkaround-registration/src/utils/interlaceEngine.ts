import {POND_MARKER} from "./pondWatchOptics";
import { MID_REAR_OFFSET } from "./livingCircuitOptics";
import {rearCanvasData} from "./rearCanvas";
import {bakeRegisteredInk,registeredInkSource} from "./registeredInk";
import {boundaryMatrix,parentSpaceDelta,type BoundaryPlacement} from "./zoneBoundary";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DEFAULT_FRAME_TRANSFORM,
  DEFAULT_PRINT_SPEC,
  FrameSource,
  GridPose3D,
  MaskConflict,
  PrintSpec,
  SVGZoneInfo,
  ViewerPath,
  ZoneOpticalDiagnostic,
  ZoneSettings,
} from "../types";
import { isBackgroundCanvasRect } from "../svgParser";
import { bakePaletteIntoDataUrl, loadImageElement } from "./gifSampler";
import { clipLineToPolygon, LineCoords } from "./slicing";

export interface SvgViewBox {
  minX: number;
  minY: number;
  vbWidth: number;
  vbHeight: number;
}

export interface SheetLayout {
  viewBox: SvgViewBox;
  printSpec: PrintSpec;
  totalWidthMm: number;
  totalHeightMm: number;
  artRectMm: { x: number; y: number; width: number; height: number };
  scaleSvgToMm: number;
  offsetXMm: number;
  offsetYMm: number;
  registrationMarksMm: Array<{ id: string; x: number; y: number; label: string }>;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface RectMm {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ZoneGeometryMm {
  zoneId: string;
  polygonMm: Point2D[];
  bboxMm: RectMm;
  svgClipElementMarkup: string; // Element markup in SVG viewBox coordinates (with accumulated transform applied)
  rawFill: string;
  rawStroke: string;
  rawStrokeWidth: number;
}

export interface StripQuadMm {
  corners: [Point2D, Point2D, Point2D, Point2D];
  centerLine: LineCoords;
  widthMm: number;
}

/**
 * Parses viewBox from an SVG string safely.
 */
export function parseSvgViewBox(svgContent: string | null): SvgViewBox {
  if (!svgContent) return { minX: 0, minY: 0, vbWidth: 400, vbHeight: 400 };
  const match = svgContent.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (match) {
    const parts = match[1]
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
 * Computes exact physical sheet layout in millimeters shared across:
 * - Bottom-Art Interlaced SVG
 * - Bottom-Art-Only Print PNG
 * - Top Slit Mask SVG (Standard & Cricut)
 * - 2D Viewer Path Preview
 * - 3D Walkaround
 */
export function computeSheetLayout(
  svgContent: string | null,
  printSpecInput?: Partial<PrintSpec>
): SheetLayout {
  const printSpec: PrintSpec = { ...DEFAULT_PRINT_SPEC, ...(printSpecInput || {}) };
  const viewBox = parseSvgViewBox(svgContent);
  const margin = Math.max(0, printSpec.marginMm);
  const totalWidthMm = printSpec.widthMm + margin * 2;
  const totalHeightMm = printSpec.heightMm + margin * 2;
  const artRectMm = {
    x: margin,
    y: margin,
    width: printSpec.widthMm,
    height: printSpec.heightMm,
  };

  const scaleSvgToMm = Math.min(
    printSpec.widthMm / viewBox.vbWidth,
    printSpec.heightMm / viewBox.vbHeight
  );
  const drawnW = viewBox.vbWidth * scaleSvgToMm;
  const drawnH = viewBox.vbHeight * scaleSvgToMm;
  const offsetXMm = margin + (printSpec.widthMm - drawnW) / 2 - viewBox.minX * scaleSvgToMm;
  const offsetYMm = margin + (printSpec.heightMm - drawnH) / 2 - viewBox.minY * scaleSvgToMm;

  const markOffset = margin > 4 ? margin * 0.5 : 4;
  const registrationMarksMm = [
    { id: "reg-tl", x: markOffset, y: markOffset, label: "ORIGIN (0,0)" },
    { id: "reg-tr", x: totalWidthMm - markOffset, y: markOffset, label: "TR" },
    { id: "reg-bl", x: markOffset, y: totalHeightMm - markOffset, label: "BL" },
    { id: "reg-br", x: totalWidthMm - markOffset, y: totalHeightMm - markOffset, label: "BR" },
  ];

  return {
    viewBox,
    printSpec,
    totalWidthMm,
    totalHeightMm,
    artRectMm,
    scaleSvgToMm,
    offsetXMm,
    offsetYMm,
    registrationMarksMm,
  };
}

export function svgPointToMm(pt: Point2D, layout: SheetLayout): Point2D {
  return {
    x: pt.x * layout.scaleSvgToMm + layout.offsetXMm,
    y: pt.y * layout.scaleSvgToMm + layout.offsetYMm,
  };
}

export function getEffectivePitchMm(settings: ZoneSettings): number {
  const w = Math.max(0.1, settings.windowWidth || 1.0);
  const n = Math.max(1, Math.round(settings.frameCount || 6));
  if (settings.slitPitchMm && settings.slitPitchMm > w * 1.05) {
    return settings.slitPitchMm;
  }
  return n * w;
}

export function getEffectiveSlitWidthMm(settings: ZoneSettings): number {
  const pitch = getEffectivePitchMm(settings);
  return Math.max(0.08, Math.min(settings.windowWidth || 1.0, pitch * 0.92));
}

/**
 * Resolves the exact ordered list of active zones for rendering/export.
 * `soloZoneId` is DIGITAL ONLY (pass null for print exports!).
 */
export function getOrderedActiveZones(
  zones: SVGZoneInfo[],
  zoneSettings: Record<string, ZoneSettings>,
  options: {
    hiddenZoneIds?: Record<string, boolean>;
    soloZoneId?: string | null;
    forPrintExport?: boolean;
  } = {}
): SVGZoneInfo[] {
  const { hiddenZoneIds = {}, soloZoneId = null, forPrintExport = false } = options;

  const filtered = zones.filter((z) => {
    const s = zoneSettings[z.id];
    if (isBackgroundCanvasRect(z, s)) return false;
    if (!s) return false;
    if (s.muted) return false;
    // Digital-only solo/hide filters do NOT leak into print exports unless explicitly muted
    if (!forPrintExport) {
      if (hiddenZoneIds[z.id]) return false;
      if (soloZoneId && z.id !== soloZoneId && !s.isStatic) return false;
    }
    return true;
  });

  // Sort ascending by explicit zOrder (higher draws later = on top)
  return filtered.sort((a, b) => {
    const za = zoneSettings[a.id]?.zOrder ?? 0;
    const zb = zoneSettings[b.id]?.zOrder ?? 0;
    return za - zb;
  });
}

/**
 * Resolves the exact list of frame data URLs for a zone from `frameSources`.
 */
export function getZoneFrameUrls(
  settings: ZoneSettings,
  frameSources: Record<string, FrameSource>
): string[] {
  if (!settings.sourceId) return [];
  const source = frameSources[settings.sourceId];
  if (!source || !source.frames || source.frames.length === 0) return [];

  const targetCount = settings.isStatic ? 1 : Math.max(1, Math.round(settings.frameCount || 6));
  if (settings.selectedFrameIndices && settings.selectedFrameIndices.length > 0) {
    const picked = settings.selectedFrameIndices
      .map((idx) => source.frames[Math.max(0, Math.min(source.frames.length - 1, idx))])
      .filter(Boolean);
    if (picked.length > 0) {
      return settings.isStatic ? [picked[0]] : picked;
    }
  }

  // Fallback: evenly sample `targetCount` frames from the source
  const out: string[] = [];
  for (let i = 0; i < targetCount; i++) {
    const idx = Math.min(source.frames.length - 1, Math.floor((i * source.frames.length) / targetCount));
    out.push(source.frames[idx]);
  }
  return out;
}

/**
 * Parses an SVG transform attribute string into a 2D affine matrix [a, b, c, d, e, f].
 */
type Matrix2D = [number, number, number, number, number, number];

function multiplyMatrix(m1: Matrix2D, m2: Matrix2D): Matrix2D {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function parseTransformAttribute(transformStr: string | null): Matrix2D {
  let mat: Matrix2D = [1, 0, 0, 1, 0, 0];
  if (!transformStr) return mat;

  const regex = /(translate|scale|rotate|matrix)\s*\(([^)]+)\)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(transformStr)) !== null) {
    const fn = match[1].toLowerCase();
    const nums = match[2]
      .trim()
      .split(/[\s,]+/)
      .map(parseFloat)
      .filter((n) => !Number.isNaN(n));

    let next: Matrix2D = [1, 0, 0, 1, 0, 0];
    if (fn === "translate") {
      next = [1, 0, 0, 1, nums[0] || 0, nums[1] || 0];
    } else if (fn === "scale") {
      const sx = nums[0] ?? 1;
      const sy = nums[1] ?? sx;
      next = [sx, 0, 0, sy, 0, 0];
    } else if (fn === "rotate") {
      const rad = ((nums[0] || 0) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      if (nums.length >= 3) {
        const cx = nums[1];
        const cy = nums[2];
        next = multiplyMatrix(
          [1, 0, 0, 1, cx, cy],
          multiplyMatrix([cos, sin, -sin, cos, 0, 0], [1, 0, 0, 1, -cx, -cy])
        );
      } else {
        next = [cos, sin, -sin, cos, 0, 0];
      }
    } else if (fn === "matrix" && nums.length >= 6) {
      next = [nums[0], nums[1], nums[2], nums[3], nums[4], nums[5]];
    }
    mat = multiplyMatrix(mat, next);
  }
  return mat;
}

function getAccumulatedTransformMatrix(el: Element): Matrix2D {
  const chain: Matrix2D[] = [];
  let cur: Element | null = el;
  while (cur && cur.tagName.toLowerCase() !== "svg") {
    const t = cur.getAttribute("transform");
    if (t) chain.unshift(parseTransformAttribute(t));
    cur = cur.parentElement;
  }
  return chain.reduce<Matrix2D>((acc, m) => multiplyMatrix(acc, m), [1, 0, 0, 1, 0, 0]);
}

type BoundaryBasis={zoneId:string;transform:string|null;centerMm:Point2D};
function findNativeZone(doc:Document,id:string) {
  return Array.from(doc.querySelectorAll("[data-zone-id]")).find(el=>el.getAttribute("data-zone-id")===id);
}
export function beginBoundaryPlacement(svg:string,id:string,geo:ZoneGeometryMm):BoundaryBasis|null {
  const d=new DOMParser().parseFromString(svg,"image/svg+xml"), el=findNativeZone(d,id);
  return el?{zoneId:id,transform:el.getAttribute("transform"),
    centerMm:{x:geo.bboxMm.x+geo.bboxMm.width/2,y:geo.bboxMm.y+geo.bboxMm.height/2}}:null;
}
export function editNativeBoundary(svg:string,layout:SheetLayout,basis:BoundaryBasis,p:BoundaryPlacement):string {
  const doc=new DOMParser().parseFromString(svg,"image/svg+xml");
  const el=findNativeZone(doc,basis.zoneId);
  if(!el||!el.parentElement)throw new Error("That zone is no longer in the project.");
  if(p.xMm===0&&p.yMm===0&&p.widthPct===100&&p.heightPct===100&&p.rotationDeg===0){
    if(basis.transform===null)el.removeAttribute("transform");else el.setAttribute("transform",basis.transform);
  }else{
    const scale=layout.scaleSvgToMm;
    const delta=boundaryMatrix(p,(basis.centerMm.x-layout.offsetXMm)/scale,(basis.centerMm.y-layout.offsetYMm)/scale,scale);
    const local=parentSpaceDelta(delta,getAccumulatedTransformMatrix(el.parentElement));
    el.setAttribute("transform",`matrix(${local.map(n=>Number(n.toFixed(8))).join(" ")})${basis.transform?" "+basis.transform:""}`);
  }
  return new XMLSerializer().serializeToString(doc);
}

function applyMatrixToPoint(m: Matrix2D, p: Point2D): Point2D {
  return {
    x: m[0] * p.x + m[2] * p.y + m[4],
    y: m[1] * p.x + m[3] * p.y + m[5],
  };
}

function matrixToSvgAttr(m: Matrix2D): string {
  const isIdentity =
    Math.abs(m[0] - 1) < 1e-6 &&
    Math.abs(m[1]) < 1e-6 &&
    Math.abs(m[2]) < 1e-6 &&
    Math.abs(m[3] - 1) < 1e-6 &&
    Math.abs(m[4]) < 1e-6 &&
    Math.abs(m[5]) < 1e-6;
  if (isIdentity) return "";
  return `matrix(${m.map((v) => Number(v.toFixed(5))).join(" ")})`;
}

/**
 * Extracts exact polygons, bounding boxes, and clean clip-path markup in physical mm
 * for every zone in the SVG — works even when the SVG Editor isn't currently mounted!
 */
export function extractAllZoneGeometriesMm(
  svgContent: string | null,
  layout: SheetLayout
): Record<string, ZoneGeometryMm> {
  const result: Record<string, ZoneGeometryMm> = {};
  if (!svgContent) return result;

  const parser = new DOMParser();
  const doc = parser.parseFromString(svgContent, "image/svg+xml");
  const svgRoot = doc.querySelector("svg");
  if (!svgRoot) return result;

  // Create a temporary hidden DOM SVG only if needed to sample <path> geometry via getPointAtLength
  let hiddenSvg: SVGSVGElement | null = null;
  const ensureHiddenSvg = () => {
    if (!hiddenSvg && typeof document !== "undefined" && document.body) {
      hiddenSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      hiddenSvg.setAttribute("width", "0");
      hiddenSvg.setAttribute("height", "0");
      hiddenSvg.style.position = "fixed";
      hiddenSvg.style.left = "-99999px";
      hiddenSvg.style.top = "-99999px";
      hiddenSvg.style.visibility = "hidden";
      document.body.appendChild(hiddenSvg);
    }
    return hiddenSvg;
  };

  const serializer = new XMLSerializer();
  const elements = svgRoot.querySelectorAll("[data-zone-id]");

  try {
    elements.forEach((el) => {
      const zoneId = el.getAttribute("data-zone-id");
      if (!zoneId) return;

      const mat = getAccumulatedTransformMatrix(el);
      const tag = el.tagName.toLowerCase();
      const rawPoints: Point2D[] = [];

      if (tag === "rect") {
        const x = parseFloat(el.getAttribute("x") || "0");
        const y = parseFloat(el.getAttribute("y") || "0");
        const w = parseFloat(el.getAttribute("width") || "0");
        const h = parseFloat(el.getAttribute("height") || "0");
        rawPoints.push({ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h });
      } else if (tag === "circle") {
        const cx = parseFloat(el.getAttribute("cx") || "0");
        const cy = parseFloat(el.getAttribute("cy") || "0");
        const r = parseFloat(el.getAttribute("r") || "0");
        const segs = 96;
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          rawPoints.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
        }
      } else if (tag === "ellipse") {
        const cx = parseFloat(el.getAttribute("cx") || "0");
        const cy = parseFloat(el.getAttribute("cy") || "0");
        const rx = parseFloat(el.getAttribute("rx") || "0");
        const ry = parseFloat(el.getAttribute("ry") || "0");
        const segs = 96;
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          rawPoints.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
        }
      } else if (tag === "polygon" || tag === "polyline") {
        const pts = (el.getAttribute("points") || "").trim().split(/[\s,]+/);
        for (let i = 0; i < pts.length - 1; i += 2) {
          const x = parseFloat(pts[i]);
          const y = parseFloat(pts[i + 1]);
          if (!Number.isNaN(x) && !Number.isNaN(y)) rawPoints.push({ x, y });
        }
      } else if (tag === "path") {
        const d = el.getAttribute("d") || "";
        const host = ensureHiddenSvg();
        if (host && d) {
          const tempPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
          tempPath.setAttribute("d", d);
          host.appendChild(tempPath);
          try {
            const totalLen = tempPath.getTotalLength();
            if (totalLen > 0) {
              const samples = Math.min(360, Math.max(72, Math.floor(totalLen / 2.5)));
              for (let i = 0; i < samples; i++) {
                const p = tempPath.getPointAtLength((i / samples) * totalLen);
                rawPoints.push({ x: p.x, y: p.y });
              }
            }
          } catch {
            // ignore invalid path
          }
          tempPath.remove();
        }
      }

      if (rawPoints.length < 3) return;

      const polygonMm = rawPoints.map((pt) => svgPointToMm(applyMatrixToPoint(mat, pt), layout));
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of polygonMm) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }

      // Build spec-compliant direct shape clip element ALREADY transformed into physical mm coordinates
      // (SVG 1.1/2 forbid <g> inside <clipPath>, so baking svgToMm * mat directly onto the shape works in every external viewer!)
      const clone = el.cloneNode(true) as Element;
      clone.removeAttribute("id");
      clone.removeAttribute("class");
      clone.removeAttribute("style");
      clone.removeAttribute("data-zone-id");
      clone.removeAttribute("filter");
      clone.removeAttribute("role");
      clone.removeAttribute("opacity");
      clone.setAttribute("fill", "#000000");
      clone.setAttribute("stroke", "none");
      const svgToMmMat: Matrix2D = [
        layout.scaleSvgToMm,
        0,
        0,
        layout.scaleSvgToMm,
        layout.offsetXMm,
        layout.offsetYMm,
      ];
      const combinedMmMat = multiplyMatrix(svgToMmMat, mat);
      const bakedTransform = matrixToSvgAttr(combinedMmMat);
      if (bakedTransform) {
        clone.setAttribute("transform", bakedTransform);
      } else {
        clone.removeAttribute("transform");
      }

      result[zoneId] = {
        zoneId,
        polygonMm,
        bboxMm: {
          x: minX,
          y: minY,
          width: Math.max(0.1, maxX - minX),
          height: Math.max(0.1, maxY - minY),
        },
        svgClipElementMarkup: serializer.serializeToString(clone),
        rawFill: el.getAttribute("fill") || "#1e293b",
        rawStroke: el.getAttribute("stroke") || "#00f0ff",
        rawStrokeWidth: parseFloat(el.getAttribute("stroke-width") || "1.5") || 1.5,
      };
    });
  } finally {
    if (hiddenSvg) {
      hiddenSvg.remove();
    }
  }

  return result;
}

// Physical edge allowance for the phase studies. This extends only the rear printed
// tiles into their gutters; the front remains a field of true square or circular windows.
function phaseRearBleed(geo: ZoneGeometryMm, svgContent:string|null, registrationScale=1):ZoneGeometryMm {
  if(svgContent?.includes('data-inthebox-living-circuit="mixed"')){
    const b=geo.bboxMm,d=.69*registrationScale,cx=b.x+b.width/2,cy=b.y+b.height/2;
    const dx=MID_REAR_OFFSET.x*registrationScale,dy=MID_REAR_OFFSET.y*registrationScale;
    return {...geo,bboxMm:{x:b.x-d+dx,y:b.y-d+dy,width:b.width+2*d,height:b.height+2*d},
      polygonMm:geo.polygonMm.map(p=>({x:cx+dx+(p.x-cx)*(b.width+2*d)/b.width,y:cy+dy+(p.y-cy)*(b.height+2*d)/b.height}))};
  }
  if(svgContent?.includes('data-inthebox-living-circuit="true"')){
    // Common source across every square; a 6 mm overlap to the left catches the
    // last projected rays without changing front cutouts or creating color seams.
    const b=geo.bboxMm,d=6,cx=b.x+b.width/2,cy=b.y+b.height/2;
    return {...geo,bboxMm:{x:b.x-d,y:b.y-.3,width:b.width+2*d,height:b.height+.6},
      polygonMm:geo.polygonMm.map(p=>({x:cx+(p.x-cx)*(b.width+2*d)/b.width,y:cy+(p.y-cy)*(b.height+.6)/b.height}))};
  }
  if(svgContent?.includes(POND_MARKER)){
    const b=geo.bboxMm,d=(geo.svgClipElementMarkup.includes("data-pond-eye")?3:4)*registrationScale,cx=b.x+b.width/2,cy=b.y+b.height/2;
    return {...geo,bboxMm:{x:b.x-d,y:b.y-d,width:b.width+2*d,height:b.height+2*d},
      polygonMm:geo.polygonMm.map(p=>({x:cx+(p.x-cx)*(b.width+2*d)/b.width,y:cy+(p.y-cy)*(b.height+2*d)/b.height}))};
  }
  if(!svgContent?.includes("data-inthebox-phase-field=")||svgContent.includes('data-inthebox-phase-field="bone-eclipse"'))return geo;
  const b=geo.bboxMm,d=svgContent.includes('data-inthebox-phase-field="signal-pixels"')?1.65:svgContent.includes('data-inthebox-phase-field="bone-current"')?.55:1.35;
  const x=b.x+b.width/2,y=b.y+b.height/2;
  return {...geo,bboxMm:{x:b.x-d,y:b.y-d,width:b.width+2*d,height:b.height+2*d},
    polygonMm:geo.polygonMm.map(p=>({x:x+(p.x-x)*(b.width+2*d)/b.width,y:y+(p.y-y)*(b.height+2*d)/b.height}))};
}

/**
 * Computes exact physical destination rect (in mm) where a zone's pose frame image is placed.
 * Shared 1:1 between Canvas Preview, Bottom-Art PNG Export, Bottom-Art SVG Export, and 3D Walkaround!
 */
export function computeFramePlacementMm(
  zoneBboxMm: RectMm,
  artRectMm: RectMm,
  anchorMm: Point2D,
  sourceWidth: number,
  sourceHeight: number,
  settings: ZoneSettings
): {
  centerXMm: number;
  centerYMm: number;
  widthMm: number;
  heightMm: number;
  rotationDeg: number;
  opacity: number;
} {
  const tf = { ...DEFAULT_FRAME_TRANSFORM, ...(settings.frameTransform || {}) };
  const aspect = sourceWidth > 0 && sourceHeight > 0 ? sourceWidth / sourceHeight : 1;

  let baseW: number;
  let baseH: number;
  let baseCx: number;
  let baseCy: number;

  if (settings.lockToCommonAnchor !== false) {
    // Anchor-locked mode: align frame to the artwork frame centered on commonAnchor so body/wings never drift
    baseCx = anchorMm.x;
    baseCy = anchorMm.y;
    if (artRectMm.width / artRectMm.height > aspect) {
      baseH = artRectMm.height;
      baseW = baseH * aspect;
    } else {
      baseW = artRectMm.width;
      baseH = baseW / aspect;
    }
  } else {
    // Zone-local mode: cover/fit the specific zone's bounding box
    baseCx = zoneBboxMm.x + zoneBboxMm.width / 2;
    baseCy = zoneBboxMm.y + zoneBboxMm.height / 2;
    if (zoneBboxMm.width / zoneBboxMm.height > aspect) {
      baseW = zoneBboxMm.width;
      baseH = baseW / aspect;
    } else {
      baseH = zoneBboxMm.height;
      baseW = baseH * aspect;
    }
  }

  const widthMm = baseW * tf.scale;
  const heightMm = baseH * tf.scale;

  return {
    centerXMm: baseCx + tf.offsetXMm,
    centerYMm: baseCy + tf.offsetYMm,
    widthMm,
    heightMm,
    rotationDeg: tf.rotationDeg,
    opacity: tf.opacity,
  };
}

/**
 * Generates oriented strip quads (in mm) covering a zone's bounding box for either:
 * - Bottom Art pose `poseIndex` (0..N-1)
 * - Top Mask transparent slits (`kind: "slit"`)
 * - Top Mask opaque bars (`kind: "bar"`)
 *
 * Uses `anchorMm` as the phase-locked reference origin so zones sharing angle/pitch/phase
 * align seamlessly with zero seam!
 */
export function getPrintPerspectiveScale(spec: PrintSpec): number {
  const distance = spec.calibrationDistanceMm;
  return distance && distance > spec.plateGapMm
    ? distance / (distance - spec.plateGapMm)
    : 1;
}

// Rear artwork is projected about the center of the physical viewing area.
export function getRearRegistrationRect(layout:SheetLayout, rect:RectMm):RectMm {
  const scale=layout.printSpec.registerRearArtwork?getPrintPerspectiveScale(layout.printSpec):1;
  const view=layout.artRectMm,cx=view.x+view.width/2,cy=view.y+view.height/2;
  return {x:cx+(rect.x-cx)*scale,y:cy+(rect.y-cy)*scale,width:rect.width*scale,height:rect.height*scale};
}

function showDemoColors(svg:string|null){
  return !svg?.includes('data-editor-layout="sheet"') && !svg?.includes('data-editor-layout="freeform"');
}

function generateBottomPoseStripsMm(layout: SheetLayout, bbox: RectMm, anchor: Point2D, settings: ZoneSettings, pose: number) {
  const scale = getPrintPerspectiveScale(layout.printSpec);
  const centerX = layout.artRectMm.x + layout.artRectMm.width / 2;
  const centerY = layout.artRectMm.y + layout.artRectMm.height / 2;
  const correctedAnchor = {
    x: centerX + (anchor.x - centerX) * scale,
    y: centerY + (anchor.y - centerY) * scale,
  };
  return generateZoneStripsMm(bbox, correctedAnchor, settings, "pose", pose, scale);
}

export function generateZoneStripsMm(
  bboxMm: RectMm,
  anchorMm: Point2D,
  settings: ZoneSettings,
  kind: "pose" | "slit" | "bar",
  poseIndex = 0,
  pitchScale = 1
): StripQuadMm[] {
  const angleRad = ((settings.revealDirection?.angle ?? 0) * Math.PI) / 180;
  const nx = Math.cos(angleRad);
  const ny = Math.sin(angleRad);
  const tx = -Math.sin(angleRad);
  const ty = Math.cos(angleRad);

  const pitchMm = getEffectivePitchMm(settings) * pitchScale;
  const slitWidthMm = getEffectiveSlitWidthMm(settings);
  const barWidthMm = Math.max(0.05, pitchMm - slitWidthMm);
  const nFrames = Math.max(1, Math.round(settings.frameCount || 6));
  const phase = settings.phase ?? 0;

  // Project the 4 corners of bboxMm onto normal (s) and tangent (u) axes centered at anchorMm
  const corners: Point2D[] = [
    { x: bboxMm.x, y: bboxMm.y },
    { x: bboxMm.x + bboxMm.width, y: bboxMm.y },
    { x: bboxMm.x + bboxMm.width, y: bboxMm.y + bboxMm.height },
    { x: bboxMm.x, y: bboxMm.y + bboxMm.height },
  ];

  let minS = Infinity;
  let maxS = -Infinity;
  let minU = Infinity;
  let maxU = -Infinity;

  for (const c of corners) {
    const rx = c.x - anchorMm.x;
    const ry = c.y - anchorMm.y;
    const s = rx * nx + ry * ny;
    const u = rx * tx + ry * ty;
    if (s < minS) minS = s;
    if (s > maxS) maxS = s;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
  }

  const uPad = 4; // 4mm margin along tangent so clipPath always cleanly bounds strips
  const u1 = minU - uPad;
  const u2 = maxU + uPad;

  let stripWidthMm: number;
  let subPhaseOffset: number;

  if (kind === "pose") {
    stripWidthMm = pitchMm / nFrames;
    // Negative shift so walking along +revealDirection sweeps Pose 0 -> 1 -> ... -> N-1 forward!
    subPhaseOffset = -poseIndex / nFrames;
  } else if (kind === "slit") {
    stripWidthMm = slitWidthMm;
    subPhaseOffset = 0;
  } else {
    stripWidthMm = barWidthMm;
    subPhaseOffset = 0.5;
  }

  const mStart = Math.floor((minS - pitchMm) / pitchMm) - 1;
  const mEnd = Math.ceil((maxS + pitchMm) / pitchMm) + 1;
  const halfW = stripWidthMm / 2;

  const strips: StripQuadMm[] = [];
  for (let m = mStart; m <= mEnd; m++) {
    const sCenter = (m + phase + subPhaseOffset) * pitchMm;
    if (sCenter + halfW < minS - 1 || sCenter - halfW > maxS + 1) continue;

    const sA = sCenter - halfW;
    const sB = sCenter + halfW;

    const pt = (s: number, u: number): Point2D => ({
      x: anchorMm.x + s * nx + u * tx,
      y: anchorMm.y + s * ny + u * ty,
    });

    strips.push({
      corners: [pt(sA, u1), pt(sB, u1), pt(sB, u2), pt(sA, u2)],
      centerLine: {
        x1: anchorMm.x + sCenter * nx + u1 * tx,
        y1: anchorMm.y + sCenter * ny + u1 * ty,
        x2: anchorMm.x + sCenter * nx + u2 * tx,
        y2: anchorMm.y + sCenter * ny + u2 * ty,
      },
      widthMm: stripWidthMm,
    });
  }

  return strips;
}

/**
 * Detects physical mask conflicts where two overlapping active zones request incompatible
 * top-mask geometry (different reveal angle, pitch, slit width, or phase) over the same area.
 */
export function detectMaskConflicts(
  zones: SVGZoneInfo[],
  zoneSettings: Record<string, ZoneSettings>,
  svgContent: string | null,
  printSpec: PrintSpec
): MaskConflict[] {
  const layout = computeSheetLayout(svgContent, printSpec);
  const geometries = extractAllZoneGeometriesMm(svgContent, layout);
  const active = getOrderedActiveZones(zones, zoneSettings, { forPrintExport: true });
  const conflicts: MaskConflict[] = [];

  // Rasterize each zone onto a coarse 96x96 occupancy grid to detect real polygon overlap quickly
  const gridN = 96;
  const masks = new Map<string, Uint8Array>();

  const tmpCanvas = document.createElement("canvas");
  tmpCanvas.width = gridN;
  tmpCanvas.height = gridN;
  const tmpCtx = tmpCanvas.getContext("2d", { willReadFrequently: true });
  if (!tmpCtx) return conflicts;

  for (const z of active) {
    const geo = geometries[z.id];
    if (!geo || geo.polygonMm.length < 3) continue;
    tmpCtx.clearRect(0, 0, gridN, gridN);
    tmpCtx.fillStyle = "#ffffff";
    tmpCtx.beginPath();
    geo.polygonMm.forEach((p, idx) => {
      const gx = ((p.x - layout.artRectMm.x) / layout.artRectMm.width) * gridN;
      const gy = ((p.y - layout.artRectMm.y) / layout.artRectMm.height) * gridN;
      if (idx === 0) tmpCtx.moveTo(gx, gy);
      else tmpCtx.lineTo(gx, gy);
    });
    tmpCtx.closePath();
    tmpCtx.fill();

    const data = tmpCtx.getImageData(0, 0, gridN, gridN).data;
    const occ = new Uint8Array(gridN * gridN);
    for (let i = 0; i < occ.length; i++) {
      occ[i] = data[i * 4 + 3] > 64 ? 1 : 0;
    }
    masks.set(z.id, occ);
  }

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const zA = active[i];
      const zB = active[j];
      const sA = zoneSettings[zA.id];
      const sB = zoneSettings[zB.id];
      const mA = masks.get(zA.id);
      const mB = masks.get(zB.id);
      if (!sA || !sB || !mA || !mB) continue;

      let overlapPixels = 0;
      let areaA = 0;
      let areaB = 0;
      for (let k = 0; k < mA.length; k++) {
        if (mA[k]) areaA++;
        if (mB[k]) areaB++;
        if (mA[k] && mB[k]) overlapPixels++;
      }

      const minArea = Math.min(areaA, areaB);
      if (minArea === 0 || overlapPixels < 4) continue;
      const overlapRatio = overlapPixels / minArea;
      if (overlapRatio < 0.02) continue;

      // Check whether the two zones demand incompatible physical mask patterns
      const reasons: string[] = [];
      if (Boolean(sA.isStatic) !== Boolean(sB.isStatic)) {
        reasons.push("Static open window overlaps sliced barrier mask");
      } else if (!sA.isStatic && !sB.isStatic) {
        const angA = ((sA.revealDirection.angle % 180) + 180) % 180;
        const angB = ((sB.revealDirection.angle % 180) + 180) % 180;
        const angDiff = Math.min(Math.abs(angA - angB), 180 - Math.abs(angA - angB));
        if (angDiff > 1.0) {
          reasons.push(
            `Reveal axes conflict (${Math.round(sA.revealDirection.angle)}° vs ${Math.round(
              sB.revealDirection.angle
            )}°)`
          );
        }
        const pitchA = getEffectivePitchMm(sA);
        const pitchB = getEffectivePitchMm(sB);
        if (Math.abs(pitchA - pitchB) > 0.08) {
          reasons.push(`Slit pitches conflict (${pitchA.toFixed(2)}mm vs ${pitchB.toFixed(2)}mm)`);
        }
        const slitA = getEffectiveSlitWidthMm(sA);
        const slitB = getEffectiveSlitWidthMm(sB);
        if (Math.abs(slitA - slitB) > 0.06) {
          reasons.push(`Slit widths conflict (${slitA.toFixed(2)}mm vs ${slitB.toFixed(2)}mm)`);
        }
        const pA = (((sA.phase ?? 0) % 1) + 1) % 1;
        const pB = (((sB.phase ?? 0) % 1) + 1) % 1;
        const phaseDiff = Math.min(Math.abs(pA - pB), 1 - Math.abs(pA - pB));
        if (phaseDiff > 0.03) {
          reasons.push(`Phase offset conflicts (${Math.round(pA * 100)}% vs ${Math.round(pB * 100)}%)`);
        }
      }

      if (reasons.length > 0) {
        // active is already sorted ascending by zOrder, so zB is on top and wins!
        conflicts.push({
          id: `${zA.id}__${zB.id}`,
          zoneAId: zA.id,
          zoneBId: zB.id,
          zoneAName: sA.zoneName,
          zoneBName: sB.zoneName,
          winnerZoneId: zB.id,
          winnerZoneName: sB.zoneName,
          overlapRatio,
          reasons,
        });
      }
    }
  }

  return conflicts;
}

/**
 * Draws registration marks, origin L-bracket, and millimeter scale bar onto a 2D Canvas.
 */
function drawRegistrationMarksOnCanvas(
  ctx: CanvasRenderingContext2D,
  layout: SheetLayout,
  pxPerMm: number,
  layerLabel: string,
  color: string
) {
  if (!layout.printSpec.includeRegistrationMarks) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);

  const arm = 3.2 * pxPerMm;
  const r = 1.6 * pxPerMm;

  for (const mark of layout.registrationMarksMm) {
    const mx = mark.x * pxPerMm;
    const my = mark.y * pxPerMm;

    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.moveTo(mx - arm, my);
    ctx.lineTo(mx + arm, my);
    ctx.moveTo(mx, my - arm);
    ctx.lineTo(mx, my + arm);
    ctx.stroke();
  }

  // Subtle crop/art frame corner ticks at exact artRectMm origin
  const ax = layout.artRectMm.x * pxPerMm;
  const ay = layout.artRectMm.y * pxPerMm;
  const aw = layout.artRectMm.width * pxPerMm;
  const ah = layout.artRectMm.height * pxPerMm;
  const tick = 2.5 * pxPerMm;

  ctx.beginPath();
  // TL
  ctx.moveTo(ax - tick, ay);
  ctx.lineTo(ax, ay);
  ctx.lineTo(ax, ay - tick);
  // TR
  ctx.moveTo(ax + aw + tick, ay);
  ctx.lineTo(ax + aw, ay);
  ctx.lineTo(ax + aw, ay - tick);
  // BL
  ctx.moveTo(ax - tick, ay + ah);
  ctx.lineTo(ax, ay + ah);
  ctx.lineTo(ax, ay + ah + tick);
  // BR
  ctx.moveTo(ax + aw + tick, ay + ah);
  ctx.lineTo(ax + aw, ay + ah);
  ctx.lineTo(ax + aw, ay + ah + tick);
  ctx.stroke();

  // Footer metadata & 20mm verification scale bar in bottom margin
  const fontSize = Math.max(8, Math.round(2.4 * pxPerMm));
  ctx.font = `600 ${fontSize}px monospace`;
  ctx.textBaseline = "middle";
  const footerY = (layout.totalHeightMm - Math.max(3, layout.printSpec.marginMm * 0.45)) * pxPerMm;
  const textX = (layout.artRectMm.x + 2) * pxPerMm;
  ctx.fillText(
    `${layerLabel} | ${layout.printSpec.widthMm}x${layout.printSpec.heightMm}MM | GAP ${layout.printSpec.plateGapMm}MM`,
    textX,
    footerY
  );

  // 20mm scale verification bar on bottom-right margin
  const barLenMm = 20;
  const barX2 = (layout.artRectMm.x + layout.artRectMm.width - 2) * pxPerMm;
  const barX1 = barX2 - barLenMm * pxPerMm;
  ctx.beginPath();
  ctx.moveTo(barX1, footerY);
  ctx.lineTo(barX2, footerY);
  ctx.moveTo(barX1, footerY - 1.2 * pxPerMm);
  ctx.lineTo(barX1, footerY + 1.2 * pxPerMm);
  ctx.moveTo(barX2, footerY - 1.2 * pxPerMm);
  ctx.lineTo(barX2, footerY + 1.2 * pxPerMm);
  ctx.stroke();
  ctx.textAlign = "right";
  ctx.fillText("20MM", barX1 - 2 * pxPerMm, footerY);
  ctx.restore();
}

function buildRegistrationMarksSvg(layout: SheetLayout, layerLabel: string, color: string): string {
  if (!layout.printSpec.includeRegistrationMarks) return "";
  const arm = 3.2;
  const r = 1.6;
  const ax = layout.artRectMm.x;
  const ay = layout.artRectMm.y;
  const aw = layout.artRectMm.width;
  const ah = layout.artRectMm.height;
  const tick = 2.5;
  const footerY = layout.totalHeightMm - Math.max(3, layout.printSpec.marginMm * 0.45);
  const barX2 = ax + aw - 2;
  const barX1 = barX2 - 20;

  const marks = layout.registrationMarksMm
    .map(
      (m) => `
    <g id="${m.id}">
      <circle cx="${m.x.toFixed(3)}" cy="${m.y.toFixed(3)}" r="${r}" fill="none" stroke="${color}" stroke-width="0.25" />
      <line x1="${(m.x - arm).toFixed(3)}" y1="${m.y.toFixed(3)}" x2="${(m.x + arm).toFixed(3)}" y2="${m.y.toFixed(3)}" stroke="${color}" stroke-width="0.25" />
      <line x1="${m.x.toFixed(3)}" y1="${(m.y - arm).toFixed(3)}" x2="${m.x.toFixed(3)}" y2="${(m.y + arm).toFixed(3)}" stroke="${color}" stroke-width="0.25" />
    </g>`
    )
    .join("");

  return `
  <g id="registration-marks" data-layer="${layerLabel}">
    ${marks}
    <path d="M ${(ax - tick).toFixed(3)} ${ay.toFixed(3)} L ${ax.toFixed(3)} ${ay.toFixed(3)} L ${ax.toFixed(3)} ${(ay - tick).toFixed(3)} M ${(ax + aw + tick).toFixed(3)} ${ay.toFixed(3)} L ${(ax + aw).toFixed(3)} ${ay.toFixed(3)} L ${(ax + aw).toFixed(3)} ${(ay - tick).toFixed(3)} M ${(ax - tick).toFixed(3)} ${(ay + ah).toFixed(3)} L ${ax.toFixed(3)} ${(ay + ah).toFixed(3)} L ${ax.toFixed(3)} ${(ay + ah + tick).toFixed(3)} M ${(ax + aw + tick).toFixed(3)} ${(ay + ah).toFixed(3)} L ${(ax + aw).toFixed(3)} ${(ay + ah).toFixed(3)} L ${(ax + aw).toFixed(3)} ${(ay + ah + tick).toFixed(3)}" fill="none" stroke="${color}" stroke-width="0.25" />
    <text x="${(ax + 2).toFixed(3)}" y="${(footerY + 0.8).toFixed(3)}" font-family="monospace" font-size="2.4" font-weight="600" fill="${color}">${layerLabel} | ${layout.printSpec.widthMm}x${layout.printSpec.heightMm}MM | GAP ${layout.printSpec.plateGapMm}MM</text>
    <path d="M ${barX1.toFixed(3)} ${footerY.toFixed(3)} L ${barX2.toFixed(3)} ${footerY.toFixed(3)} M ${barX1.toFixed(3)} ${(footerY - 1.2).toFixed(3)} L ${barX1.toFixed(3)} ${(footerY + 1.2).toFixed(3)} M ${barX2.toFixed(3)} ${(footerY - 1.2).toFixed(3)} L ${barX2.toFixed(3)} ${(footerY + 1.2).toFixed(3)}" fill="none" stroke="${color}" stroke-width="0.25" />
    <text x="${(barX1 - 2).toFixed(3)}" y="${(footerY + 0.8).toFixed(3)}" text-anchor="end" font-family="monospace" font-size="2.4" font-weight="600" fill="${color}">20MM</text>
  </g>`;
}

/**
 * Helper to trace a polygon in mm onto a canvas scaled by pxPerMm.
 */
function tracePolygonOnCanvas(
  ctx: CanvasRenderingContext2D,
  polygonMm: Point2D[],
  pxPerMm: number
) {
  ctx.beginPath();
  polygonMm.forEach((p, idx) => {
    const x = p.x * pxPerMm;
    const y = p.y * pxPerMm;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

/**
 * Renders the EXACT Interlaced Bottom Artwork onto a Canvas (used for Print PNG export,
 * 2D Viewer Path Preview, and 3D Walkaround texture!).
 * Contains ZERO top mask and ZERO UI overlays.
 */
export async function renderBottomArtCanvas(params: {
  svgContent: string | null;
  zones: SVGZoneInfo[];
  zoneSettings: Record<string, ZoneSettings>;
  frameSources: Record<string, FrameSource>;
  printSpec: PrintSpec;
  commonAnchor: Point2D;
  pxPerMm: number;
  includeRegistrationMarks?: boolean;
  soloZoneId?: string | null;
  hiddenZoneIds?: Record<string, boolean>;
  forPrintExport?: boolean;
}): Promise<{ canvas: HTMLCanvasElement; layout: SheetLayout }> {
  const {
    svgContent,
    zones,
    zoneSettings,
    frameSources,
    printSpec,
    commonAnchor,
    pxPerMm,
    includeRegistrationMarks = printSpec.includeRegistrationMarks,
    soloZoneId = null,
    hiddenZoneIds = {},
    forPrintExport = false,
  } = params;

  const layout = computeSheetLayout(svgContent, {
    ...printSpec,
    includeRegistrationMarks,
  });
  const geometries = extractAllZoneGeometriesMm(svgContent, layout);
  const anchorMm = svgPointToMm(commonAnchor, layout);

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(64, Math.round(layout.totalWidthMm * pxPerMm));
  canvas.height = Math.max(64, Math.round(layout.totalHeightMm * pxPerMm));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to allocate bottom-art 2D canvas.");

  // Solid substrate paper fill (bottom art print sheet)
  ctx.fillStyle = layout.printSpec.paperColor || "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const rearData=rearCanvasData(svgContent);
  const rearArt=rearData?await loadImageElement(rearData).catch(()=>null):null;
  const drawRear=()=>{
    const r=getRearRegistrationRect(layout,layout.artRectMm);
    if(rearArt)ctx.drawImage(rearArt,r.x*pxPerMm,r.y*pxPerMm,r.width*pxPerMm,r.height*pxPerMm);
  };
  drawRear();
  const activeZones = getOrderedActiveZones(zones, zoneSettings, {
    hiddenZoneIds,
    soloZoneId,
    forPrintExport,
  });

  // Pre-load & palette-bake all referenced pose frames concurrently
  const loadedZoneFrames = new Map<string, HTMLImageElement[]>();
  await Promise.all(
    activeZones.map(async (z) => {
      const settings = zoneSettings[z.id];
      if (!settings) return;
      const rawUrls = getZoneFrameUrls(settings, frameSources);
      if (rawUrls.length === 0) return;
      const imgs = await Promise.all(
        rawUrls.map(async (u) => {
          const baked = await bakePaletteIntoDataUrl(u, settings.palette);
          return loadImageElement(baked);
        })
      );
      loadedZoneFrames.set(z.id, imgs);
    })
  );

  // Render zones in explicit zOrder
  for (const z of activeZones) {
    const settings = zoneSettings[z.id];
    let geo = geometries[z.id];
    const registeredWing = z.originalId === "butterfly-window"
      && svgContent?.includes('data-inthebox-registered-wing="true"');
    const originalGeo=geo;
    const exact=layout.printSpec.registerRearArtwork;
    const scale = exact || registeredWing || svgContent?.includes('data-inthebox-registered-mural="true"') ? getPrintPerspectiveScale(layout.printSpec) : 1;
    if (geo && scale !== 1) {
      const rect = layout.artRectMm;
      const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2;
      const project = (p: Point2D) => ({ x: cx + (p.x - cx) * scale, y: cy + (p.y - cy) * scale });
      geo = { ...geo, polygonMm: geo.polygonMm.map(project), bboxMm: {
        ...project(geo.bboxMm), width: geo.bboxMm.width * scale, height: geo.bboxMm.height * scale,
      } };
    }

    if (!settings || !geo || geo.polygonMm.length < 3) continue;
    geo=phaseRearBleed(geo,svgContent,scale);

    const frameImgs = loadedZoneFrames.get(z.id) || [];

    ctx.save();
    // Clip strictly to the zone's polygon boundary
    tracePolygonOnCanvas(ctx, geo.polygonMm, pxPerMm);
    ctx.clip();

    // Higher z-order zone claims its footprint cleanly against lower zones (paper substrate clear)
    ctx.fillStyle = layout.printSpec.paperColor || "#ffffff";
    ctx.fillRect(
      geo.bboxMm.x * pxPerMm - 2,
      geo.bboxMm.y * pxPerMm - 2,
      geo.bboxMm.width * pxPerMm + 4,
      geo.bboxMm.height * pxPerMm + 4
    );

    drawRear();
    if (settings.isStatic) {
      // Static un-sliced anchor region (e.g., fixed butterfly body)
      if (frameImgs.length > 0) {
        const img = frameImgs[0];
        const placement = computeFramePlacementMm(
          exact ? originalGeo.bboxMm : geo.bboxMm,
          layout.artRectMm,
          anchorMm,
          img.naturalWidth || img.width,
          img.naturalHeight || img.height,
          settings
        );
        if(exact&&scale!==1){
          const center=getRearRegistrationRect(layout,{x:placement.centerXMm,y:placement.centerYMm,width:placement.widthMm,height:placement.heightMm});
          Object.assign(placement,{centerXMm:center.x,centerYMm:center.y,widthMm:center.width,heightMm:center.height});
        }
        ctx.save();
        ctx.globalAlpha = placement.opacity;
        ctx.translate(placement.centerXMm * pxPerMm, placement.centerYMm * pxPerMm);
        ctx.rotate((placement.rotationDeg * Math.PI) / 180);
        ctx.drawImage(
          img,
          (-placement.widthMm / 2) * pxPerMm,
          (-placement.heightMm / 2) * pxPerMm,
          placement.widthMm * pxPerMm,
          placement.heightMm * pxPerMm
        );
        ctx.restore();
      } else {
        ctx.fillStyle = geo.rawFill !== "none" ? geo.rawFill : "#111827";
        tracePolygonOnCanvas(ctx, geo.polygonMm, pxPerMm);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }

    const nFrames = Math.max(1, Math.round(settings.frameCount || 6));

    if (frameImgs.length > 0) {
      // REAL INTERLACED POSE ARTWORK SLICING
      for (let k = 0; k < nFrames; k++) {
        const img = frameImgs[k % frameImgs.length];
        const strips = generateBottomPoseStripsMm(layout, geo.bboxMm, anchorMm, settings, k);
        if (strips.length === 0) continue;

        const placement = computeFramePlacementMm(
          exact ? originalGeo.bboxMm : geo.bboxMm,
          layout.artRectMm,
          anchorMm,
          img.naturalWidth || img.width,
          img.naturalHeight || img.height,
          settings
        );

        if (scale !== 1) {
          const rect = layout.artRectMm;
          const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2;
          placement.centerXMm = cx + (placement.centerXMm - cx) * scale;
          placement.centerYMm = cy + (placement.centerYMm - cy) * scale;
          placement.widthMm *= scale;
          placement.heightMm *= scale;
        }

        ctx.save();
        // Build compound clip path of all strips belonging to pose k
        ctx.beginPath();
        for (const strip of strips) {
          const [c0, c1, c2, c3] = strip.corners;
          ctx.moveTo(c0.x * pxPerMm, c0.y * pxPerMm);
          ctx.lineTo(c1.x * pxPerMm, c1.y * pxPerMm);
          ctx.lineTo(c2.x * pxPerMm, c2.y * pxPerMm);
          ctx.lineTo(c3.x * pxPerMm, c3.y * pxPerMm);
          ctx.closePath();
        }
        ctx.clip();

        ctx.globalAlpha = placement.opacity;
        ctx.translate(placement.centerXMm * pxPerMm, placement.centerYMm * pxPerMm);
        ctx.rotate((placement.rotationDeg * Math.PI) / 180);
        ctx.drawImage(
          img,
          (-placement.widthMm / 2) * pxPerMm,
          (-placement.heightMm / 2) * pxPerMm,
          placement.widthMm * pxPerMm,
          placement.heightMm * pxPerMm
        );
        ctx.restore();
      }
    } else if(showDemoColors(svgContent)) {
      // Fallback for SVG-only legacy zones with no frame images assigned:
      // draw crisp high-contrast procedural phase stripes so optical parallax is immediately visible!
      const hueBase = (settings.revealDirection.angle + 195) % 360;
      for (let k = 0; k < nFrames; k++) {
        const strips = generateBottomPoseStripsMm(layout, geo.bboxMm, anchorMm, settings, k);
        const lum = 28 + Math.round((k / Math.max(1, nFrames - 1)) * 52);
        ctx.fillStyle = `hsl(${(hueBase + k * 22) % 360}, 78%, ${lum}%)`;
        ctx.beginPath();
        for (const strip of strips) {
          const [c0, c1, c2, c3] = strip.corners;
          ctx.moveTo(c0.x * pxPerMm, c0.y * pxPerMm);
          ctx.lineTo(c1.x * pxPerMm, c1.y * pxPerMm);
          ctx.lineTo(c2.x * pxPerMm, c2.y * pxPerMm);
          ctx.lineTo(c3.x * pxPerMm, c3.y * pxPerMm);
          ctx.closePath();
        }
        ctx.fill();
      }
    }

    ctx.restore();
  }

  const splitInk=await renderRegisteredInkLayer({...params,includeRegistrationMarks:false});
  if(splitInk)ctx.drawImage(splitInk,0,0);

  // Registration marks strictly in outer print margin
  if (includeRegistrationMarks) {
    drawRegistrationMarksOnCanvas(ctx, layout, pxPerMm, "BOTTOM ART", "#111827");
  }

  return { canvas, layout };
}

/**
 * Renders the EXACT matching Top Slit Mask onto a Canvas (opaque black bars, transparent alpha=0 slits).
 * Used identically by 2D Viewer Path Preview and 3D Walkaround top plate!
 */
export function renderTopMaskCanvas(params: {
  svgContent: string | null;
  zones: SVGZoneInfo[];
  zoneSettings: Record<string, ZoneSettings>;
  printSpec: PrintSpec;
  commonAnchor: Point2D;
  pxPerMm: number;
  includeRegistrationMarks?: boolean;
  soloZoneId?: string | null;
  hiddenZoneIds?: Record<string, boolean>;
  opaqueSurround?: boolean;
  forPrintExport?: boolean;
}): { canvas: HTMLCanvasElement; layout: SheetLayout } {
  const {
    svgContent,
    zones,
    zoneSettings,
    printSpec,
    commonAnchor,
    pxPerMm,
    includeRegistrationMarks = printSpec.includeRegistrationMarks,
    soloZoneId = null,
    hiddenZoneIds = {},
    opaqueSurround = false,
    forPrintExport = false,
  } = params;

  const layout = computeSheetLayout(svgContent, {
    ...printSpec,
    includeRegistrationMarks,
  });
  const geometries = extractAllZoneGeometriesMm(svgContent, layout);
  const anchorMm = svgPointToMm(commonAnchor, layout);

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(64, Math.round(layout.totalWidthMm * pxPerMm));
  canvas.height = Math.max(64, Math.round(layout.totalHeightMm * pxPerMm));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to allocate top-mask 2D canvas.");

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const solidRibs=svgContent?.includes(POND_MARKER)||svgContent?.includes('data-inthebox-otb-fireflies="true"')||svgContent?.includes('data-inthebox-threshold="true"')||svgContent?.includes('data-inthebox-lyric-study="true"')||svgContent?.includes('data-inthebox-abyss-study="true"');
  if (opaqueSurround || solidRibs) {
    // Optional dark matte mask surround (leaving margin transparent for registration alignment)
    ctx.fillStyle = solidRibs || svgContent?.includes("data-inthebox-phase-field=") ? "#090a0d" : "rgba(8, 10, 15, 0.92)";
    ctx.fillRect(
      layout.artRectMm.x * pxPerMm,
      layout.artRectMm.y * pxPerMm,
      layout.artRectMm.width * pxPerMm,
      layout.artRectMm.height * pxPerMm
    );
  }

  const activeZones = getOrderedActiveZones(zones, zoneSettings, {
    hiddenZoneIds,
    soloZoneId,
    forPrintExport,
  });

  // Render in explicit zOrder: higher zOrder clears any lower zone's mask inside its polygon first!
  for (const z of activeZones) {
    const settings = zoneSettings[z.id];
    const geo = geometries[z.id];
    if (!settings || !geo || geo.polygonMm.length < 3) continue;

    ctx.save();
    tracePolygonOnCanvas(ctx, geo.polygonMm, pxPerMm);
    ctx.clip();

    if(solidRibs && !settings.isStatic){
      // Start with an opaque sheet and punch only the intended slit polygons.
      // Clearing entire squares let the unsliced rear flash through the ribs.
      const box=geo.bboxMm;
      ctx.fillStyle="#06080d";ctx.fillRect(box.x*pxPerMm-2,box.y*pxPerMm-2,box.width*pxPerMm+4,box.height*pxPerMm+4);
      ctx.globalCompositeOperation="destination-out";
      ctx.beginPath();
      for(const {corners} of generateZoneStripsMm(box,anchorMm,settings,"slit")){
        corners.forEach((pt,i)=>i?ctx.lineTo(pt.x*pxPerMm,pt.y*pxPerMm):ctx.moveTo(pt.x*pxPerMm,pt.y*pxPerMm));
        ctx.closePath();
      }
      ctx.fill();
      ctx.restore();
      continue;
    }

    // Clear any underlying zone mask bars inside this zone's footprint (open window)
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "#000000";
    ctx.fillRect(
      geo.bboxMm.x * pxPerMm - 2,
      geo.bboxMm.y * pxPerMm - 2,
      geo.bboxMm.width * pxPerMm + 4,
      geo.bboxMm.height * pxPerMm + 4
    );

    if (!settings.isStatic) {
      // Draw opaque mask bars (leaving transparent slits open!)
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#06080d";
      const bars = generateZoneStripsMm(geo.bboxMm, anchorMm, settings, "bar");
      ctx.beginPath();
      for (const bar of bars) {
        const [c0, c1, c2, c3] = bar.corners;
        ctx.moveTo(c0.x * pxPerMm, c0.y * pxPerMm);
        ctx.lineTo(c1.x * pxPerMm, c1.y * pxPerMm);
        ctx.lineTo(c2.x * pxPerMm, c2.y * pxPerMm);
        ctx.lineTo(c3.x * pxPerMm, c3.y * pxPerMm);
        ctx.closePath();
      }
      ctx.fill();
    }

    ctx.restore();
  }

  if (includeRegistrationMarks) {
    drawRegistrationMarksOnCanvas(ctx, layout, pxPerMm, "TOP SLIT MASK", "#06080d");
  }

  return { canvas, layout };
}

// Reuse exactly the same top alpha clips in the preview, raster and SVG exports.
async function renderRegisteredInkLayer(params:Parameters<typeof renderTopMaskCanvas>[0]){
  const ink=registeredInkSource(params.svgContent);
  const contour=registeredInkSource(params.svgContent,"data-inthebox-offset-ink");
  if(!ink&&!contour)return null;
  const top=renderTopMaskCanvas({...params,includeRegistrationMarks:false,opaqueSurround:true});
  const spec=top.layout.printSpec;
  const bake=(u:string,eyes?:{x:number;y:number}[])=>bakeRegisteredInk(u,top.canvas,top.layout.artRectMm,params.pxPerMm,
    spec.plateGapMm,spec.calibrationDistanceMm??600,eyes);
  const center=ink?await bake(ink):null;
  if(!contour)return center;
  const other=await bake(contour,[-55,-48,-41,41,48,55].map(y=>({x:0,y})));
  if(!center)return other;
  center.getContext("2d")!.drawImage(other,0,0);
  return center;
}

/**
 * Builds the PRINT-READY INTERLACED BOTTOM-ART SVG (Pillar 1 Fix!).
 * Embeds the ACTUAL pose frame images (<image href="data:image/png;base64,..." />) with
 * transparency, palette colors, scale, position, rotation, and exact strip + zone clipping intact!
 * Uses matching physical mm dimensions, origin, and registration marks.
 */
export async function buildBottomArtSvgString(params: {
  projectName: string;
  svgContent: string | null;
  zones: SVGZoneInfo[];
  zoneSettings: Record<string, ZoneSettings>;
  frameSources: Record<string, FrameSource>;
  printSpec: PrintSpec;
  commonAnchor: Point2D;
}): Promise<{ svg: string; embeddedImageCount: number; layout: SheetLayout }> {
  const { projectName, svgContent, zones, zoneSettings, frameSources, printSpec, commonAnchor } =
    params;

  const layout = computeSheetLayout(svgContent, printSpec);
  const rearData=rearCanvasData(svgContent), rearRect=getRearRegistrationRect(layout,layout.artRectMm);
  const rearImage=rearData?`<image x="${rearRect.x}" y="${rearRect.y}" width="${rearRect.width}" height="${rearRect.height}" preserveAspectRatio="none" href="${rearData}"/>`:"";
  const geometries = extractAllZoneGeometriesMm(svgContent, layout);
  const anchorMm = svgPointToMm(commonAnchor, layout);

  // Print exports ALWAYS ignore digital-only solo/hide states
  const activeZones = getOrderedActiveZones(zones, zoneSettings, { forPrintExport: true });

  let defs = "";
  let body = "";
  let embeddedImageCount = 0;

  for (const z of activeZones) {
    const settings = zoneSettings[z.id];
    let geo = geometries[z.id];
    if (!settings || !geo || geo.polygonMm.length < 3) continue;
    const registeredWing = z.originalId === "butterfly-window" && svgContent?.includes('data-inthebox-registered-wing="true"');
    const originalGeo=geo;
    const exact=layout.printSpec.registerRearArtwork;
    const registrationScale = exact || registeredWing || svgContent?.includes('data-inthebox-registered-mural="true"') ? getPrintPerspectiveScale(layout.printSpec) : 1;
    const cx = layout.artRectMm.x + layout.artRectMm.width / 2;
    const cy = layout.artRectMm.y + layout.artRectMm.height / 2;
    const compensated = (x:number,y:number)=>({x:cx+(x-cx)*registrationScale,y:cy+(y-cy)*registrationScale});
    let clipMarkup = geo.svgClipElementMarkup;
    if (registrationScale !== 1) {
      geo = { ...geo, polygonMm: geo.polygonMm.map(q=>compensated(q.x,q.y)), bboxMm: {
        ...compensated(geo.bboxMm.x,geo.bboxMm.y),width:geo.bboxMm.width*registrationScale,height:geo.bboxMm.height*registrationScale,
      }};
      clipMarkup = `<path d="M${geo.polygonMm.map(q=>`${q.x.toFixed(3)},${q.y.toFixed(3)}`).join(" L")} Z"/>`;
    }

    const extended=phaseRearBleed(geo,svgContent,registrationScale);
    if(extended!==geo){
      geo=extended;
      clipMarkup=`<path d="M${geo.polygonMm.map(q=>`${q.x.toFixed(3)},${q.y.toFixed(3)}`).join(" L")} Z"/>`;
    }

    const zoneClipId = `zone-clip-${z.id}`;
    defs += `
    <clipPath id="${zoneClipId}">
      ${clipMarkup}
    </clipPath>`;

    const rawUrls = getZoneFrameUrls(settings, frameSources);
    const source = settings.sourceId ? frameSources[settings.sourceId] : null;
    const bakedUrls = await Promise.all(
      rawUrls.map((u) => bakePaletteIntoDataUrl(u, settings.palette))
    );

    // Paper backing inside higher z-order zone so lower zones don't bleed through transparent pixels
    let zoneContent = `
      <rect x="${(geo.bboxMm.x - 1).toFixed(3)}" y="${(geo.bboxMm.y - 1).toFixed(3)}" width="${(
      geo.bboxMm.width + 2
    ).toFixed(3)}" height="${(geo.bboxMm.height + 2).toFixed(3)}" fill="${
      layout.printSpec.paperColor || "#ffffff"
    }" />`;

    zoneContent+=rearImage;
    if (settings.isStatic) {
      if (bakedUrls.length > 0) {
        const placement = computeFramePlacementMm(
          exact ? originalGeo.bboxMm : geo.bboxMm,
          layout.artRectMm,
          anchorMm,
          source?.width || 400,
          source?.height || 400,
          settings
        );
        if(exact&&registrationScale!==1){
          const center=getRearRegistrationRect(layout,{x:placement.centerXMm,y:placement.centerYMm,width:placement.widthMm,height:placement.heightMm});
          Object.assign(placement,{centerXMm:center.x,centerYMm:center.y,widthMm:center.width,heightMm:center.height});
        }
        const imgX = placement.centerXMm - placement.widthMm / 2;
        const imgY = placement.centerYMm - placement.heightMm / 2;
        const rotAttr =
          Math.abs(placement.rotationDeg) > 0.01
            ? ` transform="rotate(${placement.rotationDeg.toFixed(3)} ${placement.centerXMm.toFixed(
                3
              )} ${placement.centerYMm.toFixed(3)})"`
            : "";
        zoneContent += `
      <image href="${bakedUrls[0]}" xlink:href="${bakedUrls[0]}" x="${imgX.toFixed(3)}" y="${imgY.toFixed(
          3
        )}" width="${placement.widthMm.toFixed(3)}" height="${placement.heightMm.toFixed(
          3
        )}" preserveAspectRatio="none" opacity="${placement.opacity.toFixed(3)}"${rotAttr} />`;
        embeddedImageCount++;
      } else {
        zoneContent += `
      ${geo.svgClipElementMarkup.replace(
          'fill="#000000"',
          `fill="${geo.rawFill !== "none" ? geo.rawFill : "#111827"}"`
        )}`;
      }
    } else if (bakedUrls.length > 0) {
      const nFrames = Math.max(1, Math.round(settings.frameCount || 6));
      const placement = computeFramePlacementMm(
        exact ? originalGeo.bboxMm : geo.bboxMm,
        layout.artRectMm,
        anchorMm,
        source?.width || 400,
        source?.height || 400,
        settings
      );
      if (registrationScale !== 1) {
        const center = compensated(placement.centerXMm,placement.centerYMm);
        placement.centerXMm=center.x;placement.centerYMm=center.y;
        placement.widthMm*=registrationScale;placement.heightMm*=registrationScale;
      }
      const imgX = placement.centerXMm - placement.widthMm / 2;
      const imgY = placement.centerYMm - placement.heightMm / 2;
      const rotAttr =
        Math.abs(placement.rotationDeg) > 0.01
          ? ` transform="rotate(${placement.rotationDeg.toFixed(3)} ${placement.centerXMm.toFixed(
              3
            )} ${placement.centerYMm.toFixed(3)})"`
          : "";

      for (let k = 0; k < nFrames; k++) {
        const strips = generateBottomPoseStripsMm(layout, geo.bboxMm, anchorMm, settings, k);
        if (strips.length === 0) continue;

        const stripPathD = strips
          .map((s) => {
            const [c0, c1, c2, c3] = s.corners;
            return `M ${c0.x.toFixed(3)} ${c0.y.toFixed(3)} L ${c1.x.toFixed(3)} ${c1.y.toFixed(
              3
            )} L ${c2.x.toFixed(3)} ${c2.y.toFixed(3)} L ${c3.x.toFixed(3)} ${c3.y.toFixed(3)} Z`;
          })
          .join(" ");

        const poseClipId = `pose-clip-${z.id}-f${k}`;
        defs += `
    <clipPath id="${poseClipId}">
      <path d="${stripPathD}" />
    </clipPath>`;

        const frameHref = bakedUrls[k % bakedUrls.length];
        zoneContent += `
      <g id="zone-${z.id}-pose-${k + 1}" clip-path="url(#${poseClipId})">
        <image href="${frameHref}" xlink:href="${frameHref}" x="${imgX.toFixed(3)}" y="${imgY.toFixed(
          3
        )}" width="${placement.widthMm.toFixed(3)}" height="${placement.heightMm.toFixed(
          3
        )}" preserveAspectRatio="none" opacity="${placement.opacity.toFixed(3)}"${rotAttr} />
      </g>`;
        embeddedImageCount++;
      }
    } else if(showDemoColors(svgContent)) {
      // Fallback vector phase stripes when a zone has no frame source assigned
      const nFrames = Math.max(1, Math.round(settings.frameCount || 6));
      const hueBase = (settings.revealDirection.angle + 195) % 360;
      for (let k = 0; k < nFrames; k++) {
        const strips = generateBottomPoseStripsMm(layout, geo.bboxMm, anchorMm, settings, k);
        if (strips.length === 0) continue;
        const stripPathD = strips
          .map((s) => {
            const [c0, c1, c2, c3] = s.corners;
            return `M ${c0.x.toFixed(3)} ${c0.y.toFixed(3)} L ${c1.x.toFixed(3)} ${c1.y.toFixed(
              3
            )} L ${c2.x.toFixed(3)} ${c2.y.toFixed(3)} L ${c3.x.toFixed(3)} ${c3.y.toFixed(3)} Z`;
          })
          .join(" ");
        const lum = 28 + Math.round((k / Math.max(1, nFrames - 1)) * 52);
        zoneContent += `
      <path d="${stripPathD}" fill="hsl(${(hueBase + k * 22) % 360}, 78%, ${lum}%)" />`;
      }
    }

    body += `
  <!-- Zone: ${settings.zoneName} | Angle: ${settings.revealDirection.angle}° | Pitch: ${getEffectivePitchMm(
      settings
    ).toFixed(2)}mm | Slit: ${getEffectiveSlitWidthMm(settings).toFixed(2)}mm | Z-Order: ${
      settings.zOrder ?? 0
    } -->
  <g id="bottom-zone-${z.id}" clip-path="url(#${zoneClipId})">${zoneContent}
  </g>`;
  }

  const registeredInk=await renderRegisteredInkLayer({svgContent,zones,zoneSettings,printSpec,commonAnchor,forPrintExport:true,
    pxPerMm:Math.min(printSpec.dpi/25.4,4096/Math.max(layout.totalWidthMm,layout.totalHeightMm))});
  if(registeredInk){
    body+=`<image id="registered-ink" width="${layout.totalWidthMm}" height="${layout.totalHeightMm}" href="${registeredInk.toDataURL("image/png")}"/>`;
    embeddedImageCount++;
  }

  const regMarks = buildRegistrationMarksSvg(layout, "BOTTOM ART", "#111827");

  const svg = `<?xml version="1.0" encoding="utf-8"?>
<!-- [INTHE] BOX Print Export: Interlaced Bottom Artwork (No Top Mask / No UI Overlays) -->
<!-- Project: ${projectName} | Sheet: ${layout.totalWidthMm.toFixed(2)}mm x ${layout.totalHeightMm.toFixed(
    2
  )}mm | Art Area: ${layout.printSpec.widthMm}mm x ${layout.printSpec.heightMm}mm -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${layout.totalWidthMm.toFixed(
    3
  )}mm" height="${layout.totalHeightMm.toFixed(
    3
  )}mm" viewBox="0 0 ${layout.totalWidthMm.toFixed(3)} ${layout.totalHeightMm.toFixed(3)}">
  <defs>${defs}
  </defs>
  <rect id="paper-substrate" x="0" y="0" width="${layout.totalWidthMm.toFixed(
    3
  )}" height="${layout.totalHeightMm.toFixed(3)}" fill="${
    layout.printSpec.paperColor || "#ffffff"
  }" />
  ${rearImage}
  <g id="interlaced-bottom-artwork">${body}
  </g>
  ${regMarks}
</svg>`;

  return { svg, embeddedImageCount, layout };
}

/**
 * Builds the SEPARATE, CUT-READY TOP SLIT MASK SVG matching the exact physical dimensions,
 * origin, and registration marks of the Bottom-Art SVG and PNG!
 * - mode "standard": uses SVG clipPaths + opaque bars (ideal for printing onto clear acetate/transparency film)
 * - mode "cricut": mathematically clips slit/bar vector paths directly to zone polygons with ZERO clipPaths (Cricut / laser ready)
 */
const svgClosedPolygon=(points:Point2D[])=>`M${points.map(p=>`${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(" L")} Z`;
function sliceClosedPolygon(points:Point2D[],nx:number,ny:number,edge:number,keepGreater:boolean){
  const dot=(p:Point2D)=>p.x*nx+p.y*ny-edge;
  const keep=(q:number)=>keepGreater?q>=-1e-9:q<=1e-9;
  const out:Point2D[]=[];
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],p=dot(a),q=dot(b);
    if(keep(p))out.push(a);
    if(keep(p)!==keep(q)){const t=p/(p-q);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}
  }
  return out;
}

export function buildTopMaskSvgString(params: {
  projectName: string;
  svgContent: string | null;
  zones: SVGZoneInfo[];
  zoneSettings: Record<string, ZoneSettings>;
  printSpec: PrintSpec;
  commonAnchor: Point2D;
  mode: "standard" | "cricut";
  cutStyle?: "bars" | "slits";
}): { svg: string; layout: SheetLayout; pathCount: number } {
  const {
    projectName,
    svgContent,
    zones,
    zoneSettings,
    printSpec,
    commonAnchor,
    mode,
    cutStyle = "bars",
  } = params;

  const layout = computeSheetLayout(svgContent, printSpec);
  const geometries = extractAllZoneGeometriesMm(svgContent, layout);
  const anchorMm = svgPointToMm(commonAnchor, layout);
  const activeZones = getOrderedActiveZones(zones, zoneSettings, { forPrintExport: true });

  let defs = "";
  let body = "";
  let pathCount = 0;

  for (let idx = 0; idx < activeZones.length; idx++) {
    const z = activeZones[idx];
    const settings = zoneSettings[z.id];
    const geo = geometries[z.id];
    if (!settings || !geo || geo.polygonMm.length < 3) continue;

    if(cutStyle==="slits"&&(svgContent?.includes(POND_MARKER)||svgContent?.includes('data-inthebox-phase-field="bone-eclipse"'))){
      const cut=(p:Point2D[])=>{
        if(p.length<3)return;
        body+=`<path d="${svgClosedPolygon(p)}" fill="#000000" />`;
        pathCount++;
      };
      if(settings.isStatic)cut(geo.polygonMm);
      else {
        const a=(settings.revealDirection?.angle??0)*Math.PI/180,nx=Math.cos(a),ny=Math.sin(a);
        const dot=(p:Point2D)=>p.x*nx+p.y*ny;
        for(const strip of generateZoneStripsMm(geo.bboxMm,anchorMm,settings,"slit")){
          const ends=strip.corners.map(dot),lo=Math.min(...ends),hi=Math.max(...ends);
          cut(sliceClosedPolygon(sliceClosedPolygon(geo.polygonMm,nx,ny,lo,true),nx,ny,hi,false));
        }
      }
      continue;
    }

    if (settings.isStatic) {
      // Static region has an open window in the top mask (no opaque bars)
      body += `
  <!-- Static Open Window: ${settings.zoneName} (no barrier bars) -->`;
      continue;
    }

    if (mode === "standard") {
      // For printing onto transparency film: opaque black bars clipped to zone polygon,
      // with higher z-order zones masking out lower zones cleanly via SVG <mask>
      const clipId = `mask-zone-clip-${z.id}`;
      defs += `
    <clipPath id="${clipId}">
      ${geo.svgClipElementMarkup}
    </clipPath>`;

      // Punch out any higher-zOrder zone overlapping this zone so higher zOrder wins the physical mask
      const higherZones = activeZones.slice(idx + 1).filter((hz) => geometries[hz.id]);
      let maskAttr = "";
      if (higherZones.length > 0) {
        const punchMaskId = `punch-mask-${z.id}`;
        const punchShapes = higherZones
          .map(
            (hz) => `
      ${geometries[hz.id].svgClipElementMarkup.replace(/fill="[^"]*"/g, 'fill="#000000"')}`
          )
          .join("");
        defs += `
    <mask id="${punchMaskId}">
      <rect x="0" y="0" width="${layout.totalWidthMm.toFixed(3)}" height="${layout.totalHeightMm.toFixed(
          3
        )}" fill="#ffffff" />${punchShapes}
    </mask>`;
        maskAttr = ` mask="url(#${punchMaskId})"`;
      }

      const kind = cutStyle === "slits" ? "slit" : "bar";
      const strips = generateZoneStripsMm(geo.bboxMm, anchorMm, settings, kind);
      pathCount += strips.length;

      const d = strips
        .map((s) => {
          const [c0, c1, c2, c3] = s.corners;
          return `M ${c0.x.toFixed(3)} ${c0.y.toFixed(3)} L ${c1.x.toFixed(3)} ${c1.y.toFixed(
            3
          )} L ${c2.x.toFixed(3)} ${c2.y.toFixed(3)} L ${c3.x.toFixed(3)} ${c3.y.toFixed(3)} Z`;
        })
        .join(" ");

      body += `
  <!-- Top Mask Zone: ${settings.zoneName} | Angle: ${settings.revealDirection.angle}° | Pitch: ${getEffectivePitchMm(
        settings
      ).toFixed(2)}mm | Slit: ${getEffectiveSlitWidthMm(settings).toFixed(2)}mm -->
  <g id="top-mask-zone-${z.id}" clip-path="url(#${clipId})"${maskAttr}>
    <path d="${d}" fill="${cutStyle === "slits" ? "none" : "#000000"}" stroke="${
        cutStyle === "slits" ? "#ff0055" : "none"
      }" stroke-width="${cutStyle === "slits" ? "0.25" : "0"}" />
  </g>`;
    } else {
      // Cricut / Laser Cut-Ready mode: mathematically clipped raw cut segments (zero clipPaths!)
      const kind = cutStyle === "slits" ? "slit" : "bar";
      const strips = generateZoneStripsMm(geo.bboxMm, anchorMm, settings, kind);
      const clippedSegments: LineCoords[] = [];
      strips.forEach((s) => {
        const segs = clipLineToPolygon(s.centerLine, geo.polygonMm);
        clippedSegments.push(...segs);
      });
      pathCount += clippedSegments.length;

      const d = clippedSegments
        .map(
          (s) =>
            `M ${s.x1.toFixed(3)} ${s.y1.toFixed(3)} L ${s.x2.toFixed(3)} ${s.y2.toFixed(3)}`
        )
        .join(" ");

      const strokeW =
        cutStyle === "slits"
          ? Math.max(0.25, getEffectiveSlitWidthMm(settings))
          : Math.max(0.25, getEffectivePitchMm(settings) - getEffectiveSlitWidthMm(settings));

      // Also include crisp outer contour for alignment/cutting
      const polyD =
        geo.polygonMm
          .map((p, pIdx) => `${pIdx === 0 ? "M" : "L"} ${p.x.toFixed(3)} ${p.y.toFixed(3)}`)
          .join(" ") + " Z";

      body += `
  <!-- Cricut Cut-Ready Zone: ${settings.zoneName} (${settings.revealDirection.angle}°) -->
  <g id="cricut-zone-${z.id}">
    <path d="${polyD}" fill="none" stroke="#64748b" stroke-width="0.25" />
    <path d="${d}" fill="none" stroke="${
        cutStyle === "slits" ? "#ff0055" : "#000000"
      }" stroke-width="${strokeW.toFixed(3)}" stroke-linecap="butt" />
  </g>`;
    }
  }

  const regMarks = buildRegistrationMarksSvg(layout, "TOP SLIT MASK", "#000000");

  const svg = `<?xml version="1.0" encoding="utf-8"?>
<!-- [INTHE] BOX Print Export: Top Slit Mask (${mode.toUpperCase()} / ${cutStyle.toUpperCase()}) -->
<!-- Project: ${projectName} | Sheet: ${layout.totalWidthMm.toFixed(2)}mm x ${layout.totalHeightMm.toFixed(
    2
  )}mm | Art Area: ${layout.printSpec.widthMm}mm x ${layout.printSpec.heightMm}mm -->
<svg xmlns="http://www.w3.org/2000/svg" width="${layout.totalWidthMm.toFixed(
    3
  )}mm" height="${layout.totalHeightMm.toFixed(
    3
  )}mm" viewBox="0 0 ${layout.totalWidthMm.toFixed(3)} ${layout.totalHeightMm.toFixed(3)}">
  <defs>${defs}
  </defs>
  <g id="top-slit-mask">${body}
  </g>
  ${regMarks}
</svg>`;

  return { svg, layout, pathCount };
}

/**
 * Samples a ViewerPath at normalized progress t in [0, 1] using arc-length parameterization
 * so speed along any polyline/drawn route is physically uniform.
 */
export function sampleViewerPathAtT(
  path: ViewerPath,
  tInput: number
): { xMm: number; yMm: number; viewingDistanceMm: number } {
  const t = Math.max(0, Math.min(1, tInput));
  const pts = path.waypoints;
  if (!pts || pts.length === 0) {
    return { xMm: 0, yMm: 0, viewingDistanceMm: path.viewingDistanceMm || 600 };
  }
  if (pts.length === 1) {
    return { xMm: pts[0].xMm, yMm: pts[0].yMm, viewingDistanceMm: path.viewingDistanceMm || 600 };
  }

  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1].xMm - pts[i].xMm;
    const dy = pts[i + 1].yMm - pts[i].yMm;
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    totalLen += len;
  }

  if (totalLen < 1e-6) {
    return { xMm: pts[0].xMm, yMm: pts[0].yMm, viewingDistanceMm: path.viewingDistanceMm || 600 };
  }

  const targetDist = t * totalLen;
  let accum = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const len = segLengths[i];
    if (accum + len >= targetDist || i === segLengths.length - 1) {
      const localT = len > 1e-6 ? (targetDist - accum) / len : 0;
      return {
        xMm: pts[i].xMm + (pts[i + 1].xMm - pts[i].xMm) * localT,
        yMm: pts[i].yMm + (pts[i + 1].yMm - pts[i].yMm) * localT,
        viewingDistanceMm: path.viewingDistanceMm || 600,
      };
    }
    accum += len;
  }

  const last = pts[pts.length - 1];
  return { xMm: last.xMm, yMm: last.yMm, viewingDistanceMm: path.viewingDistanceMm || 600 };
}

/**
 * Computes analytical optical diagnostics for every active zone at a given viewer position
 * (viewerXMm, viewerYMm, viewingDistanceMm) and plate gap (gapMm).
 * Identifies exact visible pose(s), purity %, adjacent-pose leakage %, and perspective fan!
 */
export function analyzeOpticalStateAtViewer(params: {
  svgContent: string | null;
  zones: SVGZoneInfo[];
  zoneSettings: Record<string, ZoneSettings>;
  printSpec: PrintSpec;
  viewerXMm: number; // viewer X relative to artwork center (mm)
  viewerYMm: number; // viewer Y relative to artwork center (mm)
  viewingDistanceMm: number; // perpendicular eye distance from bottom plate (mm)
  gapMm: number; // plate gap between bottom art and top slit mask (mm)
  soloZoneId?: string | null;
  hiddenZoneIds?: Record<string, boolean>;
}): ZoneOpticalDiagnostic[] {
  const {
    svgContent,
    zones,
    zoneSettings,
    printSpec,
    viewerXMm,
    viewerYMm,
    viewingDistanceMm,
    gapMm,
    soloZoneId = null,
    hiddenZoneIds = {},
  } = params;

  const layout = computeSheetLayout(svgContent, printSpec);
  const geometries = extractAllZoneGeometriesMm(svgContent, layout);
  const active = getOrderedActiveZones(zones, zoneSettings, {
    hiddenZoneIds,
    soloZoneId,
    forPrintExport: false,
  });

  const artCenterX = layout.artRectMm.x + layout.artRectMm.width / 2;
  const artCenterY = layout.artRectMm.y + layout.artRectMm.height / 2;
  const safeD = Math.max(gapMm + 20, viewingDistanceMm);
  const parallaxFactor = gapMm <= 1e-6 ? 0 : gapMm / (safeD - gapMm);

  const diagnostics: ZoneOpticalDiagnostic[] = [];
  const printScale = getPrintPerspectiveScale(printSpec);

  for (const z of active) {
    const settings = zoneSettings[z.id];
    const geo = geometries[z.id];
    if (!settings || !geo) continue;

    const cx = geo.bboxMm.x + geo.bboxMm.width / 2;
    const cy = geo.bboxMm.y + geo.bboxMm.height / 2;
    // Zone center relative to artwork center
    const ptX = cx - artCenterX;
    const ptY = cy - artCenterY;

    const angleDeg = settings.revealDirection?.angle ?? 0;
    const angleRad = (angleDeg * Math.PI) / 180;
    const nx = Math.cos(angleRad);
    const ny = Math.sin(angleRad);

    const nFrames = Math.max(1, Math.round(settings.frameCount || 6));
    const pitchMm = getEffectivePitchMm(settings);
    const slitWidthMm = getEffectiveSlitWidthMm(settings);
    const poseStripW = (pitchMm * printScale) / nFrames;

    // Exact ray shift from top mask point P_t to bottom art point P_b:
    // P_b - P_t = (gap / (D - gap)) * (P_t - E)
    const dX = (1 + parallaxFactor - printScale) * ptX - parallaxFactor * viewerXMm;
    const dY = (1 + parallaxFactor - printScale) * ptY - parallaxFactor * viewerYMm;
    const remainingFan = 1 + parallaxFactor - printScale;
    const shiftAlongNormalMm = dX * nx + dY * ny;

    // Because pose k sits at s = (m + phase - k/N) * pitch,
    // a negative shift -k/N * pitch reveals pose k!
    const continuousRaw = -shiftAlongNormalMm / poseStripW;
    const continuousFrame = ((continuousRaw % nFrames) + nFrames) % nFrames;

    // Nearest pose index (centered at integers 0, 1, ..., N-1)
    const primaryPoseIndex = Math.round(continuousFrame) % nFrames;

    // Compute exact slit-window overlap with primary pose strip vs adjacent pose strips!
    const projectedSlitWidth = slitWidthMm * (printSpec.calibrationDistanceMm ? 1 + parallaxFactor : 1);
    const slitHalf = projectedSlitWidth / 2;
    const stripHalf = poseStripW / 2;

    // Signed distance from primary pose center (in mm)
    let fracDiff = continuousFrame - primaryPoseIndex;
    if (fracDiff > nFrames / 2) fracDiff -= nFrames;
    if (fracDiff < -nFrames / 2) fracDiff += nFrames;
    const offsetMm = fracDiff * poseStripW;

    // Overlap between slit interval [offsetMm - slitHalf, offsetMm + slitHalf]
    // and primary pose strip [-stripHalf, +stripHalf]
    const overlapStart = Math.max(-stripHalf, offsetMm - slitHalf);
    const overlapEnd = Math.min(stripHalf, offsetMm + slitHalf);
    const primaryOverlapMm = Math.max(0, overlapEnd - overlapStart);
    const primaryPurity = Math.max(0, Math.min(1, primaryOverlapMm / Math.max(1e-5, projectedSlitWidth)));
    const leakageRatio = Math.max(0, 1 - primaryPurity);

    const secondaryPoseIndex =
      fracDiff >= 0 ? (primaryPoseIndex + 1) % nFrames : (primaryPoseIndex - 1 + nFrames) % nFrames;

    // Perspective fan across the span of the zone along its reveal axis
    const zoneSpanAlongNormal =
      Math.abs(geo.bboxMm.width * nx) + Math.abs(geo.bboxMm.height * ny);
    const perspectiveFanMm = Math.abs(remainingFan) * zoneSpanAlongNormal;
    const perspectiveFanFrames = perspectiveFanMm / Math.max(1e-5, poseStripW);

    diagnostics.push({
      zoneId: z.id,
      zoneName: settings.zoneName,
      isStatic: Boolean(settings.isStatic),
      angleDeg,
      frameCount: nFrames,
      pitchMm,
      slitWidthMm,
      shiftMm: shiftAlongNormalMm,
      continuousFrame,
      primaryPoseIndex,
      secondaryPoseIndex,
      primaryPurity: settings.isStatic ? 1 : primaryPurity,
      leakageRatio: settings.isStatic ? 0 : leakageRatio,
      perspectiveFanFrames: settings.isStatic ? 0 : perspectiveFanFrames,
      hasLeakage: !settings.isStatic && (leakageRatio > 0.12 || perspectiveFanFrames > 0.85),
      centerMm: { x: cx, y: cy },
    });
  }

  return diagnostics;
}

/**
 * Computes the 4 physical corner clearances (Z in mm above the flat Z=0 bottom plate)
 * for a 3D top grid pose, and clamps gapMm so no corner ever passes through Z = 0!
 */
export function computeGridCornerGapsMm(
  pose: GridPose3D,
  widthMm: number,
  heightMm: number
): {
  clampedPose: GridPose3D;
  corners: { tl: number; tr: number; bl: number; br: number };
  minGapMm: number;
  wasClamped: boolean;
} {
  const rx = (pose.tiltXDeg * Math.PI) / 180;
  const ry = (pose.tiltYDeg * Math.PI) / 180;
  const rz = (pose.twistZDeg * Math.PI) / 180;

  const cx = Math.cos(rx),
    sx = Math.sin(rx);
  const cy = Math.cos(ry),
    sy = Math.sin(ry);
  const cz = Math.cos(rz),
    sz = Math.sin(rz);

  // Rotation order XYZ matching Three.js Euler(rx, ry, rz, 'XYZ'):
  // Local corners (x, y, 0) -> compute resulting Z offset from center
  const cornerZDelta = (x: number, y: number): number => {
    // Rotate Z (in-plane twist) first or standard XYZ? Use Three.js Euler('XYZ'):
    // Actually for intuitive physical grid manipulation:
    // Apply in-plane twist Z first, then tilt X and tilt Y (Euler 'YXZ' or 'XYZ' - let's use exact Euler('XYZ')
    // matching the 3D mesh rotation!).
    // For Euler('XYZ'), R = Rx * Ry * Rz:
    // Step 1: Rz * [x, y, 0] = [x*cz - y*sz, x*sz + y*cz, 0]
    const x1 = x * cz - y * sz;
    const y1 = x * sz + y * cz;
    // Step 2: Ry * [x1, y1, 0] = [x1*cy, y1, -x1*sy]
    const z2 = -x1 * sy;
    // Step 3: Rx * [x2, y1, z2] -> z = y1*sx + z2*cx
    return y1 * sx + z2 * cx;
  };

  const hw = widthMm / 2;
  const hh = heightMm / 2;

  const dzTL = cornerZDelta(-hw, hh);
  const dzTR = cornerZDelta(hw, hh);
  const dzBL = cornerZDelta(-hw, -hh);
  const dzBR = cornerZDelta(hw, -hh);

  const minDelta = Math.min(dzTL, dzTR, dzBL, dzBR);
  const minAllowedCenterGap = Math.max(0, -minDelta);
  const clampedGap = Math.max(minAllowedCenterGap, pose.gapMm);
  const wasClamped = clampedGap > pose.gapMm + 1e-4;

  const tl = Math.max(0, clampedGap + dzTL);
  const tr = Math.max(0, clampedGap + dzTR);
  const bl = Math.max(0, clampedGap + dzBL);
  const br = Math.max(0, clampedGap + dzBR);

  return {
    clampedPose: { ...pose, gapMm: Number(clampedGap.toFixed(3)) },
    corners: { tl, tr, bl, br },
    minGapMm: Math.min(tl, tr, bl, br),
    wasClamped,
  };
}
