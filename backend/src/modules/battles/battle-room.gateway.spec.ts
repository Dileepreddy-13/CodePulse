import { Socket } from 'socket.io';
import { BattleRoomGateway } from './battle-room.gateway';

describe('BattleRoomGateway State & Timer Synchronization', () => {
  let gateway: BattleRoomGateway;
  let mockServer: any;
  let emittedEvents: Array<{ room?: string; event: string; payload: any }>;

  const createMockSocket = (id: string): Socket => {
    const sock: any = {
      id,
      join: jest.fn(),
      emit: jest.fn((event: string, payload: any) => {
        emittedEvents.push({ event, payload });
      }),
    };
    return sock as Socket;
  };

  beforeEach(() => {
    jest.useFakeTimers();
    emittedEvents = [];
    gateway = new BattleRoomGateway();
    mockServer = {
      to: jest.fn((room: string) => ({
        emit: jest.fn((event: string, payload: any) => {
          emittedEvents.push({ room, event, payload });
        }),
      })),
    };
    gateway.server = mockServer;
  });

  afterEach(() => {
    gateway.onModuleDestroy();
    jest.useRealTimers();
  });

  it('rejects invalid or empty roomId without throwing', () => {
    const client = createMockSocket('sock-invalid');
    gateway.handleJoinArena(client, { roomId: '   ', username: 'Alice' });

    expect(client.emit).toHaveBeenCalledWith('arena_error', {
      message: 'Valid roomId is required',
    });
    expect(client.join).not.toHaveBeenCalled();
  });

  it('prevents duplicate join by p1 from overwriting p2 or starting countdown', () => {
    const p1 = createMockSocket('sock-p1');
    gateway.handleJoinArena(p1, { roomId: 'room-dup', username: 'Alice' });
    gateway.handleJoinArena(p1, { roomId: 'room-dup', username: 'Alice' });

    const room = gateway.getRoom('room-dup');
    expect(room).toBeDefined();
    expect(room?.phase).toBe('ROOM_INIT');
    expect(room?.p1.socketId).toBe('sock-p1');
    expect(room?.p2.socketId).toBe('');
    expect(gateway.hasActiveTimer('room-dup')).toBe(false);
  });

  it('rejects 3rd client when room already has 2 players and preserves active match', () => {
    const p1 = createMockSocket('sock-p1');
    const p2 = createMockSocket('sock-p2');
    const p3 = createMockSocket('sock-p3');

    gateway.handleJoinArena(p1, { roomId: 'room-full', username: 'Alice' });
    gateway.handleJoinArena(p2, { roomId: 'room-full', username: 'Bob' });
    gateway.handleJoinArena(p3, { roomId: 'room-full', username: 'Eve' });

    const room = gateway.getRoom('room-full');
    expect(room?.p1.socketId).toBe('sock-p1');
    expect(room?.p2.socketId).toBe('sock-p2');
    expect(room?.phase).toBe('ROUND_COUNTDOWN');
    expect(p3.emit).toHaveBeenCalledWith('room_full', {
      roomId: 'room-full',
      message: 'Battle room is already full or in progress',
    });
    expect(p3.join).not.toHaveBeenCalled();
  });

  it('clears countdown timer and prunes room when players disconnect', () => {
    const p1 = createMockSocket('sock-p1');
    const p2 = createMockSocket('sock-p2');

    gateway.handleJoinArena(p1, { roomId: 'room-dc', username: 'Alice' });
    gateway.handleJoinArena(p2, { roomId: 'room-dc', username: 'Bob' });
    expect(gateway.hasActiveTimer('room-dc')).toBe(true);

    // P2 disconnects mid-countdown
    gateway.handleDisconnect(p2);
    expect(gateway.hasActiveTimer('room-dc')).toBe(false);

    const roomAfterP2Leave = gateway.getRoom('room-dc');
    expect(roomAfterP2Leave?.phase).toBe('ROOM_INIT');
    expect(roomAfterP2Leave?.p2.socketId).toBe('');
    expect(emittedEvents.some((e) => e.event === 'opponent_disconnected')).toBe(true);

    // P1 disconnects as well -> room should be cleaned up completely
    gateway.handleDisconnect(p1);
    expect(gateway.getRoom('room-dc')).toBeUndefined();

    // Advance timers to verify no phantom round_start fires
    emittedEvents = [];
    jest.advanceTimersByTime(5000);
    expect(emittedEvents.some((e) => e.event === 'round_start')).toBe(false);
  });

  it('transitions from ROUND_COUNTDOWN to ROUND_ACTIVE cleanly once timer finishes', () => {
    const p1 = createMockSocket('sock-p1');
    const p2 = createMockSocket('sock-p2');

    gateway.handleJoinArena(p1, { roomId: 'room-ok', username: 'Alice' });
    gateway.handleJoinArena(p2, { roomId: 'room-ok', username: 'Bob' });

    jest.advanceTimersByTime(4000);

    const room = gateway.getRoom('room-ok');
    expect(room?.phase).toBe('ROUND_ACTIVE');
    expect(gateway.hasActiveTimer('room-ok')).toBe(false);
    expect(emittedEvents.filter((e) => e.event === 'round_start')).toHaveLength(1);
  });
});
