export const GALLERY_ART_CENTER_HEIGHT_MM=1460;
export function wallStandOffMm(value:number){return Number.isFinite(value)?Math.max(0,Math.min(100,value)):0;}

export function paintGalleryTags(ctx:CanvasRenderingContext2D,kind:"smile"|"marks"){
  ctx.scale(ctx.canvas.width/256,ctx.canvas.height/256);
  ctx.lineCap="round";ctx.lineJoin="round";
  const line=(d:string,color:string,width:number,alpha=1)=>{
    ctx.save();ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(new Path2D(d));ctx.restore();
  };
  if(kind==="smile") {
    // Slightly uneven brush marks, not a manufactured icon.
    const blue="#1963d5";
    line("M124 34 C166 28 212 57 220 105 C229 157 194 205 145 218 C95 231 48 207 35 160 C19 107 47 60 87 42 Q104 35 124 34Z",blue,12,.75);
    line("M128 34 C175 33 210 67 221 110 C229 153 197 210 145 220 C96 228 49 206 35 161 C20 111 51 58 91 44", "#205ace",4.5,.68);
    line("M79 82 L110 116 M106 80 L81 114 M150 79 L183 112 M179 78 L153 114",blue,11,.92);
    line("M77 143 Q123 188 184 142",blue,13,.92);
    line("M202 190 Q208 215 202 234 M43 167 Q44 178 41 186",blue,4.5,.55);
    line("M234 54 L242 44 M225 39 L229 26","#559bf3",5,.72);
  }else{
    line("M26 147 Q58 102 83 98 Q101 99 91 122 L78 160 Q116 120 137 112 Q152 111 143 133 L123 162 Q156 139 184 144","#ac467f",9,.67);
    line("M26 174 Q89 162 153 174 M40 187 Q92 175 125 181","#389b83",6,.64);
    line("M161 93 L170 76 L174 97 L195 104 L175 110 L167 129 L161 110 L141 105 Z","#c3a047",5.6,.70);
    line("M198 125 L208 118 M207 138 L219 140 M23 133 L16 125","#4aa891",4.5,.56);
  }
}
