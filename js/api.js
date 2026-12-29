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

const UI_ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 9.5h18"/>',
  swords: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5"/><path d="M5 14l4 4M7 17l-3 3M3 19l2 2"/>',
  store: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.2V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-7.8"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11"/><path d="M12 14v4M8.5 21h7M9.5 18h5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  'volume-on': '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  'volume-off': '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m21 9-6 6M15 9l6 6"/>',
  cloud: '<path d="M7 18h10.5a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.7 8.4 3.8 3.8 0 0 0 7 18Z"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 1 0-7.07-7.07L11.4 4.5"/><path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 1 0 7.07 7.07l1.4-1.4"/>',
  share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4M12 2v13"/>',
  close: '<path d="m18 6-12 12M6 6l12 12"/>',
  check: '<path d="m20 6-11 11-5-5"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  unlock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 7.6-1.7"/>',
  sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 3v3M20.5 4.5h-3M5 17v3M6.5 18.5h-3"/>',
  flame: '<path d="M12 2.5c.8 3.6-1.4 5.5-2.6 7.4-.9 1.4-1.4 2.7-1.4 4.1a4 4 0 0 0 8 0c0-1.2-.4-2.3-1.2-3.4.3 1.7-.6 2.8-1.6 3.1.2-2.2-.8-4.7-1.2-11.2Z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/>',
  play: '<path d="m7 4.5 12 7.5-12 7.5v-15Z"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H12"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H12"/>',
  pin: '<path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3H7l3-3-1-6Z"/>',
  trash: '<path d="M3.5 6h17"/><path d="M8.5 6V4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v2"/><path d="M6 6l1 14a1.5 1.5 0 0 0 1.5 1.4h7A1.5 1.5 0 0 0 17 20l1-14"/>',
  bag: '<path d="M6 8h12l1 12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  eye: '<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  alert: '<path d="M10.3 3.9 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  skip: '<path d="m5 5 9 7-9 7V5Z"/><path d="M19 5v14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  palette: '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="10" r="1.2" fill="currentColor" stroke="none"/><path d="M12 21a2.5 2.5 0 0 1-2.5-2.5c0-1.2 1-2 2.2-2h2.8a3.5 3.5 0 0 0 3.5-3.5"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.8 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.7 7.5-9.5V6L12 3Z"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-1.5 4L16 12H5"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16.5h5"/>',
  medal: '<circle cx="12" cy="14.5" r="5.5"/><path d="M8.5 3.5 10.8 9M15.5 3.5 13.2 9"/>',
  crown: '<path d="m3.5 17.5-1.5-10 5.5 4 4.5-6 4.5 6 5.5-4-1.5 10H3.5Z"/><path d="M5 20.5h14"/>',
  graduation: '<path d="m2 9.5 10-5 10 5-10 5-10-5Z"/><path d="M6 11.5v4.5c0 1.8 2.7 3 6 3s6-1.2 6-3v-4.5"/>',
  stethoscope: '<path d="M5 4v5a4 4 0 0 0 8 0V4"/><path d="M9 13v2.5a4.5 4.5 0 0 0 9 0V13"/><circle cx="18" cy="11" r="2"/>',
  hourglass: '<path d="M6 3h12M6 21h12"/><path d="M7.5 3v4a4.5 4.5 0 0 0 9 0V3M7.5 21v-4a4.5 4.5 0 0 1 9 0v4"/>',
  key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M17.5 12v3M20.5 12v2"/>',
  door: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/>',
  'line-seg': '<circle cx="5" cy="12" r="2.2" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M7.5 12h9" stroke-width="2.6"/>',
  'cross-mark': '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  radar: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12l5.5-5.5"/>',
  sprout: '<path d="M12 20v-8"/><path d="M12 12C12 7.5 8.5 5 4 5c0 4.5 2.5 7 8 7Z"/><path d="M12 14c0-4 3-6.5 8-6.5 0 4-3 6.5-8 6.5Z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z"/>',
  brain: '<path d="M9.5 4a3 3 0 0 0-3 3v.5A3 3 0 0 0 4 10.5c0 1.2.7 2.3 1.7 2.8A3 3 0 0 0 8.5 18H9.5V4Z"/><path d="M14.5 4a3 3 0 0 1 3 3v.5a3 3 0 0 1 2.5 3c0 1.2-.7 2.3-1.7 2.8A3 3 0 0 1 15.5 18h-1V4Z"/>',
  orbit: '<circle cx="12" cy="12" r="2.5"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-35 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(35 12 12)"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  layers: '<path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/>',
  ghost: '<path d="M5 19v-7a7 7 0 0 1 14 0v7l-2.3-1.8L14.3 19 12 17.2 9.7 19l-2.4-1.8L5 19Z"/><path d="M9.5 11.5h.01M14.5 11.5h.01"/>',
  sliders: '<path d="M4 6h3M12 6h8M4 12h8M17 12h3M4 18h4M13 18h7"/><circle cx="9.5" cy="6" r="2.2"/><circle cx="14.5" cy="12" r="2.2"/><circle cx="10.5" cy="18" r="2.2"/>',
  recenter: '<circle cx="12" cy="12" r="2.8"/><circle cx="12" cy="12" r="7"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5-6 6-2-2-5 5"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  lightbulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.5 1.1 1.3 1.2 2.1h4.6c.1-.8.5-1.6 1.2-2.1A6 6 0 0 0 12 3Z"/>',
  heart: '<path fill="currentColor" stroke="currentColor" d="M12 20.5s-7-4.4-9.2-8.7A5.3 5.3 0 0 1 12 6.6a5.3 5.3 0 0 1 9.2 5.2c-2.2 4.3-9.2 8.7-9.2 8.7Z"/>',
  'heart-outline': '<path d="M12 20.5s-7-4.4-9.2-8.7A5.3 5.3 0 0 1 12 6.6a5.3 5.3 0 0 1 9.2 5.2c-2.2 4.3-9.2 8.7-9.2 8.7Z"/>',
  paint: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 12h16M12 4v16"/>',
  hand: '<path d="M18 11V6a1.5 1.5 0 0 0-3 0v4M15 10V4.5a1.5 1.5 0 0 0-3 0V10M12 10V5.5a1.5 1.5 0 0 0-3 0V12M9 12V8.5a1.5 1.5 0 0 0-3 0V15a6 6 0 0 0 12 0v-4a1.5 1.5 0 0 0-3 0"/>',
  more: '<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  award: '<circle cx="12" cy="9" r="5.5"/><path d="M8.6 13.4 7.5 21l4.5-2.4L16.5 21l-1.1-7.6"/>',
  gift: '<rect x="3.5" y="9" width="17" height="11" rx="2"/><path d="M2.5 9h19v3h-19zM12 9v11"/><path d="M12 9C10 5 6 5.2 6.5 7.6 6.8 8.7 9 9 12 9Zm0 0c2-4 6-3.8 5.5-1.4C17.2 8.7 15 9 12 9Z"/>',
  'shield-check': '<path d="M12 3 4.5 6v5.5c0 4.8 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.7 7.5-9.5V6L12 3Z"/><path d="m8.8 12.2 2.2 2.2 4.4-4.4"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"/>',
  tower: '<path d="M6 21h12M7.5 21V9.5L12 4l4.5 5.5V21M9.5 14h5M9.5 17.5h5M10.5 9.5h3"/>',
  star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.4 2.4 4.8-4.8"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z"/>',
  diamond: '<path d="M6 4h12l3 5-9 11L3 9l3-5Z"/><path d="M3 9h18M9 4l3 16 3-16"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>'
};

