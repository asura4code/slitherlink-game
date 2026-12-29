/**
 * Progression, Daily Quests, Weekly Puzzle Pass, Streak Freeze,
 * Achievements Wall & Cosmetics System (Phase 4)
 */

const QUEST_TEMPLATES = [
  { id: 'clear_any_2', title: '雙局熱身', desc: '完成任意 2 題（單機 / 每日 / 閃電 / 爬塔）', target: 2, coins: 120, passPts: 35, icon: 'check-circle' },
  { id: 'daily_1', title: '每日一題打卡', desc: '通過今日每日挑戰任意 1 題', target: 1, coins: 150, passPts: 40, icon: 'calendar' },
  { id: 'combo_6', title: '音律連擊', desc: '單局達成 6× 以上連擊', target: 1, coins: 100, passPts: 30, icon: 'zap' },
  { id: 'blitz_3', title: '極速三連破', desc: '閃電戰單局連破 3 題以上', target: 1, coins: 150, passPts: 40, icon: 'bolt' },
  { id: 'tower_3', title: '爬塔探險家', desc: '無盡爬塔累計通過 3 層', target: 3, coins: 180, passPts: 45, icon: 'tower' },
  { id: 'no_item_solo', title: '純粹推理', desc: '不使用輔助道具完成 1 題單機挑戰', target: 1, coins: 120, passPts: 35, icon: 'brain' },
  { id: 'hard_or_master', title: '進階試煉', desc: '完成 1 題普通（7×7）或以上難度盤面', target: 1, coins: 140, passPts: 40, icon: 'target' },
  { id: 'mp_1', title: '好友同樂', desc: '完成 1 場多人或 AI 陪玩對戰', target: 1, coins: 160, passPts: 45, icon: 'swords' }
];

const WEEKLY_PASS_STEP_PTS = 50;
const WEEKLY_PASS_TIERS = [
  { tier: 1, pts: 50, label: '+100 金幣', icon: 'sparkles', reward: { coins: 100 } },
  { tier: 2, pts: 100, label: '確定邊定位 ×1', icon: 'sparkles', reward: { item: 'revealEdge', qty: 1 } },
  { tier: 3, pts: 150, label: '+150 金幣', icon: 'sparkles', reward: { coins: 150 } },
  { tier: 4, pts: 200, label: '連勝保盾 ×1', icon: 'shield-check', reward: { item: 'streakFreeze', qty: 1, fallbackCoins: 150 } },
  { tier: 5, pts: 250, label: '邏輯雷達 ×1 +120幣', icon: 'radar', reward: { item: 'logicRadar', qty: 1, coins: 120 } },
  { tier: 6, pts: 300, label: '+200 金幣', icon: 'sparkles', reward: { coins: 200 } },
  { tier: 7, pts: 350, label: '盤面體檢 ×1', icon: 'stethoscope', reward: { item: 'boardCheckup', qty: 1 } },
  { tier: 8, pts: 400, label: '連勝保盾 ×1', icon: 'shield-check', reward: { item: 'streakFreeze', qty: 1, fallbackCoins: 150 } },
  { tier: 9, pts: 450, label: '+300 金幣', icon: 'sparkles', reward: { coins: 300 } },
  { tier: 10, pts: 500, label: '稜鏡皇冠框 +400幣', icon: 'crown', reward: { frame: 'prism_crown', coins: 400 } }
];

