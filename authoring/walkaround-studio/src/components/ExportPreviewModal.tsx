import type { StudioState } from "../utils/walkaroundStudioState";
import { projectStudioInk } from "../utils/studioProjectionPass";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Scissors,
  Download,
  Layers,
  Image as ImageIcon,
  AlertTriangle,
  CheckCircle2,
  Ruler,
  Printer,
  ShieldCheck,
} from "lucide-react";
import {
  FrameSource,
  MaskConflict,
  PrintSpec,
  SVGZoneInfo,
  ZoneSettings,
} from "../types";
import {
  buildBottomArtSvgString,
  buildTopMaskSvgString,
  computeSheetLayout,
  getOrderedActiveZones,
  renderBottomArtCanvas,
  renderTopMaskCanvas,
} from "../utils/interlaceEngine";
import { maskArtwork, paintTopPlate } from "../utils/paintedMask";
import { CruciformIcon } from "./CruciformIcon";

interface ExportPreviewModalProps {
  isOpen: boolean;
  quickPrintBusy?: boolean;
  studio?: StudioState;
  onDownloadPrintPair?: ()=>void;
  onClose: () => void;
  svgContent: string | null;
  zones: SVGZoneInfo[];
  zoneSettings: Record<string, ZoneSettings>;
  frameSources: Record<string, FrameSource>;
  printSpec: PrintSpec;
  onUpdatePrintSpec: (spec: PrintSpec) => void;
  commonAnchor: { x: number; y: number };
  projectName: string;
  conflicts: MaskConflict[];
  showStatus: (text: string, type?: "success" | "error" | "info") => void;
}

