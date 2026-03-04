/**
 * 총기 정의, 3D 뷰모델 빌더, WeaponSystem
 *
 * 발사 방식:
 *  - auto: true  → 마우스 유지 연발  (Mauser C96, MP5, AK-47)
 *  - auto: false → 클릭 1회 = 1발, 마우스 떼야 다음 발사 (권총·저격 소총)
 */
import * as THREE from 'three';

// ─── 총기 정의 ────────────────────────────────────────────────
export const WEAPON_DEFS = {
  glock17: {
    name: 'Glock 17',   type: 'pistol',  unlockLevel: 1,
    damage: 25,  fireRate: 350, reloadTime: 1800,
    magSize: 17, reserveAmmo: 102,
    bulletSpeed: 120,  range: 55,  spread: 0.016,
    auto: false,
    casingSize: { r: 0.007, h: 0.020 }, casingColor: 0xffd700,
  },
  mauser: {
    name: 'Mauser C96', type: 'pistol',  unlockLevel: 8,
    damage: 22,  fireRate: 95,  reloadTime: 2200,
    magSize: 10, reserveAmmo: 80,
    bulletSpeed: 100,  range: 45,  spread: 0.030,
    auto: true,                                     // ★ 연발 예외
    casingSize: { r: 0.007, h: 0.018 }, casingColor: 0xffd700,
  },
  deagle: {
    name: 'Desert Eagle', type: 'pistol', unlockLevel: 15,
    damage: 70,  fireRate: 520, reloadTime: 2000,
    magSize: 7,  reserveAmmo: 42,
    bulletSpeed: 130,  range: 65,  spread: 0.022,
    auto: false,
    casingSize: { r: 0.012, h: 0.026 }, casingColor: 0xffd700,
  },
  mp5: {
    name: 'MP5',  type: 'smg',  unlockLevel: 25,
    damage: 18,  fireRate: 85,  reloadTime: 1950,
    magSize: 30, reserveAmmo: 150,
    bulletSpeed: 105,  range: 42,  spread: 0.040,
    auto: true,
    casingSize: { r: 0.006, h: 0.015 }, casingColor: 0xffd700,
  },
  ak47: {
    name: 'AK-47', type: 'rifle', unlockLevel: 35,
    damage: 35,  fireRate: 100, reloadTime: 2500,
    magSize: 30, reserveAmmo: 120,
    bulletSpeed: 140,  range: 90,  spread: 0.034,
    auto: true,
    casingSize: { r: 0.009, h: 0.022 }, casingColor: 0xffd700,
  },
  svd: {
    name: 'Dragunov SVD', type: 'sniper', unlockLevel: 50,
    damage: 85,  fireRate: 720, reloadTime: 3000,
    magSize: 10, reserveAmmo: 50,
    bulletSpeed: 210,  range: 220, spread: 0.005,
    auto: false,
    casingSize: { r: 0.011, h: 0.028 }, casingColor: 0xd4d4d4,
  },
  awm: {
    name: 'AWM',   type: 'sniper', unlockLevel: 65,
    damage: 160,  fireRate: 1300, reloadTime: 3600,
    magSize: 5,  reserveAmmo: 25,
    bulletSpeed: 260,  range: 320, spread: 0.002,
    auto: false, boltAction: true,
    casingSize: { r: 0.014, h: 0.036 }, casingColor: 0xd4d4d4,
  },
  barrett: {
    name: 'Barrett M82', type: 'sniper', unlockLevel: 80,
    damage: 210,  fireRate: 950, reloadTime: 4000,
    magSize: 10, reserveAmmo: 40,
    bulletSpeed: 290,  range: 420, spread: 0.003,
    auto: false,
    casingSize: { r: 0.016, h: 0.042 }, casingColor: 0xd4d4d4,
  },
  m24: {
    name: 'M24',   type: 'sniper', unlockLevel: 90,
    damage: 125,  fireRate: 1600, reloadTime: 4000,
    magSize: 5,  reserveAmmo: 25,
    bulletSpeed: 240,  range: 260, spread: 0.003,
    auto: false, boltAction: true,
    casingSize: { r: 0.013, h: 0.033 }, casingColor: 0xd4d4d4,
  },

  // ─── 추가 10종 ────────────────────────────────────────────
  uzi: {
    name: 'UZI',  type: 'smg', unlockLevel: 10,
    damage: 20,  fireRate: 70,  reloadTime: 1600,
    magSize: 32, reserveAmmo: 192,
    bulletSpeed: 100, range: 38, spread: 0.058,
    auto: true,
    casingSize: { r: 0.006, h: 0.014 }, casingColor: 0xffd700,
  },
  m4a1: {
    name: 'M4A1', type: 'rifle', unlockLevel: 11,
    damage: 42,  fireRate: 98,  reloadTime: 2200,
    magSize: 30, reserveAmmo: 120,
    bulletSpeed: 145, range: 120, spread: 0.016,
    auto: true,
    casingSize: { r: 0.009, h: 0.022 }, casingColor: 0xffd700,
  },
  famas: {
    name: 'FAMAS', type: 'rifle', unlockLevel: 12,
    damage: 38,  fireRate: 82,  reloadTime: 2100,
    magSize: 25, reserveAmmo: 100,
    bulletSpeed: 150, range: 110, spread: 0.020,
    auto: true,
    casingSize: { r: 0.009, h: 0.021 }, casingColor: 0xffd700,
  },
  remington870: {
    name: 'Remington 870', type: 'shotgun', unlockLevel: 13,
    damage: 140, fireRate: 950, reloadTime: 2800,
    magSize: 6,  reserveAmmo: 36,
    bulletSpeed: 95,  range: 22, spread: 0.130,
    auto: false,
    casingSize: { r: 0.014, h: 0.030 }, casingColor: 0xcc6600,
  },
  spas12: {
    name: 'SPAS-12', type: 'shotgun', unlockLevel: 14,
    damage: 155, fireRate: 750, reloadTime: 2600,
    magSize: 8,  reserveAmmo: 48,
    bulletSpeed: 100, range: 25, spread: 0.115,
    auto: false,
    casingSize: { r: 0.015, h: 0.032 }, casingColor: 0xcc6600,
  },
  m249: {
    name: 'M249 SAW', type: 'lmg', unlockLevel: 15,
    damage: 48,  fireRate: 72,  reloadTime: 4200,
    magSize: 100, reserveAmmo: 300,
    bulletSpeed: 148, range: 140, spread: 0.022,
    auto: true,
    casingSize: { r: 0.009, h: 0.022 }, casingColor: 0xffd700,
  },
  minigun: {
    name: 'M134 Minigun', type: 'lmg', unlockLevel: 16,
    damage: 28,  fireRate: 38,  reloadTime: 5000,
    magSize: 200, reserveAmmo: 600,
    bulletSpeed: 155, range: 95, spread: 0.042,
    auto: true,
    casingSize: { r: 0.008, h: 0.020 }, casingColor: 0xffd700,
  },
  intervention: {
    name: 'Intervention', type: 'sniper', unlockLevel: 17,
    damage: 360, fireRate: 2600, reloadTime: 4500,
    magSize: 7,  reserveAmmo: 28,
    bulletSpeed: 310, range: 1000, spread: 0.001,
    auto: false, boltAction: true,
    casingSize: { r: 0.016, h: 0.044 }, casingColor: 0xd4d4d4,
  },
  vss: {
    name: 'VSS Vintorez', type: 'sniper', unlockLevel: 18,
    damage: 68,  fireRate: 175, reloadTime: 2400,
    magSize: 20, reserveAmmo: 80,
    bulletSpeed: 185, range: 200, spread: 0.012,
    auto: true,
    casingSize: { r: 0.010, h: 0.024 }, casingColor: 0xd4d4d4,
  },
  thompson: {
    name: 'Thompson M1928', type: 'smg', unlockLevel: 19,
    damage: 34,  fireRate: 118, reloadTime: 2200,
    magSize: 50, reserveAmmo: 200,
    bulletSpeed: 105, range: 58, spread: 0.038,
    auto: true,
    casingSize: { r: 0.009, h: 0.020 }, casingColor: 0xffd700,
  },
  ultimateRifle: {
    name: '더 얼티밋 라이플', type: 'rifle', unlockLevel: 99,
    damage: 99999, fireRate: 50, reloadTime: 100,
    magSize: 100000000, reserveAmmo: 100000000,
    bulletSpeed: 999, range: 9999, spread: 0.0,
    auto: true,
    casingSize: { r: 0.012, h: 0.030 }, casingColor: 0xffd700,
  },
};

