import {POND_MARKER} from "./pondWatchOptics";
import { projectStudioInk } from "./studioProjectionPass";
import { strToU8,zipSync } from "fflate";
import type { ProjectData } from "../types";
import {buildTopMaskSvgString,computeSheetLayout,getOrderedActiveZones,renderBottomArtCanvas,renderTopMaskCanvas} from "./interlaceEngine";
import {maskArtwork,paintTopPlate} from "./paintedMask";
import {withPngDensity} from "./pngDensity";

export const encodePrintPng=async (canvas:HTMLCanvasElement,pxPerMm:number)=>{
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Could not encode the print PNG.")),"image/png"));
  return withPngDensity(new Uint8Array(await blob.arrayBuffer()),pxPerMm);
};
export const printProjectSlug=(name:string)=>name.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
  .replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,100)||"untitled-project";

export async function renderPrintPlates(p:ProjectData, previewDensity?:number, only?:"front"|"rear") {
  if(!p.svgContent||!p.printSpec)throw Error("Load an artwork before exporting.");
  const layout=computeSheetLayout(p.svgContent,p.printSpec);
  const pxPerMm=previewDensity??Math.min(p.printSpec.dpi/25.4,4096/Math.max(layout.totalWidthMm,layout.totalHeightMm));
  const params={svgContent:p.svgContent,zones:p.zones,zoneSettings:p.settings,frameSources:p.frameSources,printSpec:p.printSpec,
    commonAnchor:p.commonAnchor??{x:layout.viewBox.minX+layout.viewBox.vbWidth/2,y:layout.viewBox.minY+layout.viewBox.vbHeight/2},
    pxPerMm,forPrintExport:true};
  const artwork=maskArtwork(p.svgContent);
  const top=renderTopMaskCanvas({...params,opaqueSurround:Boolean(artwork)});
  const rear=only==="front"?null:await renderBottomArtCanvas(params);
  if(artwork&&only!=="rear")await paintTopPlate(top.canvas,artwork,layout.artRectMm,pxPerMm);
  const studio=p.walkaroundStudio;
  const ink=only?studio?.ink.filter(layer=>layer.layer===(only==="front"?"front":"back")):studio?.ink;
  if(studio&&ink?.length){
    const target=rear?.canvas??document.createElement("canvas");
    if(!rear){target.width=top.canvas.width;target.height=top.canvas.height;}
    await projectStudioInk(target,top.canvas,{widthMm:layout.totalWidthMm,heightMm:layout.totalHeightMm,gapMm:p.printSpec.plateGapMm},{...studio,ink});
  }
  return {rear:rear?.canvas,top:top.canvas,artwork,layout,params,pxPerMm};
}
export async function makePrintPackage(p:ProjectData) {
  if(!p.svgContent||!p.printSpec)throw Error("Load an artwork before exporting.");
  if(!getOrderedActiveZones(p.zones,p.settings,{forPrintExport:true}).length)throw Error("Add an active zone before exporting.");
  const {rear,top,artwork,layout,params,pxPerMm}=await renderPrintPlates(p);
  if(!rear)throw Error("Could not render the rear plate.");
  const bottomPng=await encodePrintPng(rear,pxPerMm),topPng=await encodePrintPng(top,pxPerMm);
  const slug=printProjectSlug(p.projectName);
  // Geometric-only vector alternative: no painted artwork, and the surround is not part of this SVG.
  const direct=p.svgContent.includes(POND_MARKER)||p.svgContent.includes('data-inthebox-phase-field="bone-eclipse"')||p.svgContent.includes('data-inthebox-otb-fireflies="true"');
  const mask=buildTopMaskSvgString({...params,projectName:p.projectName,mode:direct?"cricut":"standard",cutStyle:direct?"slits":"bars"});
  const text=[
    p.projectName + " · MATCHED PRINT LAYERS",
    "",
    `SHEET: ${layout.totalWidthMm.toFixed(2)} × ${layout.totalHeightMm.toFixed(2)} mm (includes any registration margin).`,
    `VISIBLE ART: ${p.printSpec.widthMm.toFixed(2)} × ${p.printSpec.heightMm.toFixed(2)} mm.`,
    `CALIBRATION: ${p.printSpec.plateGapMm.toFixed(2)} mm between plates${p.printSpec.calibrationDistanceMm?` at a ${p.printSpec.calibrationDistanceMm} mm viewing distance`:""}.`,
    `RASTER: ${rear.width} × ${rear.height} px at mapped ${(25.4*pxPerMm).toFixed(1)} DPI. Both PNGs share the same size and origin.`,
    "",
    "1. Print the two PNGs at Actual Size / 100%. Disable Fit to Page.",
    "2. Keep the front PNG's slits clear and the printed bars opaque. Print the rear image separately.",
    artwork?"3. For white or light front artwork to block light, use opaque white material or ink. A household printer on clear film generally cannot print white.":"3. Use opaque ink or film for the front bars.",
    "4. Align both layers in the same orientation and check a small patch before cutting the full sheet.",
    direct?"The SVG contains the positive shapes of the cutout openings; size the sheet before cutting.":"Optional mask SVG is geometry only, without the printed painting or opaque surround. Use the front PNG as the colored print reference.",
    p.walkaroundStudio?.ink.length?"Drawn sequences use their saved numbered eye positions and the closed parallel print gap. Preview layer visibility and opacity are not applied.":"Camera, lighting and temporary 3D tilt do not affect these files. They use the saved Print Settings."
  ].join("\n");
  const bytes=zipSync({[`01-${slug}-bottom-interlaced.png`]:bottomPng,[`02-${slug}-top-clear-slits.png`]:topPng,
    [`03-${slug}-${direct?"cut-openings":"mask-geometry-only"}.svg`]:strToU8(mask.svg),[`${slug}-print-at-actual-size.txt`]:strToU8(text)},{level:0});
  return new Blob([bytes as BlobPart],{type:"application/zip"});
}
