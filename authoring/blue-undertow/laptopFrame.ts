import { instrumentSVG } from "../svgParser";
import { DEFAULT_GRID_POSE_3D, DEFAULT_PRINT_SPEC, type ProjectData, type ViewerPath } from "../types";

export const FRAME_OPENING = { w: 241.3, h: 190.5 };
export const FRAME_TRIAL_DEPTH = { gap: 15, lid: 11.5, shell: 36, border: 25, seam: 0.55, hingeRadius: 1.6 };
export const FRAME_VIEW_DISTANCE = 600;
export const PREVIOUS_TAPE_GAP_MM=38.1;
// Scene mount only. No change to either optical plane.
export function galleryWallOffsetMm(screenGapMm:number){
  const shellBack = Math.max(.04,screenGapMm)-FRAME_TRIAL_DEPTH.seam-(FRAME_TRIAL_DEPTH.shell-FRAME_TRIAL_DEPTH.lid);
  const screenBack=-4.6;
  return Math.min(shellBack,screenBack)-.1;
}
// Translation for a lid rotating toward the viewer around a stationary upper pin.
export function lidHingeOffset(angle: number, pivotY: number, pivotZ: number) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { y: pivotY * (1 - c) - pivotZ * s, z: pivotZ * (1 - c) + pivotY * s };
}
const PATH: ViewerPath = {
  id: "laptop-frame-side", name: "Straight-on to either side", preset: "horizontal",
  viewingDistanceMm: FRAME_VIEW_DISTANCE,
  waypoints: [{xMm:-104,yMm:0},{xMm:104,yMm:0}],
};

export function fitLaptopFrame(base: ProjectData): ProjectData {
  const source = Object.values(base.frameSources).find(s => s.frames?.length >= 7);
  if (!source) throw new Error("The three-fish source was not found.");
  const {w,h}=FRAME_OPENING;
  const originalSvgContent = `<svg xmlns="http://www.w3.org/2000/svg" data-inthebox-laptop-frame="true" viewBox="0 0 ${w} ${h}"><rect id="visible-opening" width="${w}" height="${h}" fill="#02050e"/></svg>`;
  const {zones,instrumentedSvgContent}=instrumentSVG(originalSvgContent);
  const zone = zones[0];
  const gridPose3D={...DEFAULT_GRID_POSE_3D,gapMm:FRAME_TRIAL_DEPTH.gap};
  return {
    ...base, projectName:"Hinged Frame · Laptop Fish Test", fileName:"Hinged Frame Aperture.svg",
    originalSvgContent, svgContent:instrumentedSvgContent, zones,
    settings:{[zone.id]:{zoneId:zone.id, tagName:zone.tagName, originalId:zone.originalId,
      zoneName:"Visible glass opening · trial fit", frameCount:5, slitPitchMm:6,
      windowWidth:1.02, revealDirection:{angle:0,dx:1,dy:0}, phase:0,
      sourceId:source.id, selectedFrameIndices:[0,2,4,6,0], lockToCommonAnchor:true,
      notes:"Photo estimate 9½ × 7½ in. Default glass-to-screen gap: 15 mm. Keep 38.1 mm from the earlier tape reading as a comparison."}},
    frameSources:{[source.id]:source}, commonAnchor:{x:w/2,y:h/2},
    printSpec:{...DEFAULT_PRINT_SPEC,widthMm:w,heightMm:h,marginMm:0,
      includeRegistrationMarks:false,calibrationDistanceMm:FRAME_VIEW_DISTANCE,
      plateGapMm:FRAME_TRIAL_DEPTH.gap,paperColor:"#02050e"},
    gridPose3D,viewerPaths:[PATH],
    savedGridPoses:[FRAME_TRIAL_DEPTH.gap,PREVIOUS_TAPE_GAP_MM].map(gapMm=>({id:`frame-${gapMm}`,name:`${gapMm === FRAME_TRIAL_DEPTH.gap ? "Default" : "Earlier tape reading"} · ${gapMm} mm`,pose:{...gridPose3D,gapMm}})),
    updatedAt:new Date().toISOString(),
  };
}
