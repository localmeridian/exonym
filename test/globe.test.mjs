import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Globe, between, vec } from '../atlas/globe.js';

const globe = (lat, lon, R = 400) => { const g = new Globe(); Object.assign(g, { x: 500, y: 450, R, lat, lon }); g.aim(); return g; };
const seen = (g, lat, lon) => { const o = [0, 0], z = g.put(vec(lat, lon), o); return [o[0] - g.x, o[1] - g.y, z * g.R]; };

test('turning the globe never bends it: what is seen is always the same rigid ball', () => {
  const spots = [[48, 11], [-33, 151], [0, 0], [64, -21], [1, 103], [40, -74]];
  for (const [lat, lon] of [[0, 0], [24, -75], [48, 11], [-60, 170], [70, -100]]) {
    const at = spots.map((s) => seen(globe(lat, lon), ...s));
    for (let i = 0; i < spots.length; i++) {
      assert.ok(Math.abs(Math.hypot(...at[i]) - 400) < 0.01);
      for (let j = 0; j < i; j++) { // the straight line between two spots, through the ball
        const want = 800 * Math.sin(between(vec(...spots[i]), vec(...spots[j])) / 2);
        assert.ok(Math.abs(Math.hypot(...at[i].map((v, k) => v - at[j][k])) - want) < 0.01);
      }
    }
  }
});

test('the spot you take hold of stays under your finger, with north up', () => {
  for (const R of [300, 900, 5000]) for (const [lat, lon] of [[24, -75], [48, 11], [-20, 179]]) {
    const g = globe(lat, lon, R), held = g.under(520, 420);
    for (const [x, y] of [[560, 420], [600, 470], [440, 500], [500, 380]]) {
      g.bring(held, x, y); g.aim();
      const o = [0, 0]; g.put(vec(...held), o);
      assert.ok(Math.hypot(o[0] - x, o[1] - y) < 1.5, `R ${R}, from ${lat},${lon}: off by ${Math.hypot(o[0] - x, o[1] - y).toFixed(1)} px at ${x},${y}`);
      const n = seen(g, Math.min(89, g.lat + 1), g.lon); assert.ok(Math.abs(n[0]) < 0.01 && n[1] < 0);
    }
  }
});

test('a country is named in its middle', () => {
  const spots = JSON.parse(readFileSync(new URL('../atlas/map/lands.json', import.meta.url), 'utf8')), centre = { 840: [39.8, -98.6], 250: [46.6, 2.4], 724: [40.2, -3.6], 276: [51.1, 10.4], '036': [-25.6, 134.4], 124: [60, -102], 356: [22.8, 79.6], 156: [36.5, 103.8], '076': [-10.8, -53.1], 643: [64, 97], 566: [9.6, 8.1], 360: [-2.3, 117.3] };
  for (const [id, [lat, lon]] of Object.entries(centre)) { const [a, b] = spots[id]; assert.ok(111 * Math.hypot(a - lat, (b - lon) * Math.cos(lat * Math.PI / 180)) < 350, `${id}: ${a}, ${b}`); }
});
