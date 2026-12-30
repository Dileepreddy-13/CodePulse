import vm from 'node:vm';
import { performance } from 'node:perf_hooks';
import {
    extractSymbolicConstraints,
    synthesizeAdversarialVectors,
} from './symbolicAstExtractor';
import type {
    DifferentialFuzzReport,
    DifferentialFuzzRequest,
    FuzzVector,
    SandboxExecutionMetrics,
    VectorDifferentialResult,
} from '@/types/differentialFuzzing';

/**
 * Cycle-safe canonical serializer so outputs containing circular references,
 * NaN, -0, or BigInt can be deterministically compared against the oracle.
 */
export function canonicalSerialize(value: unknown, seen = new WeakSet<object>()): string {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'number') {
        if (Number.isNaN(value)) return 'NaN';
        if (Object.is(value, -0)) return '-0';
        return String(value);
    }
    if (typeof value === 'bigint') return `${value.toString()}n`;
    if (typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
    if (typeof value === 'function') return '[Function]';

    if (typeof value === 'object') {
        if (seen.has(value)) return '[Circular]';
        seen.add(value);

        if (Array.isArray(value)) {
            return `[${value.map((item) => canonicalSerialize(item, seen)).join(',')}]`;
        }

        const keys = Object.keys(value as Record<string, unknown>).sort();
        const entries = keys.map(
            (k) => `${JSON.stringify(k)}:${canonicalSerialize((value as Record<string, unknown>)[k], seen)}`
        );
        return `{${entries.join(',')}}`;
    }

    return String(value);
}

/**
 * Deep clone non-circular arguments so in-place mutations by one competitor
 * never pollute the oracle or opponent's input vector.
 */
function isolateArgs(args: unknown[], hasCircularRefs: boolean): unknown[] {
    if (hasCircularRefs) return args;
    try {
        return structuredClone(args);
    } catch {
        return args;
    }
}

/**
 * Execute a target function inside a bounded `node:vm` sandbox with microsecond
 * timing, heap delta measurement, and synchronous timeout enforcement.
 */
async function executeInSandbox(
    code: string,
    entryFunction: string,
    args: unknown[],
    timeoutMs: number
): Promise<SandboxExecutionMetrics> {
    const sandboxContext = vm.createContext({
        console: { log: () => { }, warn: () => { }, error: () => { } },
        Map,
        Set,
        WeakMap,
        WeakSet,
        Array,
        Object,
        String,
        Number,
        Boolean,
        Math,
        JSON,
        Date,
        RegExp,
        Error,
        TypeError,
        RangeError,
        BigInt,
        Uint8Array,
        Int32Array,
        Float64Array,
        Promise,
        __args: args,
        __result: undefined,
    });

    const wrappedSource = `
    ${code}
    if (typeof ${entryFunction} !== 'function') {
      throw new Error('Entry function "${entryFunction}" is not defined');
    }
    __result = ${entryFunction}(...__args);
  `;

    const heapBefore = process.memoryUsage().heapUsed;
    const startNs = performance.now();

    try {
        const script = new vm.Script(wrappedSource);
        script.runInContext(sandboxContext, { timeout: timeoutMs });

        let resolvedOutput = sandboxContext.__result;
        if (resolvedOutput && typeof (resolvedOutput as Promise<unknown>).then === 'function') {
            let timeoutId: ReturnType<typeof setTimeout> | undefined;
            try {
                resolvedOutput = await Promise.race([
                    resolvedOutput as Promise<unknown>,
                    new Promise((_, reject) => {
                        timeoutId = setTimeout(
                            () => reject(new Error('Async execution timeout')),
                            timeoutMs,
                        );
                    }),
                ]);
            } finally {
                if (timeoutId !== undefined) clearTimeout(timeoutId);
            }
        }

        const durationMs = Number((performance.now() - startNs).toFixed(3));
        const heapAfter = process.memoryUsage().heapUsed;
        const heapDeltaBytes = Math.max(0, heapAfter - heapBefore);

        return {
            ok: true,
            output: resolvedOutput,
            serializedOutput: canonicalSerialize(resolvedOutput),
            error: null,
            durationMs,
            heapDeltaBytes,
            timedOut: false,
        };
    } catch (err) {
        const durationMs = Number((performance.now() - startNs).toFixed(3));
        const heapAfter = process.memoryUsage().heapUsed;
        const message = err instanceof Error ? err.message : String(err);
        const timedOut = /timed out|timeout/i.test(message);

        return {
            ok: false,
            output: undefined,
            serializedOutput: `[ERROR:${message}]`,
            error: message,
            durationMs,
            heapDeltaBytes: Math.max(0, heapAfter - heapBefore),
            timedOut,
        };
    }
}