// ─── 공유 머티리얼 ────────────────────────────────────────────
const M = {
  metal:     () => new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.92, roughness: 0.18 }),
  darkMetal: () => new THREE.MeshStandardMaterial({ color: 0x161616, metalness: 0.85, roughness: 0.28 }),
  barrel:    () => new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.98, roughness: 0.10 }),
  lens:      () => new THREE.MeshStandardMaterial({ color: 0x112244, metalness: 0.4, roughness: 0.05, transparent: true, opacity: 0.85 }),
};

function box(w, h, d, mat) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
}
function cyl(rTop, rBot, h, seg, mat) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
}
function sphere(r, seg, mat) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg), mat);
}

function add(parent, mesh, x, y, z, rx = 0, ry = 0, rz = 0) {
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

// ─── 각 총기 3D 빌더 ─────────────────────────────────────────

// ── Glock 17: 올블랙 폴리머 프레임 + 매트 블랙 슬라이드 ──
function buildGlock17(g, skinColor) {
  const slide   = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.88, roughness: 0.22 });
  const frame   = new THREE.MeshStandardMaterial({ color: 0x282828, metalness: 0.15, roughness: 0.88 }); // 폴리머
  const bm      = M.barrel();
  const handM   = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.75, metalness: 0.08 });
  // 슬라이드 (매트 블랙 금속)
  add(g, box(0.052, 0.042, 0.180, slide), 0, 0.022, -0.055);
  // 슬라이드 세레이션 표현 (양쪽 얇은 선)
  [-0.024, 0.024].forEach(ox =>
    add(g, box(0.002, 0.038, 0.040, frame), ox, 0.022, 0.018)
  );
  // 프레임 (폴리머, 약간 밝은 검정)
  add(g, box(0.046, 0.036, 0.140, frame), 0, -0.012, -0.038);
  // 총열
  add(g, cyl(0.008, 0.008, 0.165, 8, bm), 0, 0.012, -0.12, Math.PI / 2, 0, 0);
  // 방아쇠 울
  add(g, box(0.034, 0.010, 0.032, frame), 0, -0.026, -0.010);
  // 손잡이 (플레이어 장갑색)
  add(g, box(0.040, 0.085, 0.042, handM), 0, -0.058, 0.020);
  // 가늠자/쇠
  add(g, box(0.003, 0.007, 0.003, slide), 0, 0.046, -0.128);
  add(g, box(0.018, 0.006, 0.003, slide), 0, 0.044, 0.012);
  // 레일 (프레임 앞부분)
  add(g, box(0.050, 0.006, 0.050, frame), 0, -0.020, -0.065);
}

// ── Mauser C96: 블루드 스틸(청흑) + 호두나무 손잡이 ──
function buildMauser(g, skinColor) {
  const blued  = new THREE.MeshStandardMaterial({ color: 0x1c2230, metalness: 0.92, roughness: 0.18 }); // 블루드 스틸
  const bm     = M.barrel();
  const walnut = new THREE.MeshStandardMaterial({ color: 0x6b3a1f, roughness: 0.88, metalness: 0.02 }); // 호두나무
  // 긴 총신
  add(g, cyl(0.009, 0.009, 0.225, 8, bm), 0, 0.012, -0.16, Math.PI / 2, 0, 0);
  // 리시버
  add(g, box(0.040, 0.046, 0.120, blued), 0, 0.012, -0.030);
  // 해머
  add(g, box(0.008, 0.016, 0.010, blued), 0, 0.044, 0.026);
  // 박스 탄창 (블루드 스틸)
  add(g, box(0.030, 0.058, 0.042, blued), 0, -0.034, 0.018);
  // 호두나무 손잡이
  add(g, box(0.030, 0.105, 0.025, walnut), 0, -0.072, 0.040);
  // 탄창 옆 돌기
  add(g, box(0.010, 0.040, 0.008, blued), 0, -0.022, 0.042);
  // 방아쇠 울
  add(g, box(0.030, 0.008, 0.040, blued), 0, -0.020, -0.010);
}

