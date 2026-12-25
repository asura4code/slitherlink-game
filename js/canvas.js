/**
 * ============================================================================
 * 8. HTML5 CANVAS RENDERING & SWIPE-TO-DRAW (WITH LOCKED EDGE PROTECTION)
 * ============================================================================
 */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let metrics = { pad: 20, cellSize: 44, dpr: 1, width: 0, height: 0 };
let themeColorCache = null;
let drawRafId = 0;

let victoryCheckTimer = null;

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
  const availW = Math.max(120, stage.clientWidth - padX - 4);
  const availH = Math.max(120, stage.clientHeight - padY - 4);
  const minAvail = Math.min(availW, availH);

  // Adaptive board margin: tighter on small screens to maximize playable cell size on 10x10 / 12x12
  const pad = minAvail < 300
    ? Math.max(10, Math.floor(minAvail * 0.042))
    : Math.max(14, Math.min(22, Math.floor(minAvail * 0.052)));

  const cellW = Math.floor((availW - pad * 2) / activeGame.cols);
  const cellH = Math.floor((availH - pad * 2) / activeGame.rows);
  const cellSize = Math.max(14, Math.min(cellW, cellH));

  const width = cellSize * activeGame.cols + pad * 2;
  const height = cellSize * activeGame.rows + pad * 2;
  // Cap DPR at 2.5 to keep mobile GPU rendering silky smooth
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

  if (!force && metrics.width === width && metrics.height === height && metrics.dpr === dpr && metrics.cellSize === cellSize && metrics.pad === pad) {
    return;
  }

  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);

  metrics = { pad, cellSize, dpr, width, height };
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

