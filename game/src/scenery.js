// Atmosphere and small living details: a custom sunset dome, soft sun, clouds
// that drift on their own, and crossed-quad flowers for both island surfaces.

import * as THREE from '../vendor/three.module.min.js';
import { mulberry32 } from './noise.js';

const SUN_DIRECTION = new THREE.Vector3(-0.58, 0.17, -0.8).normalize();

export function createSky() {
  const geometry = new THREE.SphereGeometry(420, 40, 24);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      horizon: { value: new THREE.Color('#ffc88f') },
      middle: { value: new THREE.Color('#e98a83') },
      zenith: { value: new THREE.Color('#463a6d') },
      below: { value: new THREE.Color('#5a4a79') },
      sunDirection: { value: SUN_DIRECTION.clone() },
      sunColor: { value: new THREE.Color('#ffd79a') },
    },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 middle;
      uniform vec3 zenith;
      uniform vec3 below;
      uniform vec3 sunDirection;
      uniform vec3 sunColor;
      varying vec3 vDirection;
      void main() {
        vec3 dir = normalize(vDirection);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 color = mix(below, horizon, smoothstep(0.28, 0.5, h));
        color = mix(color, middle, smoothstep(0.5, 0.68, h));
        color = mix(color, zenith, smoothstep(0.68, 0.98, h));

        float sun = max(dot(dir, normalize(sunDirection)), 0.0);
        color += sunColor * pow(sun, 260.0) * 1.7;
        color += vec3(1.0, 0.48, 0.24) * pow(sun, 9.0) * 0.17;
        color += vec3(1.0, 0.72, 0.48) * pow(max(1.0 - abs(dir.y), 0.0), 10.0) * 0.045;

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(geometry, material);
  sky.frustumCulled = false;
  return sky;
}

function makeCloudTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(918);
  ctx.clearRect(0, 0, 256, 128);

  for (let i = 0; i < 26; i += 1) {
    const x = 30 + rng() * 196;
    const y = 46 + rng() * 40;
    const rx = 22 + rng() * 46;
    const ry = 9 + rng() * 20;
    const gradient = ctx.createRadialGradient(x, y, 1, x, y, rx);
    gradient.addColorStop(0, `rgba(255, 238, 218, ${0.3 + rng() * 0.18})`);
    gradient.addColorStop(0.55, `rgba(255, 210, 184, ${0.13 + rng() * 0.1})`);
    gradient.addColorStop(1, 'rgba(255, 190, 170, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class Scenery {
  constructor(scene) {
    this.scene = scene;
    this.clouds = [];
    this.sun = null;
    this.build();
  }

  build() {
    this.scene.add(createSky());

    const sunCanvas = document.createElement('canvas');
    sunCanvas.width = 128;
    sunCanvas.height = 128;
    const ctx = sunCanvas.getContext('2d');
    const glow = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    glow.addColorStop(0, 'rgba(255, 246, 214, 1)');
    glow.addColorStop(0.16, 'rgba(255, 224, 166, 0.92)');
    glow.addColorStop(0.4, 'rgba(255, 177, 112, 0.32)');
    glow.addColorStop(1, 'rgba(255, 140, 100, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);

    const sunTexture = new THREE.CanvasTexture(sunCanvas);
    sunTexture.colorSpace = THREE.SRGBColorSpace;
    const sunMaterial = new THREE.SpriteMaterial({
      map: sunTexture,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.sun = new THREE.Sprite(sunMaterial);
    this.sun.position.copy(SUN_DIRECTION).multiplyScalar(360);
    this.sun.scale.set(170, 170, 1);
    this.sun.renderOrder = -2;
    this.scene.add(this.sun);

    const cloudTexture = makeCloudTexture();
    const rng = mulberry32(441);
    for (let i = 0; i < 18; i += 1) {
      const material = new THREE.SpriteMaterial({
        map: cloudTexture,
        transparent: true,
        opacity: 0.34 + rng() * 0.3,
        depthWrite: false,
        fog: false,
        color: i % 3 === 0 ? 0xffd9bd : 0xf7e6dc,
      });
      const sprite = new THREE.Sprite(material);
      const angle = rng() * Math.PI * 2;
      const radius = 66 + rng() * 135;
      sprite.position.set(
        32 + Math.cos(angle) * radius,
        17 + rng() * 40,
        32 + Math.sin(angle) * radius,
      );
      const width = 26 + rng() * 58;
      sprite.scale.set(width, width * (0.26 + rng() * 0.14), 1);
      sprite.userData.speed = 0.32 + rng() * 0.55;
      sprite.userData.anchor = angle;
      sprite.userData.radius = radius;
      sprite.userData.baseY = sprite.position.y;
      sprite.renderOrder = -1;
      this.clouds.push(sprite);
      this.scene.add(sprite);
    }
  }

  addFlowers(world) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    // Stem and two leaves.
    ctx.fillStyle = '#4e8c66';
    ctx.fillRect(30, 24, 4, 38);
    ctx.fillStyle = '#6fb37f';
    ctx.beginPath();
    ctx.ellipse(22, 44, 9, 4, -0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(43, 51, 8, 3.6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // Five warm petals with a honey center.
    const petals = [
      [32, 13, 9, 9],
      [21, 21, 8, 8],
      [43, 21, 8, 8],
      [24, 31, 7, 7],
      [40, 30, 7, 7],
    ];
    for (const [x, y, rx, ry] of petals) {
      ctx.fillStyle = '#ffe0b5';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 160, 140, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffc15c';
    ctx.beginPath();
    ctx.arc(32, 24, 5.5, 0, Math.PI * 2);
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;

    const positions = [];
    const uvs = [];
    const colors = [];
    const tints = [
      new THREE.Color('#fff3d7'),
      new THREE.Color('#ffd0b8'),
      new THREE.Color('#ffe7a8'),
    ];

    for (const flower of world.flowers) {
      const tint = tints[Math.floor(hashTint(flower.x, flower.z) * tints.length)];
      const height = 0.92 * flower.scale * (flower.inverted ? -1 : 1);
      const width = 0.66 * flower.scale;
      for (let blade = 0; blade < 2; blade += 1) {
        const angle = flower.rot + blade * Math.PI * 0.5;
        const rx = Math.cos(angle) * width * 0.5;
        const rz = Math.sin(angle) * width * 0.5;
        const x = flower.x;
        const y = flower.y;
        const z = flower.z;
        positions.push(
          x - rx, y, z - rz,
          x + rx, y, z + rz,
          x + rx, y + height, z + rz,
          x - rx, y, z - rz,
          x + rx, y + height, z + rz,
          x - rx, y + height, z - rz,
        );
        const v0 = flower.inverted ? 1 : 0;
        const v1 = flower.inverted ? 0 : 1;
        uvs.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
        for (let i = 0; i < 6; i += 1) colors.push(tint.r, tint.g, tint.b);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();

    const material = new THREE.MeshBasicMaterial({
      map: texture,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      vertexColors: true,
      fog: true,
      toneMapped: false,
    });
    const flowers = new THREE.Mesh(geometry, material);
    flowers.frustumCulled = true;
    this.scene.add(flowers);
    return flowers;
  }

  update(dt, elapsed) {
    for (const cloud of this.clouds) {
      cloud.position.x += cloud.userData.speed * dt;
      cloud.position.y = cloud.userData.baseY + Math.sin(elapsed * 0.08 + cloud.userData.anchor) * 0.7;
      if (cloud.position.x > 210) cloud.position.x = -150;
    }
    if (this.sun) {
      const pulse = 1 + Math.sin(elapsed * 0.16) * 0.018;
      this.sun.scale.set(170 * pulse, 170 * pulse, 1);
    }
  }
}

function hashTint(x, z) {
  const value = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return value - Math.floor(value);
}
