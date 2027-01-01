/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import {
  Search,
  Upload,
  FileCode,
  FilePlus2,
  Image as ImageIcon,
  Eye,
  EyeOff,
  Pipette,
  Copy,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
  Film,
  Lock,
} from "lucide-react";
import { MaskConflict, SVGZoneInfo, ZoneSettings } from "../types";
import { isBackgroundCanvasRect } from "../svgParser";

import type {EditorArtLayer} from "../utils/editorArtLayers";

interface ZoneListSidebarProps {
  artLayers?: EditorArtLayer[];
  artBusy?:boolean;
  onEditArt?: (layer:EditorArtLayer)=>void;
  onToggleArt?: (layer:EditorArtLayer)=>void;
  zones: SVGZoneInfo[];
  selectedZoneId: string | null;
  onSelectZone: (zoneId: string | null) => void;
  zoneSettings: Record<string, ZoneSettings>;
  onUploadSvg: (file: File) => void;
  library?: React.ReactNode;
  onNewDocument?: () => void;
  onOpenReference?: () => void;
  onReshape?:()=>void;
  onOpenImageTracer: () => void;
  onOpenColorTracer?: () => void;
  hiddenZoneIds?: Record<string, boolean>;
  onToggleZoneVisibility?: (zoneId: string) => void;
  soloZoneId?: string | null;
  onToggleSoloZone?: (zoneId: string) => void;
  onToggleMuteZone?: (zoneId: string) => void;
  onDuplicateZone?: (zoneId: string) => void;
  onMoveZoneOrder?: (zoneId: string, direction: "up" | "down") => void;
  conflicts?: MaskConflict[];
}

const sourceAction = "min-h-9 px-1.5 py-1 rounded bg-black border text-[10px] font-mono font-bold uppercase leading-tight flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 [&>svg]:shrink-0";
const sourceTone = {
  cyan: "border-cyan-700/45 hover:border-cyan-300 hover:bg-cyan-950/30 text-cyan-300 focus-visible:outline-cyan-300",
  magenta: "border-[#ff007f]/40 hover:border-[#ff007f] hover:bg-[#ff007f]/10 text-[#ff5ca8] focus-visible:outline-[#ff5ca8]",
  amber: "border-amber-600/40 hover:border-amber-400 hover:bg-amber-950/30 text-amber-300 focus-visible:outline-amber-300",
  neutral: "border-[#333] hover:border-stone-400 hover:bg-[#151515] text-stone-200 focus-visible:outline-stone-300",
};

