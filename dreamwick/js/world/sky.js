import * as THREE from 'three';
import { tex } from '../core/textures.js';
import { rng, damp } from '../core/util.js';

/** Follows the camera, so the moon never gets any closer. */
export class Sky {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.uniforms = { uTop: { value: new THREE.Color(0x120a38) }, uLow: { value: new THREE.Color(0x4a2a78) } };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 16, 10), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.uniforms,
      vertexShader: 'varying float vH; void main(){ vH = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uTop, uLow; varying float vH; void main(){ gl_FragColor = vec4(mix(uLow, uTop, smoothstep(0.0, 0.62, vH)), 1.0); }',
    }));
    const r = rng(77), p = [], c = [];
    for (let i = 0; i < 520; i++) {
      const a = r() * 6.283, y = 0.08 + r() * 0.92, q = Math.sqrt(1 - y * y), l = 0.35 + r() * 0.65;
      p.push(Math.cos(a) * q * 380, y * 380, Math.sin(a) * q * 380); c.push(l, l * 0.92, 1);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false }));
    const flat = (map, size, extra) => new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex(map), transparent: true, fog: false, depthWrite: false, ...extra }));
    this.halo = flat('glow', 400, { color: 0xa56ad8, blending: THREE.AdditiveBlending, opacity: 0.75 });
    this.moon = flat('moon', 150, {});
    this.dir = new THREE.Vector3(-0.3, 0.46, -1).normalize();
    this.moon.position.copy(this.dir).multiplyScalar(340); this.halo.position.copy(this.dir).multiplyScalar(350);
    this.moon.lookAt(0, 0, 0); this.halo.lookAt(0, 0, 0);
    [dome, stars, this.halo, this.moon].forEach((m, i) => { m.renderOrder = -10 + i; m.frustumCulled = false; this.group.add(m); });
    this.low = new THREE.Color(); this.t = 0;
  }
  update(dt, cam, fog) {
    this.t += dt;
    this.group.position.copy(cam.position);
    this.uniforms.uLow.value.lerp(this.low.copy(fog), damp(3, dt));
    this.moon.rotation.z = Math.sin(this.t * 0.13) * 0.05;
    this.halo.scale.setScalar(1 + Math.sin(this.t * 0.6) * 0.05);
  }
}
