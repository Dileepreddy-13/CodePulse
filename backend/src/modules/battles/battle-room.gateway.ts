import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, OnModuleDestroy } from '@nestjs/common';

export type RoomPhase = 'ROOM_INIT' | 'ROUND_COUNTDOWN' | 'ROUND_ACTIVE' | 'ROUND_SCORING' | 'MATCH_RESULT';

export interface BattleRoomState {
  roomId: string;
  phase: RoomPhase;
  currentRound: number;
  totalRounds: number;
  roundTimeRemaining: number;
  p1: { socketId: string; username: string; score: number; isReady: boolean };
  p2: { socketId: string; username: string; score: number; isReady: boolean };
}

@WebSocketGateway({ namespace: '/battle-room', cors: { origin: '*' } })
export class BattleRoomGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(BattleRoomGateway.name);
  private rooms = new Map<string, BattleRoomState>();
  private countdownTimers = new Map<string, ReturnType<typeof setInterval>>();

  onModuleDestroy(): void {
    for (const roomId of Array.from(this.countdownTimers.keys())) {
      this.clearRoomTimer(roomId);
    }
    this.rooms.clear();
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected to battle arena: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected from arena: ${client.id}`);

    for (const [roomId, room] of this.rooms.entries()) {
      const isP1 = room.p1.socketId === client.id;
      const isP2 = room.p2.socketId === client.id;

      if (!isP1 && !isP2) {
        continue;
      }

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

  @SubscribeMessage('join_arena')
  handleJoinArena(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; username: string },
  ) {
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

    // Prevent duplicate join by an existing room participant from corrupting slots or timers
    if (room.p1.socketId === client.id || room.p2.socketId === client.id) {
      client.join(roomId);
      client.emit('arena_state', room);
      return;
    }

    // Reject 3rd-party joins when room already has 2 active players or match has already started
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

  public getRoom(roomId: string): BattleRoomState | undefined {
    return this.rooms.get(roomId);
  }

  public hasActiveTimer(roomId: string): boolean {
    return this.countdownTimers.has(roomId);
  }

  private clearRoomTimer(roomId: string): void {
    const existing = this.countdownTimers.get(roomId);
    if (existing) {
      clearInterval(existing);
      this.countdownTimers.delete(roomId);
    }
  }

  private startCountdown(room: BattleRoomState) {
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