export function ExportPreviewModal({
  isOpen,
  quickPrintBusy=false,onDownloadPrintPair,studio,
  onClose,
  svgContent,
  zones,
  zoneSettings,
  frameSources,
  printSpec,
  onUpdatePrintSpec,
  commonAnchor,
  projectName,
  conflicts,
  showStatus,
}: ExportPreviewModalProps) {
  const [viewLayer, setViewLayer] = useState<"bottom" | "mask" | "aligned">("bottom");
  const [maskExportMode, setMaskExportMode] = useState<"standard" | "cricut">("standard");
  const [maskCutStyle, setMaskCutStyle] = useState<"bars" | "slits">("bars");
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>("");
  const [embedSummary, setEmbedSummary] = useState<{
    activeZones: number;
    frameZones: number;
    totalEmbeddedPoses: number;
    sheetW: number;
    sheetH: number;
    pngPxW: number;
    pngPxH: number;
  }>({
    activeZones: 0,
    frameZones: 0,
    totalEmbeddedPoses: 0,
    sheetW: 228,
    sheetH: 228,
    pngPxW: 2693,
    pngPxH: 2693,
  });

  const renderSeqRef = useRef(0);

  // Render preview using the EXACT same interlaceEngine pipeline as the print exports!
  useEffect(() => {
    if (!isOpen || !svgContent || quickPrintBusy) return;
    const seq = ++renderSeqRef.current;
    setIsRendering(true);

    (async () => {
      try {
        const layout = computeSheetLayout(svgContent, printSpec);
        const active = getOrderedActiveZones(zones, zoneSettings, { forPrintExport: true });
        let frameZones = 0;
        let totalEmbeddedPoses = 0;
        for (const z of active) {
          const s = zoneSettings[z.id];
          if (s?.sourceId && frameSources[s.sourceId]) {
            frameZones++;
            totalEmbeddedPoses += s.isStatic ? 1 : Math.max(1, s.frameCount || 6);
          }
        }

        const previewPxPerMm = Math.min(6, Math.max(2.5, 1100 / Math.max(layout.totalWidthMm, layout.totalHeightMm)));

        const bottomRes = await renderBottomArtCanvas({
          svgContent,
          zones,
          zoneSettings,
          frameSources,
          printSpec,
          commonAnchor,
          pxPerMm: previewPxPerMm,
          forPrintExport: true,
        });

        const maskRes = renderTopMaskCanvas({
          svgContent,
          zones,
          zoneSettings,
          printSpec,
          commonAnchor,
          pxPerMm: previewPxPerMm,
          forPrintExport: true,
          opaqueSurround: Boolean(maskArtwork(svgContent)),
        });
        const nativeInk=maskArtwork(svgContent);
        if(nativeInk)await paintTopPlate(maskRes.canvas,nativeInk,layout.artRectMm,previewPxPerMm);
        if(studio?.ink.length)await projectStudioInk(bottomRes.canvas,maskRes.canvas,{widthMm:layout.totalWidthMm,heightMm:layout.totalHeightMm,gapMm:printSpec.plateGapMm},studio);

        if (seq !== renderSeqRef.current) return;

        const out = document.createElement("canvas");
        out.width = bottomRes.canvas.width;
        out.height = bottomRes.canvas.height;
        const ctx = out.getContext("2d");
        if (ctx) {
          if (viewLayer === "bottom") {
            ctx.drawImage(bottomRes.canvas, 0, 0);
          } else if (viewLayer === "mask") {
            // Subtle white backdrop so black cut bars & registration marks read clearly
            ctx.fillStyle = "#f8fafc";
            ctx.fillRect(0, 0, out.width, out.height);
            ctx.drawImage(maskRes.canvas, 0, 0);
          } else {
            ctx.drawImage(bottomRes.canvas, 0, 0);
            ctx.drawImage(maskRes.canvas, 0, 0);
          }
          setPreviewDataUrl(out.toDataURL("image/png"));
        }

        const pxPerMmDpi = printSpec.dpi / 25.4;
        setEmbedSummary({
          activeZones: active.length,
          frameZones,
          totalEmbeddedPoses,
          sheetW: layout.totalWidthMm,
          sheetH: layout.totalHeightMm,
          pngPxW: Math.round(layout.totalWidthMm * pxPerMmDpi),
          pngPxH: Math.round(layout.totalHeightMm * pxPerMmDpi),
        });
      } catch (err) {
        console.error("Print preview render failed:", err);
      } finally {
        if (seq === renderSeqRef.current) setIsRendering(false);
      }
    })();
  }, [isOpen, svgContent, zones, zoneSettings, frameSources, printSpec, commonAnchor, viewLayer,quickPrintBusy,studio]);

  if (!isOpen) return null;

  const safeSlug = projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "scanimation";

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 1. Export Bottom Art Interlaced SVG (with embedded pose images, transparency, clipping, registration marks)
  const handleExportBottomArtSvg = async () => {
    setIsExporting("bottom-svg");
    try {
      if(studio?.ink.some(i=>i.layer==="back")&&svgContent){
        const layout=computeSheetLayout(svgContent,printSpec);
        const pxPerMm=Math.min(printSpec.dpi/25.4,4096/Math.max(layout.totalWidthMm,layout.totalHeightMm));
        const params={svgContent,zones,zoneSettings,frameSources,printSpec,commonAnchor,pxPerMm,forPrintExport:true};
        const rear=await renderBottomArtCanvas(params);
        const front=renderTopMaskCanvas({...params,opaqueSurround:Boolean(maskArtwork(svgContent))});
        await projectStudioInk(rear.canvas,front.canvas,{widthMm:layout.totalWidthMm,heightMm:layout.totalHeightMm,gapMm:printSpec.plateGapMm},studio);
        const w=layout.totalWidthMm,h=layout.totalHeightMm;
        const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" preserveAspectRatio="none" href="${rear.canvas.toDataURL("image/png")}"/></svg>`;
        triggerDownload(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}),`${safeSlug}-bottom-art-projected.svg`);
        showStatus("Bottom-art SVG includes the projected rear poses as an embedded raster.","success");return;
      }
      const { svg, embeddedImageCount } = await buildBottomArtSvgString({
        projectName,
        svgContent,
        zones,
        zoneSettings,
        frameSources,
        printSpec,
        commonAnchor,
      });
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      triggerDownload(blob, `${safeSlug}-bottom-art-interlaced.svg`);
      showStatus(
        `Exported Interlaced Bottom-Art SVG (${embeddedImageCount} embedded pose layers, ${embedSummary.sheetW.toFixed(
          1
        )}×${embedSummary.sheetH.toFixed(1)}mm).`,
        "success"
      );
    } catch (err: any) {
      showStatus(`Bottom-art SVG export failed: ${err?.message}`, "error");
    } finally {
      setIsExporting(null);
    }
  };

  // 2. Export Bottom-Art-Only Print PNG (NO mask, NO UI overlays, exact DPI + registration marks)
  const handleExportBottomArtPng = async () => {
    setIsExporting("bottom-png");
    try {
      // Cap extreme canvas dimensions gently for browser memory safety while honoring requested DPI
      const layout = computeSheetLayout(svgContent, printSpec);
      const requestedPxPerMm = printSpec.dpi / 25.4;
      const maxCanvasSide = 4096;
      const maxDimMm = Math.max(layout.totalWidthMm, layout.totalHeightMm);
      const pxPerMm =
        maxDimMm * requestedPxPerMm > maxCanvasSide
          ? maxCanvasSide / maxDimMm
          : requestedPxPerMm;

      const { canvas } = await renderBottomArtCanvas({
        svgContent,
        zones,
        zoneSettings,
        frameSources,
        printSpec,
        commonAnchor,
        pxPerMm,
        forPrintExport: true,
      });

      if(studio?.ink.length){
        const mask=renderTopMaskCanvas({svgContent,zones,zoneSettings,printSpec,commonAnchor,pxPerMm,forPrintExport:true,opaqueSurround:Boolean(maskArtwork(svgContent))});
        await projectStudioInk(canvas,mask.canvas,{widthMm:layout.totalWidthMm,heightMm:layout.totalHeightMm,gapMm:printSpec.plateGapMm},studio);
      }
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encoding failed"))), "image/png");
      });
      triggerDownload(blob, `${safeSlug}-bottom-art-${printSpec.dpi}dpi.png`);
      showStatus(
        `Exported Bottom-Art-Only PNG (${canvas.width}×${canvas.height}px, no mask/UI overlays).`,
        "success"
      );
    } catch (err: any) {
      showStatus(`Bottom-art PNG export failed: ${err?.message}`, "error");
    } finally {
      setIsExporting(null);
    }
  };

  const paintedArt = maskArtwork(svgContent);
  const hasPaintedTop=Boolean(paintedArt||studio?.ink.some(i=>i.layer==="front"));
  const handleExportPaintedTop = async () => {
    if (!hasPaintedTop) return;
    setIsExporting("painted-top");
    try {
      const dims = computeSheetLayout(svgContent, printSpec);
      const density = Math.min(printSpec.dpi / 25.4, 4096 / Math.max(dims.totalWidthMm,dims.totalHeightMm));
      const {canvas,layout}=renderTopMaskCanvas({
        svgContent,zones,zoneSettings,printSpec,commonAnchor,pxPerMm:density,opaqueSurround:Boolean(paintedArt),forPrintExport:true,
      });
      if(paintedArt)await paintTopPlate(canvas,paintedArt,layout.artRectMm,density);
      if(studio?.ink.length){
        const dummy=document.createElement("canvas");dummy.width=canvas.width;dummy.height=canvas.height;
        await projectStudioInk(dummy,canvas,{widthMm:layout.totalWidthMm,heightMm:layout.totalHeightMm,gapMm:printSpec.plateGapMm},{...studio,ink:studio.ink.filter(i=>i.layer==="front")});
      }
      const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("PNG encoding failed")),"image/png"));
      triggerDownload(png,`${safeSlug}-painted-top-clear-slits.png`);
      showStatus(`Painted top, ${layout.totalWidthMm.toFixed(1)} × ${layout.totalHeightMm.toFixed(1)} mm. Slits are transparent. White ribs require opaque white material or ink.`,"success");
    } catch (error) {
      showStatus(error instanceof Error ? error.message : "Could not export the painted top.","error");
    } finally {setIsExporting(null);}
  };

  // 3. Export Separate Cut-Ready Top Slit Mask SVG (matching exact mm dimensions, origin, registration marks)
  const handleExportTopMaskSvg = () => {
    setIsExporting("top-mask");
    try {
      const { svg, pathCount } = buildTopMaskSvgString({
        projectName,
        svgContent,
        zones,
        zoneSettings,
        printSpec,
        commonAnchor,
        mode: maskExportMode,
        cutStyle: maskCutStyle,
      });
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      triggerDownload(blob, `${safeSlug}-top-slit-mask-${maskExportMode}.svg`);
      showStatus(
        `Exported Top Slit Mask SVG (${maskExportMode.toUpperCase()}, ${pathCount} slit/bar elements, ${embedSummary.sheetW.toFixed(
          1
        )}×${embedSummary.sheetH.toFixed(1)}mm).`,
        "success"
      );
    } catch (err: any) {
      showStatus(`Top mask SVG export failed: ${err?.message}`, "error");
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/90">
      <div className="bg-[#0c0c0c] border border-[#262626] rounded-xl w-full max-w-6xl h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="h-14 border-b border-[#262626] bg-black px-4 md:px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <CruciformIcon className="w-5 h-5 text-[#00f0ff]" glow />
            <div>
              <h2 className="text-xs font-mono font-bold tracking-widest text-[#00f0ff] uppercase">
                [INTHE] PRINT EXPORT &amp; PHYSICAL REGISTRATION WORKBENCH
              </h2>
              <p className="text-[10px] text-stone-500 font-mono uppercase truncate max-w-md">
                {projectName} // SHEET {embedSummary.sheetW.toFixed(1)}×{embedSummary.sheetH.toFixed(1)}MM //{" "}
                {embedSummary.totalEmbeddedPoses} EMBEDDED POSES
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close print export"
            className="p-1.5 rounded bg-[#121212] hover:bg-[#1a1a1a] border border-[#262626] text-stone-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden bg-[#0a0a0a]">
          {/* Left Column: Physical Print Spec & Export Settings */}
          <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-[#262626] bg-black flex flex-col overflow-y-auto p-3.5 gap-4 shrink-0">
            {/* Print Integrity Notice */}
            <div className="p-2.5 rounded bg-emerald-950/30 border border-emerald-500/30 text-[9px] font-mono text-emerald-200 leading-relaxed flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-emerald-300 uppercase block">SHARED PRINT ENGINE</strong>
                Bottom-Art SVG, Bottom-Art PNG, and Top-Mask SVG share identical physical{" "}
                <strong>mm</strong> dimensions, origin, and registration marks. Digital-only states (Solo, 3D tilt/twist, debug overlays) are strictly excluded.
              </div>
            </div>

            {conflicts.length > 0 && (
              <div className="p-2.5 rounded bg-amber-950/40 border border-amber-500/40 text-[9px] font-mono text-amber-200 leading-relaxed flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-300 uppercase block">
                    {conflicts.length} OVERLAP CONFLICT{conflicts.length > 1 ? "S" : ""}
                  </strong>
                  Higher z-order zone claims the physical mask and bottom strips in overlapping areas.
                </div>
              </div>
            )}

            {/* Physical Sheet Dimensions */}
            <div className="p-3 rounded bg-[#0c0c0c] border border-[#262626] flex flex-col gap-2.5">
              <div className="text-[9.5px] font-mono font-bold text-[#00f0ff] uppercase flex items-center gap-1.5">
                <Ruler className="w-3.5 h-3.5" />
                <span>PHYSICAL PRINT DIMENSIONS</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[9px] font-mono">
                <label className="flex flex-col gap-0.5 text-stone-400">
                  <span>ART WIDTH (MM)</span>
                  <input
                    type="number"
                    min="20"
                    max="1000"
                    value={printSpec.widthMm}
                    onChange={(e) =>
                      onUpdatePrintSpec({
                        ...printSpec,
                        widthMm: Math.max(20, parseFloat(e.target.value) || 200),
                      })
                    }
                    className="bg-[#121212] border border-[#262626] rounded px-2 py-1 text-stone-100"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-stone-400">
                  <span>ART HEIGHT (MM)</span>
                  <input
                    type="number"
                    min="20"
                    max="1000"
                    value={printSpec.heightMm}
                    onChange={(e) =>
                      onUpdatePrintSpec({
                        ...printSpec,
                        heightMm: Math.max(20, parseFloat(e.target.value) || 200),
                      })
                    }
                    className="bg-[#121212] border border-[#262626] rounded px-2 py-1 text-stone-100"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-stone-400">
                  <span>REG MARGIN (MM)</span>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={printSpec.marginMm}
                    onChange={(e) =>
                      onUpdatePrintSpec({
                        ...printSpec,
                        marginMm: Math.max(0, parseFloat(e.target.value) || 0),
                      })
                    }
                    className="bg-[#121212] border border-[#262626] rounded px-2 py-1 text-stone-100"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-stone-400">
                  <span>PNG PRINT DPI</span>
                  <select
                    value={printSpec.dpi}
                    onChange={(e) =>
                      onUpdatePrintSpec({ ...printSpec, dpi: parseInt(e.target.value, 10) || 300 })
                    }
                    className="bg-[#121212] border border-[#262626] rounded px-2 py-1 text-stone-100"
                  >
                    <option value={150}>150 DPI (Draft)</option>
                    <option value={300}>300 DPI (Print)</option>
                    <option value={600}>600 DPI (Fine)</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center justify-between text-[9px] font-mono pt-1">
                <label className="flex items-center gap-1.5 text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={printSpec.includeRegistrationMarks}
                    onChange={(e) =>
                      onUpdatePrintSpec({
                        ...printSpec,
                        includeRegistrationMarks: e.target.checked,
                      })
                    }
                    className="accent-[#00f0ff]"
                  />
                  <span>REGISTRATION MARKS &amp; SCALE BAR</span>
                </label>
              </div>

              <div className="flex items-center justify-between text-[9px] font-mono">
                <span className="text-stone-400">PAPER SUBSTRATE</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={printSpec.paperColor}
                    onChange={(e) =>
                      onUpdatePrintSpec({ ...printSpec, paperColor: e.target.value })
                    }
                    className="w-6 h-4 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="text-stone-300">{printSpec.paperColor.toUpperCase()}</span>
                </div>
              </div>
            </div>

            {/* Top Mask SVG Mode */}
            <div className="p-3 rounded bg-[#0c0c0c] border border-[#262626] flex flex-col gap-2">
              <span className="text-[9.5px] font-mono font-bold text-[#ff007f] uppercase">
                TOP SLIT MASK FORMAT
              </span>
              <div className="grid grid-cols-2 gap-1 bg-black p-1 rounded border border-[#262626]">
                <button
                  onClick={() => setMaskExportMode("standard")}
                  className={`py-1 font-mono text-[9px] font-bold rounded cursor-pointer ${
                    maskExportMode === "standard"
                      ? "bg-[#00f0ff]/20 text-[#00f0ff]"
                      : "text-stone-500"
                  }`}
                >
                  ACETATE PRINT
                </button>
                <button
                  onClick={() => setMaskExportMode("cricut")}
                  className={`py-1 font-mono text-[9px] font-bold rounded cursor-pointer ${
                    maskExportMode === "cricut"
                      ? "bg-[#ff0055]/20 text-[#ff0055]"
                      : "text-stone-500"
                  }`}
                >
                  CRICUT / LASER
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 bg-black p-1 rounded border border-[#262626]">
                <button
                  onClick={() => setMaskCutStyle("bars")}
                  className={`py-1 font-mono text-[9px] font-bold rounded cursor-pointer ${
                    maskCutStyle === "bars" ? "bg-stone-800 text-white" : "text-stone-500"
                  }`}
                >
                  OPAQUE BARS
                </button>
                <button
                  onClick={() => setMaskCutStyle("slits")}
                  className={`py-1 font-mono text-[9px] font-bold rounded cursor-pointer ${
                    maskCutStyle === "slits" ? "bg-stone-800 text-white" : "text-stone-500"
                  }`}
                >
                  SLIT CUTOUTS
                </button>
              </div>
            </div>

            {/* Physical Alignment Checklist */}
            <div className="p-3 rounded bg-[#0c0c0c] border border-[#262626] text-[9px] font-mono text-stone-400 flex flex-col gap-1">
              <div className="flex justify-between">
                <span>TOTAL SHEET SIZE:</span>
                <strong className="text-white">
                  {embedSummary.sheetW.toFixed(1)} × {embedSummary.sheetH.toFixed(1)} mm
                </strong>
              </div>
              <div className="flex justify-between">
                <span>BOTTOM PNG SIZE:</span>
                <strong className="text-white">
                  {embedSummary.pngPxW} × {embedSummary.pngPxH} px
                </strong>
              </div>
              <div className="flex justify-between">
                <span>ACTIVE ZONES:</span>
                <strong className="text-[#00f0ff]">{embedSummary.activeZones}</strong>
              </div>
              <div className="flex justify-between">
                <span>ZONES WITH POSES:</span>
                <strong className="text-emerald-400">
                  {embedSummary.frameZones} ({embedSummary.totalEmbeddedPoses} images)
                </strong>
              </div>
            </div>
          </div>

          {/* Right Preview Stage */}
          <div className="flex-1 flex flex-col p-4 min-h-0 overflow-hidden gap-3">
            {/* Layer Inspection Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-black p-1 rounded border border-[#262626]">
                <button
                  onClick={() => setViewLayer("bottom")}
                  className={`px-3 py-1.5 rounded font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                    viewLayer === "bottom"
                      ? "bg-[#00f0ff] text-black"
                      : "text-stone-400 hover:text-white"
                  }`}
                >
                  1. BOTTOM ART ONLY (PRINT)
                </button>
                <button
                  onClick={() => setViewLayer("mask")}
                  className={`px-3 py-1.5 rounded font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                    viewLayer === "mask"
                      ? "bg-[#ff007f] text-white"
                      : "text-stone-400 hover:text-white"
                  }`}
                >
                  2. TOP SLIT MASK (CUT)
                </button>
                <button
                  onClick={() => setViewLayer("aligned")}
                  className={`px-3 py-1.5 rounded font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                    viewLayer === "aligned"
                      ? "bg-amber-400 text-black"
                      : "text-stone-400 hover:text-white"
                  }`}
                >
                  3. ALIGNMENT CHECK (DIGITAL)
                </button>
              </div>

              <span className="text-[9.5px] font-mono text-stone-400 uppercase">
                {viewLayer === "bottom"
                  ? "Actual interlaced pose strips · zero mask · zero UI"
                  : viewLayer === "mask"
                  ? "Cut-ready barrier mask · identical origin & marks"
                  : "Digital-only zero-gap overlay verifying registration"}
              </span>
            </div>

            {/* High-Fidelity Sheet Canvas Preview */}
            <div className="flex-1 bg-[#14171f] border border-[#262626] rounded-lg overflow-hidden flex items-center justify-center p-4 relative">
              {previewDataUrl ? (
                <img
                  src={previewDataUrl}
                  alt="Print Export Sheet Preview"
                  className="max-w-full max-h-full object-contain shadow-2xl border border-black/40"
                />
              ) : (
                <div className="text-xs font-mono text-stone-500">BUILDING PRINT SHEET...</div>
              )}
              {isRendering && (
                <div className="absolute top-3 right-3 px-2.5 py-1 rounded bg-black/85 border border-[#00f0ff]/40 text-[#00f0ff] text-[9.5px] font-mono font-bold">
                  RENDERING SHEET...
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Export Actions */}
        <div className="p-3.5 bg-black border-t border-[#262626] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-[9.5px] font-mono text-stone-500 uppercase flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span>PRINT AT 100% ACTUAL SIZE · VERIFY 20MM SCALE BAR BEFORE CUTTING</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onDownloadPrintPair&&<button type="button" onClick={onDownloadPrintPair} disabled={quickPrintBusy||isExporting!==null}
              className="rounded border border-cyan-500 bg-cyan-950 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
              {quickPrintBusy?"Preparing both layers…":"Download print pair (.zip)"}
            </button>}
            <button
              onClick={handleExportBottomArtSvg}
              disabled={isExporting !== null || quickPrintBusy}
              className="py-2 px-4 rounded bg-[#00f0ff] hover:bg-[#00c8d6] text-black font-black text-[11px] font-mono flex items-center gap-1.5 cursor-pointer transition-all uppercase disabled:opacity-50"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {isExporting === "bottom-svg" ? "EXPORTING..." : "BOTTOM ART INTERLACED (.SVG)"}
              </span>
            </button>

            <button
              onClick={handleExportBottomArtPng}
              disabled={isExporting !== null || quickPrintBusy}
              className="py-2 px-4 rounded bg-emerald-400 hover:bg-emerald-300 text-black font-black text-[11px] font-mono flex items-center gap-1.5 cursor-pointer transition-all uppercase disabled:opacity-50"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>
                {isExporting === "bottom-png"
                  ? "RENDERING PNG..."
                  : `BOTTOM ART ONLY (${printSpec.dpi}DPI .PNG)`}
              </span>
            </button>

            {hasPaintedTop && <button type="button" onClick={handleExportPaintedTop} disabled={isExporting !== null || quickPrintBusy}
              className="py-2 px-4 rounded border border-cyan-500 bg-cyan-950 text-cyan-50 font-bold text-[11px] uppercase disabled:opacity-50">
              {isExporting === "painted-top" ? "Rendering painted top…" : "Painted top · clear slits PNG"}
            </button>}
            <button
              onClick={handleExportTopMaskSvg}
              disabled={isExporting !== null || quickPrintBusy}
              className="py-2 px-4 rounded bg-[#ff007f] hover:bg-[#e0006f] text-white font-black text-[11px] font-mono flex items-center gap-1.5 cursor-pointer transition-all uppercase disabled:opacity-50"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>TOP SLIT MASK ({maskExportMode === "cricut" ? "CRICUT" : "FILM"} .SVG)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
