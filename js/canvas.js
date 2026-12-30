/**
 * ============================================================================
 * 8. HTML5 CANVAS RENDERING, PINCH-ZOOM/PAN, SMART ASSIST & TACTILE JUICE
 * ============================================================================
 */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let metrics = {
  pad: 20,
  cellSize: 44,
  dpr: 1,
  width: 0,
  height: 0,
  boardWidth: 0,
  boardHeight: 0,
  originX: 0,
  originY: 0
};
let themeColorCache = null;
let drawRafId = 0;
let victoryCheckTimer = null;

// Zoom & Pan State
let boardView = { scale: 1, tx: 0, ty: 0 };
let viewAnim = null;

// Elastic Edge Animation State (120ms draw/cross, 90ms erase fade)
const edgeAnimations = new Map();

// Multi-Touch & Gesture State
const activePointers = new Map();
let isPinching = false;
let pinchCooldown = false;
let pinchStart = null;
let pendingPress = null;
let activePressEdge = null;
let lastSingleStrokeUndoMark = null;
let isPanToolActive = false;
let panDragState = null;
let lastShadeCellKey = null;
let shadeTargetState = 1;

function toggleBoardPanMode() {
  isPanToolActive = !isPanToolActive;
  const btn = document.getElementById('btnBoardPanToggle');
  if (btn) btn.classList.toggle('active', isPanToolActive);
  if (typeof playSfx === 'function') playSfx('click');
  showToast(isPanToolActive ? '已啟用單指平移模式（拖曳移動盤面）' : '已切回畫線操控');
}

const LONG_PRESS_CROSS_MS = 220;

const BRANCH_COLORS_DARK = ['#38bdf8', '#fbbf24', '#34d399', '#fb7185', '#f97316'];
const BRANCH_COLORS_LIGHT = ['#0891b2', '#d97706', '#059669', '#e11d48', '#0284c7'];

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function recordEdgeAnimation(edge, fromState, toState) {
  if (!edge || fromState === toState) return;
  if (typeof prefersReducedMotion === 'function' && prefersReducedMotion()) return;
  const key = `${edge.type}:${edge.r},${edge.c}`;
  edgeAnimations.set(key, {
    fromState,
    toState,
    startAt: performance.now(),
    duration: toState === 0 ? 90 : 120
  });
}

function clearEdgeAnimations() {
  edgeAnimations.clear();
}

function getMaxBoardScale() {
  if (activeGame && (activeGame.rows >= 10 || activeGame.cols >= 10)) {
    return 3.4;
  }
  return 2.4;
}

function getViewOffsets() {
  const cx0 = metrics.originX + metrics.boardWidth / 2;
  const cy0 = metrics.originY + metrics.boardHeight / 2;
  const offX = cx0 - (metrics.boardWidth / 2) * boardView.scale + boardView.tx;
  const offY = cy0 - (metrics.boardHeight / 2) * boardView.scale + boardView.ty;
  return { scale: boardView.scale, offX, offY, cx0, cy0 };
}

function boardToCanvas(bx, by) {
  const { scale, offX, offY } = getViewOffsets();
  return { x: bx * scale + offX, y: by * scale + offY };
}

function canvasToBoard(sx, sy) {
  const { scale, offX, offY } = getViewOffsets();
  return { x: (sx - offX) / scale, y: (sy - offY) / scale };
}

function boardToFxPoint(bx, by) {
  if (!canvas) return null;
  const stage = document.getElementById('boardStage');
  const pCanvas = boardToCanvas(bx, by);
  if (!stage) return pCanvas;
  const cRect = canvas.getBoundingClientRect();
  const sRect = stage.getBoundingClientRect();
  return {
    x: pCanvas.x + (cRect.left - sRect.left),
    y: pCanvas.y + (cRect.top - sRect.top)
  };
}

function updateBoardRecenterUI() {
  const btn = document.getElementById('btnBoardRecenter');
  const panBtn = document.getElementById('btnBoardPanToggle');
  const label = document.getElementById('boardZoomLabel');
  const isTransformed = boardView.scale > 1.02 || Math.abs(boardView.tx) > 4 || Math.abs(boardView.ty) > 4;
  if (btn) btn.classList.toggle('visible', Boolean(activeGame && isTransformed));
  if (panBtn) {
    panBtn.classList.toggle('visible', Boolean(activeGame && boardView.scale > 1.02));
    if (boardView.scale <= 1.02 && isPanToolActive) {
      isPanToolActive = false;
      panBtn.classList.remove('active');
    }
  }
  if (label) label.textContent = `${boardView.scale.toFixed(1)}×`;
}

function clampBoardView() {
  const maxS = getMaxBoardScale();
  boardView.scale = Math.max(1, Math.min(maxS, boardView.scale));
  if (boardView.scale <= 1.005) {
    boardView.scale = 1;
    boardView.tx = 0;
    boardView.ty = 0;
  } else {
    const maxTx = Math.max(0, (metrics.boardWidth * boardView.scale - metrics.width) / 2 + 28);
    const maxTy = Math.max(0, (metrics.boardHeight * boardView.scale - metrics.height) / 2 + 28);
    boardView.tx = Math.max(-maxTx, Math.min(maxTx, boardView.tx));
    boardView.ty = Math.max(-maxTy, Math.min(maxTy, boardView.ty));
  }
  updateBoardRecenterUI();
}

function resetBoardView(animated = false, fromUserAction = false) {
  isPanToolActive = false;
  panDragState = null;
  if (fromUserAction) {
    if (typeof playSfx === 'function') playSfx('click');
    if (typeof triggerHaptic === 'function') triggerHaptic(6);
  }
  const reduced = typeof prefersReducedMotion === 'function' && prefersReducedMotion();
  const alreadyCentered = boardView.scale <= 1.005 && Math.abs(boardView.tx) < 1 && Math.abs(boardView.ty) < 1;
  if (!animated || reduced || alreadyCentered) {
    viewAnim = null;
    boardView.scale = 1;
    boardView.tx = 0;
    boardView.ty = 0;
    updateBoardRecenterUI();
    if (activeGame) scheduleDrawBoard();
    return;
  }
  viewAnim = {
    startAt: performance.now(),
    duration: 180,
    fromScale: boardView.scale,
    fromTx: boardView.tx,
    fromTy: boardView.ty
  };
  scheduleDrawBoard();
}

function refreshThemeColorCache() {
  const cs = getComputedStyle(document.body);
  themeColorCache = {
    grid: cs.getPropertyValue('--board-grid').trim(),
    dot: cs.getPropertyValue('--board-dot').trim(),
    line: cs.getPropertyValue('--board-line').trim(),
    draft: cs.getPropertyValue('--board-draft').trim(),
    cross: cs.getPropertyValue('--board-cross').trim(),
    clue: cs.getPropertyValue('--board-clue').trim(),
    done: cs.getPropertyValue('--board-clue-done').trim(),
    err: cs.getPropertyValue('--board-clue-err').trim(),
    itemReveal: cs.getPropertyValue('--item-reveal-line').trim(),
    itemRevealNode: cs.getPropertyValue('--item-reveal-node').trim(),
    itemMine: cs.getPropertyValue('--item-mine-cross').trim(),
    itemMineBg: cs.getPropertyValue('--item-mine-bg').trim()
  };
}