function uiIcon(name, size = 16, extraClass = '') {
  const path = UI_ICONS[name] || UI_ICONS.sparkles;
  const cls = extraClass ? `ui-icon ${extraClass}` : 'ui-icon';
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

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

const DEFAULT_BOARD_ASSIST = {
  autoCrossZero: true,
  autoCrossSatisfied: true,
  inputMode: 'dual',
  longPressCross: true,
  showBranchHint: true,
  showLooseEnds: true,
  enableCellShading: false
};

const DEFAULT_SAVE = {
  playerUUID: generateUUID(),
  nickname: '',
  coins: 150,
  xp: 0,
  onboardingDone: false,
  soundEnabled: true,
  boardAssist: { ...DEFAULT_BOARD_ASSIST },
  blitzBestCleared: 0,
  blitzBestByDiff: {
    beginner: 0,
    normal: 0,
    hard: 0,
    master: 0
  },
  towerBestFloor: 0,
  towerBestElapsedSec: 0,
  towerRun: null,
  analyticsLocal: {},
  tutorialCompleted: [],
  dailyTournament: {
    completedDate: '',
    streakDate: '',
    completedDates: [],
    frozenDates: [],
    lastScoreSec: 0,
    lastElapsedSec: null,
    streak: 0,
    bestStreak: 0,
    inProgress: null,
    dailySlotsByDate: {}
  },
  unlocks: {
    difficulties: ['beginner', 'normal', 'hard', 'master'],
    features: {
      draftCheckpoint: true
    },
    themes: ['default_light'],
    activeTheme: 'default_light'
  },
  cosmetics: {
    activeLineFx: 'classic',
    unlockedLineFx: ['classic'],
    activeAvatar: 'fox',
    unlockedAvatars: ['fox', 'owl', 'bolt', 'star'],
    activeFrame: 'none',
    unlockedFrames: ['none'],
    equippedBadges: []
  },
  quests: null,
  weeklyPass: null,
  achievements: [],
  inventory: {
    revealEdge: 2,
    markThreeX: 2,
    logicRadar: 1,
    boardCheckup: 1,
    timeCapsule: 1,
    streakFreeze: 0
  },
  stats: {
    beginner: { cleared: 0, totalRemainingSec: 0, bestRemainingSec: 0, totalElapsedSec: 0, bestElapsedSec: 0 },
    normal: { cleared: 0, totalRemainingSec: 0, bestRemainingSec: 0, totalElapsedSec: 0, bestElapsedSec: 0 },
    hard: { cleared: 0, totalRemainingSec: 0, bestRemainingSec: 0, totalElapsedSec: 0, bestElapsedSec: 0 },
    master: { cleared: 0, totalRemainingSec: 0, bestRemainingSec: 0, totalElapsedSec: 0, bestElapsedSec: 0 }
  }
};

const VALID_THEME_KEYS = new Set([
  'default_light',
  'devils_plan_neon',
  'matcha_latte',
  'pink_bubble',
  'retro_terminal',
  'cyber_sunset',
  'midnight_atlas',
  'kyoto_washi'
]);

function migrateThemeKey(key) {
  if (key === 'parchment_classic') return 'pink_bubble';
  if (key === 'cyber_violet') return 'devils_plan_neon';
  return VALID_THEME_KEYS.has(key) ? key : 'default_light';
}

function isDarkThemeKey(t) {
  return t === 'devils_plan_neon' || t === 'retro_terminal' || t === 'cyber_sunset' || t === 'midnight_atlas';
}

let saveData = loadSave();

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    const migratedThemes = Array.isArray(parsed.unlocks?.themes)
      ? Array.from(new Set(parsed.unlocks.themes.map(migrateThemeKey)))
      : [...DEFAULT_SAVE.unlocks.themes];
    const migratedActiveTheme = migrateThemeKey(
      parsed.unlocks?.activeTheme || DEFAULT_SAVE.unlocks.activeTheme
    );
    const rawCompletedDates = Array.isArray(parsed.dailyTournament?.completedDates)
      ? parsed.dailyTournament.completedDates.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-30)
      : [];
    const rawFrozenDates = Array.isArray(parsed.dailyTournament?.frozenDates)
      ? parsed.dailyTournament.frozenDates.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-14)
      : [];
    const todayKey = getTaiwanDateKey();
    const completedDate = typeof parsed.dailyTournament?.completedDate === 'string' ? parsed.dailyTournament.completedDate : '';
    const streakDate = typeof parsed.dailyTournament?.streakDate === 'string' && parsed.dailyTournament.streakDate
      ? parsed.dailyTournament.streakDate
      : completedDate;
    const sanitizedInProgress = completedDate === todayKey
      ? null
      : sanitizeDailyInProgress(parsed.dailyTournament?.inProgress, todayKey);
    const rawSlots = (parsed.dailyTournament?.dailySlotsByDate && typeof parsed.dailyTournament.dailySlotsByDate === 'object')
      ? parsed.dailyTournament.dailySlotsByDate
      : {};
    const parsedCos = (parsed.cosmetics && typeof parsed.cosmetics === 'object') ? parsed.cosmetics : {};

    const result = {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      onboardingDone: Boolean(parsed.onboardingDone),
      boardAssist: {
        ...DEFAULT_BOARD_ASSIST,
        ...(parsed.boardAssist || {}),
        inputMode: parsed.boardAssist?.inputMode === 'cycle' ? 'cycle' : 'dual'
      },
      dailyTournament: {
        ...DEFAULT_SAVE.dailyTournament,
        ...(parsed.dailyTournament || {}),
        streakDate,
        completedDates: rawCompletedDates,
        frozenDates: rawFrozenDates,
        inProgress: sanitizedInProgress,
        dailySlotsByDate: rawSlots
      },
      unlocks: {
        ...DEFAULT_SAVE.unlocks,
        ...(parsed.unlocks || {}),
        difficulties: ['beginner', 'normal', 'hard', 'master'],
        themes: migratedThemes,
        activeTheme: migratedActiveTheme,
        features: { ...DEFAULT_SAVE.unlocks.features, ...(parsed.unlocks?.features || {}), draftCheckpoint: true }
      },
      cosmetics: {
        activeLineFx: typeof parsedCos.activeLineFx === 'string' ? parsedCos.activeLineFx : 'classic',
        unlockedLineFx: Array.isArray(parsedCos.unlockedLineFx) ? Array.from(new Set(['classic', ...parsedCos.unlockedLineFx])) : ['classic'],
        activeAvatar: typeof parsedCos.activeAvatar === 'string' ? parsedCos.activeAvatar : 'fox',
        unlockedAvatars: Array.isArray(parsedCos.unlockedAvatars) ? Array.from(new Set(['fox', 'owl', 'bolt', 'star', ...parsedCos.unlockedAvatars])) : ['fox', 'owl', 'bolt', 'star'],
        activeFrame: typeof parsedCos.activeFrame === 'string' ? parsedCos.activeFrame : 'none',
        unlockedFrames: Array.isArray(parsedCos.unlockedFrames) ? Array.from(new Set(['none', ...parsedCos.unlockedFrames])) : ['none'],
        equippedBadges: Array.isArray(parsedCos.equippedBadges) ? parsedCos.equippedBadges.slice(0, 3) : []
      },
      achievements: Array.isArray(parsed.achievements) ? Array.from(new Set(parsed.achievements)) : [],
      towerBestFloor: Math.max(0, Number(parsed.towerBestFloor) || 0),
      towerBestElapsedSec: Math.max(0, Number(parsed.towerBestElapsedSec) || 0),
      towerRun: (parsed.towerRun && typeof parsed.towerRun === 'object') ? parsed.towerRun : null,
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
    if (parsed.dailyTournament?.inProgress && !sanitizedInProgress) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
      } catch (_) {}
    }
    return result;
  } catch (e) {
    return structuredClone(DEFAULT_SAVE);
  }
}

