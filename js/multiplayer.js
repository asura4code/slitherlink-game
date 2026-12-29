/**
 * ============================================================================
 * 4. MULTIPLAYER 6-PLAYER ROOM (CUSTOM 1-5 STAGES + 5-DIGIT CODE + AI BOTS)
 * ============================================================================
 */
const MAX_ROOM_PLAYERS = 6;

const STAGE_PRIZE_WEIGHT = {
  beginner: 100,
  normal: 200,
  hard: 300,
  master: 450
};

const MP_PRESETS = [
  {
    key: 'sprint1',
    name: '極速 1 題',
    badge: '約 1 分鐘',
    desc: '入門 5×5 單局快打',
    icon: 'bolt',
    stages: [{ diffKey: 'beginner', star: 'any' }]
  },
  {
    key: 'classic3',
    name: '經典 3 題',
    badge: '人氣推薦',
    desc: '入門 → 普通 → 困難',
    icon: 'swords',
    stages: [
      { diffKey: 'beginner', star: 'any' },
      { diffKey: 'normal', star: 'any' },
      { diffKey: 'hard', star: 'any' }
    ]
  },
  {
    key: 'endurance5',
    name: '耐力 5 題',
    badge: '高額獎金',
    desc: '5 關遞進耐力長跑',
    icon: 'flame',
    stages: [
      { diffKey: 'beginner', star: 'any' },
      { diffKey: 'beginner', star: 'any' },
      { diffKey: 'normal', star: 'any' },
      { diffKey: 'normal', star: 'any' },
      { diffKey: 'hard', star: 'any' }
    ]
  }
];

let activeMpPresetKey = 'classic3';
let mpAdvancedOpen = false;

let customDraftStages = [
  { diffKey: 'beginner', star: 'any' },
  { diffKey: 'normal', star: 'any' },
  { diffKey: 'hard', star: 'any' }
];

function selectMultiplayerPreset(presetKey) {
  const preset = MP_PRESETS.find(p => p.key === presetKey);
  if (!preset) return;
  activeMpPresetKey = preset.key;
  customDraftStages = preset.stages.map(s => ({ ...s }));
  const countSel = document.getElementById('customStageCountSelect');
  if (countSel) countSel.value = String(customDraftStages.length);
  if (typeof playSfx === 'function') playSfx('click');
  renderCustomStageBuilder();
}

function toggleMpAdvancedOptions() {
  mpAdvancedOpen = !mpAdvancedOpen;
  const box = document.getElementById('mpAdvancedOptionsBox');
  const btn = document.getElementById('btnToggleMpAdvanced');
  if (box) box.classList.toggle('collapsed', !mpAdvancedOpen);
  if (btn) btn.setAttribute('aria-expanded', String(mpAdvancedOpen));
}

function computeStagesPrizePool(stages) {
  return stages.reduce((sum, st) => {
    const diffKey = typeof st === 'string' ? st : st.diffKey;
    const starVal = typeof st === 'object' && st.star && st.star !== 'any' ? Number(st.star) : 3;
    return sum + (STAGE_PRIZE_WEIGHT[diffKey] || 150) + (starVal - 1) * 20;
  }, 0);
}

function formatStagesKey(stages) {
  return stages.map(st => {
    const diffKey = typeof st === 'string' ? st : st.diffKey;
    const star = typeof st === 'object' && st.star ? String(st.star) : 'any';
    return star !== 'any' ? `${diffKey}:${star}` : diffKey;
  }).join(',');
}

