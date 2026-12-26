'use strict';

// Frozen synthetic evaluation set, version 1. No training data or model imports.
// Four families × 40 maps. Never filter or regenerate maps based on solver output.
// Each map has its own Mulberry32 stream, so edits to one family cannot move another.
const SEED = 0x5249504c; // RIPL
const GROUPS = ['mosaic', 'labyrinth', 'detour', 'barrier'];
const SIZES = [[24, 16], [32, 20], [40, 26], [48, 30], [64, 40]];
const COST = [Infinity, 1, Infinity, 3, Infinity, 5, 1, Infinity, Infinity, Infinity];

function randomInt(seed) {
  return n => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    return Math.floor(((v ^ (v >>> 14)) >>> 0) * n / 4294967296);
  };
}

function make(group, i) {
  const rand = randomInt(SEED + 1000 * GROUPS.indexOf(group) + i);
  const maze = group === 'labyrinth';
  let [w, h] = SIZES[i % SIZES.length];
  if (maze) {
    // Odd sizes leave a 1-cell boundary. At most 28 × 17 rooms.
    w = Math.min(57, w + 1);
    h = Math.min(35, h + 1);
  }
  const grid = new Uint8Array(w * h);
  const at = (x, y) => x + w * y;
  const wall = () => rand(2) ? 9 : 0;
  const land = () => [1, 1, 1, 1, 3, 3, 5][rand(7)];
  const left = 1 + rand(3), right = w - 2 - rand(3);
  let start = at(left, 1 + rand(h - 2));
  let goal = at(right, 1 + rand(h - 2));

  if (group === 'mosaic') {
    // Weighted Voronoi patches and fine noise, with variable patch density.
    // As in an unedited map, an endpoint may happen to be isolated.
    const sites = Array.from({length: 7 + rand(32)}, () =>
      [rand(w), rand(h), rand(10) === 0 ? wall() : land()]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let best = Infinity, tile = 1;
      for (const [sx, sy, t] of sites) {
        const d = (sx - x) ** 2 + (sy - y) ** 2;
        if (d < best) { best = d; tile = t; }
      }
      const r = rand(100);
      grid[at(x, y)] = r < 7 ? wall() : r < 25 ? land() : tile;
    }
  } else if (maze) {
    // Randomized depth-first spanning tree, one-cell corridors and few costly
    // crossings. Even the longest simple path costs at most 950 + 28 × 4.
    for (let p = 0; p < grid.length; p++) grid[p] = wall();
    start = at(1, 1);
    goal = at(w - 2, h - 2);
    const stack = [start];
    grid[start] = 1;
    let weighted = 0;
    while (stack.length) {
      const p = stack[stack.length - 1], x = p % w, y = Math.floor(p / w);
      const moves = [];
      if (x > 1 && grid[p - 2] !== 1) moves.push(-1);
      if (x < w - 2 && grid[p + 2] !== 1) moves.push(1);
      if (y > 1 && grid[p - 2 * w] !== 1) moves.push(-w);
      if (y < h - 2 && grid[p + 2 * w] !== 1) moves.push(w);
      if (!moves.length) { stack.pop(); continue; }
      const d = moves[rand(moves.length)];
      let t = rand(10) ? 1 : 6;
      if (weighted < 28 && rand(12) === 0) {
        weighted++;
        t = rand(2) ? 3 : 5;
      }
      grid[p + d] = t;
      grid[p + 2 * d] = 1;
      stack.push(p + 2 * d);
    }
  } else if (group === 'detour') {
    // A short costly crossing and a longer cheap bridge. Grass approaches
    // give two known competing paths, including ties by construction.
    const mid = Math.floor(h / 2);
    const offset = 3 + rand(mid - 4);
    const y = mid + (rand(2) ? offset : -offset);
    const price = i % 4 === 3 ? 5 : 3;
    const width = offset + [1, 0, -1, 1][i % 4];
    const a = Math.floor((w - width) / 2), b = a + width;
    start = at(left, mid);
    goal = at(right, mid);
    for (let r = 0; r < h; r++) for (let x = 0; x < w; x++) {
      if (x >= a && x < b) {
        grid[at(x, r)] = r === mid ? price : r === y ? 6 : 0;
      } else {
        const lane = r === mid || r === y || x === left || x === right;
        grid[at(x, r)] = lane ? 1 : rand(10) ? land() : wall();
      }
    }
  } else {
    // Several alternating choke points. In half of the cases, one barrier
    // spans the entire map. Only open maps get a continuous crossing.
    for (let p = 0; p < grid.length; p++) grid[p] = land();
    const count = 2 + rand(3), blocked = i % 2 === 0 ? rand(count) : -1;
    for (let k = 0; k < count; k++) {
      const x = Math.floor((k + 1) * w / (count + 1));
      const gap = k % 2 ? h - 2 - rand(3) : 1 + rand(3);
      for (let y = 0; y < h; y++) grid[at(x, y)] = k !== blocked && y === gap ? 6 : wall();
    }
  }

  // Vary the direction of propagation without any solver-dependent choices.
  if (rand(2)) [start, goal] = [goal, start];
  if (rand(2)) {
    grid.reverse();
    start = grid.length - 1 - start;
    goal = grid.length - 1 - goal;
  }
  grid[start] = grid[goal] = 1;
  return {group, w, h, grid, start, goal};
}

