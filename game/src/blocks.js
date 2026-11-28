// UPFALL ISLES' own block set. Every texture here is painted procedurally
// onto a canvas at load time: no image files, no borrowed pixel art.

import * as THREE from '../vendor/three.module.min.js';
import { mulberry32 } from './noise.js';

export const AIR = 0;
export const LOAM = 1;      // mint grass over warm earth
export const TERRA = 2;     // packed terracotta soil
export const BASALT = 3;    // dusk-violet island stone
export const DRIFT = 4;     // pale apricot sand
export const AMBERWOOD = 5; // copper bark, honey rings
export const BLOOM = 6;     // coral-leaf canopy
export const SUNSTONE = 7;  // glowing honey crystal
export const WATER = 8;     // pond surface
export const SKYBLOOM = 9; // teal-leafed sky canopy

export const BLOCKS = {
  [LOAM]: {
    id: LOAM, name: 'Loam', solid: true, placeable: true, swatch: '#7cbf72',
    tiles: { top: 0, side: 1, bottom: 2 },
  },
  [TERRA]: {
    id: TERRA, name: 'Terra', solid: true, placeable: true, swatch: '#9c5c3c',
    tiles: { top: 2, side: 2, bottom: 2 },
  },
  [BASALT]: {
    id: BASALT, name: 'Basalt', solid: true, placeable: true, swatch: '#64607c',
    tiles: { top: 3, side: 3, bottom: 3 },
  },
  [DRIFT]: {
    id: DRIFT, name: 'Drift', solid: true, placeable: true, swatch: '#e5c08b',
    tiles: { top: 4, side: 4, bottom: 4 },
  },
  [AMBERWOOD]: {
    id: AMBERWOOD, name: 'Amberwood', solid: true, placeable: true, swatch: '#8a4e33',
    tiles: { top: 6, side: 5, bottom: 6 },
  },
  [BLOOM]: {
    id: BLOOM, name: 'Bloom', solid: true, placeable: false, swatch: '#e2716f',
    tiles: { top: 7, side: 7, bottom: 7 },
  },
  [SUNSTONE]: {
    id: SUNSTONE, name: 'Sunstone', solid: true, placeable: true, swatch: '#ffc95f',
    tiles: { top: 8, side: 8, bottom: 8 },
  },
  [WATER]: {
    id: WATER, name: 'Pond', solid: false, liquid: true, placeable: false, swatch: '#4cc4c2',
    tiles: { top: 9, side: 9, bottom: 9 },
  },
  [SKYBLOOM]: {
    id: SKYBLOOM, name: 'Skybloom', solid: true, placeable: false, swatch: '#5fbfa5',
    tiles: { top: 10, side: 10, bottom: 10 },
  },
};

// Keys 1-6, in hotbar order.
export const HOTBAR = [LOAM, TERRA, BASALT, DRIFT, AMBERWOOD, SUNSTONE];

export function isSolidBlock(id) {
  return id !== AIR && id !== WATER;
}

const TILE = 32;
const COLUMNS = 4;

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function speckle(ctx, rng, colors, count, size, tileX, tileY) {
  for (let i = 0; i < count; i += 1) {
    const x = tileX + Math.floor(rng() * (TILE - size));
    const y = tileY + Math.floor(rng() * (TILE - size));
    rect(ctx, x, y, size, size, colors[Math.floor(rng() * colors.length)]);
  }
}

function paintLoamTop(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#76b96b');
  const rng = mulberry32(1101);
  speckle(ctx, rng, ['#69ab61', '#83c777', '#8dd27e', '#5f9f59'], 130, 2, tileX, tileY);
  // A few upright blades and tiny pale clover, not a repeating grass patch.
  for (let i = 0; i < 16; i += 1) {
    const x = tileX + 2 + Math.floor(rng() * (TILE - 4));
    const y = tileY + 3 + Math.floor(rng() * (TILE - 8));
    rect(ctx, x, y - 2, 1, 4, rng() > 0.5 ? '#b0dd91' : '#5d9958');
  }
  for (let i = 0; i < 6; i += 1) {
    const x = tileX + 3 + Math.floor(rng() * (TILE - 6));
    const y = tileY + 3 + Math.floor(rng() * (TILE - 6));
    rect(ctx, x, y, 2, 2, '#f3e6a7');
  }
}

