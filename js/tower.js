/**
 * Survival Tower Mode (Phase 3)
 * 3 hearts (max 3). Normal drawing/undo NEVER deducts hearts.
 * Hearts are ONLY deducted on: Skip Floor, Timeout Retry, or Emergency Rescue (reveal 2 edges).
 * Every 5 cleared floors restores +1 heart (capped at 3).
 */

let towerSession = null;

function getTowerFloorSpec(floorNum = 1) {
  const f = Math.max(1, Math.floor(floorNum));
  if (f <= 5) {
    return { diffKey: 'beginner', targetStar: [1, 2, 2, 3, 4][f - 1] };
  }
  if (f <= 10) {
    return { diffKey: 'normal', targetStar: [1, 2, 3, 3, 4][f - 6] };
  }
  if (f <= 15) {
    return { diffKey: 'hard', targetStar: [1, 2, 3, 4, 5][f - 11] };
  }
  return { diffKey: 'master', targetStar: Math.min(5, 2 + Math.floor((f - 16) / 2)) };
}

function renderTowerHeartsHtml(hearts = 3, maxHearts = 3) {
  const out = [];
  for (let i = 0; i < maxHearts; i++) {
    const filled = i < hearts;
    out.push(`<span class="${filled ? 'heart-full' : 'heart-empty'}">${uiIcon(filled ? 'heart' : 'heart-outline', 15)}</span>`);
  }
  return out.join('');
}

function updateTowerBanner() {
  const bar = document.getElementById('towerBanner');
  if (!bar) return;
  if (activeGame && activeGame.mode === 'tower' && towerSession) {
    bar.classList.add('active');
    const floorEl = document.getElementById('towerBannerFloor');
    const heartsEl = document.getElementById('towerBannerHearts');
    if (floorEl) {
      floorEl.textContent = `F${towerSession.currentFloor}・已過 ${towerSession.clearedFloors} 層（最高 ${saveData.towerBestFloor || 0}）`;
    }
    if (heartsEl) {
      heartsEl.innerHTML = renderTowerHeartsHtml(towerSession.hearts, towerSession.maxHearts);
    }
    const rescueBtn = document.getElementById('btnTowerRescue');
    const skipBtn = document.getElementById('btnTowerSkip');
    if (rescueBtn) {
      rescueBtn.innerHTML = `${uiIcon('shield-check', 13)}<span>救援</span>`;
      rescueBtn.title = '揭示 2 條確定邊（消耗 1 顆愛心）';
      rescueBtn.disabled = towerSession.hearts <= 1;
    }
    if (skipBtn) {
      skipBtn.innerHTML = `${uiIcon('skip', 13)}<span>跳層</span>`;
      skipBtn.title = '換一題同層題目（消耗 1 顆愛心）';
    }
  } else {
    bar.classList.remove('active');
  }
}

