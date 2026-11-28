// The voxel world: one 64 x 72 x 64 grid holding a lower sunset island and its
// upside-down twin. Terrain is seeded so every run is the same place.

import {
  AIR, AMBERWOOD, BASALT, BLOOM, DRIFT, LOAM, SKYBLOOM, SUNSTONE, TERRA, WATER, isSolidBlock,
} from './blocks.js';
import { fbm2, hash2, mulberry32, smoothstep } from './noise.js';

export const WORLD_W = 64;
export const WORLD_H = 72;
export const WORLD_D = 64;
export const MIRROR = WORLD_H - 1; // y -> 71 - y

export class World {
  constructor(seed = 1407) {
    this.seed = seed;
    this.data = new Uint8Array(WORLD_W * WORLD_H * WORLD_D);
    this.heights = new Int16Array(WORLD_W * WORLD_D).fill(-1);
    this.upperHeights = new Int16Array(WORLD_W * WORLD_D).fill(-1);
    this.trees = [];
    this.flowers = [];
    this.shardSpots = [];
    this.pond = { x: 43, z: 25, r: 5.6 };
    this.generate();
  }

  index(x, y, z) {
    return (y * WORLD_D + z) * WORLD_W + x;
  }

  inBounds(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < WORLD_W && y < WORLD_H && z < WORLD_D;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return AIR;
    return this.data[this.index(x, y, z)];
  }

  set(x, y, z, id) {
    if (!this.inBounds(x, y, z)) return;
    this.data[this.index(x, y, z)] = id;
  }

  isSolid(x, y, z) {
    return isSolidBlock(this.get(x, y, z));
  }

  lowerTop(x, z) {
    if (x < 0 || z < 0 || x >= WORLD_W || z >= WORLD_D) return null;
    const h = this.heights[z * WORLD_W + x];
    return h < 0 ? null : h;
  }

  upperBottom(x, z) {
    if (x < 0 || z < 0 || x >= WORLD_W || z >= WORLD_D) return null;
    const h = this.upperHeights[z * WORLD_W + x];
    return h < 0 ? null : h;
  }

  insideUpper(x, z) {
    const radius = Math.hypot(x + 0.5 - 32, z + 0.5 - 32);
    const wobble = fbm2(x * 0.1, z * 0.1, this.seed + 91, 2) * 2.4;
    return radius < 24.2 + wobble;
  }

  generate() {
    const rng = mulberry32(this.seed);
    this.carveLowerTerrain();
    this.mirrorTerrain();
    this.carvePond();
    this.plantTrees(rng);
    this.plantUpperTrees(rng);
    this.scatterSunstone(rng);
    this.scatterBoulders(rng);
    this.scatterFlowers(rng);
    this.chooseShardSpots();
  }

  carveLowerTerrain() {
    for (let z = 0; z < WORLD_D; z += 1) {
      for (let x = 0; x < WORLD_W; x += 1) {
        const dx = x + 0.5 - 32;
        const dz = z + 0.5 - 32;
        const radius = Math.hypot(dx, dz);
        const wobble = fbm2(x * 0.085, z * 0.085, this.seed + 7, 3) * 3.1;
        const edge = 31.4 + wobble;
        if (radius > edge) continue;

        const rim = smoothstep(edge, edge - 8.5, radius);
        const hills =
          fbm2(x * 0.052, z * 0.052, this.seed + 3, 4) * 3.8 +
          fbm2(x * 0.155, z * 0.155, this.seed + 8, 2) * 1.0;
        let top = Math.round(20 + hills * rim + (rim - 1) * 5.0);
        top = Math.max(14, Math.min(27, top));
        this.heights[z * WORLD_W + x] = top;
        if (this.insideUpper(x, z)) this.upperHeights[z * WORLD_W + x] = MIRROR - top;

        const thickness = Math.round(3 + 9.5 * rim + fbm2(x * 0.13, z * 0.13, this.seed + 21, 2) * 2.4);
        for (let y = top; y >= top - thickness; y -= 1) {
          let id = BASALT;
          if (y === top) id = LOAM;
          else if (y >= top - 3) id = TERRA;
          this.set(x, y, z, id);
        }
      }
    }
  }

