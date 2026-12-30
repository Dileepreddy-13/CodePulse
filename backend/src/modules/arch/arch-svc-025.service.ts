/**
 * ARCH-CORE-025 - state machine replication (SMR) execution engine.
 *
 * Every command is applied, in log order, on each replica. After a command the engine hashes the state each
 * replica reports and compares the hashes: a hash held by a majority is the committed state, and a replica that
 * reports a different hash has diverged from deterministic execution and is flagged (and re-synced when it can
 * restore a snapshot).
 *
 * Around that core:
 *  - each replica call has a timeout and is retried with exponential backoff and jitter;
 *  - a circuit breaker per replica stops calling one that keeps failing, then lets a single trial through;
 *  - commands a replica could not apply, and commands that never reached a quorum, go to a dead letter queue;
 *  - trace spans, counters (Prometheus text format) and structured log events describe what happened.
 *
 * It has no runtime dependencies. The tracer, counters and logger are small interfaces that
 * `@opentelemetry/api` tracers and `prom-client` counters already satisfy, so the application can pass those in.
 * Only syntax that Node can strip is used, so the spec runs with `node --test`.
 */
import { BadRequestException, ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';

// ---------------------------------------------------------------- configuration

export interface ArchSvc025ServiceConfig {
  enabled: boolean;
  /** How long one replica call may take before it counts as a failure. */
  timeoutMs: number;
  /** Retries after the first failed attempt (so a command is tried `maxRetries + 1` times at most). */
  maxRetries: number;
  /** First backoff delay; it doubles after each failed attempt. */
  baseBackoffMs: number;
  maxBackoffMs: number;
  /** Consecutive failed commands after which a replica's breaker opens. */
  breakerFailureThreshold: number;
  /** How long an open breaker waits before it lets one trial call through. */
  breakerCooldownMs: number;
  /** Ask a diverged replica to restore the committed state. */
  autoResync: boolean;
  /** How many log entries and dead letters are kept in memory (the oldest are dropped first). */
  retention: number;
  metadata?: Record<string, string>;
}

export interface ArchSvc025ServiceStatus {
  healthy: boolean;
  lastExecutionTimestamp: number;
  details: string;
  operationsProcessed: number;
}

// ---------------------------------------------------------------- replicas and commands

export interface ReplicaCommand {
  id: string;
  type: string;
  payload?: unknown;
}

export interface ReplicaNode {
  readonly id: string;
  /** Apply `command` as log entry `index` and return the state that results. May throw or reject. */
  apply(command: ReplicaCommand, index: number): Promise<unknown> | unknown;
  /** Replace the replica's state with the committed one, after it diverged. */
  restore?(state: unknown, index: number): Promise<void> | void;
}

export type BreakerState = 'closed' | 'open' | 'half_open';

export type ReplicaOutcome = 'agreed' | 'diverged' | 'failed' | 'skipped';

export interface SubmitResult {
  index: number;
  commandId: string;
  committed: boolean;
  /** SHA-256 of the committed state, when a quorum agreed on one. */
  digest: string | null;
  quorum: number;
  outcomes: Record<string, ReplicaOutcome>;
  agreed: string[];
  diverged: string[];
  failed: string[];
  /** Replicas whose breaker was open, so they were not called. */
  skipped: string[];
  /** Diverged replicas that restored the committed state. */
  resynced: string[];
}

export interface LogEntry {
  index: number;
  command: ReplicaCommand;
  committed: boolean;
  digest: string | null;
  at: number;
}

export interface DeadLetter {
  index: number;
  command: ReplicaCommand;
  /** The replica that could not apply the command, or `*` when no quorum was reached. */
  replicaId: string;
  attempts: number;
  reason: string;
  at: number;
}

// ---------------------------------------------------------------- telemetry hooks

export interface SpanLike {
  setAttribute(key: string, value: string | number | boolean): unknown;
  recordException(error: unknown): unknown;
  end(): unknown;
}

export interface TracerLike {
  startSpan(name: string, options?: { attributes?: Record<string, string | number | boolean> }): SpanLike;
}

export interface CounterLike {
  inc(labels?: Record<string, string | number>, value?: number): unknown;
}

export interface MetricsLike {
  counter(name: string, help: string): CounterLike;
}

export interface LoggerLike {
  log(event: string, fields: Record<string, unknown>): unknown;
}

const NOOP_SPAN: SpanLike = { setAttribute: () => undefined, recordException: () => undefined, end: () => undefined };
const NOOP_TRACER: TracerLike = { startSpan: () => NOOP_SPAN };
const NOOP_LOGGER: LoggerLike = { log: () => undefined };

/** A small counter registry that renders the Prometheus text exposition format. */
export class InMemoryMetrics implements MetricsLike {
  private readonly series = new Map<string, { help: string; values: Map<string, number> }>();

  counter(name: string, help: string): CounterLike {
    let entry = this.series.get(name);
    if (!entry) {
      entry = { help, values: new Map() };
      this.series.set(name, entry);
    }
    const values = entry.values;
    return {
      inc: (labels?: Record<string, string | number>, value = 1) => {
        const key = formatLabels(labels);
        values.set(key, (values.get(key) ?? 0) + value);
      },
    };
  }

  /** Current value of one series, for tests and health checks. */
  value(name: string, labels?: Record<string, string | number>): number {
    return this.series.get(name)?.values.get(formatLabels(labels)) ?? 0;
  }

  render(): string {
    const lines: string[] = [];
    for (const [name, { help, values }] of [...this.series].sort(([a], [b]) => (a < b ? -1 : 1))) {
      lines.push(`# HELP ${name} ${help}`, `# TYPE ${name} counter`);
      for (const [labels, v] of [...values].sort(([a], [b]) => (a < b ? -1 : 1))) lines.push(`${name}${labels} ${v}`);
    }
    return lines.length ? `${lines.join('\n')}\n` : '';
  }
}

function formatLabels(labels?: Record<string, string | number>): string {
  if (!labels) return '';
  const keys = Object.keys(labels).sort();
  if (!keys.length) return '';
  return `{${keys.map((k) => `${k}="${String(labels[k]).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`).join(',')}}`;
}

// ---------------------------------------------------------------- canonical state hashing

/** JSON with sorted object keys, so two replicas that hold equal state produce equal text. */
export function canonicalize(value: unknown): string {
  const seen = new Set<object>();
  const walk = (v: unknown): string => {
    if (v === null) return 'null';
    switch (typeof v) {
      case 'string':
        return JSON.stringify(v);
      case 'boolean':
        return v ? 'true' : 'false';
      case 'number':
        // NaN and the infinities are not JSON; tag them so they differ from null and from each other.
        return Number.isFinite(v) ? (Object.is(v, -0) ? '0' : String(v)) : JSON.stringify(`#num:${String(v)}`);
      case 'bigint':
        return JSON.stringify(`#big:${v.toString()}`);
      case 'undefined':
        return 'null';
      case 'object':
        break;
      default:
        throw new TypeError(`State contains a ${typeof v}, which cannot be compared across replicas.`);
    }
    const obj = v as object;
    if (seen.has(obj)) throw new TypeError('State contains a circular reference.');
    if (seen.size >= 10000) throw new RangeError('State exceeds maximum canonicalization object limit.');
    seen.add(obj);
    try {
      if (obj instanceof Date) return JSON.stringify(obj.toISOString());
      if (Array.isArray(obj)) return `[${obj.map(walk).join(',')}]`;
      if (obj instanceof Map) {
        return `{"#map":[${[...obj].map(([k, val]) => `[${walk(k)},${walk(val)}]`).sort().join(',')}]}`;
      }
      if (obj instanceof Set) return `{"#set":[${[...obj].map(walk).sort().join(',')}]}`;
      const rec = obj as Record<string, unknown>;
      const parts = Object.keys(rec)
        .filter((k) => rec[k] !== undefined && typeof rec[k] !== 'function')
        .sort()
        .map((k) => `${JSON.stringify(k)}:${walk(rec[k])}`);
      return `{${parts.join(',')}}`;
    } finally {
      seen.delete(obj);
    }
  };
  return walk(value);
}

export function digestState(state: unknown): string {
  return createHash('sha256').update(canonicalize(state)).digest('hex');
}

// ---------------------------------------------------------------- circuit breaker

export class CircuitBreaker {
  private failures = 0;
  private openedAt = 0;
  private state: BreakerState = 'closed';
  private trialInFlight = false;
  private threshold: number;
  private cooldownMs: number;
  private readonly now: () => number;

  // Plain fields, not parameter properties: Node's type stripping (used by the spec) does not support those.
  constructor(threshold: number, cooldownMs: number, now: () => number) {
    this.threshold = threshold;
    this.cooldownMs = cooldownMs;
    this.now = now;
  }

  /** Apply new limits to a breaker that is already in use (its current state is kept). */
  configure(threshold: number, cooldownMs: number): void {
    this.threshold = threshold;
    this.cooldownMs = cooldownMs;
  }

  getState(): BreakerState {
    if (this.state === 'open' && this.now() - this.openedAt >= this.cooldownMs) return 'half_open';
    return this.state;
  }

  /** True when a call may go through. In the half-open state only one trial call is allowed at a time. */
  tryAcquire(): boolean {
    const state = this.getState();
    if (state === 'closed') return true;
    if (state === 'open') return false;
    if (this.trialInFlight) return false;
    this.state = 'half_open';
    this.trialInFlight = true;
    return true;
  }

  recordSuccess(): void {
    this.failures = 0;
    this.state = 'closed';
    this.trialInFlight = false;
  }

  recordFailure(): void {
    this.trialInFlight = false;
    this.failures += 1;
    if (this.state === 'half_open' || this.failures >= this.threshold) {
      this.state = 'open';
      this.openedAt = this.now();
    }
  }

  /** Give back a trial slot that was taken but never used. */
  release(): void {
    this.trialInFlight = false;
  }
}

// ---------------------------------------------------------------- engine

export interface ArchSvc025Dependencies {
  tracer?: TracerLike;
  metrics?: MetricsLike;
  logger?: LoggerLike;
  now?: () => number;
  /** Waits `ms` milliseconds; replaced in tests so backoff costs nothing. */
  sleep?: (ms: number) => Promise<void>;
  /** A number in [0, 1); used for backoff jitter. */
  random?: () => number;
}

const DEFAULT_CONFIG: ArchSvc025ServiceConfig = {
  enabled: true,
  timeoutMs: 5000,
  maxRetries: 3,
  baseBackoffMs: 50,
  maxBackoffMs: 2000,
  breakerFailureThreshold: 3,
  breakerCooldownMs: 10_000,
  autoResync: true,
  retention: 1000,
  metadata: { subsystem: 'ARCH-CORE-025' },
};

export class ArchSvc025Service {
  private config: ArchSvc025ServiceConfig;
  private readonly tracer: TracerLike;
  private readonly logger: LoggerLike;
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly random: () => number;
  private readonly replicas = new Map<string, ReplicaNode>();
  private readonly breakers = new Map<string, CircuitBreaker>();
  private readonly log: LogEntry[] = [];
  private readonly deadLetters: DeadLetter[] = [];
  private readonly commandsCounter: CounterLike;
  private readonly divergenceCounter: CounterLike;
  private readonly retriesCounter: CounterLike;
  private readonly failuresCounter: CounterLike;
  private readonly deadLetterCounter: CounterLike;
  private readonly breakerCounter: CounterLike;
  private nextIndex = 1;
  private operationsProcessed = 0;
  private lastExecutionTimestamp = 0;
  private tail: Promise<unknown> = Promise.resolve();

  constructor(config?: Partial<ArchSvc025ServiceConfig>, deps: ArchSvc025Dependencies = {}) {
    this.config = { ...DEFAULT_CONFIG, ...stripUndefined(config), metadata: config?.metadata ?? { ...DEFAULT_CONFIG.metadata } };
    assertConfig(this.config);
    this.tracer = deps.tracer ?? NOOP_TRACER;
    this.logger = deps.logger ?? NOOP_LOGGER;
    this.now = deps.now ?? (() => Date.now());
    this.sleep = deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.random = deps.random ?? Math.random;
    const metrics = deps.metrics ?? new InMemoryMetrics();
    this.commandsCounter = metrics.counter('smr_commands_total', 'Commands submitted to the replicated state machine, by result.');
    this.divergenceCounter = metrics.counter('smr_divergence_total', 'Replicas that reported a state different from the quorum.');
    this.retriesCounter = metrics.counter('smr_replica_retries_total', 'Retries of a replica call after a failed attempt.');
    this.failuresCounter = metrics.counter('smr_replica_failures_total', 'Replica calls that failed after every retry.');
    this.deadLetterCounter = metrics.counter('smr_dead_letters_total', 'Entries written to the dead letter queue.');
    this.breakerCounter = metrics.counter('smr_breaker_transitions_total', 'Circuit breaker state changes, by replica and new state.');
  }

  // ------------------------------------------------------------ configuration

  public getConfig(): ArchSvc025ServiceConfig {
    return { ...this.config, metadata: this.config.metadata ? { ...this.config.metadata } : undefined };
  }

  public updateConfig(newConfig: Partial<ArchSvc025ServiceConfig>): void {
    const next = { ...this.config, ...stripUndefined(newConfig) };
    assertConfig(next);
    this.config = next;
    for (const breaker of this.breakers.values()) breaker.configure(next.breakerFailureThreshold, next.breakerCooldownMs);
  }

  // ------------------------------------------------------------ replicas

  public addReplica(node: ReplicaNode): void {
    if (!node.id) throw new BadRequestException('A replica needs an id.');
    if (this.replicas.has(node.id)) throw new ConflictException(`Replica "${node.id}" is already registered.`);
    this.replicas.set(node.id, node);
    this.breakers.set(node.id, new CircuitBreaker(this.config.breakerFailureThreshold, this.config.breakerCooldownMs, this.now));
  }

  public removeReplica(id: string): boolean {
    this.breakers.delete(id);
    return this.replicas.delete(id);
  }

  public getReplicaIds(): string[] {
    return [...this.replicas.keys()];
  }

  public getBreakerState(id: string): BreakerState | undefined {
    return this.breakers.get(id)?.getState();
  }

  /** The number of agreeing replicas that makes a state the committed one: a majority of all replicas. */
  public get quorum(): number {
    return Math.floor(this.replicas.size / 2) + 1;
  }

  // ------------------------------------------------------------ submitting commands

  /** Apply `command` on every replica and decide, by comparing state hashes, whether execution agreed. */
  public submit(command: ReplicaCommand): Promise<SubmitResult> {
    // One command at a time, so every replica sees the same log order.
    const run = this.tail.then(() => this.runCommand(command));
    this.tail = run.catch(() => undefined);
    return run;
  }

  /** Why a command cannot be run right now, or null when it can. */
  private refusalFor(command: ReplicaCommand): Error | null {
    if (!this.config.enabled) return new Error('The replication engine is disabled.');
    if (!command || typeof command.id !== 'string' || !command.id || typeof command.type !== 'string' || !command.type) {
      return new TypeError('A command needs a non-empty string id and type.');
    }
    if (this.replicas.size === 0) return new Error('No replicas are registered.');
    return null;
  }

  private async runCommand(command: ReplicaCommand): Promise<SubmitResult> {
    const refusal = this.refusalFor(command);
    if (refusal) {
      this.commandsCounter.inc({ result: 'error' });
      this.logger.log('smr.rejected', { reason: refusal.message });
      throw refusal;
    }

    const index = this.nextIndex++;
    const span = this.tracer.startSpan('smr.submit', {
      attributes: { 'smr.command.id': command.id, 'smr.command.type': command.type, 'smr.log.index': index, 'smr.replicas': this.replicas.size },
    });
    try {
      const entries = [...this.replicas.values()];
      const settled = (
        await Promise.allSettled(entries.map((node) => this.applyOnReplica(node, command, index)))
      ).map((res, idx) =>
        res.status === 'fulfilled'
          ? res.value
          : ({ kind: 'failed', id: entries[idx].id } as const),
      );

      const outcomes: Record<string, ReplicaOutcome> = {};
      const groups = new Map<string, { ids: string[]; state: unknown }>();
      const failed: string[] = [];
      const skipped: string[] = [];
      for (const r of settled) {
        if (r.kind === 'skipped') {
          skipped.push(r.id);
          outcomes[r.id] = 'skipped';
        } else if (r.kind === 'failed') {
          failed.push(r.id);
          outcomes[r.id] = 'failed';
        } else {
          const group = groups.get(r.digest) ?? { ids: [], state: r.state };
          group.ids.push(r.id);
          groups.set(r.digest, group);
        }
      }

      const quorum = this.quorum;
      let winner: { digest: string; ids: string[]; state: unknown } | null = null;
      for (const [digest, group] of groups) {
        if (group.ids.length >= quorum) winner = { digest, ...group };
      }

      const agreed: string[] = [];
      const diverged: string[] = [];
      const resynced: string[] = [];
      for (const [digest, group] of groups) {
        const isWinner = winner !== null && digest === winner.digest;
        for (const id of group.ids) {
          if (isWinner) {
            agreed.push(id);
            outcomes[id] = 'agreed';
          } else if (winner) {
            diverged.push(id);
            outcomes[id] = 'diverged';
          } else {
            // No quorum: nobody can be called the odd one out.
            outcomes[id] = 'agreed';
          }
        }
      }

      const committed = winner !== null;
      if (committed && winner) {
        for (const id of diverged) {
          this.divergenceCounter.inc({ replica: id });
          this.logger.log('smr.divergence', { index, commandId: command.id, replica: id, expected: winner.digest });
          if (this.config.autoResync && (await this.resync(id, winner.state, index))) resynced.push(id);
        }
      } else {
        this.recordDeadLetter({ index, command, replicaId: '*', attempts: 1, reason: `No quorum: ${groups.size} different states from ${settled.length - failed.length - skipped.length} replies, ${quorum} needed.`, at: this.now() });
      }

      this.operationsProcessed += 1;
      this.lastExecutionTimestamp = this.now();
      this.commandsCounter.inc({ result: committed ? 'committed' : 'no_quorum' });
      this.pushLog({ index, command, committed, digest: winner?.digest ?? null, at: this.lastExecutionTimestamp });

      const result: SubmitResult = {
        index,
        commandId: command.id,
        committed,
        digest: winner?.digest ?? null,
        quorum,
        outcomes,
        agreed,
        diverged,
        failed,
        skipped,
        resynced,
      };
      span.setAttribute('smr.committed', committed);
      span.setAttribute('smr.diverged', diverged.length);
      span.setAttribute('smr.failed', failed.length);
      this.logger.log('smr.submit', { index, commandId: command.id, committed, agreed: agreed.length, diverged, failed, skipped });
      return result;
    } catch (error) {
      span.recordException(error);
      this.commandsCounter.inc({ result: 'error' });
      throw error;
    } finally {
      span.end();
    }
  }

  private async applyOnReplica(
    node: ReplicaNode,
    command: ReplicaCommand,
    index: number,
  ): Promise<{ kind: 'ok'; id: string; digest: string; state: unknown } | { kind: 'failed'; id: string } | { kind: 'skipped'; id: string }> {
    const breaker = this.breakers.get(node.id) as CircuitBreaker;
    const before = breaker.getState();
    if (!breaker.tryAcquire()) return { kind: 'skipped', id: node.id };
    if (before === 'half_open') this.breakerCounter.inc({ replica: node.id, state: 'half_open' });

    const span = this.tracer.startSpan('smr.replica.apply', { attributes: { 'smr.replica.id': node.id, 'smr.log.index': index } });
    let attempts = 0;
    let lastError: unknown;
    try {
      for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
        attempts = attempt + 1;
        try {
          const state = await this.withTimeout(Promise.resolve().then(() => node.apply(command, index)), node.id);
          const digest = digestState(state);
          breaker.recordSuccess();
          if (before !== 'closed') this.breakerCounter.inc({ replica: node.id, state: 'closed' });
          span.setAttribute('smr.attempts', attempts);
          return { kind: 'ok', id: node.id, digest, state };
        } catch (error) {
          lastError = error;
          span.recordException(error);
          if (error instanceof TypeError && /cannot be compared|circular/.test(error.message)) break; // retrying cannot fix the state
          if (attempt < this.config.maxRetries) {
            this.retriesCounter.inc({ replica: node.id });
            await this.sleep(this.backoffDelay(attempt));
          }
        }
      }
      breaker.recordFailure();
      if (breaker.getState() === 'open') this.breakerCounter.inc({ replica: node.id, state: 'open' });
      this.failuresCounter.inc({ replica: node.id });
      const reason = lastError instanceof Error ? lastError.message : String(lastError);
      this.recordDeadLetter({ index, command, replicaId: node.id, attempts, reason, at: this.now() });
      span.setAttribute('smr.attempts', attempts);
      this.logger.log('smr.replica_failed', { index, commandId: command.id, replica: node.id, attempts, reason });
      return { kind: 'failed', id: node.id };
    } finally {
      span.end();
    }
  }

  /** Delay before retry number `attempt + 1`: exponential, capped, with full jitter. */
  private backoffDelay(attempt: number): number {
    const ceiling = Math.min(this.config.maxBackoffMs, this.config.baseBackoffMs * 2 ** attempt);
    return Math.floor(this.random() * ceiling);
  }

  private withTimeout<T>(work: Promise<T>, replicaId: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Replica "${replicaId}" did not answer within ${this.config.timeoutMs} ms.`)), this.config.timeoutMs);
      work.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (error) => {
          clearTimeout(timer);
          reject(error);
        },
      );
    });
  }

  private async resync(id: string, committedState: unknown, index: number): Promise<boolean> {
    const node = this.replicas.get(id);
    if (!node?.restore) return false;
    try {
      await this.withTimeout(Promise.resolve().then(() => node.restore?.(committedState, index)), id);
      this.logger.log('smr.resynced', { index, replica: id });
      return true;
    } catch (error) {
      this.logger.log('smr.resync_failed', { index, replica: id, reason: error instanceof Error ? error.message : String(error) });
      return false;
    }
  }

  // ------------------------------------------------------------ inspection

  public getLog(): LogEntry[] {
    return this.log.map((e) => ({ ...e }));
  }

  public getDeadLetters(): DeadLetter[] {
    return this.deadLetters.map((d) => ({ ...d }));
  }

  /** Remove and return the dead letters, for a caller that will retry or report them. */
  public drainDeadLetters(): DeadLetter[] {
    return this.deadLetters.splice(0, this.deadLetters.length);
  }

  private pushLog(entry: LogEntry): void {
    this.log.push(entry);
    if (this.log.length > this.config.retention) this.log.splice(0, this.log.length - this.config.retention);
  }

  private recordDeadLetter(letter: DeadLetter): void {
    this.deadLetters.push(letter);
    this.deadLetterCounter.inc({ replica: letter.replicaId });
    if (this.deadLetters.length > this.config.retention) this.deadLetters.splice(0, this.deadLetters.length - this.config.retention);
  }

  /** A health check: the engine is healthy when it is enabled and enough replicas can still be reached for a quorum. */
  public async execute(): Promise<ArchSvc025ServiceStatus> {
    this.lastExecutionTimestamp = this.now();
    if (!this.config.enabled) {
      return { healthy: false, lastExecutionTimestamp: this.lastExecutionTimestamp, details: '[ARCH-CORE-025] is disabled.', operationsProcessed: this.operationsProcessed };
    }
    const total = this.replicas.size;
    const reachable = [...this.breakers.values()].filter((b) => b.getState() !== 'open').length;
    const healthy = total === 0 ? true : reachable >= this.quorum;
    const details =
      total === 0
        ? '[ARCH-CORE-025] is ready; no replicas are registered yet.'
        : `[ARCH-CORE-025] ${reachable}/${total} replicas reachable, quorum ${this.quorum}, ${this.deadLetters.length} dead letters.`;
    return { healthy, lastExecutionTimestamp: this.lastExecutionTimestamp, details, operationsProcessed: this.operationsProcessed };
  }
}

// ---------------------------------------------------------------- determinism check

export interface DeterministicMachine<S> {
  initial(): S;
  apply(state: S, command: ReplicaCommand): S;
}

/**
 * Replay `commands` through `runs` fresh copies of a state machine and compare the state hash after every
 * command. It returns the index of the first command (0-based) after which the copies disagree, or -1 when
 * they never do. A machine that reads the clock, a random number or iteration order it does not control shows
 * up here, before it is put behind replicas.
 */
export function findFirstNondeterminism<S>(makeMachine: () => DeterministicMachine<S>, commands: ReplicaCommand[], runs = 2): number {
  if (!Number.isInteger(runs) || runs < 2) throw new RangeError('At least two runs are needed to compare.');
  const machines = Array.from({ length: runs }, makeMachine);
  const states = machines.map((m) => m.initial());
  for (let i = 0; i < commands.length; i++) {
    const digests = machines.map((m, r) => {
      states[r] = m.apply(states[r], commands[i]);
      return digestState(states[r]);
    });
    if (digests.some((d) => d !== digests[0])) return i;
  }
  return -1;
}

// ---------------------------------------------------------------- helpers

function stripUndefined<T extends object>(value: T | undefined): Partial<T> {
  if (!value) return {};
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}

function assertConfig(c: ArchSvc025ServiceConfig): void {
  const positiveInt = (name: string, v: number, min: number) => {
    if (!Number.isFinite(v) || v < min) throw new RangeError(`${name} must be a number of at least ${min}.`);
  };
  positiveInt('timeoutMs', c.timeoutMs, 1);
  positiveInt('maxRetries', c.maxRetries, 0);
  positiveInt('baseBackoffMs', c.baseBackoffMs, 0);
  positiveInt('maxBackoffMs', c.maxBackoffMs, 0);
  positiveInt('breakerFailureThreshold', c.breakerFailureThreshold, 1);
  positiveInt('breakerCooldownMs', c.breakerCooldownMs, 0);
  positiveInt('retention', c.retention, 1);
}