// ── Desert Eagle: 브러시드 스테인리스(은색) + 검은 고무 그립 ──
function buildDeagle(g, skinColor) {
  const silver  = new THREE.MeshStandardMaterial({ color: 0xa0a0a0, metalness: 0.96, roughness: 0.10 }); // 스테인리스
  const darkPrt = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.88, roughness: 0.22 }); // 어두운 부품
  const bm      = M.barrel();
  const gripM   = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.85, metalness: 0.05 }); // 검은 고무 그립
  // 슬라이드 (스테인리스)
  add(g, box(0.066, 0.054, 0.200, silver), 0, 0.024, -0.058);
  // 프레임 (스테인리스)
  add(g, box(0.058, 0.044, 0.160, silver), 0, -0.016, -0.048);
  // 총열
  add(g, cyl(0.013, 0.013, 0.185, 8, bm), 0, 0.012, -0.138, Math.PI / 2, 0, 0);
  // 검은 고무 그립
  add(g, box(0.056, 0.094, 0.046, gripM), 0, -0.068, 0.020);
  // 방아쇠 울 (어두운)
  add(g, box(0.040, 0.010, 0.036, darkPrt), 0, -0.028, -0.004);
  // 가늠자/쇠 (은색)
  add(g, box(0.003, 0.009, 0.003, silver), 0, 0.055, -0.140);
  add(g, box(0.022, 0.007, 0.003, silver), 0, 0.053, 0.012);
  // 배럴 웨이트/포트 (특징적 디자인)
  add(g, box(0.060, 0.014, 0.040, darkPrt), 0, 0.000, -0.115);
}

// ── MP5: 올블랙 (검은 폴리머 + 검은 금속) ──
function buildMP5(g, skinColor) {
  const poly   = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.12, roughness: 0.88 }); // 검은 폴리머
  const metal5 = new THREE.MeshStandardMaterial({ color: 0x181818, metalness: 0.86, roughness: 0.25 }); // 검은 금속
  const bm     = M.barrel();
  const handM  = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.08 });
  // 몸체 (금속)
  add(g, box(0.046, 0.042, 0.290, metal5), 0, 0, -0.082);
  // 총열
  add(g, cyl(0.007, 0.007, 0.230, 8, bm), 0, 0.010, -0.205, Math.PI / 2, 0, 0);
  // 탄창 (폴리머)
  add(g, box(0.025, 0.105, 0.022, poly), 0, -0.068, -0.022, 0.12, 0, 0);
  // 손잡이 (플레이어 장갑)
  add(g, box(0.040, 0.082, 0.036, handM), 0, -0.068, 0.050);
  // 접이식 개머리판 (금속)
  add(g, box(0.040, 0.026, 0.120, metal5), 0, 0.000, 0.108);
  // 핸드가드 (폴리머)
  add(g, box(0.040, 0.030, 0.105, poly), 0, -0.005, -0.120);
  // 조준기
  add(g, box(0.006, 0.010, 0.006, metal5), 0, 0.032, -0.060);
  // 특징적인 롤러 지연 리시버 돌기
  add(g, box(0.052, 0.014, 0.025, metal5), 0, -0.010, -0.040);
}

function buildAK47(g, skinColor) {
  const m  = M.metal(), dm = M.darkMetal(), bm = M.barrel();
  // 이미지 참고: 짙은 갈색 나무 (개머리판·핸드가드·손잡이)
  const woodStock  = new THREE.MeshStandardMaterial({ color: 0x6b3a1f, roughness: 0.88, metalness: 0.02 });
  const woodGrip   = new THREE.MeshStandardMaterial({ color: 0x5a2e14, roughness: 0.90, metalness: 0.02 });
  const magMat     = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.60, metalness: 0.55 });

  // ── 리시버 (검은 금속, 납작한 박스) ──
  add(g, box(0.048, 0.042, 0.340, dm), 0, 0.002, -0.095);

  // 리시버 커버 (위쪽 약간 좁음)
  add(g, box(0.044, 0.014, 0.300, dm), 0, 0.028, -0.078);

  // ── 총열 (길고 가는 검은 금속) ──
  const barrel = cyl(0.0085, 0.0085, 0.360, 8, bm);
  add(g, barrel, 0, 0.010, -0.310, Math.PI / 2, 0, 0);

  // 총구 부근 가스 블록
  add(g, box(0.022, 0.020, 0.020, dm), 0, 0.010, -0.460);

  // 가늠자 (앞, 삼각형 느낌의 박스)
  add(g, box(0.006, 0.030, 0.006, m), 0, 0.040, -0.455);
  add(g, box(0.018, 0.006, 0.012, m), 0, 0.040, -0.448);

  // ── 가스 튜브 (총열 위를 따라 달리는 얇은 원통) ──
  const gas = cyl(0.0055, 0.0055, 0.175, 6, dm);
  add(g, gas, 0, 0.030, -0.265, Math.PI / 2, 0, 0);

  // ── 나무 핸드가드 (총열 아래·위를 감싸는 갈색 목재) ──
  // 아래 핸드가드
  add(g, box(0.038, 0.025, 0.155, woodStock), 0, -0.010, -0.255);
  // 위 핸드가드 (가스 튜브 위)
  add(g, box(0.036, 0.015, 0.150, woodGrip),  0,  0.040, -0.252);

  // ── 바나나 탄창 (굵고 곡선형) ──
  // 위쪽 (탄창 윗부분, 거의 수직)
  add(g, box(0.028, 0.075, 0.030, magMat),  0, -0.060, -0.078, 0.10, 0, 0);
  // 아래쪽 (탄창 아랫부분, 앞으로 더 굽음)
  add(g, box(0.026, 0.072, 0.028, magMat),  0, -0.128, -0.062, 0.30, 0, 0);
  // 탄창 바닥 플레이트
  add(g, box(0.024, 0.010, 0.026, magMat),  0, -0.164, -0.040, 0.30, 0, 0);

  // ── 피스톨 그립 (갈색 나무, 이미지처럼 경사진 형태) ──
  add(g, box(0.032, 0.090, 0.028, woodGrip), 0, -0.068, 0.038, -0.08, 0, 0);
  // 방아쇠 울
  add(g, box(0.028, 0.008, 0.048, dm), 0, -0.034, 0.018);

  // ── 나무 개머리판 (이미지처럼 두껍고 부드러운 곡선) ──
  // 메인 개머리판
  add(g, box(0.042, 0.048, 0.190, woodStock), 0, -0.006, 0.160, 0.06, 0, 0);
  // 개머리판 뺨 받침 (위쪽)
  add(g, box(0.038, 0.022, 0.100, woodStock), 0,  0.024, 0.192, 0.06, 0, 0);
  // 개머리판 끝부분 (버트플레이트, 검은 금속)
  add(g, box(0.040, 0.058, 0.008, dm),        0, -0.004, 0.258, 0.06, 0, 0);

  // ── 리시버 후방 가늠쇠 ──
  add(g, box(0.022, 0.016, 0.008, m), 0, 0.034, 0.010);

  // ── 조정간 (오른쪽 리시버 외부) ──
  add(g, box(0.004, 0.035, 0.012, dm), 0.026, 0.002, 0.010);
}

