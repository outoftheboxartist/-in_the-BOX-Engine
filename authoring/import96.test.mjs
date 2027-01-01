import {test} from 'node:test'
import assert from 'node:assert/strict'
import {autoColorRegions} from '../web/trace-registration/trace-registration.js'
import {outlineD,photoSettings,makePhotoMaskProject} from '../web/halftone-studio/photo-mask.mjs'
import {zoneOverlap} from '../web/halftone-studio/directional.mjs'
import {normalizeDirection} from '../web/halftone-studio/direction-dial.mjs'
import fs from 'node:fs'
test('color trace selects closed independent components, preserves holes and ignores background',()=>{
 const w=60,h=60,data=new Uint8ClampedArray(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let rgb=[0,0,0];if(x>5&&x<29&&y>5&&y<40)rgb=[255,50,40];if(x>12&&x<21&&y>14&&y<25)rgb=[0,0,0];if(x>34&&x<52&&y>10&&y<45)rgb=[20,230,220];data.set([...rgb,255],4*(x+y*w))
 }
 const z=autoColorRegions(data,w,h,{colors:3,minArea:10,ignoreBackground:true})
 assert(z.some(r=>r.colorHex==='#ff3228'&&r.rings.length===2))
 const red=z.find(r=>r.colorHex==='#ff3228'),cyan=z.find(r=>r.colorHex==='#14e6dc')
 assert(cyan);assert(!zoneOverlap(outlineD(red.rings),outlineD(cyan.rings)))
})
test('dial uses engine reveal direction, perpendicular lines and calibrated geometry',()=>{
 const p=photoSettings({angle:217,pitch:3.6,frames:4,opening:.7});assert.equal(p.revealDirection.angle,127);assert.equal(normalizeDirection(-90),270);assert.equal(normalizeDirection(360),0)
})
test('Cell Symphony includes actual separate pose sequences and enough pitch slots',()=>{
 const p=JSON.parse(fs.readFileSync(new URL('../web/cell-symphony-project.json',import.meta.url)))
 assert.equal(p.zones.length,16);const directions=new Set()
 for(const z of Object.values(p.settings)){directions.add(z.revealDirection.angle);const f=p.frameSources[z.sourceId];assert.equal(f.frames.length,z.frameCount);assert(new Set(f.frames).size>1);assert(z.windowWidth<z.slitPitchMm/z.frameCount)}
 assert(directions.size>6)
})
