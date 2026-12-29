/**
 * ============================================================================
 * 11. V2/V3 AUDIO, HAPTICS, PENTATONIC COMBO, RIPPLES, ERROR PULSE & VICTORY FX
 * ============================================================================
 */
let audioCtx = null;
let comboCount = 0;
let lastClueDoneAt = 0;
let comboHideTimer = null;
let errorPulseTimer = null;

let fxParticles = [];
let fxRipples = [];
let victoryStream = null;
let fxRafId = 0;
let fxFrameTick = 0;

let lastHapticAt = 0;

const PENTATONIC_FREQS = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.00  // A6
];

function prefersReducedMotion() {
  try {
    return typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (_) {
    return false;
  }
}

function triggerHaptic(pattern = 8) {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (typeof pattern === 'number') {
      const now = Date.now();
      if (now - lastHapticAt < 28) return;
      lastHapticAt = now;
    }
    navigator.vibrate(pattern);
  } catch (_) {}
}

function ensureAudioCtx() {
  if (saveData.soundEnabled === false) return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function toggleSound() {
  saveData.soundEnabled = saveData.soundEnabled === false ? true : false;
  persistSave();
  if (saveData.soundEnabled) {
    playSfx('click');
    showToast('🔊 已開啟音效');
  } else {
    showToast('🔇 已靜音');
  }
}

function playPentatonicComboNote(step = 1, delaySec = 0) {
  const ctxAudio = ensureAudioCtx();
  if (!ctxAudio) return;
  const s = Math.max(1, Math.floor(step));
  const idx = s <= PENTATONIC_FREQS.length ? (s - 1) : (5 + ((s - 1) % 5));
  const freq = PENTATONIC_FREQS[idx];
  const t0 = ctxAudio.currentTime + Math.max(0, delaySec);

  // Wooden pluck / xylophone fundamental
  const osc = ctxAudio.createOscillator();
  const gain = ctxAudio.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(0.105, t0 + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.264);
  osc.connect(gain);
  gain.connect(ctxAudio.destination);
  osc.start(t0);
  osc.stop(t0 + 0.29);

  // Short percussive mallet overtone (3x harmonic)
  const mallet = ctxAudio.createOscillator();
  const mGain = ctxAudio.createGain();
  mallet.type = 'sine';
  mallet.frequency.setValueAtTime(freq * 3, t0);
  mGain.gain.setValueAtTime(0.0001, t0);
  mGain.gain.linearRampToValueAtTime(0.032, t0 + 0.003);
  mGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.073);
  mallet.connect(mGain);
  mGain.connect(ctxAudio.destination);
  mallet.start(t0);
  mallet.stop(t0 + 0.09);

  // Harmonic fifth shimmer on high streaks
  if (s >= 5) {
    const fifth = ctxAudio.createOscillator();
    const fGain = ctxAudio.createGain();
    fifth.type = 'sine';
    fifth.frequency.setValueAtTime(freq * 1.5, t0 + 0.006);
    fGain.gain.setValueAtTime(0.0001, t0 + 0.006);
    fGain.gain.linearRampToValueAtTime(0.022, t0 + 0.014);
    fGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.194);
    fifth.connect(fGain);
    fGain.connect(ctxAudio.destination);
    fifth.start(t0 + 0.006);
    fifth.stop(t0 + 0.22);
  }
}