// ── Dragunov SVD: 다크 스틸 리시버 + 밝은 자작나무 원목 ──
function buildSVD(g, skinColor) {
  const svdM  = new THREE.MeshStandardMaterial({ color: 0x1e1e1e, metalness: 0.88, roughness: 0.22 });
  const birch = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.84, metalness: 0.02 });
  const bm    = M.barrel();
  add(g, box(0.042, 0.042, 0.460, svdM), 0, 0, -0.148);
  add(g, cyl(0.008, 0.008, 0.460, 8, bm), 0, 0.010, -0.382, Math.PI / 2, 0, 0);
  add(g, box(0.026, 0.102, 0.026, svdM), 0, -0.072, -0.100);
  add(g, box(0.026, 0.025, 0.210, birch), 0, 0, 0.155);
  add(g, box(0.034, 0.022, 0.140, birch), 0, -0.010, -0.220);
  add(g, box(0.030, 0.078, 0.026, birch), 0, -0.065, 0.040);
  // PSO-1 스코프 (올리브 그린)
  const scopeOlive = new THREE.MeshStandardMaterial({ color: 0x2a3520, metalness: 0.4, roughness: 0.6 });
  add(g, cyl(0.014, 0.014, 0.130, 8, scopeOlive), 0, 0.044, -0.082, Math.PI / 2, 0, 0);
  add(g, cyl(0.015, 0.015, 0.004, 8, M.lens()), 0, 0.044, -0.148, Math.PI / 2, 0, 0);
}

// ── AWM: 올리브 드랩(OD) 섀시 + 매트 블랙 금속 ──
function buildAWM(g, skinColor) {
  const odGreen  = new THREE.MeshStandardMaterial({ color: 0x3a4628, metalness: 0.12, roughness: 0.88 });
  const blkM     = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.88, roughness: 0.22 });
  const muzzleM  = new THREE.MeshStandardMaterial({ color: 0x606060, metalness: 0.92, roughness: 0.15 });
  const bipodM   = new THREE.MeshStandardMaterial({ color: 0x505050, metalness: 0.88, roughness: 0.25 });
  const bm       = M.barrel();
  add(g, box(0.046, 0.042, 0.420, odGreen), 0, 0, -0.125);
  add(g, cyl(0.011, 0.011, 0.420, 8, bm), 0, 0.012, -0.360, Math.PI / 2, 0, 0);
  add(g, box(0.036, 0.030, 0.058, muzzleM), 0, 0.012, -0.570);
  add(g, box(0.030, 0.064, 0.030, blkM), 0, -0.054, -0.052);
  add(g, box(0.038, 0.082, 0.034, odGreen), 0, -0.068, 0.020);
  add(g, box(0.040, 0.055, 0.225, odGreen), 0, -0.004, 0.160);
  add(g, cyl(0.019, 0.019, 0.195, 8, blkM), 0, 0.054, -0.080, Math.PI / 2, 0, 0);
  add(g, cyl(0.020, 0.020, 0.004, 8, M.lens()), 0, 0.054, -0.178, Math.PI / 2, 0, 0);
  [[-0.025, 0.3], [0.025, -0.3]].forEach(([ox, rz]) =>
    add(g, cyl(0.005, 0.005, 0.105, 6, bipodM), ox, -0.062, -0.300, 0, 0, rz)
  );
}

// ── Barrett M82: 매트 블랙 + 다크 그레이 ──
function buildBarrett(g, skinColor) {
  const blkM   = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, metalness: 0.86, roughness: 0.26 });
  const grayM  = new THREE.MeshStandardMaterial({ color: 0x303030, metalness: 0.80, roughness: 0.35 });
  const muzzleM= new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.92, roughness: 0.15 });
  const bipodM = new THREE.MeshStandardMaterial({ color: 0x585858, metalness: 0.90, roughness: 0.20 });
  const bm     = M.barrel();
  add(g, box(0.062, 0.058, 0.425, blkM), 0, 0, -0.122);
  add(g, cyl(0.015, 0.015, 0.465, 8, bm), 0, 0.012, -0.378, Math.PI / 2, 0, 0);
  add(g, box(0.038, 0.034, 0.060, muzzleM), 0, 0.012, -0.610);
  add(g, box(0.042, 0.108, 0.036, grayM), 0, -0.080, -0.065);
  add(g, box(0.040, 0.084, 0.034, blkM), 0, -0.068, 0.040);
  add(g, box(0.040, 0.042, 0.185, blkM), 0, 0.000, 0.185);
  add(g, cyl(0.022, 0.022, 0.215, 8, blkM), 0, 0.062, -0.062, Math.PI / 2, 0, 0);
  add(g, cyl(0.023, 0.023, 0.004, 8, M.lens()), 0, 0.062, -0.170, Math.PI / 2, 0, 0);
  [[-0.030, 0.28], [0.030, -0.28]].forEach(([ox, rz]) =>
    add(g, cyl(0.005, 0.005, 0.110, 6, bipodM), ox, -0.070, -0.300, 0, 0, rz)
  );
}

