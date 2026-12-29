// Daily Tournament Flow
let dailySession = null;

let blitzSession = null;
let activeGhostChallenge = null;
let lastSharePayload = null;

/**
 * ============================================================================
 * 3. UNIFIED DIFFICULTY SCORING, VERIFIED JORDAN-LOOP ENGINE & 8X TRANSFORMS
 * ============================================================================
 */
function evaluatePuzzleDifficulty(rows, cols, metrics = {}, diffKey = null) {
  const density = typeof metrics.clueDensity === 'number' ? metrics.clueDensity : 0.36;
  const depth = typeof metrics.bifurcationDepth === 'number'
    ? Math.max(0, Math.round(metrics.bifurcationDepth))
    : (metrics.requiresTrialAndError ? 1 : 0);

  const totalCells = rows * cols;
  const side = Math.sqrt(totalCells);
  const sizeScore = Math.max(0, Math.min(50, (50 / 7) * (side - 5)));

  const expectedMaxDepth = Math.max(3.0, 1.3 * side - 2.5);
  const highD = Math.max(0.36, 0.64 - 0.022 * side);
  const lowD = Math.max(0.22, 0.40 - 0.014 * side);
  const sparsityRatio = Math.max(0, Math.min(1, (highD - density) / Math.max(0.05, highD - lowD)));

  let compScore = 0;
  if (depth <= 0) {
    compScore = 10 + 32 * sparsityRatio;
  } else {
    const depthRatio = Math.max(0, Math.min(1, depth / expectedMaxDepth));
    compScore = 38 + 47 * Math.pow(depthRatio, 0.75) + 15 * sparsityRatio;
  }
  compScore = Math.max(0, Math.min(100, compScore));

  let starRating = 1;
  if (compScore >= 82) starRating = 5;
  else if (compScore >= 64) starRating = 4;
  else if (compScore >= 46) starRating = 3;
  else if (compScore >= 26) starRating = 2;

  const difficultyScore = Math.round(sizeScore + 0.5 * compScore);
  const starText = '★'.repeat(starRating) + '☆'.repeat(5 - starRating);
  const baseBySize = rows <= 5 ? 240 : (rows <= 7 ? 360 : (rows <= 10 ? 600 : 1200));
  const baseTimeSec = (diffKey && DIFFICULTY_CONFIG[diffKey]) ? DIFFICULTY_CONFIG[diffKey].baseTimeSec : baseBySize;
  const timeLimitSec = Math.max(180, Math.round((baseTimeSec * (0.70 + 0.0065 * compScore)) / 30) * 30);
  const baseRewardCoins = Math.round(25 + 2.4 * difficultyScore);
  const coinMultiplier = Number((0.08 + 0.002 * difficultyScore).toFixed(2));

  return {
    difficultyScore,
    starRating,
    starText,
    timeLimitSec,
    baseRewardCoins,
    coinMultiplier,
    clueDensity: density,
    bifurcationDepth: depth
  };
}

function buildEdgesFromCorners(rows, cols, corners) {
  const hEdges = Array.from({ length: rows + 1 }, () => Array(cols).fill(0));
  const vEdges = Array.from({ length: rows }, () => Array(cols + 1).fill(0));

  for (let i = 0; i < corners.length - 1; i++) {
    const [r1, c1] = corners[i];
    const [r2, c2] = corners[i + 1];
    if (r1 === r2) {
      const minC = Math.min(c1, c2);
      const maxC = Math.max(c1, c2);
      for (let c = minC; c < maxC; c++) hEdges[r1][c] = 1;
    } else if (c1 === c2) {
      const minR = Math.min(r1, r2);
      const maxR = Math.max(r1, r2);
      for (let r = minR; r < maxR; r++) vEdges[r][c1] = 1;
    }
  }
  return { hEdges, vEdges };
}

function computeFullClues(rows, cols, hEdges, vEdges) {
  const clues = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      clues[r][c] = hEdges[r][c] + hEdges[r + 1][c] + vEdges[r][c] + vEdges[r][c + 1];
    }
  }
  return clues;
}

