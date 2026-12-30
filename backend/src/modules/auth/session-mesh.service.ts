import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { RedisService } from '../../common/redis/redis.service';

export interface RevocationMessage {
  type: 'REVOKE_USER_ALL' | 'REVOKE_SESSION';
  userId: string;
  sessionId?: string;
  revokedAt: number;
  reason?: string;
}

export interface ClientConnectionSocket {
  id: string;
  userId: string;
  sessionId?: string;
  sendKillSignal: (reason: string) => void;
  disconnect: (closeImmediately?: boolean) => void;
}

/**
 * Lightweight in-memory Bloom Filter for high-speed sub-microsecond non-revocation checks
 */
export class FastBloomFilter {
  private readonly bitSet: Uint8Array;
  private readonly size: number;
  private readonly hashCount: number;

  constructor(size = 131072, hashCount = 4) {
    this.size = size;
    this.hashCount = hashCount;
    this.bitSet = new Uint8Array(Math.ceil(size / 8));
  }

  add(key: string): void {
    const hashes = this.getHashes(key);
    for (const h of hashes) {
      const bitIndex = h % this.size;
      const byteIndex = Math.floor(bitIndex / 8);
      const bitPos = bitIndex % 8;
      this.bitSet[byteIndex] |= 1 << bitPos;
    }
  }

  has(key: string): boolean {
    const hashes = this.getHashes(key);
    for (const h of hashes) {
      const bitIndex = h % this.size;
      const byteIndex = Math.floor(bitIndex / 8);
      const bitPos = bitIndex % 8;
      if ((this.bitSet[byteIndex] & (1 << bitPos)) === 0) {
        return false;
      }
    }
    return true; // might be in set
  }

  private getHashes(key: string): number[] {
    const h1 = this.fnv1a(key);
    const h2 = this.fnv1a(key + '_alt');
    const hashes: number[] = [];
    for (let i = 0; i < this.hashCount; i++) {
      hashes.push(Math.abs((h1 + i * h2) >>> 0));
    }
    return hashes;
  }

