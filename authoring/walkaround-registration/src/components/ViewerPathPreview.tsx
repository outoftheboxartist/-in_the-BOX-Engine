import { viewingMmToPad as mmToPad, viewingPadToMm } from "../utils/viewingPad";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Play,
  Pause,
  Rewind,
  PenTool,
  Save,
  Trash2,
  Eye,
  Bug,
  Move,
  RotateCcw,
  Layers,
  AlertTriangle,
} from "lucide-react";
import {
  FrameSource,
  PrintSpec,
  SVGZoneInfo,
  ViewerPath,
  ViewerWaypoint,
  ZoneOpticalDiagnostic,
  ZoneSettings,
} from "../types";
import {
  analyzeOpticalStateAtViewer,
  computeSheetLayout,
  getOrderedActiveZones,
  renderBottomArtCanvas,
  renderTopMaskCanvas,
  sampleViewerPathAtT,
} from "../utils/interlaceEngine";

interface ViewerPathPreviewProps {
  svgContent: string | null;
  zones: SVGZoneInfo[];
  zoneSettings: Record<string, ZoneSettings>;
  frameSources: Record<string, FrameSource>;
  printSpec: PrintSpec;
  onUpdatePrintSpec: (spec: PrintSpec) => void;
  commonAnchor: { x: number; y: number };
  viewerPaths: ViewerPath[];
  onUpdateViewerPaths: (paths: ViewerPath[]) => void;
  activePathId: string;
  onSelectActivePathId: (id: string) => void;
  soloZoneId: string | null;
  onToggleSoloZone: (zoneId: string) => void;
  hiddenZoneIds: Record<string, boolean>;
  showStatus: (text: string, type?: "success" | "error" | "info") => void;
}


