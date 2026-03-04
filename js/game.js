/**
 * Three.js 씬, 렌더러, 조명, 메인 게임 루프
 */
import * as THREE from 'three';
import { PlayerController }   from './player.js';
import { WeaponSystem }       from './weapon.js';
import { EffectsManager }     from './effects.js';
import { CityEnvironment }    from './environment.js';
import { ZombieManager }      from './zombie.js';
import { WaveManager }        from './wave.js';
import { Progression, SKIN_COLORS } from './progression.js';

// ── 맵 테마 정의 ──────────────────────────────────────────────
const MAP_THEMES = {
  city:    { id:'city',    sky: 0x87ceeb, ground: 0x8b5e3c, wall: [0xa8adb5,0x9aa0a8,0xb2b8c0,0x9096a0], fog: null },
  desert:  { id:'desert',  sky: 0xe8a840, ground: 0xc49040, wall: [0xc8a068,0xd4a870,0xba9060,0xd0a878], fog: 0xe8c080 },
  nuclear: { id:'nuclear', sky: 0x8a9a7a, ground: 0xc0c8b8, wall: [0x5a6050,0x4a5040,0x606858,0x505848], fog: 0xa0a898 },
  hell:    { id:'hell',    sky: 0x8a1010, ground: 0x2a1008, wall: [0x8c3820,0xa04020,0x7a2c10,0xb84818], fog: null },
  ikea:    { id:'ikea',    sky: 0x6a9abf, ground: 0x909090, wall: [0xf5f5f5,0xe8e8e8,0xffffff,0xd8d8d8], fog: 0xb0c8e0, extraZombies: 10 },
};

export class Game {
  constructor(options = {}) {
    this.difficulty = options.difficulty ?? 'normal';
    this.skinId     = options.skin       ?? 'default';
    this.mapId      = options.map        ?? 'city';
    this.mapTheme   = MAP_THEMES[this.mapId] ?? MAP_THEMES.city;
    this.skinColor  = SKIN_COLORS[this.skinId] ?? SKIN_COLORS.default;

    // 콜백 (UI 업데이트)
    this.onHUDUpdate    = null;
    this.onWaveClear    = null;
    this.onLevelUp      = null;
    this.onUnlock       = null;
    this.onGameOver     = null;
    this.onLockChange   = null;
    this.onCountdown    = null;

    this._paused = false;
    this._raf    = null;
    this._prev   = 0;

    this._initRenderer();
    this._initScene();
    this._initSystems();
  }

  // ─── 초기화 ───────────────────────────────────────────────

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.7;
    document.body.appendChild(this.renderer.domElement);