function drawBoard() {
  if (!activeGame) return;
  if (!themeColorCache) refreshThemeColorCache();
  const { rows, cols, playerH, playerV, lockedH, lockedV, clues, draftSnapshot, radarBox, errorHighlight, solutionRevealed } = activeGame;
  const { pad, cellSize, dpr } = metrics;
  const analysis = analyzeBoardState();

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);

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
  const isNeon = saveData.unlocks.activeTheme === 'devils_plan_neon' || saveData.unlocks.activeTheme === 'retro_terminal';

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

  // 1b. Tutorial Step Highlight Cells & Target Edge Guides
  if (activeGame.mode === 'tutorial' && !solutionRevealed) {
    const tutInfo = getCurrentTutorialStep();
    if (tutInfo) {
      const { step } = tutInfo;
      if (Array.isArray(step.highlightCells)) {
        ctx.save();
        ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.lineWidth = 1.5;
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
          const x1 = pad + ec * cellSize;
          const y1 = pad + er * cellSize;
          const x2 = et === 'h' ? x1 + cellSize : x1;
          const y2 = et === 'v' ? y1 + cellSize : y1;
          if (want === 1) {
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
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
            const s = Math.max(4, cellSize * 0.1);
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
            ctx.lineWidth = 2;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(mx - s, my - s);
            ctx.lineTo(mx + s, my + s);
            ctx.moveTo(mx + s, my - s);
            ctx.lineTo(mx - s, my + s);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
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

  // 3. Hover edge hint (tool-aware preview on desktop)
  if (hoverEdge && isEdgeInBounds(hoverEdge) && !isDragging && !solutionRevealed && !isEdgeLocked(hoverEdge)) {
    const x1 = pad + hoverEdge.c * cellSize;
    const y1 = pad + hoverEdge.r * cellSize;
    const x2 = hoverEdge.type === 'h' ? x1 + cellSize : x1;
    const y2 = hoverEdge.type === 'v' ? y1 + cellSize : y1;
    ctx.save();
    if (toolMode === 'cross') {
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const s = Math.max(4, cellSize * 0.12);
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx - s, my - s);
      ctx.lineTo(mx + s, my + s);
      ctx.moveTo(mx + s, my - s);
      ctx.lineTo(mx - s, my + s);
      ctx.stroke();
    } else {
      ctx.strokeStyle = isNeon ? 'rgba(0, 212, 230, 0.28)' : 'rgba(45, 91, 255, 0.22)';
      ctx.lineWidth = Math.max(5, cellSize * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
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

  // 5. Player & Item-Locked Edges
  const lineWidth = Math.max(3.5, cellSize * 0.11);
  const drawEdgeItem = (type, r, c, state, lockType) => {
    if (state === 0) return;
    const x1 = pad + c * cellSize;
    const y1 = pad + r * cellSize;
    const x2 = type === 'h' ? x1 + cellSize : x1;
    const y2 = type === 'v' ? y1 + cellSize : y1;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const key = `${type}:${r},${c}`;

    const isWrongHighlight = errorHighlight &&
      ((type === 'h' && errorHighlight.hSet.has(key)) || (type === 'v' && errorHighlight.vSet.has(key)));

    const isDraftNew = !lockType && draftSnapshot && (
      (type === 'h' && draftSnapshot.h[r][c] !== state) ||
      (type === 'v' && draftSnapshot.v[r][c] !== state)
    );

    if (state === 1) {
      ctx.save();
      ctx.lineCap = 'round';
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
        ctx.lineWidth = lineWidth;
        if (solutionRevealed) {
          ctx.strokeStyle = cItemReveal;
        } else if (isWrongHighlight || analysis.prematureLoop) {
          ctx.strokeStyle = cErr;
        } else if (isDraftNew) {
          ctx.strokeStyle = cDraft;
          ctx.setLineDash([6, 5]);
        } else {
          ctx.strokeStyle = cLine;
        }

        if (isNeon && !isWrongHighlight) {
          ctx.shadowColor = solutionRevealed ? cItemReveal : (isDraftNew ? cDraft : cLine);
          ctx.shadowBlur = 10;
        }

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (state === 2) {
      const s = Math.max(4, cellSize * 0.11);
      ctx.save();
      if (lockType === 'mine') {
        ctx.fillStyle = cItemMineBg;
        ctx.beginPath();
        ctx.arc(mx, my, s * 1.65, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = cItemMine;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx - s * 1.1, my - s * 1.1);
        ctx.lineTo(mx + s * 1.1, my + s * 1.1);
        ctx.moveTo(mx + s * 1.1, my - s * 1.1);
        ctx.lineTo(mx - s * 1.1, my + s * 1.1);
        ctx.stroke();
      } else {
        ctx.strokeStyle = isWrongHighlight ? cErr : (isDraftNew ? cDraft : cCross);
        ctx.lineWidth = isWrongHighlight ? 2.6 : 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx - s, my - s);
        ctx.lineTo(mx + s, my + s);
        ctx.moveTo(mx + s, my - s);
        ctx.lineTo(mx - s, my + s);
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

  // 6. Lattice Dots & Branching Violation Warnings
  const dotRadius = Math.max(2.5, cellSize * 0.075);
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      ctx.fillStyle = cDot;
      ctx.beginPath();
      ctx.arc(pad + c * cellSize, pad + r * cellSize, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const bv of analysis.branchVertices) {
    ctx.strokeStyle = cErr;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pad + bv.c * cellSize, pad + bv.r * cellSize, dotRadius * 2.8, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);

  if (analysis.isWin && !solutionRevealed && !activeGame._victoryScheduled) {
    activeGame._victoryScheduled = true;
    clearTimeout(victoryCheckTimer);
    victoryCheckTimer = setTimeout(() => {
      victoryCheckTimer = null;
      if (activeGame && !activeGame.solutionRevealed && analyzeBoardState().isWin) {
        triggerHaptic([15, 40, 25]);
        handlePuzzleVictory();
      } else if (activeGame) {
        activeGame._victoryScheduled = false;
      }
    }, 100);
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

canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('pointerdown', e => {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const edge = findNearestEdge(px, py, false);
  if (!edge) return;

  if (isEdgeLocked(edge)) {
    triggerHaptic(18);
    showToast('🔒 此為道具鎖定的確定標記，無法再更改！');
    return;
  }

  if (e.pointerType === 'touch') {
    e.preventDefault();
    hoverEdge = null;
  }
  canvas.setPointerCapture(e.pointerId);
  pushUndoSnapshot();

  const curVal = getEdgeValue(edge);
  if (e.button === 2) {
    dragTargetState = curVal === 2 ? 0 : 2;
  } else if (toolMode === 'line') {
    dragTargetState = curVal === 1 ? 0 : 1;
  } else {
    dragTargetState = curVal === 2 ? 0 : 2;
  }

  setEdgeValue(edge, dragTargetState);
  triggerHaptic(8);
  playSfx(dragTargetState === 1 ? 'draw' : (dragTargetState === 2 ? 'cross' : 'erase'));
  isDragging = true;
  lastDraggedEdgeKey = `${edge.type}:${edge.r},${edge.c}`;
  updateMyMultiplayerProgress();
  checkTutorialStepAutoAdvance();
  scheduleDrawBoard();
});

canvas.addEventListener('pointermove', e => {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;

  if (!isDragging) {
    if (e.pointerType === 'touch') {
      if (hoverEdge) {
        hoverEdge = null;
        scheduleDrawBoard();
      }
      return;
    }
    const h = findNearestEdge(px, py, false);
    const prevKey = hoverEdge ? `${hoverEdge.type}:${hoverEdge.r},${hoverEdge.c}` : '';
    const newKey = h ? `${h.type}:${h.r},${h.c}` : '';
    if (prevKey !== newKey) {
      hoverEdge = h;
      scheduleDrawBoard();
    }
    return;
  }

  const edge = findNearestEdge(px, py, true);
  if (!edge || isEdgeLocked(edge)) return;
  const key = `${edge.type}:${edge.r},${edge.c}`;
  if (key === lastDraggedEdgeKey) return;

  lastDraggedEdgeKey = key;
  if (getEdgeValue(edge) !== dragTargetState) {
    setEdgeValue(edge, dragTargetState);
    triggerHaptic(6);
    playSfx(dragTargetState === 1 ? 'draw' : (dragTargetState === 2 ? 'cross' : 'erase'));
    updateMyMultiplayerProgress();
    checkTutorialStepAutoAdvance();
    scheduleDrawBoard();
  }
});

canvas.addEventListener('pointerup', () => {
  isDragging = false;
  lastDraggedEdgeKey = null;
});

canvas.addEventListener('pointercancel', () => {
  isDragging = false;
  lastDraggedEdgeKey = null;
  hoverEdge = null;
  scheduleDrawBoard();
});

canvas.addEventListener('pointerleave', () => {
  if (!isDragging && hoverEdge) {
    hoverEdge = null;
    scheduleDrawBoard();
  }
});