function playSfx(type) {
  const ctxAudio = ensureAudioCtx();
  if (!ctxAudio) return;
  const now = ctxAudio.currentTime;
  const playTone = (freq, dur, wave = 'sine', gainVal = 0.08, delay = 0) => {
    const osc = ctxAudio.createOscillator();
    const g = ctxAudio.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now + delay);
    g.gain.setValueAtTime(0.0001, now + delay);
    g.gain.exponentialRampToValueAtTime(gainVal, now + delay + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
    osc.connect(g);
    g.connect(ctxAudio.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  if (type === 'draw') {
    playTone(340, 0.065, 'triangle', 0.06);
  } else if (type === 'cross') {
    playTone(220, 0.045, 'sine', 0.035);
  } else if (type === 'erase') {
    playTone(190, 0.055, 'sine', 0.03);
  } else if (type === 'click') {
    playTone(520, 0.04, 'triangle', 0.04);
  } else if (type === 'tick') {
    playTone(880, 0.05, 'sine', 0.04);
  } else if (type === 'countdownGo') {
    playTone(659.25, 0.14, 'triangle', 0.085, 0);
    playTone(1046.5, 0.24, 'triangle', 0.095, 0.06);
  } else if (type === 'error') {
    playTone(165, 0.08, 'triangle', 0.055, 0);
    playTone(125, 0.11, 'sine', 0.05, 0.055);
  } else if (type === 'loopSweep') {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
      playTone(f, 0.18, idx % 2 === 0 ? 'triangle' : 'sine', 0.045, idx * 0.065);
    });
  } else if (type === 'blitzCombo') {
    const streak = blitzSession ? blitzSession.cleared : 1;
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const f = scale[Math.min(scale.length - 1, Math.max(0, streak - 1))];
    playTone(f, 0.16, 'triangle', 0.085);
    playTone(f * 1.25, 0.2, 'sine', 0.055, 0.05);
    playTone(f * 1.5, 0.24, 'sine', 0.05, 0.1);
  } else if (type === 'win') {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      playTone(f, 0.28, 'triangle', 0.08, idx * 0.07);
    });
  }
}

function triggerBoardShake() {
  if (prefersReducedMotion()) return;
  const stage = document.getElementById('boardStage');
  if (!stage) return;
  stage.classList.remove('board-shake');
  void stage.offsetWidth;
  stage.classList.add('board-shake');
}

function triggerBoardErrorPulse() {
  if (prefersReducedMotion()) return;
  const stage = document.getElementById('boardStage');
  if (!stage) return;
  stage.classList.remove('board-error-pulse');
  void stage.offsetWidth;
  stage.classList.add('board-error-pulse');
  clearTimeout(errorPulseTimer);
  errorPulseTimer = setTimeout(() => {
    stage.classList.remove('board-error-pulse');
  }, 500);
}

// 連擊與閃電戰連破徽章控制
function resetComboState() {
  comboCount = 0;
  lastClueDoneAt = 0;
  const badge = document.getElementById('comboBadge');
  if (badge) {
    badge.classList.remove('show', 'blitz-streak');
  }
  clearTimeout(comboHideTimer);
}

function showClueComboBadge(count) {
  const badge = document.getElementById('comboBadge');
  if (!badge) return;
  badge.textContent = `${count}× 連擊`;
  badge.classList.remove('blitz-streak', 'show');
  void badge.offsetWidth;
  badge.classList.add('show');
  clearTimeout(comboHideTimer);
  comboHideTimer = setTimeout(() => badge.classList.remove('show'), 1800);
}

function showBlitzComboBadge(streakCount, bonusSec) {
  const badge = document.getElementById('comboBadge');
  if (!badge) return;
  badge.textContent = `連破 ${streakCount} 題 +${bonusSec} 秒`;
  badge.classList.add('blitz-streak');
  badge.classList.remove('show');
  void badge.offsetWidth;
  badge.classList.add('show');
  clearTimeout(comboHideTimer);
  comboHideTimer = setTimeout(() => badge.classList.remove('show', 'blitz-streak'), 2200);
}

function syncFxCanvasSize() {
  const fx = document.getElementById('fxCanvas');
  if (!fx) return null;
  const stage = document.getElementById('boardStage');
  const w = Math.max(1, stage ? stage.clientWidth : fx.clientWidth);
  const h = Math.max(1, stage ? stage.clientHeight : fx.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(w * dpr);
  const targetH = Math.round(h * dpr);
  if (fx.width !== targetW || fx.height !== targetH) {
    fx.width = targetW;
    fx.height = targetH;
  }
  fx._cssWidth = w;
  fx._cssHeight = h;
  fx._dpr = dpr;
  return fx;
}

function spawnSparks(x, y, count = 10) {
  if (prefersReducedMotion()) return;
  const fx = syncFxCanvasSize();
  if (!fx) return;
  const colors = ['#10b981', '#38bdf8', '#fbbf24', '#f472b6'];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const speed = 1.6 + Math.random() * 2.4;
    fxParticles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      life: 1,
      decay: 0.04 + Math.random() * 0.025,
      size: 2.5 + Math.random() * 2.5,
      color: colors[i % colors.length],
      shape: 'circle'
    });
  }
  startFxLoop();
}

