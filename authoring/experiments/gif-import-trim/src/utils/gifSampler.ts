/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { parseGIF, decompressFrame } from "gifuct-js";
import { FrameSource, ZonePalette } from "../types";

export function isGifFile(file:File){
  return file.type==="image/gif"||/\.gif$/i.test(file.name);
}
export function prepareGif(buffer:ArrayBuffer){
  const gif=parseGIF(buffer);
  const images=(gif.frames as Array<{image?:{descriptor:{left:number;top:number;width:number;height:number}};gce?:{delay:number}}>).filter(f=>f.image);
  if(!images.length)throw new Error("No readable frames found inside GIF file.");
  return {images,colorTable:gif.gct,width:Number(gif.lsd?.width)||Math.max(...images.map(f=>f.image!.descriptor.left+f.image!.descriptor.width)),
    height:Number(gif.lsd?.height)||Math.max(...images.map(f=>f.image!.descriptor.top+f.image!.descriptor.height)),
    delays:images.map(f=>(f.gce?.delay||10)*10)};
}
export type PreparedGif=ReturnType<typeof prepareGif>;

/** Composites all patches and disposal operations up to the last selected pose,
 * but only encodes the requested full frames. */
export async function decodeGifToFrameSource(buffer:ArrayBuffer,name:string,maxDimension=640):Promise<FrameSource>{
  return renderGifFrames(prepareGif(buffer),name,maxDimension);
}
export async function renderGifFrames(gif:PreparedGif,name:string,maxDimension=640,indices?:readonly number[],delays?:readonly number[]):Promise<FrameSource>{
  const {width:logicalWidth,height:logicalHeight}=gif;
  const wanted=indices??gif.images.map((_,i)=>i);
  const last=wanted.at(-1)??-1;
  const set=new Set(wanted);
  if (!logicalWidth || !logicalHeight || logicalWidth*logicalHeight>24_000_000) {
    throw new Error("GIF has invalid canvas dimensions.");
  }

  // Scale down very large GIFs gently so project JSON stays nimble while keeping print detail sharp
  const scale =
    Math.max(logicalWidth, logicalHeight) > maxDimension
      ? maxDimension / Math.max(logicalWidth, logicalHeight)
      : 1;
  const outWidth = Math.max(1, Math.round(logicalWidth * scale));
  const outHeight = Math.max(1, Math.round(logicalHeight * scale));

  // Full logical composite canvas
  const compCanvas = document.createElement("canvas");
  compCanvas.width = logicalWidth;
  compCanvas.height = logicalHeight;
  const compCtx = compCanvas.getContext("2d", { willReadFrequently: true });
  if (!compCtx) throw new Error("2D canvas context unavailable.");

  // Patch staging canvas
  const patchCanvas = document.createElement("canvas");
  const patchCtx = patchCanvas.getContext("2d");
  if (!patchCtx) throw new Error("2D patch context unavailable.");

  // Scaled output canvas
  const outCanvas = document.createElement("canvas");
  outCanvas.width = outWidth;
  outCanvas.height = outHeight;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) throw new Error("2D output context unavailable.");

  const frames: string[] = [];
  const frameDelaysMs: number[] = [];

  for (let i = 0; i <= last; i++) {
    const entry=gif.images[i];
    const rect=entry.image!.descriptor;
    if(rect.width*rect.height>24_000_000)throw new Error("A GIF frame is too large to import.");
    const frame = decompressFrame(entry,gif.colorTable,true);
    const { left, top, width, height } = frame.dims;

    // Save state before drawing in case disposalType === 3 (restore to previous)
    let savedImageData: ImageData | null = null;
    if (frame.disposalType === 3) {
      savedImageData = compCtx.getImageData(0, 0, logicalWidth, logicalHeight);
    }

    if (width > 0 && height > 0 && frame.patch && frame.patch.length === width * height * 4) {
      patchCanvas.width = width;
      patchCanvas.height = height;
      const patchImg = patchCtx.createImageData(width, height);
      patchImg.data.set(frame.patch);
      patchCtx.putImageData(patchImg, 0, 0);
      compCtx.drawImage(patchCanvas, left, top);
    }

    if(set.has(i)){
      outCtx.clearRect(0, 0, outWidth, outHeight);
      outCtx.drawImage(compCanvas, 0, 0, outWidth, outHeight);
      frameDelaysMs.push(delays?.[frames.length]??gif.delays[i]);
      frames.push(outCanvas.toDataURL("image/png"));
    }

    // Apply GIF disposal method for next frame
    if (frame.disposalType === 2) {
      // Restore frame region to transparent background
      compCtx.clearRect(left, top, width, height);
    } else if (frame.disposalType === 3 && savedImageData) {
      compCtx.putImageData(savedImageData, 0, 0);
    }
  }

  return {
    id: `src-gif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    kind: "gif",
    width: outWidth,
    height: outHeight,
    frames,
    frameDelaysMs,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Loads one or more uploaded raster image files (PNG/WebP/JPG/GIF) into a FrameSource.
 * If a single GIF file is provided, decodes all its frames with gifuct-js.
 */
export async function loadFilesToFrameSource(files: FileList | File[]): Promise<FrameSource> {
  const fileArr = Array.from(files);
  if (fileArr.length === 0) {
    throw new Error("No files selected.");
  }

  if (
    fileArr.length === 1 &&
    (fileArr[0].type === "image/gif" || fileArr[0].name.toLowerCase().endsWith(".gif"))
  ) {
    const buf = await fileArr[0].arrayBuffer();
    return decodeGifToFrameSource(buf, fileArr[0].name.replace(/\.gif$/i, ""));
  }

  // Sort multi-file uploads naturally (frame1, frame2, ..., frame10)
  fileArr.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  const frames: string[] = [];
  let width = 400;
  let height = 400;

  for (let i = 0; i < fileArr.length; i++) {
    const file = fileArr[i];
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
      reader.readAsDataURL(file);
    });

    const img = await loadImageElement(dataUrl);
    if (i === 0) {
      const maxDim = 640;
      const scale = Math.max(img.width, img.height) > maxDim ? maxDim / Math.max(img.width, img.height) : 1;
      width = Math.max(1, Math.round(img.width * scale));
      height = Math.max(1, Math.round(img.height * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      // Fit proportionally centered preserving transparency
      const ratio = Math.min(width / img.width, height / img.height);
      const dw = img.width * ratio;
      const dh = img.height * ratio;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
      frames.push(canvas.toDataURL("image/png"));
    }
  }

  const baseName =
    fileArr.length === 1
      ? fileArr[0].name.replace(/\.[^/.]+$/, "")
      : `${fileArr[0].name.replace(/\.[^/.]+$/, "")} (${fileArr.length} poses)`;

  return {
    id: `src-img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: baseName,
    kind: "images",
    width,
    height,
    frames,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Evenly samples `targetCount` frame indices from a source with `totalFrames` frames.
 */
export function pickEvenFrameIndices(totalFrames: number, targetCount: number): number[] {
  if (totalFrames <= 0 || targetCount <= 0) return [];
  if (totalFrames === 1) return Array.from({ length: targetCount }, () => 0);
  const result: number[] = [];
  for (let i = 0; i < targetCount; i++) {
    const idx = Math.min(totalFrames - 1, Math.floor((i * totalFrames) / targetCount));
    result.push(idx);
  }
  return result;
}

/**
 * Loads an image data URL into an HTMLImageElement with caching.
 */
const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) return cached;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      reject(new Error("Failed to load frame image"));
    };
    img.src = src;
  });

  // Cap cache size to prevent unbounded growth
  if (imageCache.size > 400) {
    const firstKey = imageCache.keys().next().value;
    if (firstKey) imageCache.delete(firstKey);
  }
  imageCache.set(src, promise);
  return promise;
}