function formatStarFilterLabel(star) {
  if (!star || star === 'any') return '隨機星數';
  const n = Math.max(1, Math.min(5, Number(star)));
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

function parseStagesFromFormatKey(formatKey) {
  if (formatKey === 'sprint3') {
    return [
      { diffKey: 'beginner', star: 'any' },
      { diffKey: 'normal', star: 'any' },
      { diffKey: 'hard', star: 'any' }
    ];
  }
  if (formatKey === 'endurance5') {
    return [
      { diffKey: 'beginner', star: 'any' },
      { diffKey: 'beginner', star: 'any' },
      { diffKey: 'normal', star: 'any' },
      { diffKey: 'normal', star: 'any' },
      { diffKey: 'hard', star: 'any' }
    ];
  }
  const validKeys = new Set(['beginner', 'normal', 'hard', 'master']);
  const parsed = String(formatKey || '')
    .split(',')
    .map(s => s.trim())
    .map(token => {
      const [dk, st] = token.split(':');
      if (!validKeys.has(dk)) return null;
      const starNum = Number(st);
      const star = (starNum >= 1 && starNum <= 5) ? starNum : 'any';
      return { diffKey: dk, star };
    })
    .filter(Boolean);
  return parsed.length >= 1 && parsed.length <= 5 ? parsed : [
    { diffKey: 'beginner', star: 'any' },
    { diffKey: 'normal', star: 'any' },
    { diffKey: 'hard', star: 'any' }
  ];
}

function onCustomStageCountChange(valStr) {
  const count = Math.max(1, Math.min(5, parseInt(valStr, 10) || 3));
  const defaults = ['beginner', 'normal', 'hard', 'normal', 'hard'];
  while (customDraftStages.length < count) {
    customDraftStages.push({ diffKey: defaults[customDraftStages.length] || 'normal', star: 'any' });
  }
  if (customDraftStages.length > count) {
    customDraftStages = customDraftStages.slice(0, count);
  }
  activeMpPresetKey = 'custom';
  renderCustomStageBuilder();
}

function onCustomStageDiffChange(idx, diffKey) {
  if (idx >= 0 && idx < customDraftStages.length) {
    customDraftStages[idx].diffKey = diffKey;
    activeMpPresetKey = 'custom';
    renderCustomStageBuilder();
  }
}

function onCustomStageStarChange(idx, starVal) {
  if (idx >= 0 && idx < customDraftStages.length) {
    customDraftStages[idx].star = starVal === 'any' ? 'any' : Number(starVal);
    activeMpPresetKey = 'custom';
    renderCustomStageBuilder();
  }
}

function renderCustomStageBuilder() {
  const grid = document.getElementById('customStageSelectorsGrid');
  const prizeEl = document.getElementById('customPrizePreview');
  const presetGrid = document.getElementById('mpPresetGrid');
  const summaryEl = document.getElementById('mpSelectedPresetSummary');
  const createLabel = document.getElementById('btnCreateMpRoomLabel');
  const advBox = document.getElementById('mpAdvancedOptionsBox');
  const advBtn = document.getElementById('btnToggleMpAdvanced');
  if (!grid || !prizeEl) return;

  const pool = computeStagesPrizePool(customDraftStages);
  prizeEl.innerHTML = `${uiIcon('trophy', 14)} 獎金池：${COIN_SVG} ${formatCompactNumber(pool)}`;

  if (presetGrid) {
    presetGrid.innerHTML = MP_PRESETS.map(p => {
      const active = activeMpPresetKey === p.key;
      const pPool = computeStagesPrizePool(p.stages);
      return `
        <button type="button" class="mp-preset-card ${active ? 'active' : ''}" onclick="selectMultiplayerPreset('${p.key}')">
          <div class="mp-preset-top">
            <span class="mp-preset-icon">${uiIcon(p.icon, 16)}</span>
            <span class="mp-preset-badge">${escapeHtml(p.badge)}</span>
          </div>
          <div class="mp-preset-name">${escapeHtml(p.name)}</div>
          <div class="mp-preset-desc">${escapeHtml(p.desc)}</div>
          <div class="mp-preset-prize tabular-num">${COIN_SVG} 獎金 ${formatCompactNumber(pPool)}</div>
        </button>
      `;
    }).join('');
  }

  if (summaryEl) {
    summaryEl.innerHTML = customDraftStages.map((st, idx) => {
      const cfg = DIFFICULTY_CONFIG[st.diffKey] || DIFFICULTY_CONFIG.beginner;
      return `<span class="stage-chip">第${idx + 1}題 ${cfg.name} ${cfg.rows}×${cfg.cols}</span>`;
    }).join('') + `<span class="stage-chip" style="color:var(--coin-text);">${uiIcon('trophy', 12)} <span class="tabular-num">${formatCompactNumber(pool)}</span></span>`;
  }

  if (createLabel) {
    const presetObj = MP_PRESETS.find(p => p.key === activeMpPresetKey);
    createLabel.textContent = presetObj
      ? `建立${presetObj.name}房間`
      : `建立自訂 ${customDraftStages.length} 題房間`;
  }

  if (advBox) advBox.classList.toggle('collapsed', !mpAdvancedOpen);
  if (advBtn) advBtn.setAttribute('aria-expanded', String(mpAdvancedOpen));

  grid.innerHTML = customDraftStages.map((st, idx) => `
    <div class="stage-picker-item">
      <label>第 ${idx + 1} 題設定</label>
      <select onchange="onCustomStageDiffChange(${idx}, this.value)" title="選擇盤面大小">
        <option value="beginner" ${st.diffKey === 'beginner' ? 'selected' : ''}>入門 (5×5)</option>
        <option value="normal" ${st.diffKey === 'normal' ? 'selected' : ''}>普通 (7×7)</option>
        <option value="hard" ${st.diffKey === 'hard' ? 'selected' : ''}>困難 (10×10)</option>
        <option value="master" ${st.diffKey === 'master' ? 'selected' : ''}>大師 (12×12)</option>
      </select>
      <select onchange="onCustomStageStarChange(${idx}, this.value)" title="選擇困難度星星數">
        <option value="any" ${st.star === 'any' ? 'selected' : ''}>隨機星數 (1★~5★)</option>
        <option value="1" ${Number(st.star) === 1 ? 'selected' : ''}>★☆☆☆☆ (1 顆星)</option>
        <option value="2" ${Number(st.star) === 2 ? 'selected' : ''}>★★☆☆☆ (2 顆星)</option>
        <option value="3" ${Number(st.star) === 3 ? 'selected' : ''}>★★★☆☆ (3 顆星)</option>
        <option value="4" ${Number(st.star) === 4 ? 'selected' : ''}>★★★★☆ (4 顆星)</option>
        <option value="5" ${Number(st.star) === 5 ? 'selected' : ''}>★★★★★ (5 顆星)</option>
      </select>
    </div>
  `).join('');
}

const BOT_DIFFICULTIES = {
  easy: { key: 'easy', label: '簡單', paceFactor: 1.55, mistakeRate: 0.22, minStall: 6, maxStall: 14 },
  normal: { key: 'normal', label: '普通', paceFactor: 1.15, mistakeRate: 0.14, minStall: 4, maxStall: 10 },
  hard: { key: 'hard', label: '困難', paceFactor: 0.85, mistakeRate: 0.08, minStall: 2, maxStall: 6 },
  master: { key: 'master', label: '大師', paceFactor: 0.60, mistakeRate: 0.03, minStall: 1, maxStall: 3 }
};

const BOT_NAME_POOL = [
  '邏輯獵手・K', '圍籬精算師', '夜行推演者', '沉默觀察家', '量子棋手', '拓撲學徒', '零誤差架構師', '矩陣行者'
];

let mmRoom = null;
let mmPollTimer = null;
let mpMatch = null;
let mpSyncTimer = null;

function generateFiveDigitCode() {
  return String(Math.floor(10000 + Math.random() * 90000));
}

async function createCustomMultiplayerRoom() {
  clearInterval(mmPollTimer);
  const stages = customDraftStages.map(s => ({ ...s }));
  const formatKey = formatStagesKey(stages);
  const roomCode = generateFiveDigitCode();
  const matchSeed = `MP_${roomCode}_${Date.now()}`;

  const hostSlot = {
    id: saveData.playerUUID,
    playerUUID: saveData.playerUUID,
    name: saveData.nickname || '圍籬挑戰者',
    isBot: false,
    stageIdx: 0,
    stageProgressPct: 0,
    accumulatedRemainingSec: 0,
    finishedAll: false
  };

  mmRoom = {
    roomCode,
    formatKey,
    stages,
    matchSeed,
    isHost: true,
    slots: [hostSlot, null, null, null, null, null]
  };

  document.getElementById('matchmakingCard').style.display = 'block';
  document.getElementById('mmRoomTitle').innerHTML = `${uiIcon('swords', 16)} 自訂 ${stages.length} 題賽・準備室`;
  renderMatchmakingSlots();

  const res = await postToGas({
    action: 'createRoom',
    roomCode,
    formatKey,
    matchSeed,
    hostUUID: saveData.playerUUID,
    slots: mmRoom.slots
  });

  if (res && res.status === 'ok') {
    showToast(`✅ 房間已建立！房號 ${roomCode}，可邀請好友輸入房號加入`);
    startLobbyPolling();
  } else {
    showToast(`⚠️ 雲端未連線，已建立本機房號 ${roomCode}（僅限本機新增 AI 陪玩）`);
  }
}

async function joinRoomByCode() {
  const input = document.getElementById('joinRoomCodeInput');
  const code = (input.value || '').trim();
  if (!/^\d{5}$/.test(code)) {
    showToast('請輸入正確的 5 碼數字房間編號！');
    return;
  }

  if (!getGasUrl()) {
    showToast('⚠️ 雲端未連線，無法跨裝置加入房間！');
    return;
  }

  const btn = document.getElementById('btnJoinRoom');
  btn.disabled = true;
  btn.textContent = '加入中...';

  const res = await postToGas({
    action: 'joinRoom',
    roomCode: code,
    playerUUID: saveData.playerUUID,
    nickname: saveData.nickname || '圍籬挑戰者'
  });

  btn.disabled = false;
  btn.innerHTML = `${uiIcon('door', 15)} 加入`;

  if (!res || res.status !== 'ok') {
    const errMap = {
      room_not_found: '❌ 查無此 5 碼房間編號，請確認房號是否正確',
      room_full: '❌ 該房間人數已滿（6 / 6 人）',
      already_started: '❌ 該房間已經開始對戰囉！'
    };
    showToast(errMap[res?.status] || '❌ 加入房間失敗，請稍後再試');
    return;
  }

  clearInterval(mmPollTimer);
  const room = res.room;
  const stages = parseStagesFromFormatKey(room.formatKey);
  mmRoom = {
    roomCode: room.roomCode,
    formatKey: room.formatKey,
    stages,
    matchSeed: room.matchSeed,
    isHost: room.hostUUID === saveData.playerUUID,
    slots: normalizeSixSlots(room.slots)
  };

  input.value = '';
  document.getElementById('matchmakingCard').style.display = 'block';
  document.getElementById('mmRoomTitle').innerHTML = `${uiIcon('swords', 16)} 自訂 ${stages.length} 題賽・準備室`;
  renderMatchmakingSlots();
  showToast(`🎉 成功加入房間 ${room.roomCode}！`);
  startLobbyPolling();
}

function normalizeSixSlots(slots) {
  const arr = Array.isArray(slots) ? slots.slice(0, MAX_ROOM_PLAYERS) : [];
  while (arr.length < MAX_ROOM_PLAYERS) arr.push(null);
  return arr;
}

function startLobbyPolling() {
  clearInterval(mmPollTimer);
  mmPollTimer = setInterval(async () => {
    if (!mmRoom) {
      clearInterval(mmPollTimer);
      return;
    }
    const url = getGasUrl();
    if (!url) return;

    try {
      const data = await fetchRoomFromGas(mmRoom.roomCode);
      if (!data || data.status !== 'ok' || !data.room) return;

      const remoteRoom = data.room;
      mmRoom.slots = normalizeSixSlots(remoteRoom.slots);
      mmRoom.matchSeed = remoteRoom.matchSeed || mmRoom.matchSeed;
      mmRoom.stages = parseStagesFromFormatKey(remoteRoom.formatKey);

      if (!mmRoom.isHost && remoteRoom.status === 'playing') {
        clearInterval(mmPollTimer);
        await beginMultiplayerMatchFromRoom(mmRoom);
        return;
      }

      renderMatchmakingSlots();
    } catch (e) {
      // Ignore transient polling hiccup
    }
  }, 2500);
}

function copyRoomCode() {
  if (!mmRoom) return;
  navigator.clipboard?.writeText(mmRoom.roomCode);
  trackEvent('copy_room_code', { roomCode: mmRoom.roomCode });
  showToast(`📋 已複製 5 碼房間編號：${mmRoom.roomCode}`);
}

function copyRoomInviteLink() {
  if (!mmRoom) return;
  const baseUrl = window.location.origin + window.location.pathname;
  const inviteUrl = `${baseUrl}?room=${encodeURIComponent(mmRoom.roomCode)}`;
  const msg = `來跟我玩一場【無限數迴】圍籬笆！點連結直接進房（房號 ${mmRoom.roomCode}）：\n${inviteUrl}`;
  navigator.clipboard?.writeText(msg).catch(() => {});
  trackEvent('share_click', { type: 'room_invite', roomCode: mmRoom.roomCode });
  showToast(`🔗 已複製房間邀請連結！快貼到 LINE / Discord 吧`);
}

async function leaveMultiplayerRoom() {
  clearInterval(mmPollTimer);
  if (mmRoom && getGasUrl()) {
    postToGas({
      action: 'leaveRoom',
      roomCode: mmRoom.roomCode,
      playerUUID: saveData.playerUUID
    }, true);
  }
  mmRoom = null;
  document.getElementById('matchmakingCard').style.display = 'none';
}

async function syncHostBotsToCloud() {
  if (!mmRoom || !mmRoom.isHost || !getGasUrl()) return;
  const res = await postToGas({
    action: 'updateRoomSlots',
    roomCode: mmRoom.roomCode,
    hostUUID: saveData.playerUUID,
    slots: mmRoom.slots
  }, true);
  if (res && res.status === 'ok' && res.room) {
    mmRoom.slots = normalizeSixSlots(res.room.slots);
    renderMatchmakingSlots();
  }
}

function addBotToSlot(slotIdx) {
  if (!mmRoom || !mmRoom.isHost || mmRoom.slots[slotIdx]) return;
  const sel = document.getElementById(`botDiffSelect_${slotIdx}`);
  const diffKey = sel ? sel.value : 'normal';
  const diffSpec = BOT_DIFFICULTIES[diffKey];

  const usedNames = new Set(mmRoom.slots.filter(Boolean).map(s => s.rawName || s.name));
  const candidates = BOT_NAME_POOL.filter(n => !usedNames.has(n));
  const rawName = candidates[Math.floor(Math.random() * candidates.length)] || `AI棋士#${slotIdx}`;

  mmRoom.slots[slotIdx] = {
    id: `bot_${slotIdx}_${Date.now()}`,
    playerUUID: `bot_${slotIdx}_${Date.now()}`,
    rawName,
    name: `${rawName}[${diffSpec.label}]`,
    isBot: true,
    botDiff: diffKey,
    stageIdx: 0,
    stageProgressPct: 0,
    accumulatedRemainingSec: 0,
    finishedAll: false
  };
  renderMatchmakingSlots();
  syncHostBotsToCloud();
}

function changeBotDifficulty(slotIdx, newDiffKey) {
  if (!mmRoom || !mmRoom.isHost || !mmRoom.slots[slotIdx] || !mmRoom.slots[slotIdx].isBot) return;
  const slot = mmRoom.slots[slotIdx];
  const diffSpec = BOT_DIFFICULTIES[newDiffKey];
  slot.botDiff = newDiffKey;
  slot.name = `${slot.rawName}[${diffSpec.label}]`;
  renderMatchmakingSlots();
  syncHostBotsToCloud();
}

function removeBotFromSlot(slotIdx) {
  if (!mmRoom || !mmRoom.isHost || slotIdx === 0) return;
  mmRoom.slots[slotIdx] = null;
  renderMatchmakingSlots();
  syncHostBotsToCloud();
}

function renderMatchmakingSlots() {
  if (!mmRoom) return;
  const activeCount = mmRoom.slots.filter(Boolean).length;
  document.getElementById('mmRoomCodeBadge').innerHTML = `房號：<span class="tabular-num">${mmRoom.roomCode}</span> ${uiIcon('copy', 14)}`;
  document.getElementById('mmPlayerCountBadge').textContent = `${activeCount} / ${MAX_ROOM_PLAYERS} 位選手`;

  const pool = computeStagesPrizePool(mmRoom.stages);
  document.getElementById('mmStageLineupStrip').innerHTML =
    mmRoom.stages.map((st, i) => {
      const cfg = DIFFICULTY_CONFIG[st.diffKey];
      return `<span class="stage-chip">第${i + 1}題：${cfg.name} (${cfg.rows}×${cfg.cols})・${formatStarFilterLabel(st.star)}</span>`;
    }).join('') +
    `<span class="stage-chip" style="color:var(--coin-text);">${uiIcon('trophy', 13)} 獎金池 <span class="tabular-num">${formatCompactNumber(pool)}</span></span>`;

  const launchBtn = document.getElementById('btnLaunchMpMatch');
  if (mmRoom.isHost) {
    launchBtn.disabled = activeCount < 2;
    launchBtn.innerHTML = activeCount < 2
      ? '請等待玩家加入或新增 AI'
      : `${uiIcon('swords', 15)} 開始對戰（${activeCount} 人同場）`;
  } else {
    launchBtn.disabled = true;
    launchBtn.innerHTML = `${uiIcon('clock', 15)} 等待房主開始對戰...`;
  }

  document.getElementById('mmSlotsGrid').innerHTML = mmRoom.slots.map((s, idx) => {
    if (s && !s.isBot) {
      const isMe = s.playerUUID === saveData.playerUUID;
      const isRoomHost = idx === 0;
      return `
        <div class="slot-card ${isMe ? 'filled' : 'human-guest'}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="font-size:0.9rem; display:inline-flex; align-items:center; gap:5px;">${uiIcon('user', 14)} ${escapeHtml(s.name)}</strong>
            <span class="${isMe ? 'bot-badge' : 'human-badge'}">
              ${isRoomHost ? (isMe ? '房主（你）' : '房主') : (isMe ? '玩家（你）' : '線上玩家')}
            </span>
          </div>
          <div style="font-size:0.78rem; color:var(--text-muted);">席位 #${idx + 1}・已就緒</div>
        </div>
      `;
    }
    if (s && s.isBot) {
      return `
        <div class="slot-card filled">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="font-size:0.9rem; display:inline-flex; align-items:center; gap:5px;">${uiIcon('bot', 14)} ${escapeHtml(s.rawName || s.name)}</strong>
            ${mmRoom.isHost
              ? `<button class="btn-outline" style="padding:2px 7px; font-size:0.74rem; color:var(--danger);" onclick="removeBotFromSlot(${idx})">${uiIcon('close', 12)} 移除</button>`
              : `<span class="bot-badge">AI 陪玩</span>`}
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
            <span style="font-size:0.78rem; color:var(--text-muted);">機器人難度：</span>
            ${mmRoom.isHost
              ? `<select onchange="changeBotDifficulty(${idx}, this.value)">
                  <option value="easy" ${s.botDiff === 'easy' ? 'selected' : ''}>簡單</option>
                  <option value="normal" ${s.botDiff === 'normal' ? 'selected' : ''}>普通</option>
                  <option value="hard" ${s.botDiff === 'hard' ? 'selected' : ''}>困難</option>
                  <option value="master" ${s.botDiff === 'master' ? 'selected' : ''}>大師</option>
                </select>`
              : `<strong>${BOT_DIFFICULTIES[s.botDiff]?.label || '普通'}</strong>`}
          </div>
        </div>
      `;
    }
    if (mmRoom.isHost) {
      return `
        <div class="slot-card">
          <div style="font-size:0.82rem; color:var(--text-muted); font-weight:600;">空位 #${idx + 1}（可輸入房號加入）</div>
          <div style="display:flex; gap:6px; align-items:center;">
            <select id="botDiffSelect_${idx}" style="flex:1;">
              <option value="easy">簡單 AI</option>
              <option value="normal" selected>普通 AI</option>
              <option value="hard">困難 AI</option>
              <option value="master">大師 AI</option>
            </select>
            <button class="btn-primary" style="padding:6px 9px; font-size:0.78rem;" onclick="addBotToSlot(${idx})">${uiIcon('plus', 13)} 新增 AI</button>
          </div>
        </div>
      `;
    }
    return `
      <div class="slot-card">
        <div style="font-size:0.84rem; color:var(--text-muted); font-weight:600;">空位 #${idx + 1}</div>
        <div style="font-size:0.78rem; color:var(--text-muted);">⏳ 等待玩家或房主安排...</div>
      </div>
    `;
  }).join('');
}

async function hostStartMultiplayerMatch() {
  if (!mmRoom || !mmRoom.isHost) return;
  const activeSlots = mmRoom.slots.filter(Boolean);
  if (activeSlots.length < 2) {
    showToast('請至少等待 1 位玩家加入或新增 1 位 AI 機器人！');
    return;
  }

  clearInterval(mmPollTimer);
  const btn = document.getElementById('btnLaunchMpMatch');
  btn.disabled = true;
  btn.textContent = '啟動對戰中...';

  if (getGasUrl()) {
    const res = await postToGas({
      action: 'startRoomMatch',
      roomCode: mmRoom.roomCode,
      hostUUID: saveData.playerUUID,
      slots: mmRoom.slots
    }, true);
    if (res && res.status === 'ok' && res.room) {
      mmRoom.slots = normalizeSixSlots(res.room.slots);
    }
  }

  await beginMultiplayerMatchFromRoom(mmRoom);
}

const MP_REACTIONS = [
  { id: 'gg', text: '漂亮！', icon: 'sparkles' },
  { id: 'sweat', text: '卡關了…', icon: 'hourglass' },
  { id: 'fire', text: '連擊中！', icon: 'flame' },
  { id: 'rush', text: '衝刺！', icon: 'zap' },
  { id: 'wow', text: '好快！', icon: 'bolt' },
  { id: 'clap', text: '佩服！', icon: 'award' }
];

let lastMpRoomConfig = null;
let mpRematchPollTimer = null;
let mpLastReactionSentAt = 0;

function renderMpStickerPopoverContent() {
  const pop = document.getElementById('mpStickerPopover');
  if (!pop) return;
  pop.innerHTML = MP_REACTIONS.map(r => `
    <button type="button" class="mp-sticker-btn" onclick="sendMultiplayerReaction('${r.id}')">
      ${uiIcon(r.icon, 13)}<span>${escapeHtml(r.text)}</span>
    </button>
  `).join('');
}

function toggleMpStickerPopover() {
  const pop = document.getElementById('mpStickerPopover');
  if (!pop) return;
  if (!pop.innerHTML.trim()) renderMpStickerPopoverContent();
  pop.classList.toggle('active');
}

function sendMultiplayerReaction(reactionId) {
  if (!mpMatch || !activeGame || activeGame.mode !== 'multiplayer') return;
  const now = Date.now();
  if (now - mpLastReactionSentAt < 3000) {
    showToast('貼圖冷卻中（請稍候 3 秒）');
    return;
  }
  const spec = MP_REACTIONS.find(r => r.id === reactionId);
  const me = mpMatch.participants.find(p => p.isMe);
  if (!spec || !me) return;
  mpLastReactionSentAt = now;
  me.reaction = { id: spec.id, text: spec.text, ts: now };
  const pop = document.getElementById('mpStickerPopover');
  if (pop) pop.classList.remove('active');
  playSfx('click');
  triggerHaptic(8);
  renderMultiplayerStandings();
  syncMultiplayerProgressNow();
}

function emitBotReaction(bot, reactionId) {
  const spec = MP_REACTIONS.find(r => r.id === reactionId);
  if (!spec || !bot) return;
  bot.reaction = { id: spec.id, text: spec.text, ts: Date.now() };
}

async function beginMultiplayerMatchFromRoom(roomObj) {
  if (mpRematchPollTimer) {
    clearInterval(mpRematchPollTimer);
    mpRematchPollTimer = null;
  }
  const stages = roomObj.stages || parseStagesFromFormatKey(roomObj.formatKey);
  const prizePool = computeStagesPrizePool(stages);
  const activeSlots = (roomObj.slots || []).filter(Boolean);

  const sharedRng = hashStringToSeed(roomObj.matchSeed);
  await ensurePuzzleBanksLoaded(stages.map(st => st.diffKey));
  const puzzles = stages.map(st => buildPuzzleInstance(st.diffKey, sharedRng, { targetStar: st.star }));

  const participants = activeSlots.map(s => {
    const bSpec = s.isBot ? (BOT_DIFFICULTIES[s.botDiff] || BOT_DIFFICULTIES.normal) : null;
    const isMe = !s.isBot && s.playerUUID === saveData.playerUUID;
    return {
      ...s,
      isMe,
      paceFactor: bSpec ? bSpec.paceFactor : 1,
      mistakeRate: bSpec ? bSpec.mistakeRate : 0,
      minStall: bSpec ? bSpec.minStall : 0,
      maxStall: bSpec ? bSpec.maxStall : 0,
      stageIdx: 0,
      stageProgressPct: 0,
      accumulatedRemainingSec: 0,
      finishedAll: false,
      reaction: null,
      botStepTimer: 0,
      botNextStepSec: 2.0,
      botStallSec: 0
    };
  });

  const mmCard = document.getElementById('matchmakingCard');
  if (mmCard) mmCard.style.display = 'none';
  const roomCode = roomObj.roomCode;
  const isHost = Boolean(roomObj.isHost);
  mmRoom = null;

  mpMatch = {
    roomCode,
    isHost,
    formatKey: roomObj.formatKey,
    matchSeed: roomObj.matchSeed,
    initialSlots: activeSlots.map(s => ({ ...s, stageIdx: 0, stageProgressPct: 0, accumulatedRemainingSec: 0, finishedAll: false, reaction: null })),
    stages,
    prizePool,
    puzzles,
    participants,
    hintsRemaining: 2
  };

  renderMpStickerPopoverContent();
  startMultiplayerProgressSync();
  launchMultiplayerStage(0, true);
}

let mpCountdownTimer = null;
let mpCountdownActive = false;

function cancelMultiplayerCountdown() {
  if (mpCountdownTimer) {
    clearTimeout(mpCountdownTimer);
    mpCountdownTimer = null;
  }
  mpCountdownActive = false;
  const ov = document.getElementById('mpCountdownOverlay');
  if (ov) ov.classList.remove('active');
}

function startMultiplayerCountdown(onReady) {
  cancelMultiplayerCountdown();
  const ov = document.getElementById('mpCountdownOverlay');
  const numEl = document.getElementById('mpCountdownNum');
  const subEl = document.getElementById('mpCountdownSub');
  if (!ov || !numEl) {
    if (typeof onReady === 'function') onReady();
    return;
  }

  const reduced = typeof prefersReducedMotion === 'function' && prefersReducedMotion();
  const totalStages = mpMatch ? mpMatch.puzzles.length : 1;
  if (subEl) subEl.textContent = `第 1 / ${totalStages} 題・所有選手同步開賽`;

  mpCountdownActive = true;
  ov.classList.add('active');

  const steps = ['3', '2', '1', 'GO!'];
  const stepMs = reduced ? [550, 550, 550, 250] : [820, 820, 820, 380];
  let idx = 0;

  const showStep = () => {
    if (!mpCountdownActive || !activeGame || activeGame.mode !== 'multiplayer') {
      cancelMultiplayerCountdown();
      return;
    }
    const label = steps[idx];
    numEl.textContent = label;
    numEl.classList.toggle('is-go', label === 'GO!');
    if (!reduced) {
      numEl.classList.remove('pop');
      void numEl.offsetWidth;
      numEl.classList.add('pop');
    } else {
      numEl.classList.remove('pop');
    }

    if (label === 'GO!') {
      if (typeof playSfx === 'function') playSfx('countdownGo');
      if (typeof triggerHaptic === 'function') triggerHaptic([18, 25, 30]);
    } else {
      if (typeof playSfx === 'function') playSfx('tick');
      if (typeof triggerHaptic === 'function') triggerHaptic(14);
    }

    const wait = stepMs[idx];
    idx++;
    if (idx < steps.length) {
      mpCountdownTimer = setTimeout(showStep, wait);
    } else {
      mpCountdownTimer = setTimeout(() => {
        cancelMultiplayerCountdown();
        if (typeof onReady === 'function') onReady();
      }, wait);
    }
  };

  showStep();
}

function startMultiplayerProgressSync() {
  clearInterval(mpSyncTimer);
  mpSyncTimer = setInterval(() => {
    syncMultiplayerProgressNow();
  }, 2500);
}

async function syncMultiplayerProgressNow() {
  if (!mpMatch || !getGasUrl()) return;
  const me = mpMatch.participants.find(p => p.isMe);
  if (!me) return;

  const now = Date.now();
  const myReaction = (me.reaction && now - Number(me.reaction.ts || 0) < 4500) ? me.reaction : null;

  const botUpdates = mpMatch.isHost
    ? mpMatch.participants.filter(p => p.isBot).map(b => ({
        id: b.id,
        playerUUID: b.playerUUID,
        stageIdx: b.stageIdx,
        stageProgressPct: b.stageProgressPct,
        accumulatedRemainingSec: b.accumulatedRemainingSec,
        finishedAll: b.finishedAll,
        reaction: (b.reaction && now - Number(b.reaction.ts || 0) < 4500) ? b.reaction : null
      }))
    : null;

  const res = await postToGas({
    action: 'syncRoomProgress',
    roomCode: mpMatch.roomCode,
    playerUUID: saveData.playerUUID,
    isHost: mpMatch.isHost,
    myState: {
      stageIdx: me.stageIdx,
      stageProgressPct: me.stageProgressPct,
      accumulatedRemainingSec: me.accumulatedRemainingSec,
      finishedAll: me.finishedAll,
      reaction: myReaction
    },
    botUpdates
  }, true);

  if (res && res.status === 'ok' && res.room && Array.isArray(res.room.slots)) {
    for (const remoteSlot of res.room.slots) {
      if (!remoteSlot) continue;
      const localP = mpMatch.participants.find(p =>
        (p.playerUUID && remoteSlot.playerUUID && p.playerUUID === remoteSlot.playerUUID) ||
        (p.id && remoteSlot.id && p.id === remoteSlot.id)
      );
      if (!localP || localP.isMe) continue;
      if (localP.isBot && mpMatch.isHost) continue;
      localP.stageIdx = Number(remoteSlot.stageIdx) || 0;
      localP.stageProgressPct = Number(remoteSlot.stageProgressPct) || 0;
      localP.accumulatedRemainingSec = Number(remoteSlot.accumulatedRemainingSec) || 0;
      localP.finishedAll = Boolean(remoteSlot.finishedAll);
      if (remoteSlot.reaction && remoteSlot.reaction.ts) {
        localP.reaction = remoteSlot.reaction;
      }
    }
    renderMultiplayerStandings();
    checkMultiplayerAllFinished();
  }
}

function launchMultiplayerStage(stageIdx, withCountdown = false) {
  const me = mpMatch.participants.find(p => p.isMe);
  me.stageIdx = stageIdx;
  me.stageProgressPct = 0;

  const pz = mpMatch.puzzles[stageIdx];
  const cfg = DIFFICULTY_CONFIG[pz.diffKey];
  const totalStages = mpMatch.puzzles.length;

  initGameSession({
    mode: 'multiplayer',
    diffKey: pz.diffKey,
    title: `[房${mpMatch.roomCode}・${stageIdx + 1}/${totalStages}] ${cfg.name} ${pz.rows}×${pz.cols}`,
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
    baseRewardCoins: pz.baseRewardCoins,
    coinMultiplier: pz.coinMultiplier,
    totalSolEdges: pz.totalSolEdges
  });

  if (withCountdown && activeGame && activeGame.mode === 'multiplayer') {
    activeGame.isPaused = true;
    startMultiplayerCountdown(() => {
      if (activeGame && activeGame.mode === 'multiplayer') {
        activeGame.isPaused = false;
        scheduleDrawBoard();
      }
    });
  }
}

function stepBotsSimulation() {
  if (!mpMatch) return;
  if (!mpMatch.isHost && getGasUrl()) return;

  const totalStages = mpMatch.puzzles.length;
  for (const bot of mpMatch.participants) {
    if (!bot.isBot || bot.finishedAll) continue;
    const pz = mpMatch.puzzles[bot.stageIdx];

    if (bot.botStallSec > 0) {
      bot.botStallSec--;
      continue;
    }

    bot.botStepTimer += 1;
    if (bot.botStepTimer >= bot.botNextStepSec) {
      bot.botStepTimer = 0;
      const baseStepDelay = { beginner: 2.5, normal: 4.6, hard: 7.8, master: 11.5 }[pz.diffKey] || 4.2;
      bot.botNextStepSec = Math.max(1.2, baseStepDelay * bot.paceFactor * (0.75 + Math.random() * 0.5));

      if (bot.stageProgressPct > 20 && bot.stageProgressPct < 90 && Math.random() < bot.mistakeRate) {
        bot.stageProgressPct = Math.max(10, bot.stageProgressPct - Math.floor(6 + Math.random() * 8));
        bot.botStallSec = Math.floor(bot.minStall + Math.random() * (bot.maxStall - bot.minStall + 1));
        if (Math.random() < 0.45) emitBotReaction(bot, 'sweat');
        continue;
      }

      const stepGain = Math.max(4, Math.round(100 / Math.max(8, pz.totalSolEdges * 0.65)));
      bot.stageProgressPct = Math.min(100, bot.stageProgressPct + stepGain);

      if ((bot.stageProgressPct >= 45 && bot.stageProgressPct <= 55) || (bot.stageProgressPct >= 75 && bot.stageProgressPct <= 82)) {
        if (Math.random() < 0.35) {
          bot.botStallSec = Math.floor(bot.minStall + Math.random() * (bot.maxStall - bot.minStall + 1));
        }
      }

      if (bot.stageProgressPct >= 100) {
        const estUsed = Math.round(pz.totalSolEdges * baseStepDelay * bot.paceFactor);
        const rem = Math.max(15, pz.finalTimeSec - estUsed);
        bot.accumulatedRemainingSec += rem;

        if (bot.stageIdx + 1 < totalStages) {
          bot.stageIdx++;
          bot.stageProgressPct = 0;
          if (Math.random() < 0.5) emitBotReaction(bot, Math.random() < 0.5 ? 'fire' : 'rush');
        } else {
          bot.finishedAll = true;
          emitBotReaction(bot, 'gg');
        }
      }
    }
  }

  renderMultiplayerStandings();
  checkMultiplayerAllFinished();
}

function updateMyMultiplayerProgress() {
  if (!mpMatch || !activeGame || activeGame.mode !== 'multiplayer') return;
  const me = mpMatch.participants.find(p => p.isMe);
  const { rows, cols, playerH, playerV, solutionH, solutionV, totalSolEdges } = activeGame;
  let correctSolid = 0;
  let wrongSolid = 0;

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (playerH[r][c] === 1) {
        if (solutionH[r][c] === 1) correctSolid++;
        else wrongSolid++;
      }
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (playerV[r][c] === 1) {
        if (solutionV[r][c] === 1) correctSolid++;
        else wrongSolid++;
      }
    }
  }

  const net = Math.max(0, correctSolid - wrongSolid);
  me.stageProgressPct = Math.min(99, Math.round((net / Math.max(1, totalSolEdges)) * 100));
  renderMultiplayerStandings();
}