function isTouchDevice() {
  try {
    return (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
      || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  } catch (_) {
    return false;
  }
}

const ONBOARDING_PUZZLE = {
  id: 'onboarding_3x3',
  title: '30 秒快速上手',
  rows: 3,
  cols: 3,
  fixedClues: [[3, 3, -1], [-1, 1, 0], [0, -1, -1]],
  fixedH: [[1, 1, 0], [1, 1, 0], [0, 0, 0], [0, 0, 0]],
  fixedV: [[1, 0, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
  steps: [
    {
      title: '滑動連畫外牆',
      text: '按住上方兩顆「3」的頂部虛線向右滑動（或依序點擊），畫出 2 條實線。',
      highlightCells: [[0, 0], [0, 1]],
      targetEdges: [['h', 0, 0, 1], ['h', 0, 1, 1]]
    },
    {
      title: '點「0」自動打叉',
      text: '直接輕點右側數字「0」中心，體驗智慧一鍵封鎖四周 4 條邊。',
      highlightCells: [[1, 2]],
      targetEdges: [['h', 1, 2, 2], ['h', 2, 2, 2], ['v', 1, 2, 2], ['v', 1, 3, 2]]
    },
    {
      title: '連成唯一封閉迴圈',
      text: '補齊橘色虛線的 4 條邊，感受閉環特效與音效，領取迎新 +200 金幣！',
      highlightCells: [[0, 0], [0, 1]],
      targetEdges: [['v', 0, 0, 1], ['v', 0, 2, 1], ['h', 1, 0, 1], ['h', 1, 1, 1]]
    }
  ]
};

const TUTORIAL_PUZZLES = [
  {
    id: 'ctrl_1',
    category: 'controls',
    title: '現代手勢與完成圍籬',
    desc: '掌握滑動連畫、點 0 自動打叉、長按/右鍵標叉與大盤面雙指縮放！',
    reward: 50,
    rows: 3, cols: 3,
    fixedClues: [[3, 3, -1], [-1, 1, 0], [0, -1, -1]],
    fixedH: [[1, 1, 0], [1, 1, 0], [0, 0, 0], [0, 0, 0]],
    fixedV: [[1, 0, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    steps: [
      {
        title: '滑動一次連畫兩邊',
        text: '直接按住橘色虛線向右滑動，就能流暢連畫上方兩顆「3」的頂部兩條實線。',
        highlightCells: [[0,0],[0,1]],
        targetEdges: [['h',0,0,1], ['h',0,1,1]]
      },
      {
        title: '點 0 自動打叉・長按標記',
        text: '輕點兩個「0」的中心一鍵排除四周 8 條邊（手機亦可長按 220ms 邊線打叉，電腦可按右鍵）。',
        highlightCells: [[1,2],[2,0]],
        targetEdges: [['h',1,2,2], ['h',2,2,2], ['v',1,2,2], ['v',1,3,2], ['h',2,0,2], ['h',3,0,2], ['v',2,0,2], ['v',2,1,2]]
      },
      {
        title: '補齊側邊（大盤面可雙指縮放）',
        text: '畫錯隨時點下方「復原 / 重做」；玩 10×10 以上盤面時支援雙指縮放與單指平移。現在補齊兩顆「3」的左右外邊。',
        highlightCells: [[0,0],[0,1]],
        targetEdges: [['v',0,0,1], ['v',0,2,1]]
      },
      {
        title: '連成唯一封閉迴圈',
        text: '最後補上兩顆「3」下方的兩條水平邊，形成完整封閉迴路即可通關！',
        highlightCells: [[0,0],[0,1]],
        targetEdges: [['h',1,0,1], ['h',1,1,1]]
      }
    ]
  },
  {
    id: 'adv_1',
    category: 'advanced',
    title: '任務一：數字 0 與封閉迴圈',
    desc: '0 代表周圍不能有任何線段；所有實線必須連成唯一封閉圍籬。',
    reward: 50,
    rows: 3, cols: 3,
    corners: [[1,1],[1,3],[3,3],[3,1],[1,1]],
    mask: [[1, 1, 1], [0, 1, 1], [1, 0, 1]],
    steps: [
      {
        title: '封鎖數字 0 的四周',
        text: '左上角是「0」，代表周圍 4 條邊都不能連線。請先用「✕ 標記模式」把 0 的四條邊打 ✕。',
        highlightCells: [[0,0]],
        targetEdges: [['h',0,0,2], ['h',1,0,2], ['v',0,0,2], ['v',0,1,2]]
      },
      {
        title: '推導上排 1 與內部 2',
        text: '0 封鎖左側後，觀察上排兩個「1」與下方「2」的連線限制，畫出中間 2×2 區域上方的兩條水平實線。',
        highlightCells: [[0,1],[0,2],[1,1],[1,2]],
        targetEdges: [['h',1,1,1], ['h',1,2,1]]
      },
      {
        title: '完成唯一封閉迴圈',
        text: '沿著右下角 2×2 區域的「2」補齊剩餘實線，形成全盤唯一的封閉迴圈！',
        highlightCells: [[1,1],[1,2],[2,2]],
        targetEdges: [['v',1,1,1], ['v',1,3,1], ['v',2,1,1], ['v',2,3,1], ['h',3,1,1], ['h',3,2,1]]
      }
    ]
  },
  {
    id: 'adv_2',
    category: 'advanced',
    title: '任務二：角落的數字（0、1、2、3）',
    desc: '四個角落分別有 0、1、2、3 各一個，學會角落數字的必連與必叉法則！',
    reward: 80,
    rows: 3, cols: 3,
    fixedClues: [[3, -1, 2], [1, -1, -1], [0, -1, 1]],
    fixedH: [[1, 1, 1], [1, 1, 0], [0, 0, 1], [0, 0, 0]],
    fixedV: [[1, 0, 0, 1], [0, 0, 1, 1], [0, 0, 0, 0]],
    steps: [
      {
        title: '角落的 0 與角落的 1',
        text: '左下角「0」四周全打 ✕；右下角「1」若走外牆會迫使轉角走兩條邊，故角落的 1 兩條外牆也必打 ✕！',
        highlightCells: [[2,0],[2,2]],
        targetEdges: [['h',2,0,2], ['h',3,0,2], ['v',2,0,2], ['v',2,1,2], ['h',3,2,2], ['v',2,3,2]]
      },
      {
        title: '角落的 3',
        text: '左上角是「3」，若不走兩條外牆就只剩兩條內邊不夠 3 條，因此角落的 3 兩條外牆必畫實線！',
        highlightCells: [[0,0]],
        targetEdges: [['h',0,0,1], ['v',0,0,1]]
      },
      {
        title: '角落的 2',
        text: '右上角是「2」，角落的 2 兩條外牆相鄰延伸必有推導（此題兩條外牆需相連轉彎），請畫出右上角 2 的上邊與右邊。',
        highlightCells: [[0,2]],
        targetEdges: [['h',0,2,1], ['v',0,3,1]]
      },
      {
        title: '串聯中間路徑成圈',
        text: '結合左側「1」的限制與頂部已連線段，補齊剩餘實線完成唯一封閉迴圈！',
        highlightCells: [[1,0]],
        targetEdges: [['h',0,1,1], ['h',1,0,1], ['h',1,1,1], ['v',1,2,1], ['h',2,2,1], ['v',1,3,1]]
      }
    ]
  },
  {
    id: 'adv_3',
    category: 'advanced',
    title: '任務三：經典定式 0-2、0-3 與 3-3 相鄰',
    desc: '當 0-2、0-3 與 3-3 兩兩正交相鄰時，能瞬間鎖定多條確定邊與延伸線！',
    reward: 100,
    rows: 4, cols: 4,
    fixedClues: [[3, -1, 1, -1], [3, -1, 0, 2], [3, 0, -1, -1], [-1, 3, -1, -1]],
    fixedH: [[1, 1, 1, 1], [1, 0, 0, 0], [1, 0, 0, 1], [1, 0, 1, 0], [0, 1, 0, 0]],
    fixedV: [[1, 0, 0, 0, 1], [0, 1, 0, 0, 1], [1, 0, 0, 1, 0], [0, 1, 1, 0, 0]],
    steps: [
      {
        title: '先標記兩個 0 的四周',
        text: '先將第 2 列右側與第 3 列中央的「0」周圍 8 條邊全部打上 ✕ 排除。',
        highlightCells: [[1,2],[2,1]],
        targetEdges: [['h',1,2,2], ['h',2,2,2], ['v',1,2,2], ['v',1,3,2], ['h',2,1,2], ['h',3,1,2], ['v',2,1,2], ['v',2,2,2]]
      },
      {
        title: '0-3 相鄰定式',
        text: '左下「3」與「0」相鄰、底排「3」也與「0」相鄰！共用邊被 0 封鎖後，這兩顆 3 剩下的三條邊必須全畫實線！',
        highlightCells: [[2,0],[2,1],[3,1]],
        targetEdges: [['h',2,0,1], ['h',3,0,1], ['v',2,0,1], ['h',4,1,1], ['v',3,1,1], ['v',3,2,1]]
      },
      {
        title: '3-3 相鄰定式',
        text: '左側出現直排「3-3 相鄰」：相鄰兩顆 3 的中間共用邊與上下兩端外緣必畫實線！請畫出頂部兩條實線。',
        highlightCells: [[0,0],[1,0]],
        targetEdges: [['h',0,0,1], ['h',1,0,1], ['v',0,0,1]]
      },
      {
        title: '0-2 相鄰與大迴圈閉合',
        text: '右側「0-2 相鄰」中，2 的左側被 0 封鎖且受上方 1 牽制，將從頂排繞回右側 2 的底邊與右下路徑，補齊剩餘實線即可過關！',
        highlightCells: [[1,2],[1,3]],
        targetEdges: [['h',0,1,1], ['h',0,2,1], ['h',0,3,1], ['v',0,4,1], ['v',1,1,1], ['v',1,4,1], ['h',2,3,1], ['v',2,3,1], ['h',3,2,1]]
      }
    ]
  },
  {
    id: 'adv_4',
    category: 'advanced',
    title: '任務四：經典定式 0-2、0-3 與 3-3 在對角',
    desc: '當 0-2、0-3 與 3-3 呈斜角（對角）相鄰時，交會頂點會強迫遠端兩側同時連線！',
    reward: 100,
    rows: 4, cols: 4,
    fixedClues: [[-1, -1, 1, 2], [3, -1, 0, -1], [3, 0, -1, -1], [-1, 3, -1, 0]],
    fixedH: [[1, 1, 1, 1], [1, 0, 0, 0], [1, 0, 0, 1], [1, 0, 1, 0], [0, 1, 0, 0]],
    fixedV: [[1, 0, 0, 0, 1], [0, 1, 0, 0, 1], [1, 0, 0, 1, 0], [0, 1, 1, 0, 0]],
    steps: [
      {
        title: '排除盤面三個 0',
        text: '先將盤面上三個「0」周圍的所有邊打上 ✕ 排除。',
        highlightCells: [[1,2],[2,1],[3,3]],
        targetEdges: [['h',1,2,2], ['h',2,2,2], ['v',1,2,2], ['v',1,3,2], ['h',2,1,2], ['h',3,1,2], ['v',2,1,2], ['v',2,2,2], ['h',3,3,2], ['h',4,3,2], ['v',3,3,2], ['v',3,4,2]]
      },
      {
        title: '0-3 對角定式',
        text: '第 2 列左「3」與「0」在對角：共用頂點被 0 封鎖兩條邊，迫使 3 的左上外圍與相鄰邊連線；搭配下方 3 完成左側路徑！',
        highlightCells: [[1,0],[2,1],[2,0]],
        targetEdges: [['h',1,0,1], ['v',1,1,1], ['h',2,0,1], ['h',3,0,1], ['v',2,0,1]]
      },
      {
        title: '0-2 對角定式',
        text: '右上角「2」與「0」在對角：0 封鎖了左下角頂點，使 2 的右上兩條外牆（頂邊與右邊）必畫實線！',
        highlightCells: [[0,3],[1,2]],
        targetEdges: [['h',0,3,1], ['v',0,4,1]]
      },
      {
        title: '3-3 對角定式與閉合',
        text: '觀察「3」與對角「3」的頂點推擠，將頂排、右下與底部路徑接通，完成唯一封閉迴圈！',
        highlightCells: [[2,0],[3,1]],
        targetEdges: [['h',0,0,1], ['h',0,1,1], ['h',0,2,1], ['v',0,0,1], ['v',1,4,1], ['h',2,3,1], ['v',2,3,1], ['h',3,2,1], ['h',4,1,1], ['v',3,1,1], ['v',3,2,1]]
      }
    ]
  },
  {
    id: 'adv_5',
    category: 'advanced',
    title: '任務五：避免提早閉合小迴圈',
    desc: '盤面只能有一個大迴圈，不能讓局部線段提早封死！',
    reward: 150,
    rows: 4, cols: 4,
    corners: [[0,0],[0,1],[2,1],[2,2],[0,2],[0,3],[3,3],[3,0],[0,0]],
    mask: [[1, 1, 1, 0], [0, 1, 0, 1], [1, 0, 1, 0], [1, 0, 1, 0]],
    steps: [
      {
        title: '從頂排 3-2-3 切入',
        text: '頂排出現經典「3-2-3」排列，先畫出左上角 3 的外牆與右側 3 的頂邊。',
        highlightCells: [[0,0],[0,1],[0,2]],
        targetEdges: [['h',0,0,1], ['v',0,0,1], ['h',0,2,1]]
      },
      {
        title: '關鍵防小圈判斷',
        text: '注意中間的「3」！若將頂排「2」的上邊連起來，線段會在上方提早封閉成小迴圈而無法包住下半部，因此頂排 2 的上邊必打 ✕！',
        highlightCells: [[0,1],[1,1]],
        targetEdges: [['h',0,1,2]]
      },
      {
        title: '推導中央 U 型凹槽',
        text: '排除頂邊後，左右兩顆 3 必須分別向下延伸，並與中央「3」的底邊連成 U 型通道！',
        highlightCells: [[0,0],[0,2],[1,1]],
        targetEdges: [['v',0,1,1], ['h',1,0,2], ['v',1,1,1], ['v',0,2,1], ['v',0,3,1], ['h',1,2,2], ['h',2,1,1], ['v',1,2,1]]
      },
      {
        title: '完成全盤唯一大迴圈',
        text: '沿著左、右兩側邊界向下延伸並在底排相連，完成全盤唯一的大迴圈！',
        highlightCells: [[2,0],[3,0],[3,2]],
        targetEdges: [['v',1,0,1], ['v',2,0,1], ['h',3,0,1], ['h',3,1,1], ['h',3,2,1], ['v',1,3,1], ['v',2,3,1]]
      }
    ]
  }
];

const DIFFICULTY_CONFIG = {
  beginner: {
    key: 'beginner', name: '入門', tierTag: '推薦新手', rows: 5, cols: 5,
    baseTimeSec: 240, baseCoins: 30, coinMultiplier: 0.1,
    unlockReqPrev: null, unlockReqCount: 0, unlockCoinCost: 0
  },
  normal: {
    key: 'normal', name: '普通', tierTag: '經典進階', rows: 7, cols: 7,
    baseTimeSec: 360, baseCoins: 60, coinMultiplier: 0.15,
    unlockReqPrev: null, unlockReqCount: 0, unlockCoinCost: 0
  },
  hard: {
    key: 'hard', name: '困難', tierTag: '燒腦挑戰', rows: 10, cols: 10,
    baseTimeSec: 600, baseCoins: 120, coinMultiplier: 0.2,
    unlockReqPrev: null, unlockReqCount: 0, unlockCoinCost: 0
  },
  master: {
    key: 'master', name: '大師', tierTag: '大師殿堂', rows: 12, cols: 12,
    baseTimeSec: 1200, baseCoins: 220, coinMultiplier: 0.25,
    unlockReqPrev: null, unlockReqCount: 0, unlockCoinCost: 0
  }
};

const FALLBACK_PUZZLE_BANK = {
  beginner: [
    {
      puzzleId: 'fallback_beg_01', rows: 5, cols: 5,
      metrics: { clueDensity: 0.44, requiresTrialAndError: false, bifurcationDepth: 0 },
      clues: [[-1,-1,-1,1,-1],[-1,1,1,-1,3],[-1,-1,1,-1,3],[-1,1,-1,-1,2],[-1,-1,2,2,1]],
      solution: {
        hEdges: ["00111","00001","00001","00001","00000","00110"],
        vEdges: ["001001","001010","001001","001010","001010"]
      }
    }
  ]
};

let ACTIVE_PUZZLE_BANK = {
  beginner: [],
  normal: [],
  hard: [],
  master: []
};
const PUZZLE_BANK_PROMISES = {};
const PUZZLE_EVAL_CACHE = new WeakMap();
const DIFFICULTY_SUMMARY_CACHE = {};

const DEFAULT_DIFF_RANGE_SUMMARY = {
  beginner: { starRange: '★☆☆☆☆ ～ ★★★★★', timeRange: '3.5 ～ 5.5 分鐘', coinRange: '47 ～ 145 金幣' },
  normal: { starRange: '★☆☆☆☆ ～ ★★★★★', timeRange: '5 ～ 8 分鐘', coinRange: '80 ～ 176 金幣' },
  hard: { starRange: '★☆☆☆☆ ～ ★★★★★', timeRange: '8 ～ 13.5 分鐘', coinRange: '131 ～ 227 金幣' },
  master: { starRange: '★☆☆☆☆ ～ ★★★★★', timeRange: '16.5 ～ 26.5 分鐘', coinRange: '167 ～ 263 金幣' }
};

function getDifficultyFallbackPool(diffKey) {
  return diffKey === 'beginner' ? FALLBACK_PUZZLE_BANK.beginner : [];
}

async function ensurePuzzleBankLoaded(diffKey) {
  const validKey = DIFFICULTY_CONFIG[diffKey] ? diffKey : 'beginner';
  if (Array.isArray(ACTIVE_PUZZLE_BANK[validKey]) && ACTIVE_PUZZLE_BANK[validKey].length > 0) {
    return ACTIVE_PUZZLE_BANK[validKey];
  }
  if (PUZZLE_BANK_PROMISES[validKey]) {
    return PUZZLE_BANK_PROMISES[validKey];
  }

  PUZZLE_BANK_PROMISES[validKey] = (async () => {
    try {
      const res = await fetch(`./puzzles/${validKey}.json`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        ACTIVE_PUZZLE_BANK[validKey] = data;
        delete DIFFICULTY_SUMMARY_CACHE[validKey];
        const lobbyView = document.getElementById('view-lobby');
        if (lobbyView && lobbyView.classList.contains('active') && typeof renderLobbyView === 'function') {
          renderLobbyView();
        }
        return data;
      }
      throw new Error(`Invalid puzzle array for ${validKey}`);
    } catch (err) {
      console.warn(`無法載入外部 puzzles/${validKey}.json:`, err);
      const fallback = getDifficultyFallbackPool(validKey);
      if (fallback.length > 0) {
        ACTIVE_PUZZLE_BANK[validKey] = fallback;
        delete DIFFICULTY_SUMMARY_CACHE[validKey];
      }
      return ACTIVE_PUZZLE_BANK[validKey];
    } finally {
      delete PUZZLE_BANK_PROMISES[validKey];
    }
  })();

  return PUZZLE_BANK_PROMISES[validKey];
}

async function ensurePuzzleBanksLoaded(diffKeys) {
  const uniqueKeys = Array.from(new Set(diffKeys.filter(k => DIFFICULTY_CONFIG[k])));
  await Promise.all(uniqueKeys.map(k => ensurePuzzleBankLoaded(k)));
}

function prefetchUnlockedPuzzleBanks() {
  const unlocked = Array.isArray(saveData.unlocks?.difficulties) && saveData.unlocks.difficulties.length > 0
    ? [...saveData.unlocks.difficulties]
    : ['beginner'];
  const ordered = ['beginner', ...unlocked.filter(k => k !== 'beginner')];
  (async () => {
    for (const key of ordered) {
      await ensurePuzzleBankLoaded(key);
    }
  })();
}

function transformBoard(rows, cols, hEdges, vEdges, clues, rot, flipH) {
  let curR = rows, curC = cols;
  let H = hEdges.map(row => [...row]);
  let V = vEdges.map(row => [...row]);
  let G = clues.map(row => [...row]);

  const rotate90 = () => {
    const newR = curC, newC = curR;
    const newH = Array.from({ length: newR + 1 }, () => Array(newC).fill(0));
    const newV = Array.from({ length: newR }, () => Array(newC + 1).fill(0));
    const newG = Array.from({ length: newR }, () => Array(newC).fill(-1));

    for (let r = 0; r < curR; r++) {
      for (let c = 0; c < curC; c++) {
        newG[c][curR - 1 - r] = G[r][c];
      }
    }
    for (let r = 0; r <= curR; r++) {
      for (let c = 0; c < curC; c++) {
        newV[c][curR - r] = H[r][c];
      }
    }
    for (let r = 0; r < curR; r++) {
      for (let c = 0; c <= curC; c++) {
        newH[c][curR - 1 - r] = V[r][c];
      }
    }
    curR = newR; curC = newC; H = newH; V = newV; G = newG;
  };

  for (let i = 0; i < rot; i++) rotate90();

  if (flipH) {
    G = G.map(row => [...row].reverse());
    H = H.map(row => [...row].reverse());
    V = V.map(row => [...row].reverse());
  }

  return { rows: curR, cols: curC, hEdges: H, vEdges: V, clues: G };
}

const recentInfinitePuzzleIds = {
  beginner: [],
  normal: [],
  hard: [],
  master: []
};

function resolvePuzzleEval(rows, cols, metrics = {}, diffKey = null, cacheKeyObj = null) {
  if (cacheKeyObj && typeof cacheKeyObj === 'object') {
    let byDiff = PUZZLE_EVAL_CACHE.get(cacheKeyObj);
    if (!byDiff) {
      byDiff = {};
      PUZZLE_EVAL_CACHE.set(cacheKeyObj, byDiff);
    }
    const dk = diffKey || '_default';
    if (!byDiff[dk]) {
      byDiff[dk] = evaluatePuzzleDifficulty(rows, cols, metrics, diffKey);
    }
    return byDiff[dk];
  }
  return evaluatePuzzleDifficulty(rows, cols, metrics, diffKey);
}

function buildPuzzleInstance(diffKey, customRng = null, options = {}) {
  const rand = customRng || Math.random;
  const rawPool = (ACTIVE_PUZZLE_BANK[diffKey] && ACTIVE_PUZZLE_BANK[diffKey].length > 0)
    ? ACTIVE_PUZZLE_BANK[diffKey]
    : FALLBACK_PUZZLE_BANK.beginner;

  const cfg = DIFFICULTY_CONFIG[diffKey] || DIFFICULTY_CONFIG.beginner;
  const enrichedPool = rawPool.map(item => ({
    item,
    ev: resolvePuzzleEval(item.rows || cfg.rows, item.cols || cfg.cols, item.metrics || {}, diffKey, item)
  }));

  let candidates = enrichedPool;

  // 多人對戰指定星數篩選
  if (options.targetStar && options.targetStar !== 'any') {
    const target = Number(options.targetStar);
    const exact = enrichedPool.filter(x => x.ev.starRating === target);
    if (exact.length > 0) {
      candidates = exact;
    } else {
      const minDiff = Math.min(...enrichedPool.map(x => Math.abs(x.ev.starRating - target)));
      candidates = enrichedPool.filter(x => Math.abs(x.ev.starRating - target) === minDiff);
    }
  } else if (typeof options.minStar === 'number') {
    // 每日挑戰篩選中間以上難度（預設 >= 3★）
    const qualified = enrichedPool.filter(x => x.ev.starRating >= options.minStar);
    if (qualified.length > 0) {
      candidates = qualified;
    } else {
      const maxStar = Math.max(...enrichedPool.map(x => x.ev.starRating));
      candidates = enrichedPool.filter(x => x.ev.starRating === maxStar);
    }
  }

  let raw;
  if (!customRng && !options.targetStar && !options.minStar && candidates.length > 1) {
    // 無限挑戰模式：依玩家該難度累計通關數循序漸進提升星等與難度
    const cleared = saveData.stats[diffKey]?.cleared || 0;
    const targetStar = Math.min(5, 1 + cleared * 0.02); // 調整星級爬升速度
    const progress = Math.min(1, cleared / 25);
    const sigma = 0.85;
    const recentIds = recentInfinitePuzzleIds[diffKey] || [];

    const weights = candidates.map(({ item, ev }) => {
      let w = Math.exp(-Math.pow(ev.starRating - targetStar, 2) / (2 * sigma * sigma));
      const scoreNorm = ev.difficultyScore / 100;
      w *= (0.85 + 0.3 * progress * scoreNorm);
      if (recentIds.includes(item.puzzleId)) {
        w *= 0.05;
      }
      return Math.max(1e-6, w);
    });

    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    let r = rand() * totalWeight;
    raw = candidates[candidates.length - 1].item;
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        raw = candidates[i].item;
        break;
      }
    }

    if (raw && raw.puzzleId) {
      recentIds.push(raw.puzzleId);
      if (recentIds.length > 10) recentIds.shift();
      recentInfinitePuzzleIds[diffKey] = recentIds;
    }
  } else {
    raw = candidates[Math.floor(rand() * candidates.length)].item;
  }
  const hEdges = raw.solution.hEdges.map(rowStr => rowStr.split('').map(Number));
  const vEdges = raw.solution.vEdges.map(rowStr => rowStr.split('').map(Number));
  const clues = raw.clues.map(row => [...row]);

  const rot = Math.floor(rand() * 4);
  const flipH = rand() < 0.5;
  const transformed = transformBoard(raw.rows, raw.cols, hEdges, vEdges, clues, rot, flipH);

  const evalRes = resolvePuzzleEval(transformed.rows, transformed.cols, raw.metrics || {}, diffKey);

  let totalSolEdges = 0;
  transformed.hEdges.forEach(r => r.forEach(v => { if (v === 1) totalSolEdges++; }));
  transformed.vEdges.forEach(r => r.forEach(v => { if (v === 1) totalSolEdges++; }));

  return {
    puzzleId: raw.puzzleId,
    diffKey,
    rows: transformed.rows,
    cols: transformed.cols,
    solutionH: transformed.hEdges,
    solutionV: transformed.vEdges,
    clues: transformed.clues,
    finalTimeSec: evalRes.timeLimitSec,
    starRating: evalRes.starRating,
    starText: evalRes.starText,
    difficultyScore: evalRes.difficultyScore,
    clueDensity: evalRes.clueDensity,
    bifurcationDepth: evalRes.bifurcationDepth,
    baseRewardCoins: evalRes.baseRewardCoins,
    coinMultiplier: evalRes.coinMultiplier,
    totalSolEdges,
    rot,
    flipH
  };
}

/**
 * ============================================================================
 * 5. ACTIVE GAME SESSION, STAR RATING BAR, REVEAL SOLUTION & CHECKUP PANEL
 * ============================================================================
 */
let activeGame = null;
let timerInterval = null;
let toolMode = 'line';
let isDragging = false;
let dragTargetState = 1;
let lastDraggedEdgeKey = null;
let hoverEdge = null;

let isStartingGame = false;

// Level & XP Progression
const LEVEL_TITLES = [
  { minLv: 1, icon: '🌱', title: '圍籬新手', desc: '踏出畫線解謎的第一步' },
  { minLv: 3, icon: '✏️', title: '線段學徒', desc: '熟練掌握 0 與 3 的基本定式' },
  { minLv: 6, icon: '🔍', title: '閉環獵手', desc: '能敏銳避開局部小圈陷阱' },
  { minLv: 10, icon: '⚡', title: '邏輯駭客', desc: '跨區域連鎖推演得心應手' },
  { minLv: 15, icon: '🧠', title: '數迴達人', desc: '面對高難度盤面依然從容' },
  { minLv: 22, icon: '👑', title: '迴路宗師', desc: '洞察全局拓撲的頂尖棋手' },
  { minLv: 30, icon: '🌌', title: '拓撲大師', desc: '幾乎所有定式皆已融會貫通' },
  { minLv: 40, icon: '🏆', title: '無限傳說', desc: '【無限數迴】圍籬笆的殿堂級存在' }
];

function computeLevelInfo(xpVal = 0) {
  let lv = 1;
  let rem = Math.max(0, Math.floor(xpVal));
  let req = 100;
  while (rem >= req) {
    rem -= req;
    lv++;
    req = Math.round(100 + (lv - 1) * 35);
  }
  let title = LEVEL_TITLES[0].title;
  let iconName = LEVEL_TITLES[0].iconName || 'medal';
  let tier = 0;
  let nextTier = null;
  for (let i = 0; i < LEVEL_TITLES.length; i++) {
    const t = LEVEL_TITLES[i];
    if (lv >= t.minLv) {
      title = t.title;
      iconName = t.iconName || 'medal';
      tier = i + 1;
      nextTier = LEVEL_TITLES[i + 1] || null;
    }
  }
  return {
    lv,
    title,
    iconName,
    tier,
    nextTierMinLv: nextTier ? nextTier.minLv : null,
    nextTierTitle: nextTier ? nextTier.title : '',
    curXp: rem,
    nextXp: req,
    pct: Math.min(100, Math.round((rem / req) * 100))
  };
}

function addPlayerXp(amount) {
  const prevLv = computeLevelInfo(saveData.xp || 0).lv;
  saveData.xp = (saveData.xp || 0) + Math.max(0, Math.floor(amount));
  const newInfo = computeLevelInfo(saveData.xp);
  if (newInfo.lv > prevLv) {
    showToast(`🎊 升級啦！Lv.${newInfo.lv}「${newInfo.title}」`);
    burstConfetti(32);
  }
  updateHeroQuickCardUI();
}

// 依盤面大小設定閃電戰起始秒數、累積上限與破題加秒範圍
const BLITZ_CONFIG = {
  beginner: { startSec: 60, maxCapSec: 120, bonusMin: 8, bonusMax: 30, coinPerClear: 25, xpPerClear: 20 },
  normal:   { startSec: 120, maxCapSec: 180, bonusMin: 15, bonusMax: 60, coinPerClear: 45, xpPerClear: 35 },
  hard:     { startSec: 240, maxCapSec: 300, bonusMin: 30, bonusMax: 120, coinPerClear: 85, xpPerClear: 60 },
  master:   { startSec: 480, maxCapSec: 600, bonusMin: 60, bonusMax: 240, coinPerClear: 140, xpPerClear: 100 }
};

function getBlitzConfig(diffKey = 'beginner') {
  return BLITZ_CONFIG[diffKey] || BLITZ_CONFIG.beginner;
}

// 依該題盤面大小、星等與難度分動態計算閃電戰破題加秒數
function computeBlitzBonusSeconds(pz, diffKey = null) {
  const dk = diffKey || pz?.diffKey || 'beginner';
  const bCfg = getBlitzConfig(dk);
  const star = Math.max(1, Math.min(5, Number(pz?.starRating) || 1));
  const step = (bCfg.bonusMax - bCfg.bonusMin) / 4;
  const baseByStar = bCfg.bonusMin + (star - 1) * step;
  const scoreAdj = Math.max(0, Math.min(5, Math.round(((Number(pz?.difficultyScore) || 10) - (star * 9)) * 0.4)));
  return Math.max(bCfg.bonusMin, Math.min(bCfg.bonusMax, Math.round(baseByStar + scoreAdj)));
}

const DAILY_SLOT_ORDER = ['beginner', 'normal', 'hard'];
const DAILY_SLOT_REWARDS = {
  beginner: { coins: 250, xp: 40, label: '入門 5×5' },
  normal: { coins: 450, xp: 65, label: '普通 7×7' },
  hard: { coins: 800, xp: 100, label: '困難 10×10' }
};
const DAILY_FULL_CLEAR_BONUS_COINS = 300;
const DAILY_FULL_CLEAR_BONUS_XP = 60;

function ensureDailyDateRecord(dateKey = getTaiwanDateKey()) {
  if (!saveData.dailyTournament || typeof saveData.dailyTournament !== 'object') {
    saveData.dailyTournament = structuredClone(DEFAULT_SAVE.dailyTournament);
  }
  if (!saveData.dailyTournament.dailySlotsByDate || typeof saveData.dailyTournament.dailySlotsByDate !== 'object') {
    saveData.dailyTournament.dailySlotsByDate = {};
  }
  const map = saveData.dailyTournament.dailySlotsByDate;
  if (!map[dateKey] || typeof map[dateKey] !== 'object') {
    map[dateKey] = {
      beginner: { cleared: false, elapsedSec: 0, remainingSec: 0, maxCombo: 0, inProgress: null },
      normal: { cleared: false, elapsedSec: 0, remainingSec: 0, maxCombo: 0, inProgress: null },
      hard: { cleared: false, elapsedSec: 0, remainingSec: 0, maxCombo: 0, inProgress: null },
      fullBonusClaimed: false,
      submittedCloud: false
    };
  }
  // Ensure each slot exists
  for (const dk of DAILY_SLOT_ORDER) {
    if (!map[dateKey][dk] || typeof map[dateKey][dk] !== 'object') {
      map[dateKey][dk] = { cleared: false, elapsedSec: 0, remainingSec: 0, maxCombo: 0, inProgress: null };
    }
  }
  // Prune records older than 7 days
  const keepKeys = new Set();
  for (let i = -6; i <= 0; i++) keepKeys.add(getTaiwanDateKeyOffset(i));
  Object.keys(map).forEach(k => {
    if (!keepKeys.has(k)) delete map[k];
  });
  return map[dateKey];
}

function getDailySlotsSummary(dateKey = getTaiwanDateKey()) {
  const rec = ensureDailyDateRecord(dateKey);
  const clearedCount = DAILY_SLOT_ORDER.filter(dk => Boolean(rec[dk]?.cleared)).length;
  const allCleared = clearedCount === DAILY_SLOT_ORDER.length;
  const totalElapsedSec = DAILY_SLOT_ORDER.reduce((s, dk) => s + (rec[dk]?.cleared ? Number(rec[dk].elapsedSec || 0) : 0), 0);
  const totalRemainingSec = DAILY_SLOT_ORDER.reduce((s, dk) => s + (rec[dk]?.cleared ? Number(rec[dk].remainingSec || 0) : 0), 0);
  const maxCombo = Math.max(0, ...DAILY_SLOT_ORDER.map(dk => Number(rec[dk]?.maxCombo || 0)));
  return { dateKey, rec, clearedCount, allCleared, totalElapsedSec, totalRemainingSec, maxCombo };
}

function getDailyPuzzlesForDate(dateKey) {
  const rng = hashStringToSeed(`DAILY_TOURNAMENT_${dateKey}`);
  return DAILY_SLOT_ORDER.map(diffKey => buildPuzzleInstance(diffKey, rng, { minStar: 3 }));
}

function lightDailyStreakForDate(dateKey) {
  const dt = saveData.dailyTournament;
  const prevDate = dt.streakDate || dt.completedDate || '';
  const yesterdayKey = getTaiwanDateKeyOffset(-1);
  if (prevDate !== dateKey) {
    if (prevDate === yesterdayKey || (Array.isArray(dt.frozenDates) && dt.frozenDates.includes(yesterdayKey))) {
      dt.streak = Number(dt.streak || 0) + 1;
    } else {
      dt.streak = 1;
    }
    dt.streakDate = dateKey;
    if (dt.streak > Number(dt.bestStreak || 0)) {
      dt.bestStreak = dt.streak;
    }
    const hist = new Set(Array.isArray(dt.completedDates) ? dt.completedDates : []);
    hist.add(dateKey);
    dt.completedDates = Array.from(hist).sort().slice(-30);
    return true;
  }
  return false;
}

function saveDailyInProgress() {
  if (typeof activeGame === 'undefined' || !activeGame || activeGame.mode !== 'daily') return;
  if (typeof dailySession === 'undefined' || !dailySession) return;
  if (activeGame.solutionRevealed || activeGame._victoryAnimating) return;
  const todayKey = getTaiwanDateKey();
  if (dailySession.dateKey !== todayKey) return;
  const slotKey = dailySession.slotKey || activeGame.diffKey || 'beginner';
  const rec = ensureDailyDateRecord(todayKey);
  if (rec[slotKey]?.cleared) return;

  rec[slotKey].inProgress = {
    dateKey: todayKey,
    slotKey,
    puzzleId: String(activeGame.puzzleId ?? ''),
    rot: Number.isInteger(activeGame.rot) ? activeGame.rot : 0,
    flipH: activeGame.flipH ? 1 : 0,
    rows: activeGame.rows,
    cols: activeGame.cols,
    playerH: activeGame.playerH.map(r => [...r]),
    playerV: activeGame.playerV.map(r => [...r]),
    lockedH: activeGame.lockedH.map(r => [...r]),
    lockedV: activeGame.lockedV.map(r => [...r]),
    cellShading: Array.isArray(activeGame.cellShading)
      ? activeGame.cellShading.map(r => [...r])
      : Array.from({ length: activeGame.rows }, () => Array(activeGame.cols).fill(0)),
    draftSnapshot: activeGame.draftSnapshot
      ? { h: activeGame.draftSnapshot.h.map(r => [...r]), v: activeGame.draftSnapshot.v.map(r => [...r]) }
      : null,
    timeLeftSec: Math.max(0, Math.floor(Number(activeGame.timeLeftSec) || 0)),
    elapsedSec: Math.max(0, Math.floor(Number(activeGame.elapsedSec) || 0)),
    isOvertime: Boolean(activeGame.isOvertime),
    overtimeSec: Math.max(0, Math.floor(Number(activeGame.overtimeSec) || 0)),
    stageMaxCombo: Math.max(0, Math.floor(Number(activeGame.maxCombo) || 0)),
    completedClues: Array.from(activeGame.completedCluesSet || []),
    updatedAt: Date.now()
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  } catch (_) {}
}

async function startDailyTournament() {
  const { rec, allCleared } = getDailySlotsSummary();
  if (allCleared) {
    switchView('daily');
    return;
  }
  const nextSlot = DAILY_SLOT_ORDER.find(dk => !rec[dk]?.cleared) || 'beginner';
  await startDailySlot(nextSlot);
}

async function startDailySlot(slotKey) {
  const validSlot = DAILY_SLOT_ORDER.includes(slotKey) ? slotKey : 'beginner';
  const dateKey = getTaiwanDateKey();
  const rec = ensureDailyDateRecord(dateKey);
  if (rec[validSlot]?.cleared) {
    showToast(`今日「${DAILY_SLOT_REWARDS[validSlot].label}」已完成`);
    switchView('daily');
    return;
  }
  if (isStartingGame) return;
  isStartingGame = true;
  try {
    await ensurePuzzleBanksLoaded(DAILY_SLOT_ORDER);
  } finally {
    isStartingGame = false;
  }
  const puzzles = getDailyPuzzlesForDate(dateKey);
  const idx = DAILY_SLOT_ORDER.indexOf(validSlot);
  const pz = puzzles[idx];
  const saved = rec[validSlot]?.inProgress || null;
  const canResume = Boolean(
    saved &&
    saved.dateKey === dateKey &&
    saved.rows === pz.rows &&
    saved.cols === pz.cols &&
    (!saved.puzzleId || saved.puzzleId === String(pz.puzzleId || ''))
  );

  dailySession = {
    dateKey,
    slotKey: validSlot,
    stageIdx: idx,
    puzzles
  };
  launchDailyStage(idx, canResume ? saved : null);
}

function launchDailyStage(idx, resumeState = null) {
  dailySession.stageIdx = idx;
  const slotKey = DAILY_SLOT_ORDER[idx] || 'beginner';
  dailySession.slotKey = slotKey;
  const pz = dailySession.puzzles[idx];
  const cfg = DIFFICULTY_CONFIG[pz.diffKey];
  const rw = DAILY_SLOT_REWARDS[slotKey] || DAILY_SLOT_REWARDS.beginner;

  initGameSession({
    mode: 'daily',
    dailySlotKey: slotKey,
    diffKey: pz.diffKey,
    puzzleId: pz.puzzleId || '',
    rot: pz.rot ?? 0,
    flipH: pz.flipH ? 1 : 0,
    title: `每日・${cfg.name} ${pz.rows}×${pz.cols}`,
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
    baseRewardCoins: rw.coins,
    coinMultiplier: 0
  });

  if (resumeState && activeGame) {
    activeGame.playerH = resumeState.playerH.map(r => [...r]);
    activeGame.playerV = resumeState.playerV.map(r => [...r]);
    activeGame.lockedH = resumeState.lockedH.map(r => [...r]);
    activeGame.lockedV = resumeState.lockedV.map(r => [...r]);
    if (Array.isArray(resumeState.cellShading)) {
      activeGame.cellShading = resumeState.cellShading.map(r => [...r]);
    }
    activeGame.draftSnapshot = resumeState.draftSnapshot
      ? { h: resumeState.draftSnapshot.h.map(r => [...r]), v: resumeState.draftSnapshot.v.map(r => [...r]) }
      : null;
    const draftBanner = document.getElementById('draftBanner');
    if (draftBanner) draftBanner.classList.toggle('active', Boolean(activeGame.draftSnapshot));
    activeGame.isOvertime = Boolean(resumeState.isOvertime);
    activeGame.overtimeSec = Math.max(0, Number(resumeState.overtimeSec) || 0);
    activeGame.timeLeftSec = activeGame.isOvertime
      ? 0
      : Math.max(1, Math.min(pz.finalTimeSec, Number(resumeState.timeLeftSec) || pz.finalTimeSec));
    activeGame.elapsedSec = Math.max(0, Number(resumeState.elapsedSec) || 0);
    activeGame.maxCombo = Math.max(0, Number(resumeState.stageMaxCombo) || 0);
    activeGame.completedCluesSet = new Set(Array.isArray(resumeState.completedClues) ? resumeState.completedClues : []);
    syncErrorStateSnapshot();
    updateDraftButtonUI();
    updateTimerUI();
    requestAnimationFrame(() => {
      resizeCanvas();
      drawBoard();
    });
    showToast(`已恢復今日「${rw.label}」作答進度`);
  }

  saveDailyInProgress();
}

async function advanceDailyTournamentStage(remSec) {
  if (!dailySession) return;
  clearInterval(timerInterval);
  const dateKey = dailySession.dateKey;
  const slotKey = dailySession.slotKey || activeGame?.diffKey || 'beginner';
  const rec = ensureDailyDateRecord(dateKey);
  const stageElapsed = activeGame
    ? Math.max(0, typeof activeGame.elapsedSec === 'number' ? activeGame.elapsedSec : (activeGame.finalTimeSec - remSec))
    : 0;
  const stageCombo = Number(activeGame?.maxCombo || 0);
  const rw = DAILY_SLOT_REWARDS[slotKey] || DAILY_SLOT_REWARDS.beginner;

  rec[slotKey] = {
    cleared: true,
    elapsedSec: stageElapsed,
    remainingSec: Math.max(0, remSec),
    maxCombo: stageCombo,
    inProgress: null
  };

  const streakJustLit = lightDailyStreakForDate(dateKey);
  const summary = getDailySlotsSummary(dateKey);
  let totalCoins = rw.coins;
  let totalXp = rw.xp;

  if (summary.allCleared && !rec.fullBonusClaimed) {
    rec.fullBonusClaimed = true;
    totalCoins += DAILY_FULL_CLEAR_BONUS_COINS + Math.floor(summary.totalRemainingSec * 0.1);
    totalXp += DAILY_FULL_CLEAR_BONUS_XP + Math.min(60, Number(saveData.dailyTournament.streak || 0) * 5);
    saveData.dailyTournament.completedDate = dateKey;
    saveData.dailyTournament.lastScoreSec = summary.totalRemainingSec;
    saveData.dailyTournament.lastElapsedSec = summary.totalElapsedSec;
  }

  saveData.coins += totalCoins;
  addPlayerXp(totalXp);
  clearDailyInProgress(false);

  if (typeof recordProgressionEvent === 'function') {
    recordProgressionEvent('daily_slot_win', {
      slotKey,
      allCleared: summary.allCleared,
      streak: saveData.dailyTournament.streak,
      maxCombo: stageCombo
    });
  }

  if (summary.allCleared) {
    lastSharePayload = {
      type: 'daily',
      dateKey,
      diffName: '每日 3 題全破',
      elapsedSec: summary.totalElapsedSec,
      maxCombo: summary.maxCombo,
      starRating: 4,
      starText: '★★★☆☆ ～ ★★★★★',
      streak: saveData.dailyTournament.streak,
      bestStreak: saveData.dailyTournament.bestStreak
    };
    if (!rec.submittedCloud) {
      rec.submittedCloud = true;
      await postToGas({
        action: 'submitDailyTournament',
        dateKey,
        playerUUID: saveData.playerUUID,
        nickname: saveData.nickname || '圍籬挑戰者',
        remainingSec: summary.totalRemainingSec,
        elapsedSec: summary.totalElapsedSec,
        avatarFrame: saveData.cosmetics?.activeFrame || 'none',
        badges: (saveData.cosmetics?.equippedBadges || []).slice(0, 3)
      });
    }
    trackEvent('daily_win', { dateKey, elapsedSec: summary.totalElapsedSec, streak: saveData.dailyTournament.streak });
  }

  persistSave();
  dailySession = null;

  if (!activeGame?._victoryFxPlayed) {
    playSfx('win');
    burstConfetti(summary.allCleared ? 52 : 34);
  } else {
    burstConfetti(22);
  }

  const nextUncleared = DAILY_SLOT_ORDER.find(dk => !rec[dk]?.cleared);
  if (typeof renderResultModalKpi === 'function') {
    if (summary.allCleared) {
      renderResultModalKpi({
        icon: 'calendar',
        title: '今日 3 題全破完賽',
        subtitle: `賽程 ${dateKey}・已登錄全服日榜並解鎖戰績圖卡`,
        kpis: [
          { label: '總耗時', value: formatSeconds(summary.totalElapsedSec), tone: 'primary' },
          { label: '連勝天數', value: `${saveData.dailyTournament.streak} 天` },
          { label: '金幣', value: `+${formatCompactNumber(totalCoins)}`, tone: 'accent' }
        ],
        xpEarned: totalXp,
        detailsHtml: `<div>• 本題「${rw.label}」+${rw.coins} 金幣・三題全破加碼 +${DAILY_FULL_CLEAR_BONUS_COINS} 金幣</div>`,
        showShare: true,
        primaryText: '查看日榜',
        onPrimary: () => {
          document.getElementById('resultModal').classList.remove('active');
          exitToLobby('daily');
          syncCloudLeaderboards(false);
        },
        secondaryText: '返回首頁',
        onSecondary: closeResultAndLobby
      });
    } else {
      renderResultModalKpi({
        icon: 'check-circle',
        title: `完成今日「${rw.label}」`,
        subtitle: streakJustLit
          ? `已點亮今日連續打卡（連勝 ${saveData.dailyTournament.streak} 天）・再破 ${3 - summary.clearedCount} 題入日榜`
          : `今日進度 ${summary.clearedCount}/3・三題全破後登錄全服日榜`,
        kpis: [
          { label: '本題耗時', value: formatSeconds(stageElapsed), tone: 'primary' },
          { label: '今日進度', value: `${summary.clearedCount} / 3` },
          { label: '金幣', value: `+${formatCompactNumber(totalCoins)}`, tone: 'accent' }
        ],
        xpEarned: totalXp,
        detailsHtml: `<div>• 三題全破再領 +${DAILY_FULL_CLEAR_BONUS_COINS} 金幣並解鎖無劇透每日圖卡。</div>`,
        showShare: false,
        primaryText: nextUncleared ? `挑戰 ${DAILY_SLOT_REWARDS[nextUncleared].label}` : '今日總覽',
        onPrimary: () => {
          document.getElementById('resultModal').classList.remove('active');
          if (nextUncleared) startDailySlot(nextUncleared);
          else exitToLobby('daily');
        },
        secondaryText: '今日總覽',
        onSecondary: () => {
          document.getElementById('resultModal').classList.remove('active');
          exitToLobby('daily');
        }
      });
    }
  }
  document.getElementById('resultModal').classList.add('active');
}

function startOnboardingIcebreaker() {
  const ob = ONBOARDING_PUZZLE;
  const hEdges = ob.fixedH.map(r => [...r]);
  const vEdges = ob.fixedV.map(r => [...r]);
  const clues = ob.fixedClues.map(r => [...r]);
  initGameSession({
    mode: 'onboarding',
    tutorialObj: ob,
    tutStepIdx: 0,
    diffKey: 'beginner',
    title: ob.title,
    tutorialHint: '3 步學會圍籬笆核心操作',
    rows: ob.rows,
    cols: ob.cols,
    solutionH: hEdges,
    solutionV: vEdges,
    clues,
    finalTimeSec: 180,
    starRating: 1,
    starText: '★☆☆☆☆',
    difficultyScore: 5,
    clueDensity: 0.55,
    bifurcationDepth: 0,
    baseRewardCoins: 200,
    coinMultiplier: 0
  });
}

function skipOnboarding() {
  saveData.onboardingDone = true;
  persistSave();
  exitToLobby('lobby');
  showToast('已進入大廳！隨時可從「技巧學院」重溫教學');
}

function startTutorial(tutId) {
  const tut = TUTORIAL_PUZZLES.find(t => t.id === tutId);
  if (!tut) return;

  let hEdges, vEdges, clues;
  if (tut.fixedClues && tut.fixedH && tut.fixedV) {
    hEdges = tut.fixedH.map(r => [...r]);
    vEdges = tut.fixedV.map(r => [...r]);
    clues = tut.fixedClues.map(r => [...r]);
  } else {
    const built = buildEdgesFromCorners(tut.rows, tut.cols, tut.corners);
    hEdges = built.hEdges;
    vEdges = built.vEdges;
    const full = computeFullClues(tut.rows, tut.cols, hEdges, vEdges);
    clues = full.map((row, r) => row.map((v, c) => tut.mask[r][c] ? v : -1));
  }

  let visibleClues = 0;
  clues.forEach(r => r.forEach(v => { if (v >= 0) visibleClues++; }));
  const clueDensity = Number((visibleClues / (tut.rows * tut.cols)).toFixed(3));
  const evalRes = evaluatePuzzleDifficulty(tut.rows, tut.cols, { clueDensity, bifurcationDepth: 0 }, 'beginner');

  initGameSession({
    mode: 'tutorial',
    tutorialObj: tut,
    tutStepIdx: 0,
    diffKey: 'beginner',
    title: tut.title,
    tutorialHint: tut.desc,
    rows: tut.rows,
    cols: tut.cols,
    solutionH: hEdges,
    solutionV: vEdges,
    clues,
    finalTimeSec: Math.max(180, evalRes.timeLimitSec),
    starRating: evalRes.starRating,
    starText: evalRes.starText,
    difficultyScore: evalRes.difficultyScore,
    clueDensity,
    bifurcationDepth: 0,
    baseRewardCoins: tut.reward,
    coinMultiplier: 0
  });
}

async function startDifficultyGame(diffKey) {
  const validKey = DIFFICULTY_CONFIG[diffKey] ? diffKey : 'beginner';
  saveData.lastDiffKey = validKey;
  persistSave();
  if (isStartingGame) return;
  isStartingGame = true;
  try {
    await ensurePuzzleBankLoaded(validKey);
  } finally {
    isStartingGame = false;
  }
  const pz = buildPuzzleInstance(validKey);
  const cfg = DIFFICULTY_CONFIG[validKey];
  initGameSession({
    mode: 'standard',
    diffKey: validKey,
    puzzleId: pz.puzzleId || '',
    rot: pz.rot ?? 0,
    flipH: pz.flipH ? 1 : 0,
    title: `${cfg.name} ${pz.rows}×${pz.cols}`,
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
    coinMultiplier: pz.coinMultiplier
  });
}

function initGameSession(cfg) {
  clearInterval(timerInterval);
  if (typeof cancelMultiplayerCountdown === 'function') cancelMultiplayerCountdown();
  if (typeof stopVictoryLoopEffect === 'function') stopVictoryLoopEffect();
  if (typeof clearEdgeAnimations === 'function') clearEdgeAnimations();
  if (typeof resetBoardView === 'function') resetBoardView(false);
  isDragging = false;
  lastDraggedEdgeKey = null;
  hoverEdge = null;
  activeGame = {
    ...cfg,
    playerH: Array.from({ length: cfg.rows + 1 }, () => Array(cfg.cols).fill(0)),
    playerV: Array.from({ length: cfg.rows }, () => Array(cfg.cols + 1).fill(0)),
    lockedH: Array.from({ length: cfg.rows + 1 }, () => Array(cfg.cols).fill(null)),
    lockedV: Array.from({ length: cfg.rows }, () => Array(cfg.cols + 1).fill(null)),
    cellShading: Array.from({ length: cfg.rows }, () => Array(cfg.cols).fill(0)),
    undoStack: [],
    redoStack: [],
    draftSnapshot: null,
    timeLeftSec: cfg.finalTimeSec,
    elapsedSec: 0,
    overtimeSec: 0,
    isOvertime: false,
    awaitingTimeCapsule: false,
    isPaused: false,
    solutionRevealed: false,
    usedItemsCount: 0,
    timeCapsuleUsed: 0,
    radarBox: null,
    errorHighlight: null,
    checkupReport: null,
    _prevBranchCount: 0,
    _prevPrematureLoop: false,
    _victoryAnimating: false,
    _victoryFxPlayed: false
  };

  const isMp = cfg.mode === 'multiplayer';
  const isDaily = cfg.mode === 'daily';
  const isTutorial = cfg.mode === 'tutorial';
  const isOnboarding = cfg.mode === 'onboarding';
  const isBlitz = cfg.mode === 'blitz';
  const isTower = cfg.mode === 'tower';
  resetComboState();
  activeGame.maxCombo = 0;
  activeGame.completedCluesSet = new Set();
  activeGame.freeHintUsed = false;
  activeGame.activeHint = null;
  updateGhostBanner();
  updateBlitzBanner();
  if (typeof updateTowerBanner === 'function') updateTowerBanner();
  const hintBannerEl = document.getElementById('hintBanner');
  if (hintBannerEl) hintBannerEl.classList.remove('active');
  if (!isTutorial && !isOnboarding && !isBlitz && !isTower) {
    trackEvent('game_start', { mode: cfg.mode, diff: cfg.diffKey, star: cfg.starRating || 0 });
  }
  const _tabArenaShow = document.getElementById('tabArena'); if (_tabArenaShow) _tabArenaShow.style.display = 'none';
  document.getElementById('arenaTitle').textContent = String(cfg.title || '').replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\s*/u, '');
  const metaChip = document.getElementById('arenaMetaChip');
  if (metaChip) {
    if (isOnboarding) metaChip.textContent = '新手上手';
    else if (isTutorial) metaChip.textContent = '技巧學院';
    else if (isTower) metaChip.textContent = `F${cfg.floorNum || 1}`;
    else metaChip.textContent = cfg.starRating ? '★'.repeat(Math.max(1, Math.min(5, cfg.starRating))) : '';
  }
  renderArenaDifficultyBar(cfg);

  document.getElementById('pauseShield').classList.remove('active');
  document.getElementById('mpWaitingShield').classList.remove('active');
  document.getElementById('draftBanner').classList.remove('active');
  document.getElementById('solutionBanner').classList.remove('active');
  closeCheckupPanel(false);

  const _bp = document.getElementById('btnPause');
  if (_bp) {
    _bp.style.display = (isMp || isDaily || isTutorial || isOnboarding || isBlitz) ? 'none' : 'inline-flex';
    _bp.innerHTML = uiIcon('pause', 15);
    _bp.title = '暫停';
  }
  const _skipOb = document.getElementById('btnSkipOnboarding');
  if (_skipOb) _skipOb.style.display = isOnboarding ? 'inline-flex' : 'none';
  const _menuBtn = document.getElementById('btnArenaMenu');
  if (_menuBtn) _menuBtn.style.display = isOnboarding ? 'none' : 'inline-flex';

  document.getElementById('timerBox').style.display = (isTutorial || isOnboarding) ? 'none' : 'inline-flex';
  document.getElementById('soloControlDeck').style.display = isMp ? 'none' : 'flex';
  document.getElementById('mpControlDeck').style.display = isMp ? 'flex' : 'none';

  const btnDraft = document.getElementById('btnDraft');
  const btnBag = document.getElementById('btnBag');
  const btnRevealSol = document.getElementById('btnRevealSol');
  const btnHint = document.getElementById('btnDeductiveHint');
  const btnTowerRescue = document.getElementById('btnTowerRescue');
  const btnTowerSkip = document.getElementById('btnTowerSkip');
  const btnMenuReset = document.getElementById('btnMenuResetBoard');
  const stickerWrap = document.getElementById('mpStickerWrap');

  if (btnDraft) btnDraft.style.display = (isTower || isOnboarding) ? 'none' : 'flex';
  if (btnBag) btnBag.style.display = (isDaily || isBlitz || isTower || isOnboarding || isTutorial) ? 'none' : 'flex';
  if (btnRevealSol) btnRevealSol.style.display = (isDaily || isBlitz || isTower || isMp || isOnboarding) ? 'none' : 'flex';
  if (btnHint) btnHint.style.display = (cfg.mode === 'standard') ? 'flex' : 'none';
  if (btnTowerRescue) btnTowerRescue.style.display = isTower ? 'flex' : 'none';
  if (btnTowerSkip) btnTowerSkip.style.display = isTower ? 'flex' : 'none';
  if (btnMenuReset) btnMenuReset.style.display = isOnboarding ? 'none' : 'flex';
  if (stickerWrap) stickerWrap.style.display = isMp ? 'block' : 'none';
  const stickerPop = document.getElementById('mpStickerPopover');
  if (stickerPop) stickerPop.classList.remove('active');

  const actionRow = document.getElementById('soloActionRow');
  actionRow.classList.remove('solo-6', 'solo-5', 'solo-4', 'solo-3');
  if (cfg.mode === 'standard') actionRow.classList.add('solo-5');
  else if (isTower) actionRow.classList.add('solo-4');
  else actionRow.classList.add('solo-3');

  setSoloControlsDisabled(false);

  if (isMp && mpMatch) {
    document.getElementById('btnMpHint').innerHTML = `${uiIcon('alert', 14)} 提示(${mpMatch.hintsRemaining})`;
    renderMultiplayerStandings();
  } else {
    document.getElementById('mpStandingsBar').classList.remove('active');
  }

  renderTutorialStepGuide();
  if (typeof updateDeductiveHintButtonUI === 'function') updateDeductiveHintButtonUI();
  if (typeof syncShadeModeButtonVisibility === 'function') syncShadeModeButtonVisibility();

  const assistCfg = getBoardAssist();
  setToolMode(assistCfg.inputMode === 'cycle' ? 'cycle' : 'line', false);
  updateDraftButtonUI();
  updateBagButtonUI();
  switchView('arena');

  requestAnimationFrame(() => {
    resizeCanvas();
    drawBoard();
  });

  timerInterval = setInterval(tickTimer, 1000);
  updateTimerUI();
}

function getCurrentTutorialStep() {
  if (!activeGame || (activeGame.mode !== 'tutorial' && activeGame.mode !== 'onboarding') || !activeGame.tutorialObj?.steps) return null;
  const steps = activeGame.tutorialObj.steps;
  const idx = Math.max(0, Math.min(steps.length - 1, activeGame.tutStepIdx || 0));
  return { step: steps[idx], idx, total: steps.length };
}

function getTutorialStepProgress(step) {
  if (!activeGame || !step || !step.targetEdges) return { done: 0, total: 0 };
  let done = 0;
  for (const [t, r, c, want] of step.targetEdges) {
    const cur = t === 'h' ? activeGame.playerH[r][c] : activeGame.playerV[r][c];
    if (cur === want) done++;
  }
  return { done, total: step.targetEdges.length };
}

function setTutorialStep(newIdx) {
  const info = getCurrentTutorialStep();
  if (!info) return;
  const clamped = Math.max(0, Math.min(info.total - 1, newIdx));
  if (clamped === activeGame.tutStepIdx) return;
  activeGame.tutStepIdx = clamped;
  renderTutorialStepGuide();
  requestAnimationFrame(() => {
    resizeCanvas();
    drawBoard();
  });
}

function checkTutorialStepAutoAdvance() {
  const info = getCurrentTutorialStep();
  if (!info || activeGame.solutionRevealed) return;
  const prog = getTutorialStepProgress(info.step);
  if (prog.total > 0 && prog.done === prog.total && info.idx < info.total - 1) {
    activeGame.tutStepIdx = info.idx + 1;
    showToast(`步驟 ${info.idx + 1} 完成，進入下一步`);
    requestAnimationFrame(() => {
      resizeCanvas();
      drawBoard();
    });
  }
  renderTutorialStepGuide();
}

function confirmRevealSolution() {
  closeModal('confirmSolutionModal');
  if (!activeGame || activeGame.solutionRevealed) return;

  clearInterval(timerInterval);
  activeGame.solutionRevealed = true;
  activeGame.draftSnapshot = null;
  document.getElementById('draftBanner').classList.remove('active');
  document.getElementById('btnPause').style.display = 'none';

  activeGame.playerH = activeGame.solutionH.map(row => row.map(v => (v === 1 ? 1 : 0)));
  activeGame.playerV = activeGame.solutionV.map(row => row.map(v => (v === 1 ? 1 : 0)));
  activeGame.lockedH = Array.from({ length: activeGame.rows + 1 }, () => Array(activeGame.cols).fill(null));
  activeGame.lockedV = Array.from({ length: activeGame.rows }, () => Array(activeGame.cols + 1).fill(null));

  setSoloControlsDisabled(true);

  const nextBtn = document.getElementById('btnNextAfterSolution');
  if (activeGame.mode === 'tutorial') {
    const curTutIdx = TUTORIAL_PUZZLES.findIndex(t => t.id === activeGame.tutorialObj.id);
    const nextTut = TUTORIAL_PUZZLES.slice(curTutIdx + 1).find(t => !saveData.tutorialCompleted.includes(t.id))
      || TUTORIAL_PUZZLES.find(t => t.id !== activeGame.tutorialObj.id && !saveData.tutorialCompleted.includes(t.id));
    nextBtn.style.display = nextTut ? 'inline-block' : 'none';
    nextBtn.textContent = '下一關 →';
    nextBtn.onclick = () => {
      if (nextTut) startTutorial(nextTut.id);
    };
  } else {
    nextBtn.style.display = 'inline-block';
    nextBtn.textContent = '下一題 →';
    nextBtn.onclick = playNextSameMode;
  }

  document.getElementById('solutionBanner').classList.add('active');
  showToast('📖 已公布正解（本題不算分、不計入戰績與金幣）');

  requestAnimationFrame(() => {
    resizeCanvas();
    drawBoard();
  });
}

function openTimeCapsulePrompt() {
  if (!activeGame) return;
  activeGame.awaitingTimeCapsule = true;
  activeGame.isPaused = true;
  const tcItem = SHOP_ITEMS.find(i => i.key === 'timeCapsule') || { price: 90 };
  const owned = saveData.inventory.timeCapsule || 0;
  const canUseLimit = activeGame.timeCapsuleUsed < 2;
  const remUses = Math.max(0, 2 - activeGame.timeCapsuleUsed);
  const descEl = document.getElementById('timeCapsulePromptDesc');
  const metaEl = document.getElementById('timeCapsulePromptMeta');
  const useBtn = document.getElementById('btnUseTimeCapsulePrompt');

  if (!canUseLimit) {
    descEl.textContent = '本局倒數已歸零，且時間膠囊已達單局使用上限（2 次），無法再加時。';
    metaEl.innerHTML = `<div>目前時間膠囊庫存：<strong>${formatCompactNumber(owned)}</strong> 個</div>`;
    useBtn.style.display = 'none';
  } else {
    useBtn.style.display = 'inline-flex';
    if (owned > 0) {
      descEl.textContent = '本局倒數已歸零，是否立即使用 1 個「時間膠囊」增加 60 秒繼續解題？';
      metaEl.innerHTML = `
        <div>目前庫存：<strong>${formatCompactNumber(owned)}</strong> 個｜本局剩餘可用：<strong>${remUses}</strong> 次</div>
      `;
      useBtn.disabled = false;
      useBtn.innerHTML = '⏳ 使用時間膠囊 (+60 秒)';
    } else {
      const hasCoins = saveData.coins >= tcItem.price;
      descEl.textContent = '本局倒數已歸零！目前背包內沒有時間膠囊，是否直接花費金幣購買並使用（+60 秒）？';
      metaEl.innerHTML = `
        <div>目前金幣：<strong>${formatCompactNumber(saveData.coins)}</strong>｜道具價格：<strong>${tcItem.price}</strong> 金幣</div>
        <div>本局剩餘可用：<strong>${remUses}</strong> 次${hasCoins ? '' : '（<span style="color:var(--danger);font-weight:700;">金幣不足</span>）'}</div>
      `;
      useBtn.disabled = !hasCoins;
      useBtn.innerHTML = `${COIN_SVG} 花費 ${tcItem.price} 金幣購買並使用 (+60 秒)`;
    }
  }
  document.getElementById('timeCapsulePromptModal').classList.add('active');
}

function acceptTimeCapsulePrompt() {
  if (!activeGame) return;
  if (activeGame.timeCapsuleUsed >= 2) {
    showToast('本局時間膠囊已達使用上限（2 次）！');
    return;
  }
  const tcItem = SHOP_ITEMS.find(i => i.key === 'timeCapsule') || { price: 90 };
  const owned = saveData.inventory.timeCapsule || 0;
  if (owned > 0) {
    saveData.inventory.timeCapsule = owned - 1;
    showToast('⏳ 已使用時間膠囊，剩餘時間 +60 秒！');
  } else {
    if (saveData.coins < tcItem.price) {
      showToast(`金幣不足（需要 ${tcItem.price} 金幣）！`);
      return;
    }
    saveData.coins -= tcItem.price;
    showToast(`⏳ 已花費 ${tcItem.price} 金幣購買並使用時間膠囊，+60 秒！`);
  }
  activeGame.timeLeftSec += 60;
  activeGame.timeCapsuleUsed++;
  activeGame.usedItemsCount++;
  activeGame.awaitingTimeCapsule = false;
  activeGame.isPaused = false;
  persistSave();
  closeModal('timeCapsulePromptModal');
  updateTimerUI();
}

function declineTimeCapsulePrompt() {
  closeModal('timeCapsulePromptModal');
  if (!activeGame) return;
  activeGame.awaitingTimeCapsule = false;
  clearInterval(timerInterval);

  const g = activeGame;
  const elapsedSec = Math.max(0, g.elapsedSec || 0);
  const cfg = DIFFICULTY_CONFIG[g.diffKey];
  const titleLabel = g.mode === 'tutorial' ? g.tutorialObj?.title || '教學關卡' : `${cfg?.name || ''}謎題`;

  if (typeof renderResultModalKpi === 'function') {
    renderResultModalKpi({
      icon: 'hourglass',
      title: '時間到，遊戲結束',
      subtitle: `${titleLabel}未於限時內完成`,
      kpis: [
        { label: '耗時', value: formatSeconds(elapsedSec), tone: 'primary' },
        { label: '膠囊使用', value: `${g.timeCapsuleUsed}/2` },
        { label: '目前金幣', value: formatCompactNumber(saveData.coins), tone: 'accent' }
      ],
      showShare: false,
      primaryText: '重新挑戰',
      onPrimary: playNextSameMode,
      secondaryText: '返回大廳',
      onSecondary: closeResultAndLobby
    });
  }
  document.getElementById('resultModal').classList.add('active');
}

function tickTimer() {
  if (!activeGame || activeGame.isPaused || activeGame.awaitingTimeCapsule || activeGame.solutionRevealed || activeGame._victoryAnimating) return;

  if (activeGame.mode === 'multiplayer') {
    stepBotsSimulation();
    const me = mpMatch?.participants.find(p => p.isMe);
    if (me && !me.finishedAll) {
      if (activeGame.timeLeftSec > 0) {
        activeGame.timeLeftSec--;
        activeGame.elapsedSec = (activeGame.elapsedSec || 0) + 1;
        if (activeGame.timeLeftSec === 0) {
          showToast('⏰ 本題倒數歸零！自動跳轉下一題');
          advanceMultiplayerPlayerStage(0);
          return;
        }
      }
    }
    updateTimerUI();
    return;
  }

  if (activeGame.mode === 'blitz') {
    if (activeGame.timeLeftSec > 0) {
      activeGame.timeLeftSec--;
      activeGame.elapsedSec = (activeGame.elapsedSec || 0) + 1;
      if (activeGame.timeLeftSec <= 10 && activeGame.timeLeftSec > 0) {
        playSfx('tick');
      }
      if (activeGame.timeLeftSec === 0) {
        updateTimerUI();
        finishBlitzMode();
        return;
      }
    }
    updateTimerUI();
    return;
  }

  if (activeGame.mode === 'daily') {
    if (activeGame.timeLeftSec > 0) {
      activeGame.timeLeftSec--;
      activeGame.elapsedSec = (activeGame.elapsedSec || 0) + 1;
      if (activeGame.timeLeftSec === 0) {
        activeGame.isOvertime = true;
        showToast('已超過建議時間，進入加時（總耗時仍照常計入日榜）');
      }
    } else {
      activeGame.isOvertime = true;
      activeGame.overtimeSec = (activeGame.overtimeSec || 0) + 1;
      activeGame.elapsedSec = (activeGame.elapsedSec || 0) + 1;
    }
    saveDailyInProgress();
    updateTimerUI();
    return;
  }

  if (activeGame.mode === 'tower') {
    if (activeGame.timeLeftSec > 0) {
      activeGame.timeLeftSec--;
      activeGame.elapsedSec = (activeGame.elapsedSec || 0) + 1;
      if (activeGame.timeLeftSec <= 10 && activeGame.timeLeftSec > 0) {
        playSfx('tick');
      }
      if (activeGame.timeLeftSec === 0) {
        updateTimerUI();
        triggerHaptic([30, 40, 30]);
        if (typeof openTowerTimeoutModal === 'function') openTowerTimeoutModal();
        return;
      }
      if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
    }
    updateTimerUI();
    return;
  }

  if (activeGame.mode === 'tutorial' || activeGame.mode === 'onboarding') {
    const now = Date.now();
    if (activeGame.radarBox && now > activeGame.radarBox.expiresAt) {
      activeGame.radarBox = null;
      scheduleDrawBoard();
    }
    return;
  }

  if (activeGame.timeLeftSec > 0) {
    activeGame.timeLeftSec--;
    activeGame.elapsedSec = (activeGame.elapsedSec || 0) + 1;
    if (activeGame.timeLeftSec === 0) {
      updateTimerUI();
      triggerHaptic([30, 40, 30]);
      openTimeCapsulePrompt();
      return;
    }
  }
  updateTimerUI();
  updateGhostBanner();

  const now = Date.now();
  if (activeGame.radarBox && now > activeGame.radarBox.expiresAt) {
    activeGame.radarBox = null;
    scheduleDrawBoard();
  }
  if (activeGame.activeHint && now > activeGame.activeHint.expiresAt && typeof dismissActiveHint === 'function') {
    dismissActiveHint();
  }
}

function formatSeconds(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function togglePause() {
  if (!activeGame || activeGame.mode === 'multiplayer' || activeGame.mode === 'daily' || activeGame.mode === 'tutorial' || activeGame.mode === 'onboarding' || activeGame.solutionRevealed) return;
  activeGame.isPaused = !activeGame.isPaused;
  const shield = document.getElementById('pauseShield');
  const btn = document.getElementById('btnPause');
  if (activeGame.isPaused) {
    shield.classList.add('active');
    btn.innerHTML = uiIcon('play', 15);
    btn.title = '繼續';
  } else {
    shield.classList.remove('active');
    btn.innerHTML = uiIcon('pause', 15);
    btn.title = '暫停';
  }
  saveDailyInProgress();
}

function setToolMode(mode, persistChoice = true) {
  const assist = getBoardAssist();
  const allowedShade = Boolean(assist.enableCellShading);
  const validMode = (mode === 'cross' || mode === 'cycle' || (mode === 'shade' && allowedShade)) ? mode : 'line';
  toolMode = validMode;
  ['modeLineBtn', 'mpModeLineBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('active', validMode === 'line');
  });
  ['modeCrossBtn', 'mpModeCrossBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('active', validMode === 'cross');
  });
  ['modeCycleBtn', 'mpModeCycleBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('active', validMode === 'cycle');
  });
  ['modeShadeBtn', 'mpModeShadeBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('active', validMode === 'shade');
  });
  if (persistChoice && validMode !== 'shade') {
    assist.inputMode = validMode === 'cycle' ? 'cycle' : 'dual';
    persistSave();
  }
  if (typeof renderBoardSettingsUI === 'function') {
    renderBoardSettingsUI();
  }
  if (hoverEdge) scheduleDrawBoard();
}

