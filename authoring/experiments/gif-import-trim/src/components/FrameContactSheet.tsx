/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from "react";
import {
  Film,
  Upload,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Shuffle,
  ArrowLeftRight,
  Sparkles,
  Check,
  Plus,
} from "lucide-react";
import { FrameSource, ZoneSettings } from "../types";
import { GifTrimDialog } from "./GifTrimDialog";
import { isGifFile, loadFilesToFrameSource, pickEvenFrameIndices } from "../utils/gifSampler";

interface FrameContactSheetProps {
  selectedZoneSettings: ZoneSettings;
  frameSources: Record<string, FrameSource>;
  onAddFrameSource: (source: FrameSource) => void;
  onUpdateZoneSettings: (updated: ZoneSettings) => void;
  showStatus: (text: string, type?: "success" | "error" | "info") => void;
}

export function FrameContactSheet({
  selectedZoneSettings,
  frameSources,
  onAddFrameSource,
  onUpdateZoneSettings,
  showStatus,
}: FrameContactSheetProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDecoding, setIsDecoding] = useState(false);
  const [gifFile,setGifFile]=useState<File|null>(null);
  const zoneId=selectedZoneSettings.zoneId;
  React.useEffect(()=>setGifFile(null),[zoneId]);

  const sourceList = Object.values(frameSources);
  const activeSource = selectedZoneSettings.sourceId
    ? frameSources[selectedZoneSettings.sourceId] || null
    : null;

  const pickedIndices: number[] =
    activeSource && selectedZoneSettings.selectedFrameIndices && selectedZoneSettings.selectedFrameIndices.length > 0
      ? selectedZoneSettings.selectedFrameIndices
      : activeSource
      ? pickEvenFrameIndices(activeSource.frames.length, selectedZoneSettings.frameCount)
      : [];

  const useSource=(source:FrameSource)=>{
      onAddFrameSource(source);
      const targetCount = selectedZoneSettings.isStatic?1:Math.min(Math.max(2, selectedZoneSettings.frameCount), Math.max(2, source.frames.length));
      const evenIndices = pickEvenFrameIndices(source.frames.length, targetCount);
      onUpdateZoneSettings({
        ...selectedZoneSettings,
        sourceId: source.id,
        frameCount: evenIndices.length,
        selectedFrameIndices: evenIndices,
      });
      showStatus(`Imported ${source.frames.length} source frames into ${selectedZoneSettings.zoneName}.`,"success");
  };
  const handleUploadSource = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files=Array.from<File>(e.currentTarget.files??[]);
    e.currentTarget.value="";
    if (!files.length)return;
    if(files.length===1&&isGifFile(files[0])){setGifFile(files[0]);return;}
    setIsDecoding(true);
    try{useSource(await loadFilesToFrameSource(files));}
    catch(err){showStatus(err instanceof Error?err.message:"Frame import failed.","error");}
    finally{setIsDecoding(false);}
  };

  const handleSelectSource = (sourceId: string) => {
    if (!sourceId) {
      onUpdateZoneSettings({
        ...selectedZoneSettings,
        sourceId: null,
        selectedFrameIndices: undefined,
      });
      return;
    }
    const src = frameSources[sourceId];
    if (!src) return;
    const count = Math.max(1, Math.min(selectedZoneSettings.frameCount || 6, 24));
    const even = pickEvenFrameIndices(src.frames.length, count);
    onUpdateZoneSettings({
      ...selectedZoneSettings,
      sourceId: src.id,
      frameCount: even.length,
      selectedFrameIndices: even,
    });
  };

  const applyPickedIndices = (next: number[]) => {
    const safe = next.length > 0 ? next : [0];
    onUpdateZoneSettings({
      ...selectedZoneSettings,
      frameCount: selectedZoneSettings.isStatic ? 1 : safe.length,
      selectedFrameIndices: safe,
    });
  };

  const handleToggleFrameFromSheet = (frameIdx: number) => {
    const existingPos = pickedIndices.indexOf(frameIdx);
    if (existingPos >= 0) {
      if (pickedIndices.length <= 1) return; // keep at least 1 pose
      const next = [...pickedIndices];
      next.splice(existingPos, 1);
      applyPickedIndices(next);
    } else {
      applyPickedIndices([...pickedIndices, frameIdx]);
    }
  };

  const handleMoveSlot = (slotIdx: number, delta: -1 | 1) => {
    const target = slotIdx + delta;
    if (target < 0 || target >= pickedIndices.length) return;
    const next = [...pickedIndices];
    const tmp = next[slotIdx];
    next[slotIdx] = next[target];
    next[target] = tmp;
    applyPickedIndices(next);
  };

  const handleRemoveSlot = (slotIdx: number) => {
    if (pickedIndices.length <= 1) return;
    const next = pickedIndices.filter((_, i) => i !== slotIdx);
    applyPickedIndices(next);
  };

  const handleReverseOrder = () => {
    applyPickedIndices([...pickedIndices].reverse());
  };

  const handleEvenSample = (count: number) => {
    if (!activeSource) return;
    applyPickedIndices(pickEvenFrameIndices(activeSource.frames.length, count));
  };

  return (<>
    {gifFile&&<GifTrimDialog file={gifFile} onCancel={()=>setGifFile(null)} onImport={source=>{useSource(source);setGifFile(null);}}/>}
    <div className="p-3 bg-black/40 border border-[#262626] rounded flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-[#262626] pb-2">
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-black text-[#ff007f] tracking-widest uppercase">
          <Film className="w-3.5 h-3.5" />
          <span>POSE SOURCE & CONTACT SHEET</span>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/gif,image/png,image/webp,image/jpeg"
          multiple
          onChange={handleUploadSource}
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isDecoding}
          className="px-2 py-1 rounded bg-[#ff007f]/15 hover:bg-[#ff007f]/25 border border-[#ff007f]/40 text-[#ff007f] text-[9px] font-mono font-bold uppercase flex items-center gap-1 cursor-pointer transition-all"
          title="Import an animated GIF (sampled via gifuct-js) or multiple PNG pose files"
        >
          <Upload className="w-3 h-3" />
          <span>{isDecoding ? "DECODING..." : "+ GIF / PNGS"}</span>
        </button>
      </div>

      {/* Shared Frame Source Selector */}
      <div className="flex flex-col gap-1">
        <label className="text-[9px] font-mono text-stone-500 uppercase font-bold">
          ASSIGNED FRAME SOURCE (SHAREABLE ACROSS ZONES)
        </label>
        <select
          value={selectedZoneSettings.sourceId || ""}
          onChange={(e) => handleSelectSource(e.target.value)}
          className="w-full text-[10px] font-mono bg-[#121212] border border-[#262626] rounded px-2 py-1.5 text-stone-200 focus:outline-none focus:border-[#00f0ff]/50"
        >
          <option value="">— No Frame Artwork (Procedural Stripes) —</option>
          {sourceList.map((src) => (
            <option key={src.id} value={src.id}>
              {src.name} ({src.frames.length} frames · {src.width}×{src.height})
            </option>
          ))}
        </select>
      </div>

      {activeSource ? (
        <>
          {/* Ordered Pose Strip (Exact pose order interlaced on print sheet) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono text-[#00f0ff] font-bold uppercase">
                ACTIVE POSE ORDER ({pickedIndices.length} POSES)
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleEvenSample(6)}
                  className="px-1.5 py-0.5 rounded bg-[#121212] hover:bg-[#1a1a1a] border border-[#262626] text-[8.5px] font-mono text-stone-300 cursor-pointer"
                  title="Pick 6 evenly spaced poses"
                >
                  EVEN 6
                </button>
                <button
                  onClick={handleReverseOrder}
                  className="px-1.5 py-0.5 rounded bg-[#121212] hover:bg-[#1a1a1a] border border-[#262626] text-[8.5px] font-mono text-stone-300 flex items-center gap-0.5 cursor-pointer"
                  title="Reverse pose sequence"
                >
                  <ArrowLeftRight className="w-2.5 h-2.5" /> REV
                </button>
              </div>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1.5">
              {pickedIndices.map((frameIdx, slotIdx) => {
                const url = activeSource.frames[frameIdx];
                return (
                  <div
                    key={`${slotIdx}-${frameIdx}`}
                    className="shrink-0 w-14 bg-[#0f1116] border border-[#00f0ff]/40 rounded p-1 flex flex-col items-center gap-1"
                  >
                    <div
                      className="w-12 h-12 rounded-sm overflow-hidden flex items-center justify-center relative"
                      style={{
                        backgroundImage:
                          "linear-gradient(45deg, #1f2937 25%, transparent 25%), linear-gradient(-45deg, #1f2937 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1f2937 75%), linear-gradient(-45deg, transparent 75%, #1f2937 75%)",
                        backgroundSize: "8px 8px",
                        backgroundPosition: "0 0, 0 4px, 4px -4px, -4px 0px",
                      }}
                    >
                      {url && <img src={url} alt={`Pose ${slotIdx + 1}`} className="w-full h-full object-contain" />}
                      <span className="absolute top-0 left-0 bg-[#00f0ff] text-black text-[8px] font-black px-1 leading-tight">
                        P{slotIdx + 1}
                      </span>
                    </div>
                    <div className="flex items-center justify-between w-full">
                      <button
                        onClick={() => handleMoveSlot(slotIdx, -1)}
                        disabled={slotIdx === 0}
                        className="text-stone-400 hover:text-white disabled:opacity-25 cursor-pointer"
                        title="Move pose earlier"
                      >
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleRemoveSlot(slotIdx)}
                        disabled={pickedIndices.length <= 1}
                        className="text-rose-400/70 hover:text-rose-400 disabled:opacity-25 cursor-pointer"
                        title="Remove pose from sequence"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={() => handleMoveSlot(slotIdx, 1)}
                        disabled={slotIdx === pickedIndices.length - 1}
                        className="text-stone-400 hover:text-white disabled:opacity-25 cursor-pointer"
                        title="Move pose later"
                      >
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Full Source Contact Sheet */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-mono text-stone-500 uppercase font-bold">
              SOURCE CONTACT SHEET (CLICK TO PICK / ADD POSE)
            </span>
            <div className="grid grid-cols-4 gap-1.5 max-h-40 overflow-y-auto p-1 bg-black border border-[#262626] rounded">
              {activeSource.frames.map((frameUrl, idx) => {
                const slotPositions = pickedIndices
                  .map((v, sIdx) => (v === idx ? sIdx + 1 : -1))
                  .filter((v) => v > 0);
                const isPicked = slotPositions.length > 0;
                return (
                  <button
                    key={idx}
                    onClick={() => handleToggleFrameFromSheet(idx)}
                    className={`relative rounded p-0.5 border transition-all cursor-pointer group ${
                      isPicked
                        ? "border-[#ff007f] bg-[#ff007f]/10"
                        : "border-[#262626] bg-[#121212] hover:border-stone-500"
                    }`}
                    title={`Source frame #${idx + 1} — click to ${isPicked ? "remove" : "pick"}`}
                  >
                    <div
                      className="w-full aspect-square rounded-sm overflow-hidden flex items-center justify-center"
                      style={{
                        backgroundImage:
                          "linear-gradient(45deg, #1f2937 25%, transparent 25%), linear-gradient(-45deg, #1f2937 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1f2937 75%), linear-gradient(-45deg, transparent 75%, #1f2937 75%)",
                        backgroundSize: "8px 8px",
                        backgroundPosition: "0 0, 0 4px, 4px -4px, -4px 0px",
                      }}
                    >
                      <img src={frameUrl} alt={`Frame ${idx + 1}`} className="w-full h-full object-contain" />
                    </div>
                    <span className="absolute bottom-0.5 left-0.5 bg-black/80 text-stone-300 text-[8px] font-mono px-1 rounded-sm">
                      #{idx + 1}
                    </span>
                    {isPicked && (
                      <span className="absolute top-0.5 right-0.5 bg-[#ff007f] text-white text-[8px] font-mono font-black px-1 rounded-sm">
                        P{slotPositions.join(",")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <div className="p-2.5 bg-[#0a0a0a] border border-dashed border-[#262626] rounded text-[9.5px] font-mono text-stone-500 leading-relaxed">
          Upload an animated <span className="text-[#ff007f]">.GIF</span> or PNG pose sequence, or load a preset fixture from the left panel to interlace real transparent artwork into this zone.
        </div>
      )}
    </div>
  </>
  );
}