function renderMultiplayerStandings() {
  const bar = document.getElementById('mpStandingsBar');
  if (!mpMatch) {
    bar.classList.remove('active');
    return;
  }
  bar.classList.add('active');
  const count = mpMatch.participants.length;
  bar.style.gridTemplateColumns = window.innerWidth <= 520
    ? 'repeat(2, 1fr)'
    : `repeat(${Math.min(3, count)}, 1fr)`;
  const totalStages = mpMatch.puzzles.length;
  const now = Date.now();

  const sorted = [...mpMatch.participants].sort((a, b) => {
    if (a.finishedAll !== b.finishedAll) return a.finishedAll ? -1 : 1;
    if (a.stageIdx !== b.stageIdx) return b.stageIdx - a.stageIdx;
    if (a.stageProgressPct !== b.stageProgressPct) return b.stageProgressPct - a.stageProgressPct;
    return b.accumulatedRemainingSec - a.accumulatedRemainingSec;
  });

  bar.innerHTML = sorted.map((p, idx) => {
    const stageText = p.finishedAll ? '已完賽' : `第${p.stageIdx + 1}/${totalStages}題`;
    const pct = p.finishedAll ? 100 : p.stageProgressPct;
    const bubbleHtml = (p.reaction && now - Number(p.reaction.ts || 0) < 4200)
      ? `<span class="mp-reaction-bubble">${escapeHtml(p.reaction.text)}</span>`
      : '';
    return `
      <div class="mp-racer ${p.isMe ? 'is-me' : ''} ${p.finishedAll ? 'finished' : ''}">
        ${bubbleHtml}
        <div class="mp-racer-top">
          <span class="mp-racer-name">#${idx + 1} ${escapeHtml(p.name)}</span>
          <span style="color:var(--primary); flex-shrink:0;">${stageText}</span>
        </div>
        <div class="mp-bar-track">
          <div class="mp-bar-fill" style="width:${pct}%;"></div>
        </div>
      </div>
    `;
  }).join('');
}