function scheduleDrawBoard() {
  if (drawRafId) return;
  drawRafId = requestAnimationFrame(() => {
    drawRafId = 0;
    drawBoard();
  });
}

function resizeCanvas(force = false) {
  if (!activeGame) return;
  const stage = document.getElementById('boardStage');
  if (!stage || stage.clientWidth < 40 || stage.clientHeight < 40) return;

  const cs = getComputedStyle(stage);
  const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
  const availW = Math.max(120, Math.floor(stage.clientWidth - padX));
  const availH = Math.max(120, Math.floor(stage.clientHeight - padY));
  const fitW = Math.max(120, availW - 4);
  const fitH = Math.max(120, availH - 4);
  const minAvail = Math.min(fitW, fitH);

  // Adaptive board margin: tighter on small screens to maximize playable cell size on 10x10 / 12x12
  const pad = minAvail < 300
    ? Math.max(10, Math.floor(minAvail * 0.042))
    : Math.max(14, Math.min(22, Math.floor(minAvail * 0.052)));

  const cellW = Math.floor((fitW - pad * 2) / activeGame.cols);
  const cellH = Math.floor((fitH - pad * 2) / activeGame.rows);
  const cellSize = Math.max(14, Math.min(cellW, cellH));

  const boardWidth = cellSize * activeGame.cols + pad * 2;
  const boardHeight = cellSize * activeGame.rows + pad * 2;
  const originX = Math.floor((availW - boardWidth) / 2);
  const originY = Math.floor((availH - boardHeight) / 2);
  // Cap DPR at 2.5 to keep mobile GPU rendering silky smooth
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

  if (
    !force &&
    metrics.width === availW &&
    metrics.height === availH &&
    metrics.dpr === dpr &&
    metrics.cellSize === cellSize &&
    metrics.pad === pad &&
    metrics.boardWidth === boardWidth &&
    metrics.boardHeight === boardHeight
  ) {
    clampBoardView();
    return;
  }

  canvas.style.width = `${availW}px`;
  canvas.style.height = `${availH}px`;
  canvas.width = Math.round(availW * dpr);
  canvas.height = Math.round(availH * dpr);

  metrics = { pad, cellSize, dpr, width: availW, height: availH, boardWidth, boardHeight, originX, originY };
  clampBoardView();
}

function handleViewportBoardResize() {
  if (activeGame && document.getElementById('view-arena').classList.contains('active')) {
    resizeCanvas();
    scheduleDrawBoard();
  }
  if (mpMatch) {
    renderMultiplayerStandings();
  }
}

if (typeof ResizeObserver !== 'undefined') {
  const boardStageEl = document.getElementById('boardStage');
  if (boardStageEl) {
    let resizeRaf = 0;
    const boardResizeObserver = new ResizeObserver(() => {
      if (!activeGame || !document.getElementById('view-arena').classList.contains('active')) return;
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeCanvas();
        scheduleDrawBoard();
      });
    });
    boardResizeObserver.observe(boardStageEl);
  }
}

window.addEventListener('resize', handleViewportBoardResize);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', handleViewportBoardResize);
}

function getCSSVar(name) {
  return getComputedStyle(document.body).getPropertyValue(name).trim();
}

