function selectLeaderboardDiff(diffKey, btn) {
  selectedLbDiff = diffKey;
  document.querySelectorAll('#lbDiffTabs .sub-tab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderCloudLeaderboardTable();
}

function selectLeaderboardType(typeKey, btn) {
  selectedLbType = typeKey;
  document.querySelectorAll('#lbTypeTabs .sub-tab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderCloudLeaderboardTable();
}

function renderCloudLeaderboardTable() {
  const tbody = document.getElementById('cloudLeaderboardBody');
  const thead = document.getElementById('cloudLeaderboardHead');
  if (!tbody) return;

  if (selectedLbType === 'blitz') {
    if (thead) {
      thead.innerHTML = `
        <tr>
          <th>全服排名</th>
          <th>玩家暱稱</th>
          <th>閃電戰最高連破</th>
          <th>起始秒數</th>
        </tr>
      `;
    }
    const bCfg = getBlitzConfig(selectedLbDiff);
    const list = (cloudCache.blitzScores || []).filter(r => r.difficulty === selectedLbDiff).map(r => ({ ...r }));
    const myBest = Number(saveData.blitzBestByDiff?.[selectedLbDiff] || 0);
    if (myBest > 0) {
      const existing = list.find(r => r.playerUUID === saveData.playerUUID);
      if (existing) {
        existing.bestCleared = Math.max(Number(existing.bestCleared || 0), myBest);
        existing.nickname = saveData.nickname || existing.nickname;
      } else {
        list.push({
          playerUUID: saveData.playerUUID,
          nickname: saveData.nickname || '圍籬挑戰者',
          difficulty: selectedLbDiff,
          bestCleared: myBest
        });
      }
    }
    list.sort((a, b) => Number(b.bestCleared || 0) - Number(a.bestCleared || 0));
    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="color:var(--text-muted); text-align:center; padding:16px;">此難度尚無閃電戰連破紀錄，快來搶下第一！</td></tr>`;
      return;
    }
    const medals = ['🥇', '🥈', '🥉'];
    tbody.innerHTML = list.slice(0, 30).map((row, idx) => {
      const isMe = row.playerUUID === saveData.playerUUID;
      const rankStr = idx < 3 ? medals[idx] : `#${idx + 1}`;
      return `
        <tr style="${isMe ? 'background:var(--primary-soft); font-weight:700;' : ''}">
          <td>${rankStr}</td>
          <td>${escapeHtml(row.nickname)} ${isMe ? '(你)' : ''}</td>
          <td><strong>🔥 ${formatCompactNumber(row.bestCleared || 0)}</strong> 題連破</td>
          <td>${bCfg.startSec} 秒</td>
        </tr>
      `;
    }).join('');
    return;
  }

  if (thead) {
    thead.innerHTML = `
      <tr>
        <th>全服排名</th>
        <th>玩家暱稱</th>
        <th>累計破關數</th>
        <th>平均花費時間</th>
        <th>單局最佳花費時間</th>
      </tr>
    `;
  }

  const baseLimitSec = DIFFICULTY_CONFIG[selectedLbDiff]?.baseTimeSec || 240;
  const resolveRowAvgElapsed = (r) => {
    if (typeof r.avgElapsedSec === 'number' && !Number.isNaN(r.avgElapsedSec) && r.avgElapsedSec > 0) return Math.round(r.avgElapsedSec);
    return Math.max(0, Math.round(baseLimitSec - Number(r.avgRemainingSec || 0)));
  };
  const resolveRowBestElapsed = (r) => {
    if (typeof r.bestElapsedSec === 'number' && !Number.isNaN(r.bestElapsedSec) && r.bestElapsedSec > 0) return Math.round(r.bestElapsedSec);
    return Math.max(0, Math.round(baseLimitSec - Number(r.bestRemainingSec || 0)));
  };

  const isWeekly = selectedLbType === 'weekly';
  const baseList = isWeekly ? (cloudCache.weeklyScores || []) : (cloudCache.globalScores || []);
  const list = baseList.filter(r => r.difficulty === selectedLbDiff);
  const myLocal = saveData.stats[selectedLbDiff];
  if (!isWeekly && myLocal && myLocal.cleared > 0 && !list.some(r => r.playerUUID === saveData.playerUUID)) {
    const myAvgRem = Number((myLocal.totalRemainingSec / myLocal.cleared).toFixed(1));
    list.push({
      playerUUID: saveData.playerUUID,
      nickname: saveData.nickname || '圍籬挑戰者',
      difficulty: selectedLbDiff,
      cleared: myLocal.cleared,
      avgRemainingSec: myAvgRem,
      bestRemainingSec: myLocal.bestRemainingSec,
      avgElapsedSec: myLocal.totalElapsedSec > 0
        ? Number((myLocal.totalElapsedSec / myLocal.cleared).toFixed(1))
        : Math.max(0, baseLimitSec - myAvgRem),
      bestElapsedSec: myLocal.bestElapsedSec > 0
        ? myLocal.bestElapsedSec
        : Math.max(0, baseLimitSec - Number(myLocal.bestRemainingSec || 0))
    });
  }

  let filtered = [...list];
  if (selectedLbType === 'speed') {
    filtered = filtered.filter(r => Number(r.cleared) >= 10);
    filtered.sort((a, b) => resolveRowAvgElapsed(a) - resolveRowAvgElapsed(b));
  } else {
    filtered.sort((a, b) => Number(b.cleared) - Number(a.cleared) || resolveRowAvgElapsed(a) - resolveRowAvgElapsed(b));
  }

  if (filtered.length === 0) {
    const emptyMsg = selectedLbType === 'speed'
      ? '此難度尚無滿 10 場入榜的全服玩家'
      : (selectedLbType === 'weekly' ? '本週此難度尚無衝榜紀錄，快搶下本週第一！' : '目前尚無全服戰績紀錄');
    tbody.innerHTML = `<tr><td colspan="5" style="color:var(--text-muted); text-align:center; padding:16px;">${emptyMsg}</td></tr>`;
    return;
  }

  const medals = ['🥇', '🥈', '🥉'];
  tbody.innerHTML = filtered.slice(0, 30).map((row, idx) => {
    const isMe = row.playerUUID === saveData.playerUUID;
    const rankStr = idx < 3 ? medals[idx] : `#${idx + 1}`;
    const avgElapsed = resolveRowAvgElapsed(row);
    const bestElapsed = resolveRowBestElapsed(row);
    return `
      <tr style="${isMe ? 'background:var(--primary-soft); font-weight:700;' : ''}">
        <td>${rankStr}</td>
        <td>${escapeHtml(row.nickname)} ${isMe ? '(你)' : ''}</td>
        <td><strong>${formatCompactNumber(row.cleared)}</strong> 題</td>
        <td><strong>${formatSeconds(avgElapsed)}</strong> (${avgElapsed}s)</td>
        <td><strong>${formatSeconds(bestElapsed)}</strong> (${bestElapsed}s)</td>
      </tr>
    `;
  }).join('');
}

