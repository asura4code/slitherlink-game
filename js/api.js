/**
 * ============================================================================
 * 0. INJECTED CONFIG ACCESSORS, UNIFIED GOLD COIN SVG & ANTI-ZOOM GUARD
 * ============================================================================
 */
function getGasConfig() {
  const cfg = (typeof window !== 'undefined' && window.SLITHERLINK_CONFIG) || {};
  return {
    url: String(cfg.GAS_WEB_APP_URL || '').trim(),
    token: String(cfg.GAS_API_TOKEN || '').trim()
  };
}

function getGasToken() {
  return getGasConfig().token;
}

const COIN_SVG = `<svg class="coin-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#f59e0b" stroke="#fcd34d" stroke-width="1.5"/><circle cx="12" cy="12" r="7.8" fill="#fbbf24" stroke="#fef08a" stroke-width="0.9"/><path d="M12 6.5v11M9.5 9.2c0-1.1 1.1-1.9 2.5-1.9s2.5.8 2.5 1.9c0 1.2-1.2 1.6-2.5 2s-2.5.8-2.5 2c0 1.1 1.1 1.9 2.5 1.9s2.5-.8 2.5-1.9" fill="none" stroke="#92400e" stroke-width="1.8" stroke-linecap="round"/></svg>`;

document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });

/**
 * ============================================================================
 * 1. DATA & PERSISTENCE (localStorage)
 * ============================================================================
 */
const STORAGE_KEY = 'slitherlink_tactical_save_v1';

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

const DEFAULT_SAVE = {
  playerUUID: generateUUID(),
  nickname: '',
  coins: 150,
  xp: 0,
  soundEnabled: true,
  blitzBestCleared: 0,
  blitzBestByDiff: {
    beginner: 0,
    normal: 0,
    hard: 0,
    master: 0
  },
  analyticsLocal: {},
  tutorialCompleted: [],
  dailyTournament: {
    completedDate: '',
    lastScoreSec: 0,
    lastElapsedSec: null,
    streak: 0,
    bestStreak: 0
  },
  unlocks: {
    difficulties: ['beginner'],
    features: {
      draftCheckpoint: false
    },
    themes: ['default_light'],
    activeTheme: 'default_light'
  },
  inventory: {
    revealEdge: 2,
    markThreeX: 2,
    logicRadar: 1,
    boardCheckup: 1,
    timeCapsule: 1
  },
  stats: {
    beginner: { cleared: 0, totalRemainingSec: 0, bestRemainingSec: 0, totalElapsedSec: 0, bestElapsedSec: 0 },
    normal: { cleared: 0, totalRemainingSec: 0, bestRemainingSec: 0, totalElapsedSec: 0, bestElapsedSec: 0 },
    hard: { cleared: 0, totalRemainingSec: 0, bestRemainingSec: 0, totalElapsedSec: 0, bestElapsedSec: 0 },
    master: { cleared: 0, totalRemainingSec: 0, bestRemainingSec: 0, totalElapsedSec: 0, bestElapsedSec: 0 }
  }
};

let saveData = loadSave();

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    const migratedThemes = Array.isArray(parsed.unlocks?.themes)
      ? Array.from(new Set(parsed.unlocks.themes.map(t => (t === 'parchment_classic' ? 'pink_bubble' : t))))
      : [...DEFAULT_SAVE.unlocks.themes];
    const migratedActiveTheme = parsed.unlocks?.activeTheme === 'parchment_classic'
      ? 'pink_bubble'
      : (parsed.unlocks?.activeTheme || DEFAULT_SAVE.unlocks.activeTheme);

    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      dailyTournament: { ...DEFAULT_SAVE.dailyTournament, ...(parsed.dailyTournament || {}) },
      unlocks: {
        ...DEFAULT_SAVE.unlocks,
        ...(parsed.unlocks || {}),
        themes: migratedThemes,
        activeTheme: migratedActiveTheme,
        features: { ...DEFAULT_SAVE.unlocks.features, ...(parsed.unlocks?.features || {}) }
      },
      blitzBestByDiff: {
        beginner: Number(parsed.blitzBestByDiff?.beginner ?? parsed.blitzBestCleared ?? 0) || 0,
        normal: Number(parsed.blitzBestByDiff?.normal ?? 0) || 0,
        hard: Number(parsed.blitzBestByDiff?.hard ?? 0) || 0,
        master: Number(parsed.blitzBestByDiff?.master ?? 0) || 0
      },
      inventory: { ...DEFAULT_SAVE.inventory, ...(parsed.inventory || {}) },
      stats: {
        beginner: { ...DEFAULT_SAVE.stats.beginner, ...(parsed.stats?.beginner || {}) },
        normal: { ...DEFAULT_SAVE.stats.normal, ...(parsed.stats?.normal || {}) },
        hard: { ...DEFAULT_SAVE.stats.hard, ...(parsed.stats?.hard || {}) },
        master: { ...DEFAULT_SAVE.stats.master, ...(parsed.stats?.master || {}) }
      }
    };
  } catch (e) {
    return structuredClone(DEFAULT_SAVE);
  }
}

