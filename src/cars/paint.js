// The car body paint: shiny, with scratches that show where the body's `scuff` is above zero.
import * as THREE from '../three.js';

// self-glow that lifts the shaded side panels of dark paint (none on light paint, it would blow out the roof)
export const glowK = c => .2*Math.max(0, 1 - (.299*c.r+.587*c.g+.114*c.b)*1.25);

// Two vertex attributes drive the scratches, both added by render/dents.js when a car is made ready to dent: `rest` is the
// undented position in car space (so scratches stay put on the metal) and `scuff` is how worn the paint is, 0..1.
// A traffic car that was never hit has neither; WebGL then reads 0, which is clean paint. The shader is the same for
// both, so a first crash never waits for a shader to compile.
function scratchShader(sh){
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute float scuff; varying vec3 vRest; varying float vScuff;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest; vScuff = scuff;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vRest; varying float vScuff;
      float scHash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
      float scNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(scHash(i), scHash(i+vec2(1,0)), f.x), mix(scHash(i+vec2(0,1)), scHash(i+vec2(1,1)), f.x), f.y); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float scraped = 0.;
      if (vScuff > .01){                                    // long thin streaks broken up by patches; more wear lets more of them through
        float along = vRest.z*1.6 + vRest.x*2.3;
        float n = .5*scNoise(vec2(along, vRest.y*75.+vRest.x*6.)) + .25*scNoise(vec2(along*2.7+9., vRest.y*170.)) + .25*scNoise(vRest.zy*7.+vRest.x*5.);
        float edge = .85 - .6*vScuff, soft = .03 + fwidth(n);
        scraped = smoothstep(edge-soft, edge+soft, n);
        float bare = smoothstep(edge+.09-soft, edge+.09+soft, n);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.035), vec3(.42,.43,.45), bare), scraped*.9);   // dark rim, bare metal inside: shows on any paint
      }`)
    .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nspecularStrength *= 1. - .7*scraped;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1. - scraped;');
}

export function bodyPaint(color){
  const m = new THREE.MeshPhongMaterial({color, shininess:90, specular:0x666666});
  m.emissive.set(color).multiplyScalar(glowK(m.color));
  m.onBeforeCompile = scratchShader;                        // one shared function, so all cars share one shader program
  return m;
}