export function ZoneListSidebar({
  zones,
  artLayers=[],artBusy=false,onEditArt,onToggleArt,
  selectedZoneId,
  onSelectZone,
  zoneSettings,
  onUploadSvg,
  library,
  onNewDocument,
  onOpenReference,
  onReshape,
  onOpenImageTracer,
  onOpenColorTracer,
  hiddenZoneIds = {},
  onToggleZoneVisibility = () => {},
  soloZoneId = null,
  onToggleSoloZone = () => {},
  onToggleMuteZone = () => {},
  onDuplicateZone,
  onMoveZoneOrder = () => {},
  conflicts = [],
}: ZoneListSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onUploadSvg(e.target.files[0]);
      e.target.value = "";
    }
  };

  // Display top-most zOrder first (like a real layer stack!) so overlap order is unmistakable
  const orderedZones = [...zones]
    .filter((z) => !isBackgroundCanvasRect(z, zoneSettings[z.id]))
    .sort((a, b) => {
      const za = zoneSettings[a.id]?.zOrder ?? 0;
      const zb = zoneSettings[b.id]?.zOrder ?? 0;
      return zb - za;
    });

  const filteredZones = orderedZones.filter((zone) => {
    const settings = zoneSettings[zone.id];
    const name = settings?.zoneName || zone.defaultName;
    const type = zone.tagName;
    const query = searchQuery.toLowerCase();
    return name.toLowerCase().includes(query) || type.toLowerCase().includes(query);
  });

  const getDirectionArrow = (deg: number) => {
    if (deg >= 338 || deg < 23) return "→";
    if (deg >= 23 && deg < 68) return "↘";
    if (deg >= 68 && deg < 113) return "↓";
    if (deg >= 113 && deg < 158) return "↙";
    if (deg >= 158 && deg < 203) return "←";
    if (deg >= 203 && deg < 248) return "↖";
    if (deg >= 248 && deg < 293) return "↑";
    return "↗";
  };

  return (
    <div className="w-full md:w-80 h-full border-b md:border-b-0 md:border-r border-[#262626] bg-[#0c0c0c] flex flex-col overflow-auto md:overflow-hidden shrink-0">
      <section aria-label="Start Here" className="p-3 border-b border-[#262626] flex flex-col gap-2 shrink-0 bg-[#0d0d0d]">
        <h2 className="text-[11px] font-bold tracking-wide font-mono uppercase text-stone-200">Start Here</h2>
        {(onNewDocument || onOpenReference) && <div className="grid grid-cols-2 gap-1.5">
          {onNewDocument && <button type="button" onClick={onNewDocument} className={sourceAction + " " + sourceTone.neutral}>
            <FilePlus2 size={14} aria-hidden="true" /> New document
          </button>}
          {onOpenReference && <button type="button" onClick={onOpenReference} className={sourceAction + " " + sourceTone.cyan}>
            <ImageIcon size={14} aria-hidden="true" /> Image or GIF reference
          </button>}
        </div>}
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Import or trace">
          <input ref={fileInputRef} type="file" accept=".svg,image/svg+xml" onChange={handleFileChange}
            className="hidden" id="svg-uploader" />
          <button type="button" onClick={() => fileInputRef.current?.click()} className={sourceAction + " " + sourceTone.magenta}>
            <Upload size={14} aria-hidden="true" /> Upload SVG
          </button>
          <button type="button" onClick={onOpenImageTracer} className={sourceAction + " " + sourceTone.cyan}>
            <ImageIcon size={14} aria-hidden="true" /> B&amp;W trace
          </button>
          {onOpenColorTracer && <button type="button" onClick={onOpenColorTracer} className={sourceAction + " " + sourceTone.amber}>
            <Pipette size={14} aria-hidden="true" /> Color select trace
          </button>}
        </div>
        {library}
        {onReshape && <button type="button" className={sourceAction + " " + sourceTone.cyan} onClick={onReshape}>Edit selected boundary</button>}
      </section>

      <details open className="shrink-0 border-b border-[#262626] bg-[#0c0c0c]">
        <summary className="cursor-pointer px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-stone-200">
          Art &amp; References <span className="text-cyan-300">({artLayers.length})</span>
        </summary>
        {artLayers.length===0 ? <p className="px-3 pb-2 text-[10px] text-stone-400">Placed images appear here, separate from slit zones.</p> :
          <ul className="max-h-40 space-y-1 overflow-auto px-2 pb-2">
            {[...artLayers].reverse().map(layer=><li className="flex items-stretch gap-1 border border-[#303030] bg-black" key={layer.id}>
              <button type="button" disabled={artBusy} aria-label={`Edit ${layer.name} on ${layer.side==="top"?"front mask":"rear canvas"}`} onClick={()=>onEditArt?.(layer)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 px-2 text-left hover:bg-[#161616] focus-visible:outline focus-visible:outline-cyan-300">
                <img src={layer.photo} alt="" className="h-7 w-7 shrink-0 bg-[#101010] object-contain" />
                <span className="min-w-0"><span className="block truncate text-[10px] text-stone-100">{layer.name}</span>
                <span className="block text-[9px] uppercase" style={{color:layer.side==="top"?"#ff76ba":"#00f0ff"}}>{layer.side==="top"?"Front mask":"Rear canvas"}{layer.hidden?" · hidden":""}</span></span>
              </button>
              <button type="button" disabled={artBusy} title="Changes artwork visibility in the preview and print output"
                aria-label={`${layer.hidden?"Show":"Hide"} ${layer.name}`} onClick={()=>onToggleArt?.(layer)} className="grid min-w-10 place-items-center border-l border-[#303030] text-cyan-300 hover:bg-[#161616]">{layer.hidden?<EyeOff size={15}/>:<Eye size={15}/>}</button>
            </li>)}
          </ul>}
      </details>

      {/* Physical Mask Conflict Summary Banner */}
      {conflicts.length > 0 && (
        <div className="px-3 py-2 bg-amber-950/60 border-b border-amber-500/40 text-amber-300 text-[9px] font-mono flex items-start gap-2 shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
          <div className="leading-snug">
            <span className="font-bold uppercase">
              {conflicts.length} PHYSICAL MASK CONFLICT{conflicts.length > 1 ? "S" : ""}
            </span>
            <div className="text-amber-200/80 mt-0.5">
              Top layer in overlap stack wins physical slits. Adjust overlap order or align mask settings.
            </div>
          </div>
        </div>
      )}

      {/* Search indicator */}
      <div className="px-3 py-1.5 bg-black/50 border-b border-[#262626] flex items-center gap-2 shrink-0">
          <Search className="w-3.5 h-3.5 text-stone-500" />
          <input
            id="sidebar-search"
            type="text"
            aria-label="Filter Zones"
            placeholder="Filter Zones…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-[10px] bg-transparent border-none text-stone-200 placeholder-stone-600 focus:outline-none font-mono tracking-wide"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="text-[9px] font-mono text-cyan-300 px-1 font-bold cursor-pointer"
            >
              CLEAR
            </button>
          )}
        </div>

      <div className="flex items-center justify-between px-3 py-2 shrink-0 border-b border-[#262626]">
        <h2 className="text-[11px] font-bold tracking-wide font-mono uppercase text-stone-200">Layers</h2>
          {soloZoneId && (
            <button
              onClick={() => onToggleSoloZone(soloZoneId)}
              className="text-[8.5px] font-mono font-bold bg-amber-500/20 border border-amber-500/40 text-amber-300 px-1.5 py-0.5 rounded cursor-pointer"
              title="Solo is Digital Preview Only — click to clear"
            >
              SOLO ACTIVE · CLEAR
            </button>
          )}
      </div>

      {/* Overlap-ordered Zone List */}
      <div className="flex-1 overflow-y-auto min-h-24 md:min-h-0 bg-[#0c0c0c]">
        {orderedZones.length > 0 ? (
          <div className="flex flex-col p-2 gap-1.5">
            <div className="px-2 py-0.5 flex items-center justify-between text-[8.5px] font-mono uppercase tracking-widest text-cyan-300 font-bold">
              <span>OVERLAP ORDER (TOP → BOTTOM)</span>
              <span>
                {filteredZones.length} / {orderedZones.length}
              </span>
            </div>

            {filteredZones.map((zone, stackIdx) => {
              const settings = zoneSettings[zone.id];
              const isSelected = selectedZoneId === zone.id;
              const isHidden = !!hiddenZoneIds[zone.id];
              const isMuted = !!settings?.muted;
              const isSolo = soloZoneId === zone.id;
              const isDimmedBySolo = Boolean(soloZoneId && !isSolo && !settings?.isStatic);
              const name = settings?.zoneName || zone.defaultName;
              const arrow = settings ? getDirectionArrow(settings.revealDirection.angle) : "→";
              const frames = settings?.frameCount || 6;
              const hasFrames = Boolean(settings?.sourceId);
              const zoneConflicts = conflicts.filter(
                (c) => c.zoneAId === zone.id || c.zoneBId === zone.id
              );

              return (
                <div
                  key={zone.id}
                  className={`w-full rounded border flex flex-col transition-all ${
                    isSelected
                      ? "bg-[#00f0ff]/10 border-[#00f0ff]/50 text-cyan-300"
                      : zoneConflicts.length > 0
                      ? "bg-amber-950/20 border-amber-500/40 text-stone-300"
                      : "bg-[#121212]/60 hover:bg-[#1a1a1a]/80 border-[#262626] text-stone-300"
                  } ${isMuted || isHidden || isDimmedBySolo ? "opacity-50" : ""}`}
                >
                  <div className="flex items-center justify-between gap-1 px-2 pt-1.5 pb-1">
                    <button
                      onClick={() => onSelectZone(zone.id)}
                      className="flex-1 text-left flex items-center gap-1.5 min-w-0 cursor-pointer"
                    >
                      <span className="font-mono text-[8.5px] px-1 py-0.5 rounded bg-black border border-[#262626] text-stone-400 shrink-0">
                        Z{orderedZones.length - stackIdx}
                      </span>
                      <span className={`font-bold text-[10.5px] truncate uppercase ${isMuted ? "line-through text-stone-500" : ""}`}>
                        {name}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0 font-mono text-[9px]">
                      {settings?.isStatic ? (
                        <span
                          className="px-1 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[8px] font-bold"
                          title="Static fixed anchor (un-sliced open window)"
                        >
                          FIXED
                        </span>
                      ) : (
                        <>
                          <span
                            className="px-1 py-0.5 rounded bg-black border border-[#262626] text-stone-300 text-[8.5px]"
                            title={`Reveal axis ${settings?.revealDirection.angle ?? 0}°`}
                          >
                            {arrow} {settings?.revealDirection.angle ?? 0}°
                          </span>
                          <span className="text-stone-400 font-bold">{frames}F</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Action bar: Solo, Mute, Duplicate, Overlap Order Up/Down, Hide, Status badges */}
                  <div className="flex items-center justify-between px-2 pb-1.5 pt-0.5 border-t border-white/5 gap-1">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onToggleSoloZone(zone.id)}
                        className={`px-1.5 py-0.5 rounded text-[8.5px] font-mono font-black border cursor-pointer transition-colors ${
                          isSolo
                            ? "bg-amber-400 text-black border-amber-300"
                            : "bg-black border-[#262626] text-stone-400 hover:text-amber-300"
                        }`}
                        title="Solo zone in preview (Digital Only — excluded from print exports)"
                      >
                        S
                      </button>
                      <button
                        onClick={() => onToggleMuteZone(zone.id)}
                        className={`px-1.5 py-0.5 rounded text-[8.5px] font-mono font-black border cursor-pointer transition-colors ${
                          isMuted
                            ? "bg-rose-500 text-white border-rose-400"
                            : "bg-black border-[#262626] text-stone-400 hover:text-rose-400"
                        }`}
                        title="Mute zone (excludes from preview and print export)"
                      >
                        M
                      </button>
                      <button
                        onClick={() => onToggleZoneVisibility(zone.id)}
                        className="p-0.5 rounded bg-black border border-[#262626] text-stone-400 hover:text-cyan-300 cursor-pointer"
                        title={isHidden ? "Show in canvas" : "Hide in canvas (Digital Only)"}
                      >
                        {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </button>
                      {onDuplicateZone&&<button
                        onClick={() => onDuplicateZone(zone.id)}
                        className="p-0.5 rounded bg-black border border-[#262626] text-stone-400 hover:text-white cursor-pointer"
                        title="Duplicate zone and settings"
                      >
                        <Copy className="w-3 h-3" />
                      </button>}
                      <button
                        onClick={() => onMoveZoneOrder(zone.id, "up")}
                        disabled={stackIdx === 0}
                        className="p-0.5 rounded bg-black border border-[#262626] text-stone-400 hover:text-white disabled:opacity-25 cursor-pointer"
                        title="Move higher in overlap order (wins overlapping mask)"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => onMoveZoneOrder(zone.id, "down")}
                        disabled={stackIdx === filteredZones.length - 1}
                        className="p-0.5 rounded bg-black border border-[#262626] text-stone-400 hover:text-white disabled:opacity-25 cursor-pointer"
                        title="Move lower in overlap order"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      {hasFrames && (
                        <span
                          className="text-[8px] font-mono text-[#ff5ca8] flex items-center gap-0.5"
                          title="Frame artwork attached"
                        >
                          <Film className="w-2.5 h-2.5" />
                        </span>
                      )}
                      {settings?.lockToCommonAnchor && (
                        <span
                          className="text-[8px] font-mono text-emerald-400 flex items-center"
                          title="Locked to Common Anchor"
                        >
                          <Lock className="w-2.5 h-2.5" />
                        </span>
                      )}
                      {zoneConflicts.length > 0 && (
                        <span
                          className="text-[8px] font-mono text-amber-400 flex items-center gap-0.5 font-bold"
                          title={zoneConflicts.map((c) => `${c.zoneAName} vs ${c.zoneBName}: ${c.reasons.join("; ")}`).join("\n")}
                        >
                          <AlertTriangle className="w-2.5 h-2.5" />
                          <span>CONFLICT</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="h-full p-6 flex flex-col justify-center items-center text-center">
            <div className="p-3 bg-black border border-[#262626] rounded text-stone-400 mb-3">
              <FileCode className="w-5 h-5 text-cyan-300" />
            </div>
            <h4 className="text-stone-300 font-bold font-mono text-xs mb-1 uppercase tracking-widest">
              NO ZONES LOADED
            </h4>
            <p className="text-stone-500 text-[10px] font-mono leading-relaxed max-w-[200px] uppercase">
              Load a fixture, SVG template, or trace an image to start composing optical zones.
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="hidden md:flex p-2.5 bg-black border-t border-[#262626] shrink-0 text-center items-center justify-center gap-1.5 font-mono text-[9px] text-stone-500 tracking-widest uppercase">
        <span>SCANIMATION WORKBENCH V2.0</span>
      </div>
    </div>
  );
}