function useMultiplayerEmergencyHint() {
  if (!mpMatch || !activeGame || activeGame.mode !== 'multiplayer' || activeGame.isPaused || mpCountdownActive) return;
  if (mpMatch.hintsRemaining <= 0) {
    showToast('本場緊急提示次數（2 次）已用盡！');
    return;
  }
  if (activeGame.timeLeftSec <= 30) {
    showToast('剩餘時間不足 30 秒，無法兌換緊急提示！');
    return;
  }

  const { rows, cols, playerH, playerV, solutionH, solutionV } = activeGame;
  const candidates = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (solutionH[r][c] === 1 && playerH[r][c] === 0) candidates.push({ type: 'h', r, c });
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (solutionV[r][c] === 1 && playerV[r][c] === 0) candidates.push({ type: 'v', r, c });
    }
  }
  if (candidates.length === 0) {
    showToast('目前沒有尚未標註的空白確定邊可揭示！');
    return;
  }

  pushUndoSnapshot();
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  setEdgeValue(pick, 1);
  setEdgeLocked(pick, 'reveal');

  mpMatch.hintsRemaining--;
  activeGame.timeLeftSec = Math.max(0, activeGame.timeLeftSec - 30);
  document.getElementById('btnMpHint').innerHTML = `${uiIcon('alert', 14)} 提示(${mpMatch.hintsRemaining})`;
  updateTimerUI();
  updateMyMultiplayerProgress();
  drawBoard();
  showToast('已揭示並鎖定 1 條確定邊（扣除剩餘時間 30 秒）');
}