function renderDailyTournamentView() {
  const dateKey = getTaiwanDateKey();
  document.getElementById('dailyDateBadge').textContent = `挑戰日期：${dateKey}`;

  const playedToday = saveData.dailyTournament.completedDate === dateKey;
  const btn = document.getElementById('btnStartDaily');
  const titleEl = document.getElementById('dailyStatusTitle');
  const subEl = document.getElementById('dailyStatusSub');

  const dailyBaseTotalSec = DIFFICULTY_CONFIG.beginner.baseTimeSec + DIFFICULTY_CONFIG.normal.baseTimeSec + DIFFICULTY_CONFIG.hard.baseTimeSec;
  const resolveDailyElapsed = (r) => {
    if (typeof r.elapsedSec === 'number' && !Number.isNaN(r.elapsedSec) && r.elapsedSec >= 0) return Math.round(r.elapsedSec);
    return Math.max(0, Math.round(dailyBaseTotalSec - Number(r.remainingSec || 0)));
  };
  const myDailyElapsed = (typeof saveData.dailyTournament.lastElapsedSec === 'number' && saveData.dailyTournament.lastElapsedSec >= 0)
    ? Math.round(saveData.dailyTournament.lastElapsedSec)
    : Math.max(0, Math.round(dailyBaseTotalSec - Number(saveData.dailyTournament.lastScoreSec || 0)));

  // 每日連勝顯示已移除
  const shareDailyBtn = document.getElementById('btnShareDaily');
  if (shareDailyBtn) {
    shareDailyBtn.style.display = playedToday ? 'inline-block' : 'none';
  }

  if (playedToday) {
    titleEl.textContent = `✅ 您已完成今日錦標賽！累計花費時間：${formatSeconds(myDailyElapsed)}`;
    subEl.textContent = `距離明日題目更新還剩 ${getMidnightCountdownText()}（台灣時間 00:00 重置）`;
    btn.disabled = true;
    btn.textContent = '今日已完賽';
  } else {
    titleEl.textContent = '🔥 今日挑戰開放中（3 題連戰）';
    subEl.textContent = `連續完成入門 → 普通 → 困難三題，領 +1500 金幣與 XP！（更新倒數 ${getMidnightCountdownText()}）`;
    btn.disabled = false;
    btn.textContent = '🚀 開始挑戰';
  }

  const tbody = document.getElementById('dailyLeaderboardBody');
  const rows = [...cloudCache.dailyScores];
  if (playedToday && !rows.some(r => r.playerUUID === saveData.playerUUID)) {
    rows.push({
      dateKey,
      playerUUID: saveData.playerUUID,
      nickname: saveData.nickname || '圍籬挑戰者',
      remainingSec: saveData.dailyTournament.lastScoreSec,
      elapsedSec: myDailyElapsed
    });
  }
  rows.sort((a, b) => resolveDailyElapsed(a) - resolveDailyElapsed(b));

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="color:var(--text-muted); text-align:center; padding:16px;">今日尚無全服完賽紀錄，搶下今日第一位冠軍吧！</td></tr>`;
    return;
  }

  const medals = ['🥇', '🥈', '🥉'];
  tbody.innerHTML = rows.slice(0, 30).map((r, idx) => {
    const isMe = r.playerUUID === saveData.playerUUID;
    const elapsedSec = resolveDailyElapsed(r);
    return `
      <tr style="${isMe ? 'background:var(--primary-soft); font-weight:700;' : ''}">
        <td>${idx < 3 ? medals[idx] : `#${idx + 1}`}</td>
        <td>${escapeHtml(r.nickname)} ${isMe ? '(你)' : ''}</td>
        <td><strong>${formatSeconds(elapsedSec)}</strong> (${elapsedSec}s)</td>
        <td><span style="color:var(--success); font-weight:700;">✓ 3/3 完賽</span></td>
      </tr>
    `;
  }).join('');
}

function openRulesModal() {
  document.getElementById('rulesModal').classList.add('active');
}

function renderArenaDifficultyBar(cfg) {
  const bar = document.getElementById('arenaDiffBar');
  if (!bar) return;

  const evalRes = (typeof cfg.starRating === 'number' && typeof cfg.difficultyScore === 'number')
    ? cfg
    : evaluatePuzzleDifficulty(cfg.rows, cfg.cols, {
        clueDensity: cfg.clueDensity,
        bifurcationDepth: cfg.bifurcationDepth
      });

  const sr = Math.max(0, Math.min(5, evalRes.starRating));
  const filledStr = '★'.repeat(sr);
  const emptyStr = '☆'.repeat(5 - sr);

  let rightHtml = '';
  if (cfg.mode === 'tutorial' && cfg.tutorialObj) {
    bar.innerHTML = `
      <div class="arena-diff-left">
        <span style="font-weight:700; color:var(--primary);">🎓 新手教學任務</span>
      </div>
      <div>
        <span class="diff-reward-chip">任務獎勵 +${cfg.tutorialObj.reward} ${COIN_SVG}</span>
      </div>
    `;
    return;
  }

  if (cfg.mode === 'standard') {
    rightHtml = `<span class="diff-reward-chip">通關獎勵 +${cfg.baseRewardCoins} ${COIN_SVG}</span>`;
  } else {
    rightHtml = `<span class="diff-detail-chip">限時 ${formatSeconds(cfg.finalTimeSec)}</span>`;
  }

  bar.innerHTML = `
    <div class="arena-diff-left">
      <span style="font-weight:700; color:var(--text-muted);">難度提示：</span>
      <span class="star-rating-stars" title="難度星等 ${sr} / 5 顆星">
        <span class="stars-filled">${filledStr}</span><span class="stars-empty">${emptyStr}</span>
      </span>
    </div>
    <div>${rightHtml}</div>
  `;
}

function renderTutorialStepGuide() {
  const hintStrip = document.getElementById('tutorialHintStrip');
  if (!hintStrip) return;
  const info = getCurrentTutorialStep();
  if (!activeGame || activeGame.mode !== 'tutorial' || !info) {
    hintStrip.style.display = 'none';
    return;
  }
  const { step, idx, total } = info;
  const prog = getTutorialStepProgress(step);
  const isStepDone = prog.total > 0 && prog.done === prog.total;

  hintStrip.style.display = 'block';
  hintStrip.innerHTML = `
    <div class="tut-guide-top">
      <div style="display:flex; align-items:center; gap:6px;">
        <span class="tut-step-badge">步驟 ${idx + 1} / ${total}</span>
        <strong style="font-size:0.84rem;">${escapeHtml(step.title)}</strong>
      </div>
      <div class="tut-step-nav">
        <button onclick="setTutorialStep(${idx - 1})" ${idx === 0 ? 'disabled' : ''}>‹ 上一步</button>
        <button onclick="setTutorialStep(${idx + 1})" ${idx >= total - 1 ? 'disabled' : ''}>下一步 ›</button>
      </div>
    </div>
    <div class="tut-guide-text">💡 ${escapeHtml(step.text)}</div>
    <div class="tut-guide-progress">
      ${isStepDone
        ? '✅ 本步驟目標已完成！'
        : `目前步驟進度：已完成 ${prog.done} / ${prog.total} 條目標邊（盤面橘色虛線 / ✕ 為本步引導位置）`}
    </div>
  `;
}

function setSoloControlsDisabled(disabled) {
  ['btnUndo', 'btnRedo', 'btnDraft', 'btnReset', 'btnBag', 'btnRevealSol'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = disabled;
  });
}

function openRevealSolutionModal() {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed) return;
  if (activeGame.mode === 'multiplayer' || activeGame.mode === 'daily') return;
  document.getElementById('confirmSolutionModal').classList.add('active');
}

function updateTimerUI() {
  if (!activeGame) return;
  const box = document.getElementById('timerBox');
  const disp = document.getElementById('timerDisplay');
  const icon = document.getElementById('timerIcon');
  if (activeGame.mode === 'tutorial') {
    box.style.display = 'none';
    box.classList.remove('overtime');
    return;
  }
  box.style.display = 'inline-flex';
  if (!activeGame.isOvertime) {
    box.classList.remove('overtime');
    icon.textContent = '⏱️';
    disp.textContent = formatSeconds(activeGame.timeLeftSec);
  } else {
    box.classList.add('overtime');
    icon.textContent = '🔥 加時';
    disp.textContent = `+${formatSeconds(activeGame.overtimeSec)}`;
  }
}

function openCheckupPanel(isClean, titleText, fullMessage) {
  if (!activeGame) return;
  activeGame.checkupReport = { isClean, titleText, fullMessage, minimized: false };

  const panel = document.getElementById('checkupPanel');
  const titleEl = document.getElementById('checkupPanelTitle');
  const bodyEl = document.getElementById('checkupPanelBody');
  const toggleBtn = document.getElementById('btnToggleCheckupSize');
  const reopenBtn = document.getElementById('btnReopenCheckup');

  panel.classList.remove('minimized', 'clean');
  if (isClean) panel.classList.add('clean');
  panel.classList.add('active');

  titleEl.textContent = titleText;
  bodyEl.textContent = fullMessage;
  toggleBtn.textContent = '−';
  reopenBtn.style.display = 'none';

  requestAnimationFrame(() => {
    resizeCanvas();
    drawBoard();
  });
}

function toggleMinimizeCheckupPanel() {
  if (!activeGame || !activeGame.checkupReport) return;
  const panel = document.getElementById('checkupPanel');
  const toggleBtn = document.getElementById('btnToggleCheckupSize');
  const reopenBtn = document.getElementById('btnReopenCheckup');

  activeGame.checkupReport.minimized = !activeGame.checkupReport.minimized;
  if (activeGame.checkupReport.minimized) {
    panel.classList.add('minimized');
    toggleBtn.textContent = '□';
    reopenBtn.style.display = 'inline-block';
  } else {
    panel.classList.remove('minimized');
    toggleBtn.textContent = '−';
    reopenBtn.style.display = 'none';
  }

  requestAnimationFrame(() => {
    resizeCanvas();
    drawBoard();
  });
}

function expandCheckupPanel() {
  if (!activeGame || !activeGame.checkupReport) return;
  if (activeGame.checkupReport.minimized) {
    toggleMinimizeCheckupPanel();
  }
}

function closeCheckupPanel(redraw = true) {
  const panel = document.getElementById('checkupPanel');
  const reopenBtn = document.getElementById('btnReopenCheckup');
  panel.classList.remove('active', 'minimized', 'clean');
  reopenBtn.style.display = 'none';

  if (activeGame) {
    activeGame.checkupReport = null;
    activeGame.errorHighlight = null;
    if (redraw) {
      requestAnimationFrame(() => {
        resizeCanvas();
        drawBoard();
      });
    }
  }
}

function updateDraftButtonUI() {
  const btn = document.getElementById('btnDraft');
  if (!saveData.unlocks.features.draftCheckpoint) {
    btn.innerHTML = '🔒 試錯';
    return;
  }
  if (activeGame && activeGame.draftSnapshot) {
    btn.innerHTML = '↩ 回溯';
    btn.style.borderColor = 'var(--accent)';
    btn.style.color = 'var(--accent)';
  } else {
    btn.innerHTML = '📌 試錯';
    btn.style.borderColor = '';
    btn.style.color = '';
  }
}

function updateBagButtonUI() {
  const btn = document.getElementById('btnBag');
  if (!btn) return;
  const totalItems = Object.values(saveData.inventory).reduce((sum, n) => sum + (n || 0), 0);
  btn.textContent = totalItems > 0 ? `🎒 背包(${formatCompactNumber(totalItems)})` : '🎒 背包';
}

function openBagModal() {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed) return;
  if (activeGame.mode !== 'standard') {
    showToast('目前模式不開放使用消耗道具！');
    return;
  }
  renderBagModalContent();
  document.getElementById('bagModal').classList.add('active');
}

function renderBagModalContent() {
  document.getElementById('bagCoinsDisplay').textContent = formatCompactNumber(saveData.coins);
  document.getElementById('bagListContainer').innerHTML = SHOP_ITEMS.map(item => {
    const count = saveData.inventory[item.key] || 0;
    const isCapsuleMaxed = item.key === 'timeCapsule' && activeGame && activeGame.timeCapsuleUsed >= 2;
    return `
      <div class="bag-item-row">
        <div style="flex:1; min-width:0;">
          <div style="font-weight:700; font-size:0.92rem; margin-bottom:2px;">
            ${item.name} <span style="color:var(--primary); font-size:0.8rem;">(持有 ${count})</span>
          </div>
          <div style="font-size:0.78rem; color:var(--text-muted); line-height:1.35;">${item.desc}</div>
        </div>
        <button class="${count > 0 ? 'btn-primary' : 'btn-accent'}"
                style="padding:8px 12px; font-size:0.82rem; white-space:nowrap;"
                ${isCapsuleMaxed ? 'disabled' : ''}
                onclick="useItemFromBag('${item.key}')">
          ${isCapsuleMaxed ? '已達上限' : (count > 0 ? '立即使用' : `${COIN_SVG} ${item.price} 購買使用`)}
        </button>
      </div>
    `;
  }).join('');
}

function useItemFromBag(key) {
  closeModal('bagModal');
  useInGameItem(key);
}

/**
 * ============================================================================
 * 10. UI RENDERING & MODALS
 * ============================================================================
 */
function applyTheme() {
  const t = saveData.unlocks.activeTheme;
  if (t === 'default_light') document.body.removeAttribute('data-theme');
  else document.body.setAttribute('data-theme', t);
  refreshThemeColorCache();
}

function updateHeaderUI() {
  document.getElementById('uiNickname').textContent = saveData.nickname || '圍籬挑戰者';
  const uiCoinsEl = document.getElementById('uiCoins');
  uiCoinsEl.textContent = formatCompactNumber(saveData.coins);
  uiCoinsEl.title = `${saveData.coins.toLocaleString()} 金幣`;
  const soundBtn = document.getElementById('btnSoundToggle');
  if (soundBtn) {
    soundBtn.textContent = saveData.soundEnabled !== false ? '🔊' : '🔇';
    soundBtn.title = saveData.soundEnabled !== false ? '音效已開啟（點擊靜音）' : '已靜音（點擊開啟音效）';
  }
  updateHeroQuickCardUI();
}

function switchView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));

  document.getElementById(`view-${viewName}`).classList.add('active');
  const activeTab = document.querySelector(`.nav-tab[data-view="${viewName}"]`);
  if (activeTab) activeTab.classList.add('active');

  document.body.classList.toggle('in-arena', viewName === 'arena');

  if (viewName === 'lobby') renderLobbyView();
  if (viewName === 'daily') {
    renderDailyTournamentView();
    syncCloudLeaderboards(false);
  }
  if (viewName === 'multiplayer') {
    renderCustomStageBuilder();
  }
  if (viewName === 'shop') renderShopView();
  if (viewName === 'stats') {
    renderStatsView();
    syncCloudLeaderboards(false);
  }
  if (viewName === 'arena' && activeGame) {
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      resizeCanvas();
      drawBoard();
    });
  }
}

function formatMinuteLabel(sec) {
  const mins = sec / 60;
  return Number.isInteger(mins) ? `${mins}` : `${mins.toFixed(1)}`;
}

function getDifficultyRangeSummary(cfg) {
  if (DIFFICULTY_SUMMARY_CACHE[cfg.key]) {
    return DIFFICULTY_SUMMARY_CACHE[cfg.key];
  }
  const pool = ACTIVE_PUZZLE_BANK[cfg.key] || [];
  if (pool.length === 0) {
    return DEFAULT_DIFF_RANGE_SUMMARY[cfg.key] || {
      starRange: '★☆☆☆☆ ～ ★★★★★',
      timeRange: `${formatMinuteLabel(cfg.baseTimeSec)} 分鐘`,
      coinRange: `${cfg.baseCoins} 金幣`
    };
  }

  let minStars = 5, maxStars = 0;
  let minSec = Infinity, maxSec = 0;
  let minCoins = Infinity, maxCoins = 0;

  for (const item of pool) {
    const ev = resolvePuzzleEval(item.rows || cfg.rows, item.cols || cfg.cols, item.metrics || {}, cfg.key, item);
    if (ev.starRating < minStars) minStars = ev.starRating;
    if (ev.starRating > maxStars) maxStars = ev.starRating;
    if (ev.timeLimitSec < minSec) minSec = ev.timeLimitSec;
    if (ev.timeLimitSec > maxSec) maxSec = ev.timeLimitSec;
    if (ev.baseRewardCoins < minCoins) minCoins = ev.baseRewardCoins;
    if (ev.baseRewardCoins > maxCoins) maxCoins = ev.baseRewardCoins;
  }

  const minStarStr = '★'.repeat(minStars) + '☆'.repeat(5 - minStars);
  const maxStarStr = '★'.repeat(maxStars) + '☆'.repeat(5 - maxStars);
  const starRange = minStars === maxStars ? minStarStr : `${minStarStr} ～ ${maxStarStr}`;
  const timeRange = minSec === maxSec
    ? `${formatMinuteLabel(minSec)} 分鐘`
    : `${formatMinuteLabel(minSec)} ～ ${formatMinuteLabel(maxSec)} 分鐘`;
  const coinRange = minCoins === maxCoins
    ? `${minCoins} 金幣`
    : `${minCoins} ～ ${maxCoins} 金幣`;

  const summary = { starRange, timeRange, coinRange };
  DIFFICULTY_SUMMARY_CACHE[cfg.key] = summary;
  return summary;
}

function renderTutorialCardItems(list) {
  return list.map(tut => {
    const isDone = saveData.tutorialCompleted.includes(tut.id);
    return `
      <div class="tut-item ${isDone ? 'done' : ''}">
        <div>
          <div style="font-weight:700; font-size:0.9rem; margin-bottom:4px;">
            ${isDone ? '✅' : '📘'} ${tut.title}
          </div>
          <div style="font-size:0.78rem; color:var(--text-muted); line-height:1.4;">${tut.desc}</div>
        </div>
        <button class="${isDone ? 'btn-replay' : 'btn-primary'}" style="padding:7px 10px; font-size:0.82rem;" onclick="startTutorial('${tut.id}')">
          ${isDone ? '🔄 已完成・再次體驗' : `開始任務 (+${tut.reward} ${COIN_SVG})`}
        </button>
      </div>
    `;
  }).join('');
}

function renderLobbyView() {
  const lobbyView = document.getElementById('view-lobby');
  const tutCard = document.getElementById('tutorialCard');
  const infiniteSection = document.getElementById('infiniteChallengeSection');
  const allTutorialsDone = TUTORIAL_PUZZLES.every(t => saveData.tutorialCompleted.includes(t.id));

  tutCard.style.display = 'block';
  if (allTutorialsDone) {
    lobbyView.appendChild(tutCard);
  } else {
    lobbyView.insertBefore(tutCard, infiniteSection);
  }

  const doneCount = TUTORIAL_PUZZLES.filter(t => saveData.tutorialCompleted.includes(t.id)).length;
  document.getElementById('tutProgressLabel').textContent = `${doneCount} / ${TUTORIAL_PUZZLES.length} 完成`;
  const controlTasks = TUTORIAL_PUZZLES.filter(t => t.category === 'controls');
  const advancedTasks = TUTORIAL_PUZZLES.filter(t => t.category === 'advanced');
  document.getElementById('tutorialList').style.display = 'block';
  document.getElementById('tutorialList').innerHTML = `
    <div class="tut-subsection-header" style="margin-top:0;">
      <span>🕹️ 基礎操作</span>
      <span class="tut-subsection-sub">快速了解畫面操作與如何進行遊戲</span>
    </div>
    <div class="tutorial-list">
      ${renderTutorialCardItems(controlTasks)}
    </div>
    <div class="tut-subsection-header">
      <span>🧠 進階技巧</span>
      <span class="tut-subsection-sub">快速上手高階遊戲技巧與經典定式</span>
    </div>
    <div class="tutorial-list">
      ${renderTutorialCardItems(advancedTasks)}
    </div>
  `;

  document.getElementById('difficultyGrid').innerHTML = Object.values(DIFFICULTY_CONFIG).map(cfg => {
    const unlocked = saveData.unlocks.difficulties.includes(cfg.key);
    const st = saveData.stats[cfg.key];
    const rangeInfo = getDifficultyRangeSummary(cfg);
    const prevUnlocked = !cfg.unlockReqPrev || saveData.unlocks.difficulties.includes(cfg.unlockReqPrev);
    const prevCleared = cfg.unlockReqPrev ? saveData.stats[cfg.unlockReqPrev].cleared : 0;
    const prevName = cfg.unlockReqPrev ? DIFFICULTY_CONFIG[cfg.unlockReqPrev].name : '';

    const reqMet = prevUnlocked && (prevCleared >= cfg.unlockReqCount);
    const coinsMet = saveData.coins >= cfg.unlockCoinCost;
    const canUnlock = reqMet && coinsMet;

    let unlockBtnText = '';
    if (!reqMet) {
      unlockBtnText = `🔒 尚未達成「${prevName}」門檻`;
    } else if (!coinsMet) {
      unlockBtnText = `${COIN_SVG} 需 ${formatCompactNumber(cfg.unlockCoinCost)} 金幣解鎖`;
    } else {
      unlockBtnText = `🔓 花費 ${formatCompactNumber(cfg.unlockCoinCost)} 金幣解鎖`;
    }

    return `
      <div class="diff-card ${unlocked ? '' : 'locked'}">
        <div>
          <div class="diff-header">
            <span class="diff-name">${cfg.name}</span>
            <span class="diff-size">${cfg.rows}×${cfg.cols}</span>
          </div>
          <div class="diff-meta" style="margin-top:8px;">
            <div>⏱ 遊戲時間：<strong>${rangeInfo.timeRange}</strong></div>
            <div>${COIN_SVG} 通關獎勵：<strong>${rangeInfo.coinRange}</strong> + 速度加成</div>
            <div>🏅 累計通關：<strong>${formatCompactNumber(st.cleared)} 題</strong></div>
            <div>⚡ 閃電戰最高：<strong>${formatCompactNumber(saveData.blitzBestByDiff?.[cfg.key] || 0)} 題連破</strong></div>
          </div>
        </div>
        ${unlocked
          ? `<div class="diff-actions-row">
              <button class="btn-primary" onclick="startDifficultyGame('${cfg.key}')">▶ 開始挑戰</button>
              <button class="btn-blitz-card" onclick="startBlitzMode('${cfg.key}')">🔥 ${getBlitzConfig(cfg.key).startSec}s 閃電戰</button>
            </div>`
          : `<div style="display:flex; flex-direction:column; gap:8px;">
              <div class="unlock-req-box">
                <div class="unlock-req-row ${reqMet ? 'met' : ''}">
                  <span>${reqMet ? '✅' : '🔒'} 條件一：「${prevName}」通關達 ${cfg.unlockReqCount} 題</span>
                  <span><strong>${formatCompactNumber(prevCleared)}/${cfg.unlockReqCount}</strong></span>
                </div>
                <div class="unlock-req-row ${coinsMet ? 'met' : ''}">
                  <span>${coinsMet ? '✅' : '🔒'} 條件二：持有金幣達 ${formatCompactNumber(cfg.unlockCoinCost)}</span>
                  <span><strong>${formatCompactNumber(saveData.coins)}/${formatCompactNumber(cfg.unlockCoinCost)}</strong></span>
                </div>
              </div>
              <button class="${canUnlock ? 'btn-accent' : 'btn-outline'}" ${canUnlock ? '' : 'disabled'} onclick="unlockDifficultyEarly('${cfg.key}')">
                ${unlockBtnText}
              </button>
            </div>`
        }
      </div>
    `;
  }).join('');
}

function renderShopView() {
  const shopSection = document.getElementById('view-shop');
  const featuresCard = document.getElementById('shopFeaturesCard');
  const allFeaturesUnlocked = Object.values(saveData.unlocks.features).every(Boolean);
  if (shopSection && featuresCard) {
    if (allFeaturesUnlocked) shopSection.appendChild(featuresCard);
    else shopSection.prepend(featuresCard);
  }
  const draftUnlocked = saveData.unlocks.features.draftCheckpoint;
  document.getElementById('shopFeaturesGrid').innerHTML = `
    <div class="shop-card">
      <div>
        <div style="font-weight:800; font-size:1rem; margin-bottom:4px;">📌 草稿試錯點與一鍵回溯系統</div>
        <div style="font-size:0.82rem; color:var(--text-muted); line-height:1.45;">
          解鎖後可在盤面隨時建立「試錯檢查點」，假設推演期間的線段會以虛線顯示，推演失敗可一鍵退回原點。
        </div>
      </div>
      <button class="${draftUnlocked ? 'btn-outline' : 'btn-primary'}" ${draftUnlocked ? 'disabled' : ''} onclick="buyFeatureDraft()">
        ${draftUnlocked ? '✅ 已永久解鎖' : `${COIN_SVG} 500 金幣永久解鎖`}
      </button>
    </div>
  `;

  document.getElementById('shopItemsGrid').innerHTML = SHOP_ITEMS.map(item => {
    const owned = saveData.inventory[item.key] || 0;
    return `
      <div class="shop-card">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <strong style="font-size:0.95rem;">${item.name}</strong>
            <span class="pill" style="font-size:0.75rem;">持有 ${formatCompactNumber(owned)}</span>
          </div>
          <div style="font-size:0.8rem; color:var(--text-muted); line-height:1.4;">${item.desc}</div>
        </div>
        <button class="btn-primary" onclick="buyShopItem('${item.key}')">${COIN_SVG} ${item.price} 金幣購買 ×1</button>
      </div>
    `;
  }).join('');

  document.getElementById('shopThemesGrid').innerHTML = SHOP_THEMES.map(theme => {
    const owned = saveData.unlocks.themes.includes(theme.key);
    const active = saveData.unlocks.activeTheme === theme.key;
    return `
      <div class="shop-card">
        <div>
          <div style="font-weight:800; font-size:0.95rem; margin-bottom:4px;">${theme.name}</div>
          <div style="font-size:0.8rem; color:var(--text-muted); line-height:1.4;">${theme.desc}</div>
        </div>
        <button class="${active ? 'btn-outline' : (owned ? 'btn-primary' : 'btn-accent')}" ${active ? 'disabled' : ''} onclick="buyOrEquipTheme('${theme.key}')">
          ${active ? '✓ 目前使用中' : (owned ? '套用此主題' : `${COIN_SVG} ${theme.price} 金幣解鎖`)}
        </button>
      </div>
    `;
  }).join('');
}

function renderStatsView() {
  document.getElementById('statsTableBody').innerHTML = Object.values(DIFFICULTY_CONFIG).map(cfg => {
    const st = saveData.stats[cfg.key];
    const avgElapsed = st.cleared > 0
      ? (st.totalElapsedSec > 0
        ? Math.round(st.totalElapsedSec / st.cleared)
        : Math.max(0, Math.round(cfg.baseTimeSec - (st.totalRemainingSec / st.cleared))))
      : 0;
    const bestElapsed = st.cleared > 0
      ? (st.bestElapsedSec > 0
        ? Math.round(st.bestElapsedSec)
        : Math.max(0, Math.round(cfg.baseTimeSec - st.bestRemainingSec)))
      : 0;
    const avgStr = st.cleared > 0 ? `<strong>${formatSeconds(avgElapsed)}</strong> (${avgElapsed}s)` : '—';
    const bestStr = st.cleared > 0 ? `<strong>${formatSeconds(bestElapsed)}</strong> (${bestElapsed}s)` : '—';
    const qualified = st.cleared >= 10;
    return `
      <tr>
        <td><strong>${cfg.name}</strong> (${cfg.rows}×${cfg.cols})</td>
        <td><strong>${formatCompactNumber(st.cleared)}</strong> 題</td>
        <td>${avgStr}</td>
        <td>${bestStr}</td>
        <td><strong>🔥 ${formatCompactNumber(saveData.blitzBestByDiff?.[cfg.key] || 0)}</strong> 題</td>
        <td>
          ${qualified
            ? `<span style="color:var(--success); font-weight:700;">✅ 已具極速榜資格</span>`
            : `<span style="color:var(--text-muted);">尚差 ${10 - st.cleared} 場入榜</span>`}
        </td>
      </tr>
    `;
  }).join('');
  renderCloudLeaderboardTable();
}

function openNicknameModal() {
  document.getElementById('nicknameInput').value = saveData.nickname || '';
  document.getElementById('nicknameModal').classList.add('active');
}

function saveNickname() {
  const val = document.getElementById('nicknameInput').value.trim();
  if (val.length < 2 || val.length > 12) {
    showToast('暱稱長度請介於 2 至 12 個字元之間');
    return;
  }
  saveData.nickname = val;
  persistSave();
  closeModal('nicknameModal');
  showToast(`已更新暱稱為「${val}」`);
}

function openBackupModal() {
  const encoded = btoa(encodeURIComponent(JSON.stringify(saveData)));
  document.getElementById('backupCodeArea').value = encoded;
  document.getElementById('backupModal').classList.add('active');
}

function copyBackupCode() {
  const area = document.getElementById('backupCodeArea');
  area.select();
  navigator.clipboard?.writeText(area.value);
  showToast('📋 已複製存檔碼至剪貼簿！');
}

function importBackupCode() {
  try {
    const raw = document.getElementById('backupCodeArea').value.trim();
    const decoded = JSON.parse(decodeURIComponent(atob(raw)));
    if (!decoded.playerUUID || typeof decoded.coins !== 'number') throw new Error('Invalid format');
    saveData = decoded;
    persistSave();
    applyTheme();
    renderLobbyView();
    closeModal('backupModal');
    showToast('✅ 存檔已成功匯入並還原！');
  } catch (e) {
    showToast('❌ 存檔碼格式錯誤，請確認是否完整複製');
  }
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function openTitlesModal() {
  const info = computeLevelInfo(saveData.xp || 0);
  const summaryEl = document.getElementById('titlesModalSummary');
  const listEl = document.getElementById('titlesListContainer');
  if (summaryEl) {
    summaryEl.textContent = `目前等級：Lv.${info.lv}「${info.title}」（${info.curXp} / ${info.nextXp} XP）`;
  }
  if (listEl) {
    listEl.innerHTML = LEVEL_TITLES.map((tier, idx) => {
      const nextTier = LEVEL_TITLES[idx + 1];
      const unlocked = info.lv >= tier.minLv;
      const isCurrent = unlocked && (!nextTier || info.lv < nextTier.minLv);
      const statusHtml = isCurrent
        ? `<span style="color:var(--primary); font-weight:800; font-size:0.78rem;">✨ 目前稱號</span>`
        : (unlocked
          ? `<span style="color:var(--success); font-weight:700; font-size:0.78rem;">✅ 已解鎖</span>`
          : `<span style="color:var(--text-muted); font-size:0.76rem;">🔒 差 ${tier.minLv - info.lv} 級</span>`);
      return `
        <div class="title-tier-row ${isCurrent ? 'current' : (unlocked ? 'unlocked' : '')}">
          <div style="display:flex; align-items:center; gap:9px; min-width:0;">
            <span class="title-tier-lv">Lv.${tier.minLv}+</span>
            <div style="min-width:0;">
              <div style="font-weight:800; font-size:0.9rem;">${tier.icon} ${tier.title}</div>
              <div style="font-size:0.75rem; color:var(--text-muted);">${tier.desc}</div>
            </div>
          </div>
          <div style="flex-shrink:0;">${statusHtml}</div>
        </div>
      `;
    }).join('');
  }
  document.getElementById('titlesModal').classList.add('active');
}

function updateHeroQuickCardUI() {
  const info = computeLevelInfo(saveData.xp || 0);
  const lvEl = document.getElementById('heroLvBadge');
  const titleEl = document.getElementById('heroTitleText');
  const xpEl = document.getElementById('heroXpText');
  const fillEl = document.getElementById('heroXpFill');

  if (lvEl) lvEl.textContent = `Lv.${info.lv}`;
  if (titleEl) titleEl.textContent = info.title;
  if (xpEl) xpEl.textContent = `${info.curXp} / ${info.nextXp} XP`;
  if (fillEl) fillEl.style.width = `${info.pct}%`;
}

function updateBlitzBanner() {
  const bar = document.getElementById('blitzBanner');
  if (!bar) return;
  if (activeGame && activeGame.mode === 'blitz' && blitzSession) {
    const dk = blitzSession.diffKey || 'beginner';
    bar.classList.add('active');
    const bonusSec = computeBlitzBonusSeconds(activeGame, dk);
    const best = Number(saveData.blitzBestByDiff?.[dk] || 0);
    document.getElementById('blitzBannerCleared').textContent = `🔥 連破 ${blitzSession.cleared} 題（本題破關 +${bonusSec} 秒）`;
    document.getElementById('blitzBannerBest').textContent = `最高：${best} 題`;
  } else {
    bar.classList.remove('active');
  }
}

// Ghost Challenge Banner & Deep Links
function updateGhostBanner() {
  const bar = document.getElementById('ghostBanner');
  if (!bar) return;
  if (activeGhostChallenge && activeGame && activeGame.mode === 'standard') {
    bar.classList.add('active');
    const diff = (activeGhostChallenge.targetSec || 0) - (activeGame.elapsedSec || 0);
    document.getElementById('ghostBannerText').textContent = `👻 挑戰「${activeGhostChallenge.name}」紀錄：${formatSeconds(activeGhostChallenge.targetSec)}`;
    document.getElementById('ghostBannerDiff').textContent = diff >= 0 ? `剩 ${formatSeconds(diff)} 超越` : `落後 ${formatSeconds(-diff)}`;
  } else {
    bar.classList.remove('active');
  }
}

async function handleUrlDeepLinks() {
  try {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const room = params.get('room');
    const chDiff = params.get('challenge');
    if (room && /^\d{5}$/.test(room)) {
      switchView('multiplayer');
      const input = document.getElementById('joinRoomCodeInput');
      if (input) input.value = room;
      showToast(`已帶入房號 ${room}，點擊「加入」即可進房！`);
    } else if (mode === 'daily') {
      switchView('daily');
    } else if (mode === 'blitz') {
      await startBlitzMode(params.get('diff') || 'beginner');
    } else if (chDiff && DIFFICULTY_CONFIG[chDiff] && params.get('id')) {
      await startGhostChallenge(
        chDiff,
        params.get('id'),
        params.get('rot') || 0,
        params.get('flip') || 0,
        params.get('ghost') || 60,
        params.get('name') || '好友'
      );
    }
  } catch (_) {}
}

// Spoiler-Free Emoji Share Card
function buildShareText(payload) {
  const baseUrl = window.location.origin + window.location.pathname;
  const nick = saveData.nickname || '圍籬玩家';
  if (!payload) return '';
  if (payload.type === 'daily') {
    const shareUrl = `${baseUrl}?mode=daily`;
    return [
      `🧩 數迴・圍籬笆｜每日挑戰 ${payload.dateKey}`,
      `⏱️ 完賽耗時：${formatSeconds(payload.elapsedSec)}`,
      `🟩🟨🟦 三題全破・零劇透`,
      `來挑戰今天的同題 👉 ${shareUrl}`
    ].join('\n');
  }
  if (payload.type === 'blitz') {
    const dk = payload.diffKey || 'beginner';
    const dName = payload.diffName || '入門';
    const sSec = payload.startSec || 60;
    const shareUrl = `${baseUrl}?mode=blitz&diff=${encodeURIComponent(dk)}`;
    return [
      `⚡ 數迴・圍籬笆｜${dName} ${sSec}s 閃電戰`,
      `🔥 本局連破：${payload.cleared} 題（最高 ${payload.best} 題）`,
      `來挑戰你的極限連破 👉 ${shareUrl}`
    ].join('\n');
  }
  const shareUrl = `${baseUrl}?challenge=${encodeURIComponent(payload.diffKey)}&id=${encodeURIComponent(payload.puzzleId)}&rot=${payload.rot}&flip=${payload.flipH}&ghost=${payload.elapsedSec}&name=${encodeURIComponent(nick)}`;
  return [
    `🏆 數迴・圍籬笆｜${payload.diffName} ${payload.rows}×${payload.cols} ${payload.starText}`,
    `⏱️ 我的紀錄：${formatSeconds(payload.elapsedSec)}`,
    `敢來挑戰這張「完全同一題」嗎？👻`,
    `👉 ${shareUrl}`
  ].join('\n');
}

function shareTextNow(text, eventMeta = {}) {
  trackEvent('share_click', eventMeta);
  if (navigator.share) {
    navigator.share({ text }).catch(() => {
      navigator.clipboard?.writeText(text).catch(() => {});
      showToast('📋 戰績卡已複製到剪貼簿！快貼到 Threads / IG / LINE 吧');
    });
    return;
  }
  navigator.clipboard?.writeText(text)
    .then(() => showToast('📋 戰績卡已複製到剪貼簿！快貼到 Threads / IG / LINE 吧'))
    .catch(() => showToast('複製失敗，請手動選取分享'));
}

function shareLastResult() {
  if (!lastSharePayload) return;
  shareTextNow(buildShareText(lastSharePayload), { type: lastSharePayload.type });
}

function shareDailySummary() {
  const dateKey = getTaiwanDateKey();
  const dailyBaseTotalSec = DIFFICULTY_CONFIG.beginner.baseTimeSec + DIFFICULTY_CONFIG.normal.baseTimeSec + DIFFICULTY_CONFIG.hard.baseTimeSec;
  const elapsedSec = (typeof saveData.dailyTournament.lastElapsedSec === 'number' && saveData.dailyTournament.lastElapsedSec >= 0)
    ? Math.round(saveData.dailyTournament.lastElapsedSec)
    : Math.max(0, Math.round(dailyBaseTotalSec - Number(saveData.dailyTournament.lastScoreSec || 0)));
  shareTextNow(buildShareText({
    type: 'daily',
    dateKey,
    elapsedSec,
    streak: Number(saveData.dailyTournament.streak || 1)
  }), { type: 'daily_view' });
}

// Async Bootstrap Initialization (Non-blocking first paint + lazy puzzle bank prefetch)
async function bootstrapApp() {
  applyTheme();
  updateHeaderUI();
  updateBagButtonUI();
  renderCustomStageBuilder();
  renderLobbyView();
  if (getGasUrl()) {
    syncCloudLeaderboards(false);
  } else {
    updateCloudBadgeUI('offline');
  }
  // 零摩擦進場：不強制彈出暱稱視窗，自動指派友善預設暱稱，點擊頂部膠囊隨時可改
  if (!saveData.nickname) {
    const randNum = Math.floor(1000 + Math.random() * 9000);
    saveData.nickname = `圍籬玩家#${randNum}`;
    persistSave();
  }
  updateHeroQuickCardUI();
  trackEvent('first_load', { hasGas: Boolean(getGasUrl()) });
  registerPwaServiceWorker();
  prefetchUnlockedPuzzleBanks();
  await handleUrlDeepLinks();
  setInterval(() => {
    const dailyView = document.getElementById('view-daily');
    if (dailyView && dailyView.classList.contains('active')) {
      renderDailyTournamentView();
    }
  }, 1000);
}