function persistSave() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  updateHeaderUI();
  updateBagButtonUI();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCompactNumber(num) {
  const n = Number(num) || 0;
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1000000) {
    const val = Math.floor((abs / 1000000) * 10 + 1e-9) / 10;
    return `${sign}${val}M`;
  }
  if (abs >= 1000) {
    const val = Math.floor((abs / 1000) * 10 + 1e-9) / 10;
    return `${sign}${val}K`;
  }
  return `${sign}${Math.floor(abs)}`;
}


function getGasUrl() {
  const { url } = getGasConfig();
  if (!url || !url.startsWith('https://script.google.com/')) {
    return '';
  }
  return url;
}

function updateCloudBadgeUI(state = 'offline') {
  const dot = document.getElementById('uiCloudDot');
  const btn = document.getElementById('btnCloudStatus');
  if (!dot || !btn) return;

  dot.classList.remove('online', 'offline', 'syncing');
  dot.classList.add(state);

  if (state === 'online') {
    btn.title = '雲端連線正常（點擊重新同步）';
  } else if (state === 'syncing') {
    btn.title = '正在與雲端同步資料...';
  } else {
    btn.title = '雲端未連線或連線異常（點擊重試）';
  }
}

/**
 * ============================================================================
 * 2. GOOGLE APPS SCRIPT CLOUD SYNC & DAILY TOURNAMENT ENGINE
 * ============================================================================
 */
let cloudCache = {
  weekKey: '',
  globalScores: [],
  weeklyScores: [],
  dailyScores: [],
  blitzScores: []
};
let selectedLbDiff = 'beginner';
let selectedLbType = 'weekly';

function getTaiwanDateKey() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const y = parts.find(p => p.type === 'year').value;
  const m = parts.find(p => p.type === 'month').value;
  const d = parts.find(p => p.type === 'day').value;
  return `${y}-${m}-${d}`;
}

function hashStringToSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function getTaiwanDateKeyOffset(offsetDays = 0) {
  const target = new Date(Date.now() + offsetDays * 86400000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(target);
  const y = parts.find(p => p.type === 'year').value;
  const m = parts.find(p => p.type === 'month').value;
  const d = parts.find(p => p.type === 'day').value;
  return `${y}-${m}-${d}`;
}

function getMidnightCountdownText() {
  const nowParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Taipei',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(new Date());
  const hh = Number(nowParts.find(p => p.type === 'hour').value) || 0;
  const mm = Number(nowParts.find(p => p.type === 'minute').value) || 0;
  const ss = Number(nowParts.find(p => p.type === 'second').value) || 0;
  const left = Math.max(0, 86400 - (hh * 3600 + mm * 60 + ss));
  const h = String(Math.floor(left / 3600)).padStart(2, '0');
  const m = String(Math.floor((left % 3600) / 60)).padStart(2, '0');
  const s = String(left % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

async function postToGas(payload, silentLed = false) {
  const url = getGasUrl();
  if (!url) {
    if (!silentLed) updateCloudBadgeUI('offline');
    return null;
  }
  if (!silentLed) updateCloudBadgeUI('syncing');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, token: getGasToken() })
    });
    const data = await res.json();
    if (data && data.status === 'ok') {
      updateCloudBadgeUI('online');
    } else if (!silentLed) {
      updateCloudBadgeUI('offline');
    }
    return data;
  } catch (err) {
    console.warn('GAS POST Error:', err);
    if (!silentLed) updateCloudBadgeUI('offline');
    return null;
  }
}

async function fetchRoomFromGas(roomCode) {
  const url = getGasUrl();
  if (!url) return null;
  const reqUrl = `${url}?action=getRoom&roomCode=${encodeURIComponent(roomCode)}&token=${encodeURIComponent(getGasToken())}`;
  const res = await fetch(reqUrl);
  return res.json();
}