function cases() {
  return GROUPS.flatMap(g => Array.from({length: 40}, (_, i) => make(g, i)));
}

// Reference Dijkstra, independent of the product. The start is free.
// The weight of u → v is the cost of entering v, including the goal.
function reference({w, h, grid, start}) {
  const dist = new Float64Array(w * h).fill(Infinity);
  const heap = [];
  function push(p, value) {
    let k = heap.length;
    while (k > 0) {
      const parent = (k - 1) >> 1;
      if (heap[parent][0] <= value) break;
      heap[k] = heap[parent];
      k = parent;
    }
    heap[k] = [value, p];
  }
  function pop() {
    const root = heap[0], tail = heap.pop();
    if (!heap.length) return root;
    let k = 0;
    while (2 * k + 1 < heap.length) {
      let j = 2 * k + 1;
      if (j + 1 < heap.length && heap[j + 1][0] < heap[j][0]) j++;
      if (tail[0] <= heap[j][0]) break;
      heap[k] = heap[j];
      k = j;
    }
    heap[k] = tail;
    return root;
  }
  function relax(q, d) {
    const candidate = d + COST[grid[q]];
    if (!(candidate < dist[q])) return;
    dist[q] = candidate;
    push(q, candidate);
  }
  dist[start] = 0;
  push(start, 0);
  while (heap.length) {
    const [d, p] = pop();
    if (dist[p] !== d) continue;
    if (p % w) relax(p - 1, d);
    if (p % w + 1 < w) relax(p + 1, d);
    if (p >= w) relax(p - w, d);
    if (p + w < grid.length) relax(p + w, d);
  }
  return dist;
}

module.exports = {cases, reference};

if (require.main === module) {
  const assert = require('node:assert/strict');
  const maps = cases();
  assert.deepEqual(maps, cases());
  assert.equal(maps.length, 160);
  const stats = {};
  for (const e of maps) {
    const {group, grid, w, h, start, goal} = e;
    assert.equal(grid.length, w * h);
    assert.notEqual(start, goal);
    assert.equal(grid[start], 1);
    assert.equal(grid[goal], 1);
    const d = reference(e);
    const s = stats[group] ??= {maps: 0, reachable: 0, maxGoal: 0, maxCell: 0};
    s.maps++;
    if (Number.isFinite(d[goal])) {
      s.reachable++;
      s.maxGoal = Math.max(s.maxGoal, d[goal]);
    }
    // Independent optimality certificate. With strictly positive weights,
    // a finite non-start distance must descend to zero via tight edges.
    for (let p = 0; p < grid.length; p++) {
      const t = grid[p];
      assert.ok([0, 1, 3, 5, 6, 9].includes(t));
      if (t === 0 || t === 9) { assert.equal(d[p], Infinity); continue; }
      if (p === start) { assert.equal(d[p], 0); continue; }
      const x = p % w, y = Math.floor(p / w);
      const prev = Math.min(x ? d[p - 1] : Infinity, x < w - 1 ? d[p + 1] : Infinity,
        y ? d[p - w] : Infinity, y < h - 1 ? d[p + w] : Infinity);
      assert.equal(d[p], prev + (t === 6 ? 1 : t));
      if (Number.isFinite(d[p])) s.maxCell = Math.max(s.maxCell, d[p]);
    }
    if (group === 'detour') {
      const y = Math.floor(start / w);
      let bridgeY = -1, extra = 0;
      for (let p = 0; p < grid.length; p++) {
        if (grid[p] === 6) bridgeY = Math.floor(p / w);
        if (Math.floor(p / w) === y && (grid[p] === 3 || grid[p] === 5)) extra += grid[p] - 1;
      }
      assert.equal(d[goal], Math.abs(start - goal) + Math.min(extra, 2 * Math.abs(bridgeY - y)));
    }
  }
  for (const s of Object.values(stats)) { assert.equal(s.maps, 40); assert.ok(s.maxCell <= 1200); }
  assert.equal(stats.barrier.reachable, 20);
  assert.equal(stats.detour.reachable, 40);
  assert.equal(stats.labyrinth.reachable, 40);
  console.table(stats);
}
