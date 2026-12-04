// Shared helpers for everything drawn on the 2D overlay: shapes, the font, cabin colours that darken at night, trim textures.
export const D2R = Math.PI/180;
export const FONT = '"Segoe UI",Arial,sans-serif';
export const ang = (a,r)=>[Math.sin(a*D2R)*r, -Math.cos(a*D2R)*r];      // degrees clockwise from the top
export function rr(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
export function disc(c,x,y,r){ c.beginPath(); c.arc(x,y,r,0,7); }
export function label(c,text,x,y,size,color,align='center',bold=true){
  c.fillStyle=color; c.font=`${bold?'bold ':''}${size}px ${FONT}`; c.textAlign=align; c.textBaseline='middle'; c.fillText(text,x,y);
}

// Surfaces go through lit(), so the cabin is dim at night; screens, lamps and ambient light use their colour directly.
let light = 1;
const shades = new Map();
export function setCabinLight(dark){
  const l = 1 - .62*Math.round(dark*32)/32;                              // in steps, so the colours are worked out again only while night falls
  if (l !== light){ light = l; shades.clear(); }
}
export function lit(hex){
  let v = shades.get(hex);
  if (!v){ const n = parseInt(hex.slice(1),16); v = `rgb(${(n>>16)*light|0},${(n>>8&255)*light|0},${(n&255)*light|0})`; shades.set(hex,v); }
  return v;
}

// Trim textures, drawn once each. They repeat, so each must join up with itself at the edges.
const TEXTURES = {
  wood(t){ t.canvas.width=512; t.canvas.height=64; t.fillStyle='#6e4020'; t.fillRect(0,0,512,64);
    for (let i=0;i<26;i++){
      t.strokeStyle = i%3 ? 'rgba(45,20,6,.38)' : 'rgba(214,146,84,.3)'; t.lineWidth = 1+i%4*.6; t.beginPath();
      for (let x=0;x<=512;x+=8){ const a=x/512*2*Math.PI, y=i*2.6-2+Math.sin(a+i*.22)*5+Math.sin(a*3+i*.5)*1.6; x ? t.lineTo(x,y) : t.moveTo(x,y); }
      t.stroke();
    } },
  alu(t){ t.canvas.width=256; t.canvas.height=64; t.fillStyle='#8d9299'; t.fillRect(0,0,256,64);
    for (let y=0;y<64;y++){ const k=Math.abs(Math.sin(y*12.9898)*43758.5453)%1; t.fillStyle = k>.5 ? `rgba(255,255,255,${(k-.5)*.3})` : `rgba(0,0,0,${(.5-k)*.3})`; t.fillRect(0,y,256,1); } },
  carbon(t){ t.canvas.width=t.canvas.height=12; t.fillStyle='#15171b'; t.fillRect(0,0,12,12);
    t.fillStyle='#343941'; t.fillRect(0,0,6,3); t.fillRect(3,3,6,3); t.fillRect(6,6,6,3); t.fillRect(9,9,3,3); t.fillRect(0,9,3,3);
    t.fillStyle='rgba(255,255,255,.07)'; t.fillRect(0,0,6,1); t.fillRect(3,3,6,1); t.fillRect(6,6,6,1); },
};
const patterns = {};
export function fillTexture(c,name){                                     // fills the current path
  if (!patterns[name]){ const t=document.createElement('canvas').getContext('2d'); TEXTURES[name](t); patterns[name]=c.createPattern(t.canvas,'repeat'); }
  c.fillStyle=patterns[name]; c.fill();
  if (light<1){ c.fillStyle=`rgba(0,0,0,${1-light})`; c.fill(); }
}
