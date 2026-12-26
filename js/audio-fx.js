/**
 * ============================================================================
 * 11. V2 MODERN FEATURES: AUDIO, PARTICLES, COMBO, BLITZ, XP, SHARE, GHOST, PWA, ANALYTICS
 * ============================================================================
 */
let audioCtx = null;
let comboCount = 0;
let lastClueDoneAt = 0;
let comboHideTimer = null;

let fxParticles = [];
let fxRafId = 0;

let lastHapticAt = 0;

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
  const stage = document.getElementById('boardStage');
  if (!stage) return;
  stage.classList.remove('board-shake');
  void stage.offsetWidth;
  stage.classList.add('board-shake');
}

// 60s 閃電戰連破徽章與特效控制
function resetComboState() {
  comboCount = 0;
  lastClueDoneAt = 0;
  const badge = document.getElementById('comboBadge');
  if (badge) badge.classList.remove('show');
  clearTimeout(comboHideTimer);
}

function showBlitzComboBadge(streakCount, bonusSec) {
  const badge = document.getElementById('comboBadge');
  if (!badge) return;
  badge.textContent = `🔥 連破 ${streakCount} 題！+${bonusSec} 秒`;
  badge.classList.remove('show');
  void badge.offsetWidth;
  badge.classList.add('show');
  clearTimeout(comboHideTimer);
  comboHideTimer = setTimeout(() => badge.classList.remove('show'), 2200);
}

function syncFxCanvasSize() {
  const fx = document.getElementById('fxCanvas');
  if (!fx) return null;
  const stage = document.getElementById('boardStage');
  const w = stage ? stage.clientWidth : fx.clientWidth;
  const h = stage ? stage.clientHeight : fx.clientHeight;
  if (fx.width !== w || fx.height !== h) {
    fx.width = w;
    fx.height = h;
  }
  return fx;
}

function spawnSparks(x, y, count = 10) {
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

function burstConfetti(count = 36) {
  const fx = syncFxCanvasSize();
  if (!fx) return;
  const colors = ['#06b6d4', '#fbbf24', '#10b981', '#f472b6', '#a855f7', '#3b82f6'];
  const w = fx.width || 320;
  for (let i = 0; i < count; i++) {
    fxParticles.push({
      x: w * (0.2 + Math.random() * 0.6),
      y: 24 + Math.random() * 30,
      vx: (Math.random() - 0.5) * 6,
      vy: -2.2 - Math.random() * 3.5,
      gravity: 0.14,
      life: 1,
      decay: 0.012 + Math.random() * 0.008,
      size: 5 + Math.random() * 4,
      color: colors[i % colors.length],
      shape: 'rect',
      rot: Math.random() * Math.PI
    });
  }
  startFxLoop();
}

function startFxLoop() {
  if (fxRafId) return;
  const step = () => {
    const fx = syncFxCanvasSize();
    if (!fx) { fxRafId = 0; return; }
    const fctx = fx.getContext('2d');
    fctx.clearRect(0, 0, fx.width, fx.height);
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
      } else {
        fctx.beginPath();
        fctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        fctx.fill();
      }
      fctx.restore();
    }
    if (fxParticles.length > 0) {
      fxRafId = requestAnimationFrame(step);
    } else {
      fxRafId = 0;
    }
  };
  fxRafId = requestAnimationFrame(step);
}
