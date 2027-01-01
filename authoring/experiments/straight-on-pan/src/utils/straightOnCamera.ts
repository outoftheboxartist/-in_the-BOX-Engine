/** Screen displacement at the mask depth. A drag moves the scene with the finger;
 * both the eye and the look-at point translate together, so there is no orbit. */
export function straightOnDrag(
  dx:number, dy:number, height:number, eyeZ:number, referenceZ:number, fovDeg:number, lensZoom:number,
):{x:number;y:number} {
  const worldPerPixel = (2 * Math.max(.01, eyeZ - referenceZ) * Math.tan(fovDeg * Math.PI / 360)) /
    (Math.max(1,height) * Math.max(.01,lensZoom));
  return {x:-dx*worldPerPixel,y:dy*worldPerPixel};
}

/** Approach the mask, not merely magnify it. This changes actual ray parallax. */
export function straightOnDolly(eyeZ:number, referenceZ:number, factor:number, minZ:number, maxZ:number):number {
  const next = referenceZ + (eyeZ-referenceZ) * Math.min(4,Math.max(.25,factor));
  return Math.max(minZ,Math.min(Math.max(minZ,maxZ),next));
}
