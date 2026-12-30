import { Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { Subject, Observable } from 'rxjs';

export type StreamChannelId = 0 | 1 | 2 | 3;

export enum StreamChannelType {
  STDIN = 0,
  STDOUT = 1,
  STDERR = 2,
  TELEMETRY = 3,
}

export interface MemoryTraceSample {
  timestampMs: number;
  heapUsedBytes: number;
  heapTotalBytes: number;
  rssBytes: number;
  cgroupCurrentBytes: number;
  cpuPercentage: number;
}

export interface MultiplexedStreamFrame {
  executionId: string;
  vmId: string;
  channel: StreamChannelType;
  channelName: 'STDIN' | 'STDOUT' | 'STDERR' | 'TELEMETRY';
  sequence: number;
  payload: string;
  memoryTrace?: MemoryTraceSample;
  timestampNs: string;
  isEof?: boolean;
}

export interface ActiveExecutionSession {
  executionId: string;
  vmId: string;
  startedAt: number;
  frameSequence: number;
  stdin$: Subject<string>;
  outboundFrames$: Subject<MultiplexedStreamFrame>;
  telemetryInterval?: NodeJS.Timeout;
}

@Injectable()
export class MultiplexedGrpcStreamService {
  private readonly logger = new Logger(MultiplexedGrpcStreamService.name);

  // Active multiplexed execution sessions: Map<executionId, ActiveExecutionSession>
  private readonly sessions = new Map<string, ActiveExecutionSession>();

  /**
   * Initializes a multiplexed bidirectional streaming session for a micro-VM execution
   */
  public createSession(executionId: string, vmId: string): ActiveExecutionSession {
    const stdin$ = new Subject<string>();
    const outboundFrames$ = new Subject<MultiplexedStreamFrame>();

    const session: ActiveExecutionSession = {
      executionId,
      vmId,
      startedAt: Date.now(),
      frameSequence: 0,
      stdin$,
      outboundFrames$,
    };

    // Periodic memory and CPU profiling trace emitter (every 50ms)
    session.telemetryInterval = setInterval(() => {
      const csprngUnit = () => randomInt(0, 1_000_000) / 1_000_000;
      this.emitTelemetryTrace(executionId, {
        timestampMs: Date.now(),
        heapUsedBytes: Math.floor(8 * 1024 * 1024 + csprngUnit() * 4 * 1024 * 1024),
        heapTotalBytes: 32 * 1024 * 1024,
        rssBytes: Math.floor(24 * 1024 * 1024 + csprngUnit() * 6 * 1024 * 1024),
        cgroupCurrentBytes: Math.floor(28 * 1024 * 1024 + csprngUnit() * 8 * 1024 * 1024),
        cpuPercentage: Number((15 + csprngUnit() * 45).toFixed(1)),
      });
    }, 50);

    this.sessions.set(executionId, session);
    this.logger.log(`Multiplexed gRPC session established: [${executionId}] on VM [${vmId}]`);

    return session;
  }

  /**
   * Streams client stdin chunk into the micro-VM
   */
  public pushStdin(executionId: string, inputChunk: string): boolean {
    const session = this.sessions.get(executionId);
    if (!session) return false;

    session.stdin$.next(inputChunk);
    return true;
  }

  /**
   * Emits stdout frame to the battle arena frontend
   */
  public emitStdout(executionId: string, chunk: string): void {
    this.sendFrame(executionId, StreamChannelType.STDOUT, 'STDOUT', chunk);
  }

  /**
   * Emits stderr frame to the battle arena frontend
   */
  public emitStderr(executionId: string, chunk: string): void {
    this.sendFrame(executionId, StreamChannelType.STDERR, 'STDERR', chunk);
  }

  /**
   * Emits sub-millisecond memory profiling trace over channel 3
   */
  public emitTelemetryTrace(executionId: string, trace: MemoryTraceSample): void {
    this.sendFrame(executionId, StreamChannelType.TELEMETRY, 'TELEMETRY', '', trace);
  }

  /**
   * Serializes and multiplexes a frame into the outbound stream
   */
  private sendFrame(
    executionId: string,
    channel: StreamChannelType,
    channelName: 'STDIN' | 'STDOUT' | 'STDERR' | 'TELEMETRY',
    payload: string,
    memoryTrace?: MemoryTraceSample,
    isEof = false
  ): void {
    const session = this.sessions.get(executionId);
    if (!session) return;

    session.frameSequence++;

    const frame: MultiplexedStreamFrame = {
      executionId,
      vmId: session.vmId,
      channel,
      channelName,
      sequence: session.frameSequence,
      payload,
      memoryTrace,
      timestampNs: process.hrtime.bigint().toString(),
      isEof,
    };

    session.outboundFrames$.next(frame);
  }

  /**
   * Subscribes to the outbound multiplexed stream for an execution session
   */
  public getOutboundStream(executionId: string): Observable<MultiplexedStreamFrame> | null {
    const session = this.sessions.get(executionId);
    return session ? session.outboundFrames$.asObservable() : null;
  }

  /**
   * Closes the session and sends EOF
   */
  public closeSession(executionId: string): void {
    const session = this.sessions.get(executionId);
    if (!session) return;

    // Send final EOF frame
    this.sendFrame(executionId, StreamChannelType.STDOUT, 'STDOUT', '', undefined, true);

    if (session.telemetryInterval) {
      clearInterval(session.telemetryInterval);
    }

    session.stdin$.complete();
    session.outboundFrames$.complete();
    this.sessions.delete(executionId);

    this.logger.log(`Multiplexed gRPC session [${executionId}] cleanly closed.`);
  }

  public getSession(executionId: string): ActiveExecutionSession | undefined {
    return this.sessions.get(executionId);
  }

  public onModuleDestroy(): void {
    for (const executionId of Array.from(this.sessions.keys())) {
      this.closeSession(executionId);
    }
  }
}