async function syncCloudLeaderboards(showNotify = false) {
  const url = getGasUrl();
  const dateKey = getTaiwanDateKey();
  if (!url) {
    updateCloudBadgeUI('offline');
    renderCloudLeaderboardTable();
    renderDailyTournamentView();
    if (showNotify) showToast('尚未注入雲端連線參數，請確認 GitHub Actions 部署狀態');
    return;
  }

  updateCloudBadgeUI('syncing');
  try {
    const reqUrl = `${url}?action=getAll&dateKey=${encodeURIComponent(dateKey)}&token=${encodeURIComponent(getGasToken())}`;
    const res = await fetch(reqUrl);
    const data = await res.json();
    if (data && data.status === 'ok') {
      cloudCache.weekKey = data.weekKey || '';
      cloudCache.globalScores = data.globalScores || [];
      cloudCache.weeklyScores = data.weeklyScores || [];
      cloudCache.dailyScores = data.dailyScores || [];
      cloudCache.blitzScores = data.blitzScores || [];
      updateCloudBadgeUI('online');
      renderCloudLeaderboardTable();
      renderDailyTournamentView();
      if (showNotify) showToast('✅ 已同步最新全服榜單！');
    } else {
      throw new Error(data?.status || 'Invalid response');
    }
  } catch (err) {
    console.warn('GAS GET Error:', err);
    updateCloudBadgeUI('offline');
    renderCloudLeaderboardTable();
    renderDailyTournamentView();
    if (showNotify) showToast('⚠️ 雲端榜單連線異常，請稍後再試');
  }
}

const MIN_ELAPSED_SEC_BY_DIFF = {
  beginner: 5,
  normal: 12,
  hard: 25,
  master: 45
};

async function uploadBlitzStatToCloud(diffKey, bestCleared) {
  if (!getGasUrl() || bestCleared <= 0) return;
  await postToGas({
    action: 'submitBlitzScore',
    playerUUID: saveData.playerUUID,
    nickname: saveData.nickname || '圍籬挑戰者',
    difficulty: diffKey,
    bestCleared: Number(bestCleared) || 0
  }, true);
}

async function uploadSoloStatToCloud(diffKey, runElapsedSec = null) {
  if (typeof runElapsedSec === 'number' && runElapsedSec < (MIN_ELAPSED_SEC_BY_DIFF[diffKey] || 5)) {
    showToast('⚠️ 偵測到異常過關速度，本局不予計入雲端排行榜');
    return;
  }
  const st = saveData.stats[diffKey];
  const cfg = DIFFICULTY_CONFIG[diffKey];
  const avgSec = st.cleared > 0 ? Number((st.totalRemainingSec / st.cleared).toFixed(1)) : 0;
  const avgElapsedSec = st.cleared > 0
    ? (st.totalElapsedSec > 0
      ? Number((st.totalElapsedSec / st.cleared).toFixed(1))
      : Math.max(0, Number((cfg.baseTimeSec - avgSec).toFixed(1))))
    : 0;
  const bestElapsedSec = st.cleared > 0
    ? (st.bestElapsedSec > 0 ? st.bestElapsedSec : Math.max(0, cfg.baseTimeSec - st.bestRemainingSec))
    : 0;
  await postToGas({
    action: 'submitSoloScore',
    playerUUID: saveData.playerUUID,
    nickname: saveData.nickname || '圍籬挑戰者',
    difficulty: diffKey,
    cleared: st.cleared,
    totalRemainingSec: st.totalRemainingSec,
    avgRemainingSec: avgSec,
    bestRemainingSec: st.bestRemainingSec,
    totalElapsedSec: st.totalElapsedSec || 0,
    avgElapsedSec,
    bestElapsedSec,
    runElapsedSec: typeof runElapsedSec === 'number' ? Math.round(runElapsedSec) : null
  });
}

// Lightweight Funnel Analytics
function trackEvent(eventName, meta = {}) {
  try {
    if (!saveData.analyticsLocal) saveData.analyticsLocal = {};
    saveData.analyticsLocal[eventName] = (saveData.analyticsLocal[eventName] || 0) + 1;
    if (getGasUrl()) {
      postToGas({
        action: 'logEvent',
        playerUUID: saveData.playerUUID,
        eventName,
        meta
      }, true).catch(() => {});
    }
  } catch (_) {}
}