// PWA Service Worker Registration (無強制安裝橫幅)
function registerPwaServiceWorker() {
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

// Desktop Keyboard Shortcuts
document.addEventListener('keydown', e => {
  const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;

  if (e.key === 'Escape') {
    const activeModal = document.querySelector('.modal-backdrop.active');
    if (activeModal && activeModal.id === 'timeCapsulePromptModal') {
      return;
    }
    if (activeModal && activeModal.id) {
      activeModal.classList.remove('active');
      return;
    }
    const checkup = document.getElementById('checkupPanel');
    if (checkup && checkup.classList.contains('active')) {
      closeCheckupPanel();
    }
    return;
  }

  const inArena = document.getElementById('view-arena')?.classList.contains('active');
  if (!inArena || !activeGame) return;

  if (document.querySelector('.modal-backdrop.active')) return;

  const isMod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();

  if (isMod && k === 'z') {
    e.preventDefault();
    if (e.shiftKey) redoMove();
    else undoMove();
    return;
  }
  if (isMod && k === 'y') {
    e.preventDefault();
    redoMove();
    return;
  }
  if (isMod || e.altKey) return;

  if (e.code === 'Space' || k === 'x') {
    e.preventDefault();
    setToolMode(toolMode === 'line' ? 'cross' : 'line');
    return;
  }
  if (k === '1') {
    setToolMode('line');
    return;
  }
  if (k === '2') {
    setToolMode('cross');
    return;
  }
  if (k === 'p') {
    togglePause();
    return;
  }
  if (k === 'd' && activeGame.mode !== 'multiplayer' && !activeGame.solutionRevealed && !activeGame.isPaused) {
    handleDraftButton();
    return;
  }
  if (k === 'b' && activeGame.mode === 'standard' && !activeGame.solutionRevealed && !activeGame.isPaused) {
    openBagModal();
  }
});

bootstrapApp();
