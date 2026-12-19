// The five street crews. Shared by the gang NPCs, their dialogue and the living-city turf
// system (which crew is moving in on a district), so the same crew always runs the same streets.
import { vnoise } from './rng.js';

export const GANGS = [
  { name: 'Chrome Jackals', color: [3, 0.35, 2.4], css: '#ff2bd6', boss: 'Mother Jackal', vibe: 'They strip augments off anyone who looks expensive.' },
  { name: 'Null Saints', color: [0.4, 3, 1.1], css: '#39ff9c', boss: 'Saint Zero', vibe: 'A cult of hackers who believe the net is heaven.' },
  { name: 'Rust Dogs', color: [3, 1.1, 0.2], css: '#ffa424', boss: 'Old Brakka', vibe: 'Scrap-runners. They sell stolen drone parts by the kilo.' },
  { name: 'Ghost Wire', color: [0.3, 2.6, 3], css: '#2ef6ff', boss: 'nobody has seen them', vibe: 'Netrunners. You never see them until your bank account is empty.' },
  { name: 'Red Lotus Syndicate', color: [3, 0.2, 0.3], css: '#ff2848', boss: 'Madame Lin', vibe: 'Old money crime. They own half the noodle bars and all the cops.' },
];

// The crew whose turf tile (i, j) is.
export function gangIndexAt(seed, i, j) {
  return Math.floor(vnoise(seed + 500, i / 40, j / 40) * GANGS.length * 0.999);
}
export const gangAt = (seed, i, j) => GANGS[gangIndexAt(seed, i, j)];
