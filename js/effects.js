/**
 * 탄피 배출, 머즐 플래시, 혈흔 파티클
 */
import * as THREE from 'three';

const GRAVITY = -12;

export class EffectsManager {
  constructor(scene) {
    this.scene = scene;
    this.casings   = [];
    this.particles = [];
    this.flashes   = [];

    this._casingMats = {
      gold:   new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.95, roughness: 0.15 }),
      silver: new THREE.MeshStandardMaterial({ color: 0xd4d4d4, metalness: 0.95, roughness: 0.15 }),
    };
    this._bloodMat = new THREE.MeshBasicMaterial({ color: 0xaa0000 });
  }

  /** 발사 후 탄피 배출 */
  ejectCasing(camera, weaponDef) {
    const { r, h } = weaponDef.casingSize;
    const geo = new THREE.CylinderGeometry(r, r * 0.85, h, 6);
    const mat = this._casingMats[weaponDef.casingColor === 0xffd700 ? 'gold' : 'silver'].clone();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;

    // 월드 위치: 카메라 우측 약간 앞
    const camPos = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const camFwd   = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);

    mesh.position.copy(camPos)
      .addScaledVector(camRight, 0.18)
      .addScaledVector(camFwd, 0.15)
      .addScaledVector(new THREE.Vector3(0, 1, 0), -0.06);

    // 초기 속도
    const vx = camRight.x * (2.5 + Math.random() * 1.5) + (Math.random() - 0.5) * 0.5;
    const vy = 2.8 + Math.random() * 1.8;
    const vz = camRight.z * (2.5 + Math.random() * 1.5) + (Math.random() - 0.5) * 0.5;
    mesh.userData = {
      vel: new THREE.Vector3(vx, vy, vz),
      angVel: new THREE.Vector3(
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20
      ),
      born: performance.now(),
      life: 2800 + Math.random() * 800,
      bounces: 0,
    };

    this.scene.add(mesh);
    this.casings.push(mesh);
  }

  /** 머즐 플래시: 총기 그룹에 점광원 추가 */
  spawnMuzzleFlash(weaponGroup) {
    const light = new THREE.PointLight(0xffcc66, 6, 3.5);
    // 총구 위치 (총기 앞쪽)
    light.position.set(0, 0.01, -0.45);
    weaponGroup.add(light);
    this.flashes.push({ light, parent: weaponGroup, born: performance.now(), dur: 55 });
  }

  /** 혈흔 파티클 (좀비 피격 시) */
  spawnBlood(position, count = 10) {
    for (let i = 0; i < count; i++) {
      const size = 0.025 + Math.random() * 0.04;
      const geo  = new THREE.SphereGeometry(size, 4, 3);
      const mesh = new THREE.Mesh(geo, this._bloodMat);
      mesh.position.copy(position);
      mesh.userData = {
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          1 + Math.random() * 4,
          (Math.random() - 0.5) * 6
        ),
        born: performance.now(),
        life: 600 + Math.random() * 400,
      };
      this.scene.add(mesh);
      this.particles.push(mesh);
    }
  }

  update(dt) {
    const now = performance.now();

    // --- 탄피 ---
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const m = this.casings[i];
      const ud = m.userData;
      const age = now - ud.born;

      if (age > ud.life) {
        this.scene.remove(m);
        m.geometry.dispose();
        m.material.dispose();
        this.casings.splice(i, 1);
        continue;
      }

      ud.vel.y += GRAVITY * dt;
      m.position.addScaledVector(ud.vel, dt);
      m.rotation.x += ud.angVel.x * dt;
      m.rotation.y += ud.angVel.y * dt;
      m.rotation.z += ud.angVel.z * dt;

      // 바닥 바운스
      if (m.position.y < 0.015) {
        m.position.y = 0.015;
        if (Math.abs(ud.vel.y) > 0.5 && ud.bounces < 3) {
          ud.vel.y *= -0.38;
          ud.vel.x *= 0.65;
          ud.vel.z *= 0.65;
          ud.angVel.multiplyScalar(0.55);
          ud.bounces++;
        } else {
          ud.vel.set(0, 0, 0);
          ud.angVel.set(0, 0, 0);
        }
      }

      // 마지막 600ms 페이드
      if (age > ud.life - 600) {
        const t = (ud.life - age) / 600;
        if (!m.material.transparent) {
          m.material = m.material.clone();
          m.material.transparent = true;
        }
        m.material.opacity = t;
      }
    }

    // --- 머즐 플래시 ---
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      if (now - f.born > f.dur) {
        f.parent?.remove(f.light);
        this.flashes.splice(i, 1);
      }
    }

    // --- 혈흔 파티클 ---
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const m = this.particles[i];
      const ud = m.userData;
      const age = now - ud.born;

      if (age > ud.life) {
        this.scene.remove(m);
        m.geometry.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      ud.vel.y += GRAVITY * dt;
      m.position.addScaledVector(ud.vel, dt);
      if (m.position.y < 0) {
        m.position.y = 0;
        ud.vel.set(0, 0, 0);
      }
    }
  }

  dispose() {
    [...this.casings, ...this.particles].forEach(m => {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    });
    this.flashes.forEach(f => f.parent?.remove(f.light));
    this.casings = [];
    this.particles = [];
    this.flashes = [];
  }
}
