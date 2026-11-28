// Face-culled chunk meshes. One 16 x 72 x 16 chunk at a time, rebuilt only when
// a nearby block changes, keeps the whole island at a steady frame rate.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, WATER, buildBlockAtlas, createWaterTexture, isSolidBlock, tileFor } from './blocks.js';
import { WORLD_D, WORLD_H, WORLD_W } from './world.js';
import { hash2 } from './noise.js';

export const CHUNK = 16;
const CHUNKS_X = Math.ceil(WORLD_W / CHUNK);
const CHUNKS_Z = Math.ceil(WORLD_D / CHUNK);

const FACE_DATA = [
  {
    name: 'east', dir: [1, 0, 0], shade: 0.86,
    corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    uvs: [[0, 1], [1, 1], [1, 0], [0, 0]],
  },
  {
    name: 'west', dir: [-1, 0, 0], shade: 0.78,
    corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    uvs: [[0, 1], [1, 1], [1, 0], [0, 0]],
  },
  {
    name: 'south', dir: [0, 0, 1], shade: 0.82,
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    uvs: [[0, 1], [1, 1], [1, 0], [0, 0]],
  },
  {
    name: 'north', dir: [0, 0, -1], shade: 0.72,
    corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    uvs: [[0, 1], [1, 1], [1, 0], [0, 0]],
  },
  {
    name: 'top', dir: [0, 1, 0], shade: 1.06,
    corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    name: 'bottom', dir: [0, -1, 0], shade: 0.55,
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
];

const WATER_FACE = {
  corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
  uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
};

export class WorldMesh {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.atlas = buildBlockAtlas();
    this.blockMaterials = this.atlas.tileTextures.map((texture) => new THREE.MeshLambertMaterial({
      map: texture,
      vertexColors: true,
    }));
    this.waterTexture = createWaterTexture();
    this.waterMaterial = new THREE.MeshPhongMaterial({
      map: this.waterTexture,
      color: 0x9ff6ec,
      transparent: true,
      opacity: 0.76,
      shininess: 90,
      specular: 0xffd9a8,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.chunks = new Map();
    this.scene.add(this.root = new THREE.Group());
    this.rebuildAll();
  }

  rebuildAll() {
    for (let cz = 0; cz < CHUNKS_Z; cz += 1) {
      for (let cx = 0; cx < CHUNKS_X; cx += 1) this.rebuildChunk(cx, cz);
    }
  }

  rebuildAround(x, z) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const set = new Set([`${cx},${cz}`]);
    if (x % CHUNK === 0) set.add(`${cx - 1},${cz}`);
    if (x % CHUNK === CHUNK - 1) set.add(`${cx + 1},${cz}`);
    if (z % CHUNK === 0) set.add(`${cx},${cz - 1}`);
    if (z % CHUNK === CHUNK - 1) set.add(`${cx},${cz + 1}`);
    for (const key of set) {
      const [ax, az] = key.split(',').map(Number);
      if (ax >= 0 && az >= 0 && ax < CHUNKS_X && az < CHUNKS_Z) this.rebuildChunk(ax, az);
    }
  }

  rebuildChunk(cx, cz) {
    const key = `${cx},${cz}`;
    const previous = this.chunks.get(key);
    if (previous) {
      this.root.remove(previous.opaque, previous.water);
      previous.opaque.geometry.dispose();
      previous.water.geometry.dispose();
    }

    const buckets = this.atlas.tileTextures.map(() => ({
      pos: [], norm: [], uv: [], color: [], index: [],
    }));
    const waterPos = [];
    const waterUv = [];
    const waterIndices = [];

    const x0 = cx * CHUNK;
    const z0 = cz * CHUNK;
    const x1 = Math.min(WORLD_W, x0 + CHUNK);
    const z1 = Math.min(WORLD_D, z0 + CHUNK);

    for (let y = 0; y < WORLD_H; y += 1) {
      for (let z = z0; z < z1; z += 1) {
        for (let x = x0; x < x1; x += 1) {
          const id = this.world.get(x, y, z);
          if (id === 0) continue;

          if (id === WATER) {
            if (this.world.get(x, y + 1, z) === WATER) continue;
            const waterBase = waterPos.length / 3;
            for (let i = 0; i < 4; i += 1) {
              const c = WATER_FACE.corners[i];
              waterPos.push(x + c[0], y + 0.88, z + c[2]);
              waterUv.push((x + c[0]) * 0.16, (z + c[2]) * 0.16);
            }
            waterIndices.push(waterBase, waterBase + 1, waterBase + 2, waterBase, waterBase + 2, waterBase + 3);
            continue;
          }
          if (!isSolidBlock(id)) continue;
          const spec = BLOCKS[id];
          if (!spec) continue;

          for (const face of FACE_DATA) {
            const nx = x + face.dir[0];
            const ny = y + face.dir[1];
            const nz = z + face.dir[2];
            if (isSolidBlock(this.world.get(nx, ny, nz))) continue;

            const tile = tileFor(id, face.name);
            const bucket = buckets[tile] ?? buckets[0];
            const variation = 0.93 + hash2(x * 3 + y, z, 77) * 0.09;
            const shade = face.shade * variation;

            const base = bucket.pos.length / 3;
            for (let i = 0; i < 4; i += 1) {
              const c = face.corners[i];
              const t = face.uvs[i];
              bucket.pos.push(x + c[0], y + c[1], z + c[2]);
              bucket.norm.push(face.dir[0], face.dir[1], face.dir[2]);
              bucket.uv.push(t[0], t[1]);
              bucket.color.push(shade, shade, shade);
            }
            bucket.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
        }
      }
    }

    // Join the per-tile buckets into one geometry and one group per material.
    const pos = [];
    const norm = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    let vertexOffset = 0;
    let indexOffset = 0;
    buckets.forEach((bucket, materialIndex) => {
      if (bucket.index.length === 0) return;
      for (const value of bucket.pos) pos.push(value);
      for (const value of bucket.norm) norm.push(value);
      for (const value of bucket.uv) uvs.push(value);
      for (const value of bucket.color) colors.push(value);
      for (const value of bucket.index) indices.push(value + vertexOffset);
      // drawGroup
      bucket.group = { start: indexOffset, count: bucket.index.length, materialIndex };
      indexOffset += bucket.index.length;
      vertexOffset += bucket.pos.length / 3;
    });

    const opaqueGeometry = new THREE.BufferGeometry();
    opaqueGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    opaqueGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    opaqueGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    opaqueGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    opaqueGeometry.setIndex(new THREE.Uint32BufferAttribute(indices, 1));
    for (const bucket of buckets) {
      if (bucket.group) opaqueGeometry.addGroup(bucket.group.start, bucket.group.count, bucket.group.materialIndex);
    }
    opaqueGeometry.computeBoundingSphere();

    const waterGeometry = new THREE.BufferGeometry();
    waterGeometry.setAttribute('position', new THREE.Float32BufferAttribute(waterPos, 3));
    waterGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(waterUv, 2));
    waterGeometry.setIndex(new THREE.Uint32BufferAttribute(waterIndices, 1));
    waterGeometry.computeVertexNormals();
    waterGeometry.computeBoundingSphere();

    const opaque = new THREE.Mesh(opaqueGeometry, this.blockMaterials);
    opaque.castShadow = true;
    opaque.receiveShadow = true;

    const water = new THREE.Mesh(waterGeometry, this.waterMaterial);
    water.receiveShadow = true;
    water.renderOrder = 1;

    this.root.add(opaque, water);
    this.chunks.set(key, { opaque, water });
  }

  update(elapsed) {
    // A barely-there current keeps the pond alive without distracting.
    this.waterTexture.offset.x = elapsed * 0.006;
    this.waterTexture.offset.y = Math.sin(elapsed * 0.15) * 0.004;
  }
}
