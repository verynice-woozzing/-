/**
 * 진입점: 시작 화면, HUD 업데이트, 화면 전환
 */
import { Game } from './game.js';
import { WEAPON_DEFS } from './weapon.js';

// ─── DOM 참조 ────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const startScreen    = $('start-screen');
const hud            = $('hud');
const waveBanner     = $('wave-banner');
const levelupBanner  = $('levelup-banner');
const lockOverlay    = $('lock-overlay');
const pauseScreen    = $('pause-screen');
const gameoverScreen = $('gameover-screen');
const unlockToast    = $('unlock-toast');

const playerNameInput = $('player-name-input');
const skinGrid  = $('skin-grid');
const diffGrid  = $('diff-grid');
const startBtn  = $('start-btn');
const resumeBtn = $('resume-btn');
const quitBtn   = $('quit-btn');
const retryBtn  = $('retry-btn');
const gomenuBtn = $('gomenu-btn');

// HUD 요素
const hudWave    = $('hud-wave');
const hudStage   = $('hud-stage');
const hudKills   = $('hud-kills');
const hudZombies = $('hud-zombies');
const hudLevel   = $('hud-level');
const xpFill     = $('xp-fill');
const xpCur      = $('xp-cur');
const xpMax      = $('xp-max');
const hpFill     = $('hp-fill');
const hpText     = $('hp-text');
const ammoCur    = $('ammo-cur');
const ammoRes    = $('ammo-res');
const weaponName = $('weapon-name');
const reloadInd  = $('reload-indicator');

// 배너
const bannerXP   = $('banner-xp');
const bannerCd   = $('banner-cd');
const levelupNum = $('levelup-num');
const unlockText = $('unlock-text');
const toastGun   = $('toast-gun-name');

// 게임오버
const goLevel       = $('go-level');
const goWave        = $('go-wave');
const goKills       = $('go-kills');
const goPlayerName  = $('go-player-name');
const goScoreDisp   = $('go-score-display');
const goRankBadge   = $('go-rank-badge');
const goRankNum     = $('go-rank-num');
const scoreboardList = $('scoreboard-list');
const clearScoresBtn = $('clear-scores-btn');

// ─── 스코어보드 (localStorage) ───────────────────────────────
const SCORES_KEY = 'zombieSurvival_scores_v1';

function loadScores() {
  try { return JSON.parse(localStorage.getItem(SCORES_KEY)) || []; }
  catch { return []; }
}
function saveScores(list) {
  localStorage.setItem(SCORES_KEY, JSON.stringify(list));
}
function calcScore(kills, wave, level) {
  return kills * 100 + wave * 300 + level * 150;
}
function addScore(entry) {
  const list = loadScores();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  list.splice(10); // 상위 10개만 보관
  saveScores(list);
  return list.findIndex(e => e === entry) + 1; // 1-based rank (entry가 같은 객체 참조)
}
function renderScoreboard(currentEntry) {
  const list = loadScores();
  if (list.length === 0) {
    scoreboardList.innerHTML = '<div class="sb-empty">기록이 없습니다.</div>';
    return;
  }
  scoreboardList.innerHTML = list.map((e, i) => {
    const isMe = currentEntry && e === currentEntry;
    const rankIcons = ['🥇','🥈','🥉'];
    const rankStr = i < 3
      ? `<span class="sb-col-rank gold-rank">${rankIcons[i]}</span>`
      : `<span class="sb-col-rank">${i + 1}</span>`;
    const cls = isMe ? 'sb-row sb-me' : (i === 0 ? 'sb-row sb-top1' : 'sb-row');
    const diff = { easy:'쉬움', normal:'보통', hard:'어려움', nightmare:'나이트메어' }[e.diff] ?? e.diff;
    return `<div class="${cls}">
      ${rankStr}
      <span class="sb-col-name" title="${e.name}">${e.name} <small style="opacity:.5;font-size:.65rem">${diff}</small></span>
      <span class="sb-col-score">${e.score.toLocaleString()}</span>
      <span class="sb-col-info">W${e.wave} / ${e.kills}킬</span>
    </div>`;
  }).join('');
}

clearScoresBtn.addEventListener('click', () => {
  if (confirm('모든 기록을 삭제하시겠습니까?')) {
    saveScores([]);
    renderScoreboard(null);
  }
});

// ─── BGM ──────────────────────────────────────────────────────
const bgm = new Audio('../Apocalypse_Threshold.mp3');
bgm.loop   = true;
bgm.volume = 0.45;

