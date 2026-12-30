import type {
    EbpfAllocationEvent,
    FlamegraphRect,
    LineBottleneckDiagnostic,
    MemoryProfilerReport,
    SandboxMemoryBatch,
    V8HeapProfileNode,
    WaterfallIterationPoint,
} from '@/types/memoryProfiler';

const activeRunStore = new Map<string, SandboxMemoryBatch>();

/**
 * Flatten a V8 `SamplingHeapProfile` tree into normalized [0, 1] x-interval rectangles
 * ready for single-draw-call WebGL instanced/quad rendering.
 */
export function buildWebGLFlamegraphRects(
    root: V8HeapProfileNode | undefined,
    ebpfEvents: EbpfAllocationEvent[]
): FlamegraphRect[] {
    // Synthesize a call tree from eBPF stack traces if V8 sampling head is omitted
    const effectiveRoot: V8HeapProfileNode =
        root || synthesizeTreeFromEbpfStacks(ebpfEvents);

    const totalCache = new Map<number, number>();
    const computeTotalBytes = (node: V8HeapProfileNode): number => {
        let sum = Math.max(0, node.selfSize);
        for (const child of node.children) {
            sum += computeTotalBytes(child);
        }
        totalCache.set(node.id, sum);
        return sum;
    };

    const rootTotal = Math.max(1, computeTotalBytes(effectiveRoot));
    let maxSelfBytes = 1;
    for (const val of totalCache.values()) {
        maxSelfBytes = Math.max(maxSelfBytes, val);
    }

    const rects: FlamegraphRect[] = [];

    const traverse = (node: V8HeapProfileNode, depth: number, startX: number, spanX: number) => {
        const nodeTotal = totalCache.get(node.id) ?? 0;
        if (nodeTotal <= 0 || spanX <= 0.0005) return;

        const endX = Math.min(1, startX + spanX);
        const heatRatio = Number(
            Math.min(1, Math.max(0.08, (node.selfSize / Math.max(1, rootTotal)) * 2.4 + depth * 0.06)).toFixed(3)
        );

        rects.push({
            id: `fg_${node.id}_${depth}`,
            functionName: node.callFrame.functionName || '(anonymous)',
            url: node.callFrame.url || 'sandbox.ts',
            lineNumber: node.callFrame.lineNumber,
            columnNumber: node.callFrame.columnNumber,
            depth,
            x0: Number(startX.toFixed(6)),
            x1: Number(endX.toFixed(6)),
            selfBytes: node.selfSize,
            totalBytes: nodeTotal,
            heatRatio,
        });

        let cursorX = startX;
        for (const child of node.children) {
            const childTotal = totalCache.get(child.id) ?? 0;
            const childSpan = (childTotal / nodeTotal) * spanX;
            traverse(child, depth + 1, cursorX, childSpan);
            cursorX += childSpan;
        }
    };

    traverse(effectiveRoot, 0, 0, 1);
    return rects;
}

function synthesizeTreeFromEbpfStacks(events: EbpfAllocationEvent[]): V8HeapProfileNode {
    let nextId = 1;
    const root: V8HeapProfileNode = {
        id: nextId++,
        callFrame: {
            functionName: '(root)',
            scriptId: '0',
            url: 'sandbox.ts',
            lineNumber: 1,
            columnNumber: 1,
        },
        selfSize: 0,
        children: [],
    };

    for (const ev of events) {
        if (ev.bytesAllocated <= 0) continue;
        let current = root;
        const frames = ev.callStack.length > 0 ? ev.callStack : [root.callFrame];

        for (let i = 0; i < frames.length; i++) {
            const frame = frames[i];
            let child = current.children.find(
                (c) =>
                    c.callFrame.functionName === frame.functionName &&
                    c.callFrame.lineNumber === frame.lineNumber
            );
            if (!child) {
                child = {
                    id: nextId++,
                    callFrame: frame,
                    selfSize: 0,
                    children: [],
                };
                current.children.push(child);
            }
            if (i === frames.length - 1) {
                child.selfSize += ev.bytesAllocated;
            }
            current = child;
        }
    }

    return root;
}

/**
 * Aggregate eBPF memory events & GC pauses per loop iteration into a waterfall timeline.
 */
