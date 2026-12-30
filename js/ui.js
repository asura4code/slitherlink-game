/* Stage 2 UI rendering: topbar, bottom nav, bottom sheets, lobby hero, daily card, profile hub & podium leaderboards */

let tutorialManualCollapsed = null;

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
  const diffTabs = document.getElementById('lbDiffTabs');
  if (diffTabs) {
    diffTabs.style.display = (typeKey === 'daily' || typeKey === 'tower') ? 'none' : 'flex';
  }
  renderCloudLeaderboardTable();
}

function getAvatarInitial(name) {
  const cleaned = String(name || '玩').trim();
  return cleaned ? cleaned.slice(0, 1).toUpperCase() : '玩';
}

function renderMiniBadgesHtml(badgeIds) {
  if (!Array.isArray(badgeIds) || badgeIds.length === 0 || typeof getAchievementMeta !== 'function') return '';
  return badgeIds.slice(0, 2).map(id => {
    const m = getAchievementMeta(id);
    if (!m) return '';
    return `<span class="badge-chip mini">${uiIcon(m.icon, 9)}<span>${escapeHtml(m.shortLabel || m.name.slice(0, 2))}</span></span>`;
  }).join('');
}

/**
 * Shared Top-3 Podium + Player Card List renderer.
 * items: [{ playerUUID, nickname, isMe, primaryText, secondaryText, unitText, avatarFrame, badges }]
 */