function syncErrorStateSnapshot() {
  if (!activeGame) return;
  const st = analyzeBoardState();
  activeGame._prevBranchCount = st.branchVertices.length;
  activeGame._prevPrematureLoop = Boolean(st.prematureLoop);
}

function cloneEdges(h, v, shading = null) {
  const snap = { h: h.map(r => [...r]), v: v.map(r => [...r]) };
  if (Array.isArray(shading)) {
    snap.s = shading.map(r => [...r]);
  }
  return snap;
}

function reapplyLockedEdges() {
  if (!activeGame) return;
  const { rows, cols, playerH, playerV, lockedH, lockedV } = activeGame;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (lockedH[r][c] === 'reveal') playerH[r][c] = 1;
      else if (lockedH[r][c] === 'mine') playerH[r][c] = 2;
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (lockedV[r][c] === 'reveal') playerV[r][c] = 1;
      else if (lockedV[r][c] === 'mine') playerV[r][c] = 2;
    }
  }
}

function pushUndoSnapshot() {
  activeGame.undoStack.push(cloneEdges(activeGame.playerH, activeGame.playerV, activeGame.cellShading));
  if (activeGame.undoStack.length > 80) activeGame.undoStack.shift();
  activeGame.redoStack = [];
}

function undoMove() {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed || activeGame.undoStack.length === 0) return;
  if (typeof clearEdgeAnimations === 'function') clearEdgeAnimations();
  activeGame.redoStack.push(cloneEdges(activeGame.playerH, activeGame.playerV, activeGame.cellShading));
  const prev = activeGame.undoStack.pop();
  activeGame.playerH = prev.h;
  activeGame.playerV = prev.v;
  if (Array.isArray(prev.s)) activeGame.cellShading = prev.s;
  reapplyLockedEdges();
  syncErrorStateSnapshot();
  updateMyMultiplayerProgress();
  saveDailyInProgress();
  if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
  drawBoard();
}