// ── M24: OD 합성 개머리판 + 매트 블랙 금속 + 실버 볼트 ──
function buildM24(g, skinColor) {
  const blkM   = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, metalness: 0.88, roughness: 0.22 });
  const stockM = new THREE.MeshStandardMaterial({ color: 0x4a5a38, roughness: 0.88, metalness: 0.05 });
  const boltM  = new THREE.MeshStandardMaterial({ color: 0x707070, metalness: 0.92, roughness: 0.15 });
  const bm     = M.barrel();
  add(g, box(0.042, 0.040, 0.395, blkM), 0, 0, -0.105);
  add(g, cyl(0.009, 0.009, 0.395, 8, bm), 0, 0.010, -0.328, Math.PI / 2, 0, 0);
  add(g, cyl(0.005, 0.005, 0.042, 6, boltM), 0.028, 0.018, 0.020, 0, 0, Math.PI / 2);
  add(g, sphere(0.010, 6, boltM), 0.050, 0.018, 0.020);
  add(g, box(0.026, 0.048, 0.026, blkM), 0, -0.042, -0.052);
  add(g, box(0.038, 0.042, 0.228, stockM), 0, -0.008, 0.145);
  add(g, box(0.034, 0.075, 0.028, stockM), 0, -0.062, 0.038);
  add(g, cyl(0.015, 0.015, 0.168, 8, blkM), 0, 0.044, -0.072, Math.PI / 2, 0, 0);
  add(g, cyl(0.016, 0.016, 0.004, 8, M.lens()), 0, 0.044, -0.156, Math.PI / 2, 0, 0);
}

// ── UZI: 올블랙 컴팩트 SMG ──
function buildUZI(g, skinColor) {
  const blk  = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, metalness: 0.86, roughness: 0.26 });
  const bm   = M.barrel();
  const handM = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.08 });
  add(g, box(0.048, 0.040, 0.195, blk), 0, 0, -0.055);
  add(g, cyl(0.007, 0.007, 0.155, 8, bm), 0, 0.010, -0.173, Math.PI/2, 0, 0);
  add(g, box(0.026, 0.092, 0.020, blk), 0, -0.058, 0.022);
  add(g, box(0.036, 0.070, 0.024, handM), 0, -0.053, 0.022);
  add(g, box(0.036, 0.013, 0.115, blk), 0, 0.005, 0.095);
  add(g, box(0.032, 0.026, 0.058, blk), 0, -0.016, -0.080);
}

// ── M4A1: 올블랙 어설트 라이플 ──
function buildM4A1(g, skinColor) {
  const blk  = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, metalness: 0.82, roughness: 0.28 });
  const poly = new THREE.MeshStandardMaterial({ color: 0x252525, metalness: 0.15, roughness: 0.90 });
  const bm   = M.barrel();
  const handM = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.08 });
  add(g, box(0.044, 0.042, 0.300, blk), 0, 0, -0.080);
  add(g, cyl(0.007, 0.007, 0.310, 8, bm), 0, 0.010, -0.255, Math.PI/2, 0, 0);
  add(g, box(0.028, 0.090, 0.022, blk), 0, -0.063, -0.018, 0.05, 0, 0);
  add(g, box(0.036, 0.080, 0.030, handM), 0, -0.063, 0.055);
  add(g, box(0.036, 0.028, 0.148, blk), 0, 0.002, 0.135);
  add(g, box(0.042, 0.030, 0.138, poly), 0, -0.005, -0.148);
  add(g, box(0.044, 0.012, 0.198, blk), 0, 0.028, -0.053);
  add(g, box(0.020, 0.018, 0.028, blk), 0, 0.010, -0.395);
}

// ── FAMAS: 불펍 어설트 라이플 (프랑스제) ──
function buildFAMAS(g, skinColor) {
  const grayM = new THREE.MeshStandardMaterial({ color: 0x2a2f2a, metalness: 0.25, roughness: 0.88 });
  const blk   = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.85, roughness: 0.26 });
  const bm    = M.barrel();
  const handM = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.08 });
  add(g, box(0.048, 0.050, 0.375, grayM), 0, 0, -0.018);
  add(g, cyl(0.007, 0.007, 0.345, 8, bm), 0, 0.012, -0.215, Math.PI/2, 0, 0);
  add(g, box(0.026, 0.082, 0.022, blk), 0, -0.056, 0.020, 0.05, 0, 0);
  add(g, box(0.036, 0.068, 0.028, handM), 0, -0.052, -0.095);
  add(g, box(0.024, 0.020, 0.195, grayM), 0, 0.038, -0.002);
  add(g, box(0.008, 0.014, 0.010, blk), 0, 0.052, -0.100);
  add(g, box(0.008, 0.014, 0.010, blk), 0, 0.052,  0.088);
}

// ── Remington 870: 펌프 샷건 ──
function buildRemington870(g, skinColor) {
  const blk  = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.86, roughness: 0.24 });
  const woodM = new THREE.MeshStandardMaterial({ color: 0x5c3210, roughness: 0.88, metalness: 0.02 });
  const bm   = M.barrel();
  const handM = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.08 });
  add(g, box(0.046, 0.044, 0.278, blk), 0, 0, -0.068);
  add(g, cyl(0.012, 0.012, 0.455, 8, bm), 0, 0.012, -0.323, Math.PI/2, 0, 0);
  const tube = new THREE.MeshStandardMaterial({ color: 0x282828, metalness: 0.88, roughness: 0.22 });
  add(g, cyl(0.008, 0.008, 0.335, 8, tube), 0, -0.012, -0.285, Math.PI/2, 0, 0);
  add(g, box(0.040, 0.048, 0.218, woodM), 0, -0.002, 0.155);
  add(g, box(0.042, 0.030, 0.092, woodM), 0, -0.005, -0.185);
  add(g, box(0.036, 0.076, 0.028, handM), 0, -0.060, 0.040);
}

// ── SPAS-12: 세미오토 샷건 ──
function buildSPAS12(g, skinColor) {
  const blk  = new THREE.MeshStandardMaterial({ color: 0x1e1e1e, metalness: 0.85, roughness: 0.26 });
  const bm   = M.barrel();
  const handM = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.08 });
  add(g, box(0.054, 0.050, 0.278, blk), 0, 0, -0.070);
  add(g, cyl(0.013, 0.013, 0.438, 8, bm), 0, 0.012, -0.308, Math.PI/2, 0, 0);
  add(g, cyl(0.010, 0.010, 0.338, 8, blk), 0, -0.012, -0.265, Math.PI/2, 0, 0);
  add(g, box(0.036, 0.020, 0.182, blk), 0, 0.010, 0.175);
  add(g, box(0.036, 0.013, 0.044, blk), 0, -0.018, 0.262);
  add(g, box(0.040, 0.083, 0.032, handM), 0, -0.063, 0.040);
  add(g, box(0.050, 0.028, 0.088, blk), 0, -0.005, -0.183);
}

