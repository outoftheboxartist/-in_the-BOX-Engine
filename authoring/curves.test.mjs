import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {profile,bands,bandPath,shapes} from '../web/workbench-live/curves.mjs'
const source=readFileSync('web/workbench-live/index-trace-registered-v1.js','utf8')
const fn=name=>source.match(new RegExp('function '+name+'\\(.*?(?=function )'))[0]
const gd=Function('bands','profile',fn('Xs')+fn('qc')+fn('gd')+';return gd')(bands,profile)
const area={x:-30,y:-30,width:60,height:60},anchor={x:0,y:0}
const z={slitPitchMm:6,windowWidth:.7,frameCount:6,phase:.21}
test('legacy zones remain unchanged',()=>assert.deepEqual(gd(area,anchor,z,'bar'),gd(area,anchor,{...z,slitCurve:{kind:'Straight'}},'bar')))
for(const kind of shapes.slice(1))test(kind+' maintains six-frame registration and spacing',()=>{
 for(const angle of [0,39,90,224]){
 const a=angle*Math.PI/180,u=Math.cos(a),v=Math.sin(a)
 const s={...z,revealDirection:{angle},slitCurve:{kind,points:Array.from({length:33},(_,i)=>Math.cos(i*Math.PI/8))}}
 const slits=gd(area,anchor,s,'slit')
 const mid=(b,i)=>{const l=b.corners[i],r=b.corners.at(-1-i);return ((l.x+r.x)*u+(l.y+r.y)*v)/2}
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7)
 const slit=slits[4]
 assert.ok(bandPath(slit).endsWith(' Z'))
 for(let frame=0;frame<6;frame++){
 const rear=gd(area,anchor,s,'pose',frame)
 const match=rear.find(b=>Math.abs(mid(b,0)+frame-mid(slit,0))<1e-7)
 assert.ok(match)
 for(let i=0;i<slit.corners.length/2;i++){
 near(mid(slits[5],i)-mid(slit,i),6)
 near(mid(match,i)+frame,mid(slit,i))
 }
 }
 }
})