function paintLoamSide(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#96664b');
  const rng = mulberry32(1102);
  speckle(ctx, rng, ['#b87448', '#955a38', '#c17c4e', '#8a5032'], 110, 2, tileX, tileY);
  // Mint fringe along the top, with a ragged lower edge.
  for (let x = 0; x < TILE; x += 1) {
    const depth = 5 + Math.floor(rng() * 4);
    rect(ctx, tileX + x, tileY, 1, depth, '#76b96b');
    if (rng() > 0.55) rect(ctx, tileX + x, tileY + depth, 1, 1 + Math.floor(rng() * 2), '#69ab61');
  }
  for (let i = 0; i < 4; i += 1) {
    const x = tileX + 3 + Math.floor(rng() * (TILE - 6));
    rect(ctx, x, tileY + 12 + Math.floor(rng() * 16), 2, 3, '#6d4a33');
  }
}

function paintTerra(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#8f5c45');
  const rng = mulberry32(1203);
  speckle(ctx, rng, ['#9f6b51', '#7e4e3a', '#ab785b', '#714433'], 150, 2, tileX, tileY);
  // Little compressed strata give it a dug-earth read.
  for (let i = 0; i < 5; i += 1) {
    const y = tileY + 3 + Math.floor(rng() * (TILE - 6));
    const x = tileX + Math.floor(rng() * 8);
    rect(ctx, x, y, 8 + Math.floor(rng() * 12), 1, '#7d4832');
  }
}

function paintBasalt(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#64607c');
  const rng = mulberry32(1304);
  speckle(ctx, rng, ['#736f8b', '#58556f', '#7d7896', '#4c4963'], 150, 2, tileX, tileY);
  // Diagonal seams and a faint warm mineral glint.
  for (let i = 0; i < 4; i += 1) {
    let x = tileX + Math.floor(rng() * 10);
    let y = tileY + 2 + Math.floor(rng() * 10);
    for (let s = 0; s < 18; s += 1) {
      rect(ctx, x, y, 2, 1, '#47445b');
      x += 1;
      y += 1;
      if (x > tileX + TILE - 2) break;
    }
  }
  for (let i = 0; i < 5; i += 1) {
    rect(ctx, tileX + 3 + Math.floor(rng() * 26), tileY + 3 + Math.floor(rng() * 26), 1, 1, '#d6b183');
  }
}

function paintDrift(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#e5c08b');
  const rng = mulberry32(1405);
  speckle(ctx, rng, ['#eed0a0', '#d8b07b', '#f2d8ad', '#cba573'], 140, 2, tileX, tileY);
  // Wind ripples.
  for (let i = 0; i < 6; i += 1) {
    const y = tileY + 3 + Math.floor(rng() * 27);
    const x = tileX + 2 + Math.floor(rng() * 12);
    for (let s = 0; s < 12; s += 1) {
      rect(ctx, x + s, y + Math.round(Math.sin(s * 0.55) * 1.2), 1, 1, '#c9a06d');
    }
  }
}

function paintAmberSide(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#7c452e');
  const rng = mulberry32(1506);
  // Wavy vertical bark bands.
  for (let b = 0; b < 8; b += 1) {
    const baseX = tileX + 1 + b * 4;
    const color = ['#925334', '#6b3a27', '#a8613b', '#5d3323'][b % 4];
    for (let y = 0; y < TILE; y += 1) {
      const off = Math.round(Math.sin(y * 0.22 + b) * 1.3);
      rect(ctx, baseX + off, tileY + y, 2, 1, color);
    }
  }
  speckle(ctx, rng, ['#b06a41', '#5b3222'], 30, 1, tileX, tileY);
  for (let i = 0; i < 2; i += 1) {
    const x = tileX + 5 + Math.floor(rng() * 20);
    const y = tileY + 6 + Math.floor(rng() * 18);
    rect(ctx, x, y, 3, 2, '#3f2419');
    rect(ctx, x + 1, y - 1, 1, 4, '#3f2419');
  }
}

function paintAmberTop(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#d1935c');
  const rng = mulberry32(1607);
  speckle(ctx, rng, ['#dda56e', '#c07e4c'], 90, 2, tileX, tileY);
  // Growth rings.
  const cx = tileX + 16;
  const cy = tileY + 16;
  for (let r = 3; r < 16; r += 3) {
    for (let a = 0; a < Math.PI * 2; a += 0.16) {
      const jitter = rng() > 0.85 ? 1 : 0;
      rect(ctx, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.92), 1 + jitter, 1, r % 6 === 0 ? '#a96a42' : '#e0aa74');
    }
  }
  rect(ctx, cx - 1, cy - 1, 3, 3, '#8f5634');
}