// ── M249 SAW: 경기관총 ──
function buildM249(g, skinColor) {
  const blk  = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, metalness: 0.85, roughness: 0.26 });
  const tan  = new THREE.MeshStandardMaterial({ color: 0x8a7040, roughness: 0.88, metalness: 0.05 });
  const bm   = M.barrel();
  const handM = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.08 });
  add(g, box(0.058, 0.050, 0.418, blk), 0, 0, -0.118);
  add(g, cyl(0.010, 0.010, 0.478, 8, bm), 0, 0.012, -0.368, Math.PI/2, 0, 0);
  add(g, box(0.055, 0.063, 0.063, tan), 0, -0.060, -0.018);
  add(g, box(0.038, 0.080, 0.032, handM), 0, -0.063, 0.065);
  add(g, box(0.040, 0.030, 0.188, blk), 0, 0.002, 0.178);
  add(g, box(0.050, 0.030, 0.158, tan), 0, -0.005, -0.193);
  const bipodM = new THREE.MeshStandardMaterial({ color: 0x404040, metalness: 0.88, roughness: 0.25 });
  [[-0.028, 0.3], [0.028, -0.3]].forEach(([ox, rz]) =>
    add(g, cyl(0.005, 0.005, 0.108, 6, bipodM), ox, -0.066, -0.308, 0, 0, rz)
  );
}

// ── M134 Minigun: 6연장 회전총 ──
function buildMinigun(g, skinColor) {
  const blk  = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.92, roughness: 0.18 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x282828, metalness: 0.85, roughness: 0.25 });
  const bm   = M.barrel();
  const handM = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.08 });
  add(g, cyl(0.020, 0.020, 0.438, 8, blk), 0, 0.005, -0.195, Math.PI/2, 0, 0);
  [[0, 0.038], [0.033, 0.019], [0.033, -0.019], [0, -0.038], [-0.033, -0.019], [-0.033, 0.019]]
    .forEach(([ox, oy]) => add(g, cyl(0.007, 0.007, 0.438, 6, bm), ox, oy, -0.195, Math.PI/2, 0, 0));
  const ring = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.88, roughness: 0.22 });
  add(g, cyl(0.052, 0.052, 0.018, 12, ring), 0, 0.005, -0.398, Math.PI/2, 0, 0);
  add(g, cyl(0.052, 0.052, 0.018, 12, ring), 0, 0.005, -0.198, Math.PI/2, 0, 0);
  add(g, box(0.082, 0.058, 0.088, dark), 0, -0.053, 0.020);
  add(g, box(0.038, 0.073, 0.030, handM), -0.028, -0.053, 0.020);
  add(g, box(0.038, 0.073, 0.030, handM),  0.028, -0.053, 0.020);
  const ammoBox = new THREE.MeshStandardMaterial({ color: 0x2a3018, roughness: 0.88, metalness: 0.05 });
  add(g, box(0.065, 0.078, 0.098, ammoBox), 0, -0.073, -0.088);
}

// ── CheyTac Intervention: 초장거리 볼트액션 ──
function buildIntervention(g, skinColor) {
  const blk    = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.88, roughness: 0.22 });
  const chassis= new THREE.MeshStandardMaterial({ color: 0x222820, metalness: 0.18, roughness: 0.88 });
  const bm     = M.barrel();
  const muzzM  = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.92, roughness: 0.15 });
  const boltM  = new THREE.MeshStandardMaterial({ color: 0x606060, metalness: 0.92, roughness: 0.15 });
  add(g, box(0.044, 0.042, 0.418, blk), 0, 0, -0.106);
  add(g, cyl(0.011, 0.011, 0.518, 8, bm), 0, 0.012, -0.398, Math.PI/2, 0, 0);
  add(g, box(0.030, 0.028, 0.060, muzzM), 0, 0.012, -0.655);
  add(g, cyl(0.006, 0.006, 0.048, 6, boltM), 0.032, 0.018, 0.022, 0, 0, Math.PI/2);
  add(g, sphere(0.013, 6, boltM), 0.056, 0.018, 0.022);
  add(g, box(0.028, 0.052, 0.028, blk), 0, -0.038, -0.048);
  add(g, box(0.040, 0.045, 0.232, chassis), 0, -0.005, 0.140);
  add(g, box(0.034, 0.076, 0.028, chassis), 0, -0.060, 0.040);
  add(g, cyl(0.022, 0.022, 0.248, 8, blk), 0, 0.058, -0.078, Math.PI/2, 0, 0);
  add(g, cyl(0.023, 0.023, 0.005, 8, M.lens()), 0, 0.058, -0.204, Math.PI/2, 0, 0);
}

// ── VSS Vintorez: 통합소음기 저격/AR 혼합 ──
function buildVSS(g, skinColor) {
  const blk  = new THREE.MeshStandardMaterial({ color: 0x1e1e1e, metalness: 0.85, roughness: 0.26 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.84, metalness: 0.02 });
  const supM = new THREE.MeshStandardMaterial({ color: 0x252525, metalness: 0.78, roughness: 0.40 });
  const bm   = M.barrel();
  add(g, box(0.040, 0.040, 0.318, blk), 0, 0, -0.082);
  add(g, cyl(0.018, 0.018, 0.278, 10, supM), 0, 0.012, -0.270, Math.PI/2, 0, 0);
  add(g, cyl(0.007, 0.007, 0.278, 8, bm),   0, 0.012, -0.270, Math.PI/2, 0, 0);
  add(g, box(0.024, 0.068, 0.022, blk), 0, -0.050, -0.033, 0.08, 0, 0);
  add(g, box(0.030, 0.030, 0.208, wood), 0, 0.002, 0.153);
  add(g, box(0.030, 0.070, 0.025, wood), 0, -0.053, 0.040);
  const scopeOlive = new THREE.MeshStandardMaterial({ color: 0x2a3520, metalness: 0.4, roughness: 0.6 });
  add(g, cyl(0.013, 0.013, 0.123, 8, scopeOlive), 0, 0.040, -0.066, Math.PI/2, 0, 0);
  add(g, cyl(0.014, 0.014, 0.004, 8, M.lens()), 0, 0.040, -0.129, Math.PI/2, 0, 0);
}

