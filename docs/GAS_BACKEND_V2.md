# Slitherlink v2 Google Apps Script (GAS) 後端擴充規格

> **向後相容保證**：新版前端對舊版 GAS 或離線環境 100% 向下相容。即使尚未升級 GAS，所有新功能（每日 3 格獨立挑戰、無盡爬塔、每日任務、每週通行證、成就徽章、貼圖與一鍵再戰）皆可正常運作；升級 GAS 後即可啟用「全服爬塔榜」、「排行榜外框與徽章同步」、「跨裝置多人一鍵再戰」與「即時互動貼圖跨裝置廣播」。

---

## 1. Google Sheets 工作表欄位擴充

### 新增工作表：`TowerScores`
| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `playerUUID` | string | 玩家唯一識別碼（Primary Key） |
| `nickname` | string | 顯示暱稱 |
| `bestFloor` | number | 歷史最高突破層數 |
| `bestElapsedSec` | number | 該次最高樓層累計耗時（秒） |
| `avatarFrame` | string | 選用：`none` / `gold_ring` / `emerald_laurel` / `neon_hex` / `flame_aura` / `prism_crown` |
| `badges` | string (JSON) | 選用：最多 3 枚成就徽章 ID 陣列（例如 `["first_loop","tower_5"]`） |
| `updatedAt` | string (ISO) | 最後更新時間 |

### 既有工作表新增選用欄位
在 `GlobalScores`、`WeeklyScores`、`DailyScores`、`BlitzScores` 最右側新增兩欄即可（既有歷史資料留空完全沒問題）：
- `avatarFrame`（string）
- `badges`（string，JSON 陣列字串）

### 多人對戰 `Rooms` 工作表
現有 `slots` JSON 物件可額外保留選用欄位：
- `slot.reaction`: `{ id: string, text: string, ts: number } | null`
- `room.matchSeed`: 執行 `rematchRoom` 時更新為新隨機種子字串，訪客端輪詢偵測到種子改變即自動進入下一局。

---

## 2. `doGet` 擴充（`action === 'getAll'`）

在原本回傳物件中加上 `towerScores` 陣列：

```javascript
function readTowerScores(ss) {
  var sheet = ss.getSheetByName('TowerScores');
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  var header = values[0];
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!row[0]) continue;
    var badges = [];
    try { badges = row[5] ? JSON.parse(row[5]) : []; } catch (_) {}
    out.push({
      playerUUID: String(row[0]),
      nickname: String(row[1] || '圍籬挑戰者'),
      bestFloor: Number(row[2] || 0),
      bestElapsedSec: Number(row[3] || 0),
      avatarFrame: String(row[4] || 'none'),
      badges: Array.isArray(badges) ? badges.slice(0, 3) : []
    });
  }
  out.sort(function(a, b) {
    return (b.bestFloor - a.bestFloor) || ((a.bestElapsedSec || 99999) - (b.bestElapsedSec || 99999));
  });
  return out.slice(0, 100);
}

// 於 action === 'getAll' 回傳 JSON 中加入：
// towerScores: readTowerScores(ss)
```

---

## 3. `doPost` 新增 Actions

### 3.1 `submitTowerScore`
```javascript
if (action === 'submitTowerScore') {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('TowerScores') || ss.insertSheet('TowerScores');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['playerUUID', 'nickname', 'bestFloor', 'bestElapsedSec', 'avatarFrame', 'badges', 'updatedAt']);
  }
  var uuid = String(body.playerUUID || '');
  var nick = String(body.nickname || '圍籬挑戰者').slice(0, 12);
  var floor = Math.max(0, Math.floor(Number(body.bestFloor) || 0));
  var elapsed = Math.max(0, Math.floor(Number(body.bestElapsedSec) || 0));
  var frame = String(body.avatarFrame || 'none');
  var badgesJson = JSON.stringify(Array.isArray(body.badges) ? body.badges.slice(0, 3) : []);
  var nowIso = new Date().toISOString();

  var data = sheet.getDataRange().getValues();
  var rowIdx = -1;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === uuid) { rowIdx = i + 1; break; }
  }
  if (rowIdx > 0) {
    var prevFloor = Number(data[rowIdx - 1][2] || 0);
    var prevElapsed = Number(data[rowIdx - 1][3] || 99999);
    var shouldUpdateScore = floor > prevFloor || (floor === prevFloor && elapsed < prevElapsed);
    sheet.getRange(rowIdx, 2).setValue(nick);
    if (shouldUpdateScore) {
      sheet.getRange(rowIdx, 3).setValue(floor);
      sheet.getRange(rowIdx, 4).setValue(elapsed);
    }
    sheet.getRange(rowIdx, 5).setValue(frame);
    sheet.getRange(rowIdx, 6).setValue(badgesJson);
    sheet.getRange(rowIdx, 7).setValue(nowIso);
  } else {
    sheet.appendRow([uuid, nick, floor, elapsed, frame, badgesJson, nowIso]);
  }
  return jsonOk({ status: 'ok' });
}
```

### 3.2 `rematchRoom`（同房一鍵再戰）
```javascript
if (action === 'rematchRoom') {
  var room = loadRoomByCode(body.roomCode);
  if (!room) return jsonOk({ status: 'error', message: '找不到房間' });
  if (String(room.hostUUID) !== String(body.playerUUID || '')) {
    return jsonOk({ status: 'error', message: '僅房主可發起同房再戰' });
  }
  room.matchSeed = String(body.newSeed || ('REMATCH_' + Date.now()));
  room.status = 'playing';
  room.slots = (room.slots || []).map(function(s) {
    if (!s) return null;
    s.stageIdx = 0;
    s.stageProgressPct = 0;
    s.accumulatedRemainingSec = 0;
    s.finishedAll = false;
    s.reaction = null;
    return s;
  });
  saveRoom(room);
  return jsonOk({ status: 'ok', room: room });
}
```

### 3.3 `syncRoomProgress` 保留互動貼圖 `reaction`
在既有的 `syncRoomProgress` 更新 `myState` 與 `botUpdates` 邏輯內，同步寫入 `reaction`：
```javascript
if (body.myState && body.myState.reaction !== undefined) {
  slot.reaction = body.myState.reaction;
}
// botUpdates 同理：
if (upd.reaction !== undefined) {
  botSlot.reaction = upd.reaction;
}
```

### 3.4 既有開賽 Action 名稱備註
前端開賽實際呼叫的 action 為 **`startRoomMatch`**（非 `startRoom`），請務必保持一致。