function paintBloom(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#d97b73');
  const rng = mulberry32(1708);
  speckle(ctx, rng, ['#e88d80', '#bc5f6c', '#efa092', '#ad5363'], 160, 2, tileX, tileY);
  // Cream blossom clusters make the canopy read as coral, not leaves.
  for (let i = 0; i < 13; i += 1) {
    const x = tileX + 2 + Math.floor(rng() * (TILE - 5));
    const y = tileY + 2 + Math.floor(rng() * (TILE - 5));
    const color = rng() > 0.6 ? '#ffe3b0' : '#ffc56b';
    rect(ctx, x, y, 2, 2, color);
    if (rng() > 0.5) rect(ctx, x + 2, y + 1, 1, 1, color);
  }
  for (let i = 0; i < 8; i += 1) {
    rect(ctx, tileX + 2 + Math.floor(rng() * 27), tileY + 2 + Math.floor(rng() * 27), 1, 3, '#b84c60');
  }
}

function paintSunstone(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#ffc95f');
  const rng = mulberry32(1809);
  speckle(ctx, rng, ['#ffd97e', '#f0a94e', '#ffe9a4'], 100, 2, tileX, tileY);
  // Cut facets and sparks.
  for (let i = 0; i < 7; i += 1) {
    const x = tileX + 2 + Math.floor(rng() * 22);
    const y = tileY + 2 + Math.floor(rng() * 22);
    const s = 3 + Math.floor(rng() * 4);
    ctx.fillStyle = rng() > 0.5 ? '#f39b4c' : '#ffeec0';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + s, y + 1);
    ctx.lineTo(x + 1, y + s);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 5; i += 1) {
    rect(ctx, tileX + 3 + Math.floor(rng() * 26), tileY + 3 + Math.floor(rng() * 26), 1, 1, '#fff7da');
  }
}

function paintSkybloom(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#5fbfa5');
  const rng = mulberry32(1755);
  speckle(ctx, rng, ['#4da58e', '#7bd6b8', '#3c8f7f', '#8ce3c4'], 150, 2, tileX, tileY);
  for (let i = 0; i < 12; i += 1) {
    const x = tileX + 2 + Math.floor(rng() * (TILE - 5));
    const y = tileY + 2 + Math.floor(rng() * (TILE - 5));
    const color = rng() > 0.55 ? '#f8e6b4' : '#ffcb73';
    rect(ctx, x, y, 2, 2, color);
    if (rng() > 0.5) rect(ctx, x + 2, y + 1, 1, 1, color);
  }
  for (let i = 0; i < 8; i += 1) {
    rect(ctx, tileX + 2 + Math.floor(rng() * 27), tileY + 2 + Math.floor(rng() * 27), 1, 3, '#347c70');
  }
}

function paintWater(ctx, tileX, tileY) {
  rect(ctx, tileX, tileY, TILE, TILE, '#4cc4c2');
  const rng = mulberry32(1901);
  speckle(ctx, rng, ['#5bd2cb', '#3eb1b4', '#79e0d8'], 80, 2, tileX, tileY);
  for (let i = 0; i < 6; i += 1) {
    const y = tileY + 4 + Math.floor(rng() * 24);
    const x = tileX + 2 + Math.floor(rng() * 12);
    for (let s = 0; s < 14; s += 1) {
      rect(ctx, x + s, y + Math.round(Math.sin(s * 0.5 + i) * 1.4), 1, 1, '#c2f5e9');
    }
  }
}

const PAINTERS = [
  paintLoamTop, paintLoamSide, paintTerra, paintBasalt, paintDrift,
  paintAmberSide, paintAmberTop, paintBloom, paintSunstone, paintWater, paintSkybloom,
];