// ── Thompson M1928: WW2 드럼탄창 SMG ──
function buildThompson(g, skinColor) {
  const blk  = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.80, roughness: 0.30 });
  const woodM = new THREE.MeshStandardMaterial({ color: 0x6b3a1f, roughness: 0.88, metalness: 0.02 });
  const bm   = M.barrel();
  const finM = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.88, roughness: 0.22 });
  const handM = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.08 });
  add(g, box(0.048, 0.046, 0.298, blk), 0, 0, -0.080);
  add(g, cyl(0.011, 0.011, 0.218, 8, bm), 0, 0.012, -0.198, Math.PI/2, 0, 0);
  for (let i = 0; i < 5; i++)
    add(g, cyl(0.014, 0.014, 0.008, 8, finM), 0, 0.012, -0.123 - i * 0.022, Math.PI/2, 0, 0);
  const drum = new THREE.MeshStandardMaterial({ color: 0x181818, metalness: 0.85, roughness: 0.28 });
  add(g, cyl(0.042, 0.042, 0.030, 12, drum), 0, -0.070, -0.020, Math.PI/2, 0, 0);
  add(g, box(0.030, 0.080, 0.022, woodM), 0, -0.053, -0.108);
  add(g, box(0.032, 0.083, 0.025, woodM), 0, -0.058, 0.045);
  add(g, box(0.040, 0.046, 0.193, woodM), 0, -0.002, 0.173);
}

// ─── 모델 빌더 맵 ─────────────────────────────────────────────
function buildUltimateRifle(g, skinColor) {
  const gold   = new THREE.MeshStandardMaterial({ color:0xffd700, metalness:1.0, roughness:0.05, emissive:0xffaa00, emissiveIntensity:0.4 });
  const goldD  = new THREE.MeshStandardMaterial({ color:0xb8860b, metalness:1.0, roughness:0.10, emissive:0xff6600, emissiveIntensity:0.3 });
  const cyan   = new THREE.MeshStandardMaterial({ color:0x00ffff, metalness:0.5, roughness:0.05, emissive:0x00ccff, emissiveIntensity:0.9, transparent:true, opacity:0.92 });
  const white  = new THREE.MeshStandardMaterial({ color:0xffffff, metalness:0.8, roughness:0.1, emissive:0xffffff, emissiveIntensity:0.6 });
  const skin   = new THREE.MeshLambertMaterial({ color: skinColor });

  const p = (mesh, x, y, z) => { mesh.position.set(x, y, z); g.add(mesh); return mesh; };
  const b = (w,h,d,mat) => new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
  const c = (r,h,s=12) => new THREE.Mesh(new THREE.CylinderGeometry(r*0.9,r,h,s), gold);

  // 손
  p(b(0.028,0.050,0.060, skin),  0.000,-0.065,-0.020);

  // 총몸 (두껍고 웅장한 황금 바디)
  p(b(0.120,0.045,0.300, gold),  0.000, 0.000, -0.050);
  p(b(0.100,0.035,0.260, goldD), 0.000,-0.002, -0.045);
  // 상단 레일 (사이안 발광)
  p(b(0.018,0.022,0.290, cyan),  0.000, 0.030, -0.050);
  // 총열 (길고 굵음)
  p(b(0.022,0.022,0.420, gold),  0.000, 0.010,  0.120);
  // 총구 (사이안 링 3개)
  for (let i=0;i<3;i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018,0.005,8,16), cyan);
    ring.position.set(0, 0.010, 0.315+i*0.015); ring.rotation.y=Math.PI/2; g.add(ring);
  }
  // 개머리판 (두껍고 황금)
  p(b(0.095,0.050,0.130, gold),  0.000,-0.005, -0.230);
  p(b(0.080,0.030,0.100, goldD), 0.000,-0.005, -0.235);
  // 손잡이
  p(b(0.030,0.075,0.040, goldD), 0.008,-0.052, -0.060);
  // 탄창 (육각형 느낌 — 넓고 웅장)
  p(b(0.040,0.095,0.055, gold),  0.000,-0.065, -0.020);
  // 스코프 (크고 발광)
  p(b(0.025,0.025,0.150, goldD), 0.000, 0.048, -0.020);
  const scopeL = new THREE.Mesh(new THREE.CylinderGeometry(0.013,0.015,0.025,12), cyan);
  scopeL.rotation.z=Math.PI/2; scopeL.position.set(0,0.048,0.055); g.add(scopeL);
  const scopeR = new THREE.Mesh(new THREE.CylinderGeometry(0.013,0.015,0.025,12), cyan);
  scopeR.rotation.z=Math.PI/2; scopeR.position.set(0,0.048,-0.095); g.add(scopeR);
  // 에너지 코어 (발광 구체)
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.018,10,10), white);
  core.position.set(0, 0.000, -0.050); g.add(core);
  // 총열 아래 언더배럴 (황금)
  p(b(0.018,0.018,0.200, goldD), 0.000,-0.018,  0.050);
}

const BUILDERS = {
  glock17: buildGlock17, mauser: buildMauser, deagle: buildDeagle,
  mp5: buildMP5,         ak47: buildAK47,
  svd: buildSVD,         awm: buildAWM, barrett: buildBarrett, m24: buildM24,
  // 추가 10종
  uzi: buildUZI,         m4a1: buildM4A1,     famas: buildFAMAS,
  remington870: buildRemington870, spas12: buildSPAS12,
  m249: buildM249,       minigun: buildMinigun,
  intervention: buildIntervention, vss: buildVSS, thompson: buildThompson,
  ultimateRifle: buildUltimateRifle,
};

export function buildGunModel(id, skinColor) {
  const g = new THREE.Group();
  const fn = BUILDERS[id];
  if (fn) fn(g, skinColor);
  // 그림자 활성화
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 999; o.material.depthTest = false; } });
  return g;
}

// ─── 총성 사운드 엔진 (Web Audio API) ──────────────────────────
class GunSoundEngine {
  constructor() {
    this._ctx = null;
  }