function redoMove() {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed || activeGame.redoStack.length === 0) return;
  if (typeof clearEdgeAnimations === 'function') clearEdgeAnimations();
  activeGame.undoStack.push(cloneEdges(activeGame.playerH, activeGame.playerV, activeGame.cellShading));
  const next = activeGame.redoStack.pop();
  activeGame.playerH = next.h;
  activeGame.playerV = next.v;
  if (Array.isArray(next.s)) activeGame.cellShading = next.s;
  reapplyLockedEdges();
  syncErrorStateSnapshot();
  updateMyMultiplayerProgress();
  saveDailyInProgress();
  if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
  drawBoard();
}

function hasUserBoardMarks() {
  if (!activeGame) return false;
  const { rows, cols, playerH, playerV, lockedH, lockedV, cellShading } = activeGame;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (playerH[r][c] !== 0 && !lockedH[r][c]) return true;
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (playerV[r][c] !== 0 && !lockedV[r][c]) return true;
    }
  }
  if (Array.isArray(cellShading)) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (cellShading[r]?.[c]) return true;
      }
    }
  }
  return false;
}

function performBoardReset() {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed) return;
  if (typeof clearEdgeAnimations === 'function') clearEdgeAnimations();
  pushUndoSnapshot();
  activeGame.playerH = Array.from({ length: activeGame.rows + 1 }, () => Array(activeGame.cols).fill(0));
  activeGame.playerV = Array.from({ length: activeGame.rows }, () => Array(activeGame.cols + 1).fill(0));
  activeGame.cellShading = Array.from({ length: activeGame.rows }, () => Array(activeGame.cols).fill(0));
  reapplyLockedEdges();
  activeGame.draftSnapshot = null;
  activeGame.completedCluesSet = new Set();
  resetComboState();
  syncErrorStateSnapshot();
  document.getElementById('draftBanner').classList.remove('active');
  updateDraftButtonUI();
  updateMyMultiplayerProgress();
  saveDailyInProgress();
  if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
  requestAnimationFrame(() => {
    resizeCanvas();
    drawBoard();
  });
  showToast('已清空玩家線段（道具鎖定標記已保留，可按復原救回）');
}