export function buildBlockAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * COLUMNS;
  canvas.height = TILE * COLUMNS;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  PAINTERS.forEach((paint, index) => {
    const tileX = (index % COLUMNS) * TILE;
    const tileY = Math.floor(index / COLUMNS) * TILE;
    paint(ctx, tileX, tileY);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  return {
    canvas,
    texture,
    tileTextures: buildTileTextures(canvas),
    tileSize: TILE,
    columns: COLUMNS,
    uv(tileIndex) {
      const col = tileIndex % COLUMNS;
      const row = Math.floor(tileIndex / COLUMNS);
      const pad = 0.02 / COLUMNS;
      return {
        u0: col / COLUMNS + pad,
        v0: 1 - (row + 1) / COLUMNS + pad,
        u1: (col + 1) / COLUMNS - pad,
        v1: 1 - row / COLUMNS - pad,
      };
    },
  };
}

// One small mipmapped texture per tile. Separate textures avoid atlas bleeding,
// so a distant block fades to its own colour instead of a confetti of neighbours.
function buildTileTextures(atlasCanvas) {
  const textures = [];
  for (let index = 0; index < PAINTERS.length; index += 1) {
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = TILE;
    tileCanvas.height = TILE;
    const ctx = tileCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      atlasCanvas,
      (index % COLUMNS) * TILE,
      Math.floor(index / COLUMNS) * TILE,
      TILE, TILE,
      0, 0, TILE, TILE,
    );
    const texture = new THREE.CanvasTexture(tileCanvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    textures.push(texture);
  }
  return textures;
}

export function tileFor(blockId, faceName) {
  const block = BLOCKS[blockId];
  if (!block) return 0;
  return block.tiles[faceName] ?? block.tiles.side;
}

// A crisp 2D block swatch for the hotbar.
export function createBlockIcon(blockId, size = 72) {
  const block = BLOCKS[blockId];
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const tileIndex = block.tiles.top;
  const tileX = (tileIndex % COLUMNS) * TILE;
  const tileY = Math.floor(tileIndex / COLUMNS) * TILE;

  // Draw the top tile as a shallow isometric block: top face, then two sides.
  const inset = size * 0.12;
  const topH = size * 0.54;
  const topW = size - inset * 2;
  const tiles = [block.tiles.top, block.tiles.side, block.tiles.side];

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size - inset, topH * 0.5);
  ctx.lineTo(size / 2, topH);
  ctx.lineTo(inset, topH * 0.5);
  ctx.closePath();
  ctx.clip();
  const tl = sourceRect(tiles[0], tileX, tileY);
  ctx.drawImage(ATLAS_CANVAS, tl.x, tl.y, TILE, TILE, inset, 0, topW, topH);
  ctx.restore();

  // Left and right faces, darkened, as flat parallelograms.
  drawSide(ctx, block, 'left', inset, topH * 0.5, size / 2 - inset, size - topH * 0.95, 0.78);
  drawSide(ctx, block, 'right', size / 2, topH * 0.5, size / 2 - inset, size - topH * 0.95, 0.62);

  ctx.strokeStyle = 'rgba(255, 244, 219, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
  return canvas;
}

let ATLAS_CANVAS = null;
let ICON_ATLAS = null;

function sourceRect(tileIndex) {
  return {
    x: (tileIndex % COLUMNS) * TILE,
    y: Math.floor(tileIndex / COLUMNS) * TILE,
  };
}

function drawSide(ctx, block, side, x, y, w, h, shade) {
  const tileIndex = block.tiles.side;
  const src = sourceRect(tileIndex);
  ctx.save();
  ctx.beginPath();
  if (side === 'left') {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h * 0.46);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h * 0.62);
  } else {
    ctx.moveTo(x, y + h * 0.46);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h * 0.62);
    ctx.lineTo(x, y + h);
  }
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(ICON_ATLAS, src.x, src.y, TILE, TILE, x - 4, y, w + 8, h);
  ctx.fillStyle = `rgba(24, 14, 30, ${1 - shade})`;
  ctx.fillRect(x - 4, y, w + 8, h + 2);
  ctx.restore();
}

// Called by the HUD after the atlas exists; keeps one source canvas for icons.
export function prepareIcons(atlasCanvas) {
  ATLAS_CANVAS = atlasCanvas;
  ICON_ATLAS = atlasCanvas;
}

export function createWaterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(2001);
  rect(ctx, 0, 0, 64, 64, '#45bdc0');
  for (let i = 0; i < 120; i += 1) {
    const x = Math.floor(rng() * 64);
    const y = Math.floor(rng() * 64);
    rect(ctx, x, y, 1 + Math.floor(rng() * 3), 1, rng() > 0.5 ? '#63d8d1' : '#36a8af');
  }
  for (let i = 0; i < 12; i += 1) {
    const y = Math.floor(rng() * 64);
    const x = Math.floor(rng() * 50);
    for (let s = 0; s < 14; s += 1) {
      rect(ctx, (x + s) % 64, (y + Math.round(Math.sin(s * 0.5 + i) * 2) + 64) % 64, 1, 1, '#bdf3e8');
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
