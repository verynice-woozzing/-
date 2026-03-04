/**
 * 좀비 메시, AI, 스폰
 * 일반 좀비 + 5웨이브마다 보스 좀비
 */
import * as THREE from 'three';

// ── 좀비 사망 방귀 사운드 ──────────────────────────────────────
function playFartSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();

    const master = ctx.createGain();
    master.gain.setValueAtTime(2.0, ctx.currentTime);
    master.connect(ctx.destination);

    // 저주파 노이즈 버프 (방귀 질감)
    const duration = 0.35 + Math.random() * 0.25;
    const bufLen   = Math.floor(ctx.sampleRate * duration);
    const buf      = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data     = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1);

    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    // 밴드패스로 방귀 주파수 강조 (80~300Hz)
    const bp = ctx.createBiquadFilter();
    bp.type            = 'bandpass';
    bp.frequency.value = 130 + Math.random() * 80;
    bp.Q.value         = 0.6;

    // 볼륨 엔벨로프: 급격히 올라왔다 천천히 빠짐
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, ctx.currentTime);
    env.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 0.04);
    env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    // 진동감 주는 LFO
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(28 + Math.random() * 18, ctx.currentTime);
    lfo.frequency.exponentialRampToValueAtTime(10, ctx.currentTime + duration);
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.4;
    lfo.connect(lfoGain);
    lfoGain.connect(env.gain);

    noise.connect(bp);
    bp.connect(env);
    env.connect(master);

    noise.start(ctx.currentTime);
    noise.stop(ctx.currentTime + duration + 0.05);
    lfo.start(ctx.currentTime);
    lfo.stop(ctx.currentTime + duration + 0.05);

    setTimeout(() => ctx.close(), (duration + 0.3) * 1000);
  } catch (e) { /* 무시 */ }
}

const ATTACK_COOLDOWN = 650;   // ms
const ATTACK_RANGE    = 1.1;   // world units
const BOB_SPEED       = 3.5;
const BOB_AMP         = 0.04;

// 공유 머티리얼 (짱구 좀비 테마)
const MATS = {
  skin:    new THREE.MeshLambertMaterial({ color: 0x8fa828 }),  // 좀비 황록 피부
  nose:    new THREE.MeshLambertMaterial({ color: 0x7a8a1a }),  // 코
  shirt:   new THREE.MeshLambertMaterial({ color: 0x8b1111 }),  // 짱구 빨간 셔츠
  pants:   new THREE.MeshLambertMaterial({ color: 0xa0a09a }),  // 얼룩진 흰 반바지
  hair:    new THREE.MeshLambertMaterial({ color: 0x1a1a1a }),  // 검은 머리
  eye:     new THREE.MeshBasicMaterial({ color: 0xff2200 }),    // 빨간 눈
  mouth:   new THREE.MeshLambertMaterial({ color: 0x2a0000 }),  // 입
  teeth:   new THREE.MeshLambertMaterial({ color: 0xddddcc }),  // 치아
  cheek:   new THREE.MeshBasicMaterial({ color: 0xaa3322, transparent: true, opacity: 0.55 }),
  boss:    new THREE.MeshLambertMaterial({ color: 0x4a5500 }),  // 보스 짱구 (더 어두운)
  bossEye: new THREE.MeshBasicMaterial({ color: 0xff6600 }),
  hpBg:    new THREE.MeshBasicMaterial({ color: 0x330000, side: THREE.DoubleSide }),
  hpFg:    new THREE.MeshBasicMaterial({ color: 0xff2200, side: THREE.DoubleSide }),
};