function saveTowerRunProgress() {
  if (!activeGame || activeGame.mode !== 'tower' || !towerSession) return;
  if (activeGame.solutionRevealed || activeGame._victoryAnimating) return;
  if (towerSession.hearts <= 0) {
    saveData.towerRun = null;
    return;
  }
  saveData.towerRun = {
    currentFloor: towerSession.currentFloor,
    clearedFloors: towerSession.clearedFloors,
    hearts: towerSession.hearts,
    maxHearts: towerSession.maxHearts,
    totalElapsedSec: towerSession.totalElapsedSec,
    maxCombo: Math.max(towerSession.maxCombo || 0, activeGame.maxCombo || 0),
    coinsEarned: towerSession.coinsEarned || 0,
    xpEarned: towerSession.xpEarned || 0,
    puzzle: {
      puzzleId: activeGame.puzzleId || '',
      diffKey: activeGame.diffKey,
      rot: activeGame.rot ?? 0,
      flipH: activeGame.flipH ? 1 : 0,
      rows: activeGame.rows,
      cols: activeGame.cols,
      clues: activeGame.clues.map(r => [...r]),
      solutionH: activeGame.solutionH.map(r => [...r]),
      solutionV: activeGame.solutionV.map(r => [...r]),
      finalTimeSec: activeGame.finalTimeSec,
      starRating: activeGame.starRating,
      starText: activeGame.starText,
      difficultyScore: activeGame.difficultyScore,
      clueDensity: activeGame.clueDensity,
      bifurcationDepth: activeGame.bifurcationDepth,
      baseRewardCoins: activeGame.baseRewardCoins
    },
    playerH: activeGame.playerH.map(r => [...r]),
    playerV: activeGame.playerV.map(r => [...r]),
    lockedH: activeGame.lockedH.map(r => [...r]),
    lockedV: activeGame.lockedV.map(r => [...r]),
    cellShading: Array.isArray(activeGame.cellShading)
      ? activeGame.cellShading.map(r => [...r])
      : Array.from({ length: activeGame.rows }, () => Array(activeGame.cols).fill(0)),
    timeLeftSec: Math.max(1, Math.floor(Number(activeGame.timeLeftSec) || 60)),
    elapsedSec: Math.max(0, Math.floor(Number(activeGame.elapsedSec) || 0)),
    updatedAt: Date.now()
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  } catch (_) {}
}

async function startTowerRun(forceFresh = false) {
  if (forceFresh) {
    saveData.towerRun = null;
    persistSave();
  }

  const saved = saveData.towerRun;
  if (!forceFresh && saved && saved.hearts > 0 && saved.puzzle && Array.isArray(saved.puzzle.clues)) {
    towerSession = {
      currentFloor: Math.max(1, Number(saved.currentFloor) || 1),
      clearedFloors: Math.max(0, Number(saved.clearedFloors) || 0),
      hearts: Math.max(1, Math.min(3, Number(saved.hearts) || 3)),
      maxHearts: 3,
      totalElapsedSec: Math.max(0, Number(saved.totalElapsedSec) || 0),
      maxCombo: Math.max(0, Number(saved.maxCombo) || 0),
      coinsEarned: Math.max(0, Number(saved.coinsEarned) || 0),
      xpEarned: Math.max(0, Number(saved.xpEarned) || 0)
    };
    const pz = saved.puzzle;
    const cfg = DIFFICULTY_CONFIG[pz.diffKey] || DIFFICULTY_CONFIG.beginner;
    initGameSession({
      mode: 'tower',
      floorNum: towerSession.currentFloor,
      diffKey: pz.diffKey || 'beginner',
      puzzleId: pz.puzzleId || '',
      rot: pz.rot ?? 0,
      flipH: pz.flipH ? 1 : 0,
      title: `無盡爬塔 F${towerSession.currentFloor}・${cfg.name}`,
      tutorialHint: '',
      rows: pz.rows,
      cols: pz.cols,
      solutionH: pz.solutionH,
      solutionV: pz.solutionV,
      clues: pz.clues,
      finalTimeSec: pz.finalTimeSec || cfg.baseTimeSec,
      starRating: pz.starRating || 2,
      starText: pz.starText || '★★☆☆☆',
      difficultyScore: pz.difficultyScore || 20,
      clueDensity: pz.clueDensity || 0.4,
      bifurcationDepth: pz.bifurcationDepth || 0,
      baseRewardCoins: pz.baseRewardCoins || 40,
      coinMultiplier: 0
    });
    if (activeGame) {
      activeGame.playerH = saved.playerH.map(r => [...r]);
      activeGame.playerV = saved.playerV.map(r => [...r]);
      activeGame.lockedH = saved.lockedH.map(r => [...r]);
      activeGame.lockedV = saved.lockedV.map(r => [...r]);
      if (Array.isArray(saved.cellShading)) {
        activeGame.cellShading = saved.cellShading.map(r => [...r]);
      }
      activeGame.timeLeftSec = Math.max(1, Number(saved.timeLeftSec) || pz.finalTimeSec || 240);
      activeGame.elapsedSec = Math.max(0, Number(saved.elapsedSec) || 0);
      syncErrorStateSnapshot();
      updateTimerUI();
      updateTowerBanner();
      requestAnimationFrame(() => { resizeCanvas(); drawBoard(); });
    }
    showToast(`已續爬至第 ${towerSession.currentFloor} 層（剩餘 ${towerSession.hearts} 顆愛心）`);
    return;
  }

  towerSession = {
    currentFloor: 1,
    clearedFloors: 0,
    hearts: 3,
    maxHearts: 3,
    totalElapsedSec: 0,
    maxCombo: 0,
    coinsEarned: 0,
    xpEarned: 0
  };
  trackEvent('mode_select', { mode: 'tower' });
  await launchTowerFloor(1);
}