const ACHIEVEMENTS_CATALOG = [
  // 入門里程碑
  { id: 'first_loop', category: '入門里程碑', name: '初次閉環', shortLabel: '初閉', desc: '完成 30 秒互動新手引導或首個圍籬迴圈', icon: 'sparkles' },
  { id: 'academy_grad', category: '入門里程碑', name: '學院畢業', shortLabel: '學院', desc: '完成技巧學院全部課程', icon: 'graduation' },
  { id: 'cleared_10', category: '入門里程碑', name: '破關新星', shortLabel: '十題', desc: '單機累計通關 10 題', icon: 'check-circle' },
  { id: 'cleared_50', category: '入門里程碑', name: '邏輯工匠', shortLabel: '五十', desc: '單機累計通關 50 題', icon: 'award' },
  // 每日與連勝
  { id: 'daily_first', category: '每日與連勝', name: '晨間打卡', shortLabel: '日卡', desc: '首次通過今日每日挑戰任 1 題', icon: 'calendar' },
  { id: 'daily_sweep', category: '每日與連勝', name: '三題全制霸', shortLabel: '全破', desc: '單日完成每日挑戰全部 3 題', icon: 'star' },
  { id: 'streak_3', category: '每日與連勝', name: '三日不懈', shortLabel: '連3', desc: '每日連勝達到 3 天', icon: 'flame' },
  { id: 'streak_7', category: '每日與連勝', name: '一週習慣', shortLabel: '連7', desc: '每日連勝達到 7 天', icon: 'flame' },
  { id: 'streak_30', category: '每日與連勝', name: '月度大師', shortLabel: '連30', desc: '每日連勝達到 30 天', icon: 'crown' },
  // 進階技巧
  { id: 'combo_10', category: '進階技巧', name: '音階狂想', shortLabel: '10×', desc: '單局達成 10× 以上連擊', icon: 'zap' },
  { id: 'master_clear', category: '進階技巧', name: '大師破陣', shortLabel: '大師', desc: '通關 1 題大師 12×12 盤面', icon: 'brain' },
  { id: 'no_item_hard', category: '進階技巧', name: '裸推強者', shortLabel: '純推', desc: '無道具通關困難 10×10 或以上盤面', icon: 'target' },
  { id: 'blitz_5', category: '進階技巧', name: '疾風連破', shortLabel: '閃5', desc: '閃電戰單局連破 5 題', icon: 'bolt' },
  { id: 'blitz_10', category: '進階技巧', name: '閃電神手', shortLabel: '閃10', desc: '閃電戰單局連破 10 題', icon: 'bolt' },
  // 爬塔與社交
  { id: 'tower_5', category: '爬塔與社交', name: '爬塔勇士', shortLabel: '塔5', desc: '無盡爬塔單次突破 5 層', icon: 'tower' },
  { id: 'tower_15', category: '爬塔與社交', name: '巔峰守望者', shortLabel: '塔15', desc: '無盡爬塔單次突破 15 層', icon: 'tower' },
  { id: 'mp_win', category: '爬塔與社交', name: '派對冠軍', shortLabel: '奪冠', desc: '在多人或 AI 對戰中奪得第 1 名', icon: 'trophy' },
  { id: 'collector_3', category: '爬塔與社交', name: '風格收藏家', shortLabel: '收藏', desc: '解鎖至少 3 項付費外觀（主題 / 特效 / 頭像 / 外框）', icon: 'palette' }
];

const SHOP_LINE_FX = [
  { key: 'classic', name: '經典俐落', price: 0, tag: '預設', desc: '高對比純淨實線與柔光閉環動畫，清楚不干擾推理。', previewColor: 'var(--board-line)' },
  { key: 'neon_pulse', name: '霓虹脈衝', price: 400, tag: '發光特效', desc: '實線與完成環繞動畫皆帶青藍霓虹脈衝與電流火花，深色主題尤為驚艷。', previewColor: '#00e5ff' },
  { key: 'ink_brush', name: '水墨筆觸', price: 500, tag: '手繪質感', desc: '毛筆揮毫實線搭配墨韻朱砂環繞與飛墨灑金完成動畫，和紙與抹茶主題絕配。', previewColor: '#a8322a' },
  { key: 'stardust', name: '星塵光點', price: 700, tag: '傳說特效', desc: '線段流轉星芒並於完成時綻放金色星塵環繞與四角星軌跡。', previewColor: '#f5b731' }
];

