/**
 * FPS 플레이어 컨트롤러
 *  - PointerLockControls (마우스 시점)
 *  - WASD / 화살표 이동
 *  - Shift+W 달리기
 *  - C 웅크리기
 *  - 1키 / 마우스 스크롤 줌 (FOV 토글)
 *  - R 재장전
 */
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// ── 피격 비명 사운드 ──────────────────────────────────────────
function playHurtSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.55, ctx.currentTime);
    master.connect(ctx.destination);

    // 짧고 날카로운 "꺅" 음색: 고주파 → 급강하
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1100, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(380, ctx.currentTime + 0.18);

    const env = ctx.createGain();
    env.gain.setValueAtTime(1.0, ctx.currentTime);
    env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);

    // 노이즈 레이어 (숨결 느낌)
    const bufLen = ctx.sampleRate * 0.2;
    const buf    = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data   = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1);
    const noise  = ctx.createBufferSource();
    noise.buffer = buf;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.18, ctx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);

    const filter = ctx.createBiquadFilter();
    filter.type            = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value         = 1.5;

    osc.connect(env);
    env.connect(master);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.25);
    noise.start(ctx.currentTime);
    noise.stop(ctx.currentTime + 0.22);

    setTimeout(() => ctx.close(), 400);
  } catch (e) { /* 무시 */ }
}

const NORMAL_SPEED  = 6.5;
const SPRINT_SPEED  = 11.5;
const CROUCH_SPEED  = 3.2;
const STAND_HEIGHT  = 1.68;
const CROUCH_HEIGHT = 0.95;
const NORMAL_FOV    = 75;
const ZOOM_FOV      = 30;
const FOV_LERP      = 0.14;
const HEAD_BOB_F    = 8.0;
const HEAD_BOB_A    = 0.028;
const JUMP_SPEED    = 7.0;   // 점프 초기 속도 (m/s)
const GRAVITY       = 18.0;  // 중력 가속도 (m/s²)