function skipMultiplayerStage() {
  if (!mpMatch || !activeGame || activeGame.mode !== 'multiplayer' || activeGame.isPaused || mpCountdownActive) return;
  showToast('已放棄此題（本題剩餘秒數記為 0）');
  advanceMultiplayerPlayerStage(0);
}

function advanceMultiplayerPlayerStage(earnedRemainingSec) {
  const me = mpMatch.participants.find(p => p.isMe);
  me.accumulatedRemainingSec += earnedRemainingSec;
  const nextStage = me.stageIdx + 1;

  if (nextStage < mpMatch.puzzles.length) {
    showToast(`本題剩餘 ${formatSeconds(earnedRemainingSec)}！進入第 ${nextStage + 1}/${mpMatch.puzzles.length} 題`);
    syncMultiplayerProgressNow();
    launchMultiplayerStage(nextStage);
  } else {
    me.finishedAll = true;
    me.stageProgressPct = 100;
    renderMultiplayerStandings();
    syncMultiplayerProgressNow();

    const otherHumansPlaying = mpMatch.participants.some(p => !p.isBot && !p.isMe && !p.finishedAll);
    const ffBtn = document.getElementById('btnFastForwardBots');
    ffBtn.style.display = otherHumansPlaying ? 'none' : 'inline-block';

    document.getElementById('mpWaitSummary').textContent = otherHumansPlaying
      ? `您的累計剩餘時間為 ${formatSeconds(me.accumulatedRemainingSec)}，正在等待房間內其他線上玩家完賽...`
      : `您的累計剩餘時間為 ${formatSeconds(me.accumulatedRemainingSec)}，正在等待陪玩 AI 完賽...`;
    document.getElementById('mpWaitingShield').classList.add('active');
    checkMultiplayerAllFinished();
  }
}