export function buildMemoryWaterfallSeries(
    ebpfEvents: EbpfAllocationEvent[]
): WaterfallIterationPoint[] {
    const byIter = new Map<
        number,
        { allocated: number; freed: number; gcPauseMs: number; gcType: string | null }
    >();

    for (const ev of ebpfEvents) {
        const iter = Math.max(0, ev.loopIteration);
        const bucket = byIter.get(iter) || {
            allocated: 0,
            freed: 0,
            gcPauseMs: 0,
            gcType: null,
        };
        bucket.allocated += Math.max(0, ev.bytesAllocated);
        bucket.freed += Math.max(0, ev.bytesFreed);
        if (ev.gcPauseMs && ev.gcPauseMs > 0) {
            bucket.gcPauseMs += ev.gcPauseMs;
            bucket.gcType = ev.gcType || bucket.gcType || 'scavenge';
        }
        byIter.set(iter, bucket);
    }

    const sortedIters = [...byIter.keys()].sort((a, b) => a - b);
    let cumulativeHeap = 0;

    return sortedIters.map((iteration) => {
        const bucket = byIter.get(iteration)!;
        const netDelta = bucket.allocated - bucket.freed;
        cumulativeHeap = Math.max(0, cumulativeHeap + netDelta);

        return {
            iteration,
            allocatedBytes: bucket.allocated,
            freedBytes: bucket.freed,
            netDeltaBytes: netDelta,
            cumulativeHeapBytes: cumulativeHeap,
            gcPauseMs: Number(bucket.gcPauseMs.toFixed(2)),
            gcType: bucket.gcType,
        };
    });
}

/**
 * Automated bottleneck & memory leak detector identifying exact `filePath:lineNumber`
 * locations causing unbounded retention slopes, hot-loop transient allocations, or GC thrashing.
 */