export class PlayerController {
  constructor(camera, domElement, renderer) {
    this.camera   = camera;
    this.renderer = renderer;

    this.hp    = 100;
    this.maxHp = 100;
    this.dead  = false;

    // 컨트롤
    this.controls = new PointerLockControls(camera, domElement);

    // 입력 상태
    this._keys    = {};
    this._zooming = false;
    this._targetFOV = NORMAL_FOV;
    this._headBobT  = 0;

    // 달리기/웅크리기
    this.isSprinting = false;
    this.isCrouching = false;

    // 점프 물리
    this._velY      = 0;     // 수직 속도
    this._onGround  = true;  // 바닥 접지 여부

    // 카메라 높이 (Y)
    this.eyeHeight = STAND_HEIGHT;

    this._boundKeyDown = this._onKeyDown.bind(this);
    this._boundKeyUp   = this._onKeyUp.bind(this);
    this._boundScroll  = this._onScroll.bind(this);

    document.addEventListener('keydown', this._boundKeyDown);
    document.addEventListener('keyup',   this._boundKeyUp);
    domElement.addEventListener('wheel',  this._boundScroll, { passive: true });

    // 이벤트 콜백
    this.onReload      = null;  // () => void
    this.onMouseDown   = null;  // () => void
    this.onMouseUp     = null;  // () => void
    this.onLockChange  = null;  // (locked: bool) => void

    domElement.addEventListener('mousedown', (e) => {
      if (!this.controls.isLocked) return;
      if (e.button === 0) this.onMouseDown?.();
      if (e.button === 2) this._toggleZoom();  // 우클릭 = 줌
    });
    domElement.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.onMouseUp?.();
      if (e.button === 2) this._toggleZoom();  // 우클릭 떼면 줌 해제
    });
    domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    this.controls.addEventListener('lock',   () => this.onLockChange?.(true));
    this.controls.addEventListener('unlock', () => this.onLockChange?.(false));
  }

  lock()   { this.controls.lock(); }
  unlock() { this.controls.unlock(); }
  get isLocked() { return this.controls.isLocked; }

  _onKeyDown(e) {
    const k = e.code;
    this._keys[k] = true;

    if (k === 'KeyR') this.onReload?.();
    if (k === 'KeyC') this._setCrouch(!this.isCrouching);
    if (k === 'Space') this._jump();

    // 숫자키 1~9 → 무기 슬롯 전환
    const digit = parseInt(e.key, 10);
    if (digit >= 1 && digit <= 9) {
      this.onWeaponSwitch?.(digit);
    }
  }

  _onKeyUp(e) {
    this._keys[e.code] = false;
    // 달리기 키 떼면 해제
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.isSprinting = false;
    }
  }

  _onScroll(e) {
    // 스크롤은 무기 순환에 쓸 수 있도록 game.js로 위임
    if (!this.controls.isLocked) return;
    this.onScrollSwitch?.(e.deltaY > 0 ? 1 : -1);
  }

  _toggleZoom() {
    this._zooming = !this._zooming;
    this._targetFOV = this._zooming ? ZOOM_FOV : NORMAL_FOV;
  }

  _setCrouch(val) {
    this.isCrouching = val;
    this.eyeHeight = val ? CROUCH_HEIGHT : STAND_HEIGHT;
  }

  _jump() {
    if (!this._onGround) return; // 공중에선 재점프 불가
    if (this.isCrouching) this._setCrouch(false); // 웅크린 상태면 먼저 일어남
    this._velY     = JUMP_SPEED;
    this._onGround = false;
  }

  update(dt, environment) {
    if (!this.controls.isLocked || this.dead) return;

    // 달리기: Shift + W (또는 위 화살표)
    const wPressed = this._keys['KeyW'] || this._keys['ArrowUp'];
    const shift    = this._keys['ShiftLeft'] || this._keys['ShiftRight'];
    this.isSprinting = shift && wPressed && !this.isCrouching;

    // 속도 결정
    let speed = NORMAL_SPEED;
    if (this.isSprinting) speed = SPRINT_SPEED;
    else if (this.isCrouching) speed = CROUCH_SPEED;

    // 이동 방향 (카메라 기준 XZ 평면)
    const dir = new THREE.Vector3();
    const fwd = new THREE.Vector3();
    const rgt = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    fwd.y = 0; fwd.normalize();
    rgt.crossVectors(fwd, new THREE.Vector3(0, 1, 0));

    if (this._keys['KeyW'] || this._keys['ArrowUp'])    dir.addScaledVector(fwd,  1);
    if (this._keys['KeyS'] || this._keys['ArrowDown'])  dir.addScaledVector(fwd, -1);
    if (this._keys['KeyA'] || this._keys['ArrowLeft'])  dir.addScaledVector(rgt, -1);
    if (this._keys['KeyD'] || this._keys['ArrowRight']) dir.addScaledVector(rgt,  1);

    const moving = dir.lengthSq() > 0;
    if (moving) {
      dir.normalize();
      this.camera.position.addScaledVector(dir, speed * dt);

      // 수평 충돌 처리
      const resolved = environment.resolveCollision(this.camera.position, 0.45);
      this.camera.position.x = resolved.x;
      this.camera.position.z = resolved.z;
    }

    // ── 점프 / 중력 물리 (플랫폼 고려) ──
    const floorY  = environment.getFloorHeight
      ? environment.getFloorHeight(this.camera.position.x, this.camera.position.z)
      : 0;
    const eyeOff  = this.isCrouching ? CROUCH_HEIGHT : STAND_HEIGHT;
    const groundY = floorY + eyeOff;

    if (!this._onGround) {
      this._velY -= GRAVITY * dt;
      this.camera.position.y += this._velY * dt;

      // 착지: 현재 지면 이하로 내려가면 착지
      if (this.camera.position.y <= groundY) {
        this.camera.position.y = groundY;
        this._velY     = 0;
        this._onGround = true;
      }
    } else {
      // 계단/경사 오르기: groundY가 높아지면 부드럽게 올라감
      if (groundY > this.camera.position.y) {
        this.camera.position.y = groundY;
      }
      // 플랫폼 가장자리에서 떨어지기: 0.6m 이상 차이날 때만 낙하 시작
      else if (this.camera.position.y > groundY + 0.6) {
        this._onGround = false;
      } else {
        this.camera.position.y = groundY;
      }
    }

    // 헤드밥 (지상에서 이동 중일 때만)
    if (moving && this._onGround) {
      this._headBobT += HEAD_BOB_F * dt;
      this.camera.position.y += Math.sin(this._headBobT) * HEAD_BOB_A;
    }

    // FOV 부드럽게 전환
    this.camera.fov += (this._targetFOV - this.camera.fov) * FOV_LERP;
    this.camera.updateProjectionMatrix();
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    playHurtSound();
    if (this.hp <= 0) this.dead = true;
  }

  heal(amount) { this.hp = Math.min(this.maxHp, this.hp + amount); }

  reset(mapId = 'city') {
    this.hp       = this.maxHp;
    this.dead     = false;
    this.isCrouching = false;
    this.isSprinting = false;
    this._zooming    = false;
    this._targetFOV  = NORMAL_FOV;
    this.eyeHeight   = STAND_HEIGHT;
    this._velY       = 0;
    this._onGround   = true;
    // 맵별 스폰 위치
    const spawnPos = mapId === 'ikea'
      ? { x: 0, z: 60 }   // IKEA 입구 (남쪽 정면)
      : { x: 60, z: 50 };  // 기본 (카페 앞 도로)
    this.camera.position.set(spawnPos.x, STAND_HEIGHT, spawnPos.z);
    this.camera.fov = NORMAL_FOV;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    document.removeEventListener('keydown', this._boundKeyDown);
    document.removeEventListener('keyup',   this._boundKeyUp);
    this.renderer.domElement.removeEventListener('wheel', this._boundScroll);
    this.controls.dispose();
  }
}
