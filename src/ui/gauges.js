// The speedometers: the analog dial and the digital cluster. Used by the cockpit and by the corner gauge of the outside cameras.
import { S, car } from '../state.js';
import { D2R, FONT, ang, rr, lit } from './draw.js';

const gearLabel = () => S.rev ? 'R' : S.neutral ? 'N' : 'D'+(S.gear+1);

function lamp(c,x,y,r,health){       // engine warning lamp
  if (health>=50) return;
  c.fillStyle = health<25 ? '#ff2a1a' : '#ffa000'; c.shadowColor=c.fillStyle; c.shadowBlur=r*1.5;
  c.beginPath(); c.arc(x,y,r,0,7); c.fill(); c.shadowBlur=0;
  c.fillStyle='#000'; c.font=`bold ${r*1.5}px ${FONT}`; c.textAlign='center'; c.textBaseline='middle'; c.fillText('!',x,y+r*.08);
}

function drawAnalog(c,cx,cy,r,val){
  const g = car.gauge, max = g.max, { face, ink, ring } = car.cabin.dial;
  c.save(); c.translate(cx,cy);
  let gr = c.createLinearGradient(-r,-r,r,r); gr.addColorStop(0,lit(ring[0])); gr.addColorStop(.45,lit(ring[1])); gr.addColorStop(1,lit(ring[0]));
  c.beginPath(); c.arc(0,0,r,0,7); c.fillStyle=gr; c.fill();
  let fc = c.createRadialGradient(0,-r*.25,r*.1,0,0,r*.95); fc.addColorStop(0,face[0]); fc.addColorStop(1,face[1]);   // lit from behind, so not dimmed at night
  c.beginPath(); c.arc(0,0,r*.935,0,7); c.fillStyle=fc; c.fill();
  c.lineCap='butt';
  for (let t=0;t<=max+.01;t+=g.step/2){
    const major = Math.abs(t%g.step)<.01, a = -135+270*t/max;
    const [x0,y0]=ang(a,r*.88), [x1,y1]=ang(a,r*(.88-(major?.13:.07)));
    c.strokeStyle = t>max*.9 ? '#ff5a3c' : ink; c.lineWidth = major ? r*.028 : r*.015;
    c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke();
  }
  c.fillStyle=ink; c.textAlign='center'; c.textBaseline='middle';
  for (let t=0;t<=max+.01;t+=g.step){
    const a = -135+270*t/max, [x,y]=ang(a,r*.64); c.font=`${t%(g.step*2)===0?'bold ':''}${r*(t%(g.step*2)===0?.14:.1)}px ${FONT}`; c.fillText(t,x,y);
  }
  c.font=`${r*.1}px ${FONT}`; c.fillText(g.unit,0,-r*.3);
  // lcd
  rr(c,-r*.36,r*.38,r*.72,r*.26,r*.04); c.fillStyle='#0b0605'; c.fill();
  c.fillStyle='#ff9a4a'; c.font=`bold ${r*.12}px ${FONT}`; c.fillText(`${gearLabel()}   ${(S.dist/1000).toFixed(1)} km`,0,r*.52);
  lamp(c,-r*.52,r*.5,r*.06,S.health);
  // needle
  c.save(); c.rotate((-135+270*Math.min(1.03,Math.max(0,val/max)))*D2R);
  c.shadowColor='#ff3b1d'; c.shadowBlur=r*.08;
  const ng=c.createLinearGradient(0,r*.2,0,-r*.9); ng.addColorStop(0,'#ff5a2a'); ng.addColorStop(1,'#ff2a12');
  c.fillStyle=ng; c.beginPath(); c.moveTo(-r*.03,r*.2); c.lineTo(-r*.018,-r*.9); c.lineTo(r*.018,-r*.9); c.lineTo(r*.03,r*.2); c.closePath(); c.fill();
  c.restore(); c.shadowBlur=0;
  const hub=c.createRadialGradient(-r*.04,-r*.04,r*.02,0,0,r*.17); hub.addColorStop(0,'#3a3a3d'); hub.addColorStop(1,'#050505');
  c.beginPath(); c.arc(0,0,r*.17,0,7); c.fillStyle=hub; c.fill();
  c.restore();
}

function drawDigital(c,cx,cy,r,val){
  c.save(); c.translate(cx,cy);
  rr(c,-1.55*r,-1.18*r,3.1*r,2.36*r,.28*r); c.fillStyle='#08090b'; c.fill(); c.strokeStyle='#23262b'; c.lineWidth=r*.02; c.stroke();
  const red = car.redline, rpmK = S.rpm/1000;
  const toCanvas = a => (a-90)*D2R;
  // progress band
  const a1 = 180+30*Math.min(9.5,rpmK);
  const bg = c.createLinearGradient(-r,r,-r,-r); bg.addColorStop(0,'rgba(255,255,255,.95)'); bg.addColorStop(1,'rgba(150,150,155,.55)');
  c.beginPath(); c.arc(0,0,r*.84,toCanvas(180),toCanvas(a1)); c.lineWidth=r*.13; c.strokeStyle = rpmK>=red ? 'rgba(255,90,60,.9)' : bg; c.stroke();
  // ticks
  for (let k=0;k<=9.51;k+=.1){
    const major = Math.abs(k-Math.round(k))<.01, a = 180+30*k;
    const [x0,y0]=ang(a,r*1.0), [x1,y1]=ang(a,r*(major?.9:.945));
    c.strokeStyle = k>=red ? '#ff5a3c' : '#f4f4f4'; c.lineWidth = major ? r*.022 : r*.012;
    c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke();
  }
  // inner ring + numbers
  c.beginPath(); c.arc(0,0,r*.74,0,7); c.strokeStyle='rgba(255,255,255,.75)'; c.lineWidth=r*.012; c.stroke();
  c.textAlign='center'; c.textBaseline='middle'; c.font=`${r*.17}px ${FONT}`;
  for (let k=0;k<=9;k++){ const [x,y]=ang(180+30*k,r*.6); c.fillStyle = k>=red ? '#ff7a5c':'#fff'; c.fillText(k,x,y); }
  // speed
  c.strokeStyle='rgba(255,255,255,.55)'; c.lineWidth=r*.01;
  c.beginPath(); c.moveTo(-r*.4,-r*.3); c.lineTo(r*.4,-r*.3); c.moveTo(-r*.4,r*.3); c.lineTo(r*.4,r*.3); c.stroke();
  c.fillStyle='#fff'; c.font=`bold ${r*.46}px ${FONT}`; c.fillText(Math.round(val),0,r*.0);
  c.font=`bold ${r*.12}px ${FONT}`; c.textAlign='right'; c.fillText(car.gauge.unit.toUpperCase(),r*.4,r*.43);
  c.textAlign='left'; c.fillStyle='#bfc4cc'; c.fillText(gearLabel(),-r*.4,r*.43);
  c.font=`${r*.075}px ${FONT}`; c.fillStyle='#aab'; c.textAlign='left'; c.fillText('x1000RPM',r*.52,r*1.02);
  lamp(c,-r*1.3,-r*.92,r*.075,S.health);
  c.restore();
}
export function drawGauge(c,cx,cy,r){ (car.gauge.type==='analog'?drawAnalog:drawDigital)(c,cx,cy,r,S.needle); }