export function ViewerPathPreview({
  svgContent,
  zones,
  zoneSettings,
  frameSources,
  printSpec,
  onUpdatePrintSpec,
  commonAnchor,
  viewerPaths,
  onUpdateViewerPaths,
  activePathId,
  onSelectActivePathId,
  soloZoneId,
  onToggleSoloZone,
  hiddenZoneIds,
  showStatus,
}: ViewerPathPreviewProps) {
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SVGSVGElement>(null);

  // Baked physical plate canvases (identical slicing/placement logic as Print Exports!)
  const bottomCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [platesReadyToken, setPlatesReadyToken] = useState(0);
  const [isBuildingPlates, setIsBuildingPlates] = useState(false);

  // Active route & viewer physical coordinates (NO timer-driven GIF playback!)
  const activePath =
    viewerPaths.find((p) => p.id === activePathId) || viewerPaths[0] || null;

  const [viewerPos, setViewerPos] = useState<{ xMm: number; yMm: number }>({ xMm: 0, yMm: 0 });
  const [viewingDistanceMm, setViewingDistanceMm] = useState<number>(
    activePath?.viewingDistanceMm || 600
  );
  const [plateGapMm, setPlateGapMm] = useState<number>(printSpec.plateGapMm);
  const [routeT, setRouteT] = useState<number>(0.5);
  const [replayDir, setReplayDir] = useState<0 | 1 | -1>(0); // 0=still, 1=forward, -1=reverse
  const [showDebugOverlay, setShowDebugOverlay] = useState<boolean>(false);

  // Live point dragging & custom route drawing on the viewing pad
  const [padMode, setPadMode] = useState<"live" | "draw">("live");
  const padPointer=useRef<number|null>(null);
  const [draftWaypoints, setDraftWaypoints] = useState<ViewerWaypoint[]>([]);
  const [newRouteName, setNewRouteName] = useState("Custom Walk Route");

  const layout = useMemo(() => computeSheetLayout(svgContent, printSpec), [svgContent, printSpec]);

  // Keep gap synced if printSpec changes externally
  useEffect(() => {
    setPlateGapMm(printSpec.plateGapMm);
  }, [printSpec.plateGapMm]);

  // Sync viewing distance when switching saved routes
  useEffect(() => {
    if (activePath) {
      setViewingDistanceMm(activePath.viewingDistanceMm || 600);
      const pt = sampleViewerPathAtT(activePath, routeT);
      setViewerPos({ xMm: pt.xMm, yMm: pt.yMm });
    }
  }, [activePathId]);

  // Build the real Bottom-Art and Top-Mask plates whenever artwork/settings change
  useEffect(() => {
    if (!svgContent) return;
    let cancelled = false;
    setIsBuildingPlates(true);

    (async () => {
      try {
        const pxPerMm = Math.min(7, Math.max(4, 1400 / Math.max(layout.totalWidthMm, layout.totalHeightMm)));
        const bottomRes = await renderBottomArtCanvas({
          svgContent,
          zones,
          zoneSettings,
          frameSources,
          printSpec,
          commonAnchor,
          pxPerMm,
          soloZoneId,
          hiddenZoneIds,
          forPrintExport: false,
        });
        const maskRes = renderTopMaskCanvas({
          svgContent,
          zones,
          zoneSettings,
          printSpec,
          commonAnchor,
          pxPerMm,
          soloZoneId,
          hiddenZoneIds,
          forPrintExport: false,
        });

        if (cancelled) return;
        bottomCanvasRef.current = bottomRes.canvas;
        maskCanvasRef.current = maskRes.canvas;
        setPlatesReadyToken((v) => v + 1);
      } catch (err) {
        console.error("ViewerPath plate build failed:", err);
      } finally {
        if (!cancelled) setIsBuildingPlates(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [svgContent, zones, zoneSettings, frameSources, printSpec, commonAnchor, soloZoneId, hiddenZoneIds, layout]);

  // Route Replay loop — ONLY advances viewer position along the saved route waypoints!
  // Holding still (replayDir === 0) NEVER advances frames.
  useEffect(() => {
    if (replayDir === 0 || !activePath) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      setRouteT((prev) => {
        let next = prev + replayDir * dt * 0.22; // ~4.5 sec per full walk pass
        if (next >= 1) {
          next = 1;
          setReplayDir(0);
        } else if (next <= 0) {
          next = 0;
          setReplayDir(0);
        }
        const pt = sampleViewerPathAtT(activePath, next);
        setViewerPos({ xMm: pt.xMm, yMm: pt.yMm });
        return next;
      });

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [replayDir, activePath]);

  // Analytical optical diagnostics for the debug overlay
  const diagnostics: ZoneOpticalDiagnostic[] = useMemo(() => {
    if (!svgContent) return [];
    return analyzeOpticalStateAtViewer({
      svgContent,
      zones,
      zoneSettings,
      printSpec,
      viewerXMm: viewerPos.xMm,
      viewerYMm: viewerPos.yMm,
      viewingDistanceMm,
      gapMm: plateGapMm,
      soloZoneId,
      hiddenZoneIds,
    });
  }, [
    svgContent,
    zones,
    zoneSettings,
    printSpec,
    viewerPos,
    viewingDistanceMm,
    plateGapMm,
    soloZoneId,
    hiddenZoneIds,
  ]);

  // EXACT OPTICAL COMPOSITE RENDERER:
  // Projects the real interlaced bottom plate through the real transparent-slit top mask
  // via exact ray intersection: P_t = ((D - g) / D) * P_b + (g / D) * E
  // At g = 0: P_t = P_b (zero motion regardless of viewer movement!)
  // At still viewer: P_t is constant (holds image rock-steady!)
  // Reversing E retraces P_b in exact reverse!
  useEffect(() => {
    const canvas = displayCanvasRef.current;
    const bottomCanvas = bottomCanvasRef.current;
    const maskCanvas = maskCanvasRef.current;
    if (!canvas || !bottomCanvas || !maskCanvas) return;

    const w = bottomCanvas.width;
    const h = bottomCanvas.height;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pxPerMm = w / layout.totalWidthMm;
    const cxPx = (layout.artRectMm.x + layout.artRectMm.width / 2) * pxPerMm;
    const cyPx = (layout.artRectMm.y + layout.artRectMm.height / 2) * pxPerMm;

    const safeD = Math.max(plateGapMm + 20, viewingDistanceMm);
    const scaleBottom = plateGapMm <= 1e-6 ? 1.0 : (safeD - plateGapMm) / safeD;
    const shiftFactor = plateGapMm <= 1e-6 ? 0.0 : plateGapMm / safeD;

    // Eye position E in pixel space relative to artwork center
    const exPx = viewerPos.xMm * pxPerMm;
    const eyPx = viewerPos.yMm * pxPerMm;

    // 1. Clear background with paper substrate
    ctx.fillStyle = printSpec.paperColor || "#ffffff";
    ctx.fillRect(0, 0, w, h);

    // 2. Draw interlaced bottom art with exact perspective projection behind the top slit mask
    ctx.save();
    // P_t_rel = scaleBottom * P_b_rel + shiftFactor * E_rel
    ctx.translate(cxPx + shiftFactor * exPx, cyPx + shiftFactor * eyPx);
    ctx.scale(scaleBottom, scaleBottom);
    ctx.translate(-cxPx, -cyPx);
    ctx.drawImage(bottomCanvas, 0, 0);
    ctx.restore();

    // 3. Draw stationary top slit mask (transparent slits reveal projected bottom art!)
    ctx.drawImage(maskCanvas, 0, 0);

    // 4. Optional DIGITAL-ONLY Debug Overlay (visible pose index + leakage flags)
    if (showDebugOverlay) {
      for (const d of diagnostics) {
        const zx = d.centerMm.x * pxPerMm;
        const zy = d.centerMm.y * pxPerMm;
        const badgeColor = d.isStatic
          ? "#10b981"
          : d.hasLeakage
          ? "#f59e0b"
          : "#00f0ff";

        const label1 = d.isStatic
          ? `${d.zoneName} · FIXED`
          : `${d.zoneName}: P${d.primaryPoseIndex + 1}/${d.frameCount} (${Math.round(
              d.primaryPurity * 100
            )}%)`;
        const label2 = d.isStatic
          ? "UN-SLICED ANCHOR"
          : d.leakageRatio > 0.05
          ? `LEAK ${Math.round(d.leakageRatio * 100)}% → P${d.secondaryPoseIndex + 1} | FAN ${d.perspectiveFanFrames.toFixed(
              2
            )}F`
          : `CLEAN LOCK | FAN ${d.perspectiveFanFrames.toFixed(2)}F`;

        ctx.save();
        ctx.font = `700 ${Math.max(12, Math.round(w * 0.012))}px monospace`;
        const textW = Math.max(ctx.measureText(label1).width, ctx.measureText(label2).width) + 18;
        const boxH = Math.max(36, Math.round(w * 0.036));
        const bx = Math.max(8, Math.min(w - textW - 8, zx - textW / 2));
        const by = Math.max(8, Math.min(h - boxH - 8, zy - boxH / 2));

        ctx.fillStyle = "rgba(4, 7, 13, 0.88)";
        ctx.strokeStyle = badgeColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, textW, boxH, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = badgeColor;
        ctx.textBaseline = "top";
        ctx.fillText(label1, bx + 9, by + 6);
        ctx.fillStyle = d.hasLeakage ? "#fcd34d" : "#cbd5e1";
        ctx.font = `600 ${Math.max(10, Math.round(w * 0.01))}px monospace`;
        ctx.fillText(label2, bx + 9, by + boxH * 0.52);
        ctx.restore();
      }
    }
  }, [
    platesReadyToken,
    viewerPos,
    viewingDistanceMm,
    plateGapMm,
    showDebugOverlay,
    diagnostics,
    layout,
    printSpec.paperColor,
  ]);

  // Invert the actual SVG transformation, including letterboxing and browser zoom.
  const placeEye = (e:React.PointerEvent<SVGSVGElement>,threshold:number) => {
    const matrix=e.currentTarget.getScreenCTM();
    if(!matrix)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    const pt={xMm:viewingPadToMm(p.x),yMm:viewingPadToMm(p.y)};
    setViewerPos(pt);
    if(padMode==="draw")setDraftWaypoints(prev=>{
      const tail=prev.at(-1);
      return (!tail||Math.hypot(pt.xMm-tail.xMm,pt.yMm-tail.yMm)>=threshold)&&prev.length<500?[...prev,pt]:prev;
    });
  };
  const handlePadPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if(e.button!==0||padPointer.current!==null)return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    padPointer.current=e.pointerId;
    setReplayDir(0);
    placeEye(e,1);
  };
  const handlePadPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (padPointer.current===e.pointerId)placeEye(e,5);
  };
  const handlePadPointerUp = (e:React.PointerEvent<SVGSVGElement>) => {
    if(padPointer.current!==e.pointerId)return;
    padPointer.current=null;
    if(e.type==="pointerup")placeEye(e,1);
  };

  const handleSaveDrawnRoute = () => {
    if (draftWaypoints.length < 2) {
      showStatus("Draw a route with at least 2 points on the viewing pad first.", "error");
      return;
    }
    const id = `route-custom-${Date.now()}`;
    const newPath: ViewerPath = {
      id,
      name: newRouteName.trim() || `Custom Route ${viewerPaths.length + 1}`,
      preset: "custom",
      viewingDistanceMm,
      waypoints: draftWaypoints,
    };
    onUpdateViewerPaths([...viewerPaths, newPath]);
    onSelectActivePathId(id);
    setDraftWaypoints([]);
    setPadMode("live");
    setRouteT(0);
    showStatus(`Saved route "${newPath.name}" (${newPath.waypoints.length} waypoints).`, "success");
  };

  const handleDeleteRoute = (id: string) => {
    if (viewerPaths.length <= 1) return;
    const next = viewerPaths.filter((p) => p.id !== id);
    onUpdateViewerPaths(next);
    if (activePathId === id && next[0]) onSelectActivePathId(next[0].id);
  };

  const handleScrub = (nextT: number) => {
    setReplayDir(0);
    setRouteT(nextT);
    if (activePath) {
      const pt = sampleViewerPathAtT(activePath, nextT);
      setViewerPos({ xMm: pt.xMm, yMm: pt.yMm });
    }
  };


  const activeZones = useMemo(
    () => getOrderedActiveZones(zones, zoneSettings, { forPrintExport: true }),
    [zones, zoneSettings]
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden bg-[#05080f] gap-3 p-3">
      {/* Left: Optical Viewport */}
      <div className="flex-1 flex flex-col bg-black border border-[#262626] overflow-hidden min-h-[260px] lg:min-h-0">
        {/* Top bar */}
        <div className="px-4 py-2 bg-[#0c0c0c] border-b border-[#262626] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#00f0ff]" />
            <span className="text-xs font-mono font-bold text-stone-200 uppercase tracking-widest">
              OPTICAL VIEWER PATH PREVIEW
            </span>
            <span className="text-[9px] font-mono bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[#00f0ff] px-2 py-0.5 rounded">
              RAY PARALLAX · NO TIMER GIF
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowDebugOverlay(!showDebugOverlay)}
              className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                showDebugOverlay
                  ? "bg-amber-400 text-black border-amber-300"
                  : "bg-[#121212] border-[#262626] text-stone-300 hover:text-white"
              }`}
              title="Digital-only optical debug overlay identifying visible poses and adjacent-pose leakage"
            >
              <Bug className="w-3.5 h-3.5" />
              <span>DEBUG OVERLAY (DIGITAL)</span>
            </button>
          </div>
        </div>

        {/* Solo Quick Bar (Digital Preview Only) */}
        {activeZones.length > 1 && (
          <div className="px-3 py-1.5 bg-black border-b border-[#262626] flex items-center gap-1.5 overflow-x-auto shrink-0">
            <span className="text-[8.5px] font-mono text-stone-500 uppercase font-bold shrink-0">
              SOLO ZONE (DIGITAL ONLY):
            </span>
            <button
              onClick={() => soloZoneId && onToggleSoloZone(soloZoneId)}
              className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold border cursor-pointer shrink-0 ${
                !soloZoneId
                  ? "bg-[#00f0ff]/15 border-[#00f0ff]/50 text-[#00f0ff]"
                  : "bg-[#121212] border-[#262626] text-stone-400"
              }`}
            >
              ALL TOGETHER
            </button>
            {activeZones
              .filter((z) => !zoneSettings[z.id]?.isStatic)
              .map((z) => {
                const isSolo = soloZoneId === z.id;
                return (
                  <button
                    key={z.id}
                    onClick={() => onToggleSoloZone(z.id)}
                    className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold border cursor-pointer shrink-0 ${
                      isSolo
                        ? "bg-amber-400 text-black border-amber-300"
                        : "bg-[#121212] border-[#262626] text-stone-400 hover:text-white"
                    }`}
                  >
                    {zoneSettings[z.id]?.zoneName || z.defaultName}
                  </button>
                );
              })}
          </div>
        )}

        {/* Main Optical Canvas */}
        <div className="flex-1 flex items-center justify-center p-4 bg-[#0b0e14] relative min-h-0 overflow-hidden">
          <canvas
            ref={displayCanvasRef}
            className="max-w-full max-h-full object-contain shadow-2xl border border-[#262626]"
          />
          {isBuildingPlates && (
            <div className="absolute top-3 right-3 px-2.5 py-1 rounded bg-black/90 border border-[#00f0ff]/40 text-[#00f0ff] text-[9.5px] font-mono font-bold">
              COMPUTING OPTICAL PLATES...
            </div>
          )}
          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-black/90 border border-[#262626] text-[9.5px] font-mono text-stone-300 flex items-center gap-3">
            <span>
              EYE: <strong className="text-[#00f0ff]">{viewerPos.xMm}mm, {viewerPos.yMm}mm</strong>
            </span>
            <span>
              DIST: <strong className="text-white">{viewingDistanceMm}mm</strong>
            </span>
            <span>
              GAP: <strong className="text-[#ff007f]">{plateGapMm.toFixed(1)}mm</strong>
            </span>
            <span>
              STATE: <strong className="text-emerald-400">{replayDir === 0 ? "STILL (HOLD)" : replayDir > 0 ? "FORWARD" : "REVERSE"}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Right Column: Live Viewing Pad, Saved Routes, Gap & Distance, Diagnostics */}
      <div className="w-full lg:w-[360px] bg-[#0c0c0c] border border-[#262626] flex flex-col overflow-y-auto shrink-0 p-3.5 gap-3.5">
        {/* Mode Switch: Live Point vs Draw Route */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono font-bold text-[#00f0ff] uppercase tracking-widest">
            VIEWING PLANE PAD
          </span>
          <div className="flex gap-1 bg-black p-0.5 rounded border border-[#262626]">
            <button
              onClick={() => setPadMode("live")}
              className={`px-2 py-1 rounded text-[9px] font-mono font-bold flex items-center gap-1 cursor-pointer ${
                padMode === "live" ? "bg-[#00f0ff] text-black" : "text-stone-400"
              }`}
            >
              <Move className="w-3 h-3" /> LIVE POINT
            </button>
            <button
              onClick={() => {
                setPadMode("draw");
                setDraftWaypoints([]);
              }}
              className={`px-2 py-1 rounded text-[9px] font-mono font-bold flex items-center gap-1 cursor-pointer ${
                padMode === "draw" ? "bg-[#ff007f] text-white" : "text-stone-400"
              }`}
            >
              <PenTool className="w-3 h-3" /> DRAW ROUTE
            </button>
          </div>
        </div>

        {/* Interactive Viewing Pad SVG */}
        <div className="relative shrink-0 bg-black border border-[#262626] rounded overflow-hidden select-none">
          <svg
            ref={padRef}
            viewBox="0 0 200 200"
            onPointerDown={handlePadPointerDown}
            onPointerMove={handlePadPointerMove}
            aria-label="Viewing plane pad"
            onPointerUp={handlePadPointerUp}
            onPointerCancel={handlePadPointerUp}
            onLostPointerCapture={handlePadPointerUp}
            className="block w-full aspect-square cursor-crosshair touch-none"
          >
            <rect width="200" height="200" fill="transparent" />
            {/* Reference grid */}
            <line x1="100" y1="8" x2="100" y2="192" stroke="#1f2937" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="8" y1="100" x2="192" y2="100" stroke="#1f2937" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="15" y1="15" x2="185" y2="185" stroke="#1f2937" strokeWidth="0.6" strokeDasharray="2 4" />
            <line x1="185" y1="15" x2="15" y2="185" stroke="#1f2937" strokeWidth="0.6" strokeDasharray="2 4" />
            {/* Artwork footprint rectangle in center */}
            <rect
              x={mmToPad(-printSpec.widthMm / 2)}
              y={mmToPad(-printSpec.heightMm / 2)}
              width={mmToPad(printSpec.widthMm)-mmToPad(0)}
              height={mmToPad(printSpec.heightMm)-mmToPad(0)}
              fill="rgba(0,240,255,0.06)"
              stroke="#00f0ff"
              strokeOpacity="0.35"
              strokeWidth="1"
            />
            {/* Active saved route polyline */}
            {activePath && activePath.waypoints.length >= 2 && (
              <polyline
                points={activePath.waypoints
                  .map((p) => `${mmToPad(p.xMm).toFixed(1)},${mmToPad(p.yMm).toFixed(1)}`)
                  .join(" ")}
                fill="none"
                stroke="#00f0ff"
                strokeWidth="2"
                strokeOpacity="0.6"
                strokeDasharray="4 2"
              />
            )}
            {/* Draft drawn route */}
            {draftWaypoints.length >= 2 && (
              <polyline
                points={draftWaypoints
                  .map((p) => `${mmToPad(p.xMm).toFixed(1)},${mmToPad(p.yMm).toFixed(1)}`)
                  .join(" ")}
                fill="none"
                stroke="#ff007f"
                strokeWidth="2.5"
              />
            )}
            {/* Live viewer eye reticle */}
            <circle
              cx={mmToPad(viewerPos.xMm)}
              cy={mmToPad(viewerPos.yMm)}
              r="6"
              fill="#ff007f"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text x="100" y="14" textAnchor="middle" fill="#64748b" fontSize="6.5" fontFamily="monospace">
              HIGH (-Y)
            </text>
            <text x="100" y="194" textAnchor="middle" fill="#64748b" fontSize="6.5" fontFamily="monospace">
              LOW (+Y)
            </text>
            <text x="12" y="96" fill="#64748b" fontSize="6.5" fontFamily="monospace">
              LEFT
            </text>
            <text x="188" y="96" textAnchor="end" fill="#64748b" fontSize="6.5" fontFamily="monospace">
              RIGHT
            </text>
          </svg>
        </div>

        <p className="text-xs text-stone-400">{padMode==="draw"?"Drag or tap points on the pad to draw a route.":"Drag or tap the pad to move the eye."}</p>
        {/* Save Draft Route bar */}
        {padMode === "draw" && (
          <div className="flex flex-wrap gap-1.5">
            <input
              type="text"
              value={newRouteName}
              onChange={(e) => setNewRouteName(e.target.value)}
              placeholder="Route Name"
              className="flex-1 bg-[#121212] border border-[#262626] rounded px-2 py-1 text-[10px] font-mono text-stone-200"
            />
            <button className="rounded border border-[#333] px-2 text-xs" onClick={()=>setDraftWaypoints([])}>Clear</button>
            <button
              onClick={handleSaveDrawnRoute}
              disabled={draftWaypoints.length < 2}
              className="px-2.5 py-1 rounded bg-[#ff007f] text-white font-mono font-bold text-[9.5px] flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Save className="w-3 h-3" /> SAVE ({draftWaypoints.length})
            </button>
          </div>
        )}

        {/* Saved Routes & Presets */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[9.5px] font-mono font-bold text-stone-400 uppercase">
            ROUTES (HORIZONTAL / VERTICAL / DIAGONAL / CUSTOM)
          </span>
          <div className="flex flex-col gap-1 max-h-32 overflow-y-auto">
            {viewerPaths.map((p) => {
              const isSelected = activePath?.id === p.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] font-mono ${
                    isSelected
                      ? "bg-[#00f0ff]/10 border-[#00f0ff]/50 text-[#00f0ff] font-bold"
                      : "bg-[#121212] border-[#262626] text-stone-300"
                  }`}
                >
                  <button
                    onClick={() => {
                      setReplayDir(0);
                      onSelectActivePathId(p.id);
                      setRouteT(0);
                      const pt = sampleViewerPathAtT(p, 0);
                      setViewerPos({ xMm: pt.xMm, yMm: pt.yMm });
                    }}
                    className="flex-1 text-left truncate cursor-pointer"
                  >
                    {p.name}
                  </button>
                  {p.preset === "custom" && (
                    <button
                      onClick={() => handleDeleteRoute(p.id)}
                      className="text-rose-400/70 hover:text-rose-400 ml-1 cursor-pointer"
                      title="Delete saved route"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Route Scrub & Forward/Reverse Replay */}
        <div className="p-2.5 bg-black/50 border border-[#262626] rounded flex flex-col gap-2">
          <div className="flex items-center justify-between text-[9.5px] font-mono">
            <span className="font-bold text-stone-300 uppercase">ROUTE SCRUB &amp; REPLAY</span>
            <span className="text-[#00f0ff] font-bold">{Math.round(routeT * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.002"
            value={routeT}
            onChange={(e) => handleScrub(parseFloat(e.target.value))}
            className="w-full accent-[#00f0ff] h-1.5 cursor-pointer"
          />
          <div className="grid grid-cols-4 gap-1">
            <button
              onClick={() => {
                if (routeT <= 0.01) setRouteT(1);
                setReplayDir(-1);
              }}
              className={`py-1.5 rounded text-[9px] font-mono font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                replayDir === -1
                  ? "bg-[#ff007f] text-white border-[#ff007f]"
                  : "bg-[#121212] border-[#262626] text-stone-300 hover:text-white"
              }`}
              title="Retrace path in reverse"
            >
              <Rewind className="w-3 h-3" /> REV
            </button>
            <button
              onClick={() => setReplayDir(0)}
              className={`py-1.5 rounded text-[9px] font-mono font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                replayDir === 0
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50"
                  : "bg-[#121212] border-[#262626] text-stone-300 hover:text-white"
              }`}
              title="Hold viewer still (image holds steady)"
            >
              <Pause className="w-3 h-3" /> HOLD
            </button>
            <button
              onClick={() => {
                if (routeT >= 0.99) setRouteT(0);
                setReplayDir(1);
              }}
              className={`py-1.5 rounded text-[9px] font-mono font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                replayDir === 1
                  ? "bg-[#00f0ff] text-black border-[#00f0ff]"
                  : "bg-[#121212] border-[#262626] text-stone-300 hover:text-white"
              }`}
              title="Replay route forward"
            >
              <Play className="w-3 h-3" /> FWD
            </button>
            <button
              onClick={() => {
                setReplayDir(0);
                setViewerPos({ xMm: 0, yMm: 0 });
                setRouteT(0.5);
              }}
              className="py-1.5 rounded text-[9px] font-mono font-bold border bg-[#121212] border-[#262626] text-stone-300 hover:text-white flex items-center justify-center gap-1 cursor-pointer"
              title="Center viewer at (0, 0)"
            >
              <RotateCcw className="w-3 h-3" /> 0,0
            </button>
          </div>
        </div>

        {/* Optical Geometry Sliders: Plate Gap & Viewing Distance */}
        <div className="p-2.5 bg-black/50 border border-[#262626] rounded flex flex-col gap-2.5">
          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-[9.5px] font-mono">
              <span className="text-stone-400 uppercase font-bold">PLATE GAP (SPACER)</span>
              <span className="text-[#ff007f] font-black">{plateGapMm.toFixed(1)} MM</span>
            </div>
            <input
              type="range"
              min="0"
              max={Math.max(60,plateGapMm)}
              step="0.5"
              value={plateGapMm}
              onChange={(e) => {
                const g = parseFloat(e.target.value);
                setPlateGapMm(g);
                onUpdatePrintSpec({ ...printSpec, plateGapMm: g });
              }}
              className="w-full accent-[#ff007f] h-1.5 cursor-pointer"
            />
            <div className="flex justify-between text-[8px] font-mono text-stone-500">
              <button onClick={() => { setPlateGapMm(0); onUpdatePrintSpec({ ...printSpec, plateGapMm: 0 }); }} className="hover:text-white cursor-pointer">0mm (Locked)</button>
              <button onClick={() => { setPlateGapMm(8); onUpdatePrintSpec({ ...printSpec, plateGapMm: 8 }); }} className="hover:text-white cursor-pointer">8mm (Std)</button>
              <button onClick={() => { setPlateGapMm(16); onUpdatePrintSpec({ ...printSpec, plateGapMm: 16 }); }} className="hover:text-white cursor-pointer">16mm (2× sweep)</button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-[9.5px] font-mono">
              <span className="text-stone-400 uppercase font-bold">VIEWING DISTANCE</span>
              <span className="text-[#00f0ff] font-black">{viewingDistanceMm} MM</span>
            </div>
            <input
              type="range"
              min="220"
              max="2000"
              step="10"
              value={viewingDistanceMm}
              onChange={(e) => setViewingDistanceMm(parseInt(e.target.value, 10))}
              className="w-full accent-[#00f0ff] h-1.5 cursor-pointer"
            />
          </div>
        </div>

        <div className="p-2.5 border border-[#262626] rounded space-y-2">
          <div className="text-[10px] font-bold text-stone-200">Perspective registration</div>
          <p className="text-[10px] text-stone-400">
            {printSpec.calibrationDistanceMm
              ? `Rear calibration set to a ${printSpec.calibrationDistanceMm} mm viewing distance and the print spacer. Export both layers after changes.`
              : "Match rear artwork, zone outlines, and strip spacing to the viewing distance."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="rounded border border-cyan-800 px-2 py-1 text-[10px] text-cyan-200"
              onClick={() => onUpdatePrintSpec({ ...printSpec, calibrationDistanceMm: viewingDistanceMm, registerRearArtwork:true })}>
              Calibrate at {viewingDistanceMm} mm
            </button>
            {printSpec.calibrationDistanceMm && <button className="rounded border border-stone-600 px-2 py-1 text-[10px]"
              onClick={() => onUpdatePrintSpec({ ...printSpec, calibrationDistanceMm: undefined, registerRearArtwork:false })}>Turn off calibration</button>}
          </div>
        </div>
        {/* Optical Zone Readout Table */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[9px] font-mono font-bold text-stone-400 uppercase">
            PER-ZONE OPTICAL READOUT (AT CURRENT EYE)
          </span>
          <div className="flex flex-col gap-1">
            {diagnostics.map((d) => (
              <div
                key={d.zoneId}
                className={`p-2 rounded border text-[9px] font-mono flex flex-col gap-0.5 ${
                  d.hasLeakage
                    ? "bg-amber-950/25 border-amber-500/40"
                    : "bg-[#121212] border-[#262626]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-200 truncate">{d.zoneName}</span>
                  {d.isStatic ? (
                    <span className="text-emerald-400 font-bold">FIXED</span>
                  ) : (
                    <span className="text-[#00f0ff] font-bold">
                      POSE {d.primaryPoseIndex + 1}/{d.frameCount}
                    </span>
                  )}
                </div>
                {!d.isStatic && (
                  <div className="flex items-center justify-between text-[8.5px] text-stone-400">
                    <span>
                      Axis {d.angleDeg}° · Shift {d.shiftMm.toFixed(2)}mm
                    </span>
                    <span className={d.hasLeakage ? "text-amber-300 font-bold" : "text-emerald-400"}>
                      {d.hasLeakage
                        ? `Leak ${Math.round(d.leakageRatio * 100)}% → P${d.secondaryPoseIndex + 1}`
                        : `Purity ${Math.round(d.primaryPurity * 100)}%`}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
