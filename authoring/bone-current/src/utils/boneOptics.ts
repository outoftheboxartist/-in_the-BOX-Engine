export const BONE_DISTANCE=600,BONE_GAP=15,BONE_TAIL_STEP=30,BONE_EYE_STEP=22,BONE_FRAMES=7;
export const BONE_STOPS=[
  {name:"Center",xMm:0,yMm:0},
  {name:"Toward tail",xMm:-180,yMm:0},
  {name:"Shark rise",xMm:0,yMm:-132},
  {name:"Cross current",xMm:-94,yMm:-74},
] as const;
export const BONE_PEEKS=BONE_STOPS.map((s,i)=>i===2?{...s,yMm:-66}:s);
export function boneGeometry(angle:number,eye=false,frames=5) {
 const a=angle*Math.PI/180;
 const dx=Math.cos(a),dy=Math.sin(a);
 const distance=eye?(-132/(frames-1))*dy:(-180/(frames-1))*dx;
 const slot=distance*BONE_GAP/BONE_DISTANCE;
 return {revealDirection:{angle,dx,dy},slitPitchMm:slot*frames,windowWidth:slot*.9,frameCount:frames};
}
export const BONE_ZONES=[
 {id:"eye-shark",name:"Eye socket · horizontal shark slits",angle:-90,eye:true,path:'<ellipse id="eye-shark" cx="494.5" cy="267" rx="17.5" ry="12.6"/>'},
 {id:"fin-dorsal",name:"Dorsal fin rays · steep diagonal",angle:219,eye:false,path:'<path id="fin-dorsal" d="M263 187 Q285 158 319 145 Q363 128 389 143 Q424 153 437 193 L419 199 Q365 179 338 192 Q320 199 298 206 Z"/>'},
 {id:"rib-upper",name:"Upper rib fan · opposing diagonal",angle:155,eye:false,path:'<path id="rib-upper" d="M260 227 Q294 212 326 201 Q365 189 390 199 Q421 201 442 219 L439 236 Q396 230 355 235 Q298 247 262 240 Z"/>'},
 {id:"rib-gill",name:"Gill ribs · narrow near-vertical slits",angle:193,eye:false,path:'<path id="rib-gill" d="M374 258 Q400 253 434 251 L446 272 L436 303 Q427 318 408 318 L382 303 Z"/>'},
 {id:"rib-low",name:"Lower ribs · side walk",angle:175,eye:false,path:'<path id="rib-low" d="M251 260 Q300 267 358 252 L368 258 L374 300 Q356 319 329 323 Q284 306 250 279 Z"/>'},
 {id:"fin-belly",name:"Belly fin rays · reverse diagonal",angle:145,eye:false,path:'<path id="fin-belly" d="M254 286 Q277 299 300 316 Q324 332 354 332 Q375 327 399 321 L404 338 Q381 352 350 363 Q264 373 241 338 Q235 320 254 286 Z"/>'},
 {id:"tail-high",name:"Upper tail fan · diagonal cut",angle:214,eye:false,path:'<path id="tail-high" d="M150 192 Q173 187 200 205 L237 224 L239 237 Q213 232 187 231 L153 226 Z"/>'},
 {id:"tail-low",name:"Lower tail fan · opposing cut",angle:141,eye:false,path:'<path id="tail-low" d="M155 271 Q188 263 213 259 L233 258 L234 275 Q212 283 188 290 Q162 296 149 288 Z"/>'},
] as const;
