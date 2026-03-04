/**
 * 레벨(1~99), XP, 총기 해금 시스템
 */

export const MAX_LEVEL = 99;

/** 레벨 n에서 n+1이 되기 위해 필요한 누적 XP */
export function xpRequired(level) {
  return 80 + (level - 1) * 20;   // 레벨1→2: 80XP, 레벨2→3: 100XP, ...
}

/**
 * 레벨별 해금 총기 — 배열이면 동시 해금
 * 레벨 1: glock17 기본 지급
 * 레벨 2~10: 기존 총 + 신규 총 동시 해금
 * 레벨 11~: 남은 총 순서대로
 */
export const LEVEL_UNLOCKS = {
  2:  ['mauser',   'uzi'],
  3:  ['deagle',   'm4a1'],
  4:  ['mp5',      'famas'],
  5:  ['ak47',     'remington870'],
  6:  ['svd',      'spas12'],
  7:  ['awm',      'm249'],
  8:  ['barrett',  'minigun'],
  9:  ['m24',      'intervention'],
  10: ['vss',      'thompson'],
};

export const SKIN_COLORS = {
  default: 0xc8a882,
  black:   0x2c2c2c,
  camo:    0x556b2f,
  red:     0x8b1a1a,
  gold:    0xb8860b,
};

export class Progression {
  constructor() {
    this.level = 1;
    this.xp = 0;
    this.xpToNext = xpRequired(1);
    this.totalKills = 0;
    this.unlockedGuns = new Set(['glock17']);
    this.onLevelUp = null;   // callback(level, unlockedGunId|null)
    this.onUnlock  = null;   // callback(gunId)
  }

  /** XP 추가. 레벨업 발생 시 콜백 호출 */
  addXP(amount) {
    if (this.level >= MAX_LEVEL) return;
    this.xp += amount;

    while (this.level < MAX_LEVEL && this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.xpToNext = xpRequired(this.level);

      // 배열·단일 문자열 모두 처리
      const entry    = LEVEL_UNLOCKS[this.level] ?? null;
      const gunList  = entry ? (Array.isArray(entry) ? entry : [entry]) : [];
      const firstNew = gunList.find(id => !this.unlockedGuns.has(id)) ?? null;

      for (const id of gunList) {
        if (!this.unlockedGuns.has(id)) {
          this.unlockedGuns.add(id);
          this.onUnlock?.(id);
        }
      }
      this.onLevelUp?.(this.level, firstNew);
    }

    if (this.level >= MAX_LEVEL) this.xp = 0;
  }

  get xpPercent() {
    if (this.level >= MAX_LEVEL) return 1;
    return Math.min(this.xp / this.xpToNext, 1);
  }

  hasGun(id) {
    return this.unlockedGuns.has(id);
  }

  /** 해금된 총기 배열 (순서 보존) */
  unlockedList() {
    return [...this.unlockedGuns];
  }

  reset() {
    this.level = 1;
    this.xp = 0;
    this.xpToNext = xpRequired(1);
    this.totalKills = 0;
    this.unlockedGuns = new Set(['glock17']);
  }
}