function drawMagneticEdgePreview(edge, assist, isNeon, cLine, cCross, now) {
  const { pad, cellSize } = metrics;
  const x1 = pad + edge.c * cellSize;
  const y1 = pad + edge.r * cellSize;
  const x2 = edge.type === 'h' ? x1 + cellSize : x1;
  const y2 = edge.type === 'v' ? y1 + cellSize : y1;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;

  const curVal = getEdgeValue(edge);
  let previewKind = 'line';
  if (toolMode === 'cross') {
    previewKind = curVal === 2 ? 'erase' : 'cross';
  } else if (toolMode === 'cycle') {
    const nxt = (curVal + 1) % 3;
    previewKind = nxt === 1 ? 'line' : (nxt === 2 ? 'cross' : 'erase');
  } else {
    previewKind = curVal === 1 ? 'erase' : 'line';
  }

  const accent = previewKind === 'cross' ? cCross : cLine;
  ctx.save();

  // Magnetic glow halos on both endpoint dots
  const haloR = Math.max(8, cellSize * 0.25);
  const ringR = Math.max(4.5, cellSize * 0.14);
  for (const [nx, ny] of [[x1, y1], [x2, y2]]) {
    ctx.globalAlpha = isNeon ? 0.30 : 0.22;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(nx, ny, haloR, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(nx, ny, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Soft edge preview
  if (previewKind === 'cross') {
    const s = Math.max(4, cellSize * 0.12);
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = cCross;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx - s, my - s);
    ctx.lineTo(mx + s, my + s);
    ctx.moveTo(mx + s, my - s);
    ctx.lineTo(mx - s, my + s);
    ctx.stroke();
  } else if (previewKind === 'line') {
    ctx.globalAlpha = isNeon ? 0.34 : 0.26;
    ctx.strokeStyle = cLine;
    ctx.lineWidth = Math.max(5, cellSize * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  } else {
    ctx.globalAlpha = 0.38;
    ctx.strokeStyle = cCross;
    ctx.lineWidth = Math.max(2.5, cellSize * 0.08);
    ctx.setLineDash([4, 4]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Long-press 220ms progress ring around edge midpoint
  let holding = false;
  if (
    assist.longPressCross &&
    pendingPress &&
    pendingPress.type === 'edge' &&
    pendingPress.edge.type === edge.type &&
    pendingPress.edge.r === edge.r &&
    pendingPress.edge.c === edge.c
  ) {
    const p = Math.max(0, Math.min(1, (now - pendingPress.startAt) / LONG_PRESS_CROSS_MS));
    if (p > 0.12 && p < 1) {
      const arcR = Math.max(8, cellSize * 0.24);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = cCross;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(mx, my, arcR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
      ctx.stroke();
    }
    holding = true;
  }

  ctx.restore();
  return holding;
}

function drawBoard() {
  if (!activeGame) return;
  if (!themeColorCache) refreshThemeColorCache();

  const now = performance.now();
  let needsNextFrame = false;

  // Step animated view reset tween
  if (viewAnim) {
    const t = Math.min(1, (now - viewAnim.startAt) / viewAnim.duration);
    const e = easeOutCubic(t);
    boardView.scale = viewAnim.fromScale + (1 - viewAnim.fromScale) * e;
    boardView.tx = viewAnim.fromTx * (1 - e);
    boardView.ty = viewAnim.fromTy * (1 - e);
    if (t >= 1) {
      viewAnim = null;
      boardView.scale = 1;
      boardView.tx = 0;
      boardView.ty = 0;
    } else {
      needsNextFrame = true;
    }
    updateBoardRecenterUI();
  }

  const { rows, cols, playerH, playerV, lockedH, lockedV, clues, draftSnapshot, radarBox, errorHighlight, solutionRevealed } = activeGame;
  const { pad, cellSize, dpr, width, height } = metrics;
  const analysis = analyzeBoardState();
  const assist = typeof getBoardAssist === 'function'
    ? getBoardAssist()
    : { showBranchHint: false, showLooseEnds: false, longPressCross: true };

  // Clear full canvas in CSS coordinates
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // Apply zoom/pan transform for board space
  const { scale: s, offX, offY } = getViewOffsets();
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * offX, dpr * offY);

  const cGrid = themeColorCache.grid;
  const cDot = themeColorCache.dot;
  const cLine = themeColorCache.line;
  const cDraft = themeColorCache.draft;
  const cCross = themeColorCache.cross;
  const cClue = themeColorCache.clue;
  const cDone = themeColorCache.done;
  const cErr = themeColorCache.err;
  const cItemReveal = themeColorCache.itemReveal;
  const cItemRevealNode = themeColorCache.itemRevealNode;
  const cItemMine = themeColorCache.itemMine;
  const cItemMineBg = themeColorCache.itemMineBg;
  const isNeon = typeof isDarkThemeKey === 'function'
    ? isDarkThemeKey(saveData.unlocks.activeTheme)
    : (saveData.unlocks.activeTheme === 'devils_plan_neon' || saveData.unlocks.activeTheme === 'retro_terminal');

  // 0.5 Optional Cell Shading (Inside / Outside loop markers)
  if (Array.isArray(activeGame.cellShading)) {
    ctx.save();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const sh = activeGame.cellShading[r]?.[c] || 0;
        if (!sh) continue;
        const x = pad + c * cellSize + 2;
        const y = pad + r * cellSize + 2;
        const w = cellSize - 4;
        if (sh === 1) {
          ctx.fillStyle = isNeon ? 'rgba(45, 212, 160, 0.22)' : 'rgba(15, 157, 110, 0.16)';
          ctx.fillRect(x, y, w, w);
        } else if (sh === 2) {
          ctx.fillStyle = isNeon ? 'rgba(148, 163, 184, 0.16)' : 'rgba(100, 116, 139, 0.14)';
          ctx.fillRect(x, y, w, w);
          ctx.strokeStyle = isNeon ? 'rgba(148, 163, 184, 0.24)' : 'rgba(100, 116, 139, 0.24)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + 4, y + w - 4);
          ctx.lineTo(x + w - 4, y + 4);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  // 1. Subtle background guide grid
  ctx.strokeStyle = cGrid;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(pad, pad + r * cellSize);
    ctx.lineTo(pad + cols * cellSize, pad + r * cellSize);
    ctx.stroke();
  }
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath();
    ctx.moveTo(pad + c * cellSize, pad);
    ctx.lineTo(pad + c * cellSize, pad + rows * cellSize);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 1b. Tutorial / Onboarding Step Highlight Cells, Target Edge Guides & Tap Hint Rings
  if ((activeGame.mode === 'tutorial' || activeGame.mode === 'onboarding') && !solutionRevealed) {
    const tutInfo = getCurrentTutorialStep();
    if (tutInfo) {
      const { step } = tutInfo;
      const reduced = typeof prefersReducedMotion === 'function' && prefersReducedMotion();
      const pulse = reduced ? 0.6 : (0.5 + 0.5 * Math.sin(now / 300));
      if (Array.isArray(step.highlightCells)) {
        ctx.save();
        ctx.fillStyle = `rgba(245, 158, 11, ${0.11 + pulse * 0.06})`;
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.52 + pulse * 0.2})`;
        ctx.lineWidth = 1.6;
        for (const [hr, hc] of step.highlightCells) {
          ctx.fillRect(pad + hc * cellSize + 2, pad + hr * cellSize + 2, cellSize - 4, cellSize - 4);
          ctx.strokeRect(pad + hc * cellSize + 2, pad + hr * cellSize + 2, cellSize - 4, cellSize - 4);
        }
        ctx.restore();
      }
      if (Array.isArray(step.targetEdges)) {
        ctx.save();
        for (const [et, er, ec, want] of step.targetEdges) {
          const cur = et === 'h' ? playerH[er][ec] : playerV[er][ec];
          if (cur === want) continue;
          if (!reduced) needsNextFrame = true;
          const x1 = pad + ec * cellSize;
          const y1 = pad + er * cellSize;
          const x2 = et === 'h' ? x1 + cellSize : x1;
          const y2 = et === 'v' ? y1 + cellSize : y1;
          if (want === 1) {
            ctx.strokeStyle = `rgba(245, 158, 11, ${0.62 + pulse * 0.34})`;
            ctx.lineWidth = Math.max(4, cellSize * 0.12);
            ctx.setLineDash([5, 4]);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          } else if (want === 2) {
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const sz = Math.max(4.5, cellSize * 0.105);
            ctx.fillStyle = `rgba(245, 158, 11, ${0.14 + pulse * 0.12})`;
            ctx.beginPath();
            ctx.arc(mx, my, sz * 1.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = `rgba(245, 158, 11, ${0.62 + pulse * 0.34})`;
            ctx.lineWidth = 2.3;
            ctx.lineCap = 'round';
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(mx - sz, my - sz);
            ctx.lineTo(mx + sz, my + sz);
            ctx.moveTo(mx + sz, my - sz);
            ctx.lineTo(mx - sz, my + sz);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      if (Array.isArray(step.tapHintCells)) {
        ctx.save();
        for (const [tr, tc] of step.tapHintCells) {
          const edges = getCellSurroundingEdges(tr, tc);
          const hasUnmarked = edges.some(e => getEdgeValue(e) === 0 && !isEdgeLocked(e));
          if (!hasUnmarked) continue;
          if (!reduced) needsNextFrame = true;
          const cx = pad + (tc + 0.5) * cellSize;
          const cy = pad + (tr + 0.5) * cellSize;
          // Inner soft halo
          ctx.fillStyle = `rgba(245, 158, 11, ${0.12 + (1 - pulse) * 0.12})`;
          ctx.beginPath();
          ctx.arc(cx, cy, cellSize * 0.25, 0, Math.PI * 2);
          ctx.fill();
          // Inner crisp ring
          ctx.strokeStyle = `rgba(245, 158, 11, ${0.6 + pulse * 0.35})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, cellSize * 0.24, 0, Math.PI * 2);
          ctx.stroke();
          // Expanding pulse ring
          ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - pulse) * 0.65})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(cx, cy, cellSize * (0.24 + pulse * 0.16), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  // 1c. Deductive Logical Hint Overlay
  if (activeGame.activeHint && !solutionRevealed) {
    const ah = activeGame.activeHint;
    const pulse = 0.5 + 0.5 * Math.sin(now / 260);
    needsNextFrame = true;
    if (Array.isArray(ah.highlightCells) && ah.highlightCells.length > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(6, 182, 212, ${0.12 + pulse * 0.1})`;
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 2;
      for (const [hr, hc] of ah.highlightCells) {
        ctx.fillRect(pad + hc * cellSize + 2, pad + hr * cellSize + 2, cellSize - 4, cellSize - 4);
        ctx.strokeRect(pad + hc * cellSize + 2, pad + hr * cellSize + 2, cellSize - 4, cellSize - 4);
      }
      ctx.restore();
    }
    if (Array.isArray(ah.targetEdges) && ah.targetEdges.length > 0) {
      ctx.save();
      for (const [et, er, ec, want] of ah.targetEdges) {
        const cur = et === 'h' ? playerH[er][ec] : playerV[er][ec];
        if (cur === want) continue;
        const x1 = pad + ec * cellSize;
        const y1 = pad + er * cellSize;
        const x2 = et === 'h' ? x1 + cellSize : x1;
        const y2 = et === 'v' ? y1 + cellSize : y1;
        if (want === 1) {
          ctx.strokeStyle = `rgba(6, 182, 212, ${0.65 + pulse * 0.3})`;
          ctx.lineWidth = Math.max(4, cellSize * 0.13);
          ctx.setLineDash([6, 4]);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        } else if (want === 2) {
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const sz = Math.max(4.5, cellSize * 0.12);
          ctx.strokeStyle = `rgba(6, 182, 212, ${0.7 + pulse * 0.25})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(mx - sz, my - sz);
          ctx.lineTo(mx + sz, my + sz);
          ctx.moveTo(mx + sz, my - sz);
          ctx.lineTo(mx - sz, my + sz);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  // 2. Logic Radar 3x3 Highlight
  if (radarBox && Date.now() < radarBox.expiresAt) {
    const rMin = Math.max(0, radarBox.r - 1);
    const cMin = Math.max(0, radarBox.c - 1);
    const rMax = Math.min(rows - 1, radarBox.r + 1);
    const cMax = Math.min(cols - 1, radarBox.c + 1);
    ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 2.5;
    ctx.fillRect(pad + cMin * cellSize, pad + rMin * cellSize, (cMax - cMin + 1) * cellSize, (rMax - rMin + 1) * cellSize);
    ctx.strokeRect(pad + cMin * cellSize, pad + rMin * cellSize, (cMax - cMin + 1) * cellSize, (rMax - rMin + 1) * cellSize);
  }

  // 3. Magnetic Node Glow Preview (hover on desktop, active press on touch)
  const previewEdge = activePressEdge || hoverEdge;
  if (previewEdge && isEdgeInBounds(previewEdge) && !solutionRevealed && !isEdgeLocked(previewEdge) && !isPinching) {
    if (drawMagneticEdgePreview(previewEdge, assist, isNeon, cLine, cCross, now)) {
      needsNextFrame = true;
    }
  }

  // 4. Clue Numbers
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.floor(cellSize * 0.5)}px "Space Grotesk", "Plus Jakarta Sans", -apple-system, sans-serif`;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const val = clues[r][c];
      if (val < 0) continue;
      const st = analysis.clueStatus[r][c];
      ctx.fillStyle = st === 'done' ? cDone : (st === 'error' ? cErr : cClue);
      ctx.fillText(String(val), pad + (c + 0.5) * cellSize, pad + (r + 0.52) * cellSize);
    }
  }

  // 5. Player & Item-Locked Edges (with 120ms elastic animation & optional branch tinting)
  const lineWidth = Math.max(3.5, cellSize * 0.11);
  const branchPalette = isNeon ? BRANCH_COLORS_DARK : BRANCH_COLORS_LIGHT;

  const drawEdgeItem = (type, r, c, state, lockType) => {
    const key = `${type}:${r},${c}`;
    const anim = edgeAnimations.get(key) || null;
    let renderState = state;
    let t = 1;
    let isFadeOut = false;

    if (anim) {
      t = Math.min(1, (now - anim.startAt) / anim.duration);
      if (t >= 1) {
        edgeAnimations.delete(key);
      } else {
        needsNextFrame = true;
      }
      if (state === 0 && anim.toState === 0 && anim.fromState > 0 && t < 1) {
        renderState = anim.fromState;
        isFadeOut = true;
      }
    }

    if (renderState === 0) return;

    const x1 = pad + c * cellSize;
    const y1 = pad + r * cellSize;
    const x2 = type === 'h' ? x1 + cellSize : x1;
    const y2 = type === 'v' ? y1 + cellSize : y1;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;

    const isWrongHighlight = errorHighlight &&
      ((type === 'h' && errorHighlight.hSet.has(key)) || (type === 'v' && errorHighlight.vSet.has(key)));

    const isPrematureEdge = analysis.prematureLoop &&
      (analysis.prematureLoopEdges ? analysis.prematureLoopEdges.has(key) : true);

    const isDraftNew = !lockType && draftSnapshot && (
      (type === 'h' && draftSnapshot.h[r][c] !== renderState) ||
      (type === 'v' && draftSnapshot.v[r][c] !== renderState)
    );

    if (renderState === 1) {
      ctx.save();
      ctx.lineCap = 'round';
      if (isFadeOut) {
        ctx.globalAlpha = Math.max(0, 1 - t);
      }
      if (lockType === 'reveal') {
        ctx.lineWidth = lineWidth * 1.25;
        ctx.strokeStyle = cItemReveal;
        ctx.shadowColor = cItemReveal;
        ctx.shadowBlur = isNeon ? 12 : 6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        const dSize = Math.max(3.5, cellSize * 0.09);
        ctx.fillStyle = cItemRevealNode;
        ctx.beginPath();
        ctx.moveTo(mx, my - dSize);
        ctx.lineTo(mx + dSize, my);
        ctx.lineTo(mx, my + dSize);
        ctx.lineTo(mx - dSize, my);
        ctx.closePath();
        ctx.fill();
      } else {
        let strokeColor = cLine;
        if (solutionRevealed) {
          strokeColor = cItemReveal;
        } else if (isWrongHighlight || isPrematureEdge) {
          strokeColor = cErr;
        } else if (isDraftNew) {
          strokeColor = cDraft;
          ctx.setLineDash([6, 5]);
        } else if (assist.showBranchHint && analysis.componentCount >= 2 && analysis.edgeComponentMap) {
          const compIdx = analysis.edgeComponentMap.get(key) || 0;
          if (compIdx > 0) {
            strokeColor = branchPalette[(compIdx - 1) % branchPalette.length];
          }
        }

        let drawX1 = x1, drawY1 = y1, drawX2 = x2, drawY2 = y2;
        let widthMult = 1;
        if (anim && !isFadeOut && t < 1) {
          const grow = easeOutCubic(Math.min(1, t * 1.15));
          const elastic = easeOutBack(t);
          drawX1 = mx + (x1 - mx) * grow;
          drawY1 = my + (y1 - my) * grow;
          drawX2 = mx + (x2 - mx) * grow;
          drawY2 = my + (y2 - my) * grow;
          widthMult = Math.max(0.65, 0.72 + 0.28 * elastic);
        } else if (isFadeOut) {
          const shrink = 1 - t * 0.35;
          drawX1 = mx + (x1 - mx) * shrink;
          drawY1 = my + (y1 - my) * shrink;
          drawX2 = mx + (x2 - mx) * shrink;
          drawY2 = my + (y2 - my) * shrink;
        }

        const activeLineFx = saveData.cosmetics?.activeLineFx || 'classic';
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lineWidth * widthMult;

        if (!isWrongHighlight && !isPrematureEdge && !isDraftNew) {
          if (activeLineFx === 'neon_pulse') {
            ctx.shadowColor = strokeColor;
            ctx.shadowBlur = isNeon ? 16 : 10;
            ctx.lineWidth = lineWidth * widthMult * 1.08;
          } else if (activeLineFx === 'ink_brush') {
            ctx.lineWidth = lineWidth * widthMult * 1.24;
            ctx.globalAlpha = isFadeOut ? Math.max(0, 1 - t) : 0.9;
          } else if (activeLineFx === 'stardust') {
            ctx.shadowColor = '#fbbf24';
            ctx.shadowBlur = 9;
          } else if (isNeon) {
            ctx.shadowColor = strokeColor;
            ctx.shadowBlur = 10;
          }
        } else if (isNeon && !isWrongHighlight && !isPrematureEdge) {
          ctx.shadowColor = strokeColor;
          ctx.shadowBlur = 10;
        }

        ctx.beginPath();
        ctx.moveTo(drawX1, drawY1);
        ctx.lineTo(drawX2, drawY2);
        ctx.stroke();

        if (activeLineFx === 'stardust' && !isWrongHighlight && !isPrematureEdge && !isDraftNew && !isFadeOut) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(mx, my, Math.max(1.8, lineWidth * 0.36), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (renderState === 2) {
      let sCross = Math.max(4, cellSize * 0.11);
      ctx.save();
      if (isFadeOut) {
        ctx.globalAlpha = Math.max(0, 1 - t);
        sCross *= (1 - t * 0.35);
      } else if (anim && t < 1) {
        sCross *= Math.max(0.15, easeOutBack(t));
      }
      if (lockType === 'mine') {
        ctx.fillStyle = cItemMineBg;
        ctx.beginPath();
        ctx.arc(mx, my, sCross * 1.65, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = cItemMine;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx - sCross * 1.1, my - sCross * 1.1);
        ctx.lineTo(mx + sCross * 1.1, my + sCross * 1.1);
        ctx.moveTo(mx + sCross * 1.1, my - sCross * 1.1);
        ctx.lineTo(mx - sCross * 1.1, my + sCross * 1.1);
        ctx.stroke();
      } else {
        ctx.strokeStyle = isWrongHighlight ? cErr : (isDraftNew ? cDraft : cCross);
        ctx.lineWidth = isWrongHighlight ? 2.6 : 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx - sCross, my - sCross);
        ctx.lineTo(mx + sCross, my + sCross);
        ctx.moveTo(mx + sCross, my - sCross);
        ctx.lineTo(mx - sCross, my + sCross);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) drawEdgeItem('h', r, c, playerH[r][c], lockedH[r][c]);
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) drawEdgeItem('v', r, c, playerV[r][c], lockedV[r][c]);
  }

  // 6. Lattice Dots, Loose-End Hints & Branching Violation Warnings
  const dotRadius = Math.max(2.5, cellSize * 0.075);
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      ctx.fillStyle = cDot;
      ctx.beginPath();
      ctx.arc(pad + c * cellSize, pad + r * cellSize, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (assist.showLooseEnds && !analysis.isWin && !solutionRevealed && Array.isArray(analysis.looseEndVertices)) {
    ctx.save();
    for (const lv of analysis.looseEndVertices) {
      const lx = pad + lv.c * cellSize;
      const ly = pad + lv.r * cellSize;
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = cDraft;
      ctx.beginPath();
      ctx.arc(lx, ly, dotRadius * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = cDraft;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lx, ly, dotRadius * 2.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const bv of analysis.branchVertices) {
    ctx.strokeStyle = cErr;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pad + bv.c * cellSize, pad + bv.r * cellSize, dotRadius * 2.8, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // 7. Victory Energy Stream Sequence
  if (analysis.isWin && !solutionRevealed && !activeGame._victoryScheduled) {
    activeGame._victoryScheduled = true;
    activeGame._victoryAnimating = true;
    clearTimeout(victoryCheckTimer);
    victoryCheckTimer = setTimeout(() => {
      victoryCheckTimer = null;
      if (!activeGame || activeGame.solutionRevealed || !analyzeBoardState().isWin) {
        if (activeGame) {
          activeGame._victoryScheduled = false;
          activeGame._victoryAnimating = false;
        }
        return;
      }
      triggerHaptic([15, 40, 25]);
      if (typeof prefersReducedMotion === 'function' && prefersReducedMotion()) {
        handlePuzzleVictory();
        return;
      }
      if (boardView.scale > 1.02 || Math.abs(boardView.tx) > 4 || Math.abs(boardView.ty) > 4) {
        resetBoardView(true, false);
      }
      const gridPts = extractOrderedLoopPoints(activeGame.rows, activeGame.cols, activeGame.playerH, activeGame.playerV);
      const boardPts = gridPts.map(pt => ({
        x: metrics.pad + pt.c * metrics.cellSize,
        y: metrics.pad + pt.r * metrics.cellSize
      }));
      const dur = activeGame.mode === 'blitz'
        ? 420
        : (activeGame.mode === 'multiplayer' || activeGame.mode === 'daily' ? 650 : 850);
      activeGame._victoryFxPlayed = true;
      if (typeof playVictoryLoopEffect === 'function' && boardPts.length >= 4) {
        playVictoryLoopEffect(boardPts, dur, () => {
          if (activeGame && !activeGame.solutionRevealed) {
            handlePuzzleVictory();
          }
        });
      } else {
        activeGame._victoryFxPlayed = false;
        handlePuzzleVictory();
      }
    }, 80);
  }

  if (needsNextFrame) {
    scheduleDrawBoard();
  }
}

function findNearestEdge(px, py, isSwipeMove = false) {
  if (!activeGame) return null;
  const { rows, cols } = activeGame;
  const { pad, cellSize } = metrics;
  const maxPerpDist = cellSize * (isSwipeMove ? 0.30 : 0.36);
  const endMargin = isSwipeMove ? 0.16 : 0.08;

  let best = null;
  let bestDist = maxPerpDist;

  for (let r = 0; r <= rows; r++) {
    const ey = pad + r * cellSize;
    const dy = Math.abs(py - ey);
    if (dy > bestDist) continue;
    for (let c = 0; c < cols; c++) {
      const x1 = pad + c * cellSize;
      const t = (px - x1) / cellSize;
      if (t >= endMargin && t <= 1 - endMargin) {
        if (dy < bestDist) {
          bestDist = dy;
          best = { type: 'h', r, c };
        }
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    const y1 = pad + r * cellSize;
    const t = (py - y1) / cellSize;
    if (t < endMargin || t > 1 - endMargin) continue;
    for (let c = 0; c <= cols; c++) {
      const ex = pad + c * cellSize;
      const dx = Math.abs(px - ex);
      if (dx < bestDist) {
        bestDist = dx;
        best = { type: 'v', r, c };
      }
    }
  }

  return best;
}

function getCellSurroundingEdges(r, c) {
  return [
    { type: 'h', r, c },
    { type: 'h', r: r + 1, c },
    { type: 'v', r, c },
    { type: 'v', r, c: c + 1 }
  ];
}

function findSmartAssistClueCell(bx, by) {
  if (!activeGame) return null;
  const assist = typeof getBoardAssist === 'function' ? getBoardAssist() : null;
  const isTutorialMode = activeGame.mode === 'tutorial' || activeGame.mode === 'onboarding';
  const tutStep = isTutorialMode && typeof getCurrentTutorialStep === 'function' ? getCurrentTutorialStep()?.step : null;
  const hasTutTapHints = Boolean(tutStep && Array.isArray(tutStep.tapHintCells) && tutStep.tapHintCells.length > 0);
  if (!hasTutTapHints && (!assist || (!assist.autoCrossZero && !assist.autoCrossSatisfied))) return null;

  const { pad, cellSize } = metrics;
  const { rows, cols, clues } = activeGame;
  const fxCell = (bx - pad) / cellSize;
  const fyCell = (by - pad) / cellSize;
  const c = Math.floor(fxCell);
  const r = Math.floor(fyCell);
  if (r < 0 || r >= rows || c < 0 || c >= cols) return null;

  const val = clues[r][c];
  if (val < 0) return null;

  const lx = fxCell - c;
  const ly = fyCell - r;
  if (Math.hypot(lx - 0.5, ly - 0.5) > 0.27) return null;

  const edges = getCellSurroundingEdges(r, c);
  let solidCount = 0;
  let emptyUnlocked = 0;
  for (const e of edges) {
    const st = getEdgeValue(e);
    if (st === 1) solidCount++;
    else if (st === 0 && !isEdgeLocked(e)) emptyUnlocked++;
  }
  if (emptyUnlocked === 0) return null;

  const isForcedTapHint = hasTutTapHints && tutStep.tapHintCells.some(([tr, tc]) => tr === r && tc === c);
  const allowZero = Boolean((assist && assist.autoCrossZero) || isForcedTapHint);
  const allowSatisfied = Boolean((assist && assist.autoCrossSatisfied) || isForcedTapHint);

  if (val === 0 && allowZero) return { r, c };
  if (val > 0 && allowSatisfied && solidCount === val) return { r, c };
  return null;
}

function evaluateAfterMove(isUserMutation = true) {
  if (!activeGame) return;
  const { rows, cols, clues } = activeGame;
  const analysis = analyzeBoardState();
  if (!activeGame.completedCluesSet) activeGame.completedCluesSet = new Set();

  // Clue completion combo (pentatonic pluck/xylophone + cell glow ripple)
  const newlyDone = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const val = clues[r][c];
      if (val < 0) continue;
      const ck = `${r},${c}`;
      if (activeGame.completedCluesSet.has(ck)) continue;
      let satisfied = false;
      if (val === 0) {
        const edges = getCellSurroundingEdges(r, c);
        satisfied = edges.every(e => getEdgeValue(e) === 2);
      } else {
        satisfied = analysis.clueStatus[r][c] === 'done';
      }
      if (satisfied) {
        activeGame.completedCluesSet.add(ck);
        newlyDone.push({ r, c });
      }
    }
  }

  if (isUserMutation && newlyDone.length > 0 && !analysis.isWin) {
    const nowMs = Date.now();
    newlyDone.forEach((cell, idx) => {
      if (lastClueDoneAt > 0 && (nowMs - lastClueDoneAt) <= 3200) {
        comboCount++;
      } else {
        comboCount = 1;
      }
      lastClueDoneAt = nowMs;
      if (comboCount > (activeGame.maxCombo || 0)) {
        activeGame.maxCombo = comboCount;
      }
      if (typeof playPentatonicComboNote === 'function') {
        playPentatonicComboNote(comboCount, idx * 0.065);
      }
      if (typeof spawnCellGlowRipple === 'function') {
        spawnCellGlowRipple(cell.r, cell.c, comboCount);
      }
    });
    if (comboCount >= 2 && typeof showClueComboBadge === 'function') {
      showClueComboBadge(comboCount);
    }
  }

  // Error feedback: new branch vertex or newly formed premature closed loop
  const prevBranches = activeGame._prevBranchCount || 0;
  const prevPremature = Boolean(activeGame._prevPrematureLoop);
  const curBranches = analysis.branchVertices.length;
  const curPremature = Boolean(analysis.prematureLoop);
  activeGame._prevBranchCount = curBranches;
  activeGame._prevPrematureLoop = curPremature;

  if (isUserMutation && (curBranches > prevBranches || (curPremature && !prevPremature))) {
    triggerHaptic([28, 35, 28]);
    triggerBoardShake();
    if (typeof triggerBoardErrorPulse === 'function') triggerBoardErrorPulse();
    playSfx('error');
    if (typeof spawnErrorVertexPulse === 'function') {
      for (const bv of analysis.branchVertices) {
        spawnErrorVertexPulse(bv.r, bv.c);
      }
    }
  }
}

function applySmartAssistClueCell(r, c) {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed) return;
  const edges = getCellSurroundingEdges(r, c).filter(e => getEdgeValue(e) === 0 && !isEdgeLocked(e));
  if (edges.length === 0) return;

  pushUndoSnapshot();
  for (const e of edges) {
    setEdgeValue(e, 2);
    recordEdgeAnimation(e, 0, 2);
  }
  triggerHaptic(10);
  playSfx('cross');
  if (typeof spawnCellGlowRipple === 'function') spawnCellGlowRipple(r, c, 1);
  updateMyMultiplayerProgress();
  checkTutorialStepAutoAdvance();
  if (typeof checkActiveHintAutoClear === 'function') checkActiveHintAutoClear();
  evaluateAfterMove(true);
  if (typeof saveDailyInProgress === 'function') saveDailyInProgress();
  if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
  scheduleDrawBoard();
}

function getCanvasLocalPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
}

function computeNextEdgeState(edge, button = 0) {
  const curVal = getEdgeValue(edge);
  if (button === 2 || toolMode === 'cross') {
    return curVal === 2 ? 0 : 2;
  }
  if (toolMode === 'cycle') {
    return (curVal + 1) % 3;
  }
  return curVal === 1 ? 0 : 1;
}

function findCellAtBoardPoint(bx, by) {
  if (!activeGame) return null;
  const { pad, cellSize } = metrics;
  const c = Math.floor((bx - pad) / cellSize);
  const r = Math.floor((by - pad) / cellSize);
  if (r < 0 || r >= activeGame.rows || c < 0 || c >= activeGame.cols) return null;
  return { r, c };
}

function commitCellShade(r, c, targetVal, withUndo = true) {
  if (!activeGame) return;
  if (!Array.isArray(activeGame.cellShading)) {
    activeGame.cellShading = Array.from({ length: activeGame.rows }, () => Array(activeGame.cols).fill(0));
  }
  if (activeGame.cellShading[r][c] === targetVal) return;
  if (withUndo) pushUndoSnapshot();
  activeGame.cellShading[r][c] = targetVal;
  triggerHaptic(6);
  playSfx('cross');
  if (typeof saveDailyInProgress === 'function') saveDailyInProgress();
  if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
  scheduleDrawBoard();
}

function commitSingleEdge(edge, targetVal, withUndo = true) {
  if (!activeGame || isEdgeLocked(edge)) return false;
  const prev = getEdgeValue(edge);
  if (prev === targetVal) return false;
  if (withUndo) pushUndoSnapshot();
  setEdgeValue(edge, targetVal);
  recordEdgeAnimation(edge, prev, targetVal);
  triggerHaptic(withUndo ? 8 : 6);
  playSfx(targetVal === 1 ? 'draw' : (targetVal === 2 ? 'cross' : 'erase'));
  updateMyMultiplayerProgress();
  checkTutorialStepAutoAdvance();
  if (typeof checkActiveHintAutoClear === 'function') checkActiveHintAutoClear();
  evaluateAfterMove(true);
  if (typeof saveDailyInProgress === 'function') saveDailyInProgress();
  if (typeof saveTowerRunProgress === 'function') saveTowerRunProgress();
  scheduleDrawBoard();
  return true;
}

function cancelPendingPress() {
  if (!pendingPress) return;
  if (pendingPress.timerId) {
    clearTimeout(pendingPress.timerId);
    pendingPress.timerId = null;
  }
  pendingPress = null;
}

function initPinchGesture() {
  const pts = Array.from(activePointers.values());
  if (pts.length < 2) return;
  const p1 = pts[0];
  const p2 = pts[1];
  const dist = Math.hypot(p2.sx - p1.sx, p2.sy - p1.sy);
  const midX = (p1.sx + p2.sx) / 2;
  const midY = (p1.sy + p2.sy) / 2;
  pinchStart = {
    dist: Math.max(8, dist),
    midX,
    midY,
    anchor: canvasToBoard(midX, midY),
    scale: boardView.scale,
    tx: boardView.tx,
    ty: boardView.ty
  };
}

canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('pointerdown', e => {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed || activeGame._victoryAnimating) return;

  if (e.pointerType === 'touch') {
    e.preventDefault();
    hoverEdge = null;
  }

  const { sx, sy } = getCanvasLocalPoint(e);
  activePointers.set(e.pointerId, { sx, sy, pointerType: e.pointerType });

  // Two-finger pinch-to-zoom & pan activation
  if (activePointers.size >= 2) {
    cancelPendingPress();
    if (
      lastSingleStrokeUndoMark &&
      (performance.now() - lastSingleStrokeUndoMark.time) < 160 &&
      activeGame.undoStack.length === lastSingleStrokeUndoMark.undoLen + 1
    ) {
      undoMove();
    }
    lastSingleStrokeUndoMark = null;
    isPinching = true;
    pinchCooldown = true;
    isDragging = false;
    lastDraggedEdgeKey = null;
    activePressEdge = null;
    hoverEdge = null;
    viewAnim = null;
    initPinchGesture();
    scheduleDrawBoard();
    return;
  }

  if (pinchCooldown) return;

  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (_) {}

  // 1-Finger Pan mode when zoomed in
  if (isPanToolActive && boardView.scale > 1.02) {
    panDragState = {
      pointerId: e.pointerId,
      startSx: sx,
      startSy: sy,
      fromTx: boardView.tx,
      fromTy: boardView.ty
    };
    return;
  }

  const { x: bx, y: by } = canvasToBoard(sx, sy);

  // Cell Shading painting mode (bypasses smart-assist clue auto-cross & edge snap)
  if (toolMode === 'shade' && e.button !== 2) {
    const cell = findCellAtBoardPoint(bx, by);
    if (cell) {
      if (!Array.isArray(activeGame.cellShading)) {
        activeGame.cellShading = Array.from({ length: activeGame.rows }, () => Array(activeGame.cols).fill(0));
      }
      const cur = activeGame.cellShading[cell.r][cell.c] || 0;
      shadeTargetState = (cur + 1) % 3;
      lastShadeCellKey = `${cell.r},${cell.c}`;
      isDragging = true;
      commitCellShade(cell.r, cell.c, shadeTargetState, true);
    }
    return;
  }

  // Smart assist clue cell tap detection (committed on clean pointerup so pinch never misfires)
  if (e.button !== 2) {
    const smartCell = findSmartAssistClueCell(bx, by);
    if (smartCell) {
      pendingPress = {
        type: 'clue',
        pointerId: e.pointerId,
        r: smartCell.r,
        c: smartCell.c,
        startSx: sx,
        startSy: sy,
        timerId: null
      };
      return;
    }
  }

  const edge = findNearestEdge(bx, by, false);
  if (!edge) return;

  if (isEdgeLocked(edge)) {
    triggerHaptic(18);
    showToast('此為道具鎖定的確定標記，無法再更改');
    return;
  }

  const assist = typeof getBoardAssist === 'function' ? getBoardAssist() : { longPressCross: true };
  const useLongPress = Boolean(assist.longPressCross && e.button !== 2 && (toolMode === 'line' || toolMode === 'cycle'));
  const edgeKey = `${edge.type}:${edge.r},${edge.c}`;

  if (useLongPress) {
    activePressEdge = edge;
    const pressObj = {
      type: 'edge',
      pointerId: e.pointerId,
      edge,
      startSx: sx,
      startSy: sy,
      startAt: performance.now(),
      button: e.button,
      timerId: null
    };
    pressObj.timerId = setTimeout(() => {
      if (!pendingPress || pendingPress !== pressObj || isPinching || !activeGame || activeGame.isPaused || activeGame.solutionRevealed) return;
      const cur = getEdgeValue(edge);
      const target = cur === 2 ? 0 : 2;
      pendingPress = null;
      isDragging = true;
      dragTargetState = target;
      lastDraggedEdgeKey = edgeKey;
      commitSingleEdge(edge, target, true);
      triggerHaptic(16);
    }, LONG_PRESS_CROSS_MS);
    pendingPress = pressObj;
    scheduleDrawBoard();
    return;
  }

  dragTargetState = computeNextEdgeState(edge, e.button);
  lastSingleStrokeUndoMark = { time: performance.now(), undoLen: activeGame.undoStack.length };
  isDragging = true;
  activePressEdge = edge;
  lastDraggedEdgeKey = edgeKey;
  commitSingleEdge(edge, dragTargetState, true);
});

canvas.addEventListener('pointermove', e => {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed || activeGame._victoryAnimating) return;

  const { sx, sy } = getCanvasLocalPoint(e);
  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, { sx, sy, pointerType: e.pointerType });
  }

  // Handle two-finger pinch-to-zoom and drag pan
  if (isPinching && activePointers.size >= 2 && pinchStart) {
    const pts = Array.from(activePointers.values());
    const p1 = pts[0];
    const p2 = pts[1];
    const curDist = Math.hypot(p2.sx - p1.sx, p2.sy - p1.sy);
    const curMidX = (p1.sx + p2.sx) / 2;
    const curMidY = (p1.sy + p2.sy) / 2;
    const newScale = Math.max(1, Math.min(getMaxBoardScale(), pinchStart.scale * (curDist / pinchStart.dist)));
    const cx0 = metrics.originX + metrics.boardWidth / 2;
    const cy0 = metrics.originY + metrics.boardHeight / 2;
    boardView.scale = newScale;
    boardView.tx = curMidX - cx0 - (pinchStart.anchor.x - metrics.boardWidth / 2) * newScale;
    boardView.ty = curMidY - cy0 - (pinchStart.anchor.y - metrics.boardHeight / 2) * newScale;
    clampBoardView();
    scheduleDrawBoard();
    return;
  }

  // Handle 1-finger pan mode drag
  if (panDragState && panDragState.pointerId === e.pointerId) {
    boardView.tx = panDragState.fromTx + (sx - panDragState.startSx);
    boardView.ty = panDragState.fromTy + (sy - panDragState.startSy);
    clampBoardView();
    scheduleDrawBoard();
    return;
  }

  if (toolMode === 'shade' && isDragging) {
    const { x: bx, y: by } = canvasToBoard(sx, sy);
    const cell = findCellAtBoardPoint(bx, by);
    if (cell) {
      const ck = `${cell.r},${cell.c}`;
      if (ck !== lastShadeCellKey) {
        lastShadeCellKey = ck;
        commitCellShade(cell.r, cell.c, shadeTargetState, false);
      }
    }
    return;
  }

  if (pendingPress && pendingPress.pointerId === e.pointerId) {
    const moveDist = Math.hypot(sx - pendingPress.startSx, sy - pendingPress.startSy);
    if (pendingPress.type === 'clue') {
      if (moveDist > 10) cancelPendingPress();
      return;
    }
    if (pendingPress.type === 'edge') {
      if (moveDist > 7) {
        const staged = pendingPress;
        cancelPendingPress();
        dragTargetState = computeNextEdgeState(staged.edge, staged.button);
        isDragging = true;
        activePressEdge = staged.edge;
        lastDraggedEdgeKey = `${staged.edge.type}:${staged.edge.r},${staged.edge.c}`;
        commitSingleEdge(staged.edge, dragTargetState, true);
      } else {
        return;
      }
    }
  }

  const { x: bx, y: by } = canvasToBoard(sx, sy);

  if (!isDragging) {
    if (e.pointerType === 'touch') {
      if (hoverEdge) {
        hoverEdge = null;
        scheduleDrawBoard();
      }
      return;
    }
    if (toolMode === 'shade' || isPanToolActive) {
      if (hoverEdge) {
        hoverEdge = null;
        scheduleDrawBoard();
      }
      return;
    }
    const h = findNearestEdge(bx, by, false);
    const prevKey = hoverEdge ? `${hoverEdge.type}:${hoverEdge.r},${hoverEdge.c}` : '';
    const newKey = h ? `${h.type}:${h.r},${h.c}` : '';
    if (prevKey !== newKey) {
      hoverEdge = h;
      scheduleDrawBoard();
    }
    return;
  }

  const edge = findNearestEdge(bx, by, true);
  if (!edge || isEdgeLocked(edge)) return;
  const key = `${edge.type}:${edge.r},${edge.c}`;
  if (key === lastDraggedEdgeKey) return;

  lastDraggedEdgeKey = key;
  activePressEdge = edge;
  lastSingleStrokeUndoMark = null;
  if (getEdgeValue(edge) !== dragTargetState) {
    commitSingleEdge(edge, dragTargetState, false);
  } else {
    scheduleDrawBoard();
  }
});

canvas.addEventListener('pointerup', e => {
  activePointers.delete(e.pointerId);
  if (panDragState && panDragState.pointerId === e.pointerId) {
    panDragState = null;
  }

  if (isPinching) {
    if (activePointers.size < 2) {
      isPinching = false;
      pinchStart = null;
    }
    if (activePointers.size === 0) {
      pinchCooldown = false;
    }
    return;
  }

  if (pendingPress && pendingPress.pointerId === e.pointerId) {
    const staged = pendingPress;
    cancelPendingPress();
    if (staged.type === 'clue') {
      applySmartAssistClueCell(staged.r, staged.c);
    } else if (staged.type === 'edge') {
      const target = computeNextEdgeState(staged.edge, staged.button);
      commitSingleEdge(staged.edge, target, true);
    }
  }

  isDragging = false;
  lastDraggedEdgeKey = null;
  lastShadeCellKey = null;
  activePressEdge = null;
  if (activePointers.size === 0) {
    pinchCooldown = false;
  }
  scheduleDrawBoard();
});

canvas.addEventListener('pointercancel', e => {
  activePointers.delete(e.pointerId);
  cancelPendingPress();
  isDragging = false;
  panDragState = null;
  lastDraggedEdgeKey = null;
  lastShadeCellKey = null;
  activePressEdge = null;
  hoverEdge = null;
  if (activePointers.size < 2) {
    isPinching = false;
    pinchStart = null;
  }
  if (activePointers.size === 0) {
    pinchCooldown = false;
  }
  scheduleDrawBoard();
});

canvas.addEventListener('pointerleave', () => {
  if (!isDragging && !pendingPress && hoverEdge) {
    hoverEdge = null;
    scheduleDrawBoard();
  }
});

// Desktop wheel zoom centered around cursor
canvas.addEventListener('wheel', e => {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed) return;
  if (boardView.scale <= 1 && e.deltaY >= 0) return;
  e.preventDefault();
  viewAnim = null;
  const { sx, sy } = getCanvasLocalPoint(e);
  const anchor = canvasToBoard(sx, sy);
  const factor = e.deltaY < 0 ? 1.12 : 0.89;
  const newScale = Math.max(1, Math.min(getMaxBoardScale(), boardView.scale * factor));
  const cx0 = metrics.originX + metrics.boardWidth / 2;
  const cy0 = metrics.originY + metrics.boardHeight / 2;
  boardView.scale = newScale;
  boardView.tx = sx - cx0 - (anchor.x - metrics.boardWidth / 2) * newScale;
  boardView.ty = sy - cy0 - (anchor.y - metrics.boardHeight / 2) * newScale;
  clampBoardView();
  scheduleDrawBoard();
}, { passive: false });