function fastForwardBotsFinish() {
  if (!mpMatch) return;
  const otherHumansPlaying = mpMatch.participants.some(p => !p.isBot && !p.isMe && !p.finishedAll);
  if (otherHumansPlaying) {
    showToast('尚有其他線上玩家正在解題中，請稍候！');
    return;
  }

  const totalStages = mpMatch.puzzles.length;
  for (const bot of mpMatch.participants) {
    if (!bot.isBot || bot.finishedAll) continue;
    while (bot.stageIdx < totalStages) {
      const pz = mpMatch.puzzles[bot.stageIdx];
      const baseStepDelay = { beginner: 2.5, normal: 4.6, hard: 7.8, master: 11.5 }[pz.diffKey] || 4.2;
      const estUsed = Math.round(pz.totalSolEdges * baseStepDelay * bot.paceFactor);
      const rem = Math.max(15, pz.finalTimeSec - estUsed);
      bot.accumulatedRemainingSec += rem;
      bot.stageIdx++;
    }
    bot.finishedAll = true;
    bot.stageProgressPct = 100;
    emitBotReaction(bot, 'gg');
  }
  renderMultiplayerStandings();
  checkMultiplayerAllFinished();
}

function checkMultiplayerAllFinished() {
  if (!mpMatch) return;
  if (mpMatch.participants.every(p => p.finishedAll)) {
    finalizeMultiplayerMatch();
  }
}

