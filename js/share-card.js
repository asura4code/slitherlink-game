/**
 * ============================================================================
 * 12. STAGE 4: SPOILER-FREE PNG SHARE CARDS (9:16 / 4:5) & ISO 18004 QR ENGINE
 * ============================================================================
 */
let activeShareCardRatio = '9:16';
let activeShareCardPayload = null;
let lastRenderedShareCanvas = null;
let lastRenderedShareUrl = '';
let lastRenderedShareCaption = '';

// ISO/IEC 18004 Error Correction Level L tables (Versions 1..10)
// [version, size, totalData, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, alignCoords]
const QR_SPECS_L = [
  null,
  [1, 21, 19, 7, 1, 19, 0, 0, []],
  [2, 25, 34, 10, 1, 34, 0, 0, [6, 18]],
  [3, 29, 55, 15, 1, 55, 0, 0, [6, 22]],
  [4, 33, 80, 20, 1, 80, 0, 0, [6, 26]],
  [5, 37, 108, 26, 1, 108, 0, 0, [6, 30]],
  [6, 41, 136, 18, 2, 68, 0, 0, [6, 34]],
  [7, 45, 156, 20, 2, 78, 0, 0, [6, 22, 38]],
  [8, 49, 194, 24, 2, 97, 0, 0, [6, 24, 42]],
  [9, 53, 232, 30, 2, 116, 0, 0, [6, 26, 46]],
  [10, 57, 274, 18, 2, 68, 2, 69, [6, 28, 50]]
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initQrGalois() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function polyMul(p, q) {
  const out = new Uint8Array(p.length + q.length - 1);
  for (let i = 0; i < p.length; i++) {
    for (let j = 0; j < q.length; j++) {
      out[i + j] ^= gfMul(p[i], q[j]);
    }
  }
  return out;
}

function rsGenerator(degree) {
  let gen = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    gen = polyMul(gen, new Uint8Array([1, GF_EXP[i]]));
  }
  return gen;
}

function rsRemainder(dataBytes, ecLen) {
  const gen = rsGenerator(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < dataBytes.length; i++) {
    const factor = dataBytes[i] ^ rem[0];
    for (let j = 0; j < ecLen - 1; j++) {
      rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    rem[ecLen - 1] = gfMul(gen[ecLen], factor);
  }
  return rem;
}

function computeQrFormatBits(ecBits2, mask3) {
  const data = (ecBits2 << 3) | mask3;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= (0x537 << (i - 10));
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeQrVersionBits(version) {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) {
      rem ^= (0x1f25 << (i - 12));
    }
  }
  return (version << 12) | rem;
}

function scoreQrMask(grid, size) {
  let penalty = 0;
  // Rule 1: horizontal & vertical runs of >=5 identical modules
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (grid[r][c] === grid[r][c - 1]) {
        run++;
      } else {
        if (run >= 5) penalty += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) penalty += 3 + (run - 5);
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (grid[r][c] === grid[r - 1][c]) {
        run++;
      } else {
        if (run >= 5) penalty += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) penalty += 3 + (run - 5);
  }
  // Rule 2: 2x2 solid blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = grid[r][c];
      if (grid[r][c + 1] === v && grid[r + 1][c] === v && grid[r + 1][c + 1] === v) {
        penalty += 3;
      }
    }
  }
  // Rule 4: balance of dark modules
  let dark = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c]) dark++;
    }
  }
  const pct = (dark * 100) / (size * size);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;
  return penalty;
}

function encodeQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text || 'https://asura4code.github.io/slitherlink-game/'));
  let spec = null;
  for (let v = 1; v <= 10; v++) {
    const s = QR_SPECS_L[v];
    const countBits = v <= 9 ? 8 : 16;
    const capBytes = Math.floor((s[2] * 8 - 4 - countBits) / 8);
    if (bytes.length <= capBytes) {
      spec = s;
      break;
    }
  }
  if (!spec) {
    // Graceful truncation fallback to base URL if extremely long
    const fallbackBytes = new TextEncoder().encode('https://asura4code.github.io/slitherlink-game/');
    return encodeQrMatrix(new TextDecoder().decode(fallbackBytes));
  }

  const [version, size, totalData, ecLen, g1Blocks, g1Data, g2Blocks, g2Data, align] = spec;
  const countBits = version <= 9 ? 8 : 16;

  // Build data bit stream (Byte Mode 0100)
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, countBits);
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

  const maxBits = totalData * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < termLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    codewords.push(b);
  }
  const padBytes = [0xec, 0x11];
  let pi = 0;
  while (codewords.length < totalData) {
    codewords.push(padBytes[pi % 2]);
    pi++;
  }

  // Split into RS blocks & interleave
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < g1Blocks; b++) {
    const blk = codewords.slice(offset, offset + g1Data);
    offset += g1Data;
    dataBlocks.push(blk);
    ecBlocks.push(rsRemainder(blk, ecLen));
  }
  for (let b = 0; b < g2Blocks; b++) {
    const blk = codewords.slice(offset, offset + g2Data);
    offset += g2Data;
    dataBlocks.push(blk);
    ecBlocks.push(rsRemainder(blk, ecLen));
  }

  const finalBytes = [];
  const maxDataLen = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) finalBytes.push(blk[i]);
    }
  }
  for (let i = 0; i < ecLen; i++) {
    for (const ecb of ecBlocks) {
      finalBytes.push(ecb[i]);
    }
  }

  const streamBits = [];
  for (const byte of finalBytes) {
    for (let i = 7; i >= 0; i--) streamBits.push((byte >>> i) & 1);
  }

  // Reserve & populate function patterns
  const base = Array.from({ length: size }, () => Array(size).fill(0));
  const reserved = Array.from({ length: size }, () => Array(size).fill(false));

  const setFn = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    base[r][c] = dark ? 1 : 0;
    reserved[r][c] = true;
  };

  const placeFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const rr = top + dr;
        const cc = left + dc;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        if (!inOuter) {
          setFn(rr, cc, false);
        } else {
          const isDark = dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
          setFn(rr, cc, isDark);
        }
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  if (align.length > 0) {
    for (const ar of align) {
      for (const ac of align) {
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) {
          continue;
        }
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const d = Math.max(Math.abs(dr), Math.abs(dc));
            setFn(ar + dr, ac + dc, d === 2 || d === 0);
          }
        }
      }
    }
  }

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true;
    if (i < 7) reserved[size - 1 - i][8] = true;
  }
  // Dark module
  setFn(4 * version + 9, 8, true);

  // Version info for V7+
  if (version >= 7) {
    const vBits = computeQrVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const dark = ((vBits >>> i) & 1) === 1;
      const r1 = size - 11 + (i % 3);
      const c1 = Math.floor(i / 3);
      setFn(r1, c1, dark);
      setFn(c1, r1, dark);
    }
  }

  // Place data & EC bits in zigzag columns
  const placed = base.map(row => [...row]);
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? (size - 1 - step) : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (!reserved[r][c]) {
          placed[r][c] = bitIdx < streamBits.length ? streamBits[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }

  // Try all 8 masks and choose lowest penalty score
  const maskPredicates = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
    (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0,
    (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0
  ];

  let bestGrid = null;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const g = placed.map(row => [...row]);
    const pred = maskPredicates[m];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!reserved[r][c] && pred(r, c)) {
          g[r][c] ^= 1;
        }
      }
    }
    // Apply format bits (EC Level L = 0b01)
    const fmt = computeQrFormatBits(0b01, m);
    const bitAt = idx => (fmt >>> idx) & 1;
    // Copy 1 (top-left)
    for (let i = 0; i <= 5; i++) g[8][i] = bitAt(14 - i);
    g[8][7] = bitAt(8);
    g[8][8] = bitAt(7);
    g[7][8] = bitAt(6);
    for (let i = 0; i <= 5; i++) g[5 - i][8] = bitAt(5 - i);
    // Copy 2 (bottom-left & top-right)
    for (let i = 0; i < 7; i++) g[size - 1 - i][8] = bitAt(14 - i);
    for (let i = 0; i < 8; i++) g[8][size - 8 + i] = bitAt(7 - i);

    const score = scoreQrMask(g, size);
    if (score < bestScore) {
      bestScore = score;
      bestGrid = g;
    }
  }

  return { version, size, modules: bestGrid };
}

