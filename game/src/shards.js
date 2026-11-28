// Ten Sunshards: five on the lower isle, five under the inverted one. Each is
// a slowly turning crystal with a soft glow and a thin column of light.

import * as THREE from '../vendor/three.module.min.js';

const _playerCenter = new THREE.Vector3();

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255, 247, 208, 0.95)');
  gradient.addColorStop(0.22, 'rgba(255, 207, 118, 0.55)');
  gradient.addColorStop(0.6, 'rgba(255, 168, 86, 0.13)');
  gradient.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class Shards {
  constructor(scene, world, onCollect) {
    this.scene = scene;
    this.world = world;
    this.onCollect = onCollect;
    this.items = [];
    this.collected = 0;
    this.total = world.shardSpots.length;
    this.glowTexture = makeGlowTexture();
    this.build();
  }

  build() {
    const crystalGeometry = new THREE.OctahedronGeometry(0.34, 0);
    const innerGeometry = new THREE.OctahedronGeometry(0.18, 0);
    const ringGeometry = new THREE.TorusGeometry(0.52, 0.018, 5, 28);

    this.world.shardSpots.forEach((spot, index) => {
      const group = new THREE.Group();
      group.position.set(spot.x, spot.y, spot.z);

      const crystal = new THREE.Mesh(
        crystalGeometry,
        new THREE.MeshBasicMaterial({ color: 0xffd267, toneMapped: false }),
      );
      const inner = new THREE.Mesh(
        innerGeometry,
        new THREE.MeshBasicMaterial({ color: 0xfff6c9, toneMapped: false }),
      );
      inner.scale.setScalar(0.74);
      const ring = new THREE.Mesh(
        ringGeometry,
        new THREE.MeshBasicMaterial({
          color: 0xffe6a3,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      ring.rotation.x = Math.PI * 0.42;
      ring.rotation.y = index * 0.7;

      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0xffd08a,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }));
      glow.scale.set(2.9, 2.9, 1);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.11, 2.8, 6, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffc96f,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
      );
      beam.position.y = spot.side === 'lower' ? -1.35 : 1.35;

      group.add(crystal, inner, ring, glow, beam);
      this.scene.add(group);

      this.items.push({
        group,
        crystal,
        ring,
        index,
        baseY: spot.y,
        phase: index * 1.91,
        taken: false,
      });
    });
  }

  update(dt, elapsed, player) {
    player.center(_playerCenter);
    for (const item of this.items) {
      if (item.taken) continue;
      item.group.rotation.y += dt * 0.9;
      item.crystal.rotation.x += dt * 0.45;
      item.ring.rotation.z += dt * 1.2;
      item.group.position.y = item.baseY + Math.sin(elapsed * 1.8 + item.phase) * 0.13;

      const dx = _playerCenter.x - item.group.position.x;
      const dy = _playerCenter.y - item.group.position.y;
      const dz = _playerCenter.z - item.group.position.z;
      if (dx * dx + dy * dy + dz * dz < 1.75 * 1.75) {
        item.taken = true;
        item.group.visible = false;
        this.collected += 1;
        this.onCollect?.(this.collected, this.total, item.group.position, item.index);
      }
    }
  }

  reset() {
    this.collected = 0;
    for (const item of this.items) {
      item.taken = false;
      item.group.visible = true;
    }
  }

  get remaining() {
    return this.total - this.collected;
  }
}
