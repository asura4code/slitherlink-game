/**
 * Logical Deductive Hint Engine (Phase 2)
 * Finds human-understandable next deductions before falling back to a clue-guided edge.
 */

const HINT_COIN_COST = 40;

function getSurroundingEdgesInfo(game, r, c) {
  const edges = [
    { type: 'h', r, c },
    { type: 'h', r: r + 1, c },
    { type: 'v', r, c },
    { type: 'v', r, c: c + 1 }
  ];
  let solid = 0;
  let cross = 0;
  const unmarked = [];
  for (const e of edges) {
    const val = e.type === 'h' ? game.playerH[e.r][e.c] : game.playerV[e.r][e.c];
    if (val === 1) solid++;
    else if (val === 2) cross++;
    else unmarked.push(e);
  }
  return { edges, solid, cross, unmarked };
}

function getEdgeStateFromGame(game, type, r, c) {
  if (r < 0 || c < 0) return -1;
  if (type === 'h') {
    if (r > game.rows || c >= game.cols) return -1;
    return game.playerH[r][c];
  }
  if (r >= game.rows || c > game.cols) return -1;
  return game.playerV[r][c];
}

function getVertexIncidentEdges(game, vr, vc) {
  const out = [];
  if (vc > 0) out.push({ type: 'h', r: vr, c: vc - 1 });
  if (vc < game.cols) out.push({ type: 'h', r: vr, c: vc });
  if (vr > 0) out.push({ type: 'v', r: vr - 1, c: vc });
  if (vr < game.rows) out.push({ type: 'v', r: vr, c: vc });
  return out;
}

function toTargetTuples(edges, wantState) {
  return edges.map(e => [e.type, e.r, e.c, wantState]);
}

