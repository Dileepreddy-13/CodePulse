/**
 * Socket.io Stale Client Heartbeat Timeout Reaper (Issue #8501)
 */

export interface SocketHeartbeatEntry {
  socketId: string;
  lastHeartbeatMs: number;
  disconnect: (reason: string) => void;
}

export class SocketHeartbeatReaper {
  private readonly clients = new Map<string, SocketHeartbeatEntry>();

  constructor(private readonly timeoutMs: number = 30_000) {}

  recordHeartbeat(socketId: string, disconnect: (reason: string) => void, nowMs = Date.now()): void {
    this.clients.set(socketId, { socketId, lastHeartbeatMs: nowMs, disconnect });
  }

  reapStaleClients(nowMs: number = Date.now()): string[] {
    const disconnected: string[] = [];
    for (const [id, entry] of this.clients.entries()) {
      if (nowMs - entry.lastHeartbeatMs > this.timeoutMs) {
        entry.disconnect('heartbeat_timeout');
        this.clients.delete(id);
        disconnected.push(id);
      }
    }
    return disconnected;
  }

  getActiveCount(): number {
    return this.clients.size;
  }
}
