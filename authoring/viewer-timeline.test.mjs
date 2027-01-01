import assert from 'node:assert/strict';
import {test} from 'node:test';
import {markProgress,timedPosition,cueRange} from '../web/workbench-live/viewer-timeline.mjs';
const stop=(id,p)=>({id,p});
test('the audio clock reaches each camera position on the exact cue',()=>{
 const cues=[{time:1.56,p:0},{time:3.11,p:.5},{time:7.42,p:1}];
 for(const c of cues)assert.equal(timedPosition(cues,c.time,10),c.p);
 assert.equal(timedPosition(cues,.7,10),0);
 assert.equal(timedPosition(cues,9,10),1);
 assert.ok(Math.abs(timedPosition(cues,(3.11+7.42)/2,10)-.75)<1e-8);
});
test('no cues defaults to tracing the route across the song',()=>{
 assert.equal(timedPosition([],2,8),.25);
 assert.equal(timedPosition([],9,8),1);
});
test('moving the middle cue keeps times in travel order',()=>{
 assert.deepEqual(cueRange([stop('fish',0),stop('line',.5),stop('birds',1)],'line',{fish:1.56,birds:7.42},10),{min:1.57,max:7.41});
});
test('distance weighting and holds map marks to the existing playhead',()=>{
 const mark=(x,h=0)=>({eye:{xMm:x,yMm:0,zMm:600},holdS:h});
 assert.deepEqual(markProgress([mark(0,2),mark(10),mark(40)],8),[0,.4,1]);
 assert.deepEqual(markProgress([mark(0),mark(0),mark(0)],2),[0,.5,1]);
});

test('onion trail keeps the last distinct visits in order',async()=>{
 const {rememberStop}=await import('../web/workbench-live/viewer-timeline.mjs');
 assert.deepEqual(['home','fish','birds','fish','home','other','far'].reduce(rememberStop,[]),['fish','home','other','far']);
});
test('position inset respects x/y orientation and fits off-center stops',async()=>{
 const {eyeMap}=await import('../web/workbench-live/viewer-timeline.mjs');
 const map=eyeMap([{mark:{eye:{xMm:80,yMm:70}}},{mark:{eye:{xMm:-45,yMm:-25}}}]);
 assert.deepEqual(map({xMm:0,yMm:0}),[48,34]);
 assert.deepEqual(map({xMm:80,yMm:70}),[86,9]);
 const [x,y]=map({xMm:-45,yMm:-25});assert.ok(x<48&&y>34);
});

test('compact strip has one transport, jumps by card, and displays the previous camera mark',async()=>{
 const {ViewerTimeline}=await import('../web/workbench-live/viewer-timeline.mjs');
 const slots=[];let ix,jump;
 const R={createElement:(tag,props,...children)=>({tag,props:props||{},children}),useId:()=>'test-id',
  useState(value){const i=ix++;if(!(i in slots))slots[i]=typeof value==='function'?value():value;
   return [slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}]},
  useRef(value){return slots[ix++]??={current:value}},
  useEffect(){}};
 const stops=[{id:'fish',name:'Fish',p:0,mark:{eye:{xMm:-20,yMm:0,zMm:600},target:{xMm:0,yMm:0,zMm:0}}},
  {id:'birds',name:'Birds',p:1,mark:{eye:{xMm:20,yMm:0,zMm:600},target:{xMm:0,yMm:0,zMm:0}}}];
 function render(){
  ix=0;
  const tree=ViewerTimeline({R,compact:true,initialOpen:true,stops,progress:0,enabled:true,project:'fixture',route:'test',onSelect:row=>jump=row.id});
  const all=[];function visit(v){
   if(Array.isArray(v)){v.forEach(visit);return;}
   if(!v||typeof v!=='object')return;
   if(typeof v.tag==='function'){visit(v.tag(v.props));return;}
   all.push(v);visit(v.children);
  }visit(tree);return all;
 }
 let el=render();
 assert.equal(el.filter(t=>t.props['aria-label']==='Play viewing path').length,1);
 assert.equal(el.filter(t=>t.props['aria-label']==='Scrub viewing path').length,1);
 el.find(t=>t.props.title==='Jump to Birds').props.onClick();
 assert.equal(jump,'birds');
 el=render();
 assert.ok(el.some(t=>t.props['data-position-ghost']==='fish'));
 el.find(t=>t.props['aria-label']==='Music and beat cues').props.onClick();
 el=render();
 const inputs=el.filter(t=>t.tag==='input'&&t.props.type==='file');
 assert.equal(inputs.length,2);
 assert.match(inputs[0].props.accept,/audio/);
 assert.match(inputs[1].props.accept,/video/);
 inputs[1].props.onChange({target:{files:[{name:'fixture.mp4',type:'video/mp4',size:6100000}]}});
 assert.equal(render().find(t=>t.tag==='video').props.hidden,true);
});