function renderPodiumLeaderboard(container, items, emptyMessage) {
  if (!container) return;
  if (!Array.isArray(items) || items.length === 0) {
    container.innerHTML = `
      <div class="lb-empty">
        ${uiIcon('trophy', 26)}
        <div>${escapeHtml(emptyMessage)}</div>
      </div>
    `;
    return;
  }

  const top3 = items.slice(0, 3);
  const rest = items.slice(3, 30);

  // Classic podium visual order: 2nd (left) — 1st (center) — 3rd (right)
  const podiumOrder = [];
  if (top3[1]) podiumOrder.push({ rank: 2, item: top3[1] });
  if (top3[0]) podiumOrder.push({ rank: 1, item: top3[0] });
  if (top3[2]) podiumOrder.push({ rank: 3, item: top3[2] });

  const podiumHtml = `
    <div class="lb-podium">
      ${podiumOrder.map(({ rank, item }) => {
        const frameCls = item.avatarFrame && item.avatarFrame !== 'none' ? `frame-${escapeHtml(item.avatarFrame)}` : '';
        const badgesHtml = renderMiniBadgesHtml(item.badges);
        return `
        <div class="lb-podium-slot rank-${rank} ${item.isMe ? 'is-me' : ''}">
          ${rank === 1 ? `<div class="lb-podium-crown">${uiIcon('crown', 18)}</div>` : ''}
          <div class="lb-avatar ${frameCls}">${escapeHtml(getAvatarInitial(item.nickname))}</div>
          <div class="lb-podium-name">${escapeHtml(item.nickname)}${item.isMe ? ' (你)' : ''}</div>
          ${badgesHtml ? `<div style="display:flex; gap:3px; justify-content:center; flex-wrap:wrap;">${badgesHtml}</div>` : ''}
          <div class="lb-podium-score tabular-num">${escapeHtml(item.primaryText)}</div>
          <div class="lb-podium-sub tabular-num">${escapeHtml(item.secondaryText || '')}</div>
          <div class="lb-pillar">${rank}</div>
        </div>
      `;
      }).join('')}
    </div>
  `;

  const listHtml = rest.length > 0 ? `
    <div class="lb-card-list">
      ${rest.map((item, idx) => {
        const rank = idx + 4;
        const frameCls = item.avatarFrame && item.avatarFrame !== 'none' ? `frame-${escapeHtml(item.avatarFrame)}` : '';
        const badgesHtml = renderMiniBadgesHtml(item.badges);
        return `
          <div class="lb-row-card ${item.isMe ? 'is-me' : ''}">
            <div class="lb-row-left">
              <div class="lb-rank-num tabular-num">#${rank}</div>
              <div class="lb-avatar ${frameCls}">${escapeHtml(getAvatarInitial(item.nickname))}</div>
              <div class="lb-row-info">
                <div class="lb-row-name">${escapeHtml(item.nickname)}${item.isMe ? ' (你)' : ''} ${badgesHtml}</div>
                <div class="lb-row-meta tabular-num">${escapeHtml(item.secondaryText || '')}</div>
              </div>
            </div>
            <div class="lb-row-right">
              <div class="lb-row-score tabular-num">${escapeHtml(item.primaryText)}</div>
              ${item.unitText ? `<div class="lb-row-unit">${escapeHtml(item.unitText)}</div>` : ''}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  ` : '';

  container.innerHTML = podiumHtml + listHtml;
}

function renderCloudLeaderboardTable() {
  const container = document.getElementById('cloudLeaderboardContainer');
  if (!container) return;

  const diffTabs = document.getElementById('lbDiffTabs');
  if (diffTabs) {
    diffTabs.style.display = (selectedLbType === 'daily' || selectedLbType === 'tower') ? 'none' : 'flex';
  }

  const myFrame = saveData.cosmetics?.activeFrame || 'none';
  const myBadges = (saveData.cosmetics?.equippedBadges || []).slice(0, 2);

  if (selectedLbType === 'daily') {
    const { dateKey, allCleared, dailyBaseTotalSec, myDailyElapsed } = getDailyStateSummary();
    const resolveDailyElapsed = (r) => {
      if (typeof r.elapsedSec === 'number' && !Number.isNaN(r.elapsedSec) && r.elapsedSec >= 0) return Math.round(r.elapsedSec);
      return Math.max(0, Math.round(dailyBaseTotalSec - Number(r.remainingSec || 0)));
    };
    const rows = (cloudCache.dailyScores || []).map(r => ({ ...r }));
    if (allCleared && !rows.some(r => r.playerUUID === saveData.playerUUID)) {
      rows.push({
        dateKey,
        playerUUID: saveData.playerUUID,
        nickname: saveData.nickname || '圍籬挑戰者',
        elapsedSec: myDailyElapsed,
        avatarFrame: myFrame,
        badges: myBadges
      });
    }
    rows.sort((a, b) => resolveDailyElapsed(a) - resolveDailyElapsed(b));
    const items = rows.slice(0, 30).map(r => ({
      playerUUID: r.playerUUID,
      nickname: r.nickname,
      isMe: r.playerUUID === saveData.playerUUID,
      avatarFrame: r.playerUUID === saveData.playerUUID ? myFrame : r.avatarFrame,
      badges: r.playerUUID === saveData.playerUUID ? myBadges : r.badges,
      primaryText: formatSeconds(resolveDailyElapsed(r)),
      secondaryText: '3/3 全破',
      unitText: '累計耗時'
    }));
    renderPodiumLeaderboard(container, items, '今日尚無 3 題全破紀錄，快搶下今日第一');
    return;
  }

  if (selectedLbType === 'tower') {
    const list = (cloudCache.towerScores || []).map(r => ({ ...r }));
    const myBestFloor = Number(saveData.towerBestFloor || 0);
    if (myBestFloor > 0) {
      const existing = list.find(r => r.playerUUID === saveData.playerUUID);
      if (existing) {
        if (myBestFloor >= Number(existing.bestFloor || 0)) {
          existing.bestFloor = myBestFloor;
          existing.bestElapsedSec = Number(saveData.towerBestElapsedSec || existing.bestElapsedSec || 0);
        }
        existing.nickname = saveData.nickname || existing.nickname;
        existing.avatarFrame = myFrame;
        existing.badges = myBadges;
      } else {
        list.push({
          playerUUID: saveData.playerUUID,
          nickname: saveData.nickname || '圍籬挑戰者',
          bestFloor: myBestFloor,
          bestElapsedSec: Number(saveData.towerBestElapsedSec || 0),
          avatarFrame: myFrame,
          badges: myBadges
        });
      }
    }
    list.sort((a, b) => Number(b.bestFloor || 0) - Number(a.bestFloor || 0) || Number(a.bestElapsedSec || 99999) - Number(b.bestElapsedSec || 99999));
    const items = list.slice(0, 30).map(row => ({
      playerUUID: row.playerUUID,
      nickname: row.nickname,
      isMe: row.playerUUID === saveData.playerUUID,
      avatarFrame: row.playerUUID === saveData.playerUUID ? myFrame : row.avatarFrame,
      badges: row.playerUUID === saveData.playerUUID ? myBadges : row.badges,
      primaryText: `第 ${formatCompactNumber(row.bestFloor || 0)} 層`,
      secondaryText: row.bestElapsedSec > 0 ? `耗時 ${formatSeconds(row.bestElapsedSec)}` : '生存闖關',
      unitText: '最高樓層'
    }));
    renderPodiumLeaderboard(container, items, '尚無爬塔生存紀錄，立即挑戰無盡爬塔');
    return;
  }

  if (selectedLbType === 'blitz') {
    const bCfg = getBlitzConfig(selectedLbDiff);
    const list = (cloudCache.blitzScores || []).filter(r => r.difficulty === selectedLbDiff).map(r => ({ ...r }));
    const myBest = Number(saveData.blitzBestByDiff?.[selectedLbDiff] || 0);
    if (myBest > 0) {
      const existing = list.find(r => r.playerUUID === saveData.playerUUID);
      if (existing) {
        existing.bestCleared = Math.max(Number(existing.bestCleared || 0), myBest);
        existing.nickname = saveData.nickname || existing.nickname;
        existing.avatarFrame = myFrame;
        existing.badges = myBadges;
      } else {
        list.push({
          playerUUID: saveData.playerUUID,
          nickname: saveData.nickname || '圍籬挑戰者',
          difficulty: selectedLbDiff,
          bestCleared: myBest,
          avatarFrame: myFrame,
          badges: myBadges
        });
      }
    }
    list.sort((a, b) => Number(b.bestCleared || 0) - Number(a.bestCleared || 0));
    const items = list.slice(0, 30).map(row => ({
      playerUUID: row.playerUUID,
      nickname: row.nickname,
      isMe: row.playerUUID === saveData.playerUUID,
      avatarFrame: row.playerUUID === saveData.playerUUID ? myFrame : row.avatarFrame,
      badges: row.playerUUID === saveData.playerUUID ? myBadges : row.badges,
      primaryText: `${formatCompactNumber(row.bestCleared || 0)} 題連破`,
      secondaryText: `起始 ${bCfg.startSec}s`,
      unitText: '閃電戰紀錄'
    }));
    renderPodiumLeaderboard(container, items, '此難度尚無閃電戰連破紀錄，快來搶下第一');
    return;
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
      avatarFrame: myFrame,
      badges: myBadges,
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

  const emptyMsg = selectedLbType === 'speed'
    ? '此難度尚無滿 10 場入榜的全服玩家'
    : (selectedLbType === 'weekly' ? '本週此難度尚無衝榜紀錄，快搶下本週第一' : '目前尚無全服戰績紀錄');

  const items = filtered.slice(0, 30).map(row => {
    const avgElapsed = resolveRowAvgElapsed(row);
    const bestElapsed = resolveRowBestElapsed(row);
    const isMe = row.playerUUID === saveData.playerUUID;
    if (selectedLbType === 'speed') {
      return {
        playerUUID: row.playerUUID,
        nickname: row.nickname,
        isMe,
        avatarFrame: isMe ? myFrame : row.avatarFrame,
        badges: isMe ? myBadges : row.badges,
        primaryText: formatSeconds(avgElapsed),
        secondaryText: `${formatCompactNumber(row.cleared)} 題・最佳 ${formatSeconds(bestElapsed)}`,
        unitText: '平均耗時'
      };
    }
    return {
      playerUUID: row.playerUUID,
      nickname: row.nickname,
      isMe,
      avatarFrame: isMe ? myFrame : row.avatarFrame,
      badges: isMe ? myBadges : row.badges,
      primaryText: `${formatCompactNumber(row.cleared)} 題`,
      secondaryText: `均 ${formatSeconds(avgElapsed)}・佳 ${formatSeconds(bestElapsed)}`,
      unitText: '累計通關'
    };
  });

  renderPodiumLeaderboard(container, items, emptyMsg);
}

function getDailyStateSummary() {
  const dateKey = getTaiwanDateKey();
  pruneExpiredDailyInProgress(dateKey);
  const slotSum = typeof getDailySlotsSummary === 'function'
    ? getDailySlotsSummary(dateKey)
    : {
        dateKey,
        rec: {},
        clearedCount: saveData.dailyTournament.completedDate === dateKey ? 3 : 0,
        allCleared: saveData.dailyTournament.completedDate === dateKey,
        totalElapsedSec: Number(saveData.dailyTournament.lastElapsedSec || 0),
        totalRemainingSec: Number(saveData.dailyTournament.lastScoreSec || 0),
        maxCombo: 0
      };
  const allCleared = Boolean(slotSum.allCleared) || saveData.dailyTournament.completedDate === dateKey;
  const clearedCount = allCleared ? 3 : Number(slotSum.clearedCount || 0);
  const dailyBaseTotalSec = DIFFICULTY_CONFIG.beginner.baseTimeSec + DIFFICULTY_CONFIG.normal.baseTimeSec + DIFFICULTY_CONFIG.hard.baseTimeSec;
  const myDailyElapsed = allCleared
    ? (slotSum.totalElapsedSec > 0
      ? Math.round(slotSum.totalElapsedSec)
      : ((typeof saveData.dailyTournament.lastElapsedSec === 'number' && saveData.dailyTournament.lastElapsedSec >= 0)
        ? Math.round(saveData.dailyTournament.lastElapsedSec)
        : Math.max(0, Math.round(dailyBaseTotalSec - Number(saveData.dailyTournament.lastScoreSec || 0)))))
    : 0;
  const streak = Number(saveData.dailyTournament.streak || 0);
  const bestStreak = Math.max(streak, Number(saveData.dailyTournament.bestStreak || 0));
  const streakLitToday = clearedCount > 0 || saveData.dailyTournament.streakDate === dateKey || saveData.dailyTournament.completedDate === dateKey;
  return {
    dateKey,
    rec: slotSum.rec || {},
    clearedCount,
    allCleared,
    playedToday: allCleared,
    streakLitToday,
    dailyBaseTotalSec,
    myDailyElapsed,
    streak,
    bestStreak
  };
}

function renderDailyCheckinStrip(containerId, compact = false) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const doneSet = getDailyCompletedDateSet();
  const frozenSet = new Set(Array.isArray(saveData.dailyTournament?.frozenDates) ? saveData.dailyTournament.frozenDates : []);
  const cells = [];
  for (let offset = -6; offset <= 0; offset++) {
    const key = getTaiwanDateKeyOffset(offset);
    const checked = doneSet.has(key);
    const frozen = !checked && frozenSet.has(key);
    const isToday = offset === 0;
    const wk = isToday ? '今' : getTaiwanWeekdayLabel(key);
    const dayNum = Number(key.slice(8, 10));
    const title = checked
      ? `${key} 已打卡`
      : (frozen ? `${key} 已由連勝保盾守護` : (isToday ? `${key} 今日待打卡` : key));
    const dotContent = checked
      ? uiIcon('check', compact ? 11 : 13)
      : (frozen ? uiIcon('shield-check', compact ? 11 : 13) : dayNum);
    cells.push(`
      <div class="checkin-day ${checked ? 'checked' : ''} ${frozen ? 'frozen' : ''} ${isToday ? 'is-today' : ''}" title="${title}">
        <span class="checkin-wk">${wk}</span>
        <span class="checkin-dot tabular-num">${dotContent}</span>
      </div>
    `);
  }
  el.innerHTML = cells.join('');
}

function updateLobbyDailyCardUI() {
  const { rec, clearedCount, allCleared, streakLitToday, myDailyElapsed, streak, bestStreak } = getDailyStateSummary();
  const streakEl = document.getElementById('lobbyDailyStreak');
  const titleEl = document.getElementById('lobbyDailyTitle');
  const cdEl = document.getElementById('lobbyDailyCountdown');
  const btnEl = document.getElementById('btnLobbyDailyAction');
  const dotsEl = document.getElementById('lobbyDailySlotDots');

  if (streakEl) {
    streakEl.innerHTML = `${uiIcon('flame', 13)}<span>${streak > 0 ? `連勝 ${streak} 天` : (bestStreak > 0 ? `最長 ${bestStreak} 天` : '開啟連勝紀錄')}</span>`;
  }
  if (cdEl) {
    cdEl.textContent = getMidnightCountdownText();
  }
  if (titleEl) {
    if (allCleared) {
      titleEl.textContent = `今日 3/3 全破・累計 ${formatSeconds(myDailyElapsed)}`;
    } else if (streakLitToday || clearedCount > 0) {
      titleEl.textContent = `今日已打卡（${clearedCount}/3）・再破 ${3 - clearedCount} 題入日榜`;
    } else {
      titleEl.textContent = '任破 1 題即打卡・三題全破上日榜';
    }
  }
  if (btnEl) {
    if (allCleared) {
      btnEl.classList.remove('primary');
      btnEl.innerHTML = `<span>查看日榜</span>${uiIcon('chevron-right', 15)}`;
      btnEl.onclick = () => switchView('daily');
    } else if (clearedCount > 0) {
      btnEl.classList.add('primary');
      btnEl.innerHTML = `<span>繼續今日</span>${uiIcon('chevron-right', 15)}`;
      btnEl.onclick = () => switchView('daily');
    } else {
      btnEl.classList.add('primary');
      btnEl.innerHTML = `<span>進入今日</span>${uiIcon('chevron-right', 15)}`;
      btnEl.onclick = () => switchView('daily');
    }
  }
  if (dotsEl && typeof DAILY_SLOT_ORDER !== 'undefined') {
    dotsEl.innerHTML = DAILY_SLOT_ORDER.map(dk => {
      const slot = rec[dk] || {};
      const rw = DAILY_SLOT_REWARDS[dk] || { label: dk, coins: 0 };
      const isDone = Boolean(slot.cleared);
      const isProg = !isDone && Boolean(slot.inProgress);
      const subText = isDone
        ? `✓ ${formatSeconds(slot.elapsedSec || 0)}`
        : (isProg ? '進行中' : `+${rw.coins} 幣`);
      const cls = isDone ? 'done' : (isProg ? 'progress' : '');
      const action = isDone ? `switchView('daily')` : `startDailySlot('${dk}')`;
      return `
        <button type="button" class="daily-slot-dot ${cls}" onclick="${action}">
          <span>${rw.label}</span>
          <span class="slot-dot-sub tabular-num">${subText}</span>
        </button>
      `;
    }).join('');
  }
  renderDailyCheckinStrip('lobbyDailyCheckinStrip', true);
}

function renderDailyTournamentView() {
  const { dateKey, rec, clearedCount, allCleared, playedToday, streakLitToday, dailyBaseTotalSec, myDailyElapsed, streak, bestStreak } = getDailyStateSummary();
  const countdown = getMidnightCountdownText();

  document.getElementById('dailyDateBadge').textContent = dateKey;
  const flameOrb = document.getElementById('dailyFlameOrb');
  const flameCount = document.getElementById('dailyFlameCount');
  const flameSub = document.getElementById('dailyFlameSub');
  if (flameOrb) flameOrb.classList.toggle('is-lit', streak > 0);
  if (flameCount) flameCount.textContent = streak > 0 ? `${streak} 天連勝` : '尚未點燃連勝';
  if (flameSub) {
    flameSub.textContent = streakLitToday
      ? `今日已打卡！最長紀錄 ${bestStreak} 天（已完成 ${clearedCount}/3 題）`
      : (streak > 0 ? `通過任 1 題即可推進至 ${streak + 1} 天連勝（最長 ${bestStreak} 天）` : '通過任 1 題即可點亮今日連勝火焰');
  }

  const streakBadge = document.getElementById('dailyStreakBadge');
  const bestBadge = document.getElementById('dailyBestStreakBadge');
  const cdBadge = document.getElementById('dailyCountdownBadge');
  if (streakBadge) streakBadge.innerHTML = `${uiIcon('flame', 13)}<span>連勝 ${streak} 天</span>`;
  if (bestBadge) bestBadge.textContent = `最長 ${bestStreak} 天`;
  if (cdBadge) cdBadge.innerHTML = `${uiIcon('clock', 12)}<span>${countdown}</span>`;
  renderDailyCheckinStrip('dailyCheckinStrip', false);

  const slotsGrid = document.getElementById('dailySlotsGrid');
  if (slotsGrid && typeof DAILY_SLOT_ORDER !== 'undefined') {
    slotsGrid.innerHTML = DAILY_SLOT_ORDER.map(dk => {
      const slot = rec[dk] || {};
      const rw = DAILY_SLOT_REWARDS[dk] || { label: dk, coins: 0, xp: 0 };
      const isDone = Boolean(slot.cleared);
      const isProg = !isDone && Boolean(slot.inProgress);
      const cardCls = isDone ? 'cleared' : (isProg ? 'in-progress' : '');
      const chipText = isDone
        ? `已完成 ${formatSeconds(slot.elapsedSec || 0)}`
        : (isProg ? '進行中' : '待挑戰');
      const btnText = isDone ? '已完成' : (isProg ? '繼續解題' : '開始挑戰');
      return `
        <div class="daily-slot-card ${cardCls}">
          <div class="daily-slot-card-top">
            <span class="daily-slot-card-title">${rw.label}</span>
            <span class="daily-slot-status-chip tabular-num">${chipText}</span>
          </div>
          <div class="daily-slot-card-meta">
            <span>獎勵</span>
            <strong class="tabular-num">${COIN_SVG} +${rw.coins}・+${rw.xp} XP</strong>
          </div>
          <button type="button" class="${isDone ? 'btn-outline' : 'btn-primary'} btn-sm" style="width:100%;" ${isDone ? 'disabled' : `onclick="startDailySlot('${dk}')"`}>
            ${isDone ? `${uiIcon('check', 14)}<span>${btnText}</span>` : `${uiIcon('play', 14)}<span>${btnText}</span>`}
          </button>
        </div>
      `;
    }).join('');
  }

  const btn = document.getElementById('btnStartDaily');
  const titleEl = document.getElementById('dailyStatusTitle');
  const subEl = document.getElementById('dailyStatusSub');
  const shareDailyBtn = document.getElementById('btnShareDaily');
  const shareDailyCardBtn = document.getElementById('btnShareDailyCard');
  if (shareDailyBtn) {
    shareDailyBtn.style.display = allCleared ? 'inline-flex' : 'none';
  }
  if (shareDailyCardBtn) {
    shareDailyCardBtn.style.display = allCleared ? 'inline-flex' : 'none';
  }

  if (allCleared) {
    titleEl.textContent = `今日 3/3 全破・累計 ${formatSeconds(myDailyElapsed)}`;
    subEl.textContent = `已登錄全服日榜並領取 +300 全破加碼，距離明日更新還剩 ${countdown}`;
    btn.disabled = true;
    btn.innerHTML = `${uiIcon('check', 15)}<span>今日已完賽</span>`;
  } else if (clearedCount > 0) {
    titleEl.textContent = `今日進度 ${clearedCount} / 3（已打卡）`;
    subEl.textContent = `再完成 ${3 - clearedCount} 題即可加領 +300 金幣並登錄全服日榜（倒數 ${countdown}）`;
    btn.disabled = false;
    btn.innerHTML = `${uiIcon('play', 15)}<span>繼續下一題</span>`;
  } else {
    titleEl.textContent = '今日進度 0 / 3';
    subEl.textContent = `任選上方難度獨立開玩，通過任 1 題即打卡、3 題全破上日榜（倒數 ${countdown}）`;
    btn.disabled = false;
    btn.innerHTML = `${uiIcon('play', 15)}<span>開始挑戰</span>`;
  }

  const resolveDailyElapsed = (r) => {
    if (typeof r.elapsedSec === 'number' && !Number.isNaN(r.elapsedSec) && r.elapsedSec >= 0) return Math.round(r.elapsedSec);
    return Math.max(0, Math.round(dailyBaseTotalSec - Number(r.remainingSec || 0)));
  };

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

  const items = rows.slice(0, 30).map(r => {
    const elapsedSec = resolveDailyElapsed(r);
    return {
      playerUUID: r.playerUUID,
      nickname: r.nickname,
      isMe: r.playerUUID === saveData.playerUUID,
      primaryText: formatSeconds(elapsedSec),
      secondaryText: '3/3 完賽',
      unitText: '累計耗時'
    };
  });

  renderPodiumLeaderboard(
    document.getElementById('dailyLeaderboardContainer'),
    items,
    '今日尚無全服完賽紀錄，搶下今日第一位冠軍'
  );
}

let selectedRulesTab = 'rules';

function selectRulesTab(tabKey) {
  selectedRulesTab = tabKey === 'cheatsheet' ? 'cheatsheet' : 'rules';
  document.querySelectorAll('#rulesTabSegment [data-tab]').forEach(btn => {
    const isActive = btn.dataset.tab === selectedRulesTab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });
  const rulesPanel = document.getElementById('rulesTabPanelRules');
  const cheatPanel = document.getElementById('rulesTabPanelCheatsheet');
  if (rulesPanel) rulesPanel.style.display = selectedRulesTab === 'rules' ? 'block' : 'none';
  if (cheatPanel) {
    if (selectedRulesTab === 'cheatsheet') {
      cheatPanel.innerHTML = renderAcademyCheatsheetHtml();
      cheatPanel.style.display = 'block';
    } else {
      cheatPanel.style.display = 'none';
    }
  }
  const scrollBody = document.getElementById('rulesScrollBody');
  if (scrollBody) scrollBody.scrollTop = 0;
}

function openRulesModal(initialTab = 'rules') {
  selectRulesTab(initialTab === 'cheatsheet' ? 'cheatsheet' : 'rules');
  document.getElementById('rulesModal').classList.add('active');
  const scrollBody = document.getElementById('rulesScrollBody');
  if (scrollBody) scrollBody.scrollTop = 0;
}

function renderBoardSettingsUI() {
  const assist = getBoardAssist();
  const dualBtn = document.getElementById('segInputDual');
  const cycleBtn = document.getElementById('segInputCycle');
  if (dualBtn) dualBtn.classList.toggle('active', assist.inputMode !== 'cycle');
  if (cycleBtn) cycleBtn.classList.toggle('active', assist.inputMode === 'cycle');

  const toggleMap = {
    toggleLongPressCross: assist.longPressCross,
    toggleAutoCrossZero: assist.autoCrossZero,
    toggleAutoCrossSatisfied: assist.autoCrossSatisfied,
    toggleShowBranchHint: assist.showBranchHint,
    toggleShowLooseEnds: assist.showLooseEnds,
    toggleEnableCellShading: assist.enableCellShading
  };
  Object.entries(toggleMap).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.checked = Boolean(val);
  });
}

function syncShadeModeButtonVisibility() {
  const showShade = Boolean(getBoardAssist().enableCellShading);
  ['modeShadeBtn', 'mpModeShadeBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = showShade ? 'flex' : 'none';
  });
  ['soloModeSwitch', 'mpModeSwitch'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('cols-4', showShade);
  });
  if (!showShade && typeof toolMode !== 'undefined' && toolMode === 'shade' && typeof setToolMode === 'function') {
    setToolMode('line', false);
  }
}

function openBoardSettingsModal() {
  renderBoardSettingsUI();
  document.getElementById('boardSettingsModal').classList.add('active');
}

function setBoardInputMode(mode) {
  const targetTool = mode === 'cycle' ? 'cycle' : (toolMode === 'cross' ? 'cross' : 'line');
  setToolMode(targetTool, true);
  renderBoardSettingsUI();
  playSfx('click');
  triggerHaptic(6);
}

function toggleBoardAssistOption(key, checked) {
  const validKeys = new Set([
    'autoCrossZero',
    'autoCrossSatisfied',
    'longPressCross',
    'showBranchHint',
    'showLooseEnds',
    'enableCellShading'
  ]);
  if (!validKeys.has(key)) return;
  const assist = getBoardAssist();
  assist[key] = Boolean(checked);
  saveData.boardAssist = assist;
  persistSave();
  if (key === 'enableCellShading') syncShadeModeButtonVisibility();
  playSfx('click');
  triggerHaptic(6);
  if (typeof activeGame !== 'undefined' && activeGame && typeof scheduleDrawBoard === 'function') {
    scheduleDrawBoard();
  }
}

function renderArenaDifficultyBar(cfg) {
  const bar = document.getElementById('arenaDiffBar');
  if (!bar) return;
  bar.style.display = 'none';
}

function renderTutorialStepGuide() {
  const hintStrip = document.getElementById('tutorialHintStrip');
  if (!hintStrip) return;
  const info = getCurrentTutorialStep();
  if (!activeGame || (activeGame.mode !== 'tutorial' && activeGame.mode !== 'onboarding') || !info) {
    hintStrip.style.display = 'none';
    return;
  }
  const { step, idx, total } = info;
  const prog = getTutorialStepProgress(step);
  const isStepDone = prog.total > 0 && prog.done === prog.total;

  const isTouch = typeof isTouchDevice === 'function' ? isTouchDevice() : false;
  const stepText = isTouch
    ? (step.touchText || step.text || '')
    : (step.desktopText || step.text || '');

  const actionMeta = step.actionType === 'tap_auto_cross'
    ? { label: '點數字中心', cls: 'is-tap' }
    : (step.actionType === 'cross'
      ? { label: '標記叉叉', cls: 'is-cross' }
      : { label: '滑動畫線', cls: 'is-draw' });

  let remLines = 0;
  let remCrosses = 0;
  if (Array.isArray(step.targetEdges)) {
    for (const [et, er, ec, want] of step.targetEdges) {
      const cur = et === 'h' ? activeGame.playerH[er][ec] : activeGame.playerV[er][ec];
      if (cur !== want) {
        if (want === 1) remLines++;
        else if (want === 2) remCrosses++;
      }
    }
  }

  let progressText = '';
  if (isStepDone) {
    progressText = '本步驟目標已完成';
  } else if (step.actionType === 'tap_auto_cross') {
    progressText = `進度 ${prog.done}/${prog.total}・點擊發光圓環中的數字中心一鍵補叉`;
  } else {
    const parts = [];
    if (remLines > 0) parts.push(`${remLines} 條實線`);
    if (remCrosses > 0) parts.push(`${remCrosses} 個叉叉`);
    progressText = parts.length > 0
      ? `進度 ${prog.done}/${prog.total}・還差 ${parts.join('、')}`
      : `進度 ${prog.done}/${prog.total}（橘色虛線 / ✕ 為引導位置）`;
  }

  const tipHtml = step.tip
    ? `<div class="tut-guide-tip">口訣：${escapeHtml(step.tip)}</div>`
    : '';

  hintStrip.style.display = 'block';
  hintStrip.innerHTML = `
    <div class="tut-guide-top">
      <div class="tut-guide-title-wrap">
        <span class="tut-step-badge tabular-num">${idx + 1}/${total}</span>
        <span class="tut-action-pill ${actionMeta.cls}">${actionMeta.label}</span>
        <strong class="tut-guide-title">${escapeHtml(step.title)}</strong>
      </div>
      <div class="tut-step-nav">
        <button type="button" onclick="setTutorialStep(${idx - 1})" ${idx === 0 ? 'disabled' : ''} aria-label="上一步">‹</button>
        <button type="button" onclick="setTutorialStep(${idx + 1})" ${idx >= total - 1 ? 'disabled' : ''} aria-label="下一步">›</button>
      </div>
    </div>
    ${tipHtml}
    <div class="tut-guide-text">${escapeHtml(stepText)}</div>
    <div class="tut-guide-progress ${isStepDone ? 'is-done' : ''}">${progressText}</div>
  `;
}

function setSoloControlsDisabled(disabled) {
  ['btnUndo', 'btnRedo', 'btnDraft', 'btnDeductiveHint', 'btnBag', 'btnTowerRescue', 'btnTowerSkip', 'btnMenuResetBoard', 'btnRevealSol'].forEach(id => {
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
  if (activeGame.mode === 'tutorial' || activeGame.mode === 'onboarding') {
    box.style.display = 'none';
    box.classList.remove('overtime');
    return;
  }
  box.style.display = 'inline-flex';
  if (!activeGame.isOvertime) {
    box.classList.remove('overtime');
    icon.innerHTML = uiIcon('clock', 14);
    disp.textContent = formatSeconds(activeGame.timeLeftSec);
  } else {
    box.classList.add('overtime');
    icon.innerHTML = `${uiIcon('flame', 14)}<span>加時</span>`;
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
    reopenBtn.style.display = 'inline-flex';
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

function openConfirmSheet({ title, desc, confirmText = '確認', isDanger = false, onConfirm = null }) {
  const modal = document.getElementById('confirmActionModal');
  if (!modal) {
    if (typeof onConfirm === 'function') onConfirm();
    return;
  }
  const titleEl = document.getElementById('confirmActionTitle');
  const descEl = document.getElementById('confirmActionDesc');
  const okBtn = document.getElementById('confirmActionOkBtn');
  if (titleEl) {
    titleEl.textContent = title || '請確認操作';
    titleEl.style.color = isDanger ? 'var(--danger)' : 'var(--text-main)';
  }
  if (descEl) descEl.textContent = desc || '';
  if (okBtn) {
    okBtn.textContent = confirmText;
    okBtn.className = isDanger ? 'btn-accent' : 'btn-primary';
    okBtn.style.background = isDanger ? 'var(--danger)' : '';
    okBtn.style.color = isDanger ? '#fff' : '';
    okBtn.onclick = () => {
      closeModal('confirmActionModal');
      if (typeof onConfirm === 'function') onConfirm();
    };
  }
  modal.classList.add('active');
}

function renderArenaQuickThemeStrip() {
  const strip = document.getElementById('arenaQuickThemeStrip');
  if (!strip || typeof SHOP_THEMES === 'undefined') return;
  const activeKey = saveData.unlocks?.activeTheme || 'default_light';
  const ownedThemes = SHOP_THEMES.filter(t => (t.price || 0) === 0 || (saveData.unlocks?.themes || []).includes(t.key));
  strip.innerHTML = ownedThemes.map(t => {
    const isActive = t.key === activeKey;
    const dotColor = t.swatches?.[2] || 'var(--primary)';
    const bgDot = t.swatches?.[0] || '#fff';
    return `
      <button type="button" class="quick-theme-chip ${isActive ? 'active' : ''}" onclick="buyOrEquipTheme('${t.key}'); renderArenaQuickThemeStrip();">
        <span class="quick-theme-dot" style="background:linear-gradient(135deg, ${bgDot} 50%, ${dotColor} 50%);"></span>
        <span>${escapeHtml(t.name)}</span>
      </button>
    `;
  }).join('');
}

function openArenaMenuModal() {
  if (!activeGame) return;
  renderArenaQuickThemeStrip();
  const revealBtn = document.getElementById('btnRevealSol');
  if (revealBtn) {
    const canReveal = (activeGame.mode === 'standard' || activeGame.mode === 'tutorial') && !activeGame.solutionRevealed;
    revealBtn.style.display = canReveal ? 'flex' : 'none';
  }
  const resetBtn = document.getElementById('btnMenuResetBoard');
  if (resetBtn) {
    resetBtn.style.display = (!activeGame.solutionRevealed && activeGame.mode !== 'onboarding') ? 'flex' : 'none';
  }
  document.getElementById('arenaMenuModal')?.classList.add('active');
}

function renderResultModalKpi({ icon = 'sparkles', title = '', subtitle = '', kpis = [], xpEarned = 0, detailsHtml = '', showShare = false, primaryText = '再來一題', onPrimary = null, secondaryText = '返回大廳', onSecondary = null }) {
  const emojiEl = document.getElementById('resEmoji');
  const titleEl = document.getElementById('resTitle');
  const subEl = document.getElementById('resSubtitle');
  const kpiEl = document.getElementById('resKpiGrid');
  const xpEl = document.getElementById('resXpProgress');
  const bdEl = document.getElementById('resBreakdown');
  const shareBtn = document.getElementById('btnShareCardResult');
  const nextBtn = document.getElementById('btnNextChallenge');
  const secBtn = document.getElementById('btnResultSecondary');

  if (emojiEl) emojiEl.innerHTML = uiIcon(icon, 30);
  if (titleEl) titleEl.textContent = title;
  if (subEl) subEl.textContent = subtitle;

  if (kpiEl) {
    if (Array.isArray(kpis) && kpis.length > 0) {
      kpiEl.style.display = 'grid';
      kpiEl.innerHTML = kpis.map(k => `
        <div class="res-kpi-tile">
          <span class="res-kpi-label">${escapeHtml(k.label)}</span>
          <strong class="res-kpi-value tabular-num ${k.tone || ''}">${escapeHtml(k.value)}</strong>
        </div>
      `).join('');
    } else {
      kpiEl.style.display = 'none';
      kpiEl.innerHTML = '';
    }
  }

  if (xpEl) {
    if (xpEarned > 0) {
      const info = computeLevelInfo(saveData.xp || 0);
      xpEl.style.display = 'block';
      xpEl.innerHTML = `
        <div class="res-xp-head">
          <span>Lv.${info.lv} ${escapeHtml(info.title)}</span>
          <span class="tabular-num">+${xpEarned} XP（${info.curXp}/${info.nextXp}）</span>
        </div>
        <div class="res-xp-track"><div class="res-xp-fill" style="width:${info.pct}%"></div></div>
      `;
    } else {
      xpEl.style.display = 'none';
      xpEl.innerHTML = '';
    }
  }

  if (bdEl) {
    bdEl.style.display = detailsHtml ? 'block' : 'none';
    bdEl.innerHTML = detailsHtml || '';
  }

  if (shareBtn) shareBtn.style.display = showShare ? 'inline-flex' : 'none';

  if (nextBtn) {
    if (primaryText) {
      nextBtn.style.display = 'inline-flex';
      nextBtn.textContent = primaryText;
      nextBtn.onclick = onPrimary || playNextSameMode;
    } else {
      nextBtn.style.display = 'none';
    }
  }
  if (secBtn) {
    secBtn.textContent = secondaryText || '返回大廳';
    secBtn.onclick = onSecondary || closeResultAndLobby;
  }
}

function updateDraftButtonUI() {
  const btn = document.getElementById('btnDraft');
  if (!btn) return;
  if (activeGame && activeGame.draftSnapshot) {
    btn.innerHTML = `${uiIcon('undo', 13)}<span>回溯</span>`;
    btn.style.borderColor = 'var(--accent)';
    btn.style.color = 'var(--accent)';
  } else {
    btn.innerHTML = `${uiIcon('pin', 13)}<span>試錯</span>`;
    btn.style.borderColor = '';
    btn.style.color = '';
  }
}

function updateBagButtonUI() {
  const btn = document.getElementById('btnBag');
  if (!btn) return;
  const totalItems = Object.values(saveData.inventory).reduce((sum, n) => sum + (n || 0), 0);
  btn.innerHTML = totalItems > 0
    ? `${uiIcon('bag', 13)}<span>背包(${formatCompactNumber(totalItems)})</span>`
    : `${uiIcon('bag', 13)}<span>背包</span>`;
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
  document.getElementById('bagListContainer').innerHTML = SHOP_ITEMS.filter(item => !item.passive).map(item => {
    const count = saveData.inventory[item.key] || 0;
    const isCapsuleMaxed = item.key === 'timeCapsule' && activeGame && activeGame.timeCapsuleUsed >= 2;
    return `
      <div class="bag-item-row">
        <div style="flex:1; min-width:0;">
          <div class="shop-item-title" style="margin-bottom:3px;">
            ${uiIcon(item.iconName || 'sparkles', 15)}
            <span>${item.name}</span>
            <span class="tabular-num" style="color:var(--primary); font-size:0.78rem;">×${count}</span>
          </div>
          <div style="font-size:0.77rem; color:var(--text-muted); line-height:1.35;">${item.desc}</div>
        </div>
        <button class="${count > 0 ? 'btn-primary' : 'btn-accent'} btn-sm"
                style="padding:8px 12px; white-space:nowrap;"
                ${isCapsuleMaxed ? 'disabled' : ''}
                onclick="useItemFromBag('${item.key}')">
          ${isCapsuleMaxed ? '已達上限' : (count > 0 ? '立即使用' : `${COIN_SVG} ${item.price} 購買`)}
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
 * 10. THEME APPLICATION, VIEW SWITCHING, LOBBY, SHOP, PROFILE & BOTTOM SHEETS
 * ============================================================================
 */
function applyTheme() {
  const t = migrateThemeKey(saveData.unlocks.activeTheme);
  saveData.unlocks.activeTheme = t;
  if (t === 'default_light') document.body.removeAttribute('data-theme');
  else document.body.setAttribute('data-theme', t);
  refreshThemeColorCache();

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const color = getComputedStyle(document.body).getPropertyValue('--meta-theme').trim();
    if (color) metaTheme.setAttribute('content', color);
  }
  const appleStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (appleStatus) {
    const isDark = typeof isDarkThemeKey === 'function'
      ? isDarkThemeKey(t)
      : (t === 'devils_plan_neon' || t === 'retro_terminal');
    appleStatus.setAttribute('content', isDark ? 'black-translucent' : 'default');
  }
  if (typeof activeGame !== 'undefined' && activeGame && typeof scheduleDrawBoard === 'function') {
    scheduleDrawBoard();
  }
}

