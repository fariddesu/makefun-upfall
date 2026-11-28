// Cheap vertex-colored point bursts for breaking, placing and collecting.
// Each burst gets its own tiny geometry so it can fade and be disposed cleanly.

import * as THREE from '../vendor/three.module.min.js';

const _color = new THREE.Color();

export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.bursts = [];
  }

  spawn(position, color, count = 18, options = {}) {
    const {
      speed = 2.7, life = 0.85, size = 0.14, upward = 1.1, sparkle = false,
    } = options;

    _color.set(color);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = position.x + (Math.random() - 0.5) * 0.7;
      positions[i * 3 + 1] = position.y + (Math.random() - 0.5) * 0.5;
      positions[i * 3 + 2] = position.z + (Math.random() - 0.5) * 0.7;

      const warm = 0.84 + Math.random() * 0.28;
      colors[i * 3] = Math.min(1, _color.r * warm);
      colors[i * 3 + 1] = Math.min(1, _color.g * warm);
      colors[i * 3 + 2] = Math.min(1, _color.b * warm);

      const theta = Math.random() * Math.PI * 2;
      const radius = Math.random() * speed;
      velocities[i * 3] = Math.cos(theta) * radius;
      velocities[i * 3 + 1] = (Math.random() - 0.35) * speed * upward;
      velocities[i * 3 + 2] = Math.sin(theta) * radius;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      sizeAttenuation: true,
      blending: sparkle ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: false,
    });

    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    this.scene.add(points);
    this.bursts.push({
      points,
      geometry,
      material,
      velocities,
      age: 0,
      life,
    });
  }

  spawnBreak(position, color) {
    this.spawn(position, color, 22, { speed: 3.0, life: 0.9, size: 0.145, upward: 1.2 });
  }

  spawnPlace(position, color) {
    this.spawn(position, color, 9, { speed: 1.5, life: 0.55, size: 0.1, upward: 0.65 });
  }

  spawnSparkle(position, color = 0xffd776) {
    this.spawn(position, color, 26, {
      speed: 2.4, life: 1.15, size: 0.17, upward: 1.3, sparkle: true,
    });
  }

  update(dt, gravityDirection = 1) {
    for (let b = this.bursts.length - 1; b >= 0; b -= 1) {
      const burst = this.bursts[b];
      burst.age += dt;
      const t = burst.age / burst.life;
      if (t >= 1) {
        this.scene.remove(burst.points);
        burst.geometry.dispose();
        burst.material.dispose();
        this.bursts.splice(b, 1);
        continue;
      }

      const pos = burst.geometry.attributes.position;
      const vel = burst.velocities;
      for (let i = 0; i < pos.count; i += 1) {
        vel[i * 3 + 1] -= gravityDirection * 13 * dt;
        pos.array[i * 3] += vel[i * 3] * dt;
        pos.array[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos.array[i * 3 + 2] += vel[i * 3 + 2] * dt;
        vel[i * 3] *= 1 - 1.8 * dt;
        vel[i * 3 + 2] *= 1 - 1.8 * dt;
      }
      pos.needsUpdate = true;
      burst.material.opacity = 1 - t * t;
    }
  }

  clear() {
    for (const burst of this.bursts) {
      this.scene.remove(burst.points);
      burst.geometry.dispose();
      burst.material.dispose();
    }
    this.bursts.length = 0;
  }
}