function bgmPlay()  { bgm.play().catch(() => {}); }
function bgmStop()  { bgm.pause(); bgm.currentTime = 0; }
function bgmPause() { bgm.pause(); }
function bgmResume(){ bgm.play().catch(() => {}); }

// ─── 상태 ─────────────────────────────────────────────────────
let selectedSkin = 'default';
let selectedDiff = 'normal';
let selectedMap  = 'city';
let game = null;
let _waveBannerTimer = null;
let _levelupTimer    = null;
let _toastTimer      = null;

// ─── 시작 화면 이벤트 ─────────────────────────────────────────
skinGrid.querySelectorAll('.skin-item').forEach(el => {
  el.addEventListener('click', () => {
    skinGrid.querySelectorAll('.skin-item').forEach(e => e.classList.remove('active'));
    el.classList.add('active');
    selectedSkin = el.dataset.skin;
  });
});

diffGrid.querySelectorAll('.diff-btn').forEach(el => {
  el.addEventListener('click', () => {
    diffGrid.querySelectorAll('.diff-btn').forEach(e => e.classList.remove('active'));
    el.classList.add('active');
    selectedDiff = el.dataset.diff;
  });
});

document.getElementById('map-grid').querySelectorAll('.map-card').forEach(el => {
  el.addEventListener('click', () => {
    document.getElementById('map-grid').querySelectorAll('.map-card').forEach(e => e.classList.remove('active'));
    el.classList.add('active');
    selectedMap = el.dataset.map;
  });
});

startBtn.addEventListener('click', () => startGame());

// ─── 일시정지 / 재개 ───────────────────────────────────────────
resumeBtn.addEventListener('click', () => {
  pauseScreen.classList.add('hidden');
  game?.player.lock();
  bgmResume();
});

quitBtn.addEventListener('click', () => {
  pauseScreen.classList.add('hidden');
  destroyGame();
  showStartScreen();
});

// ─── 게임오버 ─────────────────────────────────────────────────
retryBtn.addEventListener('click', () => {
  gameoverScreen.classList.add('hidden');
  destroyGame();
  startGame();
});

gomenuBtn.addEventListener('click', () => {
  gameoverScreen.classList.add('hidden');
  destroyGame();
  showStartScreen();
});

// 포인터 락 해제 오버레이 클릭 → 재개
lockOverlay.addEventListener('click', () => {
  if (game && !game._paused) {
    lockOverlay.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    game.player.lock();
  }
});

