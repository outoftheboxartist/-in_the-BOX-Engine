export const BASE_W=164,BASE_D=128,PITCH=8,FRAMES=4,REF=450,REFERENCE_GAP=35;
export const CAM={az:-1.46,elev:1.16,roll:0,zoom:1},PLATE={x:0,y:0,gap:35,twist:0,tilt:0};
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), wrap=x=>x-Math.floor(x);
export function zone(x,y){return y>=0?(x<0?0:1):(x<0?2:3)}
const k=Math.SQRT1_2;
export const directions=[[1,0],[k,k],[-k,k],[0,1]];
export function phase(x,y,pitch=PITCH){const [a,b]=directions[zone(x,y)];return wrap((a*x+b*y)/pitch)}
export function corners(x,y){return [[-x,-y],[x,-y],[x,y],[-x,y]]}
export function basis(p){
 const a=p.tilt*Math.PI/180,b=p.twist*Math.PI/180,c=Math.cos(a),s=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
 const u=[c*cb,c*sb,s],v=[-sb,cb,0],n=[-s*cb,-s*sb,c],gap=Math.max(p.gap,3+BASE_W/2*Math.abs(s));
 const to=(x,y)=>[p.x+u[0]*x+v[0]*y,p.y+u[1]*x+v[1]*y,gap+u[2]*x];
 return {u,v,n,gap,to};
}
export function lens(c,w,h,dolly=false){
 const sa=Math.sin(c.az),ca=Math.cos(c.az),se=Math.sin(c.elev),ce=Math.cos(c.elev),r=Math.cos(c.roll),s=Math.sin(c.roll);
 const d=dolly?REF/c.zoom:REF;
 const E=[d*ce*ca,d*ce*sa,16+d*se],F=[-ce*ca,-ce*sa,-se],R0=[-sa,ca,0],U0=[-se*ca,-se*sa,ce];
 const R=R0.map((x,i)=>x*r+U0[i]*s),U=U0.map((x,i)=>x*r-R0[i]*s);
 const scale=Math.min(w/195,h/153)*REF*(dolly?1:c.zoom), x0=w/2,y0=h*.53;
 const project=([x,y,z])=>{const v=[x-E[0],y-E[1],z-E[2]],d=dot(v,F);return [x0+scale*dot(v,R)/d,y0-scale*dot(v,U)/d]};
 return {E,F,R,U,project,scale,x0,y0};
}
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function inside(point,polygon){
 let s=0;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],v=(b[0]-a[0])*(point[1]-a[1])-(b[1]-a[1])*(point[0]-a[0]);if(Math.abs(v)<1e-7)continue;const q=Math.sign(v);if(s&&s!==q)return false;s=q}return !!s;
}
export const modeFor=(mode, points, quad)=> mode==='plate'?'plate':mode==='orbit'?'orbit':points.length===2&&points.every(p=>inside(p,quad))?'plate':'orbit';
export const turn=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