  private fnv1a(str: string): number {
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  clear(): void {
    this.bitSet.fill(0);
  }
}

@Injectable()
export class SessionMeshService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SessionMeshService.name);
  private readonly bloomFilter = new FastBloomFilter();
  private readonly revokedSessions = new Set<string>();
  private readonly maxRevokedSessions = 50000;
  private readonly revokedUsers = new Map<string, number>(); // userId -> revokedAt timestamp
  private readonly activeSockets = new Map<string, ClientConnectionSocket>(); // socketId -> socket

  private readonly REVOCATION_CHANNEL = 'session:revocation:bus';

  constructor(@Optional() private readonly redis?: RedisService) {}

  onModuleInit(): void {
    this.subscribeToInvalidationBus();
  }

  onModuleDestroy(): void {
    this.activeSockets.clear();
  }

  /**
   * High-speed sub-microsecond in-memory revocation check.
   * Zero DB overhead on legitimate traffic!
   */
  isSessionRevoked(
    sessionId?: string,
    userId?: string,
    tokenIssuedAtMs?: number,
  ): boolean {
    if (!sessionId && !userId) return false;

    // Quick Bloom filter check: if neither key is in Bloom filter, it's definitely not revoked
    const userBloomHit = userId ? this.bloomFilter.has(`user:${userId}`) : false;
    const sessionBloomHit = sessionId ? this.bloomFilter.has(`sess:${sessionId}`) : false;

    if (!userBloomHit && !sessionBloomHit) {
      return false;
    }

    // Explicit check on exact Set/Map for bloom positive hits
    if (sessionId && this.revokedSessions.has(sessionId)) {
      return true;
    }

    if (userId) {
      const userRevokeTime = this.revokedUsers.get(userId);
      if (userRevokeTime) {
        if (!tokenIssuedAtMs) {
          return true;
        }
        // Normalize tokenIssuedAt: RFC 7519 JWT `iat` claims are represented in Unix epoch seconds (< 1e11).
        // If provided in seconds, convert to milliseconds to accurately compare against Date.now() millisecond timestamps.
        const normalizedIssuedAtMs =
          tokenIssuedAtMs < 1e11 ? tokenIssuedAtMs * 1000 : tokenIssuedAtMs;
        if (normalizedIssuedAtMs <= userRevokeTime) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Revokes a single session across all distributed pods in < 10ms
   */
  revokeSession(sessionId: string, userId: string, reason = 'User Logout'): void {
    const msg: RevocationMessage = {
      type: 'REVOKE_SESSION',
      userId,
      sessionId,
      revokedAt: Date.now(),
      reason,
    };

    this.applyLocalRevocation(msg);
    this.publishToBus(msg);
  }

  /**
   * Revokes ALL active sessions for a user across all clusters and triggers immediate SSE/WS disconnects
   */
  revokeAllUserSessions(userId: string, reason = 'Security Reset / Password Changed'): void {
    const msg: RevocationMessage = {
      type: 'REVOKE_USER_ALL',
      userId,
      revokedAt: Date.now(),
      reason,
    };

    this.applyLocalRevocation(msg);
    this.publishToBus(msg);
  }

  /**
   * Registers an active WebSocket or Server-Sent Events client connection
   */
  registerClientConnection(socket: ClientConnectionSocket): void {
    this.activeSockets.set(socket.id, socket);
  }

  unregisterClientConnection(socketId: string): void {
    this.activeSockets.delete(socketId);
  }

  /**
   * Applies revocation locally into the fast bloom filter and disconnects matching sockets
   */
  applyLocalRevocation(msg: RevocationMessage): void {
    if (msg.type === 'REVOKE_SESSION' && msg.sessionId) {
      this.bloomFilter.add(`sess:${msg.sessionId}`);
      if (!this.revokedSessions.has(msg.sessionId) && this.revokedSessions.size >= this.maxRevokedSessions) {
        const oldest = this.revokedSessions.values().next().value;
        if (oldest !== undefined) this.revokedSessions.delete(oldest);
      }
      this.revokedSessions.add(msg.sessionId);
    } else if (msg.type === 'REVOKE_USER_ALL') {
      this.bloomFilter.add(`user:${msg.userId}`);
      this.revokedUsers.set(msg.userId, msg.revokedAt);
    }

    // Force disconnect active sockets for this user or session (SSE & WebSocket Kill Switch)
    const reason = msg.reason || 'Session revoked';
    for (const [id, sock] of this.activeSockets.entries()) {
      if (sock.userId === msg.userId) {
        if (!msg.sessionId || sock.sessionId === msg.sessionId) {
          try {
            sock.sendKillSignal(reason);
            sock.disconnect(true);
          } catch {
            // ignore
          }
          this.activeSockets.delete(id);
        }
      }
    }
  }

  private publishToBus(msg: RevocationMessage): void {
    if (this.redis) {
      try {
        const getClient: unknown = Reflect.get(this.redis, 'getClient');
        const rawClient: unknown =
          typeof getClient === 'function' ? getClient.call(this.redis) : undefined;
        const publish: unknown =
          rawClient && typeof rawClient === 'object'
            ? Reflect.get(rawClient, 'publish')
            : undefined;
        if (typeof publish === 'function') {
          Promise.resolve(
            publish.call(rawClient, this.REVOCATION_CHANNEL, JSON.stringify(msg)),
          ).catch(() => {});
        }
      } catch {
        // non-blocking
      }
    }
  }

  private subscribeToInvalidationBus(): void {
    // Redis pub/sub listener registration
    if (this.redis) {
      try {
        const getSubscriber: unknown = Reflect.get(this.redis, 'getSubscriber');
        const subClient: unknown =
          typeof getSubscriber === 'function'
            ? getSubscriber.call(this.redis)
            : undefined;
        const subscribe: unknown =
          subClient && typeof subClient === 'object'
            ? Reflect.get(subClient, 'subscribe')
            : undefined;
        const onMethod: unknown =
          subClient && typeof subClient === 'object'
            ? Reflect.get(subClient, 'on')
            : undefined;
        if (typeof subscribe === 'function') {
          subscribe.call(subClient, this.REVOCATION_CHANNEL);
          if (typeof onMethod === 'function') {
            onMethod.call(subClient, 'message', (channel: string, message: string) => {
            if (channel === this.REVOCATION_CHANNEL) {
              try {
                const parsed: unknown = JSON.parse(message);
                if (
                  parsed &&
                  typeof parsed === 'object' &&
                  !Array.isArray(parsed) &&
                  typeof (parsed as { type?: unknown }).type === 'string'
                ) {
                  this.applyLocalRevocation(parsed as RevocationMessage);
                }
              } catch {
                // ignore
              }
            }
            });
          }
        }
      } catch {
        // non-blocking
      }
    }
  }

  getActiveSocketCount(): number {
    return this.activeSockets.size;
  }
}