function updateHeaderUI() {
  document.getElementById('uiNickname').textContent = saveData.nickname || '圍籬挑戰者';
  const uiCoinsEl = document.getElementById('uiCoins');
  uiCoinsEl.textContent = formatCompactNumber(saveData.coins);
  uiCoinsEl.title = `${saveData.coins.toLocaleString()} 金幣`;
  const soundBtn = document.getElementById('btnSoundToggle');
  if (soundBtn) {
    const on = saveData.soundEnabled !== false;
    soundBtn.innerHTML = uiIcon(on ? 'volume-on' : 'volume-off', 16);
    soundBtn.title = on ? '音效已開啟（點擊靜音）' : '已靜音（點擊開啟音效）';
  }
  const topLv = document.getElementById('topLvBadge');
  if (topLv) {
    topLv.textContent = `Lv.${computeLevelInfo(saveData.xp || 0).lv}`;
  }
  updateHeroQuickCardUI();
}

function switchView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));

  document.getElementById(`view-${viewName}`).classList.add('active');
  const navKey = viewName === 'daily' ? 'lobby' : viewName;
  const activeTab = document.querySelector(`.nav-tab[data-view="${navKey}"]`);
  if (activeTab) activeTab.classList.add('active');

  document.body.classList.toggle('in-arena', viewName === 'arena');
  if (viewName !== 'shop' && typeof stopLineFxShopPreviews === 'function') {
    stopLineFxShopPreviews();
  }
  if (viewName !== 'arena') {
    if (typeof saveDailyInProgress === 'function') saveDailyInProgress();
    if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
  }
  const tabArena = document.getElementById('tabArena');
  if (tabArena) {
    tabArena.style.display = (typeof activeGame !== 'undefined' && activeGame && viewName !== 'arena') ? 'inline-flex' : 'none';
  }

  if (viewName === 'lobby') renderLobbyView();
  if (viewName === 'quests' && typeof renderQuestsView === 'function') renderQuestsView();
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