const SHOP_AVATARS = [
  { key: 'fox', name: '靈動新星', icon: 'sparkles', price: 0, bg: 'linear-gradient(135deg, #3b82f6, #1d4ed8)' },
  { key: 'owl', name: '星盤旅者', icon: 'compass', price: 0, bg: 'linear-gradient(135deg, #10b981, #047857)' },
  { key: 'bolt', name: '閃電先鋒', icon: 'bolt', price: 0, bg: 'linear-gradient(135deg, #f59e0b, #d97706)' },
  { key: 'star', name: '夜空之星', icon: 'star', price: 0, bg: 'linear-gradient(135deg, #ec4899, #be185d)' },
  { key: 'crown', name: '王者冠冕', icon: 'crown', price: 250, bg: 'linear-gradient(135deg, #eab308, #b45309)' },
  { key: 'brain', name: '邏輯智核', icon: 'brain', price: 300, bg: 'linear-gradient(135deg, #06b6d4, #0e7490)' },
  { key: 'orbit', name: '軌道學者', icon: 'orbit', price: 350, bg: 'linear-gradient(135deg, #64748b, #334155)' },
  { key: 'diamond', name: '稜鏡鑽石', icon: 'diamond', price: 450, bg: 'linear-gradient(135deg, #fb7185, #9f1239)' }
];

const SHOP_FRAMES = [
  { key: 'none', name: '素雅無框', price: 0, tag: '預設', desc: '簡約無裝飾頭像邊框。', ringColor: 'var(--border-color)' },
  { key: 'gold_ring', name: '鎏金光環', price: 350, tag: '典雅', desc: '雙層溫暖鎏金金屬光圈，榜單辨識度滿分。', ringColor: '#eab308' },
  { key: 'emerald_laurel', name: '翡翠桂冠', price: 450, tag: '榮耀', desc: '生機盎然的翡翠綠榮耀環，象徵穩定推演。', ringColor: '#10b981' },
  { key: 'neon_hex', name: '霓虹青環', price: 500, tag: '賽博', desc: '電競感青藍發光霓虹環，暗色主題超吸睛。', ringColor: '#00d4e6' },
  { key: 'flame_aura', name: '烈焰光暈', price: 650, tag: '限定', desc: '熾熱橘紅火焰脈衝光環，展現連勝氣場。', ringColor: '#f97316' },
  { key: 'prism_crown', name: '稜鏡皇冠', price: 900, tag: '通行證T10', desc: '免費週通行證 Lv.10 獎勵！幻彩雙環尊榮框。', ringColor: '#f5b731' }
];

function getTaiwanWeekKey() {
  const dateKey = getTaiwanDateKey();
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function ensureCosmeticsState() {
  if (!saveData.cosmetics || typeof saveData.cosmetics !== 'object') {
    saveData.cosmetics = structuredClone(DEFAULT_SAVE.cosmetics);
  }
  const c = saveData.cosmetics;
  if (!Array.isArray(c.unlockedLineFx)) c.unlockedLineFx = ['classic'];
  if (!c.unlockedLineFx.includes('classic')) c.unlockedLineFx.unshift('classic');
  if (!Array.isArray(c.unlockedAvatars)) c.unlockedAvatars = ['fox', 'owl', 'bolt', 'star'];
  ['fox', 'owl', 'bolt', 'star'].forEach(k => { if (!c.unlockedAvatars.includes(k)) c.unlockedAvatars.push(k); });
  if (!Array.isArray(c.unlockedFrames)) c.unlockedFrames = ['none'];
  if (!c.unlockedFrames.includes('none')) c.unlockedFrames.unshift('none');
  if (!Array.isArray(c.equippedBadges)) c.equippedBadges = [];
  c.equippedBadges = c.equippedBadges.slice(0, 3);
  return c;
}

function ensureDailyQuests() {
  const dateKey = getTaiwanDateKey();
  if (saveData.quests && saveData.quests.dateKey === dateKey && Array.isArray(saveData.quests.items) && saveData.quests.items.length === 3) {
    return saveData.quests;
  }
  const rng = hashStringToSeed(`DAILY_QUESTS_${dateKey}`);
  const pool = [...QUEST_TEMPLATES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const items = pool.slice(0, 3).map(tpl => ({
    id: tpl.id,
    progress: 0,
    target: tpl.target,
    claimed: false
  }));
  saveData.quests = { dateKey, items };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData)); } catch (_) {}
  return saveData.quests;
}

