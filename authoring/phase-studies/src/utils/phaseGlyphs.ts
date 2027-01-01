// Viewing coordinates refer to the eye relative to the sheet center (millimeters, +Y down).
export const PHASE_DISTANCE=600, PHASE_GAP=15;
export const PHASE_STOPS=[
  {name:"Center",xMm:0,yMm:0},
  {name:"Side step",xMm:132,yMm:0},
  {name:"Low view",xMm:0,yMm:132},
  {name:"High diagonal",xMm:-186,yMm:-111},
] as const;
const mod=(v:number,n:number)=>((v%n)+n)%n;
export type PhaseOptics={angle:number;pitch:number;frames:number;aperture:number;slots:number[];worst:number};
export function posePosition(angle:number,pitch:number,count:number,xMm:number,yMm:number) {
  const rad=angle*Math.PI/180;
  return ((xMm*Math.cos(rad)+yMm*Math.sin(rad))*PHASE_GAP/PHASE_DISTANCE)*count/pitch;
}
const pick=(a:number,p:number,n:number,w:number):PhaseOptics=>{
  const phases=PHASE_STOPS.map(s=>posePosition(a,p,n,s.xMm,s.yMm));
  return {angle:a,pitch:p,frames:n,aperture:w,slots:phases.map(v=>mod(Math.round(v),n)),worst:Math.max(...phases.map(v=>Math.abs(v-Math.round(v))))};
};
function order<T extends PhaseOptics>(list:T[]){
  return list.sort((a,b)=>(a.worst+.013*Math.abs(a.pitch-5))-(b.worst+.013*Math.abs(b.pitch-5))||a.angle-b.angle||a.pitch-b.pitch);
}
const cache=new Map<number,PhaseOptics[]>();
export function binaryOptics(tag:number,shuffle=0):PhaseOptics {
  if(!cache.has(tag)){
    const fits:PhaseOptics[]=[];
    for(let angle=0;angle<180;angle++) for(let j=75;j<=210;j++){
      const pitch=j/25, o=pick(angle,pitch,2,.66);
      if(o.worst>.16||o.slots[1]+2*o.slots[2]+4*o.slots[3]!==tag)continue;
      fits.push(o);
    }
    if(!fits.length)throw Error("No optical two-state solution for this cell.");
    cache.set(tag,order(fits));
  }
  const options=cache.get(tag)!;
  return options[shuffle%Math.min(12,options.length)];
}
const satelliteCache=new Map<number,PhaseOptics[]>();
export function satelliteOptics(count:number,shuffle=0):PhaseOptics {
  if(!satelliteCache.has(count)){
    const fits:PhaseOptics[]=[];
    for(let angle=0;angle<180;angle++) for(let j=78;j<=235;j++){
      const pitch=j/25,o=pick(angle,pitch,count,.69);
      if(o.worst>.14||new Set(o.slots).size!==4||pitch/count<.52)continue;
      fits.push(o);
    }
    if(!fits.length)throw Error("No four-stop lunar optical solution.");
    satelliteCache.set(count,order(fits));
  }
  const options=satelliteCache.get(count)!;
  return options[shuffle%Math.min(52,options.length)];
}

// Three mixed-axis witness cells: right-facing, diagonal 50/50, and down-facing.
// The white/black blend is made by rays through adjacent slots, not computed opacity.
export const WITNESS_OPTICS=( [0,45,90] as const).map(angle=>pick(angle,angle===45?9.33381:6.6,2,.70));
export function expectedWhiteShare(o:PhaseOptics,xMm:number,yMm:number) {
  const phase=posePosition(o.angle,o.pitch,o.frames,xMm,yMm);
  const n=Math.round(phase),fraction=phase-n;
  const primary=Math.min(1,Math.max(0,(.5-Math.abs(fraction)+o.aperture/2)/o.aperture));
  return mod(n,2)?primary:1-primary;
}

// Artwork is encoded as three independent light/dark masks, not a composited image switch.
export const SQUARE_GLYPHS=[
  [ // sound-wave reference; alternating high and low bars
    "...........",
    ".....#...#.",
    "..#..#.#.#.",
    ".###.#.###.",
    "###########",
    ".###.#.###.",
    "..#..#.#.#.",
    ".....#...#.",
    "...........",
  ],
  [
    "....###....",
    "..##...##..",
    ".#.......#.",
    "#....#....#",
    "#...###...#",
    "#....#....#",
    ".#.......#.",
    "..##...##..",
    "....###....",
  ],
  [
    "..##...##..",
    "...#...#...",
    "..##...##..",
    "...........",
    ".#.......#.",
    ".##.....##.",
    "..#.....#..",
    "...#####...",
    "...........",
  ],
];
export const ROUND_GLYPHS=[
  [
    "...........",
    ".....#.....",
    "....###....",
    "...#####...",
    "###########",
    "...#####...",
    "....###....",
    ".....#.....",
    "...........",
  ],
  [
    "..#.....#..",
    ".#.#...#.#.",
    "#...###...#",
    "#.........#",
    "#.........#",
    ".#.......#.",
    "..#.....#..",
    "...#...#...",
    "....###....",
  ],
  [
    "......##...",
    "....##.#...",
    ".###...#...",
    "#......#..#",
    "#........##",
    ".#......#..",
    "..#....#...",
    "...####....",
    "...........",
  ],
];