function resetBoardConfirm() {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed) return;
  if (!hasUserBoardMarks()) {
    showToast('目前盤面已是空的');
    return;
  }
  if (typeof openConfirmSheet === 'function') {
    openConfirmSheet({
      title: '確定要清空盤面嗎？',
      desc: '將清除目前所有已畫實線、叉叉與填色標記（道具鎖定邊會保留，也可隨時按「復原」救回）。',
      confirmText: '確定清空',
      isDanger: true,
      onConfirm: performBoardReset
    });
    return;
  }
  performBoardReset();
}

/**
 * ============================================================================
 * 6. DRAFT CHECKPOINT (FREE BUILT-IN)
 * ============================================================================
 */

function handleDraftButton() {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed || activeGame.mode === 'multiplayer' || activeGame.mode === 'tower' || activeGame.mode === 'onboarding') return;

  if (!activeGame.draftSnapshot) {
    activeGame.draftSnapshot = cloneEdges(activeGame.playerH, activeGame.playerV, activeGame.cellShading);
    document.getElementById('draftBanner').classList.add('active');
    updateDraftButtonUI();
    saveDailyInProgress();
    requestAnimationFrame(() => {
      resizeCanvas();
      drawBoard();
    });
    showToast('已建立試錯點！後續畫線將以虛線標示，隨時可一鍵回溯');
  } else {
    rollbackDraft();
  }
}