function ensureWeeklyPass() {
  const weekKey = getTaiwanWeekKey();
  if (saveData.weeklyPass && saveData.weeklyPass.weekKey === weekKey && Array.isArray(saveData.weeklyPass.claimedTiers)) {
    return saveData.weeklyPass;
  }
  saveData.weeklyPass = { weekKey, points: 0, claimedTiers: [] };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData)); } catch (_) {}
  return saveData.weeklyPass;
}

function hasUnclaimedProgressionRewards() {
  const q = ensureDailyQuests();
  const hasQuest = q.items.some(item => !item.claimed && item.progress >= item.target);
  if (hasQuest) return true;
  const wp = ensureWeeklyPass();
  return WEEKLY_PASS_TIERS.some(t => wp.points >= t.pts && !wp.claimedTiers.includes(t.tier));
}

function updateQuestsNavDot() {
  const dot = document.getElementById('questsNavDot');
  if (!dot) return;
  dot.style.display = hasUnclaimedProgressionRewards() ? 'block' : 'none';
}

function getAchievementMeta(id) {
  return ACHIEVEMENTS_CATALOG.find(a => a.id === id) || null;
}

function getFrameStyleMeta(frameKey) {
  return SHOP_FRAMES.find(f => f.key === frameKey) || SHOP_FRAMES[0];
}

function getAvatarMeta(avatarKey) {
  return SHOP_AVATARS.find(a => a.key === avatarKey) || SHOP_AVATARS[0];
}

function renderAvatarHtml(avatarKey, frameKey, fallbackInitial = '玩', size = 'md') {
  const av = getAvatarMeta(avatarKey);
  const fKey = frameKey && frameKey !== 'none' ? frameKey : 'none';
  const px = size === 'sm' ? 14 : (size === 'lg' ? 24 : 18);
  const inner = av && avatarKey
    ? uiIcon(av.icon, px)
    : `<span>${escapeHtml(fallbackInitial || '玩')}</span>`;
  const bgStyle = av && avatarKey ? `background:${av.bg}; color:#fff;` : '';
  return `<div class="avatar-orb size-${size} frame-${escapeHtml(fKey)}" style="${bgStyle}">${inner}</div>`;
}

function unlockAchievement(id) {
  if (!Array.isArray(saveData.achievements)) saveData.achievements = [];
  if (saveData.achievements.includes(id)) return false;
  const meta = getAchievementMeta(id);
  if (!meta) return false;
  saveData.achievements.push(id);
  const cos = ensureCosmeticsState();
  if (cos.equippedBadges.length < 3 && !cos.equippedBadges.includes(id)) {
    cos.equippedBadges.push(id);
  }
  showToast(`解鎖成就徽章：「${meta.name}」`);
  return true;
}

function toggleEquipBadge(id) {
  if (!Array.isArray(saveData.achievements) || !saveData.achievements.includes(id)) {
    showToast('尚未解鎖此成就徽章');
    return;
  }
  const cos = ensureCosmeticsState();
  const idx = cos.equippedBadges.indexOf(id);
  if (idx >= 0) {
    cos.equippedBadges.splice(idx, 1);
    showToast('已卸下展示徽章');
  } else {
    if (cos.equippedBadges.length >= 3) {
      showToast('最多同時展示 3 枚徽章，請先卸下其中 1 枚');
      return;
    }
    cos.equippedBadges.push(id);
    showToast('已釘選至個人檔案與戰績圖卡');
  }
  persistSave();
  if (typeof renderStatsView === 'function') renderStatsView();
}

function countPaidCosmeticsUnlocked() {
  const cos = ensureCosmeticsState();
  const paidThemes = typeof SHOP_THEMES !== 'undefined'
    ? SHOP_THEMES.filter(t => t.price > 0 && (saveData.unlocks?.themes || []).includes(t.key)).length
    : 0;
  const paidFx = SHOP_LINE_FX.filter(x => x.price > 0 && cos.unlockedLineFx.includes(x.key)).length;
  const paidAv = SHOP_AVATARS.filter(x => x.price > 0 && cos.unlockedAvatars.includes(x.key)).length;
  const paidFr = SHOP_FRAMES.filter(x => x.price > 0 && cos.unlockedFrames.includes(x.key)).length;
  return paidThemes + paidFx + paidAv + paidFr;
}