export function detectLineLevelMemoryBottlenecks(
    batch: SandboxMemoryBatch,
    waterfall: WaterfallIterationPoint[]
): LineBottleneckDiagnostic[] {
    interface LineAccumulator {
        filePath: string;
        functionName: string;
        lineNumber: number;
        columnNumber: number;
        totalAllocated: number;
        totalFreed: number;
        iterationNetMap: Map<number, number>;
        hitCount: number;
    }

    const lineStats = new Map<string, LineAccumulator>();

    // 1. Attribute eBPF leaf allocation frames to exact line numbers
    for (const ev of batch.ebpfEvents) {
        if (ev.bytesAllocated <= 0 && ev.bytesFreed <= 0) continue;
        const leafFrame = ev.callStack[ev.callStack.length - 1] || {
            functionName: 'unknown',
            scriptId: '0',
            url: batch.filePath,
            lineNumber: 1,
            columnNumber: 1,
        };

        const key = `${leafFrame.url}:${leafFrame.lineNumber}:${leafFrame.functionName}`;
        const existing = lineStats.get(key) || {
            filePath: leafFrame.url || batch.filePath,
            functionName: leafFrame.functionName,
            lineNumber: leafFrame.lineNumber,
            columnNumber: leafFrame.columnNumber,
            totalAllocated: 0,
            totalFreed: 0,
            iterationNetMap: new Map<number, number>(),
            hitCount: 0,
        };

        existing.totalAllocated += ev.bytesAllocated;
        existing.totalFreed += ev.bytesFreed;
        existing.hitCount += 1;

        const prevNet = existing.iterationNetMap.get(ev.loopIteration) || 0;
        existing.iterationNetMap.set(
            ev.loopIteration,
            prevNet + (ev.bytesAllocated - ev.bytesFreed)
        );
        lineStats.set(key, existing);
    }

    // 2. Also fold V8 heap sampling leaf nodes if not already covered by eBPF frames
    const walkV8 = (node?: V8HeapProfileNode) => {
        if (!node) return;
        if (node.selfSize > 0 && node.callFrame.lineNumber > 0) {
            const cf = node.callFrame;
            const key = `${cf.url}:${cf.lineNumber}:${cf.functionName}`;
            if (!lineStats.has(key)) {
                lineStats.set(key, {
                    filePath: cf.url || batch.filePath,
                    functionName: cf.functionName,
                    lineNumber: cf.lineNumber,
                    columnNumber: cf.columnNumber,
                    totalAllocated: node.selfSize,
                    totalFreed: 0,
                    iterationNetMap: new Map([[0, node.selfSize]]),
                    hitCount: 1,
                });
            }
        }
        for (const child of node.children) walkV8(child);
    };
    walkV8(batch.v8Profile?.head);

    const diagnostics: LineBottleneckDiagnostic[] = [];

    for (const [key, stat] of lineStats.entries()) {
        const iterEntries = [...stat.iterationNetMap.entries()].sort((a, b) => a[0] - b[0]);
        const positiveRetentionIters = iterEntries.filter(([, net]) => net > 0).length;
        const retentionRatio =
            iterEntries.length > 0 ? positiveRetentionIters / iterEntries.length : 0;

        const avgSlopePerIter =
            iterEntries.length > 0
                ? Math.round(
                    iterEntries.reduce((acc, [, net]) => acc + net, 0) / iterEntries.length
                )
                : stat.totalAllocated;

        // Case A: Monotonic unbounded heap retention across loop iterations -> Memory Leak
        if (
            iterEntries.length >= 3 &&
            retentionRatio >= 0.75 &&
            stat.totalAllocated - stat.totalFreed >= 64 * 1024
        ) {
            diagnostics.push({
                id: `leak_${key}`,
                kind: 'unbounded_heap_leak',
                severity: 'critical',
                filePath: stat.filePath,
                functionName: stat.functionName,
                lineNumber: stat.lineNumber,
                columnNumber: stat.columnNumber,
                allocatedBytes: stat.totalAllocated,
                retentionSlopeBytesPerIter: avgSlopePerIter,
                confidence: Number(Math.min(0.99, 0.72 + retentionRatio * 0.25).toFixed(2)),
                summary: `Unbounded heap growth at ${stat.filePath}:${stat.lineNumber} inside \`${stat.functionName}\` (+${(avgSlopePerIter / 1024).toFixed(1)} KB/iter retained across ${positiveRetentionIters}/${iterEntries.length} iterations).`,
                remediation:
                    'Evict stale entries via bounded LRU/ring buffer or clear module-scoped collection references before next iteration.',
            });
            continue;
        }

        // Case B: High-frequency transient allocations inside hot loop lines -> GC Thrashing / Churn
        if (stat.hitCount >= 3 && stat.totalAllocated >= 48 * 1024) {
            diagnostics.push({
                id: `hotloop_${key}`,
                kind: 'hot_loop_allocation',
                severity: stat.totalAllocated >= 256 * 1024 ? 'high' : 'medium',
                filePath: stat.filePath,
                functionName: stat.functionName,
                lineNumber: stat.lineNumber,
                columnNumber: stat.columnNumber,
                allocatedBytes: stat.totalAllocated,
                retentionSlopeBytesPerIter: avgSlopePerIter,
                confidence: 0.89,
                summary: `Hot-loop allocation hotspot at ${stat.filePath}:${stat.lineNumber} (\`${stat.functionName}\` allocated ${(stat.totalAllocated / 1024).toFixed(1)} KB across ${stat.hitCount} loop hits).`,
                remediation:
                    'Hoist object/TypedArray/closure instantiation outside the loop body or reuse a pre-allocated scratch buffer.',
            });
        }
    }

    // Case C: Stop-the-world GC pause spike detection
    const worstGcIter = waterfall.reduce<WaterfallIterationPoint | null>(
        (worst, curr) => (!worst || curr.gcPauseMs > worst.gcPauseMs ? curr : worst),
        null
    );
    if (worstGcIter && worstGcIter.gcPauseMs >= 12) {
        const topHotspot = diagnostics[0];
        diagnostics.push({
            id: `gc_spike_iter_${worstGcIter.iteration}`,
            kind: 'gc_thrashing_spike',
            severity: worstGcIter.gcPauseMs >= 30 ? 'critical' : 'high',
            filePath: topHotspot?.filePath || batch.filePath,
            functionName: topHotspot?.functionName || 'gc_collector',
            lineNumber: topHotspot?.lineNumber || 1,
            columnNumber: topHotspot?.columnNumber || 1,
            allocatedBytes: worstGcIter.allocatedBytes,
            retentionSlopeBytesPerIter: worstGcIter.netDeltaBytes,
            confidence: 0.94,
            summary: `Stop-the-world ${worstGcIter.gcType || 'GC'} pause of ${worstGcIter.gcPauseMs}ms triggered at iteration #${worstGcIter.iteration}.`,
            remediation:
                'Reduce young-generation object churn or replace boxed arrays with flat Int32Array/Float64Array pools.',
        });
    }

    return [...diagnostics].sort((a, b) => b.allocatedBytes - a.allocatedBytes);
}

/**
 * Ingest a sandbox telemetry batch and compute the complete WebGL flamegraph,
 * ECharts waterfall timeline, and line-level bottleneck report.
 */
export function ingestAndAnalyzeMemoryBatch(batch: SandboxMemoryBatch): MemoryProfilerReport {
    activeRunStore.set(batch.runId, batch);

    const flamegraphRects = buildWebGLFlamegraphRects(batch.v8Profile?.head, batch.ebpfEvents);
    const waterfallSeries = buildMemoryWaterfallSeries(batch.ebpfEvents);
    const bottlenecks = detectLineLevelMemoryBottlenecks(batch, waterfallSeries);

    const totalAllocatedBytes = waterfallSeries.reduce((s, p) => s + p.allocatedBytes, 0);
    const totalFreedBytes = waterfallSeries.reduce((s, p) => s + p.freedBytes, 0);
    const peakHeapBytes = waterfallSeries.reduce(
        (max, p) => Math.max(max, p.cumulativeHeapBytes),
        0
    );
    const totalGcPauseMs = Number(
        waterfallSeries.reduce((s, p) => s + p.gcPauseMs, 0).toFixed(2)
    );

    return {
        runId: batch.runId,
        generatedAt: new Date().toISOString(),
        summary: {
            peakHeapBytes,
            totalAllocatedBytes,
            totalFreedBytes,
            totalGcPauseMs,
            iterationsProfiled: waterfallSeries.length,
        },
        flamegraphRects,
        waterfallSeries,
        bottlenecks,
    };
}