    this._onResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', this._onResize);
  }

  _initScene() {
    const theme = this.mapTheme;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(theme.sky);
    this.scene.fog = theme.fog ? new THREE.FogExp2(theme.fog, 0.012) : null;

    // 카메라
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 300);
    const sp = this.mapId === 'ikea' ? { x:0, z:60 } : { x:60, z:50 };
    this.camera.position.set(sp.x, 1.68, sp.z);
    this.scene.add(this.camera);

    // 조명
    const ambient = new THREE.AmbientLight(0xffffff, 1.2);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffffff, 2.0);
    sun.position.set(30, 60, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far  = 300;
    sun.shadow.camera.left = sun.shadow.camera.bottom = -100;
    sun.shadow.camera.right = sun.shadow.camera.top   =  100;
    this.scene.add(sun);

    // 하늘 반사광
    const sky = new THREE.HemisphereLight(theme.sky, theme.ground, 0.8);
    this.scene.add(sky);
  }

  _initSystems() {
    this.progression = new Progression();
    this.environment = new CityEnvironment(this.scene);
    this.environment.generate(Date.now() & 0xffff, this.mapTheme);

    this.effects  = new EffectsManager(this.scene);
    this.zombieMgr = new ZombieManager(this.scene);
    this.waveMgr  = new WaveManager(this.zombieMgr, this.progression);

    // 진행 시스템 콜백
    this.progression.onLevelUp = (level, unlocked) => {
      this.onLevelUp?.(level, unlocked);
    };
    this.progression.onUnlock = (gunId) => {
      this.onUnlock?.(gunId);
    };

    // 웨이브 콜백
    this.waveMgr.onWaveClear  = (waveNum, xp) => {
      this._onWaveClearSky(waveNum);
      this.onWaveClear?.(waveNum, xp);
    };
    this.waveMgr.onCountdown  = (secs)        => this.onCountdown?.(secs);

    // 플레이어 & 무기
    this.player = new PlayerController(this.camera, this.renderer.domElement, this.renderer);
    this.weapon = new WeaponSystem(this.camera, this.effects, this.skinColor);

    // 슬롯 1~9 = 숫자키 직접 접근 / 슬롯 10~19 = 스크롤로만 접근
    this._weaponSlots = [
      'glock17', 'mauser', 'deagle', 'mp5', 'ak47',          // 1~5
      'svd', 'awm', 'barrett', 'm24',                         // 6~9
      'uzi', 'm4a1', 'famas', 'remington870', 'spas12',       // 10~14
      'm249', 'minigun', 'intervention', 'vss', 'thompson',   // 15~19
      'ultimateRifle',                                         // 20 (픽업 전용)
    ];
    this._currentSlot = 0;

    this.player.onReload    = () => this.weapon.startReload();
    this.player.onMouseDown = () => this.weapon.onMouseDown();
    this.player.onMouseUp   = () => this.weapon.onMouseUp();
    this.player.onLockChange = (locked) => this.onLockChange?.(locked);

    // 숫자키 슬롯 전환
    this.player.onWeaponSwitch = (slot) => {
      const idx = slot - 1;
      const id  = this._weaponSlots[idx];
      if (!id) return;
      if (!this.progression.hasGun(id)) return; // 미해금
      this._currentSlot = idx;
      this.weapon.switchTo(id);
      this.onWeaponSlotChange?.(slot, id);
    };

    // 스크롤로 해금된 무기 순환
    this.player.onScrollSwitch = (dir) => {
      const unlocked = this._weaponSlots.filter(id => this.progression.hasGun(id));
      if (unlocked.length < 2) return;
      const cur = unlocked.indexOf(this.weapon.currentId);
      const next = (cur + dir + unlocked.length) % unlocked.length;
      const nextId = unlocked[next];
      this._currentSlot = this._weaponSlots.indexOf(nextId);
      this.weapon.switchTo(nextId);
      this.onWeaponSlotChange?.(this._currentSlot + 1, nextId);
    };

    // Raycaster
    this._raycaster = new THREE.Raycaster();
    this._raycaster.far = 420;

    // 환경 메시 캐시 (탄흔용)
    this._envMeshes = [];
    this.environment._group.traverse(o => {
      if (o.isMesh) this._envMeshes.push(o);
    });

    // 첫 웨이브 시작
    this.waveMgr.startFirst(
      this.difficulty,
      this.environment.spawnHalf,          // 맵별 스폰 가능 반경
      this.environment.palaceSpawnPoints,
      () => this.camera.position,
      this.environment.buildingAABBs,
      this.mapTheme.extraZombies ?? 0
    );
  }

  // ─── 루프 ─────────────────────────────────────────────────

  start() {
    this._initMinimap();
    this._initSnow();
    this._initUltimatePedestals();
    this._prev = performance.now();
    this._loop();
  }

  _loop() {
    if (this._paused) return;
    this._raf = requestAnimationFrame(() => this._loop());

    const now = performance.now();
    const dt  = Math.min((now - this._prev) / 1000, 0.05);
    this._prev = now;

    this._update(dt, now);
    this._tickSky(dt);
    this._updateSnow(dt);
    this._updateUltimatePedestals(dt);
    this._render();
  }

  _update(dt, now) {
    if (!this.player.controls.isLocked) return;
    if (this.player.dead) return;

    // 플레이어 이동
    this.player.update(dt, this.environment);

    // 무기: 발사 시도
    const shot = this.weapon.tryFire();
    if (shot) this._processShot(shot);

    // 좀비 업데이트 → 플레이어 데미지
    const dmg = this.zombieMgr.update(dt, this.camera.position, now, this.environment.buildingAABBs);
    if (dmg > 0) {
      this.player.takeDamage(dmg);
      if (this.player.dead) {
        this._gameOver();
        return;
      }
    }

    // 웨이브 매니저 업데이트
    this.waveMgr.update(dt);

    // 파티클/탄피 업데이트
    this.effects.update(dt);

    // 미니맵 업데이트 (매 프레임)
    this._updateMinimap();

    // HUD 업데이트
    this._emitHUD();
  }

  // ─── 웨이브 클리어 시 하늘 색 전환 ────────────────────────────
  _onWaveClearSky(waveNum) {
    const bg = this.scene.background;
    // 시작 RGB 저장
    this._skyFr = { r: bg.r, g: bg.g, b: bg.b };

    // 목표색: 웨이브 1=40%, 이후 매 웨이브 +6%, 최대 100% 핏빛
    const p = Math.min(0.4 + (waveNum - 1) * 0.06, 1.0);
    const base = { r: 0x87 / 255, g: 0xce / 255, b: 0xeb / 255 }; // 하늘색
    const red  = { r: 0xb0 / 255, g: 0x10 / 255, b: 0x10 / 255 }; // 핏빛
    this._skyTo = {
      r: base.r + (red.r - base.r) * p,
      g: base.g + (red.g - base.g) * p,
      b: base.b + (red.b - base.b) * p,
    };
    this._skyT = 0;
  }

  _tickSky(dt) {
    if (!this._skyFr || this._skyT >= 1) return;
    this._skyT = Math.min(this._skyT + dt / 2.5, 1);
    const t = this._skyT;
    const fr = this._skyFr, to = this._skyTo;
    this.scene.background.setRGB(
      fr.r + (to.r - fr.r) * t,
      fr.g + (to.g - fr.g) * t,
      fr.b + (to.b - fr.b) * t
    );
  }

  // ─── 얼티밋 라이플 사격 획득 구역 ──────────────────────────────
  _initUltimatePedestals() {
    this._ultimatePedestals = [];
    this._ultimateTargetMeshes = [];
    if (this.progression.unlockedGuns.has('ultimateRifle')) return;

    // 골목·과녁은 environment.js _buildAlley()에서 이미 생성됨
    // hitMesh 참조를 가져와 레이캐스팅 목록에 등록하기만 한다.
    const AX = 65, BACK_Z = -26;
    const hitMesh = this.environment.ultimateTargetHitMesh;
    if (hitMesh) {
      this._ultimateTargetMeshes.push(hitMesh);
    }
    this._ultimatePedestals.push({ cx: AX, cz: BACK_Z, picked: false });
  }

  _updateUltimatePedestals(dt) {
    // 숨겨진 과녁 — 별도 애니메이션 없음 (완전히 정적)
  }

  _triggerUltimatePickup() {
    for (const ped of (this._ultimatePedestals ?? [])) {
      if (ped.picked) continue;
      ped.picked = true;
      // 히트박스 제거
      for (const m of (this._ultimateTargetMeshes ?? [])) this.scene.remove(m);
      this._ultimateTargetMeshes = [];
      // 폭발 이펙트
      this.effects.spawnBlood(new THREE.Vector3(ped.cx, 4, ped.cz));
      // 해금 및 즉시 장착
      this.progression.unlockedGuns.add('ultimateRifle');
      this.weapon.unlock('ultimateRifle');
      this.weapon.equip('ultimateRifle');
      this.onUnlock?.('ultimateRifle');
      break;
    }
  }

  // ─── 눈 내리기 파티클 (핵 겨울 맵 전용) ────────────────────────
  _initSnow() {
    if (this.mapId !== 'nuclear') { this._snow = null; return; }

    const COUNT  = 2200;
    const RANGE  = 90;   // XZ 범위
    const YMAX   = 28;   // 최대 높이
    const YMIN   = -1;   // 바닥

    const positions = new Float32Array(COUNT * 3);
    const speeds    = new Float32Array(COUNT);     // 각 파티클의 낙하 속도
    const phases    = new Float32Array(COUNT);     // 좌우 흔들림 위상

    for (let i = 0; i < COUNT; i++) {
      positions[i*3]   = (Math.random() - 0.5) * RANGE * 2; // X
      positions[i*3+1] = Math.random() * (YMAX - YMIN) + YMIN; // Y
      positions[i*3+2] = (Math.random() - 0.5) * RANGE * 2; // Z
      speeds[i]  = 1.5 + Math.random() * 2.5;
      phases[i]  = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color:       0xddeeff,
      size:        0.22,
      transparent: true,
      opacity:     0.75,
      depthWrite:  false,
      sizeAttenuation: true,
    });

    this._snow = new THREE.Points(geo, mat);
    this._snowSpeeds = speeds;
    this._snowPhases = phases;
    this._snowRange  = RANGE;
    this._snowYMAX   = YMAX;
    this._snowYMIN   = YMIN;
    this._snowTime   = 0;
    this.scene.add(this._snow);
  }

  _updateSnow(dt) {
    if (!this._snow) return;
    this._snowTime += dt;
    const pos   = this._snow.geometry.attributes.position.array;
    const COUNT = pos.length / 3;
    const R     = this._snowRange;
    const t     = this._snowTime;

    for (let i = 0; i < COUNT; i++) {
      pos[i*3+1] -= this._snowSpeeds[i] * dt;           // 낙하
      pos[i*3]   += Math.sin(t * 0.6 + this._snowPhases[i]) * 0.012; // 좌우 흔들림
      pos[i*3+2] += Math.cos(t * 0.5 + this._snowPhases[i] * 1.3) * 0.008;

      // 바닥에 닿으면 상단에서 재생성
      if (pos[i*3+1] < this._snowYMIN) {
        pos[i*3+1] = this._snowYMAX;
        pos[i*3]   = (Math.random() - 0.5) * R * 2;
        pos[i*3+2] = (Math.random() - 0.5) * R * 2;
      }
      // 맵 범위 벗어나면 반대쪽으로
      if (pos[i*3]   >  R) pos[i*3]   -= R * 2;
      if (pos[i*3]   < -R) pos[i*3]   += R * 2;
      if (pos[i*3+2] >  R) pos[i*3+2] -= R * 2;
      if (pos[i*3+2] < -R) pos[i*3+2] += R * 2;
    }
    this._snow.geometry.attributes.position.needsUpdate = true;
  }

  // ─── 미니맵 ────────────────────────────────────────────────
  _initMinimap() {
    this._mmCanvas = document.getElementById('minimap-canvas');
    this._mmCtx    = this._mmCanvas?.getContext('2d') ?? null;
    this._mmSize   = 80;   // canvas px
    this._mmHalf   = 80;    // world half (맵 -80~80)
  }

  _updateMinimap() {
    const ctx = this._mmCtx;
    if (!ctx) return;

    const S  = this._mmSize;
    const WH = this._mmHalf;
    const sc = S / (WH * 2); // world unit → pixel

    // 월드 좌표 → 캔버스 좌표
    const wx = x => (x + WH) * sc;
    const wz = z => (z + WH) * sc;

    // ── 배경 ──
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(8, 12, 18, 0.90)';
    ctx.fillRect(0, 0, S, S);

    // ── 도로 (가로줄·세로줄, 밝은 갈색) ──
    ctx.fillStyle = 'rgba(139, 94, 60, 0.35)';
    const BLOCK = 20, ROAD = 6;
    for (let bx = -WH; bx < WH; bx += BLOCK * 2) {
      ctx.fillRect(wx(bx + BLOCK - ROAD), 0, ROAD * 2 * sc, S);
    }
    for (let bz = -WH; bz < WH; bz += BLOCK * 2) {
      ctx.fillRect(0, wz(bz + BLOCK - ROAD), S, ROAD * 2 * sc);
    }

    // ── 건물 ──
    ctx.fillStyle = 'rgba(100, 108, 118, 0.75)';
    for (const b of this.environment.buildingAABBs) {
      ctx.fillRect(
        wx(b.minX), wz(b.minZ),
        (b.maxX - b.minX) * sc, (b.maxZ - b.minZ) * sc
      );
    }

    // ── 궁궐 구역 (금색 테두리) ──
    ctx.strokeStyle = 'rgba(200, 160, 20, 0.65)';
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(wx(-36), wz(-32), 72 * sc, 70 * sc);
    ctx.fillStyle = 'rgba(200, 160, 20, 0.10)';
    ctx.fillRect(wx(-36), wz(-32), 72 * sc, 70 * sc);


    // ── 좀비 ──
    for (const z of this.zombieMgr.zombies) {
      if (z.dead) continue;
      const zx = wx(z.mesh.position.x);
      const zz = wz(z.mesh.position.z);
      ctx.beginPath();
      if (z.isBoss) {
        // 보스 - 주황 큰 점
        ctx.arc(zx, zz, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ff6600';
      } else {
        ctx.arc(zx, zz, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#e63946';
      }
      ctx.fill();
    }

    // ── 플레이어 (흰 삼각형 + 방향) ──
    const px = wx(this.camera.position.x);
    const pz = wz(this.camera.position.z);
    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    const angle = Math.atan2(fwd.x, -fwd.z); // canvas 기준 yaw

    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(angle);
    // 외곽 글로우
    ctx.shadowColor = 'rgba(255,255,255,0.8)';
    ctx.shadowBlur  = 5;
    ctx.fillStyle   = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(-4.5, 6);
    ctx.lineTo(0,  3);
    ctx.lineTo(4.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();

    // ── 방위 ──
    ctx.fillStyle   = 'rgba(255,255,255,0.45)';
    ctx.font        = 'bold 9px sans-serif';
    ctx.textAlign   = 'center';
    ctx.fillText('N', S / 2, 11);
    ctx.fillText('S', S / 2, S - 2);
    ctx.textAlign = 'left';
    ctx.fillText('W', 2, S / 2 + 4);
    ctx.textAlign = 'right';
    ctx.fillText('E', S - 2, S / 2 + 4);

    // ── 테두리 ──
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth   = 1;
    ctx.strokeRect(0.5, 0.5, S - 1, S - 1);
  }

  _processShot(shot) {
    this._raycaster.set(shot.origin, shot.direction);

    // 얼티밋 라이플 타깃 확인 (최우선)
    const targetMeshes = this._ultimateTargetMeshes ?? [];
    if (targetMeshes.length > 0) {
      const tHits = this._raycaster.intersectObjects(targetMeshes, false);
      if (tHits.length > 0) {
        this._triggerUltimatePickup();
        return;
      }
    }

    const zombieMeshes = this.zombieMgr.getAllMeshes();
    const hits = this._raycaster.intersectObjects(zombieMeshes, true);

    if (hits.length > 0) {
      const killed = this.zombieMgr.processHit(hits, shot.def.damage);
      killed.forEach(z => {
        this.effects.spawnBlood(z.position.clone().setY(1.2));
        this.progression.totalKills++;
      });
      return;
    }

    // 좀비 미스 → 탄흔 (건물/지면 충돌)
    const worldMeshes = this._envMeshes ?? [];
    if (worldMeshes.length > 0) {
      const worldHits = this._raycaster.intersectObjects(worldMeshes, false);
      if (worldHits.length > 0) {
        this._spawnBulletDecal(worldHits[0].point, worldHits[0].face?.normal);
      }
    }
  }

  _spawnBulletDecal(point, normal) {
    const geo  = new THREE.CircleGeometry(0.045, 5);
    const mat  = new THREE.MeshBasicMaterial({ color: 0x0a0a0a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(point);
    if (normal) {
      mesh.lookAt(point.clone().add(normal));
    }
    this.scene.add(mesh);
    setTimeout(() => { this.scene.remove(mesh); mat.dispose(); geo.dispose(); }, 8000);
  }

  _emitHUD() {
    const ammo = this.weapon.getAmmoDisplay();
    this.onHUDUpdate?.({
      hp:        this.player.hp,
      maxHp:     this.player.maxHp,
      wave:      this.waveMgr.currentWave,
      stage:     this.waveMgr.currentStage,
      kills:     this.progression.totalKills,
      zombies:   this.zombieMgr.count,
      level:     this.progression.level,
      xpPct:     this.progression.xpPercent,
      xpCur:     this.progression.xp,
      xpMax:     this.progression.xpToNext,
      ammo:      ammo.current,
      ammoRes:   ammo.reserve,
      reloading: ammo.reloading,
      weaponName:this.weapon.def.name,
    });
  }

  _render() {
    this.renderer.render(this.scene, this.camera);
  }

  _gameOver() {
    this.pause();
    this.onGameOver?.({
      level:  this.progression.level,
      wave:   this.waveMgr.currentWave,
      kills:  this.progression.totalKills,
    });
  }

  // ─── 공개 메서드 ──────────────────────────────────────────

  pause() {
    this._paused = true;
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
    this.player.unlock();
  }

  resume() {
    if (this._paused) {
      this._paused = false;
      this._prev = performance.now();
      this._loop();
    }
  }

  /** 무기 전환 (무기 ID 문자열) */
  switchWeapon(id) {
    if (this.progression.hasGun(id)) {
      this.weapon.switchTo(id);
    }
  }

  dispose() {
    this.pause();
    window.removeEventListener('resize', this._onResize);
    this.player.dispose();
    this.weapon.dispose();
    this.effects.dispose();
    this.zombieMgr.dispose();
    this.environment.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