function evaluateAchievements() {
  const totalCleared = Object.values(saveData.stats || {}).reduce((s, st) => s + Number(st?.cleared || 0), 0);
  const doneTutCount = (typeof TUTORIAL_PUZZLES !== 'undefined')
    ? TUTORIAL_PUZZLES.filter(t => (saveData.tutorialCompleted || []).includes(t.id)).length
    : 0;
  const bestStreak = Math.max(Number(saveData.dailyTournament?.streak || 0), Number(saveData.dailyTournament?.bestStreak || 0));
  const bestBlitz = Math.max(0, ...Object.values(saveData.blitzBestByDiff || {}).map(Number));
  const bestTower = Number(saveData.towerBestFloor || 0);

  if (saveData.onboardingDone || totalCleared >= 1) unlockAchievement('first_loop');
  if (typeof TUTORIAL_PUZZLES !== 'undefined' && TUTORIAL_PUZZLES.length > 0 && doneTutCount >= TUTORIAL_PUZZLES.length) unlockAchievement('academy_grad');
  if (totalCleared >= 10) unlockAchievement('cleared_10');
  if (totalCleared >= 50) unlockAchievement('cleared_50');

  if (bestStreak >= 1 || saveData.dailyTournament?.streakDate) unlockAchievement('daily_first');
  if (bestStreak >= 3) unlockAchievement('streak_3');
  if (bestStreak >= 7) unlockAchievement('streak_7');
  if (bestStreak >= 30) unlockAchievement('streak_30');

  if ((saveData.stats?.master?.cleared || 0) >= 1) unlockAchievement('master_clear');
  if (bestBlitz >= 5) unlockAchievement('blitz_5');
  if (bestBlitz >= 10) unlockAchievement('blitz_10');
  if (bestTower >= 5) unlockAchievement('tower_5');
  if (bestTower >= 15) unlockAchievement('tower_15');
  if (countPaidCosmeticsUnlocked() >= 3) unlockAchievement('collector_3');
}

function bumpQuest(qState, questId, amount = 1) {
  const row = qState.items.find(it => it.id === questId);
  if (!row || row.claimed) return;
  row.progress = Math.min(row.target, row.progress + amount);
}

function recordProgressionEvent(type, data = {}) {
  const q = ensureDailyQuests();
  const wp = ensureWeeklyPass();

  if (type === 'first_loop') {
    unlockAchievement('first_loop');
    if (data.firstTime) wp.points += 20;
  } else if (type === 'academy_complete') {
    if (data.firstTime) wp.points += 15;
  } else if (type === 'solo_win') {
    wp.points += 15;
    bumpQuest(q, 'clear_any_2', 1);
    if (data.usedItems === 0) bumpQuest(q, 'no_item_solo', 1);
    if (data.diffKey === 'normal' || data.diffKey === 'hard' || data.diffKey === 'master') {
      bumpQuest(q, 'hard_or_master', 1);
    }
    if ((data.maxCombo || 0) >= 6) bumpQuest(q, 'combo_6', 1);
    if ((data.maxCombo || 0) >= 10) unlockAchievement('combo_10');
    if (data.usedItems === 0 && (data.diffKey === 'hard' || data.diffKey === 'master')) {
      unlockAchievement('no_item_hard');
    }
  } else if (type === 'daily_slot_win') {
    wp.points += 20;
    bumpQuest(q, 'clear_any_2', 1);
    bumpQuest(q, 'daily_1', 1);
    unlockAchievement('daily_first');
    if (data.allCleared) unlockAchievement('daily_sweep');
    if (data.slotKey === 'normal' || data.slotKey === 'hard') bumpQuest(q, 'hard_or_master', 1);
    if ((data.maxCombo || 0) >= 6) bumpQuest(q, 'combo_6', 1);
    if ((data.maxCombo || 0) >= 10) unlockAchievement('combo_10');
  } else if (type === 'blitz_clear') {
    wp.points += 10;
    bumpQuest(q, 'clear_any_2', 1);
    if ((data.cleared || 0) >= 3) bumpQuest(q, 'blitz_3', 1);
    if ((data.maxCombo || 0) >= 6) bumpQuest(q, 'combo_6', 1);
    if ((data.maxCombo || 0) >= 10) unlockAchievement('combo_10');
    if (data.diffKey === 'normal' || data.diffKey === 'hard' || data.diffKey === 'master') {
      bumpQuest(q, 'hard_or_master', 1);
    }
  } else if (type === 'blitz_end') {
    if ((data.cleared || 0) >= 3) bumpQuest(q, 'blitz_3', 1);
    if ((data.cleared || 0) >= 5) unlockAchievement('blitz_5');
    if ((data.cleared || 0) >= 10) unlockAchievement('blitz_10');
  } else if (type === 'tower_floor') {
    wp.points += 15;
    bumpQuest(q, 'clear_any_2', 1);
    bumpQuest(q, 'tower_3', 1);
    if ((data.maxCombo || 0) >= 6) bumpQuest(q, 'combo_6', 1);
    if ((data.maxCombo || 0) >= 10) unlockAchievement('combo_10');
    if ((data.clearedFloors || 0) >= 5) unlockAchievement('tower_5');
    if ((data.clearedFloors || 0) >= 15) unlockAchievement('tower_15');
  } else if (type === 'mp_finish') {
    wp.points += 25;
    bumpQuest(q, 'mp_1', 1);
    if (data.rank === 1) unlockAchievement('mp_win');
  }

  evaluateAchievements();
  persistSave();
  updateQuestsNavDot();
}