  mirrorTerrain() {
    // The sky island is a smaller mirrored disc, not a ceiling with the same
    // footprint, so both islands can be read against the sunset from below.
    for (let y = 0; y < WORLD_H; y += 1) {
      for (let z = 0; z < WORLD_D; z += 1) {
        for (let x = 0; x < WORLD_W; x += 1) {
          const id = this.get(x, y, z);
          if (id === AIR || id === WATER) continue;
          if (!this.insideUpper(x, z)) continue;
          this.set(x, MIRROR - y, z, id);
        }
      }
    }
  }

  carvePond() {
    const { x: px, z: pz, r } = this.pond;
    const centerTop = this.lowerTop(px, pz);
    if (centerTop === null) return;
    const bed = centerTop - 4;

    for (let z = 0; z < WORLD_D; z += 1) {
      for (let x = 0; x < WORLD_W; x += 1) {
        const d = Math.hypot(x + 0.5 - px, z + 0.5 - pz);
        const wobble = fbm2(x * 0.4, z * 0.4, this.seed + 30, 2) * 0.9;
        const shore = r + 1.6 + wobble;

        if (d < r + wobble) {
          // Clear only the shallow bowl, never the inverted island overhead.
          const clearTo = Math.min(WORLD_H - 1, centerTop + 5);
          for (let y = bed + 1; y <= clearTo; y += 1) this.set(x, y, z, AIR);
          this.set(x, bed, z, DRIFT);
          for (let y = bed - 1; y >= bed - 3; y -= 1) this.set(x, y, z, BASALT);
          this.set(x, bed + 1, z, WATER);
          this.set(x, bed + 2, z, WATER);
          this.heights[z * WORLD_W + x] = bed + 1;
        } else if (d < shore) {
          const top = this.lowerTop(x, z);
          if (top !== null && top >= bed - 1 && this.get(x, top, z) === LOAM) {
            this.set(x, top, z, DRIFT);
            if (this.get(x, top - 1, z) === TERRA && hash2(x, z, this.seed) > 0.55) {
              this.set(x, top - 1, z, DRIFT);
            }
          }
        }
      }
    }
  }

  plantTrees(rng) {
    const fixed = [
      { x: 38, z: 44, h: 6 },
      { x: 25, z: 34, h: 5 },
      { x: 46, z: 42, h: 6 },
      { x: 19, z: 27, h: 4 },
      { x: 35, z: 19, h: 5 },
    ];
    const candidates = fixed.slice();
    let attempts = 0;
    while (candidates.length < 14 && attempts < 260) {
      attempts += 1;
      const x = 8 + Math.floor(rng() * 48);
      const z = 8 + Math.floor(rng() * 48);
      if (Math.hypot(x - 32, z - 40) < 6) continue;
      if (Math.hypot(x - this.pond.x, z - this.pond.z) < 9) continue;
      const top = this.lowerTop(x, z);
      if (top === null || top < 17) continue;
      if (candidates.some((t) => Math.hypot(t.x - x, t.z - z) < 6)) continue;
      candidates.push({ x, z, h: 4 + Math.floor(rng() * 3) });
    }

    for (const tree of candidates) {
      const base = this.lowerTop(tree.x, tree.z);
      if (base === null) continue;
      const h = tree.h;
      this.trees.push({ x: tree.x + 0.5, z: tree.z + 0.5, top: base, h, upper: false });

      for (let i = 1; i <= h; i += 1) this.set(tree.x, base + i, tree.z, AMBERWOOD);
      const crownY = base + h + 1;
      this.growCrown(tree.x, crownY, tree.z, 2.5 + rng() * 0.5, false, rng);
    }
  }