function rollbackDraft() {
  if (!activeGame || !activeGame.draftSnapshot) return;
  if (typeof clearEdgeAnimations === 'function') clearEdgeAnimations();
  pushUndoSnapshot();
  activeGame.playerH = activeGame.draftSnapshot.h.map(r => [...r]);
  activeGame.playerV = activeGame.draftSnapshot.v.map(r => [...r]);
  if (Array.isArray(activeGame.draftSnapshot.s)) {
    activeGame.cellShading = activeGame.draftSnapshot.s.map(r => [...r]);
  }
  reapplyLockedEdges();
  activeGame.draftSnapshot = null;
  syncErrorStateSnapshot();
  document.getElementById('draftBanner').classList.remove('active');
  updateDraftButtonUI();
  saveDailyInProgress();
  requestAnimationFrame(() => {
    resizeCanvas();
    drawBoard();
  });
  showToast('已一鍵回溯至試錯點狀態');
}

/**
 * ============================================================================
 * 7. BOARD TOPOLOGY ANALYSIS & VICTORY HANDLER
 * ============================================================================
 */
function analyzeBoardState() {
  const { rows, cols, playerH, playerV, clues } = activeGame;
  const clueStatus = Array.from({ length: rows }, () => Array(cols).fill('normal'));
  let allCluesSatisfied = true;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const target = clues[r][c];
      if (target < 0) continue;
      const cnt = (playerH[r][c] === 1 ? 1 : 0)
                + (playerH[r + 1][c] === 1 ? 1 : 0)
                + (playerV[r][c] === 1 ? 1 : 0)
                + (playerV[r][c + 1] === 1 ? 1 : 0);
      if (cnt === target) clueStatus[r][c] = 'done';
      else if (cnt > target) {
        clueStatus[r][c] = 'error';
        allCluesSatisfied = false;
      } else {
        allCluesSatisfied = false;
      }
    }
  }

  const adj = new Map();
  const addEdge = (u, v, edgeKey) => {
    if (!adj.has(u)) adj.set(u, []);
    if (!adj.has(v)) adj.set(v, []);
    adj.get(u).push({ to: v, edgeKey });
    adj.get(v).push({ to: u, edgeKey });
  };

  let totalSolidEdges = 0;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (playerH[r][c] === 1) {
        totalSolidEdges++;
        addEdge(`${r},${c}`, `${r},${c + 1}`, `h:${r},${c}`);
      }
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (playerV[r][c] === 1) {
        totalSolidEdges++;
        addEdge(`${r},${c}`, `${r + 1},${c}`, `v:${r},${c}`);
      }
    }
  }

  const branchVertices = [];
  const looseEndVertices = [];
  let hasDegreeOne = false;
  for (const [vKey, neighbors] of adj.entries()) {
    if (neighbors.length > 2) {
      const [vr, vc] = vKey.split(',').map(Number);
      branchVertices.push({ r: vr, c: vc });
    } else if (neighbors.length === 1) {
      hasDegreeOne = true;
      const [vr, vc] = vKey.split(',').map(Number);
      looseEndVertices.push({ r: vr, c: vc });
    }
  }

  const compList = [];
  let closedLoopCount = 0;
  const visited = new Set();
  for (const startNode of adj.keys()) {
    if (visited.has(startNode)) continue;
    const queue = [startNode];
    visited.add(startNode);
    const nodes = [];
    const edgeSet = new Set();
    let allDegTwo = true;
    while (queue.length > 0) {
      const curr = queue.shift();
      nodes.push(curr);
      const nbrs = adj.get(curr);
      if (nbrs.length !== 2) allDegTwo = false;
      for (const { to, edgeKey } of nbrs) {
        edgeSet.add(edgeKey);
        if (!visited.has(to)) {
          visited.add(to);
          queue.push(to);
        }
      }
    }
    if (allDegTwo) closedLoopCount++;
    compList.push({ nodes, edges: Array.from(edgeSet), isClosed: allDegTwo });
  }

  const components = compList.length;
  const isSingleClosedLoop = totalSolidEdges >= 4 && components === 1 && !hasDegreeOne && branchVertices.length === 0;
  const prematureLoop = closedLoopCount >= 1 && (!isSingleClosedLoop || !allCluesSatisfied);
  const isWin = isSingleClosedLoop && allCluesSatisfied;

  // Largest component gets index 0 so primary line keeps the theme's main color
  compList.sort((a, b) => b.edges.length - a.edges.length);
  const edgeComponentMap = new Map();
  const prematureLoopEdges = new Set();
  compList.forEach((comp, idx) => {
    for (const ek of comp.edges) {
      edgeComponentMap.set(ek, idx);
      if (prematureLoop && comp.isClosed) {
        prematureLoopEdges.add(ek);
      }
    }
  });

  return {
    clueStatus,
    branchVertices,
    looseEndVertices,
    edgeComponentMap,
    componentCount: components,
    prematureLoop,
    prematureLoopEdges,
    isWin
  };
}

function extractOrderedLoopPoints(rows, cols, hEdges, vEdges) {
  const adj = new Map();
  const addUndir = (u, v) => {
    if (!adj.has(u)) adj.set(u, []);
    if (!adj.has(v)) adj.set(v, []);
    adj.get(u).push(v);
    adj.get(v).push(u);
  };
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (hEdges[r][c] === 1) addUndir(`${r},${c}`, `${r},${c + 1}`);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (vEdges[r][c] === 1) addUndir(`${r},${c}`, `${r + 1},${c}`);
    }
  }
  if (adj.size < 4) return [];

  const keys = Array.from(adj.keys()).sort((a, b) => {
    const [ar, ac] = a.split(',').map(Number);
    const [br, bc] = b.split(',').map(Number);
    return ar !== br ? ar - br : ac - bc;
  });
  const start = keys[0];
  const pts = [];
  let prev = null;
  let curr = start;
  const maxSteps = adj.size + 4;

  for (let i = 0; i < maxSteps; i++) {
    const [vr, vc] = curr.split(',').map(Number);
    pts.push({ r: vr, c: vc });
    const nbrs = adj.get(curr) || [];
    if (nbrs.length !== 2) break;
    const nxt = nbrs[0] === prev ? nbrs[1] : nbrs[0];
    prev = curr;
    curr = nxt;
    if (curr === start) {
      const [sr, sc] = start.split(',').map(Number);
      pts.push({ r: sr, c: sc });
      break;
    }
  }
  return pts;
}

function handlePuzzleVictory() {
  if (!activeGame || activeGame.solutionRevealed) return;

  if (activeGame.mode === 'multiplayer') {
    advanceMultiplayerPlayerStage(activeGame.timeLeftSec);
    return;
  }

  if (activeGame.mode === 'daily') {
    advanceDailyTournamentStage(activeGame.timeLeftSec);
    return;
  }

  if (activeGame.mode === 'blitz') {
    advanceBlitzStage();
    return;
  }

  if (activeGame.mode === 'tower') {
    if (typeof advanceTowerFloor === 'function') advanceTowerFloor();
    return;
  }

  clearInterval(timerInterval);
  const g = activeGame;
  let breakdownHtml = '';
  let earnedCoins = 0;
  const nextBtn = document.getElementById('btnNextChallenge');
  nextBtn.style.display = 'inline-flex';
  nextBtn.onclick = playNextSameMode;
  document.getElementById('resEmoji').innerHTML = uiIcon('sparkles', 32);

  if (g.mode === 'onboarding') {
    const isFirst = !saveData.onboardingDone;
    saveData.onboardingDone = true;
    if (isFirst) {
      earnedCoins = 200;
      saveData.coins += earnedCoins;
      addPlayerXp(30);
    }
    if (typeof recordProgressionEvent === 'function') {
      recordProgressionEvent('first_loop', { firstTime: isFirst });
    }
    if (typeof renderResultModalKpi === 'function') {
      renderResultModalKpi({
        icon: 'sparkles',
        title: '歡迎來到【無限數迴】圍籬笆！',
        subtitle: '你已掌握核心操作，可以隨時自由挑戰全難度或與好友對決。',
        kpis: [
          { label: '迎新禮金', value: isFirst ? '+200' : '已領取', tone: 'accent' },
          { label: '解鎖難度', value: '全開放', tone: 'primary' },
          { label: '總金幣', value: formatCompactNumber(saveData.coins) }
        ],
        xpEarned: isFirst ? 30 : 0,
        detailsHtml: `<div>• 隨時可在首頁「技巧學院」學習更多經典定式。</div>`,
        showShare: false,
        primaryText: '進入大廳開玩',
        onPrimary: closeResultAndLobby,
        secondaryText: '再練一次',
        onSecondary: () => {
          document.getElementById('resultModal').classList.remove('active');
          startOnboardingIcebreaker();
        }
      });
    }
  } else if (g.mode === 'tutorial') {
    const isFirstTime = !saveData.tutorialCompleted.includes(g.tutorialObj.id);
    if (isFirstTime) {
      saveData.tutorialCompleted.push(g.tutorialObj.id);
      earnedCoins = g.tutorialObj.reward;
      saveData.coins += earnedCoins;
    } else {
      earnedCoins = 0;
    }
    if (typeof recordProgressionEvent === 'function') {
      recordProgressionEvent('academy_complete', { tutId: g.tutorialObj.id, firstTime: isFirstTime });
    }

    const remainingTut = TUTORIAL_PUZZLES.find(t => !saveData.tutorialCompleted.includes(t.id));
    const doneTutCount = TUTORIAL_PUZZLES.filter(t => saveData.tutorialCompleted.includes(t.id)).length;
    if (typeof renderResultModalKpi === 'function') {
      renderResultModalKpi({
        icon: 'graduation',
        title: `完成「${g.tutorialObj.title}」`,
        subtitle: !isFirstTime
          ? '已完成重複練習（新手任務獎勵僅限首次領取）'
          : (remainingTut ? '已掌握此技巧，獎勵已發放！' : '恭喜完成技巧學院全部課程！'),
        kpis: [
          { label: '完成進度', value: `${doneTutCount}/${TUTORIAL_PUZZLES.length}`, tone: 'primary' },
          { label: '金幣獎勵', value: `+${earnedCoins}`, tone: 'accent' },
          { label: '總金幣', value: formatCompactNumber(saveData.coins) }
        ],
        detailsHtml: `<div>• 可隨時從首頁「技巧學院」重溫此定式。</div>`,
        showShare: false,
        primaryText: remainingTut ? '下一課程' : '回到大廳',
        onPrimary: remainingTut ? playNextSameMode : closeResultAndLobby,
        secondaryText: '返回大廳',
        onSecondary: closeResultAndLobby
      });
    }
  } else {
    const cfg = DIFFICULTY_CONFIG[g.diffKey];
    const remSec = g.isOvertime ? 0 : g.timeLeftSec;
    const basePay = typeof g.baseRewardCoins === 'number' ? g.baseRewardCoins : cfg.baseCoins;
    const mult = typeof g.coinMultiplier === 'number' ? g.coinMultiplier : cfg.coinMultiplier;
    const speedBonus = Math.floor(remSec * mult);
    const noItemBonus = g.usedItemsCount === 0 ? Math.round((basePay + speedBonus) * 0.2) : 0;
    earnedCoins = basePay + speedBonus + noItemBonus;
    const earnedXp = ({ beginner: 25, normal: 45, hard: 80, master: 130 }[g.diffKey] || 25) + (g.usedItemsCount === 0 ? 10 : 0);

    saveData.coins += earnedCoins;
    addPlayerXp(earnedXp);
    const elapsedSec = Math.max(0, typeof g.elapsedSec === 'number' ? g.elapsedSec : (g.finalTimeSec - remSec));
    const st = saveData.stats[g.diffKey];
    st.cleared += 1;
    st.totalRemainingSec += remSec;
    if (remSec > st.bestRemainingSec) st.bestRemainingSec = remSec;
    st.totalElapsedSec = (st.totalElapsedSec || 0) + elapsedSec;
    if (!st.bestElapsedSec || elapsedSec < st.bestElapsedSec) st.bestElapsedSec = elapsedSec;

    uploadSoloStatToCloud(g.diffKey, elapsedSec);
    trackEvent('game_win', { mode: 'standard', diff: g.diffKey, elapsedSec });
    if (typeof recordProgressionEvent === 'function') {
      recordProgressionEvent('solo_win', {
        diffKey: g.diffKey,
        elapsedSec,
        maxCombo: g.maxCombo || 0,
        usedItems: g.usedItemsCount || 0
      });
    }

    const beatGhostText = (activeGhostChallenge && activeGhostChallenge.targetSec > 0)
      ? (elapsedSec < activeGhostChallenge.targetSec
        ? `<div style="color:var(--success); font-weight:800; margin-top:4px;">擊敗好友 ${escapeHtml(activeGhostChallenge.name)}（快了 ${formatSeconds(activeGhostChallenge.targetSec - elapsedSec)}）</div>`
        : `<div style="color:var(--primary); font-weight:700; margin-top:4px;">好友 ${escapeHtml(activeGhostChallenge.name)} 紀錄為 ${formatSeconds(activeGhostChallenge.targetSec)}，再試一次就能超越</div>`)
      : '';
    lastSharePayload = {
      type: 'solo',
      diffKey: g.diffKey,
      diffName: cfg.name,
      rows: g.rows,
      cols: g.cols,
      puzzleId: g.puzzleId || '',
      rot: g.rot ?? 0,
      flipH: g.flipH ? 1 : 0,
      elapsedSec,
      maxCombo: g.maxCombo || 0,
      starRating: g.starRating || 3,
      starText: g.starText || '',
      streak: Number(saveData.dailyTournament?.streak || 0),
      bestStreak: Number(saveData.dailyTournament?.bestStreak || 0)
    };

    breakdownHtml = `
      <div>• 基礎獎勵 <strong>+${formatCompactNumber(basePay)}</strong>・速度加成 <strong>+${formatCompactNumber(speedBonus)}</strong>・無道具 <strong>+${formatCompactNumber(noItemBonus)}</strong></div>
      ${beatGhostText}
    `;

    if (typeof renderResultModalKpi === 'function') {
      renderResultModalKpi({
        icon: 'sparkles',
        title: `${cfg.name}謎題破關成功`,
        subtitle: g.isOvertime
          ? `加時破關・${g.starText || ''}（加時 ${formatSeconds(g.overtimeSec)}）`
          : `${cfg.name} ${g.rows}×${g.cols}・${g.starText || ''}`,
        kpis: [
          { label: '耗時', value: formatSeconds(elapsedSec), tone: 'primary' },
          { label: '最高連擊', value: (g.maxCombo || 0) > 0 ? `${g.maxCombo}×` : '—' },
          { label: '金幣', value: `+${formatCompactNumber(earnedCoins)}`, tone: 'accent' }
        ],
        xpEarned: earnedXp,
        detailsHtml: breakdownHtml,
        showShare: true,
        primaryText: '再來一題',
        onPrimary: playNextSameMode,
        secondaryText: '返回大廳',
        onSecondary: closeResultAndLobby
      });
    }
  }

  if (!g._victoryFxPlayed) {
    playSfx('win');
    burstConfetti(38);
  }
  persistSave();
  document.getElementById('resultModal').classList.add('active');
}