function persistSave() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  updateHeaderUI();
  updateBagButtonUI();
}

function getBoardAssist() {
  const raw = (saveData && saveData.boardAssist && typeof saveData.boardAssist === 'object')
    ? saveData.boardAssist
    : {};
  const normalized = {
    autoCrossZero: raw.autoCrossZero !== undefined ? Boolean(raw.autoCrossZero) : DEFAULT_BOARD_ASSIST.autoCrossZero,
    autoCrossSatisfied: raw.autoCrossSatisfied !== undefined ? Boolean(raw.autoCrossSatisfied) : DEFAULT_BOARD_ASSIST.autoCrossSatisfied,
    inputMode: raw.inputMode === 'cycle' ? 'cycle' : 'dual',
    longPressCross: raw.longPressCross !== undefined ? Boolean(raw.longPressCross) : DEFAULT_BOARD_ASSIST.longPressCross,
    showBranchHint: raw.showBranchHint !== undefined ? Boolean(raw.showBranchHint) : DEFAULT_BOARD_ASSIST.showBranchHint,
    showLooseEnds: raw.showLooseEnds !== undefined ? Boolean(raw.showLooseEnds) : DEFAULT_BOARD_ASSIST.showLooseEnds,
    enableCellShading: raw.enableCellShading !== undefined ? Boolean(raw.enableCellShading) : DEFAULT_BOARD_ASSIST.enableCellShading
  };
  if (saveData) saveData.boardAssist = normalized;
  return normalized;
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
  blitzScores: [],
  towerScores: []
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

function sanitizeEdgeMatrix(raw, rows, cols) {
  if (!Array.isArray(raw) || raw.length !== rows) return null;
  const out = [];
  for (let r = 0; r < rows; r++) {
    const row = raw[r];
    if (!Array.isArray(row) || row.length !== cols) return null;
    out.push(row.map(v => (v === 1 || v === 2) ? v : 0));
  }
  return out;
}

function sanitizeLockMatrix(raw, rows, cols) {
  if (!Array.isArray(raw) || raw.length !== rows) {
    return Array.from({ length: rows }, () => Array(cols).fill(null));
  }
  return raw.map(row => {
    if (!Array.isArray(row) || row.length !== cols) return Array(cols).fill(null);
    return row.map(v => (v === 'reveal' || v === 'mine') ? v : null);
  });
}

function sanitizeDailyInProgress(raw, todayKey = getTaiwanDateKey()) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.dateKey !== todayKey) return null;
  const stageIdx = Number(raw.stageIdx);
  if (!Number.isInteger(stageIdx) || stageIdx < 0 || stageIdx > 2) return null;
  const rows = Number(raw.rows);
  const cols = Number(raw.cols);
  if (!Number.isInteger(rows) || rows < 3 || rows > 20 || !Number.isInteger(cols) || cols < 3 || cols > 20) return null;
  const playerH = sanitizeEdgeMatrix(raw.playerH, rows + 1, cols);
  const playerV = sanitizeEdgeMatrix(raw.playerV, rows, cols + 1);
  if (!playerH || !playerV) return null;
  const lockedH = sanitizeLockMatrix(raw.lockedH, rows + 1, cols);
  const lockedV = sanitizeLockMatrix(raw.lockedV, rows, cols + 1);
  let draftSnapshot = null;
  if (raw.draftSnapshot && typeof raw.draftSnapshot === 'object') {
    const dh = sanitizeEdgeMatrix(raw.draftSnapshot.h, rows + 1, cols);
    const dv = sanitizeEdgeMatrix(raw.draftSnapshot.v, rows, cols + 1);
    if (dh && dv) draftSnapshot = { h: dh, v: dv };
  }
  return {
    dateKey: raw.dateKey,
    stageIdx,
    diffKey: typeof raw.diffKey === 'string' ? raw.diffKey : 'beginner',
    puzzleId: typeof raw.puzzleId === 'string' ? raw.puzzleId : '',
    rot: Number.isInteger(raw.rot) ? raw.rot : 0,
    flipH: raw.flipH ? 1 : 0,
    rows,
    cols,
    playerH,
    playerV,
    lockedH,
    lockedV,
    draftSnapshot,
    timeLeftSec: Math.max(0, Math.floor(Number(raw.timeLeftSec) || 0)),
    elapsedSec: Math.max(0, Math.floor(Number(raw.elapsedSec) || 0)),
    accumulatedRemainingSec: Math.max(0, Math.floor(Number(raw.accumulatedRemainingSec) || 0)),
    accumulatedElapsedSec: Math.max(0, Math.floor(Number(raw.accumulatedElapsedSec) || 0)),
    stageMaxCombo: Math.max(0, Math.floor(Number(raw.stageMaxCombo) || 0)),
    sessionMaxCombo: Math.max(0, Math.floor(Number(raw.sessionMaxCombo) || 0)),
    completedClues: Array.isArray(raw.completedClues)
      ? raw.completedClues.filter(k => typeof k === 'string' && /^\d+,\d+$/.test(k))
      : [],
    updatedAt: Math.max(0, Number(raw.updatedAt) || 0)
  };
}