function buildZombieMesh(isBoss) {
  const g = new THREE.Group();
  const skinMat = isBoss ? MATS.boss : MATS.skin;
  const eyeMat  = isBoss ? MATS.bossEye : MATS.eye;
  const noseMat = isBoss ? MATS.boss : MATS.nose;

  const s = isBoss ? 1.5 : 1.0;

  // ── 머리 (짱구 특유의 크고 둥근 대두) ──
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38 * s, 10, 8), skinMat);
  head.scale.set(1, 1.05, 0.96);   // 살짝 세로로 늘림
  head.position.y = 1.65 * s;
  g.add(head);

  // 머리카락 (정수리 스파이크 2개)
  [[- 0.06 * s, 0.03 * s], [0.07 * s, -0.01 * s]].forEach(([hx, hz]) => {
    const spike = new THREE.Mesh(
      new THREE.BoxGeometry(0.07 * s, 0.13 * s, 0.06 * s),
      MATS.hair
    );
    spike.position.set(hx, (1.65 + 0.38 + 0.04) * s, hz);
    spike.rotation.z = hx < 0 ? -0.25 : 0.15;
    g.add(spike);
  });
  // 이마 앞 머리 한 가닥
  const fringeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.18 * s, 0.07 * s, 0.06 * s),
    MATS.hair
  );
  fringeMesh.position.set(-0.04 * s, (1.65 + 0.30) * s, 0.35 * s);
  fringeMesh.rotation.x = -0.3;
  g.add(fringeMesh);

  // 눈 (작은 점 눈 — 짱구)
  [-0.13, 0.13].forEach(ox => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032 * s, 5, 5), eyeMat);
    eye.position.set(ox * s, 1.68 * s, 0.35 * s);
    g.add(eye);
  });

  // 코 (작은 돌출 구)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.040 * s, 6, 5), noseMat);
  nose.position.set(0, 1.60 * s, 0.38 * s);
  g.add(nose);

  // 입 (납작한 박스 — 열린 좀비 입)
  const mouthBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.22 * s, 0.07 * s, 0.04 * s),
    MATS.mouth
  );
  mouthBox.position.set(0, 1.52 * s, 0.36 * s);
  g.add(mouthBox);

  // 치아 (흰 박스 2개)
  [-0.05, 0.05].forEach(tx => {
    const tooth = new THREE.Mesh(
      new THREE.BoxGeometry(0.06 * s, 0.04 * s, 0.03 * s),
      MATS.teeth
    );
    tooth.position.set(tx * s, 1.535 * s, 0.38 * s);
    g.add(tooth);
  });

  // 볼 홍조 (납작한 타원형 박스)
  [-0.30, 0.30].forEach(cx => {
    const cheek = new THREE.Mesh(
      new THREE.BoxGeometry(0.10 * s, 0.07 * s, 0.01 * s),
      MATS.cheek
    );
    cheek.position.set(cx * s, 1.60 * s, 0.38 * s);
    g.add(cheek);
  });

  // ── 몸통 (짧고 넓은 짱구 체형) ──
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.62 * s, 0.52 * s, 0.34 * s),
    MATS.shirt
  );
  torso.position.y = 1.08 * s;
  g.add(torso);

  // 셔츠 노란 별 (작은 박스)
  const star = new THREE.Mesh(
    new THREE.BoxGeometry(0.10 * s, 0.10 * s, 0.02 * s),
    new THREE.MeshLambertMaterial({ color: 0xffd700 })
  );
  star.position.set(0, 1.12 * s, 0.18 * s);
  g.add(star);

  // 배 (앞으로 약간 볼록)
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.22 * s, 7, 6),
    MATS.shirt
  );
  belly.scale.set(1.1, 0.85, 0.8);
  belly.position.set(0, 0.98 * s, 0.14 * s);
  g.add(belly);

  // ── 팔 (앞으로 뻗은 좀비 포즈) ──
  [-0.38, 0.38].forEach((ox, i) => {
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.18 * s, 0.38 * s, 0.18 * s),
      skinMat
    );
    // 어깨에서 앞·아래로 뻗도록 회전
    arm.position.set(ox * s, 1.10 * s, 0.16 * s);
    arm.rotation.x = -0.65;                       // 앞으로 뻗기
    arm.rotation.z = i === 0 ? 0.18 : -0.18;      // 약간 바깥쪽
    g.add(arm);
  });

  // ── 다리 (짧고 통통한 짱구 다리) ──
  [-0.16, 0.16].forEach(ox => {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.26 * s, 0.42 * s, 0.26 * s),
      MATS.pants
    );
    leg.position.set(ox * s, 0.58 * s, 0);
    g.add(leg);
  });

  // ── HP 바 ──
  const hpGroup = new THREE.Group();
  hpGroup.position.y = (isBoss ? 3.4 : 2.4) * s;

  const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.10), MATS.hpBg.clone());
  hpGroup.add(hpBg);
  const hpFg = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.10), MATS.hpFg.clone());
  hpFg.position.z = 0.001;
  hpGroup.add(hpFg);

  g.add(hpGroup);
  g.userData.hpGroup = hpGroup;
  g.userData.hpFg    = hpFg;

  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export class Zombie {
  constructor(position, hp, speed, damage, isBoss, id) {
    this.id     = id;
    this.isBoss = isBoss;
    this.hp     = hp;
    this.maxHp  = hp;
    this.speed  = speed;
    this.damage = damage;
    this.lastAttack = 0;
    this.dead   = false;
    this._bobT  = Math.random() * Math.PI * 2;

    this.mesh = buildZombieMesh(isBoss);
    this.mesh.position.copy(position);
  }

  get position() { return this.mesh.position; }

  update(dt, playerPos, now, buildingAABBs = []) {
    if (this.dead) return 0;

    this._bobT += BOB_SPEED * dt;
    this.mesh.position.y = Math.sin(this._bobT) * BOB_AMP;

    const dx   = playerPos.x - this.mesh.position.x;
    const dz   = playerPos.z - this.mesh.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    // ── 플레이어를 항상 추적 ──
    if (dist > ATTACK_RANGE) {
      // ① 이동 전 벽 탈출 (누적 밀어냄)
      this._pushOutOfWalls(buildingAABBs);

      const baseDirX = dx / dist;
      const baseDirZ = dz / dist;
      const step = this.speed * dt;

      const tryX = this.mesh.position.x + baseDirX * step;
      const tryZ = this.mesh.position.z + baseDirZ * step;

      let moved = false;

      // ② 직진
      if (!this._blocked(tryX, tryZ, buildingAABBs)) {
        this.mesh.position.x = tryX;
        this.mesh.position.z = tryZ;
        moved = true;
      }
      // ③ 슬라이딩 X
      else if (!this._blocked(tryX, this.mesh.position.z, buildingAABBs)) {
        this.mesh.position.x = tryX;
        moved = true;
      }
      // ④ 슬라이딩 Z
      else if (!this._blocked(this.mesh.position.x, tryZ, buildingAABBs)) {
        this.mesh.position.z = tryZ;
        moved = true;
      }
      // ⑤ 우회 각도
      else {
        const BYPASS = [0.4,-0.4, 0.8,-0.8, 1.2,-1.2, 1.6,-1.6, Math.PI*0.6,-Math.PI*0.6, Math.PI];
        for (const a of BYPASS) {
          const c = Math.cos(a), s = Math.sin(a);
          const bx = this.mesh.position.x + (c * baseDirX - s * baseDirZ) * step;
          const bz = this.mesh.position.z + (s * baseDirX + c * baseDirZ) * step;
          if (!this._blocked(bx, bz, buildingAABBs)) {
            this.mesh.position.x = bx;
            this.mesh.position.z = bz;
            moved = true;
            break;
          }
        }
      }

      if (moved) {
        this.mesh.rotation.y = Math.atan2(baseDirX, baseDirZ);
      }

      // 이동 후 반드시 한 번 더 — 코너 파고들기 방지
      this._pushOutOfWalls(buildingAABBs);
    }

    // 플레이어 공격
    let dmg = 0;
    if (dist < ATTACK_RANGE && now - this.lastAttack >= ATTACK_COOLDOWN) {
      dmg = this.damage;
      this.lastAttack = now;
    }

    // HP 바 업데이트
    const pct = Math.max(0, this.hp / this.maxHp);
    this.mesh.userData.hpFg.scale.x = pct;
    this.mesh.userData.hpFg.position.x = (pct - 1) * 0.4;
    this.mesh.userData.hpGroup.lookAt(playerPos);

    return dmg;
  }

  // Circle vs AABB — 가장 가까운 점에서 밀어냄 (모서리도 대각선 탈출)
  _pushOutOfWalls(aabbs) {
    const r = 0.45;
    for (const b of aabbs) {
      const px = this.mesh.position.x;
      const pz = this.mesh.position.z;
      // AABB 위의 가장 가까운 점
      const cx = Math.max(b.minX, Math.min(px, b.maxX));
      const cz = Math.max(b.minZ, Math.min(pz, b.maxZ));
      const dx = px - cx;
      const dz = pz - cz;
      const dist2 = dx * dx + dz * dz;
      if (dist2 < r * r) {
        if (dist2 < 1e-6) {
          // 완전히 중심 안에 있으면 가장 가까운 면으로 강제 탈출
          const dL = px - b.minX, dR = b.maxX - px;
          const dF = pz - b.minZ, dB = b.maxZ - pz;
          const m = Math.min(dL, dR, dF, dB);
          if      (m === dL) this.mesh.position.x = b.minX - r - 0.05;
          else if (m === dR) this.mesh.position.x = b.maxX + r + 0.05;
          else if (m === dF) this.mesh.position.z = b.minZ - r - 0.05;
          else               this.mesh.position.z = b.maxZ + r + 0.05;
        } else {
          const dist = Math.sqrt(dist2);
          const overlap = r - dist;
          this.mesh.position.x += (dx / dist) * (overlap + 0.04);
          this.mesh.position.z += (dz / dist) * (overlap + 0.04);
        }
      }
    }
  }

  // Circle vs AABB 충돌 판정
  _blocked(x, z, aabbs) {
    const r = 0.45;
    for (const b of aabbs) {
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  takeDamage(amount) {
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp   = 0;
      this.dead = true;
      playFartSound();
    }
    return this.dead;
  }
}

const DIFF_SCALE = {
  easy:      { hp: 0.65, speed: 0.70, count: 0.70, damage: 0.70 },
  normal:    { hp: 1.00, speed: 1.00, count: 1.00, damage: 1.00 },
  hard:      { hp: 1.40, speed: 1.38, count: 1.30, damage: 1.40 },
  nightmare: { hp: 2.00, speed: 1.80, count: 2.00, damage: 2.00 },
};

export class ZombieManager {
  constructor(scene) {
    this.scene   = scene;
    this.zombies = [];
    this._idSeq  = 0;
  }

  /** 웨이브 스폰 */
  spawnWave(waveNumber, difficulty, mapHalf, palaceSpawnPoints = [], playerPos = null, buildingAABBs = [], extraZombies = 0) {
    const sc         = DIFF_SCALE[difficulty] ?? DIFF_SCALE.normal;
    const isBossWave = (waveNumber % 5 === 0);

    const baseCount = Math.floor((4 + waveNumber * 2.5) * sc.count) + extraZombies;
    const hp        = Math.floor((60 + waveNumber * 18) * sc.hp);
    const speed     = (2.8 + waveNumber * 0.14) * sc.speed;
    const damage    = Math.floor((1 + waveNumber * 0.25) * sc.damage);

    for (let i = 0; i < baseCount; i++) {
      const roll = Math.random();
      let pos;
      if (palaceSpawnPoints.length > 0 && roll < 0.30) {
        pos = this._spawnNearPalace(palaceSpawnPoints, buildingAABBs, mapHalf);
      } else if (playerPos && roll < 0.85) {
        pos = this._spawnNearPlayer(playerPos, mapHalf, 18, 35, buildingAABBs);
      } else {
        pos = this._spawnPosition(mapHalf, buildingAABBs);
      }
      const z = new Zombie(pos, hp, speed, damage, false, this._idSeq++);
      this.scene.add(z.mesh);
      this.zombies.push(z);
    }

    if (isBossWave) {
      const bossCount = 1 + Math.floor(waveNumber / 10);
      for (let i = 0; i < bossCount; i++) {
        const pos = playerPos
          ? this._spawnNearPlayer(playerPos, mapHalf, 25, 40, buildingAABBs)
          : this._spawnPosition(mapHalf, buildingAABBs);
        const bossHp  = Math.floor(hp * 5);
        const bossSpd = speed * 0.75;
        const bossDmg = Math.floor(damage * 2);
        const z = new Zombie(pos, bossHp, bossSpd, bossDmg, true, this._idSeq++);
        this.scene.add(z.mesh);
        this.zombies.push(z);
      }
    }
  }

  /** Circle vs AABB — 좀비 반경을 고려한 스폰 가능 여부 판정 */
  _insideBuilding(x, z, aabbs) {
    const r = 1.0; // 스폰 마진 (좀비 반경 0.45 + 여유 0.55)
    for (const b of aabbs) {
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  /** 유효한 스폰 위치인지 검증 (경계 + 충돌 통합 체크) */
  _validSpawn(x, z, edge, aabbs) {
    return Math.abs(x) <= edge && Math.abs(z) <= edge &&
           !this._insideBuilding(x, z, aabbs);
  }

  _spawnNearPlayer(playerPos, mapHalf, minDist = 18, maxDist = 35, aabbs = []) {
    const edge = mapHalf - 2;
    for (let attempt = 0; attempt < 30; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist  = minDist + Math.random() * (maxDist - minDist);
      const x = playerPos.x + Math.cos(angle) * dist;
      const z = playerPos.z + Math.sin(angle) * dist;
      if (this._validSpawn(x, z, edge, aabbs))
        return new THREE.Vector3(x, 0, z);
    }
    return this._spawnPosition(mapHalf, aabbs);
  }

  _spawnNearPalace(points, aabbs = [], mapHalf = 78) {
    const edge = mapHalf - 2;
    for (let attempt = 0; attempt < 30; attempt++) {
      const pt = points[Math.floor(Math.random() * points.length)];
      // 산란 반경을 줄여 포인트 근처의 열린 공간에 스폰
      const x  = pt.x + (Math.random() - 0.5) * 6;
      const z  = pt.z + (Math.random() - 0.5) * 6;
      if (this._validSpawn(x, z, edge, aabbs))
        return new THREE.Vector3(x, 0, z);
    }
    // fallback: 맵 임의 위치
    return this._spawnPosition(mapHalf, aabbs);
  }

  _spawnPosition(mapHalf, aabbs = []) {
    const edge = mapHalf - 2;
    for (let attempt = 0; attempt < 40; attempt++) {
      // 가장자리 4면에 분포
      const side = Math.floor(Math.random() * 4);
      let x, z;
      switch (side) {
        case 0: x = -edge + Math.random() * edge * 2; z = -edge; break;
        case 1: x = -edge + Math.random() * edge * 2; z =  edge; break;
        case 2: x = -edge; z = -edge + Math.random() * edge * 2; break;
        default: x =  edge; z = -edge + Math.random() * edge * 2;
      }
      if (this._validSpawn(x, z, edge, aabbs))
        return new THREE.Vector3(x, 0, z);
    }
    // 완전 fallback: 맵 안쪽 임의 위치
    for (let attempt = 0; attempt < 40; attempt++) {
      const x = (Math.random() - 0.5) * edge * 1.6;
      const z = (Math.random() - 0.5) * edge * 1.6;
      if (this._validSpawn(x, z, edge, aabbs))
        return new THREE.Vector3(x, 0, z);
    }
    return new THREE.Vector3(0, 0, 0); // 최후 수단
  }

  /** dt: seconds, playerPos: THREE.Vector3, now: ms */
  update(dt, playerPos, now, buildingAABBs = []) {
    let totalDmg = 0;
    for (const z of this.zombies) {
      if (z.dead) continue;
      const dmg = z.update(dt, playerPos, now, buildingAABBs);
      if (dmg) totalDmg += dmg;
    }
    return totalDmg;
  }

  /** 죽은 좀비 제거 후 XP 반환 */
  collectDead() {
    let xp = 0;
    this.zombies = this.zombies.filter(z => {
      if (z.dead) {
        this.scene.remove(z.mesh);
        xp += z.isBoss ? 500 : 80;
        return false;
      }
      return true;
    });
    return xp;
  }

  /** Raycaster로 총알 피격 처리
   *  hits: THREE.Raycaster.intersectObjects 결과
   *  damage: 탄 데미지
   *  반환: { killed: Zombie[], xp: number }
   */
  processHit(hits, damage) {
    const killed = [];
    for (const hit of hits) {
      const z = this._findZombieByMesh(hit.object);
      if (!z || z.dead) continue;
      const died = z.takeDamage(damage);
      if (died) killed.push(z);
      break; // 첫 번째 피격만
    }
    return killed;
  }

  _findZombieByMesh(mesh) {
    let obj = mesh;
    while (obj) {
      const z = this.zombies.find(z => z.mesh === obj);
      if (z) return z;
      obj = obj.parent;
    }
    return null;
  }

  /** 모든 좀비의 Three.js mesh 배열 (raycasting용) */
  getAllMeshes() {
    return this.zombies.filter(z => !z.dead).map(z => z.mesh);
  }

  get count() { return this.zombies.filter(z => !z.dead).length; }

  clearAll() {
    this.zombies.forEach(z => this.scene.remove(z.mesh));
    this.zombies = [];
  }

  dispose() { this.clearAll(); }
}