function closeResultAndLobby() {
  document.getElementById('resultModal').classList.remove('active');
  exitToLobby('lobby');
}

function playNextSameMode() {
  document.getElementById('resultModal').classList.remove('active');
  if (!activeGame) return;
  if (activeGame.mode === 'tutorial') {
    const nextTut = TUTORIAL_PUZZLES.find(t => !saveData.tutorialCompleted.includes(t.id));
    if (nextTut) startTutorial(nextTut.id);
    else exitToLobby('lobby');
  } else if (activeGame.mode === 'blitz') {
    startBlitzMode(activeGame.diffKey || 'beginner');
  } else if (activeGame.mode === 'tower' && typeof startTowerRun === 'function') {
    startTowerRun(true);
  } else {
    activeGhostChallenge = null;
    trackEvent('game_retry', { diff: activeGame.diffKey });
    startDifficultyGame(activeGame.diffKey);
  }
}

function confirmExitArena() {
  if (!activeGame) {
    exitToLobby('lobby');
    return;
  }
  const mode = activeGame.mode;
  const targetView = mode === 'multiplayer' ? 'multiplayer' : (mode === 'daily' ? 'daily' : 'lobby');
  if (activeGame.solutionRevealed || mode === 'tutorial' || mode === 'onboarding') {
    exitToLobby(targetView);
    return;
  }
  if (mode === 'standard' && (!activeGame.undoStack || activeGame.undoStack.length === 0)) {
    exitToLobby(targetView);
    return;
  }
  if (mode === 'daily' || mode === 'tower') {
    saveDailyInProgress();
    if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
    if (typeof openConfirmSheet === 'function') {
      openConfirmSheet({
        title: '暫時離開挑戰？',
        desc: '系統已自動保存目前的盤面與剩餘時間，稍後隨時可以回來繼續挑戰。',
        confirmText: '暫離返回',
        isDanger: false,
        onConfirm: () => exitToLobby(targetView)
      });
      return;
    }
    exitToLobby(targetView);
    return;
  }
  const desc = (mode === 'blitz' || mode === 'multiplayer')
    ? '中途離開競賽後，本場進度與成績將不會保留。'
    : '離開後本局尚未完成的盤面進度將不會保留。';
  if (typeof openConfirmSheet === 'function') {
    openConfirmSheet({
      title: '確定要離開目前對局嗎？',
      desc,
      confirmText: '確定離開',
      isDanger: true,
      onConfirm: () => exitToLobby(targetView)
    });
    return;
  }
  exitToLobby(targetView);
}

function exitToLobby(targetView = 'lobby') {
  saveDailyInProgress();
  if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
  clearInterval(timerInterval);
  clearInterval(mpSyncTimer);
  if (typeof cancelMultiplayerCountdown === 'function') cancelMultiplayerCountdown();
  if (typeof stopVictoryLoopEffect === 'function') stopVictoryLoopEffect();
  if (typeof clearEdgeAnimations === 'function') clearEdgeAnimations();
  if (typeof resetBoardView === 'function') resetBoardView(false);
  isDragging = false;
  lastDraggedEdgeKey = null;
  hoverEdge = null;
  activeGame = null;
  mpMatch = null;
  dailySession = null;
  blitzSession = null;
  if (typeof towerSession !== 'undefined') towerSession = null;
  activeGhostChallenge = null;
  resetComboState();
  updateGhostBanner();
  updateBlitzBanner();
  if (typeof updateTowerBanner === 'function') updateTowerBanner();
  const hintBannerEl = document.getElementById('hintBanner');
  if (hintBannerEl) hintBannerEl.classList.remove('active');
  const _tabArenaHide = document.getElementById('tabArena'); if (_tabArenaHide) _tabArenaHide.style.display = 'none';
  document.getElementById('mpStandingsBar').classList.remove('active');
  document.getElementById('solutionBanner').classList.remove('active');
  closeCheckupPanel(false);
  switchView(targetView);
}

function isEdgeInBounds(edge) {
  if (!activeGame || !edge) return false;
  const { rows, cols } = activeGame;
  if (edge.r < 0 || edge.c < 0) return false;
  return edge.type === 'h'
    ? (edge.r <= rows && edge.c < cols)
    : (edge.r < rows && edge.c <= cols);
}

function isEdgeLocked(edge) {
  if (!isEdgeInBounds(edge)) return false;
  return edge.type === 'h'
    ? Boolean(activeGame.lockedH[edge.r]?.[edge.c])
    : Boolean(activeGame.lockedV[edge.r]?.[edge.c]);
}

function setEdgeLocked(edge, lockType) {
  if (!activeGame || !edge) return;
  if (edge.type === 'h') activeGame.lockedH[edge.r][edge.c] = lockType;
  else activeGame.lockedV[edge.r][edge.c] = lockType;
}

function getEdgeValue(edge) {
  return edge.type === 'h'
    ? activeGame.playerH[edge.r][edge.c]
    : activeGame.playerV[edge.r][edge.c];
}

function setEdgeValue(edge, val) {
  if (isEdgeLocked(edge)) return;
  if (edge.type === 'h') activeGame.playerH[edge.r][edge.c] = val;
  else activeGame.playerV[edge.r][edge.c] = val;
}

/**
 * ============================================================================
 * 9. TACTICAL BAG MODAL & NON-OVERLAPPING LOCKED ITEMS
 * ============================================================================
 */
const SHOP_ITEMS = [
  { key: 'revealEdge', iconName: 'sparkles', name: '確定邊定位', price: 80, desc: '在玩家尚未標註的空白處填入 1 條確定實線（翡翠金標記）。' },
  { key: 'markThreeX', iconName: 'cross-mark', name: '排雷標記 (X×3)', price: 60, desc: '在玩家尚未標註的空白處標記 3 條確定排除邊（珊瑚紅徽）。' },
  { key: 'logicRadar', iconName: 'radar', name: '邏輯雷達', price: 100, desc: '框出盤面上一個 3×3 區域，提示此處存在必然推理步驟。' },
  { key: 'boardCheckup', iconName: 'stethoscope', name: '盤面體檢', price: 120, desc: '完整掃描盤面錯誤並顯示可縮放體檢報告（持續標紅直到關閉）。' },
  { key: 'timeCapsule', iconName: 'hourglass', name: '時間膠囊 (+60s)', price: 90, desc: '單機模式專用，立即增加 60 秒剩餘時間（每局限用 2 次）。' },
  { key: 'streakFreeze', iconName: 'shield-check', name: '連勝保盾', price: 300, passive: true, maxHold: 2, desc: '被動生效：漏打卡 1 天時自動消耗 1 面保盾守護每日連勝（最多持有 2 面）。' }
];

const SHOP_THEMES = [
  {
    key: 'default_light',
    name: '極簡潮墨',
    tag: '預設亮色',
    price: 0,
    desc: '暖紙灰底與俐落靛藍線條，清爽高對比且適合長時間專注推演。',
    swatches: ['#f4f2ec', '#ffffff', '#2d5bff', '#e8900c']
  },
  {
    key: 'devils_plan_neon',
    name: '深海霓虹',
    tag: '護眼暗色',
    price: 0,
    desc: '深午夜海藍底色搭配青藍發光電子圍籬，夜間解題沉浸感十足。',
    swatches: ['#060d18', '#0c1829', '#00e5ff', '#f5b731']
  },
  {
    key: 'matcha_latte',
    name: '抹茶奶油',
    tag: '日系文青',
    price: 0,
    desc: '溫潤燕麥奶底色與森林抹茶綠線條，低飽和柔和護眼。',
    swatches: ['#f2efe4', '#fbf9f2', '#467330', '#c7893b']
  },
  {
    key: 'pink_bubble',
    name: '莓果氣泡',
    tag: '奶霜粉系',
    price: 0,
    desc: '低飽和奶霜粉底搭配覆盆子紅高對比圍籬，輕快俏皮不刺眼。',
    swatches: ['#f8ebf0', '#fff9fb', '#d6336c', '#de8e1b']
  },
  {
    key: 'retro_terminal',
    name: '像素終端',
    tag: '極客復古',
    price: 0,
    desc: '經典 CRT 暗綠黑底搭配磷光綠圍籬與琥珀警示，懷舊感拉滿。',
    swatches: ['#040b06', '#09160c', '#22c55e', '#f5c542']
  },
  {
    key: 'cyber_sunset',
    name: '賽博夕陽',
    tag: '精品暗色',
    price: 450,
    desc: '深暮紫底映照落日珊瑚橘線條與暖琥珀節點，夜晚氛圍極佳。',
    swatches: ['#120b18', '#1d1226', '#ff6b4a', '#ffb830']
  },
  {
    key: 'midnight_atlas',
    name: '星圖深藍',
    tag: '典藏暗色',
    price: 600,
    desc: '天文星圖藍黑底色搭配香檳金細節與清晰星藍圍籬，高貴沉穩。',
    swatches: ['#09101d', '#111c30', '#5ea0ff', '#e5b95c']
  },
  {
    key: 'kyoto_washi',
    name: '京都和紙',
    tag: '雅緻亮色',
    price: 500,
    desc: '仿和紙暖米質感搭配鳥居朱砂紅圍籬與古銅金點綴，古典優雅。',
    swatches: ['#f5efe6', '#fdfaf5', '#b83b32', '#c98a2c']
  }
];

function useInGameItem(key) {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed || activeGame.mode !== 'standard') return;

  const itemMeta = SHOP_ITEMS.find(i => i.key === key);
  const needPurchase = (saveData.inventory[key] || 0) <= 0;
  if (needPurchase && saveData.coins < itemMeta.price) {
    showToast(`金幣不足（需要 ${itemMeta.price} 金幣）！`);
    return;
  }

  const consumeItem = () => {
    if (needPurchase) {
      saveData.coins -= itemMeta.price;
    } else {
      saveData.inventory[key]--;
    }
    activeGame.usedItemsCount++;
    persistSave();
  };

  const { rows, cols, playerH, playerV, lockedH, lockedV, solutionH, solutionV, clues } = activeGame;

  if (key === 'revealEdge') {
    const candidates = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (solutionH[r][c] === 1 && playerH[r][c] === 0 && !lockedH[r][c]) {
          candidates.push({ type: 'h', r, c });
        }
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= cols; c++) {
        if (solutionV[r][c] === 1 && playerV[r][c] === 0 && !lockedV[r][c]) {
          candidates.push({ type: 'v', r, c });
        }
      }
    }
    if (candidates.length === 0) {
      showToast('目前沒有尚未標註的空白確定邊可揭露（不與已標記邊重疊）！');
      return;
    }
    consumeItem();
    pushUndoSnapshot();
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setEdgeValue(pick, 1);
    setEdgeLocked(pick, 'reveal');
    drawBoard();
    showToast('✨ 已揭露並鎖定 1 條確定實線（翡翠金標記）！');
  } else if (key === 'markThreeX') {
    const candidates = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (solutionH[r][c] === 0 && playerH[r][c] === 0 && !lockedH[r][c]) {
          candidates.push({ type: 'h', r, c });
        }
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= cols; c++) {
        if (solutionV[r][c] === 0 && playerV[r][c] === 0 && !lockedV[r][c]) {
          candidates.push({ type: 'v', r, c });
        }
      }
    }
    if (candidates.length === 0) {
      showToast('目前沒有尚未標註的空白排除邊可標記（不與已標記邊重疊）！');
      return;
    }
    consumeItem();
    pushUndoSnapshot();
    candidates.sort(() => Math.random() - 0.5);
    const slice = candidates.slice(0, 3);
    slice.forEach(e => {
      setEdgeValue(e, 2);
      setEdgeLocked(e, 'mine');
    });
    drawBoard();
    showToast(`❌ 已排雷並鎖定 ${slice.length} 條確定不會連線的 X（珊瑚紅徽標記）！`);
  } else if (key === 'logicRadar') {
    const clueCells = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (clues[r][c] >= 0) {
          const undecided = (playerH[r][c] === 0 ? 1 : 0) + (playerH[r + 1][c] === 0 ? 1 : 0) +
                            (playerV[r][c] === 0 ? 1 : 0) + (playerV[r][c + 1] === 0 ? 1 : 0);
          if (undecided > 0) clueCells.push({ r, c, priority: (clues[r][c] === 0 || clues[r][c] === 3) ? 2 : 1 });
        }
      }
    }
    if (clueCells.length === 0) {
      showToast('所有數字周圍皆已推演完成！');
      return;
    }
    consumeItem();
    clueCells.sort((a, b) => b.priority - a.priority || Math.random() - 0.5);
    const target = clueCells[0];
    activeGame.radarBox = { r: target.r, c: target.c, expiresAt: Date.now() + 8000 };
    drawBoard();
    showToast('📡 邏輯雷達已標示關鍵推演區域（持續 8 秒）！');
  } else if (key === 'boardCheckup') {
    const hSet = new Set();
    const vSet = new Set();
    let wrongSolid = 0;
    let wrongCross = 0;
    let totalChecked = 0;

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p = playerH[r][c];
        if (p !== 0) totalChecked++;
        const s = solutionH[r][c];
        if (p === 1 && s === 0) { hSet.add(`h:${r},${c}`); wrongSolid++; }
        else if (p === 2 && s === 1) { hSet.add(`h:${r},${c}`); wrongCross++; }
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const p = playerV[r][c];
        if (p !== 0) totalChecked++;
        const s = solutionV[r][c];
        if (p === 1 && s === 0) { vSet.add(`v:${r},${c}`); wrongSolid++; }
        else if (p === 2 && s === 1) { vSet.add(`v:${r},${c}`); wrongCross++; }
      }
    }

    consumeItem();
    const totalErr = hSet.size + vSet.size;
    if (totalErr === 0) {
      activeGame.errorHighlight = null;
      openCheckupPanel(
        true,
        '🩺 盤面體檢報告：全數正確',
        `本次共掃描盤面上 ${totalChecked} 條已標註邊線，目前所有實線與叉叉標記完全符合唯一正解，沒有任何錯誤！您可點擊右上角「−」縮小或「×」關閉此報告。`
      );
    } else {
      activeGame.errorHighlight = { hSet, vSet };
      openCheckupPanel(
        false,
        `🩺 盤面體檢報告：發現 ${totalErr} 處錯誤`,
        `本次共掃描 ${totalChecked} 條已標註邊線，偵測到 ${totalErr} 處錯誤標記（包含 ${wrongSolid} 條多畫的錯誤實線、${wrongCross} 處誤判的叉叉標記）。所有錯誤邊線已於盤面上持續標示紅光，修正後可點擊「×」關閉此報告。`
      );
    }
  } else if (key === 'timeCapsule') {
    if (activeGame.mode === 'tutorial') {
      showToast('教學模式無時間限制，無需使用時間膠囊！');
      return;
    }
    if (activeGame.timeCapsuleUsed >= 2) {
      showToast('本局時間膠囊已達使用上限（2 次）！');
      return;
    }
    if (activeGame.isOvertime) {
      showToast('已進入加時模式，無法使用時間膠囊！');
      return;
    }
    consumeItem();
    activeGame.timeLeftSec += 60;
    activeGame.timeCapsuleUsed++;
    updateTimerUI();
    showToast('⏳ 已使用時間膠囊，剩餘時間 +60 秒！');
  }
}