function spawnCellGlowRipple(r, c, comboStep = 1) {
  if (prefersReducedMotion() || typeof boardToFxPoint !== 'function' || !activeGame) return;
  const fx = syncFxCanvasSize();
  if (!fx) return;
  const isHigh = comboStep >= 5;
  const color = isHigh
    ? '#f59e0b'
    : (themeColorCache?.done || themeColorCache?.line || '#10b981');
  fxRipples.push({
    r,
    c,
    isVertex: false,
    startAt: performance.now(),
    duration: 400,
    color,
    highCombo: isHigh
  });
  if (comboStep >= 3) {
    const bx = metrics.pad + (c + 0.5) * metrics.cellSize;
    const by = metrics.pad + (r + 0.5) * metrics.cellSize;
    const pt = boardToFxPoint(bx, by);
    if (pt) spawnSparks(pt.x, pt.y, 5);
  }
  startFxLoop();
}

function spawnErrorVertexPulse(r, c) {
  if (prefersReducedMotion() || typeof boardToFxPoint !== 'function' || !activeGame) return;
  const fx = syncFxCanvasSize();
  if (!fx) return;
  fxRipples.push({
    r,
    c,
    isVertex: true,
    startAt: performance.now(),
    duration: 460,
    color: themeColorCache?.err || '#ef4444',
    highCombo: false
  });
  startFxLoop();
}

function drawFourPointStar(ctx, x, y, outerR, rot = 0) {
  const innerR = outerR * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI * i) / 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function burstConfetti(count = 36, customColors = null) {
  if (prefersReducedMotion()) return;
  const fx = syncFxCanvasSize();
  if (!fx) return;
  const colors = Array.isArray(customColors) && customColors.length > 0
    ? customColors
    : ['#06b6d4', '#fbbf24', '#10b981', '#f472b6', '#2d5bff', '#34d399'];
  const w = fx._cssWidth || 320;
  for (let i = 0; i < count; i++) {
    fxParticles.push({
      x: w * (0.18 + Math.random() * 0.64),
      y: 22 + Math.random() * 34,
      vx: (Math.random() - 0.5) * 6.2,
      vy: -2.2 - Math.random() * 3.6,
      gravity: 0.14,
      life: 1,
      decay: 0.011 + Math.random() * 0.008,
      size: 5 + Math.random() * 4,
      color: colors[i % colors.length],
      shape: 'rect',
      rot: Math.random() * Math.PI
    });
  }
  startFxLoop();
}

function stopVictoryLoopEffect() {
  victoryStream = null;
  fxRipples = [];
  const fx = document.getElementById('fxCanvas');
  if (fx && fxParticles.length === 0) {
    const fctx = fx.getContext('2d');
    const dpr = fx._dpr || 1;
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.clearRect(0, 0, fx._cssWidth || fx.width, fx._cssHeight || fx.height);
  }
}

function playVictoryLoopEffect(loopBoardPts, durationMs = 850, onComplete = null) {
  if (prefersReducedMotion() || !Array.isArray(loopBoardPts) || loopBoardPts.length < 4) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }
  const segLens = [];
  let totalLen = 0;
  for (let i = 0; i < loopBoardPts.length - 1; i++) {
    const a = loopBoardPts[i];
    const b = loopBoardPts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen <= 0) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }

  const activeLineFx = (typeof saveData !== 'undefined' && saveData?.cosmetics?.activeLineFx) || 'classic';
  victoryStream = {
    pts: loopBoardPts,
    segLens,
    totalLen,
    lineFx: activeLineFx,
    startAt: performance.now(),
    duration: Math.max(240, durationMs),
    finishDelay: 180,
    onComplete,
    confettiFired: false,
    done: false
  };
  playSfx('loopSweep');
  startFxLoop();
}

