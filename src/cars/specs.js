// Car data only: body shape numbers per style, the cabin per style, and the five playable cars.
export const STYLES = {
  // kind drives the per-car details; hf = hood length share, nd = nose drop, rc = roof camber, wr = wheel radius
  hatch : {kind:"hatch",  len:4.2, wid:1.78, bodyH:.66, ch:.52, cl:.62, off:-.11,  tsx:.86, fi:1.1, ri:.55, hf:.30, nd:.02, rc:.05, wr:.34, rim:0xc9ccd1},
  sedan : {kind:"sedan",  len:4.8, wid:1.82, bodyH:.64, ch:.50, cl:.62, off:-.11,  tsx:.85, fi:1.2, ri:1.5, hf:.30, nd:.03, rc:.06, wr:.35, rim:0xb9bdc4},
  muscle: {kind:"muscle", len:4.9, wid:1.95, bodyH:.72, ch:.46, cl:.56, off:-.12,  tsx:.84, fi:1.1, ri:1.25,hf:.34, nd:.04, rc:.05, wr:.37, rim:0x2a2c31},
  coupe : {kind:"coupe",  len:4.4, wid:1.85, bodyH:.66, ch:.50, cl:.72, off:-.12,  tsx:.80, fi:.8,  ri:1.9, hf:.27, nd:.14, rc:.07, wr:.35, rim:0xc4c7cc},
  super : {kind:"super",  len:4.6, wid:2.00, bodyH:.56, ch:.40, cl:.42, off:-.01,  tsx:.78, fi:.9,  ri:1.1, hf:.30, nd:.02, rc:.04,   wr:.37, rim:0xcfd3d8, nf:.78},
};
// What the driver sees in the cockpit view (drawn by ui/dashboard.js and ui/steering-wheel.js).
// pillar = width of the windscreen pillar at the top, roofY = top of the windscreen, panel = [top, bottom] of the trim strip on the dash, all as
// shares of the window; cuff = where on the forearm the sleeve starts (0 = hand); dial = colours of an analog speedometer.
// trim, vents, screen, climate, shifter and the wheel's shape and spokes each name one drawing in those files.
const CABINS = {
  hatch : {roof:"#4d5157", pillar:.10, roofY:.04, upper:"#34383f", lower:"#5d636b", console:"#262a30", stitch:null, metal:"#aab0b8", accent:"#35c4e8",
           trim:"paint", panel:[.555,.665], vents:"round", screen:"tablet", climate:"dials", shifter:"boot",
           dial:{face:["#2b3a44","#10171c"], ink:"#f4f8fa", ring:["#7fdcf2","#2a7f97"]},
           wheel:{shape:"round", rim:"#1a1c20", spokes:"three", stitch:"#3a3e45", badge:"HATCH"}, hands:{glove:null, sleeve:"#2c7f8f", cuff:.5}},
  sedan : {roof:"#5a5044", pillar:.11, roofY:.04, upper:"#4a382b", lower:"#a58a68", console:"#2b2019", stitch:"#d8c19a", metal:"#d6d2c8", accent:"#ffc46b",
           trim:"wood", panel:[.655,.705], vents:"slats", screen:"wide", climate:"panel", shifter:"selector",
           dial:{face:["#f3ead6","#cdbf9f"], ink:"#2a2119", ring:["#f1f1f3","#8a8478"]},
           wheel:{shape:"round", rim:"#3a2a1f", spokes:"four", stitch:"#8a6f50", badge:"HIGHWAY"}, hands:{glove:null, sleeve:"#dfe5ec", cuff:.14}},
  muscle: {roof:"#141416", pillar:.12, roofY:.06, upper:"#17181a", lower:"#1d1c1e", console:"#111113", stitch:"#d22a22", metal:"#d4d8dd", accent:"#ff9a3c",
           trim:"alu", panel:[.555,.705], vents:"round", screen:"gauges", climate:"toggles", shifter:"ball",
           dial:{face:["#2a2a2c","#0c0c0d"], ink:"#ffe9c8", ring:["#f1f1f3","#7c7e84"]},
           wheel:{shape:"round", rim:"#0f0f10", spokes:"drilled", stitch:"#b3241d", badge:"GT"}, hands:{glove:null, sleeve:"#8c1f1b", cuff:.7}},
  coupe : {roof:"#121214", pillar:.135, roofY:.07, upper:"#1a1a1d", lower:"#7a4122", console:"#141416", stitch:"#e0ac4c", metal:"#d2a24a", accent:"#ffc24a",
           trim:"carbon", panel:[.66,.705], vents:"turbine", screen:"angled", climate:"panel", shifter:"short",
           wheel:{shape:"flat", rim:"#1b1b1e", spokes:"sport", stitch:"#e0ac4c", badge:"S"}, hands:{glove:"#6b3a1f", sleeve:"#22252b", cuff:.2}},
  super : {roof:"#0c0e11", pillar:.075, roofY:.075, upper:"#14171c", lower:"#203f5e", console:"#0d0f13", stitch:"#7fc4ff", metal:"#b9c4d0", accent:"#4fc3ff",
           trim:"carbon", panel:[.655,.705], vents:"hex", screen:"portrait", climate:null, shifter:"buttons", ambient:true,
           wheel:{shape:"squared", rim:"#15181d", spokes:"race", stitch:"#4fa3e0", badge:"H"}, hands:{glove:"#1b1e24", sleeve:"#24598c", cuff:.1}},
};
export const CARS = [
  {name:"Compact Hatch", desc:"Light and easy to drive. Great for learning.", color:0xf0f0f0, style:"hatch",
   topKmh:175, accel:3.8, grip:9.2,  mass:1100, cyl:4, redline:6.5, gauge:{type:"analog",unit:"km/h",max:220,step:20}},
  {name:"Family Sedan",  desc:"Comfortable, stable and quick enough.", color:0x9a9788, style:"sedan",
   topKmh:215, accel:4.2, grip:9.8,  mass:1500, cyl:4, redline:6.2, gauge:{type:"analog",unit:"km/h",max:260,step:20}},
  {name:"Muscle GT",     desc:"Big V8 thunder. Fast in a line, heavy in corners.", color:0xf2f4f7, style:"muscle", stripes:true,
   topKmh:255, accel:6.2, grip:9.0,  mass:1750, cyl:8, redline:6.0, gauge:{type:"analog",unit:"mph",max:180,step:20}},
  {name:"Sports Coupe",  desc:"Sharp handling with a digital cluster (mph).", color:0x1b1c21, style:"coupe",
   topKmh:282, accel:6.8, grip:11.5, mass:1350, cyl:6, redline:7.5, gauge:{type:"digital",unit:"mph"}},
  {name:"Hypercar",      desc:"Brutal speed and grip. Digital cluster (km/h).", color:0x5a7fa8, style:"super",
   topKmh:335, accel:9.0, grip:13.5, mass:1400, cyl:8, redline:8.8, gauge:{type:"digital",unit:"km/h"}},
];
CARS.forEach(c => Object.assign(c, STYLES[c.style], {cabin: CABINS[c.style]}));