function clearDailyInProgress(writeNow = true) {
  if (!saveData || typeof saveData !== 'object') return;
  if (!saveData.dailyTournament || typeof saveData.dailyTournament !== 'object') {
    saveData.dailyTournament = structuredClone(DEFAULT_SAVE.dailyTournament);
  }
  saveData.dailyTournament.inProgress = null;
  if (writeNow) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
    } catch (_) {}
  }
}

function pruneExpiredDailyInProgress(todayKey = getTaiwanDateKey()) {
  const dt = saveData?.dailyTournament;
  if (!dt || !dt.inProgress) return;
  if (dt.completedDate === todayKey || dt.inProgress.dateKey !== todayKey) {
    clearDailyInProgress(true);
  }
}

function getDailyInProgress(todayKey = getTaiwanDateKey()) {
  pruneExpiredDailyInProgress(todayKey);
  return sanitizeDailyInProgress(saveData?.dailyTournament?.inProgress, todayKey);
}

function getDailyCompletedDateSet() {
  const dt = saveData?.dailyTournament || {};
  const set = new Set(Array.isArray(dt.completedDates) ? dt.completedDates : []);
  if (dt.streakDate && /^\d{4}-\d{2}-\d{2}$/.test(dt.streakDate)) {
    set.add(dt.streakDate);
  }
  if (dt.completedDate && /^\d{4}-\d{2}-\d{2}$/.test(dt.completedDate)) {
    set.add(dt.completedDate);
    const streak = Math.min(14, Math.max(0, Number(dt.streak || 0)));
    if (streak > 1) {
      const [yy, mm, dd] = dt.completedDate.split('-').map(Number);
      const baseMs = Date.UTC(yy, mm - 1, dd);
      for (let i = 1; i < streak; i++) {
        const d = new Date(baseMs - i * 86400000);
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
        set.add(key);
      }
    }
  }
  return set;
}

