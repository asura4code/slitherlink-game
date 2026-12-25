/**
 * Safe in-memory Google Apps Script mock for preview/stage1.
 * Intercepts all requests targeting script.google.com so zero test data
 * ever touches the production spreadsheet or GAS Web App.
 */
(function initPreviewMockGas() {
  const realFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;

  const mockStore = {
    globalScores: [
      {
        playerUUID: 'mock-peer-1',
        nickname: '預覽榜首・雲端模擬',
        difficulty: 'beginner',
        cleared: 12,
        avgRemainingSec: 175,
        bestRemainingSec: 205,
        avgElapsedSec: 65,
        bestElapsedSec: 35
      },
      {
        playerUUID: 'mock-peer-2',
        nickname: '沙盒旅人',
        difficulty: 'beginner',
        cleared: 5,
        avgRemainingSec: 130,
        bestRemainingSec: 162,
        avgElapsedSec: 110,
        bestElapsedSec: 78
      }
    ],
    weeklyScores: [
      {
        playerUUID: 'mock-peer-1',
        nickname: '預覽榜首・雲端模擬',
        difficulty: 'beginner',
        cleared: 4,
        avgRemainingSec: 178,
        bestRemainingSec: 205,
        avgElapsedSec: 62,
        bestElapsedSec: 35
      }
    ],
    dailyScores: [],
    blitzScores: [
      {
        playerUUID: 'mock-peer-1',
        nickname: '閃電模擬王',
        difficulty: 'beginner',
        bestCleared: 4
      }
    ],
    rooms: new Map()
  };

  function jsonResponse(obj) {
    return new Response(JSON.stringify(obj), {
      status: 200,
      headers: { 'Content-Type': 'application/json;charset=utf-8' }
    });
  }

  function cloneSlots(slots) {
    const arr = Array.isArray(slots) ? slots.slice(0, 6) : [];
    while (arr.length < 6) arr.push(null);
    return arr.map(s => (s ? { ...s } : null));
  }

  function cloneRoom(room) {
    return {
      roomCode: room.roomCode,
      formatKey: room.formatKey,
      matchSeed: room.matchSeed,
      hostUUID: room.hostUUID,
      status: room.status,
      slots: cloneSlots(room.slots)
    };
  }

  function upsertScore(list, entry, matcher) {
    const idx = list.findIndex(matcher);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...entry };
    } else {
      list.push(entry);
    }
  }

  function handleGet(url) {
    const action = url.searchParams.get('action') || '';
    if (action === 'getAll') {
      const dateKey = url.searchParams.get('dateKey') || '';
      const dailyList = mockStore.dailyScores.filter(r => !dateKey || r.dateKey === dateKey);
      if (dailyList.length === 0 && dateKey) {
        dailyList.push({
          dateKey,
          playerUUID: 'mock-daily-1',
          nickname: '每日模擬冠軍',
          remainingSec: 760,
          elapsedSec: 440
        });
      }
      return jsonResponse({
        status: 'ok',
        weekKey: 'PREVIEW-MOCK',
        globalScores: mockStore.globalScores.map(r => ({ ...r })),
        weeklyScores: mockStore.weeklyScores.map(r => ({ ...r })),
        dailyScores: dailyList.map(r => ({ ...r })),
        blitzScores: mockStore.blitzScores.map(r => ({ ...r }))
      });
    }

    if (action === 'getRoom') {
      const roomCode = url.searchParams.get('roomCode') || '';
      const room = mockStore.rooms.get(roomCode);
      if (!room) return jsonResponse({ status: 'room_not_found' });
      return jsonResponse({ status: 'ok', room: cloneRoom(room) });
    }

    return jsonResponse({ status: 'ok', mock: true, action });
  }

  function handlePost(payload) {
    const action = payload.action || '';

    if (action === 'submitSoloScore') {
      const record = {
        playerUUID: payload.playerUUID,
        nickname: payload.nickname || '圍籬挑戰者',
        difficulty: payload.difficulty || 'beginner',
        cleared: Number(payload.cleared) || 0,
        avgRemainingSec: Number(payload.avgRemainingSec) || 0,
        bestRemainingSec: Number(payload.bestRemainingSec) || 0,
        avgElapsedSec: Number(payload.avgElapsedSec) || 0,
        bestElapsedSec: Number(payload.bestElapsedSec) || 0
      };
      const matchFn = r => r.playerUUID === record.playerUUID && r.difficulty === record.difficulty;
      upsertScore(mockStore.globalScores, record, matchFn);
      upsertScore(mockStore.weeklyScores, record, matchFn);
      console.info('[PREVIEW MOCK GAS] submitSoloScore', record);
      return jsonResponse({ status: 'ok', mock: true });
    }

    if (action === 'submitBlitzScore') {
      const record = {
        playerUUID: payload.playerUUID,
        nickname: payload.nickname || '圍籬挑戰者',
        difficulty: payload.difficulty || 'beginner',
        bestCleared: Number(payload.bestCleared) || 0
      };
      upsertScore(
        mockStore.blitzScores,
        record,
        r => r.playerUUID === record.playerUUID && r.difficulty === record.difficulty
      );
      console.info('[PREVIEW MOCK GAS] submitBlitzScore', record);
      return jsonResponse({ status: 'ok', mock: true });
    }

    if (action === 'submitDailyTournament') {
      const record = {
        dateKey: payload.dateKey || '',
        playerUUID: payload.playerUUID,
        nickname: payload.nickname || '圍籬挑戰者',
        remainingSec: Number(payload.remainingSec) || 0,
        elapsedSec: Number(payload.elapsedSec) || 0
      };
      upsertScore(
        mockStore.dailyScores,
        record,
        r => r.playerUUID === record.playerUUID && r.dateKey === record.dateKey
      );
      console.info('[PREVIEW MOCK GAS] submitDailyTournament', record);
      return jsonResponse({ status: 'ok', mock: true });
    }

    if (action === 'createRoom') {
      const room = {
        roomCode: String(payload.roomCode || ''),
        formatKey: payload.formatKey || 'beginner,normal,hard',
        matchSeed: payload.matchSeed || `MOCK_${Date.now()}`,
        hostUUID: payload.hostUUID || '',
        status: 'waiting',
        slots: cloneSlots(payload.slots)
      };
      mockStore.rooms.set(room.roomCode, room);
      console.info('[PREVIEW MOCK GAS] createRoom', room.roomCode);
      return jsonResponse({ status: 'ok', mock: true, room: cloneRoom(room) });
    }

    if (action === 'joinRoom') {
      const roomCode = String(payload.roomCode || '');
      const room = mockStore.rooms.get(roomCode);
      if (!room) return jsonResponse({ status: 'room_not_found' });
      if (room.status === 'playing') return jsonResponse({ status: 'already_started' });
      const existing = room.slots.find(s => s && !s.isBot && s.playerUUID === payload.playerUUID);
      if (!existing) {
        const emptyIdx = room.slots.findIndex(s => !s);
        if (emptyIdx === -1) return jsonResponse({ status: 'room_full' });
        room.slots[emptyIdx] = {
          id: payload.playerUUID,
          playerUUID: payload.playerUUID,
          name: payload.nickname || '圍籬挑戰者',
          isBot: false,
          stageIdx: 0,
          stageProgressPct: 0,
          accumulatedRemainingSec: 0,
          finishedAll: false
        };
      }
      return jsonResponse({ status: 'ok', mock: true, room: cloneRoom(room) });
    }

    if (action === 'leaveRoom') {
      const roomCode = String(payload.roomCode || '');
      const room = mockStore.rooms.get(roomCode);
      if (room) {
        if (room.hostUUID === payload.playerUUID) {
          mockStore.rooms.delete(roomCode);
        } else {
          room.slots = room.slots.map(s => (s && !s.isBot && s.playerUUID === payload.playerUUID ? null : s));
        }
      }
      return jsonResponse({ status: 'ok', mock: true });
    }

    if (action === 'updateRoomSlots') {
      const roomCode = String(payload.roomCode || '');
      const room = mockStore.rooms.get(roomCode);
      if (!room) return jsonResponse({ status: 'room_not_found' });
      if (room.hostUUID === payload.hostUUID && Array.isArray(payload.slots)) {
        room.slots = cloneSlots(payload.slots);
      }
      return jsonResponse({ status: 'ok', mock: true, room: cloneRoom(room) });
    }

    if (action === 'startRoomMatch') {
      const roomCode = String(payload.roomCode || '');
      const room = mockStore.rooms.get(roomCode);
      if (!room) return jsonResponse({ status: 'room_not_found' });
      if (room.hostUUID === payload.hostUUID) {
        room.status = 'playing';
        if (Array.isArray(payload.slots)) room.slots = cloneSlots(payload.slots);
      }
      return jsonResponse({ status: 'ok', mock: true, room: cloneRoom(room) });
    }

    if (action === 'syncRoomProgress') {
      const roomCode = String(payload.roomCode || '');
      const room = mockStore.rooms.get(roomCode);
      if (!room) return jsonResponse({ status: 'room_not_found' });
      if (payload.myState) {
        const mySlot = room.slots.find(s => s && !s.isBot && s.playerUUID === payload.playerUUID);
        if (mySlot) {
          Object.assign(mySlot, payload.myState);
        }
      }
      if (payload.isHost && Array.isArray(payload.botUpdates)) {
        for (const bu of payload.botUpdates) {
          const botSlot = room.slots.find(s => s && s.isBot && (s.id === bu.id || s.playerUUID === bu.playerUUID));
          if (botSlot) {
            botSlot.stageIdx = bu.stageIdx;
            botSlot.stageProgressPct = bu.stageProgressPct;
            botSlot.accumulatedRemainingSec = bu.accumulatedRemainingSec;
            botSlot.finishedAll = bu.finishedAll;
          }
        }
      }
      return jsonResponse({ status: 'ok', mock: true, room: cloneRoom(room) });
    }

    if (action === 'logEvent') {
      console.info('[PREVIEW MOCK GAS] logEvent', payload.eventName, payload.meta || {});
      return jsonResponse({ status: 'ok', mock: true });
    }

    console.info('[PREVIEW MOCK GAS] unknown POST action', action, payload);
    return jsonResponse({ status: 'ok', mock: true, action });
  }

  window.fetch = async function previewMockFetch(input, init) {
    const rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
    if (rawUrl.includes('script.google.com')) {
      const parsed = new URL(rawUrl, window.location.href);
      const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      if (method === 'POST') {
        let payload = {};
        try {
          const bodyText = init && typeof init.body === 'string' ? init.body : '{}';
          payload = JSON.parse(bodyText);
        } catch (_) {
          payload = {};
        }
        return handlePost(payload);
      }
      return handleGet(parsed);
    }
    if (!realFetch) {
      throw new Error('fetch is unavailable');
    }
    return realFetch(input, init);
  };

  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      if (typeof window.showToast === 'function') {
        window.showToast('🧪 階段 1 安全預覽：雲端已切換為 Mock，不會寫入正式試算表');
      }
    }, 600);
  });
})();