async function requestMultiplayerRematch() {
  const modal = document.getElementById('resultModal');
  if (modal) modal.classList.remove('active');
  if (!lastMpRoomConfig) {
    exitToLobby('multiplayer');
    return;
  }
  const newSeed = `REMATCH_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const cfg = lastMpRoomConfig;

  if (!getGasUrl()) {
    await beginMultiplayerMatchFromRoom({
      roomCode: cfg.roomCode,
      isHost: true,
      formatKey: cfg.formatKey,
      matchSeed: newSeed,
      stages: cfg.stages,
      slots: cfg.slots
    });
    showToast('已開始新一局 AI 再戰');
    return;
  }

  if (cfg.isHost) {
    const res = await postToGas({
      action: 'rematchRoom',
      roomCode: cfg.roomCode,
      playerUUID: saveData.playerUUID,
      newSeed
    }, false);
    if (res && res.status === 'ok' && res.room) {
      await beginMultiplayerMatchFromRoom({
        ...res.room,
        isHost: true,
        stages: cfg.stages,
        slots: normalizeSixSlots(res.room.slots)
      });
      showToast('已同房重開再戰');
      return;
    }
    // Graceful fallback when running against v1 GAS
    const fallbackCode = String(Math.floor(10000 + Math.random() * 90000));
    const fallbackSlots = normalizeSixSlots(cfg.slots);
    const createRes = await postToGas({
      action: 'createRoom',
      roomCode: fallbackCode,
      hostUUID: saveData.playerUUID,
      hostName: saveData.nickname || '房主',
      formatKey: cfg.formatKey,
      matchSeed: newSeed,
      stages: cfg.stages,
      slots: fallbackSlots
    }, false);
    if (createRes && createRes.status === 'ok') {
      await postToGas({
        action: 'startRoomMatch',
        roomCode: fallbackCode,
        hostUUID: saveData.playerUUID,
        slots: fallbackSlots
      }, true);
    }
    showToast('已建立新房間供再戰');
    await beginMultiplayerMatchFromRoom({
      roomCode: fallbackCode,
      isHost: true,
      formatKey: cfg.formatKey,
      matchSeed: newSeed,
      stages: cfg.stages,
      slots: fallbackSlots
    });
    return;
  }

  // Guest polls for host rematch
  showToast('已送出再戰意願，等待房主開局...');
  let tries = 0;
  clearInterval(mpRematchPollTimer);
  mpRematchPollTimer = setInterval(async () => {
    tries++;
    if (tries > 15) {
      clearInterval(mpRematchPollTimer);
      mpRematchPollTimer = null;
      showToast('等待房主再戰逾時，返回對戰大廳');
      exitToLobby('multiplayer');
      return;
    }
    try {
      const res = await fetchRoomFromGas(cfg.roomCode);
      if (res && res.status === 'ok' && res.room && res.room.status === 'playing' && res.room.matchSeed && res.room.matchSeed !== cfg.matchSeed) {
        clearInterval(mpRematchPollTimer);
        mpRematchPollTimer = null;
        await beginMultiplayerMatchFromRoom({
          ...res.room,
          isHost: false,
          stages: res.room.stages || cfg.stages,
          slots: normalizeSixSlots(res.room.slots)
        });
      }
    } catch (_) {}
  }, 2000);
}

function finalizeMultiplayerMatch() {
  clearInterval(timerInterval);
  clearInterval(mpSyncTimer);
  document.getElementById('mpWaitingShield').classList.remove('active');
  const stickerWrap = document.getElementById('mpStickerWrap');
  if (stickerWrap) stickerWrap.style.display = 'none';
  const stickerPop = document.getElementById('mpStickerPopover');
  if (stickerPop) stickerPop.classList.remove('active');

  if (mpMatch && getGasUrl()) {
    const me = mpMatch.participants.find(p => p.isMe);
    const botUpdates = mpMatch.isHost
      ? mpMatch.participants.filter(p => p.isBot).map(b => ({
          id: b.id,
          playerUUID: b.playerUUID,
          stageIdx: b.stageIdx,
          stageProgressPct: b.stageProgressPct,
          accumulatedRemainingSec: b.accumulatedRemainingSec,
          finishedAll: b.finishedAll
        }))
      : null;
    if (me) {
      postToGas({
        action: 'syncRoomProgress',
        roomCode: mpMatch.roomCode,
        playerUUID: saveData.playerUUID,
        isHost: mpMatch.isHost,
        myState: {
          stageIdx: me.stageIdx,
          stageProgressPct: me.stageProgressPct,
          accumulatedRemainingSec: me.accumulatedRemainingSec,
          finishedAll: me.finishedAll
        },
        botUpdates
      }, true);
    }
  }

  const pool = mpMatch.prizePool;
  const shares = [0.5, 0.25, 0.15, 0.1, 0, 0];
  const ranked = [...mpMatch.participants].sort((a, b) => b.accumulatedRemainingSec - a.accumulatedRemainingSec);

  const myRank = ranked.findIndex(p => p.isMe) + 1;
  const myPrize = Math.round(pool * (shares[myRank - 1] || 0));
  const stageCount = mpMatch.puzzles.length;
  const roomCode = mpMatch.roomCode;

  lastMpRoomConfig = {
    roomCode: mpMatch.roomCode,
    isHost: mpMatch.isHost,
    stages: mpMatch.stages,
    formatKey: mpMatch.formatKey,
    matchSeed: mpMatch.matchSeed,
    slots: mpMatch.initialSlots || mpMatch.participants.map(p => ({ ...p }))
  };

  saveData.coins += myPrize;
  addPlayerXp(myRank === 1 ? 65 : 35);
  persistSave();

  if (typeof recordProgressionEvent === 'function') {
    recordProgressionEvent('mp_finish', { rank: myRank, playerCount: ranked.length });
  }

  lastSharePayload = {
    type: 'multiplayer',
    roomCode,
    stageCount,
    myRank,
    myPrize,
    prizePool: pool,
    ranked: ranked.slice(0, 3).map((p, i) => ({
      rank: i + 1,
      name: p.name,
      isMe: p.isMe,
      remainingSec: p.accumulatedRemainingSec
    })),
    streak: Number(saveData.dailyTournament?.streak || 0),
    bestStreak: Number(saveData.dailyTournament?.bestStreak || 0)
  };

  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣'];
  const rowsHtml = ranked.map((p, idx) => {
    const prize = Math.round(pool * (shares[idx] || 0));
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:4px 0; ${p.isMe ? 'color:var(--primary); font-weight:800;' : ''}">
        <span>${medals[idx] || `#${idx + 1}`} ${escapeHtml(p.name)} ${p.isMe ? '(你)' : ''}</span>
        <span class="tabular-num">剩 <strong>${formatSeconds(p.accumulatedRemainingSec)}</strong> (+${formatCompactNumber(prize)} ${COIN_SVG})</span>
      </div>
    `;
  }).join('');

  if (typeof renderResultModalKpi === 'function') {
    renderResultModalKpi({
      icon: myRank === 1 ? 'crown' : 'medal',
      title: `自訂 ${stageCount} 題賽・第 ${myRank} 名`,
      subtitle: myPrize > 0
        ? `獲得獎金池分紅 +${formatCompactNumber(myPrize)} 金幣`
        : '再接再厲，下場衝擊前四名獎金池',
      kpis: [
        { label: '本局名次', value: `#${myRank}`, tone: 'primary' },
        { label: '總獎金池', value: formatCompactNumber(pool) },
        { label: '獲得獎金', value: `+${formatCompactNumber(myPrize)}`, tone: 'accent' }
      ],
      xpEarned: myRank === 1 ? 65 : 35,
      detailsHtml: rowsHtml,
      showShare: true,
      primaryText: '一鍵再戰',
      onPrimary: requestMultiplayerRematch,
      secondaryText: '對戰大廳',
      onSecondary: () => {
        document.getElementById('resultModal').classList.remove('active');
        exitToLobby('multiplayer');
      }
    });
  }

  mpMatch = null;
  document.getElementById('mpStandingsBar').classList.remove('active');
  document.getElementById('resultModal').classList.add('active');
}
