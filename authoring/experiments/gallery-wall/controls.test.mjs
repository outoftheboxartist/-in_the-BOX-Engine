import test from 'node:test';
import assert from 'node:assert/strict';
class Target{
 constructor(value){this.dataset={view:value};this.listeners={};this.a={}}
 addEventListener(k,fn){this.listeners[k]=fn}
 setAttribute(k,v){this.a[k]=v}
 focus(){this.focused=true}
 fire(k,e={}){return this.listeners[k](e)}
}
test('gallery views, backlight and swipe change only the isolated image',async()=>{
 const els=Object.fromEntries(['view','stage','caption','place','lights','lightState','positions'].map(k=>['#'+k,new Target()]));
 const views=['left','center','right'].map(v=>new Target(v));
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{connection:{saveData:true}}});
 globalThis.document={querySelector:k=>els[k],querySelectorAll:()=>views};
 globalThis.Image=class{async decode(){}};
 await import('../../../dist/gallery-wall/studio.mjs');
 const done=()=>new Promise(resolve=>setImmediate(resolve));
 views[0].fire('click');await done();
 assert.match(els['#view'].src,/left.webp$/);
 els['#lights'].fire('click');await done();
 assert.match(els['#view'].src,/dark.webp$/);
 assert.equal(els['#lights'].a['aria-pressed'],'false');
 els['#lights'].fire('click');await done();
 assert.match(els['#view'].src,/left.webp$/);
 els['#positions'].fire('keydown',{key:'ArrowRight',preventDefault(){}});await done();
 assert.match(els['#view'].src,/center.webp$/);
 assert.ok(views[1].focused);
 els['#stage'].fire('pointerdown',{clientX:170,clientY:80,pointerId:2});
 els['#stage'].fire('pointerup',{clientX:55,clientY:82,pointerId:2});await done();
 assert.match(els['#view'].src,/right.webp$/);
 assert.equal(views[2].a['aria-pressed'],'true');
});