function drawRoundedRectPath(c, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function drawVectorFlame(c, cx, cy, size, fill) {
  const s = size / 24;
  c.save();
  c.translate(cx - 12 * s, cy - 12 * s);
  c.scale(s, s);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(12, 2);
  c.bezierCurveTo(13, 6.2, 16.5, 8.2, 17.5, 11.4);
  c.bezierCurveTo(18.7, 15.2, 16.5, 20.5, 12, 21.5);
  c.bezierCurveTo(7.4, 20.5, 5.2, 15.2, 6.8, 11.4);
  c.bezierCurveTo(7.6, 9.4, 9.2, 8.4, 9.6, 6.6);
  c.bezierCurveTo(10.8, 8.2, 11.2, 9.2, 12, 2);
  c.closePath();
  c.fill();
  c.restore();
}

// Purely decorative, deterministic closed orthogonal loop (ZERO solution data, ZERO clues)
function drawAbstractSpoilerFreeLoop(c, box, seedStr, palette) {
  const rand = typeof hashStringToSeed === 'function'
    ? hashStringToSeed(`ABSTRACT_LOOP_${seedStr}`)
    : () => Math.random();

  // Strictly orthogonal closed presets (every consecutive step changes either r or c)
  const cleanLoops = [
    [[0,0],[2,0],[2,1],[4,1],[4,0],[5,0],[5,3],[3,3],[3,4],[5,4],[5,5],[2,5],[2,4],[0,4],[0,0]],
    [[0,1],[3,1],[3,0],[5,0],[5,3],[4,3],[4,5],[1,5],[1,4],[0,4],[0,1]],
    [[0,0],[4,0],[4,2],[5,2],[5,5],[2,5],[2,3],[0,3],[0,0]],
    [[1,0],[5,0],[5,2],[4,2],[4,4],[5,4],[5,5],[1,5],[1,3],[0,3],[0,1],[1,1],[1,0]]
  ];
  const baseLoop = cleanLoops[Math.floor(rand() * cleanLoops.length)];
  const flipX = rand() < 0.5;
  const flipY = rand() < 0.5;
  const ptsGrid = baseLoop.map(([r, col]) => [
    flipY ? 5 - r : r,
    flipX ? 5 - col : col
  ]);

  const cols = 5;
  const pad = Math.round(Math.min(box.w, box.h) * 0.14);
  const inner = Math.min(box.w, box.h) - pad * 2;
  const step = inner / cols;
  const ox = box.x + (box.w - inner) / 2;
  const oy = box.y + (box.h - inner) / 2;

  // Inner soft card
  c.save();
  drawRoundedRectPath(c, box.x, box.y, box.w, box.h, 34);
  c.fillStyle = palette.boardBg;
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = palette.border;
  c.stroke();

  // Subtle dot matrix
  c.fillStyle = palette.boardDot;
  for (let r = 0; r <= cols; r++) {
    for (let col = 0; col <= cols; col++) {
      c.globalAlpha = 0.24;
      c.beginPath();
      c.arc(ox + col * step, oy + r * step, Math.max(4, step * 0.055), 0, Math.PI * 2);
      c.fill();
    }
  }
  c.globalAlpha = 1;

  // Translucent fill & glowing orthogonal loop stroke
  const toXY = ([r, col]) => [ox + col * step, oy + r * step];
  c.beginPath();
  const [sx, sy] = toXY(ptsGrid[0]);
  c.moveTo(sx, sy);
  for (let i = 1; i < ptsGrid.length; i++) {
    const [px, py] = toXY(ptsGrid[i]);
    c.lineTo(px, py);
  }
  c.closePath();

  c.save();
  c.globalAlpha = 0.12;
  c.fillStyle = palette.boardLine;
  c.fill();
  c.restore();

  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = Math.max(12, step * 0.14);
  c.strokeStyle = palette.boardLine;
  c.shadowColor = palette.boardLine;
  c.shadowBlur = 22;
  c.stroke();
  c.shadowBlur = 0;

  // Highlighted corner dots along loop
  for (let i = 0; i < ptsGrid.length - 1; i++) {
    const [px, py] = toXY(ptsGrid[i]);
    c.fillStyle = i === 0 ? palette.accent : palette.boardBg;
    c.strokeStyle = i === 0 ? palette.accent : palette.boardLine;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(px, py, Math.max(7, step * 0.09), 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }

  c.restore();
}

function drawQrOnCanvas(c, matrix, x, y, boxSize) {
  const quiet = 4;
  const totalMods = matrix.size + quiet * 2;
  const modSize = boxSize / totalMods;
  c.save();
  drawRoundedRectPath(c, x, y, boxSize, boxSize, 18);
  c.fillStyle = '#ffffff';
  c.fill();
  c.fillStyle = '#0f172a';
  for (let r = 0; r < matrix.size; r++) {
    for (let col = 0; col < matrix.size; col++) {
      if (!matrix.modules[r][col]) continue;
      const mx = Math.floor(x + (col + quiet) * modSize);
      const my = Math.floor(y + (r + quiet) * modSize);
      const mw = Math.ceil(x + (col + quiet + 1) * modSize) - mx;
      const mh = Math.ceil(y + (r + quiet + 1) * modSize) - my;
      c.fillRect(mx, my, mw, mh);
    }
  }
  c.restore();
}

function getShareCardPalette() {
  const cs = getComputedStyle(document.body);
  const pick = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  return {
    bgApp: pick('--bg-app', '#f4f2ec'),
    bgCard: pick('--bg-card', '#ffffff'),
    bgSub: pick('--bg-sub', '#ebe8df'),
    textMain: pick('--text-main', '#161922'),
    textMuted: pick('--text-muted', '#5c6373'),
    primary: pick('--primary', '#2d5bff'),
    accent: pick('--accent', '#e8900c'),
    success: pick('--success', '#0f9d6e'),
    border: pick('--border-color', 'rgba(22, 25, 34, 0.12)'),
    boardBg: pick('--board-bg', '#fffefb'),
    boardDot: pick('--board-dot', '#1f2430'),
    boardLine: pick('--board-line', '#2d5bff'),
    coinText: pick('--coin-text', '#b86c05')
  };
}

function resolvePayloadMetrics(payload) {
  const nick = (typeof saveData !== 'undefined' && saveData.nickname) ? saveData.nickname : '圍籬挑戰者';
  const streak = Number(payload?.streak ?? saveData?.dailyTournament?.streak ?? 0);
  const bestStreak = Math.max(streak, Number(payload?.bestStreak ?? saveData?.dailyTournament?.bestStreak ?? 0));
  const maxCombo = Number(payload?.maxCombo || 0);

  if (payload?.type === 'daily') {
    return {
      modeLabel: '每日同題挑戰',
      subLabel: payload.dateKey || getTaiwanDateKey(),
      starLabel: '3 題連戰',
      starSub: '入門・普通・困難',
      primaryLabel: '總完賽耗時',
      primaryValue: formatSeconds(Number(payload.elapsedSec || 0)),
      comboValue: maxCombo > 0 ? `${maxCombo}×` : '—',
      streakValue: `${streak} 天`,
      streakSub: `最佳 ${bestStreak} 天`,
      seedStr: `DAILY_${payload.dateKey || ''}`,
      nick
    };
  }
  if (payload?.type === 'blitz') {
    return {
      modeLabel: `${payload.startSec || 60}s 閃電戰`,
      subLabel: `${payload.diffName || '入門'} ${payload.rows || 5}×${payload.cols || 5}`,
      starLabel: `最高 ${payload.best || payload.cleared || 0} 題`,
      starSub: '限時連破紀錄',
      primaryLabel: '本局連破',
      primaryValue: `${payload.cleared || 0} 題`,
      comboValue: maxCombo > 0 ? `${maxCombo}×` : '—',
      streakValue: `${streak} 天`,
      streakSub: `最佳 ${bestStreak} 天`,
      seedStr: `BLITZ_${payload.diffKey || 'beg'}_${payload.cleared || 0}`,
      nick
    };
  }
  if (payload?.type === 'tower') {
    return {
      modeLabel: '無盡爬塔',
      subLabel: `個人最高 ${payload.bestFloor || payload.clearedFloors || 0} 層`,
      starLabel: `突破 ${payload.clearedFloors || 0} 層`,
      starSub: '3 心生存極限',
      primaryLabel: '累計耗時',
      primaryValue: formatSeconds(Number(payload.elapsedSec || 0)),
      comboValue: maxCombo > 0 ? `${maxCombo}×` : '—',
      streakValue: `${streak} 天`,
      streakSub: `最佳 ${bestStreak} 天`,
      seedStr: `TOWER_${payload.clearedFloors || 0}_${payload.elapsedSec || 0}`,
      nick
    };
  }
  if (payload?.type === 'multiplayer') {
    return {
      modeLabel: '多人對戰結算',
      subLabel: `房號 ${payload.roomCode || '—'}・${payload.stageCount || 3} 題賽`,
      starLabel: `第 ${payload.myRank || 1} 名`,
      starSub: `獎金 +${formatCompactNumber(payload.myPrize || 0)} 金幣`,
      primaryLabel: '總獎金池',
      primaryValue: `${formatCompactNumber(payload.prizePool || 0)} 幣`,
      comboValue: `#${payload.myRank || 1}`,
      streakValue: `${streak} 天`,
      streakSub: `最佳 ${bestStreak} 天`,
      seedStr: `MP_${payload.roomCode || 'ROOM'}`,
      ranked: Array.isArray(payload.ranked) ? payload.ranked : [],
      nick
    };
  }
  return {
    modeLabel: '單機邏輯破關',
    subLabel: `${payload?.diffName || '入門'} ${payload?.rows || 5}×${payload?.cols || 5}`,
    starLabel: payload?.starText || '★★★☆☆',
    starSub: `難度 ${payload?.diffName || '入門'}・${payload?.rows || 5}×${payload?.cols || 5}`,
    primaryLabel: '破關耗時',
    primaryValue: formatSeconds(Number(payload?.elapsedSec || 0)),
    comboValue: maxCombo > 0 ? `${maxCombo}×` : '—',
    streakValue: `${streak} 天`,
    streakSub: `最佳 ${bestStreak} 天`,
    seedStr: `${payload?.puzzleId || 'solo'}_${payload?.rows || 5}_${payload?.elapsedSec || 0}`,
    nick
  };
}

function drawMultiplayerPodiumOnCard(c, box, ranked, p, fontDisplay, fontSans) {
  c.save();
  drawRoundedRectPath(c, box.x, box.y, box.w, box.h, 34);
  c.fillStyle = p.boardBg;
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = p.border;
  c.stroke();

  c.textAlign = 'center';
  c.textBaseline = 'top';
  c.fillStyle = p.textMuted;
  c.font = `700 26px ${fontSans}`;
  c.fillText('最終頒獎台 TOP 3', box.x + box.w / 2, box.y + 34);

  const slots = [];
  if (ranked[1]) slots.push({ rank: 2, entry: ranked[1], col: 0, hRatio: 0.42, color: '#94a3b8' });
  if (ranked[0]) slots.push({ rank: 1, entry: ranked[0], col: 1, hRatio: 0.56, color: p.accent });
  if (ranked[2]) slots.push({ rank: 3, entry: ranked[2], col: 2, hRatio: 0.32, color: '#d97706' });

  const colCount = 3;
  const colGap = 24;
  const padX = 48;
  const usableW = box.w - padX * 2 - colGap * (colCount - 1);
  const colW = usableW / colCount;
  const baseY = box.y + box.h - 42;
  const maxPillarH = box.h - 210;

  slots.forEach(s => {
    const cx = box.x + padX + s.col * (colW + colGap) + colW / 2;
    const pillarH = Math.round(maxPillarH * s.hRatio);
    const pillarY = baseY - pillarH;

    drawRoundedRectPath(c, cx - colW / 2, pillarY, colW, pillarH, 20);
    c.fillStyle = s.rank === 1 ? p.primary : p.bgSub;
    c.fill();
    c.strokeStyle = s.color;
    c.lineWidth = s.rank === 1 ? 4 : 3;
    c.stroke();

    c.fillStyle = s.rank === 1 ? '#ffffff' : p.textMain;
    c.font = `800 58px ${fontDisplay}`;
    c.textBaseline = 'middle';
    c.fillText(String(s.rank), cx, pillarY + pillarH / 2 - 14);

    c.font = `700 22px ${fontSans}`;
    c.fillStyle = s.rank === 1 ? 'rgba(255,255,255,0.9)' : p.textMuted;
    c.fillText(`剩 ${formatSeconds(s.entry.remainingSec || 0)}`, cx, pillarY + pillarH / 2 + 30);

    // Avatar orb above pillar
    const avY = pillarY - 52;
    c.beginPath();
    c.arc(cx, avY, 34, 0, Math.PI * 2);
    c.fillStyle = s.entry.isMe ? p.primary : p.bgCard;
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = s.color;
    c.stroke();
    c.fillStyle = s.entry.isMe ? '#ffffff' : p.textMain;
    c.font = `800 30px ${fontDisplay}`;
    const ini = String(s.entry.name || '玩').trim().slice(0, 1).toUpperCase();
    c.fillText(ini, cx, avY + 1);

    // Name label (clamped to column width to avoid clipping)
    const rawName = String(s.entry.name || '選手').replace(/\[.*\]$/, '').trim();
    const nm = rawName.length > 7 ? `${rawName.slice(0, 6)}…` : rawName;
    c.fillStyle = s.entry.isMe ? p.primary : p.textMain;
    c.font = `700 22px ${fontSans}`;
    c.textBaseline = 'bottom';
    c.fillText(nm + (s.entry.isMe ? ' (你)' : ''), cx, avY - 40, colW + 12);
  });

  c.restore();
}

async function renderShareCardCanvas(payload, ratio = '9:16') {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 1500))]);
  }

  const isStory = ratio !== '4:5';
  const W = 1080;
  const H = isStory ? 1920 : 1350;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = W;
  outCanvas.height = H;
  const c = outCanvas.getContext('2d');

  const p = getShareCardPalette();
  const info = resolvePayloadMetrics(payload);
  const challengeUrl = typeof buildShareUrl === 'function'
    ? buildShareUrl(payload)
    : (window.location.origin + window.location.pathname);
  const caption = typeof buildShareText === 'function' ? buildShareText(payload) : challengeUrl;

  const fontSans = '"Plus Jakarta Sans", "Noto Sans TC", -apple-system, BlinkMacSystemFont, sans-serif';
  const fontDisplay = '"Space Grotesk", "Plus Jakarta Sans", "Noto Sans TC", sans-serif';

  // Background
  c.fillStyle = p.bgApp;
  c.fillRect(0, 0, W, H);

  // Outer card surface
  const m = 56;
  const cardX = m;
  const cardY = isStory ? 84 : 44;
  const cardW = W - m * 2;
  const cardH = H - cardY * 2;

  c.save();
  drawRoundedRectPath(c, cardX, cardY, cardW, cardH, 48);
  c.fillStyle = p.bgCard;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = p.border;
  c.stroke();
  c.restore();

  const innerX = cardX + 58;
  const innerW = cardW - 116;

  // Header brand row
  const headerY = cardY + (isStory ? 66 : 42);
  c.save();
  drawRoundedRectPath(c, innerX, headerY, 64, 64, 18);
  c.fillStyle = p.bgSub;
  c.fill();
  c.strokeStyle = p.primary;
  c.lineWidth = 3;
  c.stroke();
  c.beginPath();
  c.moveTo(innerX + 19, headerY + 19);
  c.lineTo(innerX + 35, headerY + 19);
  c.lineTo(innerX + 35, headerY + 33);
  c.lineTo(innerX + 46, headerY + 33);
  c.lineTo(innerX + 46, headerY + 46);
  c.lineTo(innerX + 19, headerY + 46);
  c.closePath();
  c.strokeStyle = p.primary;
  c.lineWidth = 4;
  c.lineJoin = 'round';
  c.stroke();
  c.restore();

  c.fillStyle = p.textMain;
  c.font = `800 36px ${fontDisplay}`;
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.fillText('【無限數迴】圍籬笆', innerX + 74, headerY + 2);

  c.fillStyle = p.textMuted;
  c.font = `600 24px ${fontSans}`;
  c.fillText('SLITHERLINK · LOGIC LOOP', innerX + 82, headerY + 44);

  // Mode pill on top right
  c.font = `700 26px ${fontSans}`;
  const modeW = c.measureText(info.modeLabel).width + 44;
  const modeX = innerX + innerW - modeW;
  drawRoundedRectPath(c, modeX, headerY + 8, modeW, 48, 24);
  c.fillStyle = p.bgSub;
  c.fill();
  c.strokeStyle = p.primary;
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = p.primary;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(info.modeLabel, modeX + modeW / 2, headerY + 32);

  // Big editorial subtitle line
  const titleY = headerY + (isStory ? 116 : 82);
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.fillStyle = p.textMain;
  c.font = `800 ${isStory ? 54 : 44}px ${fontDisplay}`;
  c.fillText(info.subLabel, innerX, titleY);

  // Spoiler-free badge
  const spText = payload?.type === 'multiplayer' ? '多人派對戰報' : '無劇透戰績圖卡';
  c.font = `700 24px ${fontSans}`;
  const spW = c.measureText(spText).width + 36;
  const spX = innerX + innerW - spW;
  drawRoundedRectPath(c, spX, titleY + (isStory ? 10 : 6), spW, 42, 21);
  c.fillStyle = p.bgSub;
  c.fill();
  c.fillStyle = p.success;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(spText, spX + spW / 2, titleY + (isStory ? 31 : 27));

  // Centerpiece: Multiplayer Podium OR Abstract Spoiler-Free Loop
  const loopY = titleY + (isStory ? 96 : 64);
  const loopH = isStory ? 620 : 380;
  if (payload?.type === 'multiplayer' && Array.isArray(info.ranked) && info.ranked.length > 0) {
    drawMultiplayerPodiumOnCard(c, { x: innerX, y: loopY, w: innerW, h: loopH }, info.ranked, p, fontDisplay, fontSans);
  } else {
    drawAbstractSpoilerFreeLoop(c, { x: innerX, y: loopY, w: innerW, h: loopH }, info.seedStr, p);
  }

  // 4 Metric Tiles (2x2 Grid)
  const gridY = loopY + loopH + (isStory ? 48 : 30);
  const gap = isStory ? 24 : 20;
  const tileW = (innerW - gap) / 2;
  const tileH = isStory ? 186 : 144;

  const tiles = [
    { label: payload?.type === 'multiplayer' ? '對戰名次' : '難度星等', value: info.starLabel, sub: info.starSub, accent: p.accent, isFlame: false },
    { label: info.primaryLabel, value: info.primaryValue, sub: '台灣標準計時', accent: p.primary, isFlame: false },
    { label: payload?.type === 'multiplayer' ? '本局順位' : '最高連擊', value: info.comboValue, sub: payload?.type === 'multiplayer' ? '同題競速對決' : '五聲音階連鎖', accent: p.success, isFlame: false },
    { label: '每日連勝', value: info.streakValue, sub: info.streakSub, accent: p.coinText, isFlame: true }
  ];

  tiles.forEach((tile, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = innerX + col * (tileW + gap);
    const ty = gridY + row * (tileH + gap);

    drawRoundedRectPath(c, tx, ty, tileW, tileH, 28);
    c.fillStyle = p.bgSub;
    c.fill();
    c.strokeStyle = p.border;
    c.lineWidth = 2;
    c.stroke();

    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.fillStyle = p.textMuted;
    c.font = `700 ${isStory ? 26 : 22}px ${fontSans}`;
    c.fillText(tile.label, tx + 28, ty + (isStory ? 26 : 20));

    c.fillStyle = tile.accent;
    const valSize = isStory ? (tile.value.length > 6 ? 40 : 54) : (tile.value.length > 6 ? 34 : 44);
    c.font = `700 ${valSize}px ${fontDisplay}`;
    let vx = tx + 28;
    const vy = ty + (isStory ? 68 : 52);
    if (tile.isFlame) {
      drawVectorFlame(c, vx + 18, vy + valSize * 0.48, valSize * 0.78, tile.accent);
      vx += Math.round(valSize * 0.82);
    }
    c.fillText(tile.value, vx, vy);

    c.fillStyle = p.textMuted;
    c.font = `600 ${isStory ? 22 : 19}px ${fontSans}`;
    c.fillText(tile.sub, tx + 28, ty + tileH - (isStory ? 44 : 34));
  });

  // Footer Challenge Strip with Player Cosmetics (Frame + Badges) & Scannable QR Code
  const qrSize = isStory ? 252 : 216;
  const footH = qrSize + 40;
  const footY = cardY + cardH - footH - (isStory ? 54 : 42);
  drawRoundedRectPath(c, innerX, footY, innerW, footH, 32);
  c.fillStyle = p.bgSub;
  c.fill();
  c.strokeStyle = p.border;
  c.lineWidth = 2;
  c.stroke();

  const qrMatrix = encodeQrMatrix(challengeUrl);
  const qrX = innerX + innerW - qrSize - 20;
  const qrY = footY + 20;
  drawQrOnCanvas(c, qrMatrix, qrX, qrY, qrSize);

  const activeFrameKey = (typeof saveData !== 'undefined' && saveData.cosmetics?.activeFrame) || 'none';
  const frameMeta = typeof getFrameStyleMeta === 'function' ? getFrameStyleMeta(activeFrameKey) : { ringColor: p.primary };
  const equippedBadges = (typeof saveData !== 'undefined' && Array.isArray(saveData.cosmetics?.equippedBadges))
    ? saveData.cosmetics.equippedBadges.slice(0, 3)
    : [];

  // Framed avatar badge on footer left
  const avRadius = isStory ? 34 : 28;
  const avCx = innerX + 32 + avRadius;
  const avCy = footY + (isStory ? 72 : 58);
  c.save();
  c.beginPath();
  c.arc(avCx, avCy, avRadius, 0, Math.PI * 2);
  c.fillStyle = p.primary;
  c.fill();
  if (activeFrameKey !== 'none') {
    c.lineWidth = 6;
    c.strokeStyle = frameMeta.ringColor || p.accent;
    c.stroke();
    if (activeFrameKey === 'prism_crown') {
      c.beginPath();
      c.arc(avCx, avCy, avRadius + 6, 0, Math.PI * 2);
      c.lineWidth = 2.5;
      c.strokeStyle = '#00d4e6';
      c.stroke();
    }
  }
  c.fillStyle = '#ffffff';
  c.font = `800 ${isStory ? 30 : 25}px ${fontDisplay}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(info.nick || '玩').slice(0, 1).toUpperCase(), avCx, avCy + 1);
  c.restore();

  const ftx = avCx + avRadius + 20;
  const maxTextW = qrX - ftx - 20;
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.fillStyle = p.textMuted;
  c.font = `600 ${isStory ? 22 : 19}px ${fontSans}`;
  c.fillText('挑戰者', ftx, footY + (isStory ? 36 : 26));

  c.fillStyle = p.textMain;
  c.font = `800 ${isStory ? 38 : 32}px ${fontDisplay}`;
  const nickTrim = info.nick.length > 10 ? `${info.nick.slice(0, 10)}…` : info.nick;
  c.fillText(nickTrim, ftx, footY + (isStory ? 66 : 52), maxTextW);

  // Equipped badge chips row
  const badgeStartX = innerX + 32;
  let badgeX = badgeStartX;
  const badgeY = footY + (isStory ? 132 : 108);
  if (equippedBadges.length > 0 && typeof getAchievementMeta === 'function') {
    c.font = `700 ${isStory ? 19 : 16}px ${fontSans}`;
    equippedBadges.forEach(bid => {
      const bm = getAchievementMeta(bid);
      if (!bm) return;
      const bText = bm.name.slice(0, 4);
      const bw = c.measureText(bText).width + 24;
      if (badgeX + bw > qrX - 18) return;
      drawRoundedRectPath(c, badgeX, badgeY, bw, isStory ? 34 : 28, 16);
      c.fillStyle = p.bgCard;
      c.fill();
      c.strokeStyle = p.primary;
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = p.primary;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(bText, badgeX + bw / 2, badgeY + (isStory ? 17 : 14));
      badgeX += bw + 10;
    });
  }

  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.fillStyle = p.primary;
  c.font = `700 ${isStory ? 24 : 20}px ${fontSans}`;
  c.fillText('掃描 QR 立即挑戰', badgeStartX, footY + footH - (isStory ? 96 : 80), qrX - badgeStartX - 18);

  c.fillStyle = p.textMuted;
  c.font = `500 ${isStory ? 19 : 17}px ${fontSans}`;
  const shortUrl = challengeUrl.replace(/^https?:\/\//, '');
  const displayUrl = shortUrl.length > 34 ? `${shortUrl.slice(0, 34)}…` : shortUrl;
  c.fillText(displayUrl, badgeStartX, footY + footH - (isStory ? 56 : 46), qrX - badgeStartX - 18);

  return { canvas: outCanvas, url: challengeUrl, caption };
}

function canvasToPngBlob(canvasEl) {
  return new Promise((resolve, reject) => {
    if (!canvasEl) {
      reject(new Error('No canvas available'));
      return;
    }
    const fallbackFromDataUrl = () => {
      try {
        const dataUrl = canvasEl.toDataURL('image/png');
        const b64 = dataUrl.split(',')[1];
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        resolve(new Blob([bytes], { type: 'image/png' }));
      } catch (err) {
        reject(err);
      }
    };

    if (typeof canvasEl.toBlob === 'function') {
      canvasEl.toBlob(blob => {
        if (blob) resolve(blob);
        else fallbackFromDataUrl();
      }, 'image/png');
    } else {
      fallbackFromDataUrl();
    }
  });
}

function getShareCardFilename() {
  const ratioTag = activeShareCardRatio === '4:5' ? '4x5' : '9x16';
  const typeTag = activeShareCardPayload?.type || 'solo';
  return `slitherlink-${typeTag}-${ratioTag}.png`;
}

async function renderShareCardPreview() {
  if (!activeShareCardPayload) return;
  const preview = document.getElementById('shareCardPreviewCanvas');
  const loading = document.getElementById('shareCardLoading');
  if (loading) loading.style.display = 'flex';
  try {
    const res = await renderShareCardCanvas(activeShareCardPayload, activeShareCardRatio);
    lastRenderedShareCanvas = res.canvas;
    lastRenderedShareUrl = res.url;
    lastRenderedShareCaption = res.caption;

    if (preview) {
      const targetW = activeShareCardRatio === '4:5' ? 540 : 405;
      const targetH = activeShareCardRatio === '4:5' ? 675 : 720;
      preview.width = targetW;
      preview.height = targetH;
      const pctx = preview.getContext('2d');
      pctx.clearRect(0, 0, targetW, targetH);
      pctx.drawImage(res.canvas, 0, 0, targetW, targetH);
    }
  } catch (err) {
    console.warn('Share card render failed:', err);
    showToast('圖卡生成失敗，請稍後再試');
  } finally {
    if (loading) loading.style.display = 'none';
  }
}

async function openShareCardModal(customPayload = null) {
  const payload = customPayload || lastSharePayload;
  if (!payload) {
    showToast('目前尚無可分享的戰績資料');
    return;
  }
  activeShareCardPayload = payload;
  const b916 = document.getElementById('btnRatio916');
  const b45 = document.getElementById('btnRatio45');
  if (b916) b916.classList.toggle('active', activeShareCardRatio !== '4:5');
  if (b45) b45.classList.toggle('active', activeShareCardRatio === '4:5');

  const modal = document.getElementById('shareCardModal');
  if (modal) modal.classList.add('active');
  await renderShareCardPreview();
}

async function selectShareCardRatio(ratio) {
  activeShareCardRatio = ratio === '4:5' ? '4:5' : '9:16';
  const b916 = document.getElementById('btnRatio916');
  const b45 = document.getElementById('btnRatio45');
  if (b916) b916.classList.toggle('active', activeShareCardRatio !== '4:5');
  if (b45) b45.classList.toggle('active', activeShareCardRatio === '4:5');
  playSfx('click');
  await renderShareCardPreview();
}

async function triggerDownloadPngBlob(blob, filename) {
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
}

async function shareGeneratedCardPng() {
  if (!lastRenderedShareCanvas) {
    await renderShareCardPreview();
  }
  if (!lastRenderedShareCanvas) return;

  trackEvent('share_card_png', { ratio: activeShareCardRatio, type: activeShareCardPayload?.type || 'solo' });
  const filename = getShareCardFilename();
  const caption = lastRenderedShareCaption || (typeof buildShareText === 'function' ? buildShareText(activeShareCardPayload) : '');

  try {
    const blob = await canvasToPngBlob(lastRenderedShareCanvas);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
      const file = new File([blob], filename, { type: 'image/png' });
      const canShareFiles = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
      if (canShareFiles) {
        try {
          await navigator.share({
            files: [file],
            title: '【無限數迴】圍籬笆戰績卡',
            text: caption
          });
          showToast('已開啟系統分享視窗！');
          return;
        } catch (shareErr) {
          if (shareErr && shareErr.name === 'AbortError') return;
        }
      }
    }
    // Automatic fallback: download PNG + copy caption
    await triggerDownloadPngBlob(blob, filename);
    if (caption) {
      navigator.clipboard?.writeText(caption).catch(() => {});
    }
    showToast('已下載無劇透戰績圖卡 PNG 並複製分享文案！');
  } catch (err) {
    console.warn('shareGeneratedCardPng error:', err);
    showToast('分享圖卡失敗，請嘗試使用「下載 PNG」按鈕');
  }
}

async function downloadGeneratedCardPng() {
  if (!lastRenderedShareCanvas) {
    await renderShareCardPreview();
  }
  if (!lastRenderedShareCanvas) return;
  try {
    const blob = await canvasToPngBlob(lastRenderedShareCanvas);
    await triggerDownloadPngBlob(blob, getShareCardFilename());
    showToast('已下載無劇透戰績圖卡 PNG！');
  } catch (_) {
    showToast('下載失敗，請稍後再試');
  }
}

function copyShareCardCaption() {
  const caption = lastRenderedShareCaption || (typeof buildShareText === 'function' ? buildShareText(activeShareCardPayload) : '');
  if (!caption) return;
  navigator.clipboard?.writeText(caption)
    .then(() => showToast('分享文案已複製到剪貼簿！'))
    .catch(() => showToast('複製失敗，請手動選取分享'));
}