function computeLogicalHint(game) {
  if (!game) return null;
  const { rows, cols, clues, playerH, playerV, solutionH, solutionV } = game;
  const isTouch = typeof isTouchDevice === 'function' ? isTouchDevice() : false;

  // 1. Clue 0: all surrounding edges must be crossed
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (clues[r][c] !== 0) continue;
      const info = getSurroundingEdgesInfo(game, r, c);
      if (info.unmarked.length > 0) {
        return {
          ruleName: '數字 0 四周必叉',
          message: `數字「0」四周不能有任何實線，${isTouch ? '直接點一下 0 中心' : '點擊 0 中心'}即可把剩餘邊全部打叉。`,
          highlightCells: [[r, c]],
          targetEdges: toTargetTuples(info.unmarked, 2)
        };
      }
    }
  }

  // 2. Satisfied clue: remaining unmarked edges must be crossed
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const val = clues[r][c];
      if (val <= 0) continue;
      const info = getSurroundingEdgesInfo(game, r, c);
      if (info.solid === val && info.unmarked.length > 0) {
        return {
          ruleName: '已滿足數字自動補叉',
          message: `「${val}」周圍已經畫滿 ${val} 條實線，剩餘空白邊必為叉叉（點數字中心可自動補叉）。`,
          highlightCells: [[r, c]],
          targetEdges: toTargetTuples(info.unmarked, 2)
        };
      }
    }
  }

  // 3. Remaining unmarked edges exactly fill clue requirement
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const val = clues[r][c];
      if (val <= 0) continue;
      const info = getSurroundingEdgesInfo(game, r, c);
      if (info.unmarked.length > 0 && info.solid + info.unmarked.length === val) {
        return {
          ruleName: '剩餘邊數剛好符合',
          message: `「${val}」扣掉已排除的叉叉後，只剩下 ${info.unmarked.length} 條空白邊可用，必須全部畫成實線。`,
          highlightCells: [[r, c]],
          targetEdges: toTargetTuples(info.unmarked, 1)
        };
      }
    }
  }

  // 4. Corner rules (Corner 3 -> outer 2 edges solid; Corner 1 -> outer 2 edges cross)
  const corners = [
    { r: 0, c: 0, outer: [{ type: 'h', r: 0, c: 0 }, { type: 'v', r: 0, c: 0 }] },
    { r: 0, c: cols - 1, outer: [{ type: 'h', r: 0, c: cols - 1 }, { type: 'v', r: 0, c: cols }] },
    { r: rows - 1, c: 0, outer: [{ type: 'h', r: rows, c: 0 }, { type: 'v', r: rows - 1, c: 0 }] },
    { r: rows - 1, c: cols - 1, outer: [{ type: 'h', r: rows, c: cols - 1 }, { type: 'v', r: rows - 1, c: cols }] }
  ];
  for (const cn of corners) {
    const val = clues[cn.r]?.[cn.c];
    if (val === 3) {
      const todo = cn.outer.filter(e => getEdgeStateFromGame(game, e.type, e.r, e.c) === 0);
      if (todo.length > 0) {
        return {
          ruleName: '角落的 3 定式',
          message: '角落「3」若不走外側兩邊就湊不滿 3 條線，因此這兩條外牆必畫實線。',
          highlightCells: [[cn.r, cn.c]],
          targetEdges: toTargetTuples(todo, 1)
        };
      }
    } else if (val === 1) {
      const todo = cn.outer.filter(e => getEdgeStateFromGame(game, e.type, e.r, e.c) === 0);
      if (todo.length > 0) {
        return {
          ruleName: '角落的 1 定式',
          message: '角落「1」若畫外牆會迫使轉角同時連上兩條線而違規，因此外牆兩邊必打叉。',
          highlightCells: [[cn.r, cn.c]],
          targetEdges: toTargetTuples(todo, 2)
        };
      }
    }
  }

  // 5. Adjacent 3-3 and 0-3 classic patterns
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (clues[r][c] !== 3) continue;
      // Horizontal neighbor (r, c+1)
      if (c + 1 < cols && clues[r][c + 1] === 3) {
        const mustSolid = [
          { type: 'v', r, c },
          { type: 'v', r, c: c + 1 },
          { type: 'v', r, c: c + 2 }
        ].filter(e => getEdgeStateFromGame(game, e.type, e.r, e.c) === 0);
        if (mustSolid.length > 0) {
          return {
            ruleName: '3-3 相鄰定式',
            message: '左右相鄰的兩顆「3」，中間共用邊與兩側平行外邊必定全部為實線。',
            highlightCells: [[r, c], [r, c + 1]],
            targetEdges: toTargetTuples(mustSolid, 1)
          };
        }
      }
      // Vertical neighbor (r+1, c)
      if (r + 1 < rows && clues[r + 1][c] === 3) {
        const mustSolid = [
          { type: 'h', r, c },
          { type: 'h', r: r + 1, c },
          { type: 'h', r: r + 2, c }
        ].filter(e => getEdgeStateFromGame(game, e.type, e.r, e.c) === 0);
        if (mustSolid.length > 0) {
          return {
            ruleName: '3-3 相鄰定式',
            message: '上下相鄰的兩顆「3」，中間共用邊與上下平行外邊必定全部為實線。',
            highlightCells: [[r, c], [r + 1, c]],
            targetEdges: toTargetTuples(mustSolid, 1)
          };
        }
      }
      // Adjacent 0-3
      const adj = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
      for (const [nr, nc] of adj) {
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (clues[nr][nc] !== 0) continue;
        let shared;
        if (nr === r - 1) shared = `h:${r},${c}`;
        else if (nr === r + 1) shared = `h:${r + 1},${c}`;
        else if (nc === c - 1) shared = `v:${r},${c}`;
        else shared = `v:${r},${c + 1}`;
        const others = getSurroundingEdgesInfo(game, r, c).unmarked.filter(e => `${e.type}:${e.r},${e.c}` !== shared);
        if (others.length > 0) {
          return {
            ruleName: '0-3 相鄰定式',
            message: '「3」與「0」共用邊被封鎖後，其餘三條邊必定全部都要畫成實線。',
            highlightCells: [[r, c], [nr, nc]],
            targetEdges: toTargetTuples(others, 1)
          };
        }
      }
    }
  }

  // 6. Degree-1 loose vertex with only 1 unmarked escape edge (must extend) or 0 solid dead-end edge (must cross)
  for (let vr = 0; vr <= rows; vr++) {
    for (let vc = 0; vc <= cols; vc++) {
      const inc = getVertexIncidentEdges(game, vr, vc);
      let solid = 0;
      const unmarked = [];
      for (const e of inc) {
        const st = getEdgeStateFromGame(game, e.type, e.r, e.c);
        if (st === 1) solid++;
        else if (st === 0) unmarked.push(e);
      }
      if (solid === 1 && unmarked.length === 1) {
        return {
          ruleName: '單一出口強制延伸',
          message: '此線頭只剩下唯一一個出口方向，為了不留下斷點，這條邊必畫實線。',
          highlightCells: [],
          targetEdges: toTargetTuples(unmarked, 1)
        };
      }
      if (solid === 0 && unmarked.length === 1) {
        return {
          ruleName: '死胡同排除',
          message: '此頂點只剩一條空白邊且沒有連線來源，若畫線會變死路，必定打叉排除。',
          highlightCells: [],
          targetEdges: toTargetTuples(unmarked, 2)
        };
      }
      if (solid === 2 && unmarked.length > 0) {
        return {
          ruleName: '頂點已滿自動排除',
          message: '每個點最多只能連接 2 條線，此轉角已滿，其餘相鄰空白邊必打叉。',
          highlightCells: [],
          targetEdges: toTargetTuples(unmarked, 2)
        };
      }
    }
  }

  // 7. Prevent premature small closed loop
  const analysis = analyzeBoardState();
  if (analysis.componentCount >= 1) {
    const adj = new Map();
    const addEdge = (u, v) => {
      if (!adj.has(u)) adj.set(u, []);
      if (!adj.has(v)) adj.set(v, []);
      adj.get(u).push(v);
      adj.get(v).push(u);
    };
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (playerH[r][c] === 1) addEdge(`${r},${c}`, `${r},${c + 1}`);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= cols; c++) {
        if (playerV[r][c] === 1) addEdge(`${r},${c}`, `${r + 1},${c}`);
      }
    }

    const canReach = (start, target) => {
      if (!adj.has(start) || !adj.has(target)) return false;
      const seen = new Set([start]);
      const q = [start];
      while (q.length > 0) {
        const cur = q.shift();
        if (cur === target) return true;
        for (const nxt of (adj.get(cur) || [])) {
          if (!seen.has(nxt)) { seen.add(nxt); q.push(nxt); }
        }
      }
      return false;
    };

    const totalSolEdges = game.totalSolEdges || (() => {
      let t = 0;
      solutionH.forEach(row => row.forEach(v => { if (v === 1) t++; }));
      solutionV.forEach(row => row.forEach(v => { if (v === 1) t++; }));
      return t;
    })();
    let curSolid = 0;
    playerH.forEach(row => row.forEach(v => { if (v === 1) curSolid++; }));
    playerV.forEach(row => row.forEach(v => { if (v === 1) curSolid++; }));

    if (curSolid + 1 < totalSolEdges) {
      for (let r = 0; r <= rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (playerH[r][c] !== 0) continue;
          const u = `${r},${c}`;
          const v = `${r},${c + 1}`;
          if ((adj.get(u)?.length === 1) && (adj.get(v)?.length === 1) && canReach(u, v)) {
            return {
              ruleName: '避免提早閉合小圈',
              message: '如果連起這條邊，線段會提早圍成獨立小迴圈，因此這條邊必打叉。',
              highlightCells: [],
              targetEdges: [['h', r, c, 2]]
            };
          }
        }
      }
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c <= cols; c++) {
          if (playerV[r][c] !== 0) continue;
          const u = `${r},${c}`;
          const v = `${r + 1},${c}`;
          if ((adj.get(u)?.length === 1) && (adj.get(v)?.length === 1) && canReach(u, v)) {
            return {
              ruleName: '避免提早閉合小圈',
              message: '如果連起這條邊，線段會提早圍成獨立小迴圈，因此這條邊必打叉。',
              highlightCells: [],
              targetEdges: [['v', r, c, 2]]
            };
          }
        }
      }
    }
  }

  // 8. Guided fallback using solution (adjacent to an unsatisfied clue cell)
  const fallbackCandidates = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (clues[r][c] < 0) continue;
      const info = getSurroundingEdgesInfo(game, r, c);
      for (const e of info.unmarked) {
        const want = e.type === 'h' ? solutionH[e.r][e.c] : solutionV[e.r][e.c];
        if (want === 1) {
          fallbackCandidates.push({ r, c, edge: e, want: 1, priority: clues[r][c] });
        }
      }
    }
  }
  if (fallbackCandidates.length > 0) {
    fallbackCandidates.sort((a, b) => b.priority - a.priority);
    const pick = fallbackCandidates[0];
    return {
      ruleName: '關鍵推演提示',
      message: `試著專注觀察高亮數字「${clues[pick.r][pick.c]}」周圍，虛線標示處是一條確定的關鍵實線。`,
      highlightCells: [[pick.r, pick.c]],
      targetEdges: [[pick.edge.type, pick.edge.r, pick.edge.c, 1]]
    };
  }

  return null;
}