function startFxLoop() {
  if (fxRafId) return;
  const step = () => {
    const fx = syncFxCanvasSize();
    if (!fx) { fxRafId = 0; return; }
    const fctx = fx.getContext('2d');
    const dpr = fx._dpr || 1;
    const w = fx._cssWidth || fx.width;
    const h = fx._cssHeight || fx.height;
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.clearRect(0, 0, w, h);

    const now = performance.now();
    fxFrameTick++;

    // 1. Expanding cell glow ripples & error vertex rings
    if (fxRipples.length > 0 && typeof boardToFxPoint === 'function' && activeGame) {
      const nextRipples = [];
      const scaleFactor = (typeof boardView !== 'undefined' && boardView.scale) ? boardView.scale : 1;
      for (const rp of fxRipples) {
        const t = (now - rp.startAt) / rp.duration;
        if (t >= 1) continue;
        nextRipples.push(rp);
        const eased = 1 - Math.pow(1 - t, 3);
        const alpha = Math.max(0, 1 - t);
        const bx = rp.isVertex
          ? metrics.pad + rp.c * metrics.cellSize
          : metrics.pad + (rp.c + 0.5) * metrics.cellSize;
        const by = rp.isVertex
          ? metrics.pad + rp.r * metrics.cellSize
          : metrics.pad + (rp.r + 0.5) * metrics.cellSize;
        const pt = boardToFxPoint(bx, by);
        if (!pt) continue;

        fctx.save();
        if (rp.isVertex) {
          const rad = (metrics.cellSize * (0.14 + 0.42 * eased)) * scaleFactor;
          fctx.globalAlpha = alpha * 0.9;
          fctx.strokeStyle = rp.color;
          fctx.lineWidth = Math.max(2, 3.2 * (1 - t * 0.45));
          fctx.beginPath();
          fctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
          fctx.stroke();

          fctx.globalAlpha = alpha * 0.2;
          fctx.fillStyle = rp.color;
          fctx.fill();
        } else {
          const rad = (metrics.cellSize * (0.22 + (rp.highCombo ? 0.62 : 0.48) * eased)) * scaleFactor;
          fctx.globalAlpha = alpha * (rp.highCombo ? 0.28 : 0.18);
          fctx.fillStyle = rp.color;
          fctx.beginPath();
          fctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
          fctx.fill();

          fctx.globalAlpha = alpha * (rp.highCombo ? 0.85 : 0.68);
          fctx.strokeStyle = rp.color;
          fctx.lineWidth = rp.highCombo ? 2.6 : 2;
          fctx.beginPath();
          fctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
          fctx.stroke();
        }
        fctx.restore();
      }
      fxRipples = nextRipples;
    } else if (fxRipples.length > 0 && !activeGame) {
      fxRipples = [];
    }

    // 2. Victory energy streak along the solved closed loop (styled by activeLineFx)
    let pendingVictoryCb = null;
    if (victoryStream && typeof boardToFxPoint === 'function' && activeGame) {
      const elapsed = now - victoryStream.startAt;
      const p = Math.min(1, elapsed / victoryStream.duration);
      const ep = 1 - Math.pow(1 - p, 2.2);
      const drawLen = ep * victoryStream.totalLen;
      const mappedPts = [];
      let remain = drawLen;
      let headPt = null;
      const lineFx = victoryStream.lineFx || 'classic';

      const startFx = boardToFxPoint(victoryStream.pts[0].x, victoryStream.pts[0].y);
      if (startFx) {
        mappedPts.push(startFx);
        headPt = startFx;
      }

      for (let i = 0; i < victoryStream.segLens.length; i++) {
        if (remain <= 0) break;
        const segLen = victoryStream.segLens[i];
        const a = victoryStream.pts[i];
        const b = victoryStream.pts[i + 1];
        if (remain >= segLen) {
          const pFx = boardToFxPoint(b.x, b.y);
          if (pFx) {
            mappedPts.push(pFx);
            headPt = pFx;
          }
          remain -= segLen;
        } else {
          const frac = segLen > 0 ? remain / segLen : 0;
          const ix = a.x + (b.x - a.x) * frac;
          const iy = a.y + (b.y - a.y) * frac;
          const pFx = boardToFxPoint(ix, iy);
          if (pFx) {
            mappedPts.push(pFx);
            headPt = pFx;
          }
          remain = 0;
        }
      }

      if (mappedPts.length >= 2) {
        const fadeOut = p >= 1
          ? Math.max(0.25, 1 - (elapsed - victoryStream.duration) / Math.max(1, victoryStream.finishDelay))
          : 1;
        const traceLoopPath = () => {
          fctx.beginPath();
          fctx.moveTo(mappedPts[0].x, mappedPts[0].y);
          for (let i = 1; i < mappedPts.length; i++) {
            fctx.lineTo(mappedPts[i].x, mappedPts[i].y);
          }
        };

        fctx.save();
        fctx.lineCap = 'round';
        fctx.lineJoin = 'round';
        fctx.globalAlpha = fadeOut;

        if (lineFx === 'neon_pulse') {
          const pulse = 1 + 0.18 * Math.sin(now * 0.025);
          // Electric cyan pulsing outer aura
          fctx.strokeStyle = '#00e5ff';
          fctx.shadowColor = '#00e5ff';
          fctx.shadowBlur = 22;
          fctx.lineWidth = Math.max(8, metrics.cellSize * 0.22 * pulse);
          traceLoopPath();
          fctx.stroke();

          // Racing dashed pulse highlight
          fctx.shadowBlur = 10;
          fctx.strokeStyle = '#f0f9ff';
          fctx.lineWidth = Math.max(3, metrics.cellSize * 0.085);
          fctx.setLineDash([14, 10]);
          fctx.lineDashOffset = -now * 0.09;
          traceLoopPath();
          fctx.stroke();
          fctx.setLineDash([]);

          if (headPt && p < 1) {
            const ringR = Math.max(8, metrics.cellSize * 0.2) * (0.95 + 0.2 * Math.sin(now * 0.03));
            fctx.shadowBlur = 14;
            fctx.shadowColor = '#00e5ff';
            fctx.strokeStyle = '#00e5ff';
            fctx.lineWidth = 2.6;
            fctx.beginPath();
            fctx.arc(headPt.x, headPt.y, ringR, 0, Math.PI * 2);
            fctx.stroke();

            fctx.strokeStyle = '#f5b731';
            fctx.lineWidth = 1.6;
            fctx.beginPath();
            fctx.arc(headPt.x, headPt.y, ringR * 1.48, 0, Math.PI * 2);
            fctx.stroke();

            fctx.fillStyle = '#ffffff';
            fctx.beginPath();
            fctx.arc(headPt.x, headPt.y, Math.max(4, ringR * 0.42), 0, Math.PI * 2);
            fctx.fill();

            if (fxFrameTick % 2 === 0 && fxParticles.length < 150) {
              const neonPalette = ['#00e5ff', '#38bdf8', '#f5b731', '#ffffff'];
              fxParticles.push({
                x: headPt.x,
                y: headPt.y,
                vx: (Math.random() - 0.5) * 3.4,
                vy: (Math.random() - 0.5) * 3.4,
                life: 0.9,
                decay: 0.06,
                size: 2.2 + Math.random() * 2,
                color: neonPalette[Math.floor(Math.random() * neonPalette.length)],
                shape: 'circle'
              });
            }
          }
        } else if (lineFx === 'ink_brush') {
          const isDark = typeof isDarkThemeKey === 'function' && typeof saveData !== 'undefined'
            ? isDarkThemeKey(saveData.unlocks?.activeTheme)
            : false;
          const inkBase = isDark ? '#e7dcc9' : '#292524';
          // Wide calligraphic ink wash ribbon
          fctx.strokeStyle = inkBase;
          fctx.globalAlpha = fadeOut * 0.72;
          fctx.lineWidth = Math.max(9.5, metrics.cellSize * 0.27);
          traceLoopPath();
          fctx.stroke();

          // Vermilion seal brush layer
          fctx.globalAlpha = fadeOut * 0.95;
          fctx.strokeStyle = '#c9382e';
          fctx.shadowColor = '#b83b32';
          fctx.shadowBlur = 6;
          fctx.lineWidth = Math.max(5.5, metrics.cellSize * 0.145);
          traceLoopPath();
          fctx.stroke();

          // Subtle dry-brush gold-parchment inner trace
          fctx.shadowBlur = 0;
          fctx.strokeStyle = '#f5e6c8';
          fctx.globalAlpha = fadeOut * 0.65;
          fctx.lineWidth = Math.max(1.5, metrics.cellSize * 0.038);
          fctx.setLineDash([18, 7, 6, 9]);
          traceLoopPath();
          fctx.stroke();
          fctx.setLineDash([]);

          if (headPt && p < 1) {
            const brushR = Math.max(8, metrics.cellSize * 0.24);
            const grad = fctx.createRadialGradient(headPt.x, headPt.y, 1, headPt.x, headPt.y, brushR * 1.9);
            grad.addColorStop(0, '#c9382e');
            grad.addColorStop(0.55, isDark ? 'rgba(231, 220, 201, 0.35)' : 'rgba(41, 37, 36, 0.38)');
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            fctx.fillStyle = grad;
            fctx.globalAlpha = fadeOut;
            fctx.beginPath();
            fctx.arc(headPt.x, headPt.y, brushR * 1.9, 0, Math.PI * 2);
            fctx.fill();

            if (fxFrameTick % 2 === 0 && fxParticles.length < 150) {
              const inkPalette = ['#c9382e', '#b83b32', '#d97706', inkBase];
              fxParticles.push({
                x: headPt.x + (Math.random() - 0.5) * 6,
                y: headPt.y + (Math.random() - 0.5) * 6,
                vx: (Math.random() - 0.5) * 2.8,
                vy: (Math.random() - 0.5) * 2.4 + 0.5,
                gravity: 0.07,
                life: 0.95,
                decay: 0.045,
                size: 3 + Math.random() * 2.8,
                color: inkPalette[Math.floor(Math.random() * inkPalette.length)],
                shape: 'ink',
                rot: Math.random() * Math.PI * 2
              });
            }
          }
        } else if (lineFx === 'stardust') {
          // Warm golden nebula glow ribbon
          fctx.strokeStyle = '#f5b731';
          fctx.shadowColor = '#f5b731';
          fctx.shadowBlur = 20;
          fctx.lineWidth = Math.max(7.5, metrics.cellSize * 0.21);
          traceLoopPath();
          fctx.stroke();

          // Shimmering pale-gold core
          fctx.shadowBlur = 8;
          fctx.shadowColor = '#fef08a';
          fctx.strokeStyle = '#fef9c3';
          fctx.lineWidth = Math.max(2.6, metrics.cellSize * 0.075);
          traceLoopPath();
          fctx.stroke();

          // Twinkling 4-point stars along traced vertices
          fctx.shadowBlur = 8;
          fctx.shadowColor = '#fef08a';
          const vStep = mappedPts.length > 24 ? 2 : 1;
          for (let i = 0; i < mappedPts.length; i += vStep) {
            const pt = mappedPts[i];
            const tw = 0.72 + 0.38 * Math.sin(now * 0.015 + i * 1.3);
            fctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#ffffff';
            drawFourPointStar(fctx, pt.x, pt.y, Math.max(4.5, metrics.cellSize * 0.115 * tw), now * 0.002 + i * 0.4);
          }

          if (headPt && p < 1) {
            const starR = Math.max(10, metrics.cellSize * 0.28);
            fctx.shadowBlur = 18;
            fctx.shadowColor = '#f5b731';
            fctx.fillStyle = '#fef08a';
            drawFourPointStar(fctx, headPt.x, headPt.y, starR, now * 0.008);
            fctx.fillStyle = '#ffffff';
            drawFourPointStar(fctx, headPt.x, headPt.y, starR * 0.55, now * 0.008 + Math.PI / 4);

            if (fxFrameTick % 2 === 0 && fxParticles.length < 160) {
              const starPalette = ['#f5b731', '#fef08a', '#38bdf8', '#fda4af', '#ffffff'];
              fxParticles.push({
                x: headPt.x,
                y: headPt.y,
                vx: (Math.random() - 0.5) * 2.8,
                vy: (Math.random() - 0.5) * 2.6 - 0.4,
                life: 1,
                decay: 0.042,
                size: 4 + Math.random() * 3.5,
                color: starPalette[Math.floor(Math.random() * starPalette.length)],
                shape: 'star',
                rot: Math.random() * Math.PI
              });
            }
          }
        } else {
          // Classic theme beam
          const glowColor = themeColorCache?.itemReveal || themeColorCache?.line || '#10b981';
          fctx.strokeStyle = glowColor;
          fctx.shadowColor = glowColor;
          fctx.shadowBlur = 14;
          fctx.lineWidth = Math.max(7, metrics.cellSize * 0.2);
          traceLoopPath();
          fctx.stroke();

          fctx.shadowBlur = 6;
          fctx.shadowColor = '#ffffff';
          fctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          fctx.lineWidth = Math.max(2.5, metrics.cellSize * 0.075);
          fctx.stroke();

          if (headPt && p < 1) {
            const orbR = Math.max(6, metrics.cellSize * 0.16);
            const grad = fctx.createRadialGradient(headPt.x, headPt.y, 1, headPt.x, headPt.y, orbR * 2.1);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.45, glowColor);
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            fctx.fillStyle = grad;
            fctx.beginPath();
            fctx.arc(headPt.x, headPt.y, orbR * 2.1, 0, Math.PI * 2);
            fctx.fill();

            if (fxFrameTick % 2 === 0 && fxParticles.length < 140) {
              fxParticles.push({
                x: headPt.x,
                y: headPt.y,
                vx: (Math.random() - 0.5) * 2.2,
                vy: (Math.random() - 0.5) * 2.2 - 0.4,
                life: 0.9,
                decay: 0.055,
                size: 2 + Math.random() * 1.8,
                color: Math.random() < 0.5 ? '#ffffff' : glowColor,
                shape: 'circle'
              });
            }
          }
        }
        fctx.restore();
      }

      if (p >= 0.85 && !victoryStream.confettiFired) {
        victoryStream.confettiFired = true;
        playSfx('win');
        const confettiPalettes = {
          neon_pulse: ['#00e5ff', '#38bdf8', '#f5b731', '#2dd4a0', '#ffffff'],
          ink_brush: ['#b83b32', '#d97706', '#f59e0b', '#292524', '#f5efe6'],
          stardust: ['#f5b731', '#fef08a', '#38bdf8', '#fda4af', '#ffffff']
        };
        burstConfetti(44, confettiPalettes[lineFx] || null);
      }

      if (elapsed >= victoryStream.duration + victoryStream.finishDelay) {
        pendingVictoryCb = victoryStream.onComplete;
        victoryStream = null;
      }
    } else if (victoryStream && !activeGame) {
      victoryStream = null;
    }

    // 3. Sparks, stars, ink droplets & confetti particles
    fxParticles = fxParticles.filter(p => p.life > 0.02);
    for (const p of fxParticles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.gravity) p.vy += p.gravity;
      p.life -= p.decay;
      fctx.save();
      fctx.globalAlpha = Math.max(0, p.life);
      fctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        p.rot += 0.12;
        fctx.translate(p.x, p.y);
        fctx.rotate(p.rot);
        fctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else if (p.shape === 'star') {
        p.rot = (p.rot || 0) + 0.08;
        drawFourPointStar(fctx, p.x, p.y, p.size * (0.65 + p.life * 0.45), p.rot);
      } else if (p.shape === 'ink') {
        fctx.translate(p.x, p.y);
        fctx.rotate(p.rot || 0);
        fctx.beginPath();
        fctx.ellipse(0, 0, p.size * 1.15, p.size * 0.65, 0, 0, Math.PI * 2);
        fctx.fill();
      } else {
        fctx.beginPath();
        fctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        fctx.fill();
      }
      fctx.restore();
    }

    if (typeof pendingVictoryCb === 'function') {
      pendingVictoryCb();
    }

    if (fxParticles.length > 0 || fxRipples.length > 0 || victoryStream) {
      fxRafId = requestAnimationFrame(step);
    } else {
      fxRafId = 0;
    }
  };
  fxRafId = requestAnimationFrame(step);
}
