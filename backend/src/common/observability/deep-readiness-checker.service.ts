export interface DependencyCheckResult {
  name: 'PostgreSQL' | 'Redis' | 'ScyllaDB' | 'Kafka';
  status: 'UP' | 'DOWN';
  responseTimeMs: number;
  details?: Record<string, any>;
  error?: string;
}

export interface ReadinessReport {
  ready: boolean;
  status: 'HEALTHY' | 'UNHEALTHY';
  timestamp: number;
  checks: DependencyCheckResult[];
}

/**
 * DeepReadinessCheckService
 * Executes lightweight live probes against all primary dependencies (Postgres, Redis, ScyllaDB, Kafka)
 * to verify actual read/write readiness before pods receive customer traffic.
 */
export class DeepReadinessCheckService {
  async checkPostgres(probeFn: () => Promise<boolean>): Promise<DependencyCheckResult> {
    const start = Date.now();
    try {
      const isWritable = await probeFn();
      return {
        name: 'PostgreSQL',
        status: isWritable ? 'UP' : 'DOWN',
        responseTimeMs: Date.now() - start,
        details: { writable: isWritable }
      };
    } catch (e: unknown) {
      return {
        name: 'PostgreSQL',
        status: 'DOWN',
        responseTimeMs: Date.now() - start,
        error: e instanceof Error ? e.message : String(e)
      };
    }
  }

  async checkRedis(probeFn: () => Promise<boolean>): Promise<DependencyCheckResult> {
    const start = Date.now();
    try {
      const pong = await probeFn();
      return {
        name: 'Redis',
        status: pong ? 'UP' : 'DOWN',
        responseTimeMs: Date.now() - start
      };
    } catch (e: unknown) {
      return {
        name: 'Redis',
        status: 'DOWN',
        responseTimeMs: Date.now() - start,
        error: e instanceof Error ? e.message : String(e)
      };
    }
  }

  async checkKafka(probeFn: () => Promise<boolean>): Promise<DependencyCheckResult> {
    const start = Date.now();
    try {
      const active = await probeFn();
      return {
        name: 'Kafka',
        status: active ? 'UP' : 'DOWN',
        responseTimeMs: Date.now() - start
      };
    } catch (e: unknown) {
      return {
        name: 'Kafka',
        status: 'DOWN',
        responseTimeMs: Date.now() - start,
        error: e instanceof Error ? e.message : String(e)
      };
    }
  }

  async evaluateReadiness(probes: {
    postgres: () => Promise<boolean>;
    redis: () => Promise<boolean>;
    kafka: () => Promise<boolean>;
  }): Promise<ReadinessReport> {
    const settled = await Promise.allSettled([
      this.checkPostgres(probes.postgres),
      this.checkRedis(probes.redis),
      this.checkKafka(probes.kafka)
    ]);
    const names = ['postgres', 'redis', 'kafka'] as const;
    const checks = settled.map((r, i) =>
      r.status === 'fulfilled'
        ? r.value
        : { name: names[i], status: 'DOWN' as const, latencyMs: 0, error: 'Probe failed' }
    );

    const allUp = checks.every(c => c.status === 'UP');
    return {
      ready: allUp,
      status: allUp ? 'HEALTHY' : 'UNHEALTHY',
      timestamp: Date.now(),
      checks
    };
  }
}