/**
 * Applies a ZonePalette (hue, saturation, contrast, color tint) directly into a PNG data URL
 * while preserving exact alpha transparency. Used identically by Canvas preview, 3D textures,
 * PNG export, and SVG embedded <image> export so colors always match outside the app!
 */
const tintedFrameCache = new Map<string, string>();

export function isPaletteIdentity(palette?: ZonePalette): boolean {
  if (!palette) return true;
  return (
    palette.tintStrength <= 0.001 &&
    Math.abs(palette.hueShiftDeg) <= 0.5 &&
    Math.abs(palette.saturation - 1.0) <= 0.01 &&
    Math.abs(palette.contrast - 1.0) <= 0.01
  );
}

export async function bakePaletteIntoDataUrl(
  dataUrl: string,
  palette?: ZonePalette
): Promise<string> {
  if (!palette || isPaletteIdentity(palette)) return dataUrl;

  const cacheKey = `${dataUrl.slice(0, 64)}_${dataUrl.length}_${palette.tintHex}_${palette.tintStrength.toFixed(2)}_${palette.hueShiftDeg}_${palette.saturation.toFixed(2)}_${palette.contrast.toFixed(2)}`;
  const cached = tintedFrameCache.get(cacheKey);
  if (cached) return cached;

  const img = await loadImageElement(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width || 256;
  canvas.height = img.naturalHeight || img.height || 256;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return dataUrl;

  // Apply CSS filter for hue/saturation/contrast if supported
  const filters: string[] = [];
  if (Math.abs(palette.hueShiftDeg) > 0.5) filters.push(`hue-rotate(${palette.hueShiftDeg}deg)`);
  if (Math.abs(palette.saturation - 1) > 0.01) filters.push(`saturate(${Math.round(palette.saturation * 100)}%)`);
  if (Math.abs(palette.contrast - 1) > 0.01) filters.push(`contrast(${Math.round(palette.contrast * 100)}%)`);
  if (filters.length > 0) {
    ctx.filter = filters.join(" ");
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  ctx.filter = "none";

  // Blend tint while preserving exact alpha channel
  if (palette.tintStrength > 0.001) {
    const hex = palette.tintHex.replace("#", "");
    const tr = parseInt(hex.slice(0, 2), 16) || 0;
    const tg = parseInt(hex.slice(2, 4), 16) || 0;
    const tb = parseInt(hex.slice(4, 6), 16) || 0;
    const strength = Math.max(0, Math.min(1, palette.tintStrength));

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a === 0) continue;
      // Preserve luminance modulation so shadows & highlights stay crisp under the tint
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      const lumBoost = 0.25 + 0.95 * lum;
      const targetR = Math.min(255, tr * lumBoost);
      const targetG = Math.min(255, tg * lumBoost);
      const targetB = Math.min(255, tb * lumBoost);
      d[i] = Math.round(d[i] * (1 - strength) + targetR * strength);
      d[i + 1] = Math.round(d[i + 1] * (1 - strength) + targetG * strength);
      d[i + 2] = Math.round(d[i + 2] * (1 - strength) + targetB * strength);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const out = canvas.toDataURL("image/png");
  if (tintedFrameCache.size > 300) {
    const firstKey = tintedFrameCache.keys().next().value;
    if (firstKey) tintedFrameCache.delete(firstKey);
  }
  tintedFrameCache.set(cacheKey, out);
  return out;
}
