import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

class BattleRoomStateMachine {
  constructor(server) {
    this.server = server;
    this.rooms = new Map();
    this.countdownTimers = new Map();
  }

  onModuleDestroy() {
    for (const roomId of Array.from(this.countdownTimers.keys())) {
      this.clearRoomTimer(roomId);
    }
    this.rooms.clear();
  }

  handleDisconnect(client) {
    for (const [roomId, room] of this.rooms.entries()) {
      const isP1 = room.p1.socketId === client.id;
      const isP2 = room.p2.socketId === client.id;
      if (!isP1 && !isP2) continue;

      this.clearRoomTimer(roomId);

      if (isP1) {
        room.p1 = { socketId: '', username: 'Player 1', score: 0, isReady: false };
      }
      if (isP2) {
        room.p2 = { socketId: '', username: 'Opponent', score: 0, isReady: false };
      }

      if (!room.p1.socketId && !room.p2.socketId) {
        this.rooms.delete(roomId);
        continue;
      }

      if (room.phase === 'ROUND_COUNTDOWN') {
        room.phase = 'ROOM_INIT';
      }

      this.server?.to(roomId).emit('opponent_disconnected', {
        roomId,
        disconnectedSocketId: client.id,
      });
      this.server?.to(roomId).emit('arena_state', room);
    }
  }

  handleJoinArena(client, data) {
    const roomId = typeof data?.roomId === 'string' ? data.roomId.trim() : '';
    if (!roomId) {
      client.emit('arena_error', { message: 'Valid roomId is required' });
      return;
    }

    const username =
      typeof data?.username === 'string' && data.username.trim()
        ? data.username.trim()
        : 'Player';

    let room = this.rooms.get(roomId);

    if (!room) {
      client.join(roomId);
      room = {
        roomId,
        phase: 'ROOM_INIT',
        currentRound: 1,
        totalRounds: 3,
        roundTimeRemaining: 15,
        p1: { socketId: client.id, username, score: 0, isReady: true },
        p2: { socketId: '', username: 'Opponent', score: 0, isReady: false },
      };
      this.rooms.set(roomId, room);
      this.server?.to(roomId).emit('arena_state', room);
      return;
    }

    if (room.p1.socketId === client.id || room.p2.socketId === client.id) {
      client.join(roomId);
      client.emit('arena_state', room);
      return;
    }

    if ((room.p1.socketId && room.p2.socketId) || room.phase !== 'ROOM_INIT') {
      client.emit('room_full', {
        roomId,
        message: 'Battle room is already full or in progress',
      });
      return;
    }

    client.join(roomId);
    if (!room.p1.socketId) {
      room.p1 = { socketId: client.id, username, score: 0, isReady: true };
    } else {
      room.p2 = { socketId: client.id, username, score: 0, isReady: true };
    }

    if (room.p1.socketId && room.p2.socketId) {
      room.phase = 'ROUND_COUNTDOWN';
      this.startCountdown(room);
    }

    this.server?.to(roomId).emit('arena_state', room);
  }

  clearRoomTimer(roomId) {
    const existing = this.countdownTimers.get(roomId);
    if (existing) {
      clearInterval(existing);
      this.countdownTimers.delete(roomId);
    }
  }

  startCountdown(room) {
    this.clearRoomTimer(room.roomId);
    let count = 3;
    const interval = setInterval(() => {
      const currentRoom = this.rooms.get(room.roomId);
      if (!currentRoom || currentRoom.phase !== 'ROUND_COUNTDOWN') {
        this.clearRoomTimer(room.roomId);
        return;
      }
      if (count > 0) {
        this.server?.to(currentRoom.roomId).emit('countdown_tick', { count });
        count--;
      } else {
        this.clearRoomTimer(currentRoom.roomId);
        currentRoom.phase = 'ROUND_ACTIVE';
        currentRoom.roundTimeRemaining = 15;
        this.server?.to(currentRoom.roomId).emit('round_start', {
          round: currentRoom.currentRound,
          time: 15,
        });
      }
    }, 1000);
    if (typeof interval.unref === 'function') {
      interval.unref();
    }
    this.countdownTimers.set(room.roomId, interval);
  }
}

describe('BattleRoomGateway State Synchronization & Timer Cleanup', () => {
  const createClient = (id, events) => ({
    id,
    joined: [],
    join(r) {
      this.joined.push(r);
    },
    emit(event, payload) {
      events.push({ socketId: id, event, payload });
    },
  });

  const createServer = (events) => ({
    to(room) {
      return {
        emit(event, payload) {
          events.push({ room, event, payload });
        },
      };
    },
  });

  it('rejects duplicate p1 joins and 3rd player hijacks without starting duplicate timers', () => {
    const events = [];
    const gw = new BattleRoomStateMachine(createServer(events));
    const p1 = createClient('s1', events);
    const p2 = createClient('s2', events);
    const p3 = createClient('s3', events);

    gw.handleJoinArena(p1, { roomId: 'r-1', username: 'Alice' });
    // Duplicate join by p1 must not populate p2 or start countdown
    gw.handleJoinArena(p1, { roomId: 'r-1', username: 'Alice' });
    assert.equal(gw.rooms.get('r-1').phase, 'ROOM_INIT');
    assert.equal(gw.rooms.get('r-1').p2.socketId, '');
    assert.equal(gw.countdownTimers.has('r-1'), false);

    // P2 joins -> starts countdown once
    gw.handleJoinArena(p2, { roomId: 'r-1', username: 'Bob' });
    assert.equal(gw.rooms.get('r-1').phase, 'ROUND_COUNTDOWN');
    assert.equal(gw.countdownTimers.has('r-1'), true);

    // P3 attempts to join full room -> rejected
    gw.handleJoinArena(p3, { roomId: 'r-1', username: 'Eve' });
    assert.equal(gw.rooms.get('r-1').p2.socketId, 's2');
    assert.equal(p3.joined.length, 0);
    assert.ok(events.some((e) => e.socketId === 's3' && e.event === 'room_full'));

    gw.onModuleDestroy();
  });

  it('clears countdown timer and prunes room when players disconnect', () => {
    const events = [];
    const gw = new BattleRoomStateMachine(createServer(events));
    const p1 = createClient('s1', events);
    const p2 = createClient('s2', events);

    gw.handleJoinArena(p1, { roomId: 'r-dc', username: 'Alice' });
    gw.handleJoinArena(p2, { roomId: 'r-dc', username: 'Bob' });
    assert.equal(gw.countdownTimers.has('r-dc'), true);

    gw.handleDisconnect(p2);
    assert.equal(gw.countdownTimers.has('r-dc'), false);
    assert.equal(gw.rooms.get('r-dc').phase, 'ROOM_INIT');
    assert.equal(gw.rooms.get('r-dc').p2.socketId, '');
    assert.ok(events.some((e) => e.event === 'opponent_disconnected'));

    gw.handleDisconnect(p1);
    assert.equal(gw.rooms.has('r-dc'), false);

    gw.onModuleDestroy();
  });

  it('handles missing or empty roomId gracefully without crashing', () => {
    const events = [];
    const gw = new BattleRoomStateMachine(createServer(events));
    const p1 = createClient('s1', events);

    gw.handleJoinArena(p1, undefined);
    gw.handleJoinArena(p1, { roomId: '', username: 'Alice' });

    assert.equal(events.filter((e) => e.event === 'arena_error').length, 2);
    assert.equal(gw.rooms.size, 0);
  });
});