function updateDeductiveHintButtonUI() {
  const btn = document.getElementById('btnDeductiveHint');
  if (!btn) return;
  if (!activeGame || activeGame.mode !== 'standard') {
    btn.style.display = 'none';
    return;
  }
  btn.style.display = 'flex';
  if (!activeGame.freeHintUsed) {
    btn.innerHTML = `${uiIcon('lightbulb', 14)}<span>提示</span>`;
    btn.title = '每局第 1 次免費邏輯提示';
  } else {
    const radarCount = saveData.inventory?.logicRadar || 0;
    btn.innerHTML = radarCount > 0
      ? `${uiIcon('lightbulb', 14)}<span>提示(${radarCount})</span>`
      : `${uiIcon('lightbulb', 14)}<span>${HINT_COIN_COST}</span>`;
    btn.title = radarCount > 0 ? '消耗 1 個邏輯雷達道具' : `花費 ${HINT_COIN_COST} 金幣取得提示`;
  }
}

function showHintBannerUI(hint) {
  const banner = document.getElementById('hintBanner');
  const ruleEl = document.getElementById('hintRuleBadge');
  const textEl = document.getElementById('hintBannerText');
  if (!banner || !hint) return;
  if (ruleEl) ruleEl.textContent = hint.ruleName || '定式提示';
  if (textEl) textEl.textContent = hint.message || '';
  banner.classList.add('active');
  requestAnimationFrame(() => {
    if (typeof resizeCanvas === 'function') resizeCanvas();
    if (typeof drawBoard === 'function') drawBoard();
  });
}