function getTaiwanWeekdayLabel(dateKey) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return '';
  const [yy, mm, dd] = dateKey.split('-').map(Number);
  const d = new Date(Date.UTC(yy, mm - 1, dd));
  return ['日', '一', '二', '三', '四', '五', '六'][d.getUTCDay()];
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
      cloudCache.towerScores = data.towerScores || [];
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

async function uploadTowerStatToCloud(bestFloor, bestElapsedSec = 0) {
  if (!getGasUrl() || bestFloor <= 0) return;
  await postToGas({
    action: 'submitTowerScore',
    playerUUID: saveData.playerUUID,
    nickname: saveData.nickname || '圍籬挑戰者',
    bestFloor: Math.max(0, Math.floor(Number(bestFloor) || 0)),
    bestElapsedSec: Math.max(0, Math.floor(Number(bestElapsedSec) || 0)),
    avatarFrame: saveData.cosmetics?.activeFrame || 'none',
    badges: (saveData.cosmetics?.equippedBadges || []).slice(0, 3)
  }, true);
}

async function uploadBlitzStatToCloud(diffKey, bestCleared) {
  if (!getGasUrl() || bestCleared <= 0) return;
  await postToGas({
    action: 'submitBlitzScore',
    playerUUID: saveData.playerUUID,
    nickname: saveData.nickname || '圍籬挑戰者',
    difficulty: diffKey,
    bestCleared: Number(bestCleared) || 0,
    avatarFrame: saveData.cosmetics?.activeFrame || 'none',
    badges: (saveData.cosmetics?.equippedBadges || []).slice(0, 3)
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
    runElapsedSec: typeof runElapsedSec === 'number' ? Math.round(runElapsedSec) : null,
    avatarFrame: saveData.cosmetics?.activeFrame || 'none',
    badges: (saveData.cosmetics?.equippedBadges || []).slice(0, 3)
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