function claimDailyQuest(questId) {
  const q = ensureDailyQuests();
  const row = q.items.find(it => it.id === questId);
  const tpl = QUEST_TEMPLATES.find(t => t.id === questId);
  if (!row || !tpl || row.claimed || row.progress < row.target) return;

  row.claimed = true;
  saveData.coins += tpl.coins;
  const wp = ensureWeeklyPass();
  wp.points += tpl.passPts;
  playSfx('win');
  triggerHaptic(14);
  burstConfetti(18);
  showToast(`領取任務獎勵：+${tpl.coins} 金幣、+${tpl.passPts} 通行證點數`);
  persistSave();
  updateQuestsNavDot();
  renderQuestsView();
}

function claimWeeklyPassTier(tierNum) {
  const wp = ensureWeeklyPass();
  const spec = WEEKLY_PASS_TIERS.find(t => t.tier === tierNum);
  if (!spec || wp.points < spec.pts || wp.claimedTiers.includes(tierNum)) return;

  wp.claimedTiers.push(tierNum);
  const rw = spec.reward || {};
  const parts = [];
  if (rw.coins) {
    saveData.coins += rw.coins;
    parts.push(`+${rw.coins} 金幣`);
  }
  if (rw.item) {
    const qty = rw.qty || 1;
    if (rw.item === 'streakFreeze' && (saveData.inventory.streakFreeze || 0) >= 2) {
      const fb = rw.fallbackCoins || 150;
      saveData.coins += fb;
      parts.push(`連勝保盾已滿，改領 +${fb} 金幣`);
    } else {
      saveData.inventory[rw.item] = (saveData.inventory[rw.item] || 0) + qty;
      const meta = (typeof SHOP_ITEMS !== 'undefined') ? SHOP_ITEMS.find(i => i.key === rw.item) : null;
      parts.push(`${meta ? meta.name : rw.item} ×${qty}`);
    }
  }
  if (rw.frame) {
    const cos = ensureCosmeticsState();
    if (!cos.unlockedFrames.includes(rw.frame)) {
      cos.unlockedFrames.push(rw.frame);
      parts.push('限定頭像框「稜鏡皇冠」');
    } else {
      saveData.coins += 300;
      parts.push('已擁有頭像框，改領 +300 金幣');
    }
  }

  playSfx('blitzCombo');
  triggerHaptic(18);
  burstConfetti(28);
  showToast(`通行證 Lv.${tierNum} 獎勵：${parts.join('、')}`);
  evaluateAchievements();
  persistSave();
  updateQuestsNavDot();
  renderQuestsView();
}