  plantUpperTrees(rng) {
    for (const tree of this.trees) {
      if (tree.upper) continue;
      if (this.upperBottom(Math.floor(tree.x), Math.floor(tree.z)) === null) continue;
      const h = tree.h;
      const surface = MIRROR - tree.top;
      this.trees.push({ x: tree.x, z: tree.z, top: surface, h, upper: true });

      // Trunks hang downward from the inverted grass.
      for (let i = 1; i <= h; i += 1) this.set(tree.x, surface - i, tree.z, AMBERWOOD);
      const crownY = surface - h - 1;
      this.growCrown(tree.x, crownY, tree.z, 2.3 + rng() * 0.5, true, rng);
    }
  }

  growCrown(cx, cy, cz, radius, inverted, rng) {
    const iy = Math.round(cx);
    const iz = Math.round(cz);
    // Whole trees take one canopy colour; gold blossoms sparkle through both.
    const leafKind = hash2(iy, iz, 507) > 0.45 ? BLOOM : SKYBLOOM;
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dz = -3; dz <= 3; dz += 1) {
        for (let dx = -3; dx <= 3; dx += 1) {
          const d = Math.sqrt(dx * dx + (dy * 1.35) ** 2 + dz * dz);
          const squash = inverted ? 1.12 : 0.94;
          if (d > radius * squash + hash2(cx + dx, cz + dz, cy) * 0.7) continue;
          const x = iy + dx;
          const z = iz + dz;
          const y = Math.round(cy + dy * (inverted ? -0.9 : 0.9));
          if (!this.inBounds(x, y, z) || this.get(x, y, z) !== AIR) continue;
          this.set(x, y, z, rng() > 0.93 ? SUNSTONE : leafKind);
        }
      }
    }
  }

  scatterSunstone(rng) {
    // Small honey-crystal outcrops under the inverted isle catch the sunset.
    for (let i = 0; i < 18; i += 1) {
      const x = 12 + Math.floor(rng() * 40);
      const z = 12 + Math.floor(rng() * 40);
      const surface = this.upperBottom(x, z);
      if (surface === null || surface < 30) continue;
      if (this.get(x, surface, z) === AIR) continue;
      const length = 1 + Math.floor(rng() * 3);
      this.set(x, surface - 1, z, SUNSTONE);
      if (length > 1) this.set(x, surface - 2, z, SUNSTONE);
      if (length > 2 && rng() > 0.5) this.set(x + 1, surface - 1, z, SUNSTONE);
    }
  }

  scatterBoulders(rng) {
    let placed = 0;
    let attempts = 0;
    while (placed < 11 && attempts < 220) {
      attempts += 1;
      const x = 10 + Math.floor(rng() * 44);
      const z = 10 + Math.floor(rng() * 44);
      if (Math.hypot(x - 32, z - 40) < 9) continue;
      if (Math.hypot(x - 32, z - 52) < 12) continue;
      if (Math.hypot(x - this.pond.x, z - this.pond.z) < this.pond.r + 2) continue;
      const top = this.lowerTop(x, z);
      if (top === null || top < 17) continue;
      if (this.trees.some((tree) => !tree.upper && Math.hypot(tree.x - x, tree.z - z) < 4)) continue;
      const size = 1 + Math.floor(rng() * 2);
      for (let dz = 0; dz < size; dz += 1) {
        for (let dx = 0; dx < size; dx += 1) {
          const cx = x + dx;
          const cz = z + dz;
          const t = this.lowerTop(cx, cz);
          if (t === null || t < 17) continue;
          this.set(cx, t + 1, cz, BASALT);
          if (rng() > 0.7) this.set(cx, t + 2, cz, BASALT);
        }
      }
      placed += 1;
    }
  }

  scatterFlowers(rng) {
    let placed = 0;
    let attempts = 0;
    while (placed < 74 && attempts < 900) {
      attempts += 1;
      const x = 6 + Math.floor(rng() * 52);
      const z = 6 + Math.floor(rng() * 52);
      const top = this.lowerTop(x, z);
      if (top === null) continue;
      if (this.get(x, top, z) !== LOAM) continue;
      if (Math.hypot(x - this.pond.x, z - this.pond.z) < this.pond.r + 1) continue;
      this.flowers.push({
        x: x + 0.15 + rng() * 0.7,
        y: top + 1.01,
        z: z + 0.15 + rng() * 0.7,
        rot: rng() * Math.PI,
        scale: 0.68 + rng() * 0.48,
        inverted: false,
      });
      placed += 1;
    }

    placed = 0;
    attempts = 0;
    while (placed < 34 && attempts < 500) {
      attempts += 1;
      const x = 6 + Math.floor(rng() * 52);
      const z = 6 + Math.floor(rng() * 52);
      const bottom = this.upperBottom(x, z);
      if (bottom === null) continue;
      if (this.get(x, bottom, z) === AIR) continue;
      this.flowers.push({
        x: x + 0.2 + rng() * 0.6,
        y: bottom - 0.01,
        z: z + 0.2 + rng() * 0.6,
        rot: rng() * Math.PI,
        scale: 0.6 + rng() * 0.4,
        inverted: true,
      });
      placed += 1;
    }
  }

  chooseShardSpots() {
    const spots = [
      { x: 21.5, z: 21.5, side: 'lower' },
      { x: 46.5, z: 32.5, side: 'lower' },
      { x: 50.5, z: 45.5, side: 'lower' },
      { x: 26.5, z: 49.5, side: 'lower' },
      { x: 35.5, z: 29.5, side: 'lower' },
      { x: 24.5, z: 39.5, side: 'upper' },
      { x: 43.5, z: 47.5, side: 'upper' },
      { x: 47.5, z: 19.5, side: 'upper' },
      { x: 23.5, z: 46.5, side: 'upper' },
      { x: 34.5, z: 48.5, side: 'upper' },
    ];
    for (const spot of spots) {
      const top = this.lowerTop(Math.floor(spot.x), Math.floor(spot.z));
      if (top === null) {
        this.shardSpots.push({ ...spot, x: 32, z: 32, y: 30 });
        continue;
      }
      const y = spot.side === 'lower' ? top + 2.4 : MIRROR - top - 1.4;
      this.shardSpots.push({ ...spot, y });
    }
  }

  // Amanatides & Woo voxel traversal. Returns the solid voxel hit and the
  // outward normal of the face the ray crossed.
  raycast(origin, direction, maxDistance = 6.2) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = direction.x > 0 ? 1 : -1;
    const stepY = direction.y > 0 ? 1 : -1;
    const stepZ = direction.z > 0 ? 1 : -1;

    const tDeltaX = Math.abs(1 / (direction.x || 1e-9));
    const tDeltaY = Math.abs(1 / (direction.y || 1e-9));
    const tDeltaZ = Math.abs(1 / (direction.z || 1e-9));

    const boundary = (cell, dir, step) => (dir > 0 ? cell + 1 - origin[step] : origin[step] - cell);
    let tMaxX = boundary(x, direction.x, 'x') * tDeltaX;
    let tMaxY = boundary(y, direction.y, 'y') * tDeltaY;
    let tMaxZ = boundary(z, direction.z, 'z') * tDeltaZ;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let t = 0;

    for (let i = 0; i < 128; i += 1) {
      if (this.isSolid(x, y, z)) {
        return { x, y, z, nx, ny, nz, distance: t, block: this.get(x, y, z) };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX;
        t = tMaxX;
        tMaxX += tDeltaX;
        nx = -stepX; ny = 0; nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        t = tMaxY;
        tMaxY += tDeltaY;
        nx = 0; ny = -stepY; nz = 0;
      } else {
        z += stepZ;
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        nx = 0; ny = 0; nz = -stepZ;
      }
      if (t > maxDistance) break;
    }
    return null;
  }

  refreshHeight(x, z) {
    // Keeps shard/height helpers honest after a player edit.
    for (let y = WORLD_H - 1; y >= 0; y -= 1) {
      if (this.isSolid(x, y, z)) {
        this.heights[z * WORLD_W + x] = y;
        return y;
      }
    }
    return null;
  }
}