function dismissActiveHint() {
  if (activeGame) activeGame.activeHint = null;
  const banner = document.getElementById('hintBanner');
  if (banner) banner.classList.remove('active');
  requestAnimationFrame(() => {
    if (typeof resizeCanvas === 'function') resizeCanvas();
    if (typeof drawBoard === 'function') drawBoard();
  });
}

function useDeductiveHint() {
  if (!activeGame || activeGame.isPaused || activeGame.solutionRevealed) return;
  if (activeGame.mode !== 'standard') {
    showToast('目前模式不開放邏輯提示');
    return;
  }
  const hint = computeLogicalHint(activeGame);
  if (!hint) {
    showToast('盤面目前沒有可提示的空白邊，試著檢查是否有畫錯的線段');
    return;
  }

  if (!activeGame.freeHintUsed) {
    activeGame.freeHintUsed = true;
    showToast('本局第 1 次免費定式提示已啟用');
  } else if ((saveData.inventory?.logicRadar || 0) > 0) {
    saveData.inventory.logicRadar--;
    activeGame.usedItemsCount++;
    persistSave();
    showToast('已使用 1 個邏輯雷達顯示定式提示');
  } else if (saveData.coins >= HINT_COIN_COST) {
    saveData.coins -= HINT_COIN_COST;
    activeGame.usedItemsCount++;
    persistSave();
    showToast(`已花費 ${HINT_COIN_COST} 金幣顯示定式提示`);
  } else {
    showToast(`金幣不足（需要 ${HINT_COIN_COST} 金幣或邏輯雷達）`);
    return;
  }

  activeGame.activeHint = {
    ...hint,
    expiresAt: Date.now() + 25000
  };
  updateDeductiveHintButtonUI();
  playSfx('click');
  showHintBannerUI(activeGame.activeHint);
}

function applyActiveHint() {
  if (!activeGame || !activeGame.activeHint || activeGame.isPaused || activeGame.solutionRevealed) return;
  const targets = activeGame.activeHint.targetEdges || [];
  if (targets.length === 0) {
    dismissActiveHint();
    return;
  }
  pushUndoSnapshot();
  for (const [et, er, ec, want] of targets) {
    const edge = { type: et, r: er, c: ec };
    if (!isEdgeLocked(edge) && getEdgeValue(edge) !== want) {
      const prev = getEdgeValue(edge);
      setEdgeValue(edge, want);
      if (typeof recordEdgeAnimation === 'function') recordEdgeAnimation(edge, prev, want);
    }
  }
  triggerHaptic(10);
  playSfx('draw');
  dismissActiveHint();
  if (typeof evaluateAfterMove === 'function') evaluateAfterMove(true);
  if (typeof scheduleDrawBoard === 'function') scheduleDrawBoard();
}

function checkActiveHintAutoClear() {
  if (!activeGame || !activeGame.activeHint) return;
  const targets = activeGame.activeHint.targetEdges || [];
  if (targets.length === 0) return;
  const allDone = targets.every(([et, er, ec, want]) => {
    const cur = et === 'h' ? activeGame.playerH[er][ec] : activeGame.playerV[er][ec];
    return cur === want;
  });
  if (allDone) {
    dismissActiveHint();
  }
}