function checkAndApplyStreakFreeze() {
  const dt = saveData.dailyTournament;
  if (!dt || Number(dt.streak || 0) <= 0) return;
  const lastDate = dt.streakDate || dt.completedDate || '';
  if (!lastDate) return;
  const yesterdayKey = getTaiwanDateKeyOffset(-1);
  const dayBeforeKey = getTaiwanDateKeyOffset(-2);
  if (!Array.isArray(dt.frozenDates)) dt.frozenDates = [];

  if (lastDate === dayBeforeKey && !dt.frozenDates.includes(yesterdayKey)) {
    const shields = Number(saveData.inventory?.streakFreeze || 0);
    if (shields > 0) {
      saveData.inventory.streakFreeze = shields - 1;
      dt.frozenDates.push(yesterdayKey);
      dt.frozenDates = dt.frozenDates.slice(-14);
      persistSave();
      showToast(`連勝保盾已自動觸發！守護了你的 ${dt.streak} 天連續打卡紀錄`);
    }
  }
}

function renderQuestsView() {
  const container = document.getElementById('questsViewContainer');
  if (!container) return;

  const q = ensureDailyQuests();
  const wp = ensureWeeklyPass();
  const shields = Number(saveData.inventory?.streakFreeze || 0);
  const streak = Number(saveData.dailyTournament?.streak || 0);
  const maxPts = WEEKLY_PASS_TIERS[WEEKLY_PASS_TIERS.length - 1].pts;
  const passPct = Math.min(100, Math.round((wp.points / maxPts) * 100));

  const questsHtml = q.items.map(item => {
    const tpl = QUEST_TEMPLATES.find(t => t.id === item.id);
    if (!tpl) return '';
    const pct = Math.min(100, Math.round((item.progress / Math.max(1, item.target)) * 100));
    const canClaim = !item.claimed && item.progress >= item.target;
    return `
      <div class="quest-card ${item.claimed ? 'claimed' : (canClaim ? 'ready' : '')}">
        <div class="quest-card-top">
          <div class="quest-icon-wrap">${uiIcon(tpl.icon, 18)}</div>
          <div class="quest-info">
            <div class="quest-title">${escapeHtml(tpl.title)}</div>
            <div class="quest-desc">${escapeHtml(tpl.desc)}</div>
          </div>
          <div class="quest-action">
            ${item.claimed
              ? `<span class="quest-done-chip">${uiIcon('check', 13)}已領取</span>`
              : (canClaim
                ? `<button type="button" class="btn-accent btn-sm" onclick="claimDailyQuest('${tpl.id}')">領取</button>`
                : `<span class="pill tabular-num">${item.progress}/${item.target}</span>`)}
          </div>
        </div>
        <div class="quest-progress-bar"><div class="quest-progress-fill" style="width:${pct}%"></div></div>
        <div class="quest-reward-row tabular-num">
          <span>${COIN_SVG} +${tpl.coins} 金幣</span>
          <span>${uiIcon('gift', 12)} +${tpl.passPts} 通行證點數</span>
        </div>
      </div>
    `;
  }).join('');

  const passHtml = WEEKLY_PASS_TIERS.map(t => {
    const unlocked = wp.points >= t.pts;
    const claimed = wp.claimedTiers.includes(t.tier);
    const canClaim = unlocked && !claimed;
    return `
      <div class="pass-tier-card ${claimed ? 'claimed' : (canClaim ? 'ready' : (unlocked ? 'unlocked' : ''))}">
        <div class="pass-tier-lv tabular-num">Lv.${t.tier}</div>
        <div class="pass-tier-icon">${uiIcon(t.icon, 18)}</div>
        <div class="pass-tier-label">${escapeHtml(t.label)}</div>
        <div class="pass-tier-pts tabular-num">${t.pts} pt</div>
        ${claimed
          ? `<span class="pass-claimed-chip">${uiIcon('check', 12)}已領</span>`
          : (canClaim
            ? `<button type="button" class="btn-primary btn-sm" style="width:100%;" onclick="claimWeeklyPassTier(${t.tier})">領取</button>`
            : `<span class="pass-lock-chip">${uiIcon('lock', 11)}未達</span>`)}
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="card freeze-status-card">
      <div class="freeze-status-left">
        <div class="freeze-shield-orb ${shields > 0 ? 'active' : ''}">${uiIcon('shield-check', 22)}</div>
        <div>
          <div style="font-weight:800; font-size:0.95rem;">連勝保盾・持有 ${shields} / 2</div>
          <div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">
            ${streak > 0 ? `目前每日連勝 ${streak} 天，` : ''}漏打卡 1 天時自動消耗 1 面保盾守護紀錄
          </div>
        </div>
      </div>
      <button type="button" class="btn-outline btn-sm" onclick="switchView('shop'); selectShopCategory('items');">
        ${shields >= 2 ? '查看商店' : '補貨保盾'}
      </button>
    </div>

    <div class="card">
      <div class="section-title">
        <span class="section-heading">${uiIcon('target', 17)}<span>今日任務（${q.dateKey}）</span></span>
        <span class="pill tabular-num">倒數 ${getMidnightCountdownText()}</span>
      </div>
      <div class="quests-list">${questsHtml}</div>
    </div>

    <div class="card">
      <div class="section-title">
        <span class="section-heading">${uiIcon('gift', 17)}<span>每週免費謎題通行證</span></span>
        <span class="pill tabular-num">${wp.weekKey}・${wp.points}/${maxPts} pt</span>
      </div>
      <div class="hero-xp-bar" style="margin-bottom:12px;">
        <div class="hero-xp-fill" style="width:${passPct}%"></div>
      </div>
      <div class="pass-track-grid">${passHtml}</div>
    </div>
  `;
}

function buyOrEquipLineFx(key) {
  const item = SHOP_LINE_FX.find(x => x.key === key);
  if (!item) return;
  const cos = ensureCosmeticsState();
  if (!cos.unlockedLineFx.includes(key)) {
    if (saveData.coins < item.price) {
      showToast(`金幣不足（需要 ${item.price} 金幣）`);
      return;
    }
    saveData.coins -= item.price;
    cos.unlockedLineFx.push(key);
    showToast(`已解鎖並套用圍籬特效「${item.name}」`);
    recordProgressionEvent('cosmetic_unlock', { kind: 'lineFx', key });
  } else {
    showToast(`已切換圍籬特效為「${item.name}」`);
  }
  cos.activeLineFx = key;
  persistSave();
  if (typeof renderShopView === 'function') renderShopView();
  if (typeof activeGame !== 'undefined' && activeGame && typeof scheduleDrawBoard === 'function') {
    scheduleDrawBoard();
  }
}

function buyOrEquipAvatar(key) {
  const item = SHOP_AVATARS.find(x => x.key === key);
  if (!item) return;
  const cos = ensureCosmeticsState();
  if (!cos.unlockedAvatars.includes(key)) {
    if (saveData.coins < item.price) {
      showToast(`金幣不足（需要 ${item.price} 金幣）`);
      return;
    }
    saveData.coins -= item.price;
    cos.unlockedAvatars.push(key);
    showToast(`已解鎖並套用頭像「${item.name}」`);
    recordProgressionEvent('cosmetic_unlock', { kind: 'avatar', key });
  } else {
    showToast(`已更換頭像為「${item.name}」`);
  }
  cos.activeAvatar = key;
  persistSave();
  if (typeof renderShopView === 'function') renderShopView();
}

function buyOrEquipFrame(key) {
  const item = SHOP_FRAMES.find(x => x.key === key);
  if (!item) return;
  const cos = ensureCosmeticsState();
  if (!cos.unlockedFrames.includes(key)) {
    if (saveData.coins < item.price) {
      showToast(`金幣不足（需要 ${item.price} 金幣）`);
      return;
    }
    saveData.coins -= item.price;
    cos.unlockedFrames.push(key);
    showToast(`已解鎖並套用頭像框「${item.name}」`);
    recordProgressionEvent('cosmetic_unlock', { kind: 'frame', key });
  } else {
    showToast(`已更換頭像框為「${item.name}」`);
  }
  cos.activeFrame = key;
  persistSave();
  if (typeof renderShopView === 'function') renderShopView();
}
