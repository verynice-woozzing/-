/**
 * 감염된 도시 환경 절차 생성
 * 건물(AABB), 도로, 소품(차량, 가로등, 쓰레기통)
 */
import * as THREE from 'three';

const HALF = 80;   // 맵 반폭 (총 160×160)
const BLOCK = 20;  // 도시 블록 간격
const ROAD  = 6;   // 도로 폭 절반

// 미리 생성된 공유 머티리얼
const MAT = {
  road:    new THREE.MeshLambertMaterial({ color: 0x8b5e3c }),
  pavement:new THREE.MeshLambertMaterial({ color: 0x9c6b42 }),
  wall:    [
    new THREE.MeshLambertMaterial({ color: 0xa8adb5 }),
    new THREE.MeshLambertMaterial({ color: 0x9aa0a8 }),
    new THREE.MeshLambertMaterial({ color: 0xb2b8c0 }),
    new THREE.MeshLambertMaterial({ color: 0x9096a0 }),
  ],
  window:    new THREE.MeshBasicMaterial({ color: 0x1a2a1a, transparent: true, opacity: 0.7 }),
  windowLit: new THREE.MeshBasicMaterial({ color: 0xffcc88, transparent: true, opacity: 0.55 }),
  car1:    new THREE.MeshLambertMaterial({ color: 0x1c1c20 }),
  car2:    new THREE.MeshLambertMaterial({ color: 0x1a0a0a }),
  car3:    new THREE.MeshLambertMaterial({ color: 0x0a0a18 }),
  pole:    new THREE.MeshLambertMaterial({ color: 0x555555 }),
  trash:   new THREE.MeshLambertMaterial({ color: 0x334433 }),
  blood:   new THREE.MeshBasicMaterial({ color: 0x550000 }),
};

// 궁궐 전용 머티리얼
const PALACE = {
  stone:   new THREE.MeshLambertMaterial({ color: 0xc8c2b0 }), // 회백색 돌
  stoneD:  new THREE.MeshLambertMaterial({ color: 0xa09a8a }), // 어두운 돌
  column:  new THREE.MeshLambertMaterial({ color: 0xcc2200 }), // 붉은 기둥
  dancheong: new THREE.MeshLambertMaterial({ color: 0x2a5a4a }), // 청록 단청
  dancheongR: new THREE.MeshLambertMaterial({ color: 0x8a2010 }), // 붉은 단청
  tile:    new THREE.MeshLambertMaterial({ color: 0x252820 }), // 검은 기와
  ridge:   new THREE.MeshLambertMaterial({ color: 0x3a3c30 }), // 용마루
  wood:    new THREE.MeshLambertMaterial({ color: 0x3a1a08 }), // 진한 목재
  signBg:  new THREE.MeshLambertMaterial({ color: 0x0e0c08 }), // 현판 배경
  signGold:new THREE.MeshLambertMaterial({ color: 0xd4a200 }), // 현판 금글씨
  arch:    new THREE.MeshLambertMaterial({ color: 0x0a0a0a }), // 홍예문(아치) 내부
  winPanel:new THREE.MeshLambertMaterial({ color: 0x1e3a1e, transparent: true, opacity: 0.75 }), // 창호
  gongpo:  new THREE.MeshLambertMaterial({ color: 0x1a4a2a }), // 공포(초록)
};

