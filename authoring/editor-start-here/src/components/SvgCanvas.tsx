import type {BoundaryPlacement} from "../utils/zoneBoundary";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { ZoomIn, ZoomOut, Maximize2, Move, MousePointer, Info, Layers } from "lucide-react";
import { SVGZoneInfo, ZoneSettings } from "../types";
import { generateLinesData } from "../utils/slicing";
import { isBackgroundCanvasRect } from "../svgParser";

interface SvgCanvasProps {
  svgContent: string | null;
  zones: SVGZoneInfo[];
  selectedZoneId: string | null;
  onSelectZone: (zoneId: string | null) => void;
  onEditZone?: (zoneId:string)=>void;
  zoneSettings: Record<string, ZoneSettings>;
  isSlicingPreviewActive?: boolean;
  slicingPhase?: number;
  slicingScale?: number;
  slicingMode?: "cutting" | "bars";
  hiddenZoneIds?: Record<string, boolean>;
  soloZoneId?: string | null;
  commonAnchor?: { x: number; y: number };
  dimensionsLabel?:string;
  boundaryHandles?: {value:BoundaryPlacement;mmPerSvg:number;apply:(p:BoundaryPlacement)=>void};
}

export function SvgCanvas({
  svgContent,
  zones,
  selectedZoneId,
  onSelectZone,onEditZone,
  zoneSettings,
  isSlicingPreviewActive = true,
  slicingPhase = 0.0,
  slicingScale = 1.0,
  slicingMode = "bars",
  hiddenZoneIds = {},
  soloZoneId = null,
  commonAnchor,
  boundaryHandles,dimensionsLabel,
}: SvgCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgWrapperRef = useRef<HTMLDivElement>(null);
  const [box,setBox]=useState<{x:number;y:number;w:number;h:number;perPx:number}|null>(null);
  const moving=useRef<{x:number;y:number;sx:number;sy:number;box:NonNullable<typeof box>;p:BoundaryPlacement}|null>(null);

  // Viewport State
  const [scale, setScale] = useState<number>(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  
  useEffect(()=>{
    if(!boundaryHandles||!selectedZoneId||!containerRef.current){setBox(null);return;}
    const container=containerRef.current;
    const measure=()=>{
      if(moving.current)return;
      const row=svgWrapperRef.current?.querySelector(`[data-zone-id="${CSS.escape(selectedZoneId)}"]`);
      const root=svgWrapperRef.current?.querySelector("svg");
      if(!row||!root){setBox(null);return;}
      const o=container.getBoundingClientRect(),r=row.getBoundingClientRect(),m=root.getScreenCTM();
      if(!m||!r.width||!r.height){setBox(null);return;}
      setBox({x:r.left-o.left,y:r.top-o.top,w:r.width,h:r.height,perPx:boundaryHandles.mmPerSvg/Math.hypot(m.a,m.b)});
    };
    const ro=new ResizeObserver(measure);ro.observe(container);
    const timer=window.setTimeout(measure,105);measure();
    return()=>{ro.disconnect();clearTimeout(timer);};
  },[Boolean(boundaryHandles),boundaryHandles?.mmPerSvg,selectedZoneId,svgContent,scale,pan]);


  // Interaction Mode: 'select' or 'pan'
  const [mode, setMode] = useState<"select" | "pan">("select");
  const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);

  // Auto-fit SVG when loaded or changed
  useEffect(() => {
    if (svgContent && !boundaryHandles) {
      handleFit();
    }
  }, [svgContent]);

  // Live Scanimation Grating Slices Rendering Overlay
  useEffect(() => {
    if (!svgWrapperRef.current) return;

    // Remove legacy grating overlays first
    const legacyOverlay = svgWrapperRef.current.querySelector("#scanimation-live-overlay");
    if (legacyOverlay) {
      legacyOverlay.remove();
    }

    const svgEl = svgWrapperRef.current.querySelector("svg");
    if (!svgEl) return;

    try {
      // Find minimum frame count of active zones to establish baseline color coding
      const activeZoneSettings = zones
        .filter((z) => !hiddenZoneIds[z.id])
        .map((z) => zoneSettings[z.id]?.frameCount || 6);
      const minFrameCount = activeZoneSettings.length > 0 ? Math.min(...activeZoneSettings) : 2;

      // Color code shapes based on their frame counts of the zones
      zones.forEach((zone) => {
        const targetShape = svgEl.querySelector(`[data-zone-id="${zone.id}"]`);
        if (!targetShape) return;

        const settings = zoneSettings[zone.id];
        if (isBackgroundCanvasRect(zone, settings)) {
          targetShape.setAttribute("opacity", "0.0");
          targetShape.setAttribute("style", "display: none; pointer-events: none;");
          return;
        }

        const isHidden =
          !!hiddenZoneIds[zone.id] ||
          !!settings?.muted ||
          Boolean(soloZoneId && zone.id !== soloZoneId && !settings?.isStatic);
        if (isHidden) {
          targetShape.setAttribute("opacity", "0.08");
          return;
        } else {
          targetShape.setAttribute("opacity", "1");
        }

        if (!settings) return;

        const fc = settings.frameCount || 6;
        const step = fc - minFrameCount;

        // Establish matching HSL spectrum where lightness drops as frameCount increases
        const lightness = Math.max(12, 55 - step * 6);
        const zoneColor = `hsl(195, 90%, ${lightness}%)`;
        const zoneFillColor = `hsla(195, 90%, ${lightness}%, 0.18)`;

        // Color the original canvas elements to match each other by frame count
        targetShape.setAttribute("stroke", zone.id === selectedZoneId ? "#00f0ff" : zoneColor);
        targetShape.setAttribute("fill", zoneFillColor);
        targetShape.setAttribute("stroke-width", zone.id === selectedZoneId ? "3" : "1.5");
      });

      // If slicing engine is not active, gracefully stop here
      if (!isSlicingPreviewActive) return;

      // Create main vector slices group
      const overlayGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
      overlayGroup.setAttribute("id", "scanimation-live-overlay");
      overlayGroup.setAttribute("style", "pointer-events: none;");

      const defsBlock = document.createElementNS("http://www.w3.org/2000/svg", "defs");
      overlayGroup.appendChild(defsBlock);

      // Loop over every parsed zone to draw their designated live cut/bar overlays
      zones.forEach((zone) => {
        const targetShape = svgEl.querySelector(`[data-zone-id="${zone.id}"]`);
        if (!targetShape) return;

        const settings = zoneSettings[zone.id];
        if (isBackgroundCanvasRect(zone, settings)) return;

        const isHidden =
          !!hiddenZoneIds[zone.id] ||
          !!settings?.muted ||
          Boolean(soloZoneId && zone.id !== soloZoneId && !settings?.isStatic);
        if (isHidden) return; // Hidden/muted zones bypass slicing

        if (!settings || settings.isStatic) return; // Static anchor regions have open mask windows

        const bbox = (targetShape as unknown as SVGGraphicsElement).getBBox();
        const clipId = `live-clip-${zone.id}`;

        const clipPath = document.createElementNS("http://www.w3.org/2000/svg", "clipPath");
        clipPath.setAttribute("id", clipId);

        // Clone geometry seamlessly to create perfect boundary clipping masks
        const clonedShape = targetShape.cloneNode(true) as SVGElement;
        clonedShape.removeAttribute("id");
        clonedShape.removeAttribute("class");
        clonedShape.removeAttribute("style");
        clonedShape.removeAttribute("filter");
        clonedShape.removeAttribute("role");
        clonedShape.removeAttribute("data-zone-id");
        clonedShape.removeAttribute("opacity");
        clonedShape.setAttribute("fill", "#ffffff");
        clonedShape.setAttribute("stroke", "none");

        clipPath.appendChild(clonedShape);
        defsBlock.appendChild(clipPath);

        // Clipped lines container
        const clippedGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
        clippedGroup.setAttribute("clip-path", `url(#${clipId})`);

        const pathEl = document.createElementNS("http://www.w3.org/2000/svg", "path");

        const fc = settings.frameCount || 6;
        const step = fc - minFrameCount;
        const lightness = Math.max(12, 55 - step * 6);
        const zoneColor = `hsl(195, 90%, ${lightness}%)`;

        if (slicingMode === "cutting") {
          // Thin glowing cuts
          const { lines } = generateLinesData(bbox, settings, slicingScale, slicingPhase);
          let d = "";
          lines.forEach((l) => {
            d += `M ${l.x1.toFixed(1)} ${l.y1.toFixed(1)} L ${l.x2.toFixed(1)} ${l.y2.toFixed(1)} `;
          });
          pathEl.setAttribute("d", d.trim());
          pathEl.setAttribute("stroke", zone.id === selectedZoneId ? "#00f0ff" : zoneColor); // Glow cyan for selected, color-coded for others
          pathEl.setAttribute("stroke-width", zone.id === selectedZoneId ? "1.6" : "0.95");
          pathEl.setAttribute("stroke-linecap", "round");
          pathEl.setAttribute("fill", "none");
          clippedGroup.appendChild(pathEl);
        } else {
          // Thick physical bars (shading mask view)
          const barLinesData = generateLinesData(bbox, settings, slicingScale, slicingPhase, true);
          let d = "";
          barLinesData.lines.forEach((l) => {
            d += `M ${l.x1.toFixed(1)} ${l.y1.toFixed(1)} L ${l.x2.toFixed(1)} ${l.y2.toFixed(1)} `;
          });
          pathEl.setAttribute("d", d.trim());
          pathEl.setAttribute("stroke", "#020617"); // Dark Slate base for simulation occlusion
          pathEl.setAttribute("stroke-width", barLinesData.lineThickness.toFixed(2));
          pathEl.setAttribute("stroke-linecap", "butt");
          pathEl.setAttribute("opacity", zone.id === selectedZoneId ? "0.95" : "0.82");
          pathEl.setAttribute("fill", "none");
          clippedGroup.appendChild(pathEl);
        }

        overlayGroup.appendChild(clippedGroup);
      });

      // The measured-frame editor is explicitly square-only, so a selected
      // rect's local SVG coordinates also describe the rendered mask.
      if (svgEl.getAttribute("data-inthebox-square-frame")==="true" && selectedZoneId) {
        const selected = svgEl.querySelector<SVGGraphicsElement>(`[data-zone-id="${CSS.escape(selectedZoneId)}"]`);
        const settings = zoneSettings[selectedZoneId];
        if (selected && settings && !settings.isStatic && !settings.muted && !hiddenZoneIds[selectedZoneId] && (!soloZoneId || soloZoneId===selectedZoneId)) {
          const b=selected.getBBox();
          const side=Math.min(b.width,b.height);
          const angle=settings.revealDirection.angle*Math.PI/180;
          const x=b.x+b.width/2,y=b.y+b.height/2,dx=Math.cos(angle),dy=Math.sin(angle);
          const arm=side*.39;
          const head=side*.24,wing=side*.16;
          const tx=x+arm*dx,ty=y+arm*dy;
          const backX=tx-head*dx,backY=ty-head*dy;
          const d=`M ${x-arm*dx} ${y-arm*dy} L ${tx} ${ty} M ${backX-dy*wing} ${backY+dx*wing} L ${tx} ${ty} L ${backX+dy*wing} ${backY-dx*wing}`;
          const arrow=document.createElementNS("http://www.w3.org/2000/svg","g");
          arrow.setAttribute("aria-label","Selected square reveal direction");
          arrow.setAttribute("data-reveal-arrow","true");
          const title=document.createElementNS("http://www.w3.org/2000/svg","title");
          title.textContent=`Viewer reveal direction: ${settings.revealDirection.angle}°`;
          arrow.appendChild(title);
          for(const [color,width] of [["#09070c",side*.18],["#c4b5fd",side*.075]] as const){
            const stroke=document.createElementNS("http://www.w3.org/2000/svg","path");
            stroke.setAttribute("d",d);stroke.setAttribute("stroke",color);
            stroke.setAttribute("stroke-width",String(width));stroke.setAttribute("fill","none");
            stroke.setAttribute("stroke-linejoin","round");stroke.setAttribute("stroke-linecap","round");
            arrow.appendChild(stroke);
          }
          overlayGroup.appendChild(arrow);
        }
      }
      if (commonAnchor) {
        const anchorGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
        anchorGroup.setAttribute("opacity", "0.85");
        const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        circle.setAttribute("cx", String(commonAnchor.x));
        circle.setAttribute("cy", String(commonAnchor.y));
        circle.setAttribute("r", "6");
        circle.setAttribute("fill", "none");
        circle.setAttribute("stroke", "#10b981");
        circle.setAttribute("stroke-width", "1.5");
        const hLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
        hLine.setAttribute("x1", String(commonAnchor.x - 12));
        hLine.setAttribute("y1", String(commonAnchor.y));
        hLine.setAttribute("x2", String(commonAnchor.x + 12));
        hLine.setAttribute("y2", String(commonAnchor.y));
        hLine.setAttribute("stroke", "#10b981");
        hLine.setAttribute("stroke-width", "1.2");
        const vLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
        vLine.setAttribute("x1", String(commonAnchor.x));
        vLine.setAttribute("y1", String(commonAnchor.y - 12));
        vLine.setAttribute("x2", String(commonAnchor.x));
        vLine.setAttribute("y2", String(commonAnchor.y + 12));
        vLine.setAttribute("stroke", "#10b981");
        vLine.setAttribute("stroke-width", "1.2");
        anchorGroup.appendChild(circle);
        anchorGroup.appendChild(hLine);
        anchorGroup.appendChild(vLine);
        overlayGroup.appendChild(anchorGroup);
      }

      svgEl.appendChild(overlayGroup);
    } catch (err) {
      console.warn("Overlay rendering skipped:", err);
    }
  }, [
    selectedZoneId,
    zones,
    zoneSettings,
    isSlicingPreviewActive,
    slicingPhase,
    slicingScale,
    slicingMode,
    scale, // Recalibrate on zoom to secure absolute geometry sync
    pan,   // Sync coordinate system on panning
    svgContent,
    hiddenZoneIds,
    soloZoneId,
    commonAnchor
  ]);

  // Adjust SVG element class lists dynamically on hover or click
  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      const dx = e.clientX - panStart.x;
      const dy = e.clientY - panStart.y;
      setPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      setPanStart({ x: e.clientX, y: e.clientY });
      return;
    }

    // Hover target checking
    const target = e.target as HTMLElement;
    const zoneEl = target.closest("[data-zone-id]");
    if (zoneEl) {
      const zoneId = zoneEl.getAttribute("data-zone-id");
      const zoneObj = zones.find(z => z.id === zoneId);
      const settings = zoneObj ? zoneSettings[zoneObj.id] : undefined;
      if (zoneObj && isBackgroundCanvasRect(zoneObj, settings)) {
        if (hoveredZoneId !== null) setHoveredZoneId(null);
        return;
      }

      if (zoneId !== hoveredZoneId) {
        setHoveredZoneId(zoneId);
      }
    } else if (hoveredZoneId !== null) {
      setHoveredZoneId(null);
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    // If middle mouse, or holding space, or active pan mode, trigger pan
    if (e.button === 1 || mode === "pan" || e.shiftKey) {
      setIsPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY });
      e.preventDefault();
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (isPanning) {
      setIsPanning(false);
      return;
    }

    if ((e.target as HTMLElement).closest("[data-boundary-handle]")) return;
    // Only handle clicks for selecting zones in select mode or standard clicks
    if (mode === "select" && e.button === 0) {
      const target = e.target as HTMLElement;
      const zoneEl = target.closest("[data-zone-id]");
      if (zoneEl) {
        const zoneId = zoneEl.getAttribute("data-zone-id");
        const zoneObj = zones.find(z => z.id === zoneId);
        const settings = zoneObj ? zoneSettings[zoneObj.id] : undefined;
        if (zoneObj && isBackgroundCanvasRect(zoneObj, settings)) {
          onSelectZone(null);
        } else {
          onSelectZone(zoneId);
        }
      } else {
        // Did not click a zone
        onSelectZone(null);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomIntensity = 0.1;
    let newScale = scale;
    if (e.deltaY < 0) {
      newScale = Math.min(newScale * (1 + zoomIntensity), 8);
    } else {
      newScale = Math.max(newScale * (1 - zoomIntensity), 0.15);
    }
    setScale(newScale);
  };

  const handleZoom = (direction: "in" | "out") => {
    if (direction === "in") {
      setScale(Math.min(scale * 1.25, 8));
    } else {
      setScale(Math.max(scale * 0.8, 0.15));
    }
  };

  const handleFit = () => {
    setScale(1.0);
    setPan({ x: 0, y: 0 });
  };

  const selectedZoneInfo = selectedZoneId ? zoneSettings[selectedZoneId] : null;

  // Render selection and hover styles dynamically injected inside a style tag
  // We can choose high contrast glowing neon colors to bring the dark layout to life.
  const dynamicStyles = `
    /* Style all interactable paths/shapes */
    [data-zone-id] {
      cursor: cursor;
      transition: fill 0.15s ease, stroke 0.15s ease, filter 0.15s ease;
    }
    
    /* Hover state styling */
    ${
      hoveredZoneId
        ? `
      [data-zone-id="${hoveredZoneId}"] {
        filter: drop-shadow(0 0 8px rgba(14, 165, 233, 0.85));
        stroke: #0ea5e9 !important;
        stroke-width: 3px !important;
        cursor: pointer;
      }
    `
        : ""
    }

    /* Active selection styling */
    ${
      selectedZoneId
        ? `
      [data-zone-id="${selectedZoneId}"] {
        filter: drop-shadow(0 0 12px rgba(14, 165, 233, 0.95)) !important;
        stroke: #0ea5e9 !important;
        stroke-width: 4px !important;
        fill: rgba(14, 165, 233, 0.15) !important;
      }
    `
        : ""
    }
  `;

  return (
    <div className="flex-1 flex flex-col min-h-0 h-full bg-black overflow-hidden relative border border-[#262626] rounded-none shadow-2xl">
      {/* Top action toolbar */}
      <div className="flex items-center justify-between gap-1 px-1.5 py-1 md:px-4 md:py-2.5 bg-black border-b border-[#262626] z-10">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="whitespace-nowrap text-[10px] font-mono font-medium text-stone-300 md:text-xs">VIEWPORT</span>
          {svgContent && (
            <span className="hidden xl:block text-[10px] bg-black border border-[#262626] text-stone-400 px-2 py-0.5 rounded-none font-mono">
              {zones.length} shapes mapped
            </span>
          )}
        </div>

        {/* Pan / Select Tools */}
        <div className="flex items-center gap-1.5 font-mono text-[10px]">
          <button
            onClick={() => setMode("select")}
            className={`p-1.5 rounded-none border text-[11px] flex items-center gap-1 transition-all uppercase tracking-wider ${
              mode === "select"
                ? "bg-[#00f0ff]/10 border-[#00f0ff]/40 text-[#00f0ff] font-bold"
                : "bg-black border-[#262626] text-stone-400 hover:text-stone-200 hover:border-stone-700"
            }`}
            title="Selection Tool - Click any closed SVG shape"
          >
            <MousePointer className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Select</span>
          </button>
          
          <button
            onClick={() => setMode("pan")}
            className={`p-1.5 rounded-none border text-[11px] flex items-center gap-1 transition-all uppercase tracking-wider ${
              mode === "pan"
                ? "bg-[#00f0ff]/10 border-[#00f0ff]/40 text-[#00f0ff] font-bold"
                : "bg-black border-[#262626] text-stone-400 hover:text-stone-200 hover:border-stone-700"
            }`}
            title="Viewport Pan Tool - Click and drag the canvas"
          >
            <Move className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Pan</span>
          </button>

          <div className="h-4 w-[1px] bg-[#262626] mx-1" />

          {/* Zoom controls */}
          <button
            onClick={() => handleZoom("in")}
            className="p-1.5 rounded-none bg-black border border-[#262626] text-stone-400 hover:text-stone-200 hover:border-stone-700 transition-all"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleZoom("out")}
            className="p-1.5 rounded-none bg-black border border-[#262626] text-stone-400 hover:text-stone-200 hover:border-stone-700 transition-all"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleFit}
            className="p-1.5 rounded-none bg-black border border-[#262626] text-stone-400 hover:text-stone-200 hover:border-stone-700 transition-all"
            title="Recenter and Fit View"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

        </div>
      </div>

      {/* Styled Blueprint Grid and canvas workspace */}
      <div
        id="scanimation-canvas-container"
        ref={containerRef}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp} onDoubleClick={event=>{
          if(mode!=="select")return;
          const zone=(event.target as Element).closest("[data-zone-id]")?.getAttribute("data-zone-id");
          if(zone&&zoneSettings[zone]){event.preventDefault();onEditZone?.(zone);}
        }}
        onMouseLeave={() => {
          setIsPanning(false);
          setHoveredZoneId(null);
        }}
        onWheel={handleWheel}
        className={`flex-1 overflow-hidden relative outline-none select-none ${
          mode === "pan" ? (isPanning ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
        }`}
        style={{
          // Solid industrial dark space style
          backgroundColor: "#000000",
        }}
      >
        {/* Pulsing Cyber/Industrial Grid Overlay */}
        <div 
          className="absolute inset-0 pointer-events-none animate-cyber-pulse"
          style={{
            backgroundImage: `
              linear-gradient(rgba(0, 240, 255, 0.04) 1.2px, transparent 1.2px),
              linear-gradient(90deg, rgba(0, 240, 255, 0.04) 1.2px, transparent 1.2px),
              linear-gradient(rgba(0, 240, 255, 0.015) 2.5px, transparent 2.5px),
              linear-gradient(90deg, rgba(0, 240, 255, 0.015) 2.5px, transparent 2.5px)
            `,
            backgroundSize: "80px 80px, 80px 80px, 16px 16px, 16px 16px",
            backgroundPosition: "0 0",
          }}
        />

        {boundaryHandles&&box&&<div className="pointer-events-none absolute z-10 border border-dashed border-cyan-300"
          style={{left:box.x,top:box.y,width:box.w,height:box.h}} aria-label="Boundary reshape handles">
          {([[-1,-1],[1,-1],[-1,1],[1,1],[0,0]] as const).map(([sx,sy],i)=>
            <button type="button" data-boundary-handle key={i} aria-label={["Resize upper left","Resize upper right","Resize lower left","Resize lower right","Move boundary"][i]}
              className={`pointer-events-auto absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center focus-visible:outline focus-visible:outline-cyan-200 ${i===4?"cursor-move":"cursor-crosshair"}`}
              style={{left:`${(sx+1)*50}%`,top:`${(sy+1)*50}%`}}
              onMouseDown={e=>e.stopPropagation()} onMouseUp={e=>e.stopPropagation()}
              onPointerDown={e=>{e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);
                moving.current={x:e.clientX,y:e.clientY,sx,sy,box,p:boundaryHandles.value};}}
              onPointerUp={e=>{const m=moving.current;moving.current=null;if(!m)return;
                const dx=e.clientX-m.x,dy=e.clientY-m.y;if(Math.hypot(dx,dy)<2)return;
                if(i===4)boundaryHandles.apply({...m.p,xMm:m.p.xMm+dx*m.box.perPx,yMm:m.p.yMm+dy*m.box.perPx});
                else boundaryHandles.apply({...m.p,widthPct:Math.max(25,Math.min(250,m.p.widthPct*(1+2*m.sx*dx/m.box.w))),heightPct:Math.max(25,Math.min(250,m.p.heightPct*(1+2*m.sy*dy/m.box.h)))});
              }} onPointerCancel={()=>{moving.current=null;}}>
              <span className={i===4?"h-3.5 w-3.5 rounded-full border-2 border-white bg-sky-800":"h-2.5 w-2.5 rounded-sm border border-white bg-cyan-400"} />
            </button>)}
        </div>}
        {/* Dynamic style block injection */}
        <style dangerouslySetInnerHTML={{ __html: dynamicStyles }} />

        {svgContent ? (
          <div
            ref={svgWrapperRef}
            className="absolute transition-transform duration-75 origin-center pointer-events-auto"
            style={{
              transform: `translate(calc(50% + ${pan.x}px - 50%), calc(50% + ${pan.y}px - 50%)) scale(${scale})`,
              left: "10%",
              top: "10%",
              right: "10%",
              bottom: "10%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transformOrigin: "center",
            }}
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-black/95 backdrop-blur-sm z-0">
            <div className="p-4 rounded-none bg-black border border-[#262626] text-[#00f0ff] animate-pulse mb-4">
              <Layers className="w-8 h-8" />
            </div>
            <h3 className="text-sm font-bold text-stone-100 font-mono tracking-widest uppercase mb-2">No Artwork Loaded</h3>
            <p className="text-stone-500 text-[10px] uppercase font-mono max-w-sm mb-4 leading-relaxed">
              Upload an SVG document, or select one of our pre-crafted isometric and optical system templates to begin parsing zones.
            </p>
          </div>
        )}

        {/* Floating status display */}
        {svgContent && (
          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 pointer-events-none">
            {/* Viewport indicators */}
            <div className="px-2.5 py-1 rounded bg-black/90 border border-[#262626] text-[10px] font-mono text-stone-400 flex items-center gap-3">
              <span>Zoom: {Math.round(scale * 100)}%</span>
              <span className="w-1.5 h-1.5 bg-[#262626]" />
              <span>Offset: {Math.round(pan.x)}px, {Math.round(pan.y)}px</span>
              {dimensionsLabel&&<strong className="text-cyan-200">{dimensionsLabel}</strong>}
            </div>
            
            {/* Custom overlay hints */}
            {hoveredZoneId && (
              <div className="px-2.5 py-1 rounded bg-black/90 border border-[#262626] text-[10px] font-mono text-[#00f0ff] flex items-center gap-1.5">
                <Info className="w-3 h-3" />
                <span>Selected shape: {zoneSettings[hoveredZoneId]?.zoneName || hoveredZoneId}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