  _getCtx() {
    if (!this._ctx) this._ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this._ctx.state === 'suspended') this._ctx.resume();
    return this._ctx;
  }

  /**
   * type: 'pistol' | 'smg' | 'rifle' | 'sniper'
   */
  play(type = 'pistol') {
    try {
      const ctx = this._getCtx();
      const now = ctx.currentTime;

      // ── 공통: 화이트 노이즈 버스트 ──
      const bufLen = ctx.sampleRate * 0.18;
      const buf    = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data   = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

      const src = ctx.createBufferSource();
      src.buffer = buf;

      // ── 총기 종류별 파라미터 ──
      const params = {
        pistol: { gainPeak: 2.2, gainDecay: 0.08, filterFreq: 2200, bodyFreq: 120, bodyGain: 1.6, bodyDecay: 0.12 },
        smg:    { gainPeak: 1.8, gainDecay: 0.06, filterFreq: 2800, bodyFreq: 100, bodyGain: 1.2, bodyDecay: 0.09 },
        rifle:  { gainPeak: 3.2, gainDecay: 0.10, filterFreq: 1800, bodyFreq: 80,  bodyGain: 2.5, bodyDecay: 0.18 },
        sniper: { gainPeak: 4.5, gainDecay: 0.15, filterFreq: 1400, bodyFreq: 60,  bodyGain: 3.8, bodyDecay: 0.28 },
      }[type] ?? params?.pistol;

      // 노이즈 필터
      const filter = ctx.createBiquadFilter();
      filter.type            = 'bandpass';
      filter.frequency.value = params.filterFreq;
      filter.Q.value         = 0.8;

      // 노이즈 게인 엔벨로프 (빠른 어택, 빠른 감쇠)
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(params.gainPeak, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + params.gainDecay);

      src.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + params.gainDecay + 0.01);

      // ── 총기 몸통 울림 (사인파 저역) ──
      const osc = ctx.createOscillator();
      osc.type            = 'sine';
      osc.frequency.setValueAtTime(params.bodyFreq, now);
      osc.frequency.exponentialRampToValueAtTime(params.bodyFreq * 0.4, now + params.bodyDecay);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(params.bodyGain, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + params.bodyDecay);

      osc.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + params.bodyDecay + 0.01);

    } catch (e) { /* 오디오 컨텍스트 미지원 무시 */ }
  }
}

// 싱글턴 인스턴스
const _gunSound = new GunSoundEngine();

// 총기 ID → 사운드 타입 매핑
const GUN_SOUND_TYPE = {
  glock17: 'pistol', mauser: 'pistol', deagle: 'pistol',
  mp5:     'smg',    ak47:   'rifle',
  svd:     'sniper', awm:    'sniper', barrett: 'sniper', m24: 'sniper',
  // 추가 10종
  uzi:          'smg',
  m4a1:         'rifle',
  famas:        'rifle',
  remington870: 'pistol',   // 샷건 - 둔탁한 소리
  spas12:       'pistol',
  m249:         'rifle',
  minigun:      'smg',
  intervention: 'sniper',
  vss:          'smg',      // 소음기 - 조용
  thompson:     'smg',
};

// ─── WeaponSystem ─────────────────────────────────────────────
export class WeaponSystem {
  constructor(camera, effectsManager, skinColor) {
    this.camera   = camera;
    this.effects  = effectsManager;
    this.skinColor = skinColor;

    this.currentId = 'glock17';
    this.ammo    = {};
    this.reserve = {};
    for (const [id, d] of Object.entries(WEAPON_DEFS)) {
      this.ammo[id]    = d.magSize;
      this.reserve[id] = d.reserveAmmo;
    }

    this.lastFireTime    = 0;
    this.isReloading     = false;
    this._reloadTimer    = null;
    this.mouseHeld       = false;
    this._firedThisClick = false;

    this._group = null;
    this._switchGun('glock17');
  }

  get def() { return WEAPON_DEFS[this.currentId]; }

  _switchGun(id) {
    if (this._group) this.camera.remove(this._group);
    this._group = buildGunModel(id, this.skinColor);
    // 뷰모델 위치 (카메라 로컬 공간)
    this._group.position.set(0.13, -0.115, -0.30);
    this._group.rotation.y = -0.04;
    this.camera.add(this._group);
    this.currentId   = id;
    this.isReloading = false;
    if (this._reloadTimer) { clearTimeout(this._reloadTimer); this._reloadTimer = null; }
  }

  switchTo(id) {
    if (id === this.currentId || !WEAPON_DEFS[id]) return;
    this._switchGun(id);
  }

  onMouseDown() { this.mouseHeld = true; this._firedThisClick = false; }
  onMouseUp()   { this.mouseHeld = false; this._firedThisClick = false; }

  /** 발사 시도 → Raycaster 방향용 총알 정보 반환 or null */
  tryFire() {
    const def = this.def;
    const now = Date.now();

    if (this.isReloading) return null;
    if (!this.mouseHeld)  return null;
    if (now - this.lastFireTime < def.fireRate) return null;

    // 반자동: 이미 이 클릭에서 쐈으면 불가
    if (!def.auto && this._firedThisClick) return null;

    // 탄약 없으면 재장전
    if (this.ammo[this.currentId] <= 0) { this.startReload(); return null; }

    this.lastFireTime    = now;
    this._firedThisClick = true;
    this.ammo[this.currentId]--;

    // 총성
    _gunSound.play(GUN_SOUND_TYPE[this.currentId] ?? 'pistol');
    // 탄피 배출
    this.effects.ejectCasing(this.camera, def);
    // 머즐 플래시
    if (this._group) this.effects.spawnMuzzleFlash(this._group);
    // 반동
    this._recoil();

    // 발사 방향 계산 (spread 적용)
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    if (def.spread > 0) {
      dir.x += (Math.random() - 0.5) * def.spread;
      dir.y += (Math.random() - 0.5) * def.spread;
      dir.normalize();
    }
    return { origin: this.camera.position.clone(), direction: dir, def };
  }

  _recoil() {
    if (!this._group) return;
    const base = { x: 0.13, y: -0.115, z: -0.30 };
    this._group.position.z = base.z + 0.018;
    this._group.position.y = base.y - 0.006;
    setTimeout(() => {
      if (this._group) {
        this._group.position.set(base.x, base.y, base.z);
      }
    }, 90);
  }

  startReload() {
    if (this.isReloading) return;
    if (this.ammo[this.currentId] >= this.def.magSize) return;
    this.isReloading = true;
    this._reloadTimer = setTimeout(() => {
      this.ammo[this.currentId] = this.def.magSize; // 예비 탄약 무한
      this.isReloading  = false;
      this._reloadTimer = null;
    }, this.def.reloadTime);
  }

  getAmmoDisplay() {
    return {
      current:   this.ammo[this.currentId],
      reserve:   this.reserve[this.currentId],
      reloading: this.isReloading,
    };
  }

  dispose() {
    if (this._group) this.camera.remove(this._group);
    if (this._reloadTimer) clearTimeout(this._reloadTimer);
  }
}