function toggleTutorialCard() {
  const card = document.getElementById('tutorialCard');
  if (!card) return;
  const currentlyCollapsed = card.classList.contains('collapsed');
  tutorialManualCollapsed = !currentlyCollapsed;
  applyTutorialCollapseState();
}

function applyTutorialCollapseState() {
  const card = document.getElementById('tutorialCard');
  const toggleBtn = document.getElementById('btnToggleTutorial');
  if (!card) return;
  const allTutorialsDone = TUTORIAL_PUZZLES.every(t => saveData.tutorialCompleted.includes(t.id));
  const shouldCollapse = tutorialManualCollapsed !== null ? tutorialManualCollapsed : allTutorialsDone;
  card.classList.toggle('collapsed', shouldCollapse);
  if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(!shouldCollapse));
}

let selectedAcademyTab = 'all';

function selectAcademyTab(tabKey) {
  const valid = new Set(['all', 'controls', 'basics', 'patterns', 'cheatsheet']);
  selectedAcademyTab = valid.has(tabKey) ? tabKey : 'all';
  document.querySelectorAll('#academyFilterTabs .academy-tab-btn').forEach(btn => {
    const isActive = btn.dataset.tab === selectedAcademyTab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });
  renderAcademyContent();
  const scrollBody = document.getElementById('academyScrollBody');
  if (scrollBody) scrollBody.scrollTop = 0;
}

function renderTutorialCardItems(list, nextLessonId = null) {
  return list.map(tut => {
    const isDone = saveData.tutorialCompleted.includes(tut.id);
    const isNext = !isDone && tut.id === nextLessonId;
    const durationHtml = tut.duration
      ? `<span class="tut-duration-chip">${uiIcon('clock', 11)}<span>${escapeHtml(tut.duration)}</span></span>`
      : '';
    const tagsHtml = Array.isArray(tut.tags)
      ? tut.tags.map(tag => `<span class="tut-tag-chip">${escapeHtml(tag)}</span>`).join('')
      : '';
    return `
      <div class="tut-item ${isDone ? 'done' : (isNext ? 'is-next' : '')}">
        <div>
          <div class="tut-item-head">
            <div class="tut-item-title">
              ${uiIcon(isDone ? 'check' : 'book', 14)}
              <span>${escapeHtml(tut.title)}</span>
            </div>
            ${isNext ? '<span class="tut-next-badge">推薦下一課</span>' : ''}
          </div>
          <div style="font-size:0.75rem; color:var(--text-muted); line-height:1.42;">${escapeHtml(tut.desc)}</div>
          ${(durationHtml || tagsHtml) ? `<div class="tut-meta-row">${durationHtml}${tagsHtml}</div>` : ''}
        </div>
        <button type="button" class="${isDone ? 'btn-replay' : 'btn-primary'}" style="padding:7px 10px; font-size:0.79rem; width:100%;" onclick="closeModal('academyModal'); startTutorial('${tut.id}')">
          ${isDone
            ? `${uiIcon('refresh', 13)}<span>再次練習</span>`
            : `<span>開始練習 (+${tut.reward} ${COIN_SVG})</span>`}
        </button>
      </div>
    `;
  }).join('');
}

