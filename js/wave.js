/**
 * 웨이브 관리: 시작 → 진행 → 클리어 → 대기 → 다음 웨이브
 * Stage = 10 웨이브마다 증가
 */

const WAVES_PER_STAGE = 10;
const INTER_WAVE_SEC  = 6;    // 웨이브 사이 대기 시간 (초)

export const WaveState = Object.freeze({
  IDLE:      'idle',       // 대기 (게임 시작 전)
  RUNNING:   'running',    // 웨이브 진행 중
  CLEARING:  'clearing',   // 클리어 직후 잠깐
  INTERMISSION: 'inter',   // 다음 웨이브 카운트다운
});

export class WaveManager {
  constructor(zombieManager, progression) {
    this.zombieMgr   = zombieManager;
    this.progression = progression;

    this.waveNumber  = 0;
    this.stage       = 1;
    this.state       = WaveState.IDLE;
    this.totalKills  = 0;

    this._interStart  = 0;
    this._interSec    = INTER_WAVE_SEC;

    // 콜백
    this.onWaveClear = null;    // (waveNumber, xpGained)
    this.onWaveStart = null;    // (waveNumber, stage)
    this.onStageUp   = null;    // (stage)
    this.onCountdown = null;    // (secsRemaining)
  }

  /** 첫 웨이브 시작 */
  startFirst(difficulty, mapHalf, palaceSpawnPoints = [], getPlayerPos = null, buildingAABBs = [], extraZombies = 0) {
    this._difficulty        = difficulty;
    this._mapHalf           = mapHalf;
    this._palaceSpawnPoints = palaceSpawnPoints;
    this._getPlayerPos      = getPlayerPos;
    this._buildingAABBs     = buildingAABBs;
    this._extraZombies      = extraZombies;
    this._startWave();
  }

  _startWave() {
    this.waveNumber++;
    const prevStage = this.stage;
    this.stage = Math.ceil(this.waveNumber / WAVES_PER_STAGE);
    if (this.stage > prevStage) {
      this.onStageUp?.(this.stage);
    }

    const playerPos = this._getPlayerPos ? this._getPlayerPos() : null;
    this.zombieMgr.spawnWave(
      this.waveNumber, this._difficulty,
      this._mapHalf, this._palaceSpawnPoints, playerPos, this._buildingAABBs,
      this._extraZombies ?? 0
    );
    this.state = WaveState.RUNNING;
    this.onWaveStart?.(this.waveNumber, this.stage);
  }

  /** 매 프레임 호출 */
  update(dt) {
    if (this.state === WaveState.RUNNING) {
      // 죽은 좀비 수집 → XP 추가
      const xp = this.zombieMgr.collectDead();
      if (xp > 0) {
        this.totalKills += Math.floor(xp / 50);
        const levelUps = this.progression.addXP(xp);
        // addXP returns levelUp array if method returns value; handled via callbacks
      }

      // 웨이브 클리어 체크
      if (this.zombieMgr.count === 0) {
        this._waveCleared();
      }
    }

    if (this.state === WaveState.INTERMISSION) {
      const elapsed = (performance.now() - this._interStart) / 1000;
      const remaining = Math.ceil(this._interSec - elapsed);
      this.onCountdown?.(remaining);

      if (elapsed >= this._interSec) {
        this._startWave();
      }
    }
  }

  _waveCleared() {
    this.state = WaveState.CLEARING;

    // 웨이브 클리어 보너스 XP
    const bonus = 200 + this.waveNumber * 80;
    const levelUps = this.progression.addXP(bonus);
    this.onWaveClear?.(this.waveNumber, bonus);

    // 잠시 후 카운트다운 시작
    setTimeout(() => {
      this._interStart = performance.now();
      this.state = WaveState.INTERMISSION;
    }, 1200);
  }

  get currentWave() { return this.waveNumber; }
  get currentStage() { return this.stage; }
  get isRunning()   { return this.state === WaveState.RUNNING; }
  get zombieCount() { return this.zombieMgr.count; }
}