function rng(seed) {
  // Simple seeded pseudo-random (lcg)
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

// 궁궐 중앙 예약 구역 (도시 건물이 생성되지 않는 범위)
const PALACE_RESERVE = { minX: -36, maxX: 36, minZ: -32, maxZ: 38 };
// 카페 건물 예약 구역
const CAFE_CX = 55, CAFE_CZ = 70;
const CAFE_RESERVE = { minX: CAFE_CX - 10, maxX: CAFE_CX + 10, minZ: CAFE_CZ - 8, maxZ: CAFE_CZ + 9 };
// 얼티밋 라이플 과녁 골목 예약 구역 (game.js에서 수동으로 벽을 세우는 영역)
// AX=65, ENTRY_Z=-8, BACK_Z=-26, 좌우 벽(WALL_W=3.2) 포함 + 여유
const ALLEY_RESERVE = { minX: 58, maxX: 73, minZ: -30, maxZ: -5 };

export class CityEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.buildingAABBs  = [];  // 수평 충돌 (벽/건물)
    this.platforms      = [];  // 올라갈 수 있는 높은 바닥 { minX, maxX, minZ, maxZ, topY }
    this.palaceSpawnPoints = [];
    this._group = new THREE.Group();
    scene.add(this._group);
  }

  generate(seed = 42, theme = null) {
    if (theme) this._applyTheme(theme);
    const mapId = theme?.id ?? 'city';
    const rand = rng(seed);
    this._buildGround();
    this._buildRoads();

    if (mapId === 'city') this._buildPalace();

    // IKEA 맵은 실내 공간 — 랜덤 도시 건물 생성 스킵
    if (mapId !== 'ikea') {
      // 블록 단위로 건물 배치 (예약 구역 제외)
      for (let bx = -HALF; bx < HALF; bx += BLOCK * 2) {
        for (let bz = -HALF; bz < HALF; bz += BLOCK * 2) {
          const count = 1 + Math.floor(rand() * 3);
          for (let c = 0; c < count; c++) {
            const w  = 4 + rand() * 7;
            const d  = 4 + rand() * 7;
            const h  = 4 + rand() * 14;
            const ox = bx + ROAD + rand() * (BLOCK * 2 - ROAD * 2 - w);
            const oz = bz + ROAD + rand() * (BLOCK * 2 - ROAD * 2 - d);
            const cx2 = ox + w / 2, cz2 = oz + d / 2;
            // 중앙 예약 구역 (모든 맵에서 중앙 랜드마크용 공간 확보)
            if (cx2 > PALACE_RESERVE.minX - 4 && cx2 < PALACE_RESERVE.maxX + 4 &&
                cz2 > PALACE_RESERVE.minZ - 4 && cz2 < PALACE_RESERVE.maxZ + 4) continue;
            if (mapId === 'city') {
              if (cx2 > CAFE_RESERVE.minX && cx2 < CAFE_RESERVE.maxX &&
                  cz2 > CAFE_RESERVE.minZ && cz2 < CAFE_RESERVE.maxZ) continue;
            }
            // 얼티밋 과녁 골목 구역 — 모든 맵에서 footprint 겹침 금지
            if (ox < ALLEY_RESERVE.maxX && ox + w > ALLEY_RESERVE.minX &&
                oz < ALLEY_RESERVE.maxZ && oz + d > ALLEY_RESERVE.minZ) continue;
            this._addBuilding(ox, oz, w, d, h, rand);
          }
        }
      }
    }

    // 과녁 골목은 맵별 빌더보다 먼저 생성 — 오류 격리 (ikea 맵은 스킵)
    if (mapId !== 'ikea') {
      try { this._buildAlley(); } catch(e) { console.error('[Alley]', e); }
    }

    try {
      if (mapId === 'city')         this._buildCafeBuilding(CAFE_CX, CAFE_CZ);
      else if (mapId === 'desert')  this._buildDesertMap(rand);
      else if (mapId === 'nuclear') this._buildNuclearMap(rand);
      else if (mapId === 'hell')    this._buildHellMap(rand);
      else if (mapId === 'ikea')    this._buildIKEAMap(rand);
    } catch(e) { console.error('[MapBuilder]', e); }

    if (mapId !== 'ikea') this._addProps(rand);
    this._addBloodDecals(rand);
  }

  // ═══════════════════════════════════════════════════════════
  //  과녁 골목 — 1.2 m 틈새 막다른 골목 (모든 맵 공통)
  //  AX=65, ENTRY_Z=-8, BACK_Z=-26 (스폰에서 ~62유닛)
  // ═══════════════════════════════════════════════════════════
  _buildAlley() {
    const AX = 65, ENTRY_Z = -8, BACK_Z = -26;
    const GAP = 1.2, WALL_W = 3.2, WALL_H = 10;
    const ALLEY_D = Math.abs(BACK_Z - ENTRY_Z); // 18
    const wallCZ  = (ENTRY_Z + BACK_Z) / 2;     // -17
    const leftCX  = AX - GAP / 2 - WALL_W / 2;  // 62.8
    const rightCX = AX + GAP / 2 + WALL_W / 2;  // 67.2
    const backW   = GAP + WALL_W * 2;            // 7.6
    const TARGET_Y = 1.6;

    const g = this._group;

    // 현재 맵 테마 벽 색 (MAT.wall은 _applyTheme 이후 테마 색으로 변경됨)
    const wallClr = MAT.wall[1].color.getHex();
    const wallMat = new THREE.MeshLambertMaterial({ color: wallClr });
    const darkHex = new THREE.Color(wallClr).multiplyScalar(0.82).getHex();
    const ceilMat = new THREE.MeshLambertMaterial({ color: darkHex });

    const mk = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    };
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

    // 벽 (통과 가능 — AABB 없음, 시각적으로만 존재)
    mk(B(WALL_W, WALL_H, ALLEY_D), wallMat, leftCX,  WALL_H / 2, wallCZ);
    mk(B(WALL_W, WALL_H, ALLEY_D), wallMat, rightCX, WALL_H / 2, wallCZ);
    mk(B(backW,  WALL_H, 1.5),     wallMat, AX,      WALL_H / 2, BACK_Z - 0.75);
    mk(B(GAP,    0.4,    ALLEY_D), ceilMat, AX,      WALL_H + 0.2, wallCZ);
    // ※ buildingAABBs에 등록하지 않으므로 플레이어가 벽을 통과할 수 있음

    // ── "주의!" 표지판 ──────────────────────────────────────────
    // 캔버스 텍스처로 텍스트 그리기
    const signCanvas = document.createElement('canvas');
    signCanvas.width  = 256;
    signCanvas.height = 160;
    const sc2 = signCanvas.getContext('2d');
    // 배경 (노란색)
    sc2.fillStyle = '#ffdd00';
    sc2.fillRect(0, 0, 256, 160);
    // 빨간 테두리
    sc2.strokeStyle = '#cc0000';
    sc2.lineWidth   = 10;
    sc2.strokeRect(5, 5, 246, 150);
    // "주의!" 텍스트
    sc2.fillStyle    = '#cc0000';
    sc2.font         = 'bold 80px sans-serif';
    sc2.textAlign    = 'center';
    sc2.textBaseline = 'middle';
    sc2.fillText('주의!', 128, 80);

    const signTex = new THREE.CanvasTexture(signCanvas);
    const signPlaneMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), signPlaneMat);
    signMesh.position.set(AX, 2.5, ENTRY_Z + 1.0); // 입구 바로 앞
    g.add(signMesh);

    // 표지판 기둥 (좌우)
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x888888 });
    mk(new THREE.CylinderGeometry(0.06, 0.06, 3.5, 8), poleMat, AX - 1.0, 1.75, ENTRY_Z + 1.0);
    mk(new THREE.CylinderGeometry(0.06, 0.06, 3.5, 8), poleMat, AX + 1.0, 1.75, ENTRY_Z + 1.0);
    // 기둥 가로대
    mk(B(2.2, 0.08, 0.08), poleMat, AX, 3.3, ENTRY_Z + 1.0);
    mk(B(2.2, 0.08, 0.08), poleMat, AX, 1.65, ENTRY_Z + 1.0);

    // 낡은 과녁 (뒷벽 안쪽)
    const targetGroup = new THREE.Group();
    targetGroup.position.set(AX, 0, BACK_Z);
    const redMat   = new THREE.MeshBasicMaterial({ color: 0x7a1008 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xb8b8b8 });
    const goldMat  = new THREE.MeshBasicMaterial({ color: 0x886a08 });
    const blackMat = new THREE.MeshBasicMaterial({ color: 0x101010 });
    for (const { r, mat, z } of [
      { r: 0.42, mat: redMat,   z: 0.02 },
      { r: 0.30, mat: whiteMat, z: 0.03 },
      { r: 0.18, mat: redMat,   z: 0.04 },
      { r: 0.08, mat: goldMat,  z: 0.05 },
    ]) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), mat);
      m.position.set(0, TARGET_Y, z);
      targetGroup.add(m);
    }
    const border = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 6, 20), blackMat);
    border.position.set(0, TARGET_Y, 0.01);
    targetGroup.add(border);
    g.add(targetGroup);

    // ── 짱구 좀비 모형 (통과 가능 — 충돌 없음) ────────────────────
    const zSkin  = new THREE.MeshLambertMaterial({ color: 0x8fa828 });
    const zShirt = new THREE.MeshLambertMaterial({ color: 0x8b1111 });
    const zPants = new THREE.MeshLambertMaterial({ color: 0xa0a09a });
    const zHair  = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
    const zEye   = new THREE.MeshBasicMaterial ({ color: 0xff2200 });
    const zNose  = new THREE.MeshLambertMaterial({ color: 0x7a8a1a });
    const zMouth = new THREE.MeshLambertMaterial({ color: 0x2a0000 });
    const zTeeth = new THREE.MeshLambertMaterial({ color: 0xddddcc });
    const zCheek = new THREE.MeshBasicMaterial ({ color: 0xaa3322, transparent: true, opacity: 0.55 });

    const zombie = new THREE.Group();
    const s = 1.0;
    const zadd = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      zombie.add(m);
    };

    // 머리
    const zHead = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), zSkin);
    zHead.scale.set(1, 1.05, 0.96);
    zHead.position.set(0, 1.65, 0);
    zombie.add(zHead);
    // 머리카락 스파이크
    [[-0.06, 0.03], [0.07, -0.01]].forEach(([hx, hz]) => {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.06), zHair);
      sp.position.set(hx, 2.07, hz);
      sp.rotation.z = hx < 0 ? -0.25 : 0.15;
      zombie.add(sp);
    });
    // 이마 앞 머리
    zadd(new THREE.BoxGeometry(0.18, 0.07, 0.06), zHair, -0.04, 1.99, 0.35, -0.3);
    // 눈
    [-0.13, 0.13].forEach(ox => zadd(new THREE.SphereGeometry(0.032, 5, 5), zEye, ox, 1.68, 0.35));
    // 코
    zadd(new THREE.SphereGeometry(0.040, 6, 5), zNose, 0, 1.60, 0.38);
    // 입
    zadd(new THREE.BoxGeometry(0.22, 0.07, 0.04), zMouth, 0, 1.52, 0.36);
    // 치아
    [-0.05, 0.05].forEach(tx => zadd(new THREE.BoxGeometry(0.06, 0.04, 0.03), zTeeth, tx, 1.535, 0.38));
    // 볼
    [-0.30, 0.30].forEach(cx => zadd(new THREE.BoxGeometry(0.10, 0.07, 0.01), zCheek, cx, 1.60, 0.38));
    // 몸통
    zadd(new THREE.BoxGeometry(0.62, 0.52, 0.34), zShirt, 0, 1.08, 0);
    // 배
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 6), zShirt);
    belly.scale.set(1.1, 0.85, 0.8);
    belly.position.set(0, 0.98, 0.14);
    zombie.add(belly);
    // 팔 (앞으로 뻗음)
    [-0.38, 0.38].forEach((ox, i) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.18), zSkin);
      arm.position.set(ox, 1.10, 0.16);
      arm.rotation.x = -0.65;
      arm.rotation.z = i === 0 ? 0.18 : -0.18;
      zombie.add(arm);
    });
    // 다리
    [-0.16, 0.16].forEach(ox => zadd(new THREE.BoxGeometry(0.26, 0.42, 0.26), zPants, ox, 0.58, 0));

    // 과녁 바로 앞에 배치, 입구 쪽을 바라봄(+z 방향)
    zombie.position.set(AX, 0, BACK_Z + 1.2);
    zombie.rotation.y = Math.PI; // 골목 입구 방향 바라보기
    g.add(zombie);

    // 히트박스 (레이캐스팅용 — scene에 직접 추가)
    const hitMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 12),
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    hitMesh.position.set(AX, TARGET_Y, BACK_Z + 0.05);
    hitMesh._isUltimateTarget = true;
    this.scene.add(hitMesh);
    this.ultimateTargetHitMesh = hitMesh; // game.js에서 참조
  }

  // ═══════════════════════════════════════════════════════════
  //  맵 테마 적용 (바닥·건물 색상 교체)
  // ═══════════════════════════════════════════════════════════
  _applyTheme(theme) {
    if (theme.ground) MAT.road.color.setHex(theme.ground);
    if (theme.wall && theme.wall.length === 4) {
      theme.wall.forEach((c, i) => MAT.wall[i].color.setHex(c));
    }
  }

  // ═══════════════════════════════════════════════════════════
  //  사막 폐허 맵 — 피라미드 + 마인크래프트풍 사막 마을 + 시장
  // ═══════════════════════════════════════════════════════════
  _buildDesertMap(rand) {
    const g = this._group;
    const sand  = new THREE.MeshLambertMaterial({ color: 0xd4b483 });
    const sandD = new THREE.MeshLambertMaterial({ color: 0xb8905a });
    const sandW = new THREE.MeshLambertMaterial({ color: 0xe8d0a0 });
    const wood  = new THREE.MeshLambertMaterial({ color: 0x7a5030 });
    const fabrics = [
      new THREE.MeshLambertMaterial({ color: 0xcc3322 }),
      new THREE.MeshLambertMaterial({ color: 0x2255bb }),
      new THREE.MeshLambertMaterial({ color: 0xcc8800 }),
      new THREE.MeshLambertMaterial({ color: 0x338844 }),
      new THREE.MeshLambertMaterial({ color: 0x883399 }),
    ];
    const add = (geo, mat, x, y, z, rx=0, ry=0, rz=0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
      m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
    };
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

    // ── 피라미드 (중앙) ──
    const PX = 0, PZ = 3;
    const tiers = [22,17,12,8,4];
    let py = 0;
    for (const s of tiers) {
      const mat = s % 2 === 0 ? sand : sandD;
      add(B(s, 2.6, s), mat, PX, py + 1.3, PZ);
      py += 2.6;
    }
    // 피라미드 진입로
    add(B(3, 0.2, 6), sandW, PX, 0.1, PZ + 14);
    this.buildingAABBs.push({ minX: PX-11, maxX: PX+11, minZ: PZ-11, maxZ: PZ+11 });
    this.palaceSpawnPoints.push({ x: PX+14, z: PZ+14 }, { x: PX-14, z: PZ-14 });

    // ── 사막 마을 (좌측) ──
    const village = [
      { x:-52, z:-48, w:7,  d:6,  h:4.5 },
      { x:-42, z:-38, w:5,  d:5,  h:6   },
      { x:-62, z:-28, w:9,  d:7,  h:3.5 },
      { x:-48, z:-18, w:6,  d:5,  h:5.5 },
      { x:-38, z:-56, w:8,  d:6,  h:4   },
      { x:-58, z:-60, w:5,  d:4,  h:3   },
      { x:-68, z:-42, w:7,  d:6,  h:5   },
      { x:-55, z:-10, w:6,  d:5,  h:4.5 },
    ];
    for (const b of village) {
      const m = rand() > 0.5 ? sand : sandD;
      // 본체
      add(B(b.w, b.h, b.d), m, b.x, b.h/2, b.z);
      // 마인크래프트풍 평지붕 난간
      add(B(b.w+0.5, 0.5, 0.3), sandW, b.x, b.h+0.25, b.z-b.d/2);
      add(B(b.w+0.5, 0.5, 0.3), sandW, b.x, b.h+0.25, b.z+b.d/2);
      add(B(0.3, 0.5, b.d),     sandW, b.x-b.w/2, b.h+0.25, b.z);
      add(B(0.3, 0.5, b.d),     sandW, b.x+b.w/2, b.h+0.25, b.z);
      // 계단식 입구 (마인크래프트 느낌)
      add(B(1.5, 0.3, 0.5), sandD, b.x, 0.15, b.z+b.d/2+0.25);
      add(B(1.5, 0.3, 0.5), sandD, b.x, 0.45, b.z+b.d/2+0.75);
      // 작은 창문
      const wMat = new THREE.MeshBasicMaterial({ color:0x1a2a40, transparent:true, opacity:0.7 });
      add(B(1.0, 0.8, 0.1), wMat, b.x+(rand()-0.5)*b.w*0.4, b.h*0.55, b.z+b.d/2+0.05);
      // 선인장
      if (rand() > 0.5) {
        const ch = 1.2+rand()*0.8;
        const cactus = new THREE.MeshLambertMaterial({ color:0x3a7a20 });
        add(B(0.4, ch, 0.4), cactus, b.x+b.w/2+1.2, ch/2, b.z+0.5);
      }
      this.buildingAABBs.push({ minX:b.x-b.w/2-0.2, maxX:b.x+b.w/2+0.2, minZ:b.z-b.d/2-0.2, maxZ:b.z+b.d/2+0.2 });
      this.palaceSpawnPoints.push({ x:b.x+5, z:b.z+5 });
    }

    // ── 우물 ──
    add(B(2.5, 0.4, 2.5), sandD, -50, 0.2, -34);
    add(B(2.5, 0.4, 0.3), sandD, -50, 1.0, -34-1.1);
    add(B(2.5, 0.4, 0.3), sandD, -50, 1.0, -34+1.1);
    add(B(0.12, 1.8, 0.12), wood, -50-1.0, 1.3, -34-1.0);
    add(B(0.12, 1.8, 0.12), wood, -50+1.0, 1.3, -34-1.0);
    add(B(2.2, 0.12, 0.12), wood, -50, 2.1, -34-1.0);

    // ── 시장 (우측) ──
    const MX = 30, MZ = -30;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const sx = MX + col * 8, sz = MZ + row * 9;
        const fab = fabrics[Math.floor(rand() * fabrics.length)];
        // 나무 기둥 4개
        [[-2.3,-1.3],[2.3,-1.3],[-2.3,1.3],[2.3,1.3]].forEach(([dx,dz]) =>
          add(B(0.14, 2.8, 0.14), wood, sx+dx, 1.4, sz+dz));
        // 캐노피 (앞으로 약간 기울어짐)
        const can = new THREE.Mesh(B(5.2, 0.08, 3.0), fab);
        can.position.set(sx, 2.7, sz); can.rotation.x = 0.18; g.add(can);
        // 진열대
        add(B(4.2, 0.12, 2.0), wood, sx, 0.96, sz);
        add(B(4.3, 0.06, 2.1), sandW, sx, 1.03, sz);
        // 진열 상품 (항아리/박스)
        for (let gi=0; gi<4; gi++) {
          const s = 0.18+rand()*0.28;
          add(B(s,s*1.2,s), rand()>0.5?sand:sandD, sx+(rand()-0.5)*3.0, 1.12, sz+(rand()-0.5)*1.2);
        }
      }
    }
    this.palaceSpawnPoints.push({ x:MX+10, z:MZ }, { x:MX, z:MZ+12 });
  }

  // ═══════════════════════════════════════════════════════════
  //  핵 겨울 맵 — 무너진 건물 + 벙커 + 찢어진 파란 국기
  // ═══════════════════════════════════════════════════════════
  _buildNuclearMap(rand) {
    const g = this._group;
    const concrete = new THREE.MeshLambertMaterial({ color:0x707870 });
    const darkCon  = new THREE.MeshLambertMaterial({ color:0x505250 });
    const metal    = new THREE.MeshLambertMaterial({ color:0x3a4038 });
    const snow     = new THREE.MeshLambertMaterial({ color:0xd8e8d0 });
    const sandbag  = new THREE.MeshLambertMaterial({ color:0x6a5a3a });
    const blue1    = new THREE.MeshLambertMaterial({ color:0x1a4a9a });
    const blue2    = new THREE.MeshLambertMaterial({ color:0x2060c0 });
    const rust     = new THREE.MeshLambertMaterial({ color:0x6a4830 });
    const add = (geo, mat, x, y, z, rx=0, ry=0, rz=0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
      m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
    };
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

    // ── 찢어진 파란 국기 ──
    const FX=-18, FZ=8;
    add(B(0.18, 14, 0.18), metal, FX, 7, FZ);
    // 국기 조각 3개 (찢어진 느낌)
    add(B(4.0, 0.09, 2.2), blue1, FX+2.2, 13.0, FZ,  0.0, 0.0,-0.18);
    add(B(2.6, 0.09, 1.8), blue2, FX+4.2, 12.2, FZ+0.3, 0.0, 0.3,-0.30);
    add(B(1.8, 0.09, 1.4), blue1, FX+3.0, 11.4, FZ-0.2, 0.0,-0.2, 0.12);
    // 유엔 마크 느낌 (흰 원)
    const circle = new THREE.Mesh(
      new THREE.CircleGeometry(0.8, 12),
      new THREE.MeshBasicMaterial({ color:0xffffff, side:THREE.DoubleSide })
    );
    circle.position.set(FX+1.8, 13.0, FZ+0.06); circle.rotation.y = Math.PI/2; g.add(circle);
    // 로프
    add(B(0.04, 0.04, 0.04), metal, FX, 13.5, FZ);
    this.palaceSpawnPoints.push({ x:FX-6, z:FZ });

    // ── 지하 벙커 입구 ──
    const BX=12, BZ=15;
    add(B(10, 0.4, 10), concrete, BX, 0.2, BZ);          // 콘크리트 패드
    add(B(0.5, 0.8, 10), darkCon, BX-5, 0.8, BZ);        // 좌측 벽
    add(B(0.5, 0.8, 10), darkCon, BX+5, 0.8, BZ);        // 우측 벽
    add(B(10, 0.8, 0.5), darkCon, BX, 0.8, BZ-5);        // 뒷벽
    add(B(4, 0.2, 4), darkCon, BX, 0.5, BZ);             // 해치 프레임
    // 열린 해치 문
    const hatch = new THREE.Mesh(B(3.6, 0.18, 3.6), metal);
    hatch.position.set(BX, 0.6, BZ-1.2); hatch.rotation.x = -Math.PI*0.38; g.add(hatch);
    // 계단
    for (let i=0; i<5; i++) add(B(3.0, 0.3, 0.6), darkCon, BX, 0.35-i*0.22, BZ+0.8+i*0.6);
    // 모래주머니
    for (let i=0; i<10; i++) {
      const ang = (i/10)*Math.PI*2, r=5.5;
      add(B(1.0+rand()*0.4, 0.5, 0.55+rand()*0.2), sandbag,
        BX+Math.cos(ang)*r, 0.25, BZ+Math.sin(ang)*r, 0, ang);
    }
    // 눈
    add(B(10, 0.1, 10), snow, BX, 0.42, BZ);
    this.buildingAABBs.push({ minX:BX-5, maxX:BX+5, minZ:BZ-5, maxZ:BZ+5 });
    this.palaceSpawnPoints.push({ x:BX+8, z:BZ }, { x:BX, z:BZ-8 });

    // ── 무너진 건물 ──
    const ruins = [
      { x:-32, z:18,  w:9,  d:6,  h:6,  rx: 0.22, rz: 0.14 },
      { x: 32, z:-22, w:11, d:7,  h:7,  rx:-0.10, rz: 0.28 },
      { x:-22, z:-32, w:7,  d:5,  h:5,  rx: 0.06, rz:-0.22 },
      { x: 42, z: 32, w:10, d:7,  h:8,  rx: 0.18, rz: 0.10 },
      { x:-52, z:12,  w:8,  d:7,  h:6,  rx: 0.15, rz:-0.24 },
      { x: 55, z:-45, w:7,  d:6,  h:9,  rx:-0.08, rz: 0.18 },
    ];
    for (const b of ruins) {
      const mat = rand()>0.5 ? concrete : darkCon;
      // 기울어진 건물 본체
      const m = new THREE.Mesh(B(b.w, b.h, b.d), mat);
      m.position.set(b.x, b.h*0.3, b.z); m.rotation.set(b.rx, rand()*0.5, b.rz);
      m.castShadow=true; m.receiveShadow=true; g.add(m);
      // 눈 덮임
      const snowM = new THREE.Mesh(B(b.w+0.3, 0.18, b.d+0.3), snow);
      snowM.position.set(b.x, b.h*0.55+0.09, b.z); snowM.rotation.set(b.rx*0.5, 0, b.rz*0.5); g.add(snowM);
      // 잔해
      for (let r=0; r<5; r++) {
        const rs=0.3+rand()*0.9;
        add(B(rs, rs*0.5, rs), rand()>0.5?darkCon:rust,
          b.x+(rand()-0.5)*(b.w+3), rs*0.25, b.z+(rand()-0.5)*(b.d+3));
      }
      // 눈 잔해
      for (let r=0; r<3; r++) {
        const rs=0.4+rand()*0.6;
        add(B(rs, rs*0.3, rs), snow, b.x+(rand()-0.5)*(b.w+2), rs*0.15, b.z+(rand()-0.5)*(b.d+2));
      }
      this.buildingAABBs.push({ minX:b.x-b.w/2-0.6, maxX:b.x+b.w/2+0.6, minZ:b.z-b.d/2-0.6, maxZ:b.z+b.d/2+0.6 });
      this.palaceSpawnPoints.push({ x:b.x+5, z:b.z });
    }
  }

  // ═══════════════════════════════════════════════════════════
  //  지옥문 맵 — 네더 포탈 + 불타는 숲 + 폐허 도시
  // ═══════════════════════════════════════════════════════════
  _buildHellMap(rand) {
    const g = this._group;
    const obsidian = new THREE.MeshLambertMaterial({ color:0x14081e });
    const portalMat= new THREE.MeshBasicMaterial({ color:0x8820cc, transparent:true, opacity:0.80, side:THREE.DoubleSide });
    const portalGlowM=new THREE.MeshBasicMaterial({ color:0xbb66ff, transparent:true, opacity:0.22, side:THREE.DoubleSide });
    const charcoal = new THREE.MeshLambertMaterial({ color:0x1a1010 });
    const ember    = new THREE.MeshBasicMaterial({ color:0xff4400, transparent:true, opacity:0.65 });
    const lava     = new THREE.MeshBasicMaterial({ color:0xff6000, transparent:true, opacity:0.85 });
    const darkRed  = new THREE.MeshLambertMaterial({ color:0x5a1010 });
    const darkRust = new THREE.MeshLambertMaterial({ color:0x6a2010 });
    const ashGray  = new THREE.MeshLambertMaterial({ color:0x2a2020 });
    const add = (geo, mat, x, y, z, rx=0, ry=0, rz=0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
      m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
    };
    const B = (w,h,d) => new THREE.BoxGeometry(w,h,d);
    const C = (r,h,s=8) => new THREE.CylinderGeometry(r*0.85, r, h, s);

    // ── 활성화된 루인드 네더 포탈 (중앙) ──
    const NX=0, NZ=3;
    const PW=16, PH=20;  // 내부 폭·높이
    const BS=2.4;         // 블록 크기

    // 머티리얼 추가 정의
    const crying  = new THREE.MeshBasicMaterial({ color:0x5500bb }); // 크라잉 옵시디언 (더 자주색)
    const cryGlow = new THREE.MeshBasicMaterial({ color:0x9933ff, transparent:true, opacity:0.55 });
    const netherrack = new THREE.MeshLambertMaterial({ color:0x6a1a0a });
    const magma   = new THREE.MeshBasicMaterial({ color:0xff5500, transparent:true, opacity:0.7 });
    const gold    = new THREE.MeshLambertMaterial({ color:0xd4a000 });

    // 부서진 프레임 정의: 1=일반 옵시디언, 2=크라잉 옵시디언, 0=빠진 블록(공백)
    // 좌기둥 (아래→위, 10블록)
    const leftCol  = [1,2,1,0,1,2,1,1,0,1];
    // 우기둥
    const rightCol = [1,1,0,1,2,1,0,1,2,1];
    // 하단 가로 (좌→우, 9블록)
    const bottomRow= [1,0,1,1,2,1,1,0,1];
    // 상단 가로
    const topRow   = [0,1,2,1,0,2,1,1,0];

    const colH = leftCol.length;
    const rowW = bottomRow.length;

    for (let i=0; i<colH; i++) {
      // 좌기둥
      if (leftCol[i] !== 0) {
        const mat = leftCol[i]===2 ? crying : obsidian;
        const m = new THREE.Mesh(B(BS,BS,BS), mat);
        m.position.set(NX-PW/2-BS/2, BS/2+i*BS, NZ);
        if (leftCol[i]===2) { // 크라잉: 약간 틀어짐
          m.rotation.set((rand()-0.5)*0.12,(rand()-0.5)*0.1,(rand()-0.5)*0.1);
          m.position.x += (rand()-0.5)*0.3;
        }
        g.add(m);
        if (leftCol[i]===2) { // 크라잉 글로우
          const gl = new THREE.Mesh(B(BS+0.3,BS+0.3,BS+0.3), cryGlow);
          gl.position.copy(m.position); g.add(gl);
        }
      }
      // 우기둥
      if (rightCol[i] !== 0) {
        const mat = rightCol[i]===2 ? crying : obsidian;
        const m = new THREE.Mesh(B(BS,BS,BS), mat);
        m.position.set(NX+PW/2+BS/2, BS/2+i*BS, NZ);
        if (rightCol[i]===2) {
          m.rotation.set((rand()-0.5)*0.12,(rand()-0.5)*0.1,(rand()-0.5)*0.1);
          m.position.x += (rand()-0.5)*0.3;
        }
        g.add(m);
        if (rightCol[i]===2) {
          const gl = new THREE.Mesh(B(BS+0.3,BS+0.3,BS+0.3), cryGlow);
          gl.position.copy(m.position); g.add(gl);
        }
      }
    }
    for (let i=0; i<rowW; i++) {
      const bx = NX - PW/2 + BS/2 + i*(PW/(rowW-1));
      // 하단
      if (bottomRow[i] !== 0) {
        const mat = bottomRow[i]===2 ? crying : obsidian;
        const m = new THREE.Mesh(B(BS,BS,BS), mat);
        m.position.set(bx, BS/2, NZ);
        if (bottomRow[i]===2) m.rotation.set((rand()-0.5)*0.15,0,(rand()-0.5)*0.15);
        g.add(m);
      }
      // 상단
      if (topRow[i] !== 0) {
        const mat = topRow[i]===2 ? crying : obsidian;
        const m = new THREE.Mesh(B(BS,BS,BS), mat);
        m.position.set(bx, BS/2 + colH*BS, NZ);
        if (topRow[i]===2) m.rotation.set((rand()-0.5)*0.15,0,(rand()-0.5)*0.15);
        g.add(m);
        if (topRow[i]===2) {
          const gl = new THREE.Mesh(B(BS+0.3,BS+0.3,BS+0.3), cryGlow);
          gl.position.copy(m.position); g.add(gl);
        }
      }
    }

    // 땅에 떨어진 파편 블록들
    const debrisPos = [[-PW/2-3,0.6,-2],[-PW/2-4,0.4,2],[PW/2+2,0.5,-3],[PW/2+4,0.4,1],
                       [-PW/2+2,0.4,6],[PW/2-3,0.5,-5],[-2,0.4,6],[3,0.5,-6]];
    for (const [dx,dy,dz] of debrisPos) {
      const mat = rand()>0.4 ? obsidian : crying;
      const s = BS*(0.4+rand()*0.5);
      add(B(s,s,s), mat, NX+dx, dy, NZ+dz, (rand()-0.5)*0.8,(rand()-0.5)*0.8,(rand()-0.5)*0.8);
    }

    // 포탈 내부 (활성화된 보라색) — 약간 찢어진 느낌으로 2장 겹침
    const portalH = colH * BS - BS;
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(PW, portalH), portalMat);
    portal.position.set(NX, portalH/2+BS, NZ); g.add(portal);
    // 글로우 (앞·뒤)
    const gGeo = new THREE.PlaneGeometry(PW+2, portalH+2);
    const glow1 = new THREE.Mesh(gGeo, portalGlowM);
    glow1.position.set(NX, portalH/2+BS, NZ+0.1); g.add(glow1);
    const glow2 = new THREE.Mesh(gGeo, portalGlowM);
    glow2.position.set(NX, portalH/2+BS, NZ-0.1); glow2.rotation.y=Math.PI; g.add(glow2);
    // 외부 글로우 (더 넓고 흐릿)
    const outerGlowM = new THREE.MeshBasicMaterial({ color:0x6600cc, transparent:true, opacity:0.10, side:THREE.DoubleSide });
    const outerGlow = new THREE.Mesh(new THREE.PlaneGeometry(PW+5, portalH+5), outerGlowM);
    outerGlow.position.set(NX, portalH/2+BS, NZ+0.15); g.add(outerGlow);

    // 네더랙 기단 (포탈 바닥)
    add(B(PW+BS*2+2, 1.0, 3.5), netherrack, NX, 0.5, NZ);
    // 마그마 블록 (기단 위)
    for (let i=0; i<6; i++) {
      add(B(BS*0.9, 0.3, BS*0.9), magma, NX-PW/2+i*(PW/5), 1.05, NZ);
    }
    // 금 블록 장식
    const goldPos=[[-PW/2-BS,1.0,-4],[PW/2+BS,1.0,4],[-PW/2-BS*0.5,colH*BS*0.3,-3.5],[PW/2+BS*0.5,colH*BS*0.4,3]];
    for (const [gx,gy,gz] of goldPos) {
      add(B(BS*0.8,BS*0.8,BS*0.8), gold, NX+gx, gy, NZ+gz, (rand()-0.5)*0.2,0,(rand()-0.5)*0.2);
    }

    // 용암 균열 (더 넓고 많이)
    for (let i=0; i<18; i++) {
      const ang=(i/18)*Math.PI*2, r=11+rand()*7;
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.4+rand()*1.2, 2.5+rand()*2.5), lava);
      crack.position.set(NX+Math.cos(ang)*r, 0.02, NZ+Math.sin(ang)*r);
      crack.rotation.x=-Math.PI/2; crack.rotation.z=ang; g.add(crack);
    }
    // 용암 웅덩이 (큰 것 3개)
    const lavaPool = new THREE.MeshBasicMaterial({ color:0xff4400, transparent:true, opacity:0.92 });
    for (const [lx,lz,lr] of [[-12,-8,3.5],[14,6,2.8],[-5,12,2.2]]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(lr, 12), lavaPool);
      pool.position.set(NX+lx, 0.03, NZ+lz); pool.rotation.x=-Math.PI/2; g.add(pool);
      add(B(lr*2,0.4,lr*2), netherrack, NX+lx, -0.2, NZ+lz);
    }

    this.buildingAABBs.push({ minX:NX-PW/2-BS*2, maxX:NX+PW/2+BS*2, minZ:NZ-1.5, maxZ:NZ+1.5 });
    this.palaceSpawnPoints.push({ x:NX+12, z:NZ+12 }, { x:NX-12, z:NZ-12 });

    // ── 불타는 숲 (좌측) ──
    for (let i=0; i<22; i++) {
      const tx=-30-rand()*38, tz=-38+rand()*76;
      const th=3.5+rand()*6, tr=0.25+rand()*0.25;
      // 탄 나무 기둥
      const m = new THREE.Mesh(C(tr, th), charcoal);
      m.position.set(tx, th/2, tz); m.rotation.z=(rand()-0.5)*0.28; g.add(m);
      // 불꽃 (상단)
      if (rand()>0.35) add(new THREE.SphereGeometry(tr*2.8,6,6), ember, tx, th+0.6, tz);
      // 불꽃 (중간)
      if (rand()>0.6) add(new THREE.SphereGeometry(tr*1.8,5,5), ember, tx+(rand()-0.5)*tr*3, th*0.55, tz+(rand()-0.5)*tr*3);
      // 탄 가지
      if (rand()>0.5) {
        add(C(tr*0.4, th*0.35), charcoal,
          tx+(rand()-0.5)*tr*5, th*0.45, tz, 0, 0, (rand()-0.5)*1.2);
      }
    }
    // 쓰러진 나무
    for (let i=0; i<6; i++) {
      const tx=-35-rand()*25, tz=-30+rand()*60, tl=3+rand()*5;
      add(C(0.22, tl), charcoal, tx, 0.22, tz, Math.PI/2, rand()*Math.PI);
    }
    this.palaceSpawnPoints.push({ x:-42, z:0 }, { x:-50, z:-22 }, { x:-45, z:26 });

    // ── 폐허가 된 도시 (우측) ──
    const ruins = [
      { x:40,  z:-32, w:10, d:8,  h:9  },
      { x:58,  z:-16, w:8,  d:7,  h:13 },
      { x:46,  z:10,  w:11, d:9,  h:7  },
      { x:62,  z:26,  w:9,  d:8,  h:10 },
      { x:36,  z:44,  w:12, d:9,  h:8  },
      { x:22,  z:-44, w:9,  d:8,  h:11 },
      { x:70,  z:0,   w:8,  d:7,  h:6  },
    ];
    for (const b of ruins) {
      const mat = rand()>0.5 ? darkRed : darkRust;
      const lowerH = b.h * 0.45;
      // 하단 (온전한 부분)
      add(B(b.w, lowerH, b.d), mat, b.x, lowerH/2, b.z);
      // 상단 부서진 부분
      if (rand()>0.25) {
        const uw=b.w*(0.3+rand()*0.5), uh=b.h*(0.25+rand()*0.3);
        add(B(uw, uh, b.d*0.8), mat, b.x-b.w*0.15, lowerH+uh/2, b.z);
      }
      // 기울어진 벽 조각
      const wallPiece = new THREE.Mesh(B(b.w*0.55, b.h*0.55, 0.5), mat);
      wallPiece.position.set(b.x+b.w*0.2, b.h*0.32, b.z+b.d/2);
      wallPiece.rotation.z=(rand()-0.5)*0.7; g.add(wallPiece);
      // 불길
      add(new THREE.SphereGeometry(0.9+rand()*0.6,6,6), ember, b.x, lowerH+0.5, b.z);
      if (rand()>0.5) add(new THREE.SphereGeometry(0.6,5,5), ember, b.x+b.w*0.3, lowerH+0.3, b.z+b.d*0.3);
      // 잔해 블록
      for (let r=0; r<6; r++) {
        const rs=0.3+rand()*0.8;
        add(B(rs, rs*0.5, rs), rand()>0.5?ashGray:darkRust,
          b.x+(rand()-0.5)*(b.w+4), rs*0.25, b.z+(rand()-0.5)*(b.d+4));
      }
      this.buildingAABBs.push({ minX:b.x-b.w/2-0.4, maxX:b.x+b.w/2+0.4, minZ:b.z-b.d/2-0.4, maxZ:b.z+b.d/2+0.4 });
      this.palaceSpawnPoints.push({ x:b.x, z:b.z+b.d });
    }
  }

  // ═══════════════════════════════════════════════════════════
  //  IKEA 초대형 가구점 맵 (실제 매장 참조 리빌드)
  //  격자 천장 · 구조 기둥 · 오피스존 · 거실·침실·주방
  //  어린이존 · 식당가 · 마켓플레이스 · 창고존
  // ═══════════════════════════════════════════════════════════
  _buildIKEAMap(rand) {
    const g = this._group;

    // ── 머티리얼 팔레트 ────────────────────────────────────────
    const M = {
      ikeaBlue:  new THREE.MeshLambertMaterial({ color: 0x004f93 }),
      ikeaYellow:new THREE.MeshBasicMaterial({ color: 0xffcc00 }),
      ikeaRed:   new THREE.MeshLambertMaterial({ color: 0xcc1122 }),
      white:     new THREE.MeshLambertMaterial({ color: 0xf8f8f6 }),
      offWhite:  new THREE.MeshLambertMaterial({ color: 0xeeeae4 }),
      lightGray: new THREE.MeshLambertMaterial({ color: 0xd8d8d8 }),
      midGray:   new THREE.MeshLambertMaterial({ color: 0xaaaaaa }),
      darkGray:  new THREE.MeshLambertMaterial({ color: 0x444444 }),
      black:     new THREE.MeshLambertMaterial({ color: 0x1a1a1a }),
      concrete:  new THREE.MeshLambertMaterial({ color: 0x9a9a9a }),
      wood:      new THREE.MeshLambertMaterial({ color: 0xc8922a }),
      woodDark:  new THREE.MeshLambertMaterial({ color: 0x7a4e22 }),
      woodLight: new THREE.MeshLambertMaterial({ color: 0xe8c88a }),
      metalShelf:new THREE.MeshLambertMaterial({ color: 0xb0b8c0 }),
      ceiling:   new THREE.MeshLambertMaterial({ color: 0x383838 }),
      ceilPanel: new THREE.MeshBasicMaterial({ color: 0xf0f4f8 }),
      glass:     new THREE.MeshBasicMaterial({ color: 0xaaccee, transparent:true, opacity:0.3 }),
      // 의자 색상
      chairRed:  new THREE.MeshLambertMaterial({ color: 0xcc2222 }),
      chairBlue: new THREE.MeshLambertMaterial({ color: 0x2255cc }),
      chairYellow:new THREE.MeshLambertMaterial({ color: 0xddaa00 }),
      chairGreen:new THREE.MeshLambertMaterial({ color: 0x228844 }),
      chairBlack:new THREE.MeshLambertMaterial({ color: 0x222222 }),
      chairOrange:new THREE.MeshLambertMaterial({ color: 0xdd6600 }),
      fabricBlue:new THREE.MeshLambertMaterial({ color: 0x5588cc }),
      fabricGray:new THREE.MeshLambertMaterial({ color: 0x8899aa }),
      // 바닥
      floorMain: new THREE.MeshLambertMaterial({ color: 0xd0cfc8 }),
      floorRest: new THREE.MeshLambertMaterial({ color: 0xe8e0d0 }),
      floorWH:   new THREE.MeshLambertMaterial({ color: 0xb0b0a8 }),
    };

    const B   = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const Cy  = (r, h) => new THREE.CylinderGeometry(r, r, h, 12);
    const mk  = (geo, mat, x, y, z, ry = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (ry) m.rotation.y = ry;
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    // 충돌 AABB 등록 헬퍼
    const col = (cx, cz, w, d, pad = 0.18) => {
      this.buildingAABBs.push({
        minX: cx - w/2 - pad, maxX: cx + w/2 + pad,
        minZ: cz - d/2 - pad, maxZ: cz + d/2 + pad,
      });
    };
    // 의자 생성 헬퍼 (x,z = 중심, mat = 의자 색, ry = 회전)
    const mkChair = (x, z, mat, ry = 0) => {
      const grp = new THREE.Group();
      // 시트
      const seat = new THREE.Mesh(B(0.55, 0.07, 0.55), mat);
      seat.position.set(0, 0.48, 0);
      grp.add(seat);
      // 등받이
      const back = new THREE.Mesh(B(0.55, 0.65, 0.06), mat);
      back.position.set(0, 0.83, -0.25);
      grp.add(back);
      // 다리 4개
      for (const [lx, lz] of [[-0.22,-0.22],[0.22,-0.22],[-0.22,0.22],[0.22,0.22]]) {
        const leg = new THREE.Mesh(B(0.05, 0.46, 0.05), M.midGray);
        leg.position.set(lx, 0.23, lz);
        grp.add(leg);
      }
      grp.position.set(x, 0, z);
      grp.rotation.y = ry;
      g.add(grp);
    };
    // 책상 생성 헬퍼
    const mkDesk = (cx, cz, w, d, topMat, ry = 0) => {
      const grp = new THREE.Group();
      const top = new THREE.Mesh(B(w, 0.06, d), topMat);
      top.position.set(0, 0.78, 0);
      grp.add(top);
      for (const [lx, lz] of [[-w/2+0.08, -d/2+0.08],[w/2-0.08,-d/2+0.08],[-w/2+0.08,d/2-0.08],[w/2-0.08,d/2-0.08]]) {
        const leg = new THREE.Mesh(B(0.06, 0.76, 0.06), M.midGray);
        leg.position.set(lx, 0.38, lz);
        grp.add(leg);
      }
      grp.position.set(cx, 0, cz);
      grp.rotation.y = ry;
      g.add(grp);
      col(cx, cz, ry !== 0 ? d : w, ry !== 0 ? w : d, 0.1);
    };
    // 천장 안내 표지판 (CanvasTexture)
    const mkSign = (label, color, bgColor, x, y, z) => {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 80;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = bgColor;
      ctx.fillRect(0,0,256,80);
      ctx.fillStyle = color;
      ctx.font = 'bold 38px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 128, 40);
      const tex = new THREE.CanvasTexture(cv);
      const pm  = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      const pl  = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 1.4), pm);
      pl.position.set(x, y, z);
      g.add(pl);
    };

    // ══════════════════════════════════════════════════════
    //  외벽 & 천장
    // ══════════════════════════════════════════════════════
    const SW = 75, SD = 70, SH = 13; // 가게 반폭, 반깊이, 천장 높이
    this._spawnHalf = Math.min(SW, SD) - 6; // IKEA 외벽 안쪽 스폰 제한 (=64)
    mk(B(SW*2, SH, 1.5), M.ikeaBlue, 0, SH/2, -SD);   // 북벽
    mk(B(SW*2, SH, 1.5), M.ikeaBlue, 0, SH/2,  SD);   // 남벽
    mk(B(1.5, SH, SD*2), M.ikeaBlue,-SW, SH/2,  0);   // 서벽
    mk(B(1.5, SH, SD*2), M.ikeaBlue, SW, SH/2,  0);   // 동벽
    // 외벽 AABB
    this.buildingAABBs.push({ minX:-SW-1, maxX:-SW+1, minZ:-SD, maxZ:SD });
    this.buildingAABBs.push({ minX: SW-1, maxX: SW+1, minZ:-SD, maxZ:SD });
    this.buildingAABBs.push({ minX:-SW, maxX:SW, minZ:-SD-1, maxZ:-SD+1 });
    this.buildingAABBs.push({ minX:-SW, maxX:SW, minZ: SD-1, maxZ: SD+1 });

    // 격자 천장 (어두운 빔 + 밝은 조명 패널)
    mk(B(SW*2, 0.6, SD*2), M.ceiling, 0, SH, 0); // 천장 베이스
    for (let bx = -SW+10; bx < SW; bx += 10)
      mk(B(0.3, 0.5, SD*2), M.ceiling, bx, SH+0.55, 0);
    for (let bz = -SD+10; bz < SD; bz += 10)
      mk(B(SW*2, 0.5, 0.3), M.ceiling, 0, SH+0.55, bz);
    // 형광등 패널
    for (let lx = -65; lx <= 65; lx += 10) {
      for (let lz = -60; lz <= 60; lz += 10) {
        mk(B(8, 0.12, 1.2), M.ceilPanel, lx, SH-0.08, lz);
      }
    }

    // ══════════════════════════════════════════════════════
    //  IKEA 간판 + 입구 (남쪽)
    // ══════════════════════════════════════════════════════
    mk(B(30, 5, 0.3), M.ikeaYellow, 0, SH-3, SD-0.3);
    for (const [lx, lw] of [[-11,3.2],[-4.5,5],[ 3,4.5],[9.5,5]]) // I K E A
      mk(B(lw, 3.6, 0.4), M.ikeaBlue, lx, SH-3.1, SD-0.2);
    // 유리 입구문
    mk(B(7, 4.5, 0.2), M.glass, 0, 2.3, SD-0.4);
    mk(B(0.3, 4.5, 0.2), M.darkGray, -3.7, 2.3, SD-0.4);
    mk(B(0.3, 4.5, 0.2), M.darkGray,  3.7, 2.3, SD-0.4);
    // 입구 좌우 담벼락
    mk(B(30, SH, 1.5), M.white, -50, SH/2, SD); // 입구 옆 흰벽 L
    mk(B(30, SH, 1.5), M.white,  50, SH/2, SD); // 입구 옆 흰벽 R

    // ══════════════════════════════════════════════════════
    //  구조 기둥 (흰 기둥 + 색 밴드 + 가격 표지판)
    // ══════════════════════════════════════════════════════
    const pillarCols = [-60,-40,-20,0,20,40,60];
    const pillarRows = [-50,-25,0,25,50];
    const pillarColors = [M.ikeaRed, M.ikeaBlue, M.ikeaRed, M.ikeaBlue];
    let pi = 0;
    for (const px of pillarCols) {
      for (const pz of pillarRows) {
        // 흰 기둥
        mk(Cy(0.45, SH), M.white, px, SH/2, pz);
        col(px, pz, 0.9, 0.9, 0);
        // 색 밴드 (중간 높이)
        mk(Cy(0.47, 0.8), pillarColors[pi%4], px, 5, pz);
        mk(Cy(0.47, 0.8), pillarColors[(pi+2)%4], px, 3, pz);
        // 가격표 패널
        mk(B(0.55, 1.1, 0.55), M.ikeaYellow, px, 4.5, pz);
        pi++;
      }
    }

    // ══════════════════════════════════════════════════════
    //  구역 안내 표지판 (천장 근처)
    // ══════════════════════════════════════════════════════
    mkSign('🛋 거실', '#fff', '#004f93', -50, SH-1, 40);
    mkSign('🛏 침실', '#fff', '#004f93', -50, SH-1, 10);
    mkSign('🍳 주방', '#fff', '#004f93',   0, SH-1, 10);
    mkSign('💼 오피스', '#fff', '#cc1122', 50, SH-1, 40);
    mkSign('👶 어린이', '#fff', '#228844',  0, SH-1, 55);
    mkSign('🍽 식당가', '#fff', '#004f93',  0, SH-1,-30);
    mkSign('📦 창고',  '#fff', '#444',    -55, SH-1,-50);

    // ══════════════════════════════════════════════════════
    //  구역 분리 파티션 (낮은 벽, 통로 포함)
    // ══════════════════════════════════════════════════════
    // 전시관 ↔ 식당가 경계 (z = -10)
    mk(B(50, 4, 0.4), M.lightGray, -37, 2, -10);
    mk(B(50, 4, 0.4), M.lightGray,  37, 2, -10);
    col(-37, -10, 50, 0.4); col(37, -10, 50, 0.4);
    // 전시구역 세로 파티션 (x=-25 선)
    mk(B(0.4, 4, 50), M.lightGray, -25, 2, 30);
    col(-25, 30, 0.4, 50);
    mk(B(0.4, 4, 50), M.lightGray,  25, 2, 30);
    col(25, 30, 0.4, 50);
    // 오피스 구역 경계
    mk(B(50, 4, 0.4), M.lightGray, 50, 2, 20);
    col(50, 20, 50, 0.4);

    // ══════════════════════════════════════════════════════
    //  존 1: 오피스 전시 (x=25~74, z=20~69)  ← 이미지 참조
    // ══════════════════════════════════════════════════════
    const CHAIR_COLORS = [M.chairRed, M.chairBlue, M.chairYellow, M.chairGreen, M.chairBlack, M.chairOrange];
    const DESK_COLORS  = [M.black, M.white, M.woodLight, M.black, M.white];

    // 책상+의자 격자 배치 (5×3 = 15 세트)
    let ci = 0;
    for (let dr = 0; dr < 3; dr++) {
      for (let dc = 0; dc < 5; dc++) {
        const ox = 32 + dc * 9;
        const oz = 27 + dr * 13;
        const topMat = DESK_COLORS[(dr*5+dc) % DESK_COLORS.length];
        mkDesk(ox, oz, 1.6, 0.8, topMat);
        mkChair(ox, oz + 1.0, CHAIR_COLORS[ci % CHAIR_COLORS.length], 0);
        mkChair(ox + 0.9, oz - 0.2, CHAIR_COLORS[(ci+1) % CHAIR_COLORS.length], Math.PI*0.5);
        ci++;
      }
    }

    // 의자만 전시 (색상별 줄지어 진열)
    for (let i = 0; i < 6; i++) {
      mkChair(30 + i * 7, 62, CHAIR_COLORS[i], 0);
      mkChair(30 + i * 7, 65, CHAIR_COLORS[(i+3)%6], Math.PI);
    }

    // 와이어 바스켓 디스플레이 스탠드
    mk(B(1.5, 1.0, 1.5), M.lightGray, 50, 0.5, 50); // 베이스
    mk(B(1.6, 0.07, 1.6), M.midGray, 50, 1.05, 50);  // 상판
    for (const wx of [-0.75, 0.75]) {
      for (const wz of [-0.75, 0.75]) {
        mk(B(0.04, 1.0, 0.04), M.midGray, 50+wx, 0.5, 50+wz);
      }
    }
    // 와이어 격자 면
    for (let wi = 0; wi < 4; wi++) {
      const a = wi * Math.PI/2;
      const wm = new THREE.Mesh(B(1.55, 0.9, 0.04), M.lightGray);
      wm.position.set(50 + Math.sin(a)*0.76, 0.5, 50 + Math.cos(a)*0.76);
      wm.rotation.y = a;
      g.add(wm);
    }
    col(50, 50, 1.6, 1.6);

    // 가격표 기둥 (오피스 구역 중앙)
    mk(B(0.7, 5, 0.7), M.ikeaRed,  42, 2.5, 45);
    mk(B(0.7, 5, 0.7), M.white,    42, 2.5, 45);
    mk(B(2.5, 3, 0.1), M.ikeaYellow, 42, 3.5, 44.6);
    col(42, 45, 0.7, 0.7);

    // ══════════════════════════════════════════════════════
    //  존 2: 거실 전시 (x=-74~-26, z=20~69)
    // ══════════════════════════════════════════════════════
    // 거실 세트 A
    mk(B(10, 0.15, 3.8), M.fabricBlue, -50, 0.75, 40); col(-50, 40, 10, 3.8);
    mk(B(3, 0.15, 3), M.fabricGray, -44, 0.75, 43); col(-44, 43, 3, 3);
    mk(B(3, 0.15, 3), M.fabricGray, -56, 0.75, 43); col(-56, 43, 3, 3);
    mk(B(4, 0.06, 2.5), M.woodDark, -50, 0.4, 47); col(-50, 47, 4, 2.5);
    mk(B(12, 3, 0.2), M.black, -50, 1.5, 35); col(-50, 35, 12, 0.5);
    mk(B(8, 4, 0.12), M.black, -50, 2, 34.9); // TV
    mk(B(12, 0.08, 2), M.woodLight, -50, 0.5, 55); col(-50, 55, 12, 2);
    // 러그
    mk(B(9, 0.04, 7), new THREE.MeshLambertMaterial({ color: 0x8a7060 }), -50, 0.04, 43);

    // 거실 세트 B (우측)
    mk(B(8, 0.15, 3.5), M.fabricGray, -33, 0.75, 50); col(-33, 50, 8, 3.5);
    mk(B(3.5, 0.06, 2), M.wood, -33, 0.4, 55); col(-33, 55, 3.5, 2);
    mk(B(10, 2.5, 0.2), M.white, -33, 1.25, 45); col(-33, 45, 10, 0.5);
    // 선반 진열
    mk(B(10, 3, 1.2), M.white, -65, 1.5, 45);
    col(-65, 45, 10, 1.2);
    for (let si = 0; si < 4; si++)
      mk(B(9.8, 0.1, 1.1), M.lightGray, -65, 0.6+si*0.85, 45);
    // 진열 소품들
    const propColors = [0xe05030, 0x3060c0, 0x50c050, 0xd0a020, 0xa020d0];
    for (let pi2 = 0; pi2 < 5; pi2++)
      mk(B(0.5, 0.6+pi2*0.2, 0.5), new THREE.MeshLambertMaterial({ color: propColors[pi2] }),
        -68 + pi2*2, 0.85+pi2*0.1, 45);

    // ══════════════════════════════════════════════════════
    //  존 3: 침실 전시 (x=-74~-26, z=-10~19)
    // ══════════════════════════════════════════════════════
    // 침대 A
    mk(B(14, 0.45, 7), M.white, -50, 0.4, 5); col(-50, 5, 14, 7);
    mk(B(14, 0.55, 7), M.fabricBlue, -50, 0.73, 5);
    mk(B(14, 2.2, 0.8), M.woodDark, -50, 1.2, 1.1); col(-50, 1.1, 14, 0.8);
    // 협탁
    mk(B(2.5, 0.7, 2.5), M.woodLight, -44, 0.35, 5); col(-44, 5, 2.5, 2.5);
    mk(B(2.5, 0.7, 2.5), M.woodLight, -56, 0.35, 5); col(-56, 5, 2.5, 2.5);
    // 옷장
    mk(B(10, 6, 1.0), M.white, -50, 3, -4); col(-50, -4, 10, 1.0);
    mk(B(0.08, 6, 1.0), M.midGray, -45.1, 3, -4);
    mk(B(0.08, 6, 1.0), M.midGray, -50.0, 3, -4);
    mk(B(0.08, 6, 1.0), M.midGray, -54.9, 3, -4);

    // 침대 B (소형)
    mk(B(8, 0.4, 5), M.white, -33, 0.35, 8); col(-33, 8, 8, 5);
    mk(B(8, 0.5, 5), new THREE.MeshLambertMaterial({ color: 0x88aacc }), -33, 0.67, 8);
    mk(B(8, 1.8, 0.7), M.wood, -33, 1.0, 5.3); col(-33, 5.3, 8, 0.7);

    // ══════════════════════════════════════════════════════
    //  존 4: 주방 전시 (x=-24~24, z=-10~19)
    // ══════════════════════════════════════════════════════
    // ㄷ자 주방
    mk(B(16, 1, 2), M.white, 0, 0.5, 0);    col(0, 0, 16, 2);
    mk(B(16, 0.08, 2), M.lightGray, 0, 1.06, 0);
    mk(B(2, 1, 10), M.white, -9, 0.5, 6);   col(-9, 6, 2, 10);
    mk(B(2, 0.08, 10), M.lightGray, -9, 1.06, 6);
    mk(B(2, 1, 10), M.white,  9, 0.5, 6);   col(9, 6, 2, 10);
    mk(B(2, 0.08, 10), M.lightGray, 9, 1.06, 6);
    // 상부장
    mk(B(16, 2, 1.5), M.lightGray, 0, 4.5, 0.8);
    mk(B(2, 2, 9), M.lightGray, -9, 4.5, 6.5);
    mk(B(2, 2, 9), M.lightGray,  9, 4.5, 6.5);
    // 가전
    mk(B(2.2, 4.5, 2.5), M.lightGray, 7, 2.25, 0); col(7, 0, 2.2, 2.5); // 냉장고
    mk(B(2.5, 2.5, 2.5), M.darkGray, -5, 1.25, 0); col(-5, 0, 2.5, 2.5); // 오븐
    // 식탁
    mkDesk(0, 14, 4.5, 2.5, M.wood);
    mkChair(-2, 15.5, M.chairBlack, 0);
    mkChair( 2, 15.5, M.chairBlack, 0);
    mkChair(-2, 12.5, M.chairBlack, Math.PI);
    mkChair( 2, 12.5, M.chairBlack, Math.PI);

    // ══════════════════════════════════════════════════════
    //  존 5: 어린이 구역 (x=-24~74, z=20~69)
    // ══════════════════════════════════════════════════════
    const kColors = [0xff4466, 0x4488ff, 0xffcc00, 0x44cc44, 0xff8800, 0x8844cc];
    // 컬러 선반 줄
    for (let ki = 0; ki < 6; ki++) {
      const kx = -15 + ki * 7;
      mk(B(6, 4, 1.5), new THREE.MeshLambertMaterial({ color: kColors[ki] }), kx, 2, 27);
      col(kx, 27, 6, 1.5);
      for (let ks = 0; ks < 3; ks++)
        mk(B(5.8, 0.1, 1.4), M.white, kx, 0.6+ks*1.3, 27);
    }
    // 미니 침대 (어린이)
    mk(B(6, 0.35, 4), new THREE.MeshLambertMaterial({ color: 0xffddaa }), -10, 0.3, 35);
    col(-10, 35, 6, 4);
    mk(B(6, 0.45, 4), new THREE.MeshLambertMaterial({ color: 0xffaacc }), -10, 0.6, 35);
    mk(B(6, 1.5, 0.6), new THREE.MeshLambertMaterial({ color: 0xffddaa }), -10, 0.85, 32.7);
    // 장난감 수납 빈
    for (let bi = 0; bi < 5; bi++) {
      mk(B(2.5, 1.2, 2.5), new THREE.MeshLambertMaterial({ color: kColors[bi] }), 5+bi*4.5, 0.6, 38);
      col(5+bi*4.5, 38, 2.5, 2.5);
    }
    // 어린이 테이블+의자
    mkDesk(10, 48, 2, 1.2, new THREE.MeshLambertMaterial({ color: 0xffaaaa }));
    mkChair(9, 49.5, M.chairYellow, 0);
    mkChair(11, 49.5, M.chairGreen, 0);

    // ── 거대한 수달 인형 ────────────────────────────────────────
    {
      const OX = 30, OZ = 55; // 어린이 구역 중심
      const otterBrown  = new THREE.MeshLambertMaterial({ color: 0x7a4a22 });
      const otterLight  = new THREE.MeshLambertMaterial({ color: 0xd4a870 });
      const otterCream  = new THREE.MeshLambertMaterial({ color: 0xf5e8c8 });
      const otterBlack  = new THREE.MeshLambertMaterial({ color: 0x111111 });
      const otterNose   = new THREE.MeshLambertMaterial({ color: 0x3a1a08 });
      const otterPink   = new THREE.MeshLambertMaterial({ color: 0xffaabb });

      const S  = (r,s=16)  => new THREE.SphereGeometry(r, s, s);
      const Sp = (rx,ry,rz)=> new THREE.SphereGeometry(1, 16, 16);

      const grp = new THREE.Group();

      // ── 몸통 (타원형) ──
      const body = new THREE.Mesh(S(2.1), otterBrown);
      body.scale.set(1, 1.25, 1);
      body.position.set(0, 2.4, 0);
      grp.add(body);

      // 배 (크림색 앞면)
      const belly = new THREE.Mesh(S(1.6), otterCream);
      belly.scale.set(0.72, 1.0, 0.38);
      belly.position.set(0, 2.45, 1.75);
      grp.add(belly);

      // ── 머리 ──
      const head = new THREE.Mesh(S(1.55), otterBrown);
      head.position.set(0, 5.1, 0.3);
      grp.add(head);

      // 머리 밝은 부분 (볼)
      const faceLight = new THREE.Mesh(S(1.1), otterLight);
      faceLight.scale.set(0.88, 0.72, 0.45);
      faceLight.position.set(0, 5.0, 1.55);
      grp.add(faceLight);

      // ── 귀 (동그랗고 작음) ──
      for (const ex of [-1.2, 1.2]) {
        const ear = new THREE.Mesh(S(0.52), otterBrown);
        ear.position.set(ex, 6.45, -0.25);
        grp.add(ear);
        const earInner = new THREE.Mesh(S(0.32), otterLight);
        earInner.position.set(ex * 1.02, 6.45, 0.12);
        grp.add(earInner);
      }

      // ── 눈 ──
      for (const ex of [-0.62, 0.62]) {
        // 흰자
        const eyeWhite = new THREE.Mesh(S(0.32), new THREE.MeshLambertMaterial({ color: 0xffffff }));
        eyeWhite.position.set(ex, 5.28, 1.42);
        grp.add(eyeWhite);
        // 동공 (반짝이는 큰 눈)
        const pupil = new THREE.Mesh(S(0.21), otterBlack);
        pupil.position.set(ex * 1.01, 5.28, 1.65);
        grp.add(pupil);
        // 눈 하이라이트
        const shine = new THREE.Mesh(S(0.08), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        shine.position.set(ex + 0.07, 5.38, 1.72);
        grp.add(shine);
        // 볼 핑크 (귀여운 홍조)
        const cheek = new THREE.Mesh(S(0.28), otterPink);
        cheek.scale.set(1, 0.5, 0.3);
        cheek.position.set(ex * 1.1, 4.98, 1.52);
        grp.add(cheek);
      }

      // ── 코 ──
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), otterNose);
      nose.scale.set(1.3, 0.85, 0.8);
      nose.position.set(0, 5.05, 1.72);
      grp.add(nose);

      // 코 하이라이트
      const noseShine = new THREE.Mesh(S(0.1), new THREE.MeshBasicMaterial({ color: 0x888888 }));
      noseShine.position.set(0.1, 5.15, 1.96);
      grp.add(noseShine);

      // ── 팔 (통통하고 짧음) ──
      for (const [ax, az, ry2] of [[-2.3, 0.5, 0.5], [2.3, 0.5, -0.5]]) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 1.2, 8, 12), otterBrown);
        arm.rotation.z = ry2 * 1.2;
        arm.rotation.x = 0.3;
        arm.position.set(ax, 3.3, az);
        grp.add(arm);
        // 발바닥 (크림색)
        const paw = new THREE.Mesh(S(0.55), otterCream);
        paw.scale.set(1.1, 0.55, 1.1);
        paw.position.set(ax * 1.3, 2.35, az + 0.8);
        grp.add(paw);
      }

      // ── 다리 ──
      for (const [lx, lz] of [[-1.1, 0.8], [1.1, 0.8]]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.65, 1.0, 8, 12), otterBrown);
        leg.rotation.x = 0.5;
        leg.position.set(lx, 1.0, lz);
        grp.add(leg);
        const foot = new THREE.Mesh(S(0.62), otterCream);
        foot.scale.set(1.2, 0.5, 1.5);
        foot.position.set(lx, 0.3, lz + 1.1);
        grp.add(foot);
      }

      // ── 꼬리 (납작하고 넓음 — 수달 특징) ──
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 2.5, 8, 12), otterBrown);
      tail.rotation.x = -0.35;
      tail.position.set(0, 1.8, -2.2);
      grp.add(tail);
      // 꼬리 끝 밝은 부분
      const tailTip = new THREE.Mesh(S(0.5), otterLight);
      tailTip.scale.set(1, 0.6, 0.7);
      tailTip.position.set(0, 1.1, -3.6);
      grp.add(tailTip);

      // ── 목 스카프 (어린이 인형 포인트 — 파란 리본) ──
      const scarf = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.28, 10, 28),
        new THREE.MeshLambertMaterial({ color: 0x3377dd })
      );
      scarf.position.set(0, 4.0, 0.3);
      scarf.rotation.x = 0.25;
      grp.add(scarf);
      // 리본 매듭
      mk(B(0.7, 0.55, 0.28), new THREE.MeshLambertMaterial({ color: 0x2255bb }), OX, 4.2, OZ + 1.2);

      grp.position.set(OX, 0, OZ);
      g.add(grp);

      // 충돌 박스 (발밑 영역)
      col(OX, OZ, 5, 5, 0.2);

      // ── 수달 히트 메시 (사격 판정용 보이지 않는 구체) ────────
      const otterHit = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 12, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      otterHit.position.set(OX, 3.2, OZ);
      otterHit._isUltimateTarget = true;
      this.scene.add(otterHit);
      this.ultimateTargetHitMesh = otterHit;
    }

    // ══════════════════════════════════════════════════════
    //  존 6: 식당가 (z=-10 ~ -50, 전체 x)
    // ══════════════════════════════════════════════════════
    // 식당 바닥
    mk(B(SW*2-3, 0.08, 38), M.floorRest, 0, 0.04, -31);

    // 푸드코트 카운터
    mk(B(28, 1.2, 4), M.wood, 0, 0.6, -16); col(0, -16, 28, 4);
    mk(B(28, 0.1, 4), M.ikeaYellow, 0, 1.28, -16);
    mk(B(28, 5, 0.5), M.concrete, 0, 2.5, -22); col(0, -22, 28, 0.5);
    for (let ki2 = -12; ki2 <= 12; ki2 += 6)
      mk(B(4.5, 1.8, 2), M.metalShelf, ki2, 0.9, -21.5), col(ki2, -21.5, 4.5, 2);

    // 스웨덴 미트볼 메뉴판
    mk(B(8, 3, 0.2), M.ikeaBlue, 0, 5.5, -22.5);
    mkSign('🍝 스웨덴미트볼', '#ffcc00', '#004f93', 0, 5.6, -22.4);

    // 식당 테이블 (긴 공동 테이블 + 2인 테이블)
    // 긴 테이블 3줄
    for (let row = 0; row < 3; row++) {
      const tz = -32 - row * 9;
      mk(B(40, 0.08, 2), M.woodLight, 0, 0.78, tz); col(0, tz, 40, 2);
      for (let ci2 = -18; ci2 <= 18; ci2 += 6) {
        mkChair(ci2, tz+1.5, CHAIR_COLORS[Math.abs(ci2/6)%6], 0);
        mkChair(ci2, tz-1.5, CHAIR_COLORS[(Math.abs(ci2/6)+1)%6], Math.PI);
      }
      // 테이블 다리
      for (const lx of [-18, -6, 6, 18])
        mk(B(0.08, 0.76, 0.08), M.midGray, lx, 0.38, tz);
    }
    // 2인 테이블 (창가쪽)
    for (let ti = 0; ti < 5; ti++) {
      const tx = -60 + ti * 6;
      mkDesk(tx, -30, 2.5, 1.5, M.offWhite);
      mkChair(tx-0.1, -28.8, CHAIR_COLORS[ti%6], 0);
      mkChair(tx+0.1, -31.2, CHAIR_COLORS[(ti+3)%6], Math.PI);
    }
    for (let ti = 0; ti < 5; ti++) {
      const tx = 37 + ti * 6;
      mkDesk(tx, -30, 2.5, 1.5, M.offWhite);
      mkChair(tx, -28.8, CHAIR_COLORS[(ti+2)%6], 0);
      mkChair(tx, -31.2, CHAIR_COLORS[(ti+4)%6], Math.PI);
    }

    // ══════════════════════════════════════════════════════
    //  존 7: 마켓플레이스 (소품 진열 선반, z=-50~-69)
    // ══════════════════════════════════════════════════════
    mk(B(SW*2-3, 0.08, 18), M.floorWH, 0, 0.04, -60);
    // 4줄 진열 선반
    for (let row = 0; row < 4; row++) {
      const rz = -52 - row * 4.5;
      mk(B(SW*2-6, 2.2, 1.2), M.white, 0, 1.1, rz); col(0, rz, SW*2-6, 1.2);
      for (let ks = 0; ks < 3; ks++)
        mk(B(SW*2-6.2, 0.08, 1.1), M.lightGray, 0, 0.45+ks*0.8, rz);
      // 소품 색상 박스들
      for (let si2 = -62; si2 <= 62; si2 += 4)
        mk(B(0.8, 0.5, 0.8), new THREE.MeshLambertMaterial({ color: propColors[Math.abs(si2/4)%5] }),
          si2, 0.7+Math.floor(Math.abs(si2/4)%3)*0.85, rz);
    }

    // ══════════════════════════════════════════════════════
    //  존 8: 창고/Self-serve (서쪽 x=-74~-26, z=-10~-69)
    // ══════════════════════════════════════════════════════
    mk(B(46, 0.08, 58), M.floorWH, -52, 0.04, -39);
    for (let row = 0; row < 5; row++) {
      const rz = -15 - row * 10;
      for (let sc2 = 0; sc2 < 2; sc2++) {
        const rx = -65 + sc2 * 22;
        // 팔레트 랙 기둥 4개
        for (const [kx, kz] of [[-4,0],[4,0]])
          mk(B(0.3, 12, 0.3), M.metalShelf, rx+kx, 6, rz);
        // 가로대 3단
        for (const ry2 of [2.5, 6, 9.5])
          mk(B(9, 0.2, 1.8), M.metalShelf, rx, ry2, rz);
        // 재고 박스
        for (let sh = 0; sh < 3; sh++) {
          const byColor = rand() > 0.5 ? 0xd4a870 : 0x7ab0cc;
          mk(B(3.5, 0.65, 1.6), new THREE.MeshLambertMaterial({ color: byColor }),
            rx, 2.8+sh*3.5, rz);
        }
        col(rx, rz, 9.2, 2.2);
      }
    }

    // ══════════════════════════════════════════════════════
    //  바닥 유도 화살표 (노란색 바닥 스티커)
    // ══════════════════════════════════════════════════════
    const arGeo = new THREE.PlaneGeometry(1.0, 1.8);
    const arMat = new THREE.MeshBasicMaterial({ color: 0xffcc00 });
    const arrows = [
      [0,62],[0,50],[0,38],[-15,28],[-35,28],[-50,28],
      [-50,12],[-50,-2],[0,-2],[0,-14],[0,-26],[0,-38],
      [30,28],[50,28],[50,14],[20,14],
    ];
    for (const [ax, az] of arrows) {
      if (ax === undefined) continue;
      const ar = new THREE.Mesh(arGeo, arMat);
      ar.rotation.x = -Math.PI/2;
      ar.position.set(ax, 0.03, az);
      g.add(ar);
    }

    // ══════════════════════════════════════════════════════
    //  좀비 스폰 포인트 (전 구역 분산)
    // ══════════════════════════════════════════════════════
    this.palaceSpawnPoints.push(
      { x: 50, z: 50 }, { x: 50, z: 30 }, { x: 35, z: 60 },  // 오피스
      { x:-50, z: 45 }, { x:-50, z: 25 }, { x:-35, z: 55 },  // 거실
      { x:-50, z:  5 }, { x:-35, z:-5  }, { x:-50, z:-8  },  // 침실
      { x:  0, z: 10 }, { x: 10, z:  5 }, { x: -10, z: 5 },  // 주방
      { x:  0, z: 35 }, { x: 10, z: 45 }, { x: -10, z:40 },  // 어린이
      { x:  0, z:-20 }, { x:-40, z:-20 }, { x: 40, z:-20 },  // 식당
      { x:-55, z:-30 }, { x:-55, z:-55 }, { x: 55, z:-55 },  // 창고/마켓
    );
  }

  // ═══════════════════════════════════════════════════════════
  //  현대 한국식 카페 건물 (이미지 참조)
  //  위치: cx, cz = 건물 중심
  // ═══════════════════════════════════════════════════════════
  _buildCafeBuilding(cx, cz) {
    const g = this._group;
    const add = (geo, mat, x, y, z, ry = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(cx + x, y, cz + z);
      if (ry) m.rotation.y = ry;
      m.castShadow = true; m.receiveShadow = true;
      g.add(m); return m;
    };
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const C = (r, h, s = 8) => new THREE.CylinderGeometry(r, r, h, s);

    // ── 머티리얼 ──
    const mBrick   = new THREE.MeshLambertMaterial({ color: 0x3a3c40 }); // 진한 회색 벽돌
    const mBlack   = new THREE.MeshLambertMaterial({ color: 0x1a1a1a }); // 검은 프레임/처마
    const mWood    = new THREE.MeshLambertMaterial({ color: 0x8b5a2b }); // 나무 창틀
    const mGlass   = new THREE.MeshBasicMaterial({ color: 0x8aaa88, transparent: true, opacity: 0.35 }); // 유리
    const mGlassIn = new THREE.MeshBasicMaterial({ color: 0xffcc77, transparent: true, opacity: 0.45 }); // 내부 따뜻한 빛
    const mFloor   = new THREE.MeshLambertMaterial({ color: 0x6a5a4a }); // 내부 바닥
    const mCeiling = new THREE.MeshLambertMaterial({ color: 0x2a2a2a }); // 내부 천장
    const mWall    = new THREE.MeshLambertMaterial({ color: 0x4a4030 }); // 내부 벽
    const mCounter = new THREE.MeshLambertMaterial({ color: 0x5a3a1a }); // 카운터
    const mSeat    = new THREE.MeshLambertMaterial({ color: 0x7a4a1a }); // 벤치 좌석
    const mMetal   = new THREE.MeshLambertMaterial({ color: 0x252525 }); // 금속
    const mSign    = new THREE.MeshLambertMaterial({ color: 0xf5e6c8 }); // 간판 글씨

    const W = 12, D = 10, H = 5.5; // 건물 폭, 깊이, 높이

    // ── 1. 외벽 (벽돌) ──
    // 후면 벽
    add(B(W, H, 0.35), mBrick,  0, H/2, -D/2);
    // 좌측 벽
    add(B(0.35, H, D), mBrick, -W/2, H/2, 0);
    // 우측 벽 (일부만 - 입구 제외)
    add(B(0.35, H, D * 0.4), mBrick, W/2, H/2, -D * 0.3);
    // 전면 좌측 불투명 벽돌 벽 (유리창 옆)
    add(B(3.5, H, 0.35), mBrick, -W/2 + 1.75, H/2, D/2);
    // 전면 우측 벽돌 벽 (문 옆)
    add(B(1.8, H, 0.35), mBrick, W/2 - 0.9, H/2, D/2);

    // ── 2. 처마/캐노피 (검은 슬래브) ──
    add(B(W + 0.8, 0.3, 1.8), mBlack, 0, H - 0.15, D/2 + 0.6); // 전면 돌출 처마
    add(B(W + 0.8, 0.3, D + 1.0), mBlack, 0, H + 0.15, 0);      // 옥상 슬래브

    // ── 3. 전면 대형 유리창 구역 (좌측) ──
    // 유리 패널 2개
    add(B(1.8, H - 0.6, 0.08), mGlass, -W/2 + 2.5, H/2 + 0.3, D/2 + 0.05);
    add(B(1.8, H - 0.6, 0.08), mGlass, -W/2 + 4.5, H/2 + 0.3, D/2 + 0.05);
    // 창 프레임 - 수직 분할 바 (검은 금속)
    for (let i = 0; i < 3; i++) {
      add(B(0.1, H - 0.3, 0.12), mBlack, -W/2 + 1.7 + i * 1.7, H/2 + 0.4, D/2 + 0.06);
    }
    add(B(4.0, 0.1, 0.12), mBlack, -W/2 + 3.5, H - 0.3, D/2 + 0.06); // 상단 가로바
    add(B(4.0, 0.1, 0.12), mBlack, -W/2 + 3.5, 0.1,     D/2 + 0.06); // 하단 가로바
    // 나무 창틀 외곽
    add(B(4.4, 0.18, 0.14), mWood, -W/2 + 3.5, 0.09, D/2 + 0.07);
    add(B(0.18, H - 0.1, 0.14), mWood, -W/2 + 1.55, H/2 + 0.25, D/2 + 0.07);
    add(B(0.18, H - 0.1, 0.14), mWood, -W/2 + 5.45, H/2 + 0.25, D/2 + 0.07);

    // ── 4. 전면 출입문 구역 (우측) ──
    // 나무 프레임 문짝 유리
    add(B(2.6, H - 1.0, 0.08), mGlass,  W/2 - 2.2, (H-1.0)/2 + 0.2, D/2 + 0.05);
    // 나무 문 프레임
    add(B(0.18, H - 0.8, 0.14), mWood, W/2 - 3.55, (H-0.8)/2 + 0.1, D/2 + 0.07);
    add(B(0.18, H - 0.8, 0.14), mWood, W/2 - 0.95, (H-0.8)/2 + 0.1, D/2 + 0.07);
    add(B(2.8, 0.18, 0.14), mWood, W/2 - 2.2, 0.09, D/2 + 0.07);
    add(B(2.8, 0.18, 0.14), mWood, W/2 - 2.2, H - 0.85, D/2 + 0.07);
    // 하단 목재 패널 (문 아래)
    add(B(2.6, 0.5, 0.12), mWood, W/2 - 2.2, 0.25, D/2 + 0.06);
    // 문손잡이
    add(B(0.06, 0.4, 0.06), mMetal, W/2 - 3.2, 1.0, D/2 + 0.12);

    // ── 5. 간판 ──
    add(B(2.8, 0.5, 0.08), mBlack, W/2 - 2.2, H - 0.4, D/2 + 0.07); // 간판 배경
    add(B(1.8, 0.25, 0.06), mSign, W/2 - 2.2, H - 0.38, D/2 + 0.10); // 간판 글씨 (흰색 직사각형으로 표현)

    // ── 6. 내부 바닥 / 천장 / 벽 ──
    add(B(W - 0.4, 0.12, D - 0.4), mFloor,   0, 0.06,  0);           // 바닥
    add(B(W - 0.4, 0.12, D - 0.4), mCeiling, 0, H - 0.06, 0);        // 천장
    // 내부 후면 & 측면 벽 (얇게)
    add(B(W - 0.4, H - 0.2, 0.18), mWall,  0, H/2, -D/2 + 0.28);
    add(B(0.18, H - 0.2, D - 0.4), mWall, -W/2 + 0.28, H/2, 0);

    // ── 7. 내부 카운터 ──
    add(B(4.5, 1.05, 1.0), mCounter,  W/2 - 5.0, 0.52, -D/2 + 2.0);  // 카운터 본체
    add(B(4.7, 0.08, 1.1), mWood,     W/2 - 5.0, 1.08, -D/2 + 2.0);  // 카운터 상판
    // 머신 (커피 머신 느낌)
    add(B(0.9, 0.7, 0.5), mBlack,  W/2 - 5.0, 1.45, -D/2 + 1.7);

    // ── 8. 내부 테이블 ──
    add(B(1.2, 0.06, 0.7), mWood, -1.5, 0.78, -1.0);
    add(C(0.05, 0.78), mMetal,    -1.5, 0.39, -1.0);
    add(B(1.2, 0.06, 0.7), mWood,  1.5, 0.78, -1.5);
    add(C(0.05, 0.78), mMetal,     1.5, 0.39, -1.5);
    // 의자
    for (const [tx, tz, ox, oz] of [[-1.5,-1.0,-0.7,0],[-1.5,-1.0,0.7,0],[1.5,-1.5,-0.7,0],[1.5,-1.5,0.7,0]]) {
      add(B(0.5, 0.04, 0.5), mSeat, tx + ox, 0.46, tz + oz);
      add(C(0.03, 0.46), mMetal, tx + ox, 0.23, tz + oz);
    }

    // ── 9. 내부 조명 (구 형태 펜던트) ──
    const mLamp = new THREE.MeshBasicMaterial({ color: 0xffeeaa });
    add(new THREE.SphereGeometry(0.18, 8, 8), mLamp, -2.0, H - 0.6,  1.0);
    add(new THREE.SphereGeometry(0.18, 8, 8), mLamp,  1.5, H - 0.6, -0.5);
    add(new THREE.SphereGeometry(0.14, 8, 8), mLamp,  W/2 - 5.0, H - 0.8, -D/2 + 2.0);

    // ── 10. 야외 벤치 ──
    add(B(2.2, 0.1, 0.45), mSeat,   -1.0, 0.48, D/2 + 0.85); // 좌판
    add(B(0.08, 0.46, 0.38), mMetal, -1.9, 0.23, D/2 + 0.85); // 다리 L
    add(B(0.08, 0.46, 0.38), mMetal, -0.1, 0.23, D/2 + 0.85); // 다리 R

    // ── 11. 충돌 AABB 등록 ──
    const ax = cx, az = cz;
    this.buildingAABBs.push(
      { minX: ax - W/2,       maxX: ax - W/2 + 0.5, minZ: az - D/2, maxZ: az + D/2 }, // 좌벽
      { minX: ax + W/2 - 0.5, maxX: ax + W/2,       minZ: az - D/2, maxZ: az + D/2 }, // 우벽
      { minX: ax - W/2,       maxX: ax + W/2,        minZ: az - D/2, maxZ: az - D/2 + 0.5 }, // 후벽
      { minX: ax - W/2,       maxX: ax - W/2 + 4.2,  minZ: az + D/2 - 0.5, maxZ: az + D/2 + 0.1 }, // 전면 좌
      { minX: ax + W/2 - 2.0, maxX: ax + W/2,        minZ: az + D/2 - 0.5, maxZ: az + D/2 + 0.1 }, // 전면 우
    );
  }

  // ═══════════════════════════════════════════════════════════
  //  경복궁 근정전 스타일 궁궐 빌더
  // ═══════════════════════════════════════════════════════════
  _buildPalace() {
    const P = PALACE;
    const g = this._group;
    const mesh = (geo, mat, x, y, z, ry = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (ry) m.rotation.y = ry;
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const C = (r, h, s = 10) => new THREE.CylinderGeometry(r * 0.9, r, h, s);

    // ── 1. 궁궐 마당 바닥 (회백색 장대석) ──
    mesh(B(72, 0.15, 68), P.stone, 0, 0.075, 3);

    // ── 2. 외곽 담장 ──
    mesh(B(0.9, 3.5, 70), P.stoneD, -36, 1.75, 3);   // 좌
    mesh(B(0.9, 3.5, 70), P.stoneD,  36, 1.75, 3);   // 우
    mesh(B(72, 3.5, 0.9), P.stoneD,   0, 1.75, -31); // 뒤
    // 앞담(남) - 남문 제외
    mesh(B(20, 3.5, 0.9), P.stoneD, -26, 1.75, 37);
    mesh(B(20, 3.5, 0.9), P.stoneD,  26, 1.75, 37);

    // ── 3. 남문 (홍례문) ──
    this._buildGate(0, 37, 7.0, P, mesh, B, C);

    // ── 4. 중앙 진입로 ──
    mesh(B(8, 0.18, 32), P.stone, 0, 0.09, 21); // 어도

    // ── 5. 월대 2단 기단 ──
    // 1단 기단
    mesh(B(36, 1.4, 28), P.stone,  0, 0.7, -3);
    // 2단 기단
    mesh(B(30, 1.2, 23), P.stoneD, 0, 2.0, -3);
    // 1단 계단 (3계단)
    mesh(B(12, 0.45, 1.4), P.stone, 0, 0.45,  9.2);
    mesh(B(12, 0.45, 1.4), P.stone, 0, 0.90,  8.0);
    mesh(B(12, 0.45, 1.4), P.stone, 0, 1.35,  6.7);
    // 2단 계단
    mesh(B(10, 0.35, 1.2), P.stoneD, 0, 1.70, 5.5);
    mesh(B(10, 0.35, 1.2), P.stoneD, 0, 2.05, 4.4);
    // 뒷 계단
    mesh(B(8, 0.45, 1.4), P.stone, 0, 0.45, -16.5);
    mesh(B(8, 0.45, 1.4), P.stone, 0, 0.90, -17.7);
    mesh(B(8, 0.35, 1.2), P.stoneD, 0, 1.70, -15.3);

    // ── 6. 월대 난간 ──
    this._buildRailing(-3, 36, 30, 3.2, P.stone, mesh, B);

    // ── 7. 근정전 본관 ──
    this._buildMainHall(-3, P, mesh, B, C);

    // ── 8. 좌우 행각 (복도형 건물) ──
    // 좌 행각
    mesh(B(4.5, 4.5, 50), P.wood, -29, 2.25, -3);
    mesh(B(6.5, 0.5, 52), P.tile, -29, 4.75, -3);
    // 좌 행각 지붕 용마루
    mesh(B(0.5, 0.55, 51), P.ridge, -29, 5.05, -3);
    for (let iz = -24; iz <= 22; iz += 3.5) {
      mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.5, 8), P.column, -27.2, 2.25, iz);
      mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.5, 8), P.column, -30.8, 2.25, iz);
    }
    // 우 행각
    mesh(B(4.5, 4.5, 50), P.wood, 29, 2.25, -3);
    mesh(B(6.5, 0.5, 52), P.tile, 29, 4.75, -3);
    mesh(B(0.5, 0.55, 51), P.ridge, 29, 5.05, -3);
    for (let iz = -24; iz <= 22; iz += 3.5) {
      mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.5, 8), P.column, 27.2, 2.25, iz);
      mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.5, 8), P.column, 30.8, 2.25, iz);
    }

    // ── 9. 등불 (궁궐 조명) ──
    const lanternMat = new THREE.MeshLambertMaterial({ color: 0xff6600 });
    const lanterns = [
      [-16, 3.5, 4], [16, 3.5, 4], [-16, 3.5, -10], [16, 3.5, -10],
      [0, 3.5, 4], [0, 10.5, 4],
    ];
    lanterns.forEach(([lx, ly, lz]) => {
      const lt = new THREE.PointLight(0xff8822, 1.2, 14);
      lt.position.set(lx, ly, lz);
      g.add(lt);
      mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.5, 6), lanternMat, lx, ly, lz);
    });

    // ── 10. 벽 충돌 AABB (외벽 + 행각만, 기단 내부는 통과 가능) ──
    // 외곽 좌우 담
    this.buildingAABBs.push({ minX: -36.5, maxX: -35.1, minZ: -32, maxZ: 38 });
    this.buildingAABBs.push({ minX:  35.1, maxX:  36.5, minZ: -32, maxZ: 38 });
    // 뒤 담
    this.buildingAABBs.push({ minX: -36, maxX: 36, minZ: -31.5, maxZ: -30.1 });
    // 앞 담 (남문 좌우)
    this.buildingAABBs.push({ minX: -36, maxX: -16, minZ: 36.6, maxZ: 37.6 });
    this.buildingAABBs.push({ minX:  16, maxX:  36, minZ: 36.6, maxZ: 37.6 });
    // 남문 게이트 고체 부분 (아치 양옆)
    this.buildingAABBs.push({ minX: -11, maxX: -2.5, minZ: 34.2, maxZ: 39.8 });
    this.buildingAABBs.push({ minX:  2.5, maxX: 11,  minZ: 34.2, maxZ: 39.8 });
    // 좌우 행각
    this.buildingAABBs.push({ minX: -31.5, maxX: -26.5, minZ: -28, maxZ: 22 });
    this.buildingAABBs.push({ minX:  26.5, maxX:  31.5, minZ: -28, maxZ: 22 });

    // ── 11. 플랫폼 데이터 (계단 + 기단) ──
    // 남쪽 1단 계단 (3계단, 점점 높아짐)
    this.platforms.push({ minX: -6, maxX: 6, minZ:  8.5, maxZ:  9.9, topY: 0.68 });
    this.platforms.push({ minX: -6, maxX: 6, minZ:  7.3, maxZ:  8.7, topY: 1.13 });
    this.platforms.push({ minX: -6, maxX: 6, minZ:  6.0, maxZ:  7.4, topY: 1.40 });
    // 1단 기단 전체 (top y=1.40)
    this.platforms.push({ minX: -18, maxX: 18, minZ: -17, maxZ: 11, topY: 1.40 });
    // 2단 기단 오르는 계단
    this.platforms.push({ minX: -5, maxX: 5, minZ: 4.9, maxZ: 6.1, topY: 1.88 });
    this.platforms.push({ minX: -5, maxX: 5, minZ: 3.8, maxZ: 5.0, topY: 2.23 });
    // 2단 기단 전체 (top y=2.60)
    this.platforms.push({ minX: -15, maxX: 15, minZ: -14.5, maxZ: 8.5, topY: 2.60 });
    // 북쪽 계단 (뒤로 내려가는 탈출로)
    this.platforms.push({ minX: -4, maxX: 4, minZ: -17.2, maxZ: -15.8, topY: 0.68 });
    this.platforms.push({ minX: -4, maxX: 4, minZ: -18.4, maxZ: -17.0, topY: 1.13 });

    // ── 11. 스폰 포인트 (궁궐 내부/주변 8방향) ──
    this.palaceSpawnPoints = [
      new THREE.Vector3(-34, 0,   0), new THREE.Vector3( 34, 0,  0),
      new THREE.Vector3(  0, 0, -30), new THREE.Vector3(  0, 0, 36),
      new THREE.Vector3(-34, 0, -28), new THREE.Vector3( 34, 0, -28),
      new THREE.Vector3(-34, 0,  35), new THREE.Vector3( 34, 0, 35),
      new THREE.Vector3(-20, 0, -30), new THREE.Vector3( 20, 0, -30),
    ];
  }

  _buildGate(gx, gz, halfW, P, mesh, B, C) {
    // 게이트 기단
    mesh(B(halfW * 2 + 8, 2.2, 5.5), P.stone, gx, 1.1, gz);
    // 홍예문(아치 통로) - 어두운 박스로 표현
    mesh(B(4.5, 3.8, 5.8), P.arch, gx, 2.9, gz);
    // 기단 계단
    mesh(B(6, 0.45, 1.2), P.stone, gx, 0.45, gz - 3.3);
    mesh(B(6, 0.45, 1.2), P.stone, gx, 0.90, gz - 2.2);
    // 문루 기둥
    [[-halfW + 0.5, -1.5], [halfW - 0.5, -1.5],
     [-halfW + 0.5,  1.5], [halfW - 0.5,  1.5]].forEach(([ox, oz]) => {
      mesh(C(0.3, 5.5), P.column, gx + ox, 4.45, gz + oz);
    });
    // 문루 벽
    mesh(B(halfW * 2 + 2, 5.5, 3.8), P.dancheong, gx, 4.45, gz);
    // 단청 상단 띠
    mesh(B(halfW * 2 + 2, 0.7, 3.9), P.gongpo,    gx, 7.4,  gz);
    // 처마 하단
    mesh(B(halfW * 2 + 6, 0.4, 7.5), P.tile, gx, 7.85, gz);
    // 지붕 몸체
    mesh(B(halfW * 2 + 3, 2.2, 5.5), P.tile, gx, 9.1,  gz);
    // 용마루
    mesh(B(halfW * 2 + 2, 0.5, 0.5), P.ridge, gx, 10.3, gz);
    // 치미
    mesh(B(0.7, 1.4, 0.7), P.ridge, gx - halfW - 0.5, 10.7, gz);
    mesh(B(0.7, 1.4, 0.7), P.ridge, gx + halfW + 0.5, 10.7, gz);
    // 현판 (홍례문)
    mesh(B(5.0, 1.3, 0.22), P.signBg,   gx, 5.5, gz - 2.05);
    mesh(B(4.4, 1.0, 0.24), P.signGold, gx, 5.5, gz - 2.06);
  }

  _buildMainHall(cz, P, mesh, B, C) {
    const cx = 0;
    const BY = 3.3; // 월대 위 높이

    // ── 기단 위 나무 바닥 ──
    mesh(B(28, 0.3, 21), P.wood, cx, BY, cz);

    // ── 기둥 배열 (5칸×3칸) ──
    const colsX = [-9.5, -5.5, -1.5, 2.5, 6.5, 10.5];
    const colsZ = [-8.5, cz, cz + 9];
    // 바깥 기둥 (외진)
    for (const px of colsX) {
      for (const pz of [cz - 9.5, cz + 9.5]) {
        mesh(C(0.30, 7.5), P.column, cx + px, BY + 3.75, pz);
      }
    }
    // 가운데 기둥 (내진)
    for (const px of [-9.5, 10.5]) {
      for (const pz of [cz - 4, cz + 4]) {
        mesh(C(0.28, 7.5), P.column, cx + px, BY + 3.75, pz);
      }
    }

    // ── 벽체 (기둥 사이 창호) ──
    // 앞벽
    mesh(B(22, 5.5, 0.35), P.dancheong, cx, BY + 3.6, cz - 9.55);
    // 뒷벽
    mesh(B(22, 5.5, 0.35), P.dancheong, cx, BY + 3.6, cz + 9.55);
    // 측벽
    mesh(B(0.35, 5.5, 19.5), P.dancheong, cx - 9.7, BY + 3.6, cz);
    mesh(B(0.35, 5.5, 19.5), P.dancheong, cx + 10.7, BY + 3.6, cz);

    // 앞 창호 패널 (녹색 창호지)
    for (let i = 0; i < 5; i++) {
      const px = -8.0 + i * 4.0;
      mesh(B(3.2, 4.8, 0.14), P.winPanel, cx + px, BY + 3.5, cz - 9.6);
    }

    // ── 공포 (처마 받침 - 단청) ──
    mesh(B(25, 0.8, 22), P.gongpo,    cx, BY + 7.4, cz);
    mesh(B(24, 0.5, 21), P.dancheong, cx, BY + 7.85, cz);

    // ── 지붕 하단 처마 (팔작지붕) ──
    mesh(B(28, 0.4, 25), P.tile, cx, BY + 8.3, cz); // 하단 처마

    // ── 지붕 주체 ──
    mesh(B(24, 3.0, 21), P.tile, cx, BY + 9.8,  cz);

    // ── 상단 처마 ──
    mesh(B(22, 0.35, 18), P.tile, cx, BY + 11.4, cz);

    // ── 2단 지붕 (상층) ──
    mesh(B(18, 2.5, 15), P.tile, cx, BY + 12.6, cz);

    // ── 용마루 ──
    mesh(B(17.5, 0.6, 0.6), P.ridge, cx, BY + 13.9, cz);

    // ── 치미 (용마루 끝 장식) ──
    mesh(B(0.8, 1.6, 0.8), P.ridge, cx - 8.5, BY + 14.2, cz);
    mesh(B(0.8, 1.6, 0.8), P.ridge, cx + 8.5, BY + 14.2, cz);

    // ── 처마 모서리 위로 들림 표현 ──
    const corners = [[-13.5, cz - 12], [13.5, cz - 12], [-13.5, cz + 12], [13.5, cz + 12]];
    corners.forEach(([px, pz]) => {
      mesh(B(1.5, 0.6, 1.5), P.tile, cx + px, BY + 8.6, pz);
    });

    // ── 단청 상단 가로띠 ──
    mesh(B(25.5, 0.9, 22.5), P.dancheongR, cx, BY + 7.0, cz);

    // ── 현판 (근정전) ──
    mesh(B(6.0, 1.5, 0.25), P.signBg,   cx, BY + 4.2, cz - 9.7);
    mesh(B(5.4, 1.2, 0.27), P.signGold, cx, BY + 4.2, cz - 9.71);
  }

  _buildRailing(cz, width, depth, y, mat, mesh, B) {
    const w = width, d = depth;
    const rail = (rw, rh, rd, rx, rz) =>
      mesh(B(rw, rh, rd), mat, rx, y, cz + rz);

    // 4면 상단 레일
    rail(w,     0.22, 0.22, 0,    -d / 2);
    rail(w,     0.22, 0.22, 0,     d / 2);
    rail(0.22,  0.22, d,   -w / 2, 0);
    rail(0.22,  0.22, d,    w / 2, 0);
    // 기저 받침
    rail(w,     0.15, 0.3, 0,    -d / 2);
    rail(w,     0.15, 0.3, 0,     d / 2);
    // 난간 기둥 (돌 동자석)
    const sp = 2.2;
    for (let px = -w / 2; px <= w / 2; px += sp) {
      rail(0.22, 0.75, 0.22, px, -d / 2);
      rail(0.22, 0.75, 0.22, px,  d / 2);
    }
    for (let pz = -d / 2 + sp; pz < d / 2; pz += sp) {
      rail(0.22, 0.75, 0.22, -w / 2, pz);
      rail(0.22, 0.75, 0.22,  w / 2, pz);
    }
  }
  // ═══════════════════════════════════════════════════════════

  _buildGround() {
    const geo = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 1, 1);
    const mesh = new THREE.Mesh(geo, MAT.pavement);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    this._group.add(mesh);
  }

  _buildRoads() {
    // 격자형 도로 (단순 평면)
    const roadMat = MAT.road;
    for (let x = -HALF; x < HALF; x += BLOCK * 2) {
      const g = new THREE.PlaneGeometry(ROAD * 2, HALF * 2);
      const m = new THREE.Mesh(g, roadMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x + BLOCK, 0.01, 0);
      m.receiveShadow = true;
      this._group.add(m);
    }
    for (let z = -HALF; z < HALF; z += BLOCK * 2) {
      const g = new THREE.PlaneGeometry(HALF * 2, ROAD * 2);
      const m = new THREE.Mesh(g, roadMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 0.01, z + BLOCK);
      m.receiveShadow = true;
      this._group.add(m);
    }
  }

  _addBuilding(ox, oz, w, d, h, rand) {
    const wallMat = MAT.wall[Math.floor(rand() * MAT.wall.length)];
    const cx = ox + w / 2;
    const cz = oz + d / 2;

    const geo  = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.set(cx, h / 2, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this._group.add(mesh);

    // AABB 충돌용
    this.buildingAABBs.push({ minX: ox, maxX: ox + w, minZ: oz, maxZ: oz + d });

    // 창문 격자
    const rows = Math.floor(h / 2.2);
    const cols = Math.floor(w / 2.0);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = rand() < 0.15;
        const wGeo  = new THREE.PlaneGeometry(0.8, 1.1);
        const wMesh = new THREE.Mesh(wGeo, lit ? MAT.windowLit : MAT.window);
        wMesh.position.set(
          cx - w / 2 + 0.01,
          1.4 + r * 2.2,
          oz + 0.8 + c * 2.0
        );
        wMesh.rotation.y = Math.PI / 2;
        this._group.add(wMesh);
      }
    }
  }

  _addProps(rand) {
    const carMats = [MAT.car1, MAT.car2, MAT.car3];

    for (let i = 0; i < 40; i++) {
      const x = -HALF + rand() * HALF * 2;
      const z = -HALF + rand() * HALF * 2;
      if (this._insideBuilding(x, z, 1)) continue;

      const type = rand();
      if (type < 0.5) {
        // 차량
        this._addCar(x, z, rand, carMats[Math.floor(rand() * 3)]);
      } else if (type < 0.75) {
        // 가로등
        this._addPole(x, z);
      } else {
        // 쓰레기통
        this._addTrash(x, z);
      }
    }
  }

  _addCar(x, z, rand, mat) {
    const angle = rand() * Math.PI * 2;
    const carGeo = new THREE.BoxGeometry(2.2, 1.2, 4.5);
    const car    = new THREE.Mesh(carGeo, mat);
    car.position.set(x, 0.6, z);
    car.rotation.y = angle;
    car.castShadow = true;
    this._group.add(car);

    // 지붕
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 2.5), mat);
    roof.position.set(0, 0.95, 0);
    car.add(roof);

    // 바퀴 4개
    const wGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.2, 8);
    const wMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
    [[-1, -1.6], [1, -1.6], [-1, 1.6], [1, 1.6]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wGeo, wMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx * 1.2, -0.5, wz);
      car.add(w);
    });

    this.buildingAABBs.push({
      minX: x - 1.5, maxX: x + 1.5, minZ: z - 2.5, maxZ: z + 2.5
    });
  }

  _addPole(x, z) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 6, 6),
      MAT.pole
    );
    pole.position.set(x, 3, z);
    this._group.add(pole);

    const lamp = new THREE.PointLight(0xff6600, 0.6, 12);
    lamp.position.set(x, 6, z);
    this._group.add(lamp);
  }

  _addTrash(x, z) {
    const geo  = new THREE.CylinderGeometry(0.2, 0.18, 0.7, 6);
    const mesh = new THREE.Mesh(geo, MAT.trash);
    mesh.position.set(x, 0.35, z);
    mesh.castShadow = true;
    this._group.add(mesh);
  }

  _addBloodDecals(rand) {
    for (let i = 0; i < 20; i++) {
      const x = -HALF + rand() * HALF * 2;
      const z = -HALF + rand() * HALF * 2;
      const size = 0.5 + rand() * 1.2;
      const geo  = new THREE.CircleGeometry(size, 6);
      const mesh = new THREE.Mesh(geo, MAT.blood);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.015, z);
      this._group.add(mesh);
    }
  }

  _insideBuilding(x, z, margin = 0) {
    return this.buildingAABBs.some(b =>
      x > b.minX - margin && x < b.maxX + margin &&
      z > b.minZ - margin && z < b.maxZ + margin
    );
  }

  /** 플레이어 위치 충돌 감지 후 수정된 위치 반환 */
  resolveCollision(position, radius = 0.4) {
    const resolved = position.clone();
    for (const b of this.buildingAABBs) {
      const closestX = Math.max(b.minX, Math.min(resolved.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(resolved.z, b.maxZ));
      const dx = resolved.x - closestX;
      const dz = resolved.z - closestZ;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < radius && dist > 0) {
        const overlap = radius - dist;
        resolved.x += (dx / dist) * overlap;
        resolved.z += (dz / dist) * overlap;
      }
    }
    // 맵 경계
    const M = HALF - 0.5;
    resolved.x = Math.max(-M, Math.min(M, resolved.x));
    resolved.z = Math.max(-M, Math.min(M, resolved.z));
    return resolved;
  }

  /** 해당 XZ 위치에서의 바닥 높이 반환 (플랫폼 없으면 0) */
  getFloorHeight(x, z) {
    let highest = 0;
    for (const p of this.platforms) {
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
        if (p.topY > highest) highest = p.topY;
      }
    }
    return highest;
  }

  get mapHalf() { return HALF; }
  // 맵별 스폰 가능 반경 (기본 = HALF-2, IKEA = 외벽 안쪽)
  get spawnHalf() { return this._spawnHalf ?? (HALF - 2); }

  dispose() {
    this.scene.remove(this._group);
  }
}