async function launchTowerFloor(floorNum) {
  if (!towerSession) return;
  towerSession.currentFloor = floorNum;
  const spec = getTowerFloorSpec(floorNum);
  if (isStartingGame) return;
  isStartingGame = true;
  try {
    await ensurePuzzleBankLoaded(spec.diffKey);
  } finally {
    isStartingGame = false;
  }
  const pz = buildPuzzleInstance(spec.diffKey, null, { targetStar: spec.targetStar });
  const cfg = DIFFICULTY_CONFIG[spec.diffKey] || DIFFICULTY_CONFIG.beginner;
  const floorCoins = 35 + floorNum * 12;

  initGameSession({
    mode: 'tower',
    floorNum,
    diffKey: spec.diffKey,
    puzzleId: pz.puzzleId || '',
    rot: pz.rot ?? 0,
    flipH: pz.flipH ? 1 : 0,
    title: `無盡爬塔 F${floorNum}・${cfg.name}`,
    tutorialHint: '',
    rows: pz.rows,
    cols: pz.cols,
    solutionH: pz.solutionH,
    solutionV: pz.solutionV,
    clues: pz.clues,
    finalTimeSec: pz.finalTimeSec,
    starRating: pz.starRating,
    starText: pz.starText,
    difficultyScore: pz.difficultyScore,
    clueDensity: pz.clueDensity,
    bifurcationDepth: pz.bifurcationDepth,
    baseRewardCoins: floorCoins,
    coinMultiplier: 0
  });
  updateTowerBanner();
  saveTowerRunProgress();
}

function advanceTowerFloor() {
  if (!towerSession || !activeGame) return;
  const stageElapsed = Math.max(0, activeGame.elapsedSec || 0);
  const floorReward = 35 + towerSession.currentFloor * 12;
  const floorXp = 22 + Math.min(40, towerSession.currentFloor * 3);
  towerSession.clearedFloors += 1;
  towerSession.totalElapsedSec += stageElapsed;
  towerSession.maxCombo = Math.max(towerSession.maxCombo || 0, activeGame.maxCombo || 0);
  towerSession.coinsEarned += floorReward;
  towerSession.xpEarned += floorXp;
  saveData.coins += floorReward;
  addPlayerXp(floorXp);

  let healed = false;
  if (towerSession.clearedFloors % 5 === 0 && towerSession.hearts < towerSession.maxHearts) {
    towerSession.hearts = Math.min(towerSession.maxHearts, towerSession.hearts + 1);
    healed = true;
  }

  if (towerSession.clearedFloors > (saveData.towerBestFloor || 0)) {
    saveData.towerBestFloor = towerSession.clearedFloors;
    saveData.towerBestElapsedSec = towerSession.totalElapsedSec;
  }
  persistSave();

  if (typeof recordProgressionEvent === 'function') {
    recordProgressionEvent('tower_floor', {
      clearedFloors: towerSession.clearedFloors,
      maxCombo: activeGame.maxCombo || 0
    });
  }

  playSfx('blitzCombo');
  burstConfetti(healed ? 48 : 26);
  showToast(
    healed
      ? `突破第 ${towerSession.clearedFloors} 層！+1 顆愛心回復，+${floorReward} 金幣`
      : `通過 F${towerSession.currentFloor}！+${floorReward} 金幣，前進下一層`
  );
  launchTowerFloor(towerSession.currentFloor + 1);
}