/**
 * Run a full differential fuzzing campaign concurrently across Competitor A,
 * Competitor B, and the Reference Oracle before certifying match results.
 */
export async function runDifferentialFuzzCampaign(
    request: DifferentialFuzzRequest
): Promise<DifferentialFuzzReport> {
    const timeoutMs = request.timeoutMs ?? 120;
    const iterations = request.iterations ?? 24;

    // 1. Extract symbolic constraints from both competitors' ASTs
    const constraints = [
        ...extractSymbolicConstraints(request.competitorACode, 'A'),
        ...extractSymbolicConstraints(request.competitorBCode, 'B'),
    ];

    // 2. Synthesize adversarial & symbolic fuzz vectors
    const vectors: FuzzVector[] = synthesizeAdversarialVectors(
        constraints,
        iterations,
        request.matchId
    );

    const results: VectorDifferentialResult[] = [];
    const reasonsA = new Set<string>();
    const reasonsB = new Set<string>();

    let passedA = 0;
    let passedB = 0;
    let totalDurA = 0;
    let totalDurB = 0;
    let maxHeapA = 0;
    let maxHeapB = 0;

    // Leak & algorithmic slowdown thresholds
    const MAX_HEAP_SPIKE_BYTES = 18 * 1024 * 1024; // 18 MB per single vector
    const SLOWDOWN_MULTIPLIER = 12; // >12x slower than oracle on >= 8ms calls

    for (const vector of vectors) {
        // Execute Oracle, Competitor A, and Competitor B concurrently on isolated input clones
        const [oracle, compA, compB] = await Promise.all([
            executeInSandbox(
                request.oracleCode,
                request.entryFunction,
                isolateArgs(vector.args, vector.hasCircularRefs),
                timeoutMs
            ),
            executeInSandbox(
                request.competitorACode,
                request.entryFunction,
                isolateArgs(vector.args, vector.hasCircularRefs),
                timeoutMs
            ),
            executeInSandbox(
                request.competitorBCode,
                request.entryFunction,
                isolateArgs(vector.args, vector.hasCircularRefs),
                timeoutMs
            ),
        ]);

        totalDurA += compA.durationMs;
        totalDurB += compB.durationMs;
        maxHeapA = Math.max(maxHeapA, compA.heapDeltaBytes);
        maxHeapB = Math.max(maxHeapB, compB.heapDeltaBytes);

        const anomalies: VectorDifferentialResult['anomalies'] = [];

        const evaluateCompetitor = (
            label: 'A' | 'B',
            metrics: SandboxExecutionMetrics,
            reasonBucket: Set<string>
        ): boolean => {
            let vectorHealthy = true;

            if (metrics.timedOut) {
                vectorHealthy = false;
                const msg = `Execution timed out (>${timeoutMs}ms) on ${vector.category}`;
                anomalies.push({ competitor: label, type: 'timeout_hang', details: msg });
                reasonBucket.add(`Timeout on ${vector.category}`);
            } else if (oracle.ok && !metrics.ok) {
                vectorHealthy = false;
                const msg = `Runtime exception: ${metrics.error}`;
                anomalies.push({ competitor: label, type: 'runtime_crash', details: msg });
                reasonBucket.add(`Runtime crash (${metrics.error})`);
            } else if (oracle.ok && metrics.ok && metrics.serializedOutput !== oracle.serializedOutput) {
                vectorHealthy = false;
                const msg = `Output diverged from oracle (expected ${oracle.serializedOutput.slice(0, 80)}, got ${metrics.serializedOutput.slice(0, 80)})`;
                anomalies.push({ competitor: label, type: 'output_mismatch', details: msg });
                reasonBucket.add(`Semantic output mismatch on ${vector.category}`);
            }

            if (metrics.heapDeltaBytes > MAX_HEAP_SPIKE_BYTES) {
                vectorHealthy = false;
                const mb = (metrics.heapDeltaBytes / (1024 * 1024)).toFixed(2);
                const msg = `Excessive heap retention (+${mb} MB) indicating potential memory leak`;
                anomalies.push({ competitor: label, type: 'memory_leak', details: msg });
                reasonBucket.add(`Memory leak (+${mb} MB spike)`);
            }

            if (
                oracle.ok &&
                metrics.ok &&
                metrics.durationMs > 8 &&
                metrics.durationMs > Math.max(1.5, oracle.durationMs) * SLOWDOWN_MULTIPLIER
            ) {
                vectorHealthy = false;
                const msg = `Algorithmic inefficiency: ${metrics.durationMs}ms vs oracle ${oracle.durationMs}ms`;
                anomalies.push({ competitor: label, type: 'algorithmic_inefficiency', details: msg });
                reasonBucket.add(`Algorithmic inefficiency on ${vector.category}`);
            }

            return vectorHealthy;
        };

        if (evaluateCompetitor('A', compA, reasonsA)) passedA += 1;
        if (evaluateCompetitor('B', compB, reasonsB)) passedB += 1;

        // Race / non-determinism probe on async/stateful vectors
        if (anomalies.length === 0 && vector.id === 'adv-sort-organ-pipe') {
            const [recheckA, recheckB] = await Promise.all([
                executeInSandbox(
                    request.competitorACode,
                    request.entryFunction,
                    isolateArgs(vector.args, vector.hasCircularRefs),
                    timeoutMs
                ),
                executeInSandbox(
                    request.competitorBCode,
                    request.entryFunction,
                    isolateArgs(vector.args, vector.hasCircularRefs),
                    timeoutMs
                ),
            ]);
            if (recheckA.serializedOutput !== compA.serializedOutput) {
                anomalies.push({
                    competitor: 'A',
                    type: 'race_nondeterminism',
                    details: 'Non-deterministic output detected across identical concurrent runs',
                });
                reasonsA.add('Race condition / non-deterministic state mutation');
                passedA = Math.max(0, passedA - 1);
            }
            if (recheckB.serializedOutput !== compB.serializedOutput) {
                anomalies.push({
                    competitor: 'B',
                    type: 'race_nondeterminism',
                    details: 'Non-deterministic output detected across identical concurrent runs',
                });
                reasonsB.add('Race condition / non-deterministic state mutation');
                passedB = Math.max(0, passedB - 1);
            }
        }

        if (anomalies.length > 0) {
            results.push({
                vectorId: vector.id,
                category: vector.category,
                description: vector.description,
                oracle,
                competitorA: compA,
                competitorB: compB,
                anomalies,
            });
        }
    }

    const failedA = vectors.length - passedA;
    const failedB = vectors.length - passedB;
    const avgDurA = Number((totalDurA / Math.max(1, vectors.length)).toFixed(3));
    const avgDurB = Number((totalDurB / Math.max(1, vectors.length)).toFixed(3));

    let winner: DifferentialFuzzReport['winner'] = 'DRAW';
    if (failedA > 0 && failedB > 0) {
        winner = 'DISQUALIFIED_BOTH';
    } else if (failedA === 0 && failedB > 0) {
        winner = 'A';
    } else if (failedB === 0 && failedA > 0) {
        winner = 'B';
    } else {
        // Both passed 100% of adversarial vectors -> break tie by mean execution speed
        winner = avgDurA < avgDurB ? 'A' : avgDurB < avgDurA ? 'B' : 'DRAW';
    }

    return {
        matchId: request.matchId,
        certified: failedA === 0 || failedB === 0,
        winner,
        generatedAt: new Date().toISOString(),
        symbolicConstraintsExtracted: constraints.length,
        totalVectorsExecuted: vectors.length,
        competitorASummary: {
            passed: passedA,
            failed: failedA,
            avgDurationMs: avgDurA,
            maxHeapDeltaBytes: maxHeapA,
            disqualificationReasons: [...reasonsA],
        },
        competitorBSummary: {
            passed: passedB,
            failed: failedB,
            avgDurationMs: avgDurB,
            maxHeapDeltaBytes: maxHeapB,
            disqualificationReasons: [...reasonsB],
        },
        counterexamples: results,
    };
}