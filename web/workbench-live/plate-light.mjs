// Face luminance, not a calibrated display. White film transmission 45%
// and a nominal display reference white of 100 cd/m².
export const panelGain = value => Math.max(0,Math.min(600,value))*.45/100
// Linear RGB shoulder. Scale all channels together to retain pigment hue.
const response = `
vec3 plateResponse121(vec3 c){
 float peak=max(c.r,max(c.g,c.b));
 float excess=max(0.,peak-.68);
 return c*((.68+excess/(1.+excess/.32))/(.68+excess));
}
`
export const plateCode = `
#ifdef USE_MAP
if(itbLevel>0.0 && cameraPosition.z>itbFront.z+0.0001 && itbFront.z>=0.0){
  vec2 frontUV=vMapUv;
  vec3 ray=itbFront-cameraPosition;
  vec2 backUV=vec2(.5)+(itbFront.xy-ray.xy*(itbFront.z/ray.z))/itbSize;
  vec2 fx=dFdx(frontUV),fy=dFdy(frontUV),bx=dFdx(backUV),by=dFdy(backUV);
  vec3 sum=vec3(0.);
  // Pair front and rear at each subpixel. Averaging the two plates
  // independently destroys phase information. Rotated stratified sampling.
  for(int i=0;i<20;i++){
    vec2 p=fract((float(i)+.5)*vec2(.05,.35))-.5;
    vec4 m=texture2D(map,frontUV+p.x*fx+p.y*fy);
    vec2 uv=backUV+p.x*bx+p.y*by;
    vec3 film=texture2D(itbRear,clamp(uv,0.,1.)).rgb;
    if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))film=vec3(0.);
    sum+=mix(plateResponse121(film*(itbLevel+itbAmbient*.14)),plateResponse121(m.rgb*itbFace)+vec3(.005)*itbAmbient,m.a);
  }
  vec3 L=sum*.05;
  itbColor=L;
  diffuseColor=vec4(itbColor,1.);
  itbDone=true;
}else{
  #include <map_fragment>
  // Shade only remaining mask fragments. Keep alpha and slit registration intact.
  float rim=min(1.,fwidth(diffuseColor.a));
  itbColor=plateResponse121(diffuseColor.rgb*itbFace)
    +vec3(.85,.94,1.)*(.005+.013*rim)*itbAmbient;
  itbDone=true;
}
#endif
`
export function linkPlates(mat,rear){
  const panel={value:0}
  if(rear){
    rear.toneMapped=false
    rear.customProgramCacheKey=()=>'panel121'
    rear.onBeforeCompile=shader=>{
      shader.uniforms.panel121=panel
      shader.fragmentShader=response+'uniform float panel121;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', 'if(panel121>0.) outgoingLight=plateResponse121(totalEmissiveRadiance);\n#include <opaque_fragment>')
    }
  }
  mat.toneMapped=false
  const u={itbFace:{value:1},itbLevel:{value:0},itbAmbient:{value:1},itbSize:{value:[1,1]},itbRear:{value:null}}
  mat.customProgramCacheKey=()=> 'plate-light-121'
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u)
    shader.vertexShader='varying vec3 itbFront;\n'+shader.vertexShader.replace('#include <project_vertex>','itbFront=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
    shader.fragmentShader=response+'uniform float itbFace;\nvarying vec3 itbFront;\nuniform float itbLevel, itbAmbient;\nuniform vec2 itbSize;\nuniform sampler2D itbRear;\n'+shader.fragmentShader.replace('#include <map_fragment>','bool itbDone=false; vec3 itbColor=vec3(0.);\n'+plateCode).replace('#include <opaque_fragment>','if(itbDone)outgoingLight=itbColor;\n#include <opaque_fragment>')
  }
  return (texture,width,height,level,studio,fill=0,backlight=level)=>{
    panel.value=backlight
    u.itbFace.value=(studio?.76:.06)+fill*1.2
    u.itbSize.value[0]=width;u.itbSize.value[1]=height
    u.itbRear.value=texture;u.itbLevel.value=texture?level:0;u.itbAmbient.value=(studio?.86:.04)+fill*.45
  }
}