function renderAcademyCheatsheetHtml() {
  const isTouch = typeof isTouchDevice === 'function' ? isTouchDevice() : false;
  const svgBase = (inner) => `
    <svg viewBox="0 0 84 84" aria-hidden="true">
      <g stroke="var(--board-grid)" stroke-width="1" stroke-dasharray="2,2">
        <line x1="14" y1="14" x2="70" y2="14"/><line x1="14" y1="42" x2="70" y2="42"/><line x1="14" y1="70" x2="70" y2="70"/>
        <line x1="14" y1="14" x2="14" y2="70"/><line x1="42" y1="14" x2="42" y2="70"/><line x1="70" y1="14" x2="70" y2="70"/>
      </g>
      ${inner}
      <g fill="var(--board-dot)">
        <circle cx="14" cy="14" r="2.2"/><circle cx="42" cy="14" r="2.2"/><circle cx="70" cy="14" r="2.2"/>
        <circle cx="14" cy="42" r="2.2"/><circle cx="42" cy="42" r="2.2"/><circle cx="70" cy="42" r="2.2"/>
        <circle cx="14" cy="70" r="2.2"/><circle cx="42" cy="70" r="2.2"/><circle cx="70" cy="70" r="2.2"/>
      </g>
    </svg>`;
  const cross = (x, y) => `<g stroke="var(--danger)" stroke-width="2" stroke-linecap="round"><line x1="${x - 3.5}" y1="${y - 3.5}" x2="${x + 3.5}" y2="${y + 3.5}"/><line x1="${x + 3.5}" y1="${y - 3.5}" x2="${x - 3.5}" y2="${y + 3.5}"/></g>`;
  const ln = (x1, y1, x2, y2, color = 'var(--board-line)') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="3.6" stroke-linecap="round"/>`;
  const txt = (x, y, val, color = 'var(--board-clue)') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="16" font-weight="800" fill="${color}" font-family="Space Grotesk, sans-serif">${val}</text>`;

  const cards = [
    {
      title: '數字 0 與已滿足自動補叉',
      desc: '點「0」中心一鍵封鎖四邊；任何數字變綠已滿足時，點它中心自動把剩餘空白邊補叉。',
      svg: svgBase(`
        <circle cx="28" cy="28" r="10.5" fill="rgba(245,158,11,0.18)" stroke="var(--accent)" stroke-width="1.5"/>
        ${txt(28, 28, '0')}
        ${cross(28, 14)}${cross(28, 42)}${cross(14, 28)}${cross(42, 28)}
        ${ln(42, 42, 70, 42)}${ln(42, 42, 42, 70)}${txt(56, 56, '2', 'var(--board-clue-done)')}
        ${cross(56, 70)}${cross(70, 56)}
      `)
    },
    {
      title: '頂點三大鐵律',
      desc: '① 交點已滿 2 線必叉其餘邊；② 單一出口線頭必延伸；③ 無來源且剩 1 條空白的死胡同必叉。',
      svg: svgBase(`
        ${ln(14, 14, 42, 14)}${ln(42, 14, 42, 42)}
        ${cross(56, 14)}
        <circle cx="42" cy="42" r="5" fill="none" stroke="var(--accent)" stroke-width="1.6"/>
        ${cross(28, 42)}${cross(42, 56)}
        ${ln(42, 42, 70, 42, 'var(--accent)')}
      `)
    },
    {
      title: '角落法則（角 1・2・3）',
      desc: '角落「1」兩外牆必叉；角落「3」兩外牆必連；角落「2」外牆兩端延伸線必連。',
      svg: svgBase(`
        ${txt(28, 28, '3')}${ln(14, 14, 42, 14)}${ln(14, 14, 14, 42)}
        ${txt(56, 28, '1')}${cross(56, 14)}${cross(70, 28)}
        ${txt(28, 56, '2')}${ln(14, 42, 14, 14)}${ln(42, 70, 70, 70, 'var(--accent)')}
      `)
    },
    {
      title: '正交相鄰（0-3・3-3）',
      desc: '0-3 相鄰：3 剩餘三邊全連。3-3 相鄰：共用邊與兩側平行外邊共 3 條必連。',
      svg: svgBase(`
        ${txt(28, 28, '0')}${cross(42, 28)}
        ${txt(56, 28, '3')}${ln(42, 14, 70, 14)}${ln(70, 14, 70, 42)}${ln(42, 42, 70, 42)}
        ${txt(28, 56, '3')}${txt(56, 56, '3')}${ln(14, 42, 14, 70)}${ln(42, 42, 42, 70)}${ln(70, 42, 70, 70)}
      `)
    },
    {
      title: '斜角 0-3 對角定式',
      desc: '0 與 3 斜對角：共用交點被 0 封鎖兩邊，迫使 3 靠向 0 的近角兩邊必同時連線。',
      svg: svgBase(`
        ${txt(28, 28, '0')}${cross(28, 42)}${cross(42, 28)}
        ${txt(56, 56, '3')}${ln(42, 42, 70, 42)}${ln(42, 42, 42, 70)}
      `)
    },
    {
      title: '斜角 3-3 對角定式',
      desc: '兩顆 3 斜對角：各自離對方「最遠的兩條外角邊」全部必連（若缺任一邊會分岔）。',
      svg: svgBase(`
        ${txt(28, 28, '3')}${ln(14, 14, 42, 14)}${ln(14, 14, 14, 42)}
        ${txt(56, 56, '3')}${ln(42, 70, 70, 70, 'var(--accent)')}${ln(70, 42, 70, 70, 'var(--accent)')}
      `)
    },
    {
      title: '防提早閉合小圈',
      desc: '看到同色支線兩端快要連在一起、卻會丟下其他數字時，中間那條邊絕不能連，直接打 ✕！',
      svg: svgBase(`
        ${ln(14, 14, 42, 14)}${ln(14, 14, 14, 42)}${ln(42, 14, 42, 42)}
        ${cross(28, 42)}
        <path d="M14 42 V70 H70 V42" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-dasharray="4,3" stroke-linecap="round"/>
      `)
    }
  ];

  return `
    <div class="cheatsheet-section">
      <div class="tut-subsection-header" style="margin-top:0;">
        <span>最新操作手勢與輔助</span>
        <span class="tut-subsection-sub">支援雙模式・縮放與試錯</span>
      </div>
      <div class="cheatsheet-key-list">
        <div class="cheatsheet-key-card ${isTouch ? 'is-current-device' : ''}">
          <div class="cheatsheet-key-title">
            ${uiIcon('hand', 14)}
            <span>手機 / 觸控操作</span>
            ${isTouch ? '<span class="cheatsheet-device-badge">目前裝置</span>' : ''}
          </div>
          <div class="cheatsheet-key-rows">
            <div>• <strong>按住滑動</strong>：連畫實線或叉叉，轉彎不中斷</div>
            <div>• <strong>點數字中心</strong>：點「0」或已變綠滿足的數字，一鍵自動補叉</div>
            <div>• <strong>長按邊線 0.2 秒</strong>：免切工具直接打叉（出現圓環提示）</div>
            <div>• <strong>雙指縮放 / 平移</strong>：大盤面雙指放大，點右下「平移」單指拖移</div>
          </div>
        </div>
        <div class="cheatsheet-key-card ${!isTouch ? 'is-current-device' : ''}">
          <div class="cheatsheet-key-title">
            ${uiIcon('sliders', 14)}
            <span>電腦 / 鍵鼠快捷</span>
            ${!isTouch ? '<span class="cheatsheet-device-badge">目前裝置</span>' : ''}
          </div>
          <div class="cheatsheet-key-rows">
            <div>• <strong>左鍵拖曳</strong>畫線、<strong>右鍵</strong>直接打叉（免切模式）</div>
            <div>• <strong>1 / 2 / 3</strong> 切畫線、叉叉、單鍵循環；<strong>Space / X</strong> 快速切換</div>
            <div>• <strong>滾輪</strong>縮放盤面、<strong>0</strong> 一鍵置中、<strong>Ctrl+Z</strong> 復原、<strong>D</strong> 試錯點</div>
            <div>• <strong>右上 ⋯ 選單</strong>：可開關支線分色、線頭虛環與進階填色工具</div>
          </div>
        </div>
      </div>
    </div>
    <div class="cheatsheet-section">
      <div class="tut-subsection-header">
        <span>核心基本功與定式口訣</span>
        <span class="tut-subsection-sub">卡關時 3 秒速查</span>
      </div>
      <div class="cheatsheet-grid">
        ${cards.map(c => `
          <div class="cheatsheet-card">
            <div class="cheatsheet-svg-wrap">${c.svg}</div>
            <div class="cheatsheet-card-body">
              <div class="cheatsheet-card-title">${escapeHtml(c.title)}</div>
              <div class="cheatsheet-card-desc">${escapeHtml(c.desc)}</div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderAcademyContent() {
  const doneCount = TUTORIAL_PUZZLES.filter(t => saveData.tutorialCompleted.includes(t.id)).length;
  const pct = Math.round((doneCount / TUTORIAL_PUZZLES.length) * 100);
  const labelEl = document.getElementById('tutProgressLabel');
  if (labelEl) labelEl.textContent = `${doneCount} / ${TUTORIAL_PUZZLES.length} 完成`;
  const progBar = document.getElementById('tutProgressBar');
  if (progBar) progBar.style.width = `${pct}%`;

  const nextLesson = TUTORIAL_PUZZLES.find(t => !saveData.tutorialCompleted.includes(t.id)) || null;

  document.querySelectorAll('#academyFilterTabs .academy-tab-btn').forEach(btn => {
    const isActive = btn.dataset.tab === selectedAcademyTab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });

  const footerEl = document.getElementById('academySheetFooter');
  if (footerEl) {
    if (nextLesson) {
      footerEl.innerHTML = `
        <button type="button" class="btn-outline academy-footer-close" onclick="closeModal('academyModal')">關閉</button>
        <button type="button" class="btn-primary academy-footer-cta" onclick="closeModal('academyModal'); startTutorial('${nextLesson.id}')">
          ${uiIcon('play', 14)}
          <span>繼續：${escapeHtml(nextLesson.title)}</span>
        </button>
      `;
    } else {
      footerEl.innerHTML = `
        <button type="button" class="btn-primary" style="width:100%;" onclick="closeModal('academyModal')">
          ${uiIcon('check', 15)}
          <span>全部精通・關閉學院</span>
        </button>
      `;
    }
  }

  const listEl = document.getElementById('tutorialList');
  if (!listEl) return;

  if (selectedAcademyTab === 'cheatsheet') {
    listEl.innerHTML = renderAcademyCheatsheetHtml();
    return;
  }

  const onboardingBanner = (selectedAcademyTab === 'all' || selectedAcademyTab === 'controls')
    ? `
      <div class="academy-onboarding-banner">
        <div class="academy-onboarding-info">
          <div class="academy-onboarding-title">${uiIcon('sparkles', 14)}<span>30 秒互動破冰導覽</span></div>
          <div class="academy-onboarding-sub">3 步驟體驗滑動連畫、點 0 自動打叉與閉環特效</div>
        </div>
        <button type="button" class="btn-outline btn-sm" style="flex-shrink:0; white-space:nowrap;" onclick="closeModal('academyModal'); startOnboardingIcebreaker();">
          ${uiIcon('play', 12)}<span>重溫</span>
        </button>
      </div>
    `
    : '';

  const sections = [
    { key: 'controls', title: '一、操作與手勢', sub: '滑動・補叉・循環・縮放與試錯' },
    { key: 'basics', title: '二、邏輯基本功', sub: '數字 0・頂點三大鐵律' },
    { key: 'patterns', title: '三、四大經典定式', sub: '角落・相鄰・對角・防小圈' }
  ];

  const html = sections
    .filter(sec => selectedAcademyTab === 'all' || selectedAcademyTab === sec.key)
    .map((sec, idx) => {
      const items = TUTORIAL_PUZZLES.filter(t => t.category === sec.key);
      if (items.length === 0) return '';
      const marginStyle = (idx === 0 && !onboardingBanner) ? 'margin-top:0;' : (idx === 0 ? 'margin-top:4px;' : '');
      return `
        <div class="tut-subsection-header" style="${marginStyle}">
          <span>${sec.title}</span>
          <span class="tut-subsection-sub">${sec.sub}</span>
        </div>
        <div class="tutorial-list">
          ${renderTutorialCardItems(items, nextLesson?.id || null)}
        </div>
      `;
    }).join('');

  listEl.innerHTML = onboardingBanner + html;
}

function openAcademyModal() {
  renderAcademyContent();
  document.getElementById('academyModal')?.classList.add('active');
  const scrollBody = document.getElementById('academyScrollBody');
  if (scrollBody) scrollBody.scrollTop = 0;
}

function updateLobbySpecialModesUI() {
  const doneCount = TUTORIAL_PUZZLES.filter(t => saveData.tutorialCompleted.includes(t.id)).length;
  const acChip = document.getElementById('lobbyAcademyChip');
  if (acChip) acChip.textContent = `${doneCount} / ${TUTORIAL_PUZZLES.length} 精通`;

  const twChip = document.getElementById('lobbyTowerChip');
  const twSub = document.getElementById('lobbyTowerSub');
  const run = saveData.towerRun;
  if (twChip) {
    twChip.textContent = (run && run.hearts > 0)
      ? `續爬 F${run.currentFloor}`
      : `最高 ${saveData.towerBestFloor || 0} 層`;
  }
  if (twSub) {
    twSub.textContent = (run && run.hearts > 0)
      ? `進行中・剩餘 ${run.hearts} 顆愛心`
      : '3 顆愛心生存闖關・每 5 層回血';
  }
}

function renderLobbyView() {
  updateHeroQuickCardUI();
  updateLobbyDailyCardUI();
  updateLobbySpecialModesUI();
  renderAcademyContent();

  document.getElementById('difficultyGrid').innerHTML = Object.values(DIFFICULTY_CONFIG).map(cfg => {
    const st = saveData.stats[cfg.key];
    const rangeInfo = getDifficultyRangeSummary(cfg);
    const tierTag = cfg.tierTag || '自由挑戰';

    return `
      <div class="diff-card">
        <div>
          <div class="diff-header">
            <span class="diff-name">${cfg.name}</span>
            <span class="diff-size tabular-num">${cfg.rows}×${cfg.cols}</span>
          </div>
          <div style="margin:-4px 0 8px 0;">
            <span class="diff-detail-chip">${escapeHtml(tierTag)}</span>
          </div>
          <div class="diff-kpi-grid">
            <div class="diff-kpi-item">
              <span class="diff-kpi-label">${uiIcon('clock', 11)} 限時</span>
              <strong class="diff-kpi-value tabular-num">${rangeInfo.timeRange}</strong>
            </div>
            <div class="diff-kpi-item">
              <span class="diff-kpi-label">${uiIcon('sparkles', 11)} 獎勵</span>
              <strong class="diff-kpi-value tabular-num">${rangeInfo.coinRange}</strong>
            </div>
            <div class="diff-kpi-item">
              <span class="diff-kpi-label">${uiIcon('check', 11)} 累計通關</span>
              <strong class="diff-kpi-value tabular-num">${formatCompactNumber(st.cleared)} 題</strong>
            </div>
            <div class="diff-kpi-item">
              <span class="diff-kpi-label">${uiIcon('bolt', 11)} 閃電連破</span>
              <strong class="diff-kpi-value tabular-num">${formatCompactNumber(saveData.blitzBestByDiff?.[cfg.key] || 0)} 題</strong>
            </div>
          </div>
        </div>
        <div class="diff-actions-row">
          <button class="btn-primary" onclick="startDifficultyGame('${cfg.key}')">${uiIcon('play', 14)}<span>開始挑戰</span></button>
          <button class="btn-blitz-card" onclick="startBlitzMode('${cfg.key}')">${uiIcon('bolt', 14)}<span class="tabular-num">${getBlitzConfig(cfg.key).startSec}s 閃電戰</span></button>
        </div>
      </div>
    `;
  }).join('');
}

let selectedShopCategory = 'themes';

function sortUnlockedFirst(list, isUnlockedFn) {
  return list
    .map((item, idx) => ({ item, idx, rank: isUnlockedFn(item) ? 0 : 1 }))
    .sort((a, b) => (a.rank - b.rank) || (a.idx - b.idx))
    .map(entry => entry.item);
}

function selectShopCategory(catKey, btn = null) {
  selectedShopCategory = ['themes', 'linefx', 'identity', 'items'].includes(catKey) ? catKey : 'themes';
  document.querySelectorAll('#shopCategoryTabs .sub-tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.cat === selectedShopCategory);
  });
  if (btn) btn.classList.add('active');
  renderShopView();
}

const LINEFX_PREVIEW_ROWS = 2;
const LINEFX_PREVIEW_COLS = 4;
const LINEFX_PREVIEW_LOOP = [
  [0, 0], [0, 1], [0, 2], [1, 2], [1, 3], [1, 4],
  [2, 4], [2, 3], [2, 2], [2, 1], [1, 1], [1, 0], [0, 0]
];
const LINEFX_PREVIEW_CLUES = [
  { r: 0, c: 0, v: 3, doneAt: 11 },
  { r: 0, c: 3, v: 1, doneAt: 4 },
  { r: 1, c: 1, v: 2, doneAt: 9 },
  { r: 1, c: 3, v: 3, doneAt: 6 }
];
const LINEFX_PREVIEW_DRAW_MS = 2100;
const LINEFX_PREVIEW_WRAP_MS = 1750;
const LINEFX_PREVIEW_HOLD_MS = 750;
const LINEFX_PREVIEW_CYCLE_MS = LINEFX_PREVIEW_DRAW_MS + LINEFX_PREVIEW_WRAP_MS + LINEFX_PREVIEW_HOLD_MS;

let lineFxPreviewRafId = 0;
let lineFxPreviewTick = 0;
let lineFxPreviewStateMap = {};

function stopLineFxShopPreviews() {
  if (lineFxPreviewRafId) {
    cancelAnimationFrame(lineFxPreviewRafId);
    lineFxPreviewRafId = 0;
  }
  lineFxPreviewStateMap = {};
}

function replayLineFxPreview(fxKey) {
  const st = lineFxPreviewStateMap[fxKey];
  const now = performance.now();
  if (st) {
    st.startedAt = now - LINEFX_PREVIEW_DRAW_MS;
    st.particles = [];
    st.lastPhase = '';
  } else {
    startLineFxShopPreviews();
    if (lineFxPreviewStateMap[fxKey]) {
      lineFxPreviewStateMap[fxKey].startedAt = now - LINEFX_PREVIEW_DRAW_MS;
    }
  }
}

function readLineFxPreviewPalette() {
  const cs = getComputedStyle(document.body);
  const pick = (name, fb) => cs.getPropertyValue(name).trim() || fb;
  const isDark = typeof isDarkThemeKey === 'function'
    ? isDarkThemeKey(saveData?.unlocks?.activeTheme)
    : false;
  return {
    bg: pick('--board-bg', '#fffefb'),
    grid: pick('--board-grid', '#d7d2c6'),
    dot: pick('--board-dot', '#1f2430'),
    line: pick('--board-line', '#2d5bff'),
    clue: pick('--board-clue', '#161922'),
    done: pick('--board-clue-done', '#0f9d6e'),
    reveal: pick('--item-reveal-line', '#0a8a60'),
    isDark
  };
}