function towerEmergencyRescue() {
  if (!towerSession || !activeGame || activeGame.mode !== 'tower' || activeGame.isPaused || activeGame.solutionRevealed) return;
  if (towerSession.hearts <= 1) {
    showToast('只剩最後 1 顆愛心，無法使用緊急救援');
    return;
  }
  const { rows, cols, playerH, playerV, lockedH, lockedV, solutionH, solutionV } = activeGame;
  const candidates = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (solutionH[r][c] === 1 && playerH[r][c] === 0 && !lockedH[r][c]) candidates.push({ type: 'h', r, c });
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (solutionV[r][c] === 1 && playerV[r][c] === 0 && !lockedV[r][c]) candidates.push({ type: 'v', r, c });
    }
  }
  if (candidates.length === 0) {
    showToast('目前沒有可揭示的空白確定邊');
    return;
  }

  const doRescue = () => {
    towerSession.hearts = Math.max(1, towerSession.hearts - 1);
    pushUndoSnapshot();
    candidates.sort(() => Math.random() - 0.5);
    const slice = candidates.slice(0, 2);
    slice.forEach(e => {
      setEdgeValue(e, 1);
      setEdgeLocked(e, 'reveal');
      if (typeof recordEdgeAnimation === 'function') recordEdgeAnimation(e, 0, 1);
    });
    updateTowerBanner();
    saveTowerRunProgress();
    evaluateAfterMove(false);
    drawBoard();
    triggerHaptic([16, 20, 16]);
    showToast(`已揭示並鎖定 ${slice.length} 條確定邊（消耗 1 顆愛心）`);
  };

  if (typeof openConfirmSheet === 'function') {
    openConfirmSheet({
      title: '使用緊急救援？',
      desc: '將揭示並鎖定 2 條確定實線，並扣除 1 顆愛心（剩餘愛心：' + towerSession.hearts + ' → ' + (towerSession.hearts - 1) + '）。',
      confirmText: '扣除 1 心救援',
      isDanger: true,
      onConfirm: doRescue
    });
  } else {
    doRescue();
  }
}

function towerSkipFloor() {
  if (!towerSession || !activeGame || activeGame.mode !== 'tower' || activeGame.isPaused || activeGame.solutionRevealed) return;
  const isLastHeart = towerSession.hearts <= 1;
  const doSkip = () => {
    towerSession.hearts = Math.max(0, towerSession.hearts - 1);
    if (towerSession.hearts <= 0) {
      finishTowerRun();
    } else {
      showToast(`已跳過本題（扣除 1 顆愛心），重新生成第 ${towerSession.currentFloor} 層題目`);
      launchTowerFloor(towerSession.currentFloor);
    }
  };
  if (typeof openConfirmSheet === 'function') {
    openConfirmSheet({
      title: isLastHeart ? '放棄最後 1 顆愛心並結算？' : '跳過此層題目？',
      desc: isLastHeart
        ? '目前只剩最後 1 顆愛心，跳過後將立即結束並結算本次最高樓層紀錄。'
        : `將扣除 1 顆愛心並換一題同層（F${towerSession.currentFloor}）新題目繼續挑戰。`,
      confirmText: isLastHeart ? '結束並結算' : '扣除 1 心跳層',
      isDanger: true,
      onConfirm: doSkip
    });
  } else {
    doSkip();
  }
}

