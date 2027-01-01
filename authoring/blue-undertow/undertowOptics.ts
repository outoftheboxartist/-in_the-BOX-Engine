// All patch normals progress one slot per shared diagonal step: p/N = gap/d * dot(step,n).
export const UNDERTOW_GAP=15, UNDERTOW_DISTANCE=600, UNDERTOW_STEP=26, UNDERTOW_DROP=37, UNDERTOW_STOPS=9;
const variants=[
  ["blue-water","Blue water · vertical slits",0,"Dark navy front with no fish bones. Three larger, left-swimming fish appear in distinct colors."],
  ["red-channel","Rib cage · 38° white bars",128,"Opaque white rib bars follow the reference line; diagonal slits reveal the red drip and pool beneath."],
  ["bubble-1","Bubble 1 · horizontal slits",90,"Stops 1 and 2."],
  ["bubble-2","Bubble 2 · slight diagonal",72,"Stops 3 and 4."],
  ["bubble-3","Bubble 3 · diagonal",55,"Stops 5 and 6."],
  ["bubble-4","Bubble 4 · opposite diagonal",103,"Stops 7 and 8."],
  ["bubble-5","Bubble 5 · near vertical",15,"Stop 9."],
  ["red-cap","Red cap · opposite diagonal",110,"Small red pulse inside the upper-right hand-marked cutout."],
] as const;
export const makeUndertowZones = () => variants.map(([id,name,angle,notes])=>{
  const a=angle*Math.PI/180;
  const pitch=UNDERTOW_STOPS*UNDERTOW_GAP/UNDERTOW_DISTANCE*(UNDERTOW_STEP*Math.cos(a)+UNDERTOW_DROP*Math.sin(a));
  const slit=(pitch/UNDERTOW_STOPS)*.84;
  return {id,name,angle,notes,pitch,slit};
});
