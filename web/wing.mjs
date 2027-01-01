/* Butterfly artwork from the original Butterfly Lightbox. */
export function fly(x,f,n,s){const ph=f/n*Math.PI*2,k=.5+.5*Math.cos(ph),sx=.16+.84*k;x.save();x.translate(0,s*.03-s*.025*Math.sin(ph));
  for(const side of[-1,1]){x.save();x.scale(side*sx,1);x.lineJoin='round';
    const up=x.createLinearGradient(0,-s*.4,s*.45,0);up.addColorStop(0,'#ffb629');up.addColorStop(.6,'#ff6a00');up.addColorStop(1,'#c22a00');
    const w1=new Path2D();w1.moveTo(0,-s*.03);w1.bezierCurveTo(s*.08,-s*.44,s*.47,-s*.47,s*.45,-s*.17);w1.bezierCurveTo(s*.44,-s*.03,s*.2,s*.03,0,s*.02);w1.closePath();x.fillStyle=up;x.fill(w1);x.lineWidth=s*.022;x.strokeStyle='#0a0a0a';x.stroke(w1);
    const w2=new Path2D();w2.moveTo(0,s*.02);w2.bezierCurveTo(s*.3,s*.03,s*.39,s*.2,s*.28,s*.36);w2.bezierCurveTo(s*.17,s*.45,s*.04,s*.27,0,s*.09);w2.closePath();x.fillStyle='#ff8a1a';x.fill(w2);x.stroke(w2);
    x.lineWidth=s*.008;x.beginPath();for(const[ex,ey]of[[.3,-.38],[.42,-.24],[.4,-.08],[.24,.2],[.2,.34]]){x.moveTo(s*.02,0);x.lineTo(s*ex,s*ey)}x.stroke();
    x.fillStyle='#fff';for(const[dx,dy,r]of[[.4,-.3,.016],[.43,-.2,.014],[.36,-.39,.014],[.27,.33,.013],[.32,.25,.012],[.41,-.1,.012]]){x.beginPath();x.arc(s*dx,s*dy,s*r,0,7);x.fill()}
    x.fillStyle=`rgba(0,0,0,${.35*(1-k)})`;x.fill(w1);x.fill(w2);x.restore()}
  x.fillStyle='#0a0a0a';x.beginPath();x.ellipse(0,s*.03,s*.022,s*.17,0,0,7);x.fill();x.beginPath();x.arc(0,-s*.15,s*.03,0,7);x.fill();
  x.lineWidth=s*.008;x.strokeStyle='#0a0a0a';x.beginPath();x.moveTo(0,-s*.17);x.quadraticCurveTo(-s*.05,-s*.3,-s*.1,-s*.31);x.moveTo(0,-s*.17);x.quadraticCurveTo(s*.05,-s*.3,s*.1,-s*.31);x.stroke();x.restore()}