// ─── 게임 시작 ────────────────────────────────────────────────
function startGame() {
  destroyGame();
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');

  game = new Game({ difficulty: selectedDiff, skin: selectedSkin, map: selectedMap });
  window.game = game; // 테스트용으로 전역 노출

  // HUD 업데이트
  game.onHUDUpdate = (data) => {
    hudWave.textContent    = data.wave;
    hudStage.textContent   = data.stage;
    hudKills.textContent   = data.kills;
    hudZombies.textContent = data.zombies;
    hudLevel.textContent   = data.level;
    xpFill.style.width     = `${(data.xpPct * 100).toFixed(1)}%`;
    xpCur.textContent      = data.xpCur;
    xpMax.textContent      = data.xpMax;

    const hpPct = data.hp / data.maxHp;
    hpFill.style.width = `${(hpPct * 100).toFixed(1)}%`;
    // 체력 색상: 높으면 초록, 낮으면 빨간
    hpFill.style.background = hpPct > 0.5
      ? 'linear-gradient(90deg,#2a9d5c,#57cc85)'
      : hpPct > 0.25
        ? 'linear-gradient(90deg,#e07030,#f4a261)'
        : 'linear-gradient(90deg,#c1121f,#e63946)';
    hpText.textContent = `${data.hp} / ${data.maxHp}`;

    ammoCur.textContent    = data.ammo;
    ammoRes.textContent    = '∞';
    weaponName.textContent = data.weaponName;
    if (data.reloading) {
      reloadInd.classList.remove('hidden');
    } else {
      reloadInd.classList.add('hidden');
    }
  };

  // 웨이브 클리어 배너
  game.onWaveClear = (waveNum, xp) => {
    bannerXP.textContent = `+${xp} XP`;
    waveBanner.classList.remove('hidden');
    if (_waveBannerTimer) clearTimeout(_waveBannerTimer);
    _waveBannerTimer = setTimeout(() => waveBanner.classList.add('hidden'), 5500);
  };

  // 카운트다운
  game.onCountdown = (secs) => {
    bannerCd.textContent = secs;
    if (secs <= 0) waveBanner.classList.add('hidden');
  };

  // 레벨업 배너
  game.onLevelUp = (level, unlocked) => {
    levelupNum.textContent = `레벨 ${level}`;
    unlockText.textContent = unlocked
      ? `🔓 ${WEAPON_DEFS[unlocked]?.name ?? unlocked} 해금!`
      : '';
    levelupBanner.classList.remove('hidden');
    if (_levelupTimer) clearTimeout(_levelupTimer);
    _levelupTimer = setTimeout(() => levelupBanner.classList.add('hidden'), 2800);
  };

  // 총기 해금 토스트
  game.onUnlock = (gunId) => {
    const slots = [
      'glock17','mauser','deagle','mp5','ak47','svd','awm','barrett','m24',
      'uzi','m4a1','famas','remington870','spas12','m249','minigun','intervention','vss','thompson',
      'ultimateRifle',
    ];
    const slotNum = slots.indexOf(gunId) + 1;
    const label = gunId === 'ultimateRifle' ? '⭐ 더 얼티밋 라이플 획득!' : `[${slotNum}] ${WEAPON_DEFS[gunId]?.name ?? gunId}`;
    toastGun.textContent = label;
    unlockToast.classList.remove('hidden');
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => unlockToast.classList.add('hidden'), 3500);
  };

  // 무기 슬롯 전환 시 HUD 강조 (brief flash)
  game.onWeaponSlotChange = (slot, gunId) => {
    weaponName.textContent = `[${slot}] ${WEAPON_DEFS[gunId]?.name ?? gunId}`;
  };

  // 포인터 락 변화
  game.onLockChange = (locked) => {
    if (locked) {
      lockOverlay.classList.add('hidden');
      pauseScreen.classList.add('hidden');
    } else {
      // 게임 중 락 해제 → 오버레이 표시
      if (!game._paused && !game.player.dead) {
        lockOverlay.classList.remove('hidden');
      }
    }
  };

  // 게임오버
  game.onGameOver = (stats) => {
    hud.classList.add('hidden');
    waveBanner.classList.add('hidden');
    levelupBanner.classList.add('hidden');
    lockOverlay.classList.add('hidden');
    bgmStop();

    // 점수 계산
    const score = calcScore(stats.kills, stats.wave, stats.level);
    const name  = (playerNameInput.value.trim() || '익명의 생존자').slice(0, 16);

    goLevel.textContent      = stats.level;
    goWave.textContent       = stats.wave;
    goKills.textContent      = stats.kills;
    goPlayerName.textContent = name;
    goScoreDisp.textContent  = score.toLocaleString();

    // 스코어 저장 (같은 객체 참조로 본인 항목 추적)
    const entry = { name, score, kills: stats.kills, wave: stats.wave, level: stats.level, diff: selectedDiff };
    const list  = loadScores();
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    list.splice(10);
    saveScores(list);

    // 순위 표시
    const rank = list.indexOf(entry) + 1;
    if (rank >= 1 && rank <= 10) {
      goRankNum.textContent = rank;
      goRankBadge.classList.remove('hidden');
    } else {
      goRankBadge.classList.add('hidden');
    }

    renderScoreboard(entry);
    gameoverScreen.classList.remove('hidden');
  };

  // ESC → 일시정지
  document.addEventListener('keydown', _handleEsc);

  game.start();
  bgmPlay();
  // 클릭으로 포인터 락
  game.player.lock();
}

function _handleEsc(e) {
  if (e.code !== 'Escape') return;
  if (!game) return;
  if (game.player.dead) return;

  if (game._paused) {
    // 이미 정지 → 재개
    game.resume();
    pauseScreen.classList.add('hidden');
    game.player.lock();
    bgmResume();
  } else {
    game.pause();
    lockOverlay.classList.add('hidden');
    pauseScreen.classList.remove('hidden');
    bgmPause();
  }
}

function destroyGame() {
  bgmStop();
  document.removeEventListener('keydown', _handleEsc);
  waveBanner.classList.add('hidden');
  levelupBanner.classList.add('hidden');
  lockOverlay.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  hud.classList.add('hidden');
  if (_waveBannerTimer) { clearTimeout(_waveBannerTimer); _waveBannerTimer = null; }
  if (_levelupTimer)    { clearTimeout(_levelupTimer);    _levelupTimer = null; }
  if (_toastTimer)      { clearTimeout(_toastTimer);      _toastTimer = null; }
  if (game) { game.dispose(); game = null; }
}

function showStartScreen() {
  startScreen.classList.remove('hidden');
  // 이름 입력창 포커스
  setTimeout(() => playerNameInput.focus(), 100);
}