function buyFeatureDraft() {
  if (saveData.unlocks.features.draftCheckpoint) return;
  if (saveData.coins < 500) {
    showToast('金幣不足（需要 500 金幣）！');
    return;
  }
  saveData.coins -= 500;
  saveData.unlocks.features.draftCheckpoint = true;
  persistSave();
  renderShopView();
  updateDraftButtonUI();
  showToast('📌 已永久解鎖「草稿試錯點與一鍵回溯」功能！');
}

function buyShopItem(key) {
  const item = SHOP_ITEMS.find(i => i.key === key);
  if (!item) return;
  const cur = Number(saveData.inventory[key] || 0);
  if (item.maxHold && cur >= item.maxHold) {
    showToast(`「${item.name}」已達持有上限（${item.maxHold}）`);
    return;
  }
  if (saveData.coins < item.price) {
    showToast(`金幣不足（需要 ${item.price} 金幣）！`);
    return;
  }
  saveData.coins -= item.price;
  saveData.inventory[key] = cur + 1;
  persistSave();
  renderShopView();
  showToast(`已購買「${item.name}」×1`);
}

function buyOrEquipTheme(key) {
  const theme = SHOP_THEMES.find(t => t.key === key);
  if (!theme) return;
  const isFree = (theme.price || 0) === 0;
  if (!isFree && !saveData.unlocks.themes.includes(key)) {
    if (saveData.coins < theme.price) {
      showToast(`金幣不足（需要 ${theme.price} 金幣）！`);
      return;
    }
    saveData.coins -= theme.price;
    saveData.unlocks.themes.push(key);
    showToast(`已解鎖並套用「${theme.name}」`);
    if (typeof recordProgressionEvent === 'function') {
      recordProgressionEvent('cosmetic_unlock', { kind: 'theme', key });
    }
  } else {
    if (!saveData.unlocks.themes.includes(key)) saveData.unlocks.themes.push(key);
    showToast(`已切換為「${theme.name}」`);
  }
  saveData.unlocks.activeTheme = key;
  applyTheme();
  persistSave();
  renderShopView();
}

function unlockDifficultyEarly(diffKey) {
  const cfg = DIFFICULTY_CONFIG[diffKey];
  if (!cfg || saveData.unlocks.difficulties.includes(diffKey)) return;

  if (cfg.unlockReqPrev) {
    const prevCfg = DIFFICULTY_CONFIG[cfg.unlockReqPrev];
    const prevUnlocked = saveData.unlocks.difficulties.includes(cfg.unlockReqPrev);
    const prevCleared = saveData.stats[cfg.unlockReqPrev]?.cleared || 0;
    if (!prevUnlocked || prevCleared < cfg.unlockReqCount) {
      showToast(`尚未達成前置門檻：需先解鎖「${prevCfg.name}」並通關達 ${cfg.unlockReqCount} 題（目前 ${prevCleared}/${cfg.unlockReqCount}）！`);
      return;
    }
  }

  if (saveData.coins < cfg.unlockCoinCost) {
    showToast(`金幣不足（需要 ${cfg.unlockCoinCost} 金幣）！`);
    return;
  }

  saveData.coins -= cfg.unlockCoinCost;
  saveData.unlocks.difficulties.push(diffKey);
  persistSave();
  renderLobbyView();
  showToast(`🔓 已花費 ${cfg.unlockCoinCost} 金幣成功解鎖「${cfg.name}難度」！`);
}

// Quick Play & 60s Blitz Mode
async function startQuickPlay() {
  const lastDiff = (saveData.lastDiffKey && DIFFICULTY_CONFIG[saveData.lastDiffKey]) ? saveData.lastDiffKey : 'beginner';
  playSfx('click');
  trackEvent('mode_select', { mode: 'quick_play', diff: lastDiff });
  await startDifficultyGame(lastDiff);
}

async function startBlitzMode(diffKey = 'beginner') {
  const validDiff = DIFFICULTY_CONFIG[diffKey] ? diffKey : 'beginner';
  const bCfg = getBlitzConfig(validDiff);
  playSfx('click');
  activeGhostChallenge = null;
  blitzSession = { diffKey: validDiff, cleared: 0, totalElapsedSec: 0, maxCombo: 0 };
  trackEvent('mode_select', { mode: 'blitz', diff: validDiff });
  if (isStartingGame) return;
  isStartingGame = true;
  try {
    await ensurePuzzleBankLoaded(validDiff);
  } finally {
    isStartingGame = false;
  }
  launchBlitzPuzzle(bCfg.startSec, validDiff);
}

function launchBlitzPuzzle(timeLeftSec, diffKey = null) {
  const dk = diffKey || blitzSession?.diffKey || 'beginner';
  const cfg = DIFFICULTY_CONFIG[dk] || DIFFICULTY_CONFIG.beginner;
  const bCfg = getBlitzConfig(dk);
  const pz = buildPuzzleInstance(dk);
  initGameSession({
    mode: 'blitz',
    diffKey: dk,
    title: `${bCfg.startSec}s 閃電戰・${cfg.name} #${blitzSession.cleared + 1}`,
    tutorialHint: '',
    rows: pz.rows,
    cols: pz.cols,
    solutionH: pz.solutionH,
    solutionV: pz.solutionV,
    clues: pz.clues,
    finalTimeSec: timeLeftSec,
    starRating: pz.starRating,
    starText: pz.starText,
    difficultyScore: pz.difficultyScore,
    clueDensity: pz.clueDensity,
    bifurcationDepth: pz.bifurcationDepth,
    baseRewardCoins: bCfg.coinPerClear,
    coinMultiplier: 0
  });
}

function advanceBlitzStage() {
  if (!blitzSession || !activeGame) return;
  const dk = blitzSession.diffKey || 'beginner';
  const bCfg = getBlitzConfig(dk);
  blitzSession.cleared += 1;
  blitzSession.totalElapsedSec += (activeGame.elapsedSec || 0);
  blitzSession.maxCombo = Math.max(blitzSession.maxCombo || 0, activeGame.maxCombo || 0);
  const clearedStarText = activeGame.starText || '';
  const bonusSec = computeBlitzBonusSeconds(activeGame, dk);
  const newTimeLeft = Math.min(bCfg.maxCapSec, (activeGame.timeLeftSec || 0) + bonusSec);
  if (typeof recordProgressionEvent === 'function') {
    recordProgressionEvent('blitz_clear', { diffKey: dk, cleared: blitzSession.cleared, maxCombo: activeGame.maxCombo || 0 });
  }
  playSfx('blitzCombo');
  const cx = (metrics.width || 240) / 2;
  const cy = (metrics.height || 240) / 2;
  launchBlitzPuzzle(newTimeLeft, dk);
  requestAnimationFrame(() => {
    showBlitzComboBadge(blitzSession.cleared, bonusSec);
    spawnSparks(cx, cy, Math.min(24, 12 + blitzSession.cleared * 2));
    burstConfetti(Math.min(56, 22 + blitzSession.cleared * 5));
  });
  showToast(`第 ${blitzSession.cleared} 題破關（${clearedStarText}），時間 +${bonusSec} 秒`);
}

function finishBlitzMode() {
  if (!blitzSession) return;
  clearInterval(timerInterval);
  blitzSession.maxCombo = Math.max(blitzSession.maxCombo || 0, activeGame?.maxCombo || 0);
  const dk = blitzSession.diffKey || 'beginner';
  const cfg = DIFFICULTY_CONFIG[dk] || DIFFICULTY_CONFIG.beginner;
  const bCfg = getBlitzConfig(dk);
  const cleared = blitzSession.cleared;
  if (!saveData.blitzBestByDiff) {
    saveData.blitzBestByDiff = { beginner: 0, normal: 0, hard: 0, master: 0 };
  }
  const prevBest = Number(saveData.blitzBestByDiff[dk] || 0);
  const isNewBest = cleared > prevBest;
  if (isNewBest) {
    saveData.blitzBestByDiff[dk] = cleared;
    if (dk === 'beginner') saveData.blitzBestCleared = cleared;
    uploadBlitzStatToCloud(dk, cleared);
  }
  const curBest = Number(saveData.blitzBestByDiff[dk] || 0);
  const earnedCoins = cleared * bCfg.coinPerClear + (isNewBest && cleared > 0 ? Math.round(bCfg.coinPerClear * 4) : 0);
  const earnedXp = 15 + cleared * bCfg.xpPerClear;
  saveData.coins += earnedCoins;
  addPlayerXp(earnedXp);
  trackEvent('blitz_end', { diff: dk, cleared, isNewBest });
  if (typeof recordProgressionEvent === 'function') {
    recordProgressionEvent('blitz_end', { diffKey: dk, cleared, isNewBest, maxCombo: blitzSession.maxCombo || 0 });
  }
  lastSharePayload = {
    type: 'blitz',
    diffKey: dk,
    diffName: cfg.name,
    rows: cfg.rows,
    cols: cfg.cols,
    startSec: bCfg.startSec,
    cleared,
    best: curBest,
    elapsedSec: blitzSession.totalElapsedSec || bCfg.startSec,
    maxCombo: blitzSession.maxCombo || 0,
    starText: `${cleared} 題連破`,
    streak: Number(saveData.dailyTournament?.streak || 0),
    bestStreak: Number(saveData.dailyTournament?.bestStreak || 0)
  };
  persistSave();
  playSfx('win');
  if (cleared > 0) burstConfetti(42);

  if (typeof renderResultModalKpi === 'function') {
    renderResultModalKpi({
      icon: cleared >= 3 ? 'flame' : 'bolt',
      title: `${cfg.name} ${bCfg.startSec}s 閃電戰結算`,
      subtitle: isNewBest && cleared > 0
        ? `刷新 ${cfg.name} 盤面最高紀錄`
        : `${cfg.name} 最高紀錄：${curBest} 題連破`,
      kpis: [
        { label: '連破題數', value: `${cleared} 題`, tone: 'primary' },
        { label: '最高紀錄', value: `${curBest} 題` },
        { label: '金幣', value: `+${formatCompactNumber(earnedCoins)}`, tone: 'accent' }
      ],
      xpEarned: earnedXp,
      detailsHtml: `<div>• 盤面：<strong>${cfg.name} ${cfg.rows}×${cfg.cols}（起始 ${bCfg.startSec}s）</strong></div>`,
      showShare: true,
      primaryText: '再戰一局',
      onPrimary: () => {
        document.getElementById('resultModal').classList.remove('active');
        startBlitzMode(dk);
      },
      secondaryText: '返回大廳',
      onSecondary: closeResultAndLobby
    });
  }
  document.getElementById('resultModal').classList.add('active');
}

async function startGhostChallenge(diffKey, puzzleId, rot, flipH, targetSec, challengerName) {
  if (isStartingGame) return;
  isStartingGame = true;
  try {
    await ensurePuzzleBankLoaded(diffKey);
  } finally {
    isStartingGame = false;
  }
  const pool = ACTIVE_PUZZLE_BANK[diffKey] || [];
  const found = pool.find(item => String(item.puzzleId) === String(puzzleId));
  if (!found) {
    showToast('找不到指定挑戰題目，已為您隨機開啟同難度！');
    await startDifficultyGame(diffKey);
    return;
  }
  const hEdges = found.solution.hEdges.map(s => s.split('').map(Number));
  const vEdges = found.solution.vEdges.map(s => s.split('').map(Number));
  const clues = found.clues.map(r => [...r]);
  const transformed = transformBoard(found.rows, found.cols, hEdges, vEdges, clues, Number(rot) || 0, Boolean(Number(flipH)));
  const evalRes = resolvePuzzleEval(transformed.rows, transformed.cols, found.metrics || {}, diffKey);
  const cfg = DIFFICULTY_CONFIG[diffKey] || DIFFICULTY_CONFIG.beginner;

  activeGhostChallenge = {
    name: String(challengerName || '好友').slice(0, 12),
    targetSec: Math.max(1, Number(targetSec) || 60)
  };
  trackEvent('mode_select', { mode: 'ghost_challenge', diff: diffKey });

  initGameSession({
    mode: 'standard',
    diffKey,
    puzzleId: found.puzzleId,
    rot: Number(rot) || 0,
    flipH: Boolean(Number(flipH)),
    title: `👻 ${cfg.name} ${transformed.rows}×${transformed.cols}`,
    tutorialHint: '',
    rows: transformed.rows,
    cols: transformed.cols,
    solutionH: transformed.hEdges,
    solutionV: transformed.vEdges,
    clues: transformed.clues,
    finalTimeSec: evalRes.timeLimitSec,
    starRating: evalRes.starRating,
    starText: evalRes.starText,
    difficultyScore: evalRes.difficultyScore,
    clueDensity: evalRes.clueDensity,
    bifurcationDepth: evalRes.bifurcationDepth,
    baseRewardCoins: evalRes.baseRewardCoins,
    coinMultiplier: evalRes.coinMultiplier
  });
}