function drawLineFxPreviewFrame(canvas, fxKey, st, pal, now, reduced) {
  const w = Math.max(180, canvas.clientWidth || 260);
  const h = Math.max(96, canvas.clientHeight || 118);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const tw = Math.round(w * dpr);
  const th = Math.round(h * dpr);
  if (canvas.width !== tw || canvas.height !== th) {
    canvas.width = tw;
    canvas.height = th;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  const cellSize = Math.floor(Math.min((w - 56) / LINEFX_PREVIEW_COLS, (h - 34) / LINEFX_PREVIEW_ROWS));
  const boardW = cellSize * LINEFX_PREVIEW_COLS;
  const boardH = cellSize * LINEFX_PREVIEW_ROWS;
  const ox = Math.round((w - boardW) / 2);
  const oy = Math.round((h - boardH) / 2) + 2;
  const toXY = (r, c) => ({ x: ox + c * cellSize, y: oy + r * cellSize });

  // 1. Subtle grid lines
  ctx.save();
  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  for (let r = 0; r <= LINEFX_PREVIEW_ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(ox, oy + r * cellSize);
    ctx.lineTo(ox + boardW, oy + r * cellSize);
    ctx.stroke();
  }
  for (let c = 0; c <= LINEFX_PREVIEW_COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(ox + c * cellSize, oy);
    ctx.lineTo(ox + c * cellSize, oy + boardH);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  // Compute cycle phase
  const elapsedCycle = reduced
    ? LINEFX_PREVIEW_DRAW_MS + LINEFX_PREVIEW_WRAP_MS * 0.55
    : ((now - st.startedAt) % LINEFX_PREVIEW_CYCLE_MS + LINEFX_PREVIEW_CYCLE_MS) % LINEFX_PREVIEW_CYCLE_MS;
  const inDraw = elapsedCycle < LINEFX_PREVIEW_DRAW_MS;
  const inWrap = !inDraw && elapsedCycle < LINEFX_PREVIEW_DRAW_MS + LINEFX_PREVIEW_WRAP_MS;
  const drawCountExact = inDraw
    ? (elapsedCycle / LINEFX_PREVIEW_DRAW_MS) * (LINEFX_PREVIEW_LOOP.length - 1)
    : (LINEFX_PREVIEW_LOOP.length - 1);
  const completedSegs = Math.floor(drawCountExact);

  const phaseKey = inDraw ? 'draw' : 'loop';
  if (st.lastPhase !== phaseKey) {
    st.lastPhase = phaseKey;
    const pill = document.querySelector(`.linefx-phase-pill[data-phase-fx="${fxKey}"]`);
    if (pill) {
      pill.textContent = inDraw ? '連線效果' : '完成環繞';
      pill.classList.toggle('is-loop', !inDraw);
    }
    if (inDraw) st.particles = [];
  }

  // 2. Clues (light up as their surrounding loop edges complete)
  ctx.save();
  ctx.font = `800 ${Math.max(12, Math.round(cellSize * 0.44))}px "Space Grotesk", "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const cl of LINEFX_PREVIEW_CLUES) {
    const done = !inDraw || completedSegs > cl.doneAt;
    ctx.fillStyle = done ? pal.done : pal.clue;
    ctx.fillText(String(cl.v), ox + (cl.c + 0.5) * cellSize, oy + (cl.r + 0.5) * cellSize + 0.5);
  }
  ctx.restore();

  // 3. Draw actual fence line segments matching canvas.js line-FX styles
  const baseLw = Math.max(3, Math.min(5, cellSize * 0.12));
  const totalSegs = LINEFX_PREVIEW_LOOP.length - 1;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < totalSegs; i++) {
    if (i >= drawCountExact) break;
    const frac = Math.min(1, drawCountExact - i);
    const a = toXY(LINEFX_PREVIEW_LOOP[i][0], LINEFX_PREVIEW_LOOP[i][1]);
    const b = toXY(LINEFX_PREVIEW_LOOP[i + 1][0], LINEFX_PREVIEW_LOOP[i + 1][1]);
    const ex = a.x + (b.x - a.x) * frac;
    const ey = a.y + (b.y - a.y) * frac;

    ctx.save();
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = baseLw;
    if (fxKey === 'neon_pulse') {
      ctx.shadowColor = pal.line;
      ctx.shadowBlur = pal.isDark ? 14 : 9;
      ctx.lineWidth = baseLw * 1.08;
    } else if (fxKey === 'ink_brush') {
      ctx.lineWidth = baseLw * 1.24;
      ctx.globalAlpha = 0.9;
    } else if (fxKey === 'stardust') {
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 9;
    } else if (pal.isDark) {
      ctx.shadowColor = pal.line;
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    if (fxKey === 'stardust' && frac >= 0.98) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc((a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(1.8, baseLw * 0.36), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  // 4. Completion Wrap-Around Animation (reuses shared drawLineFxVictoryStream)
  if (!inDraw && typeof drawLineFxVictoryStream === 'function') {
    const wrapElapsed = elapsedCycle - LINEFX_PREVIEW_DRAW_MS;
    const p = inWrap ? Math.min(1, wrapElapsed / LINEFX_PREVIEW_WRAP_MS) : 1;
    const ep = 1 - Math.pow(1 - p, 2.1);
    const fadeOut = inWrap
      ? 1
      : Math.max(0, 1 - (wrapElapsed - LINEFX_PREVIEW_WRAP_MS) / LINEFX_PREVIEW_HOLD_MS);

    const mappedPts = [];
    let headPt = null;
    const drawSegs = ep * totalSegs;
    const p0 = toXY(LINEFX_PREVIEW_LOOP[0][0], LINEFX_PREVIEW_LOOP[0][1]);
    mappedPts.push(p0);
    headPt = p0;
    for (let i = 0; i < totalSegs; i++) {
      if (i >= drawSegs) break;
      const frac = Math.min(1, drawSegs - i);
      const a = toXY(LINEFX_PREVIEW_LOOP[i][0], LINEFX_PREVIEW_LOOP[i][1]);
      const b = toXY(LINEFX_PREVIEW_LOOP[i + 1][0], LINEFX_PREVIEW_LOOP[i + 1][1]);
      const pt = { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac };
      mappedPts.push(pt);
      headPt = pt;
    }

    if (fadeOut > 0.02 && mappedPts.length >= 2) {
      drawLineFxVictoryStream(ctx, {
        mappedPts,
        headPt,
        cellSize: cellSize * 0.78,
        lineFx: fxKey,
        p: reduced ? 0.55 : p,
        fadeOut,
        now,
        isDark: pal.isDark,
        glowColor: pal.reveal || pal.line,
        spawnTick: lineFxPreviewTick,
        onSpawnParticle: reduced ? null : (pt) => {
          if (st.particles.length < 48) st.particles.push(pt);
        }
      });
    }
  }

  // 5. Mini-board dots
  ctx.fillStyle = pal.dot;
  const dotR = Math.max(2.1, cellSize * 0.075);
  for (let r = 0; r <= LINEFX_PREVIEW_ROWS; r++) {
    for (let c = 0; c <= LINEFX_PREVIEW_COLS; c++) {
      ctx.beginPath();
      ctx.arc(ox + c * cellSize, oy + r * cellSize, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 6. Per-card FX particles
  if (!reduced && typeof drawFxParticle === 'function' && st.particles.length > 0) {
    st.particles = st.particles.filter(pt => pt.life > 0.02);
    for (const pt of st.particles) {
      pt.x += pt.vx * 0.65;
      pt.y += pt.vy * 0.65;
      if (pt.gravity) pt.vy += pt.gravity * 0.65;
      pt.life -= pt.decay * 1.15;
      drawFxParticle(ctx, pt);
    }
  }
}

function startLineFxShopPreviews() {
  stopLineFxShopPreviews();
  const shopView = document.getElementById('view-shop');
  if (!shopView || !shopView.classList.contains('active') || selectedShopCategory !== 'linefx') return;
  const canvases = Array.from(document.querySelectorAll('.linefx-preview-canvas'));
  if (canvases.length === 0) return;

  const baseNow = performance.now();
  canvases.forEach((cv, idx) => {
    const key = cv.dataset.fx || 'classic';
    // Slight phase stagger so cards look lively and easy to compare at a glance
    lineFxPreviewStateMap[key] = {
      startedAt: baseNow - idx * 320,
      particles: [],
      lastPhase: ''
    };
  });

  const reduced = typeof prefersReducedMotion === 'function' && prefersReducedMotion();
  const renderAll = () => {
    const curShop = document.getElementById('view-shop');
    const curCanvases = Array.from(document.querySelectorAll('.linefx-preview-canvas'));
    if (!curShop || !curShop.classList.contains('active') || selectedShopCategory !== 'linefx' || curCanvases.length === 0) {
      stopLineFxShopPreviews();
      return;
    }
    const now = performance.now();
    lineFxPreviewTick++;
    const pal = readLineFxPreviewPalette();
    for (const cv of curCanvases) {
      const key = cv.dataset.fx || 'classic';
      if (!lineFxPreviewStateMap[key]) {
        lineFxPreviewStateMap[key] = { startedAt: now, particles: [], lastPhase: '' };
      }
      drawLineFxPreviewFrame(cv, key, lineFxPreviewStateMap[key], pal, now, reduced);
    }
    if (!reduced) {
      lineFxPreviewRafId = requestAnimationFrame(renderAll);
    } else {
      lineFxPreviewRafId = 0;
    }
  };

  renderAll();
}

function renderShopView() {
  if (typeof stopLineFxShopPreviews === 'function') stopLineFxShopPreviews();
  const host = document.getElementById('shopCategoryContent');
  if (!host) return;
  const cos = typeof ensureCosmeticsState === 'function' ? ensureCosmeticsState() : (saveData.cosmetics || {});

  document.querySelectorAll('#shopCategoryTabs .sub-tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.cat === selectedShopCategory);
  });

  if (selectedShopCategory === 'themes') {
    const sortedThemes = sortUnlockedFirst(
      SHOP_THEMES,
      t => (t.price || 0) === 0 || (saveData.unlocks.themes || []).includes(t.key)
    );
    host.innerHTML = `<div class="shop-grid theme-grid">${sortedThemes.map(theme => {
      const isFree = (theme.price || 0) === 0;
      const owned = isFree || (saveData.unlocks.themes || []).includes(theme.key);
      const active = saveData.unlocks.activeTheme === theme.key;
      const swatchesHtml = (theme.swatches || []).map(c =>
        `<span class="theme-swatch" style="background:${c};" aria-hidden="true"></span>`
      ).join('');
      return `
        <div class="shop-card ${active ? 'is-active-theme' : ''}">
          <div>
            <div class="shop-item-head">
              <span class="shop-item-title">${escapeHtml(theme.name)}</span>
              <span class="theme-tag">${escapeHtml(theme.tag || '')}</span>
            </div>
            <div class="theme-swatches">${swatchesHtml}</div>
            <div style="font-size:0.79rem; color:var(--text-muted); line-height:1.42;">${escapeHtml(theme.desc)}</div>
          </div>
          <button class="${active ? 'btn-outline' : (owned ? 'btn-primary' : 'btn-accent')}" ${active ? 'disabled' : ''} onclick="buyOrEquipTheme('${theme.key}')">
            ${active
              ? `${uiIcon('check', 14)}<span>目前使用中</span>`
              : (owned ? '套用此主題' : `${COIN_SVG} ${theme.price} 金幣解鎖`)}
          </button>
        </div>
      `;
    }).join('')}</div>`;
    return;
  }

  if (selectedShopCategory === 'linefx' && typeof SHOP_LINE_FX !== 'undefined') {
    const sortedFx = sortUnlockedFirst(
      SHOP_LINE_FX,
      fx => fx.price === 0 || (cos.unlockedLineFx || []).includes(fx.key)
    );
    host.innerHTML = `<div class="shop-grid">${sortedFx.map(fx => {
      const owned = fx.price === 0 || (cos.unlockedLineFx || []).includes(fx.key);
      const active = (cos.activeLineFx || 'classic') === fx.key;
      return `
        <div class="shop-card ${active ? 'is-active-theme' : ''}">
          <div>
            <div class="shop-item-head">
              <span class="shop-item-title">${escapeHtml(fx.name)}</span>
              <span class="theme-tag">${escapeHtml(fx.tag || '')}</span>
            </div>
            <div class="linefx-preview-stage" onclick="replayLineFxPreview('${escapeHtml(fx.key)}')" title="點擊立即重播完成環繞動畫">
              <canvas class="linefx-preview-canvas" data-fx="${escapeHtml(fx.key)}" aria-label="${escapeHtml(fx.name)} 動態預覽"></canvas>
              <span class="linefx-phase-pill" data-phase-fx="${escapeHtml(fx.key)}">連線效果</span>
              <span class="linefx-replay-hint">點擊重播環繞</span>
            </div>
            <div style="font-size:0.79rem; color:var(--text-muted); line-height:1.42;">${escapeHtml(fx.desc)}</div>
          </div>
          <button class="${active ? 'btn-outline' : (owned ? 'btn-primary' : 'btn-accent')}" ${active ? 'disabled' : ''} onclick="buyOrEquipLineFx('${fx.key}')">
            ${active
              ? `${uiIcon('check', 14)}<span>目前套用中</span>`
              : (owned ? '套用此特效' : `${COIN_SVG} ${fx.price} 金幣解鎖`)}
          </button>
        </div>
      `;
    }).join('')}</div>`;
    requestAnimationFrame(() => startLineFxShopPreviews());
    return;
  }

  if (selectedShopCategory === 'identity' && typeof SHOP_AVATARS !== 'undefined' && typeof SHOP_FRAMES !== 'undefined') {
    const sortedAvatars = sortUnlockedFirst(
      SHOP_AVATARS,
      av => av.price === 0 || (cos.unlockedAvatars || []).includes(av.key)
    );
    const avatarsHtml = sortedAvatars.map(av => {
      const owned = av.price === 0 || (cos.unlockedAvatars || []).includes(av.key);
      const active = (cos.activeAvatar || 'fox') === av.key;
      return `
        <div class="cosmetic-avatar-card ${active ? 'active' : ''}">
          ${renderAvatarHtml(av.key, active ? cos.activeFrame : 'none', getAvatarInitial(saveData.nickname), 'md')}
          <div style="font-size:0.8rem; font-weight:800;">${escapeHtml(av.name)}</div>
          <button type="button" class="${active ? 'btn-outline' : (owned ? 'btn-primary' : 'btn-accent')} btn-sm" style="width:100%;" ${active ? 'disabled' : ''} onclick="buyOrEquipAvatar('${av.key}')">
            ${active ? '使用中' : (owned ? '換上' : `${COIN_SVG}${av.price}`)}
          </button>
        </div>
      `;
    }).join('');

    const sortedFrames = sortUnlockedFirst(
      SHOP_FRAMES,
      fr => fr.price === 0 || (cos.unlockedFrames || []).includes(fr.key)
    );
    const framesHtml = sortedFrames.map(fr => {
      const owned = fr.price === 0 || (cos.unlockedFrames || []).includes(fr.key);
      const active = (cos.activeFrame || 'none') === fr.key;
      return `
        <div class="shop-card ${active ? 'is-active-theme' : ''}">
          <div style="display:flex; align-items:center; gap:10px;">
            ${renderAvatarHtml(cos.activeAvatar || 'fox', fr.key, getAvatarInitial(saveData.nickname), 'md')}
            <div style="min-width:0; flex:1;">
              <div class="shop-item-head" style="margin-bottom:2px;">
                <span class="shop-item-title">${escapeHtml(fr.name)}</span>
                <span class="theme-tag">${escapeHtml(fr.tag || '')}</span>
              </div>
              <div style="font-size:0.75rem; color:var(--text-muted); line-height:1.35;">${escapeHtml(fr.desc)}</div>
            </div>
          </div>
          <button class="${active ? 'btn-outline' : (owned ? 'btn-primary' : 'btn-accent')}" ${active ? 'disabled' : ''} onclick="buyOrEquipFrame('${fr.key}')">
            ${active
              ? `${uiIcon('check', 14)}<span>目前套用中</span>`
              : (owned ? '套用外框' : `${COIN_SVG} ${fr.price} 金幣解鎖`)}
          </button>
        </div>
      `;
    }).join('');

    host.innerHTML = `
      <div class="cosmetic-section-sub" style="margin-top:4px;">向量頭像（點擊切換或解鎖）</div>
      <div class="cosmetic-avatar-grid">${avatarsHtml}</div>
      <div class="cosmetic-section-sub">榮耀頭像外框（展示於排行榜與戰績卡）</div>
      <div class="shop-grid">${framesHtml}</div>
    `;
    return;
  }

  host.innerHTML = `<div class="shop-grid">${SHOP_ITEMS.map(item => {
    const owned = saveData.inventory[item.key] || 0;
    const isMaxed = Boolean(item.maxHold && owned >= item.maxHold);
    return `
      <div class="shop-card">
        <div>
          <div class="shop-item-head">
            <span class="shop-item-title">${uiIcon(item.iconName || 'sparkles', 15)} ${escapeHtml(item.name)}</span>
            <span class="theme-tag tabular-num">持有 ${formatCompactNumber(owned)}${item.maxHold ? `/${item.maxHold}` : ''}</span>
          </div>
          <div style="font-size:0.79rem; color:var(--text-muted); line-height:1.42;">${escapeHtml(item.desc)}</div>
        </div>
        <button class="btn-primary" ${isMaxed ? 'disabled' : ''} onclick="buyShopItem('${item.key}')">
          ${isMaxed ? '已達持有上限' : `${COIN_SVG}<span class="tabular-num">${item.price} 金幣購買 ×1</span>`}
        </button>
      </div>
    `;
  }).join('')}</div>`;
}

function renderStatsView() {
  const info = computeLevelInfo(saveData.xp || 0);
  const diffList = Object.values(DIFFICULTY_CONFIG);
  const totalCleared = diffList.reduce((s, cfg) => s + (saveData.stats[cfg.key]?.cleared || 0), 0);
  const bestStreak = Math.max(Number(saveData.dailyTournament.streak || 0), Number(saveData.dailyTournament.bestStreak || 0));
  const bestBlitz = Math.max(0, ...diffList.map(cfg => Number(saveData.blitzBestByDiff?.[cfg.key] || 0)));
  const bestTower = Number(saveData.towerBestFloor || 0);
  const cos = typeof ensureCosmeticsState === 'function' ? ensureCosmeticsState() : (saveData.cosmetics || {});
  const pinnedBadges = Array.isArray(cos.equippedBadges) ? cos.equippedBadges.slice(0, 3) : [];
  const badgesRowHtml = (typeof getAchievementMeta === 'function' && pinnedBadges.length > 0)
    ? `<div class="profile-badges-row">${pinnedBadges.map(id => {
        const m = getAchievementMeta(id);
        return m ? `<span class="badge-chip">${uiIcon(m.icon, 11)}<span>${escapeHtml(m.name)}</span></span>` : '';
      }).join('')}</div>`
    : `<div class="profile-tier-line" style="margin-top:3px;">前往下方成就牆釘選最多 3 枚展示徽章</div>`;

  const profileHub = document.getElementById('personalProfileHub');
  if (profileHub) {
    const nextHint = info.nextTierMinLv
      ? `距「${info.nextTierTitle}」尚差 ${info.nextTierMinLv - info.lv} 級`
      : '已達最高殿堂段位';
    const avatarHtml = typeof renderAvatarHtml === 'function'
      ? renderAvatarHtml(cos.activeAvatar || 'fox', cos.activeFrame || 'none', getAvatarInitial(saveData.nickname), 'lg')
      : `<div class="rank-badge-emblem">${uiIcon(info.iconName || 'medal', 22)}</div>`;
    profileHub.innerHTML = `
      <div class="profile-rank-card">
        <div class="profile-rank-top">
          <div class="profile-identity">
            ${avatarHtml}
            <div>
              <div class="profile-name">${escapeHtml(saveData.nickname || '圍籬挑戰者')}</div>
              <div class="profile-tier-line">Lv.${info.lv} ${escapeHtml(info.title)}・${escapeHtml(nextHint)}</div>
              ${badgesRowHtml}
            </div>
          </div>
          <button class="btn-outline btn-sm" onclick="openTitlesModal()">
            ${uiIcon('medal', 14)}<span>全部段位</span>
          </button>
        </div>

        <div class="hero-xp-box">
          <div class="hero-xp-label">
            <span>段位經驗進度</span>
            <span class="tabular-num">${info.curXp} / ${info.nextXp} XP</span>
          </div>
          <div class="hero-xp-bar"><div class="hero-xp-fill" style="width:${info.pct}%"></div></div>
        </div>

        <div class="profile-kpi-grid">
          <div class="profile-kpi-tile">
            <span class="profile-kpi-label">累計總破關</span>
            <strong class="profile-kpi-val tabular-num">${formatCompactNumber(totalCleared)}</strong>
          </div>
          <div class="profile-kpi-tile">
            <span class="profile-kpi-label">每日最長連勝</span>
            <strong class="profile-kpi-val tabular-num">${bestStreak} 天</strong>
          </div>
          <div class="profile-kpi-tile">
            <span class="profile-kpi-label">閃電戰最高</span>
            <strong class="profile-kpi-val tabular-num">${formatCompactNumber(bestBlitz)} 題</strong>
          </div>
          <div class="profile-kpi-tile">
            <span class="profile-kpi-label">無盡爬塔最高</span>
            <strong class="profile-kpi-val tabular-num">${bestTower} 層</strong>
          </div>
        </div>
      </div>
    `;
  }

  const achGrid = document.getElementById('achievementsGrid');
  const achPill = document.getElementById('achievementsCountPill');
  if (achGrid && typeof ACHIEVEMENTS_CATALOG !== 'undefined') {
    if (typeof evaluateAchievements === 'function') evaluateAchievements();
    const unlockedSet = new Set(Array.isArray(saveData.achievements) ? saveData.achievements : []);
    if (achPill) achPill.textContent = `${unlockedSet.size} / ${ACHIEVEMENTS_CATALOG.length}`;
    const sortedAchievements = ACHIEVEMENTS_CATALOG
      .map((ach, idx) => {
        const rank = pinnedBadges.includes(ach.id) ? 0 : (unlockedSet.has(ach.id) ? 1 : 2);
        return { ach, idx, rank };
      })
      .sort((a, b) => (a.rank - b.rank) || (a.idx - b.idx))
      .map(entry => entry.ach);
    achGrid.innerHTML = sortedAchievements.map(ach => {
      const unlocked = unlockedSet.has(ach.id);
      const pinned = pinnedBadges.includes(ach.id);
      return `
        <button type="button" class="achievement-card ${pinned ? 'pinned' : (unlocked ? 'unlocked' : 'locked')}" ${unlocked ? `onclick="toggleEquipBadge('${ach.id}')"` : 'disabled'}>
          <div class="ach-head">
            <span style="color:${unlocked ? (pinned ? 'var(--primary)' : 'var(--success)') : 'var(--text-muted)'};">${uiIcon(ach.icon, 16)}</span>
            ${pinned ? '<span class="ach-tag">展示中</span>' : (unlocked ? `<span style="font-size:0.65rem; color:var(--success); font-weight:700;">已解鎖</span>` : uiIcon('lock', 12))}
          </div>
          <div class="ach-name">${escapeHtml(ach.name)}</div>
          <div class="ach-desc">${escapeHtml(ach.desc)}</div>
        </button>
      `;
    }).join('');
  }

  const gridEl = document.getElementById('statsCardsGrid');
  if (gridEl) {
    gridEl.innerHTML = diffList.map(cfg => {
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
      const qualified = st.cleared >= 10;
      const qualPct = Math.min(100, Math.round((st.cleared / 10) * 100));
      return `
        <div class="diff-stat-card">
          <div class="diff-stat-head">
            <strong style="font-size:0.96rem;">${cfg.name}</strong>
            <span class="diff-size tabular-num">${cfg.rows}×${cfg.cols}</span>
          </div>
          <div class="diff-stat-metrics">
            <div><span>累計破關</span><strong class="tabular-num">${formatCompactNumber(st.cleared)} 題</strong></div>
            <div><span>閃電戰最高</span><strong class="tabular-num">${formatCompactNumber(saveData.blitzBestByDiff?.[cfg.key] || 0)} 題</strong></div>
            <div><span>平均耗時</span><strong class="tabular-num">${st.cleared > 0 ? formatSeconds(avgElapsed) : '—'}</strong></div>
            <div><span>單局最佳</span><strong class="tabular-num">${st.cleared > 0 ? formatSeconds(bestElapsed) : '—'}</strong></div>
          </div>
          <div class="qualify-row ${qualified ? 'met' : ''}">
            <div style="display:flex; justify-content:space-between; gap:4px;">
              <span>${qualified ? '已具極速榜資格' : '極速榜入榜進度'}</span>
              <span class="tabular-num">${Math.min(st.cleared, 10)} / 10</span>
            </div>
            <div class="qualify-track"><div class="qualify-fill" style="width:${qualPct}%"></div></div>
          </div>
        </div>
      `;
    }).join('');
  }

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
  showToast('已複製存檔碼至剪貼簿！');
}

function importBackupCode() {
  try {
    const raw = document.getElementById('backupCodeArea').value.trim();
    const decoded = JSON.parse(decodeURIComponent(atob(raw)));
    if (!decoded.playerUUID || typeof decoded.coins !== 'number') throw new Error('Invalid format');
    saveData = decoded;
    saveData.boardAssist = {
      ...DEFAULT_BOARD_ASSIST,
      ...(saveData.boardAssist || {}),
      inputMode: saveData.boardAssist?.inputMode === 'cycle' ? 'cycle' : 'dual'
    };
    const todayKey = getTaiwanDateKey();
    const rawDaily = (saveData.dailyTournament && typeof saveData.dailyTournament === 'object') ? saveData.dailyTournament : {};
    const completedDate = typeof rawDaily.completedDate === 'string' ? rawDaily.completedDate : '';
    saveData.dailyTournament = {
      ...structuredClone(DEFAULT_SAVE.dailyTournament),
      ...rawDaily,
      completedDates: Array.isArray(rawDaily.completedDates)
        ? rawDaily.completedDates.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-30)
        : [],
      inProgress: completedDate === todayKey ? null : sanitizeDailyInProgress(rawDaily.inProgress, todayKey)
    };
    persistSave();
    applyTheme();
    renderLobbyView();
    closeModal('backupModal');
    showToast('存檔已成功匯入並還原！');
  } catch (e) {
    showToast('存檔碼格式錯誤，請確認是否完整複製');
  }
}

function syncBodyModalLock() {
  const hasActive = Boolean(document.querySelector('.modal-backdrop.active'));
  document.documentElement.classList.toggle('modal-open', hasActive);
  document.body.classList.toggle('modal-open', hasActive);
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('active');
  const box = el.querySelector('.modal-box');
  if (box) {
    box.style.transform = '';
    box.style.transition = '';
    box.style.willChange = '';
  }
  syncBodyModalLock();
}

function getScrolledChild(target, root) {
  let el = target;
  while (el && el !== root && el !== document.body) {
    if (el.nodeType === 1 && el.scrollHeight > el.clientHeight + 1) {
      const ov = getComputedStyle(el).overflowY;
      if ((ov === 'auto' || ov === 'scroll') && el.scrollTop > 0) {
        return el;
      }
    }
    el = el.parentElement;
  }
  return null;
}

function initBottomSheets() {
  const modalClassObserver = typeof MutationObserver !== 'undefined'
    ? new MutationObserver(syncBodyModalLock)
    : null;

  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    if (modalClassObserver) {
      modalClassObserver.observe(backdrop, { attributes: true, attributeFilter: ['class'] });
    }

    const dismissible = backdrop.dataset.dismissible !== 'false';
    const handleDragOnly = backdrop.dataset.handleDragOnly === 'true';
    const box = backdrop.querySelector('.modal-box');
    const handle = backdrop.querySelector('.sheet-handle');
    const fixedHeader = backdrop.querySelector('.academy-sheet-header');

    if (dismissible) {
      backdrop.addEventListener('click', e => {
        if (e.target === backdrop && backdrop.id) {
          closeModal(backdrop.id);
        }
      });
    }

    if (!dismissible || !box) return;

    let startY = 0;
    let startAt = 0;
    let curDeltaY = 0;
    let draggingSheet = false;

    const beginDrag = (clientY, target) => {
      const fromHandle = Boolean(handle && (target === handle || handle.contains(target)));
      const fromFixedHeader = Boolean(
        handleDragOnly &&
        fixedHeader &&
        (target === fixedHeader || fixedHeader.contains(target)) &&
        !target.closest('button, .academy-filter-tabs, .settings-segment, input, select, textarea')
      );
      if (handleDragOnly) {
        if (!fromHandle && !fromFixedHeader) return false;
      } else if (!fromHandle) {
        if (box.scrollTop > 0 || getScrolledChild(target, box)) return false;
      }
      startY = clientY;
      startAt = Date.now();
      curDeltaY = 0;
      draggingSheet = true;
      box.style.transition = 'none';
      box.style.willChange = 'transform';
      return true;
    };

    const moveDrag = (clientY, e) => {
      if (!draggingSheet) return;
      const dy = clientY - startY;
      if (dy <= 0) {
        curDeltaY = 0;
        box.style.transform = 'translateY(0px)';
        return;
      }
      if ((handleDragOnly || box.scrollTop <= 0) && e && e.cancelable) {
        e.preventDefault();
      }
      curDeltaY = dy;
      box.style.transform = `translateY(${dy}px)`;
    };

    const endDrag = () => {
      if (!draggingSheet) return;
      draggingSheet = false;
      const elapsed = Math.max(1, Date.now() - startAt);
      const velocity = curDeltaY / elapsed;
      if (curDeltaY > 85 || (curDeltaY > 36 && velocity > 0.55)) {
        closeModal(backdrop.id);
      } else {
        box.style.transition = 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)';
        box.style.transform = 'translateY(0px)';
        setTimeout(() => {
          box.style.transition = '';
          box.style.transform = '';
          box.style.willChange = '';
        }, 220);
      }
    };

    box.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) return;
      beginDrag(e.touches[0].clientY, e.target);
    }, { passive: true });

    box.addEventListener('touchmove', e => {
      if (!draggingSheet || e.touches.length !== 1) return;
      moveDrag(e.touches[0].clientY, e);
    }, { passive: false });

    box.addEventListener('touchend', endDrag);
    box.addEventListener('touchcancel', endDrag);

    if (handle) {
      handle.addEventListener('pointerdown', e => {
        if (e.pointerType === 'touch') return;
        if (beginDrag(e.clientY, e.target)) {
          handle.setPointerCapture(e.pointerId);
        }
      });
      handle.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch' || !draggingSheet) return;
        moveDrag(e.clientY, e);
      });
      handle.addEventListener('pointerup', e => {
        if (e.pointerType === 'touch') return;
        endDrag();
      });
      handle.addEventListener('pointercancel', e => {
        if (e.pointerType === 'touch') return;
        endDrag();
      });
    }
  });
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
    summaryEl.textContent = `目前段位：Lv.${info.lv}「${info.title}」（${info.curXp} / ${info.nextXp} XP）`;
  }
  if (listEl) {
    listEl.innerHTML = LEVEL_TITLES.map((tier, idx) => {
      const nextTier = LEVEL_TITLES[idx + 1];
      const unlocked = info.lv >= tier.minLv;
      const isCurrent = unlocked && (!nextTier || info.lv < nextTier.minLv);
      const statusHtml = isCurrent
        ? `<span style="color:var(--primary); font-weight:800; font-size:0.76rem;">目前段位</span>`
        : (unlocked
          ? `<span style="color:var(--success); font-weight:700; font-size:0.76rem;">已解鎖</span>`
          : `<span class="tabular-num" style="color:var(--text-muted); font-size:0.74rem;">差 ${tier.minLv - info.lv} 級</span>`);
      return `
        <div class="title-tier-row ${isCurrent ? 'current' : (unlocked ? 'unlocked' : '')}">
          <div style="display:flex; align-items:center; gap:9px; min-width:0;">
            <span class="title-tier-lv tabular-num">Lv.${tier.minLv}+</span>
            <div style="min-width:0;">
              <div style="font-weight:800; font-size:0.88rem; display:inline-flex; align-items:center; gap:5px;">
                ${uiIcon(tier.iconName || 'medal', 14)} ${tier.title}
              </div>
              <div style="font-size:0.74rem; color:var(--text-muted);">${tier.desc}</div>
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
  const playLabel = document.getElementById('heroQuickPlayLabel');

  if (lvEl) lvEl.textContent = `Lv.${info.lv}`;
  if (titleEl) titleEl.textContent = info.title;
  if (xpEl) xpEl.textContent = `${info.curXp} / ${info.nextXp} XP`;
  if (fillEl) fillEl.style.width = `${info.pct}%`;

  if (playLabel) {
    const pickKey = (saveData.lastDiffKey && DIFFICULTY_CONFIG[saveData.lastDiffKey]) ? saveData.lastDiffKey : 'beginner';
    const pickCfg = DIFFICULTY_CONFIG[pickKey] || DIFFICULTY_CONFIG.beginner;
    const totalCleared = Object.values(saveData.stats || {}).reduce((s, st) => s + (st?.cleared || 0), 0);
    playLabel.textContent = totalCleared > 0
      ? `繼續挑戰・${pickCfg.name} ${pickCfg.rows}×${pickCfg.cols}`
      : `開始首局・${pickCfg.name} ${pickCfg.rows}×${pickCfg.cols}`;
  }
}

function updateBlitzBanner() {
  const bar = document.getElementById('blitzBanner');
  if (!bar) return;
  if (activeGame && activeGame.mode === 'blitz' && blitzSession) {
    const dk = blitzSession.diffKey || 'beginner';
    bar.classList.add('active');
    const bonusSec = computeBlitzBonusSeconds(activeGame, dk);
    const best = Number(saveData.blitzBestByDiff?.[dk] || 0);
    document.getElementById('blitzBannerCleared').textContent = `連破 ${blitzSession.cleared} 題（本題破關 +${bonusSec} 秒）`;
    document.getElementById('blitzBannerBest').textContent = `最高：${best} 題`;
  } else {
    bar.classList.remove('active');
  }
}

function updateGhostBanner() {
  const bar = document.getElementById('ghostBanner');
  if (!bar) return;
  if (activeGhostChallenge && activeGame && activeGame.mode === 'standard') {
    bar.classList.add('active');
    const diff = (activeGhostChallenge.targetSec || 0) - (activeGame.elapsedSec || 0);
    document.getElementById('ghostBannerText').textContent = `挑戰「${activeGhostChallenge.name}」紀錄：${formatSeconds(activeGhostChallenge.targetSec)}`;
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
    } else if (mode === 'tower') {
      await startTowerRun(false);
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

function buildShareUrl(payload) {
  const baseUrl = window.location.origin + window.location.pathname;
  if (!payload) return baseUrl;
  if (payload.type === 'daily') {
    return `${baseUrl}?mode=daily`;
  }
  if (payload.type === 'tower') {
    return `${baseUrl}?mode=tower`;
  }
  if (payload.type === 'multiplayer') {
    return `${baseUrl}?mode=multiplayer`;
  }
  if (payload.type === 'blitz') {
    const dk = payload.diffKey || 'beginner';
    return `${baseUrl}?mode=blitz&diff=${encodeURIComponent(dk)}`;
  }
  const nick = saveData.nickname || '圍籬玩家';
  return `${baseUrl}?challenge=${encodeURIComponent(payload.diffKey)}&id=${encodeURIComponent(payload.puzzleId)}&rot=${payload.rot}&flip=${payload.flipH}&ghost=${payload.elapsedSec}&name=${encodeURIComponent(nick)}`;
}

// Spoiler-Free Emoji Share Card
function buildShareText(payload) {
  if (!payload) return '';
  const shareUrl = buildShareUrl(payload);
  if (payload.type === 'daily') {
    return [
      `🧩 【無限數迴】圍籬笆｜每日挑戰 ${payload.dateKey}`,
      `⏱️ 完賽耗時：${formatSeconds(payload.elapsedSec)}`,
      `🟩🟨🟦 三題全破・零劇透`,
      `來挑戰今天的同題 👉 ${shareUrl}`
    ].join('\n');
  }
  if (payload.type === 'tower') {
    return [
      `🗼 【無限數迴】圍籬笆｜無盡爬塔`,
      `🔥 本次突破：第 ${payload.clearedFloors} 層（最高 ${payload.bestFloor} 層）`,
      `⏱️ 累計耗時：${formatSeconds(payload.elapsedSec)}`,
      `來挑戰 3 心生存爬塔 👉 ${shareUrl}`
    ].join('\n');
  }
  if (payload.type === 'multiplayer') {
    return [
      `⚔️ 【無限數迴】圍籬笆｜多人對戰第 ${payload.myRank} 名`,
      `🏆 房號 ${payload.roomCode || ''}（${payload.stageCount || 3} 題賽）・獎金 +${formatCompactNumber(payload.myPrize || 0)}`,
      `開房來跟我單挑 👉 ${shareUrl}`
    ].join('\n');
  }
  if (payload.type === 'blitz') {
    const dName = payload.diffName || '入門';
    const sSec = payload.startSec || 60;
    return [
      `⚡ 【無限數迴】圍籬笆｜${dName} ${sSec}s 閃電戰`,
      `🔥 本局連破：${payload.cleared} 題（最高 ${payload.best} 題）`,
      `來挑戰你的極限連破 👉 ${shareUrl}`
    ].join('\n');
  }
  return [
    `🏆 【無限數迴】圍籬笆｜${payload.diffName} ${payload.rows}×${payload.cols} ${payload.starText}`,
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
      showToast('戰績卡已複製到剪貼簿！快貼到 Threads / IG / LINE 吧');
    });
    return;
  }
  navigator.clipboard?.writeText(text)
    .then(() => showToast('戰績卡已複製到剪貼簿！快貼到 Threads / IG / LINE 吧'))
    .catch(() => showToast('複製失敗，請手動選取分享'));
}

function shareLastResult() {
  if (!lastSharePayload) return;
  shareTextNow(buildShareText(lastSharePayload), { type: lastSharePayload.type });
}

function shareDailySummary() {
  const { dateKey, myDailyElapsed, streak, bestStreak } = getDailyStateSummary();
  shareTextNow(buildShareText({
    type: 'daily',
    dateKey,
    elapsedSec: myDailyElapsed,
    streak,
    bestStreak
  }), { type: 'daily_view' });
}

function openDailyShareCardModal() {
  const { dateKey, myDailyElapsed, streak, bestStreak } = getDailyStateSummary();
  openShareCardModal({
    type: 'daily',
    dateKey,
    diffName: '每日 3 題連戰',
    elapsedSec: myDailyElapsed,
    maxCombo: (lastSharePayload && lastSharePayload.type === 'daily' && lastSharePayload.dateKey === dateKey)
      ? Number(lastSharePayload.maxCombo || 0)
      : 0,
    starRating: 4,
    starText: '★★★☆☆ ～ ★★★★★',
    streak,
    bestStreak
  });
}

// Async Bootstrap Initialization (Non-blocking first paint + lazy puzzle bank prefetch)
async function bootstrapApp() {
  initBottomSheets();
  applyTheme();
  if (typeof checkAndApplyStreakFreeze === 'function') checkAndApplyStreakFreeze();
  if (typeof updateQuestsNavDot === 'function') updateQuestsNavDot();
  updateHeaderUI();
  updateBagButtonUI();
  renderCustomStageBuilder();
  renderLobbyView();
  if (getGasUrl()) {
    syncCloudLeaderboards(false);
  } else {
    updateCloudBadgeUI('offline');
  }
  if (!saveData.nickname) {
    const randNum = Math.floor(1000 + Math.random() * 9000);
    saveData.nickname = `圍籬玩家#${randNum}`;
    persistSave();
  }
  updateHeroQuickCardUI();
  updateLobbyDailyCardUI();
  trackEvent('first_load', { hasGas: Boolean(getGasUrl()) });
  registerPwaServiceWorker();
  prefetchUnlockedPuzzleBanks();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (typeof saveDailyInProgress === 'function') saveDailyInProgress();
      if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
    }
  });
  window.addEventListener('pagehide', () => {
    if (typeof saveDailyInProgress === 'function') saveDailyInProgress();
    if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
  });
  await handleUrlDeepLinks();
  const params = new URLSearchParams(window.location.search);
  const hasDeepLink = Boolean(params.get('room') || params.get('mode') || params.get('challenge'));
  if (!saveData.onboardingDone && !hasDeepLink && !activeGame) {
    startOnboardingIcebreaker();
  }
  setInterval(() => {
    const dailyView = document.getElementById('view-daily');
    if (dailyView && dailyView.classList.contains('active')) {
      renderDailyTournamentView();
    }
    const lobbyView = document.getElementById('view-lobby');
    if (lobbyView && lobbyView.classList.contains('active')) {
      const cdEl = document.getElementById('lobbyDailyCountdown');
      if (cdEl) cdEl.textContent = getMidnightCountdownText();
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
    const activeModals = document.querySelectorAll('.modal-backdrop.active');
    const activeModal = activeModals[activeModals.length - 1];
    if (activeModal && activeModal.dataset.dismissible === 'false') {
      return;
    }
    if (activeModal && activeModal.id) {
      closeModal(activeModal.id);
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
  if (k === '3') {
    setToolMode('cycle');
    return;
  }
  if (k === '0') {
    resetBoardView(true, true);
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