function openTowerTimeoutModal() {
  if (!towerSession || !activeGame) return;
  activeGame.isPaused = true;
  const modal = document.getElementById('towerTimeoutModal');
  if (!modal) {
    towerRetryAfterTimeout();
    return;
  }
  const hasHeart = towerSession.hearts > 1;
  const descEl = document.getElementById('towerTimeoutDesc');
  const retryBtn = document.getElementById('btnTowerTimeoutRetry');
  if (descEl) {
    descEl.textContent = hasHeart
      ? `第 ${towerSession.currentFloor} 層倒數已歸零！可扣除 1 顆愛心（${towerSession.hearts} → ${towerSession.hearts - 1}）重計本層時間繼續解題，或立即結算。`
      : `第 ${towerSession.currentFloor} 層倒數已歸零，且愛心已耗盡，將立即結算本次爬塔紀錄。`;
  }
  if (retryBtn) {
    retryBtn.style.display = hasHeart ? 'inline-flex' : 'none';
  }
  modal.classList.add('active');
}

function towerRetryAfterTimeout() {
  closeModal('towerTimeoutModal');
  if (!towerSession || !activeGame) return;
  if (towerSession.hearts <= 1) {
    finishTowerRun();
    return;
  }
  towerSession.hearts -= 1;
  activeGame.timeLeftSec = activeGame.finalTimeSec || 240;
  activeGame.isPaused = false;
  updateTowerBanner();
  updateTimerUI();
  saveTowerRunProgress();
  showToast(`已扣除 1 顆愛心，重置 F${towerSession.currentFloor} 倒數時間`);
}

function finishTowerRun() {
  closeModal('towerTimeoutModal');
  if (!towerSession) return;
  clearInterval(timerInterval);
  const cleared = towerSession.clearedFloors;
  const elapsedSec = towerSession.totalElapsedSec + (activeGame?.elapsedSec || 0);
  const maxCombo = Math.max(towerSession.maxCombo || 0, activeGame?.maxCombo || 0);
  const prevBest = Number(saveData.towerBestFloor || 0);
  const isNewBest = cleared > prevBest;
  if (isNewBest) {
    saveData.towerBestFloor = cleared;
    saveData.towerBestElapsedSec = elapsedSec;
  }
  if (cleared > 0 && typeof uploadTowerStatToCloud === 'function') {
    uploadTowerStatToCloud(saveData.towerBestFloor, elapsedSec);
  }
  const coinsEarned = towerSession.coinsEarned || 0;
  const xpEarned = towerSession.xpEarned || 0;
  saveData.towerRun = null;
  lastSharePayload = {
    type: 'tower',
    clearedFloors: cleared,
    bestFloor: saveData.towerBestFloor || cleared,
    elapsedSec,
    maxCombo,
    diffName: '無盡爬塔',
    starText: `突破 ${cleared} 層`,
    streak: Number(saveData.dailyTournament?.streak || 0),
    bestStreak: Number(saveData.dailyTournament?.bestStreak || 0)
  };
  persistSave();
  playSfx('win');
  if (cleared > 0) burstConfetti(42);
  trackEvent('tower_end', { cleared, bestFloor: saveData.towerBestFloor, isNewBest });

  if (typeof renderResultModalKpi === 'function') {
    renderResultModalKpi({
      icon: 'tower',
      title: '無盡爬塔結算',
      subtitle: isNewBest && cleared > 0
        ? `刷新個人最高樓層紀錄：${saveData.towerBestFloor} 層`
        : `個人最高紀錄：${saveData.towerBestFloor || 0} 層`,
      kpis: [
        { label: '通過層數', value: `${cleared} 層`, tone: 'primary' },
        { label: '累計耗時', value: formatSeconds(elapsedSec) },
        { label: '累計金幣', value: `+${formatCompactNumber(coinsEarned)}`, tone: 'accent' }
      ],
      xpEarned,
      detailsHtml: `<div>• 每通過 5 層自動回復 1 顆愛心（最高 3 顆）。</div>`,
      showShare: true,
      primaryText: '重新爬塔',
      onPrimary: () => {
        document.getElementById('resultModal').classList.remove('active');
        startTowerRun(true);
      },
      secondaryText: '返回大廳',
      onSecondary: closeResultAndLobby
    });
  }
  towerSession = null;
  updateTowerBanner();
  document.getElementById('resultModal').classList.add('active');
}