/**
 * Retrieve an existing run report or generate a realistic seeded V8 + eBPF profile
 * so the profiler dashboard renders immediately on initial load.
 */
export function getOrSeedMemoryReport(runId = 'run_live_904'): MemoryProfilerReport {
    const existing = activeRunStore.get(runId);
    if (existing) {
        return ingestAndAnalyzeMemoryBatch(existing);
    }

    const seededBatch: SandboxMemoryBatch = {
        runId,
        filePath: 'src/solvers/graphRouter.ts',
        v8Profile: {
            head: {
                id: 1,
                callFrame: { functionName: '(root)', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 1, columnNumber: 1 },
                selfSize: 4096,
                children: [
                    {
                        id: 2,
                        callFrame: { functionName: 'solveShortestPaths', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 18, columnNumber: 3 },
                        selfSize: 32768,
                        children: [
                            {
                                id: 3,
                                callFrame: { functionName: 'cloneAdjacencyMatrix', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 42, columnNumber: 7 },
                                selfSize: 524288,
                                children: [],
                            },
                            {
                                id: 4,
                                callFrame: { functionName: 'appendUnboundedTraceCache', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 67, columnNumber: 5 },
                                selfSize: 786432,
                                children: [],
                            },
                        ],
                    },
                ],
            },
            samples: [],
        },
        ebpfEvents: [
            {
                timestampNs: 1000,
                pid: 4102,
                comm: 'node-sandbox',
                probeType: 'uprobe_v8_new_space',
                bytesAllocated: 131072,
                bytesFreed: 98304,
                loopIteration: 1,
                callStack: [
                    { functionName: 'solveShortestPaths', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 18, columnNumber: 3 },
                    { functionName: 'cloneAdjacencyMatrix', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 42, columnNumber: 7 },
                ],
            },
            {
                timestampNs: 2000,
                pid: 4102,
                comm: 'node-sandbox',
                probeType: 'kprobe_mmap',
                bytesAllocated: 196608,
                bytesFreed: 0,
                loopIteration: 1,
                callStack: [
                    { functionName: 'solveShortestPaths', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 18, columnNumber: 3 },
                    { functionName: 'appendUnboundedTraceCache', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 67, columnNumber: 5 },
                ],
            },
            {
                timestampNs: 3000,
                pid: 4102,
                comm: 'node-sandbox',
                probeType: 'uprobe_v8_new_space',
                bytesAllocated: 163840,
                bytesFreed: 131072,
                loopIteration: 2,
                callStack: [
                    { functionName: 'solveShortestPaths', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 18, columnNumber: 3 },
                    { functionName: 'cloneAdjacencyMatrix', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 42, columnNumber: 7 },
                ],
            },
            {
                timestampNs: 4000,
                pid: 4102,
                comm: 'node-sandbox',
                probeType: 'kprobe_mmap',
                bytesAllocated: 229376,
                bytesFreed: 0,
                loopIteration: 2,
                callStack: [
                    { functionName: 'solveShortestPaths', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 18, columnNumber: 3 },
                    { functionName: 'appendUnboundedTraceCache', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 67, columnNumber: 5 },
                ],
            },
            {
                timestampNs: 5000,
                pid: 4102,
                comm: 'node-sandbox',
                probeType: 'tracepoint_gc',
                bytesAllocated: 262144,
                bytesFreed: 140000,
                loopIteration: 3,
                gcPauseMs: 18.4,
                gcType: 'mark_sweep_compact',
                callStack: [
                    { functionName: 'solveShortestPaths', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 18, columnNumber: 3 },
                    { functionName: 'cloneAdjacencyMatrix', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 42, columnNumber: 7 },
                ],
            },
            {
                timestampNs: 6000,
                pid: 4102,
                comm: 'node-sandbox',
                probeType: 'kprobe_mmap',
                bytesAllocated: 262144,
                bytesFreed: 0,
                loopIteration: 3,
                callStack: [
                    { functionName: 'solveShortestPaths', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 18, columnNumber: 3 },
                    { functionName: 'appendUnboundedTraceCache', scriptId: '1', url: 'src/solvers/graphRouter.ts', lineNumber: 67, columnNumber: 5 },
                ],
            },
        ],
    };

    return ingestAndAnalyzeMemoryBatch(seededBatch);
}