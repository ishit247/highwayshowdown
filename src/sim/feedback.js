// The simulation decides when a crash is heard, an exhaust bang pops, sparks fly, a body dents or a traffic car appears,
// but sim/ must run without a screen or speakers (docs/architecture.md, section 4). main.js plugs the audio,
// particle and car-mesh code in here before the first frame; until then these do nothing. Each is called at
// the moment its rule fires, in the same order as the simulation's own steps.
export const feedback = {
  crashSound(strength){},
  popSound(strength){},
  emit(kind, x, y, z, vx, vy, vz, life, size, col){},   // kind 0 = smoke, 1 = spark
  dent(t, x, z, ux, uz, dmg){},                         // t = traffic record, null = the player; hit at (x, z) and pushed along (ux, uz) in that car's own frame (+x left, +z forward)
  scrape(side, lean, amount){},                         // the player's side (+1 left, -1 right) on a rail; lean +1 = front end in, -1 = rear end in; amount of paint worn, 0..1
  chime(name){},                                        // 'gate', 'finish', 'timeup', 'star' (wanted level up), 'close' (a close pass) or 'busted'
  trafficAdded(t){},
  trafficRemoved(t){},
};
