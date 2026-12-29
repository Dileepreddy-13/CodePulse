'use client';

import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { useQuery } from '@tanstack/react-query';
import {
    AlertTriangle,
    Cpu,
    Flame,
    HardDrive,
    PauseCircle,
    Wrench,
} from 'lucide-react';
import WebGLFlamegraphCanvas from './WebGLFlamegraphCanvas';
import type { MemoryProfilerReport } from '@/types/memoryProfiler';

interface MemoryProfilerDashboardProps {
    runId?: string;
}

export default function MemoryProfilerDashboard({
    runId = 'run_live_904',
}: MemoryProfilerDashboardProps) {
    const [highlightedLine, setHighlightedLine] = useState<number | null>(null);

    const { data: report, isLoading, error } = useQuery<MemoryProfilerReport>({
        queryKey: ['memory-profiler', runId],
        queryFn: async () => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 10_000);
            try {
                const res = await fetch(
                    `/api/profiler/memory?runId=${encodeURIComponent(runId)}`,
                    { signal: controller.signal }
                );
                if (!res.ok) throw new Error(`Memory Profiler API failed (${res.status})`);
                return res.json();
            } finally {
                clearTimeout(timer);
            }
        },
        refetchInterval: 5000,
    });

    const waterfallOption = useMemo(() => {
        const series = report?.waterfallSeries || [];
        return {
            backgroundColor: 'transparent',
            tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
            legend: {
                top: 0,
                textStyle: { color: '#94a3b8', fontSize: 11 },
                data: ['Allocated (KB)', 'Net Heap Delta (KB)', 'Cumulative Heap (KB)', 'GC Pause (ms)'],
            },
            grid: { left: 48, right: 48, top: 36, bottom: 28 },
            xAxis: {
                type: 'category',
                data: series.map((p) => `Iter #${p.iteration}`),
                axisLabel: { color: '#94a3b8', fontSize: 11 },
                axisLine: { lineStyle: { color: '#334155' } },
            },
            yAxis: [
                {
                    type: 'value',
                    name: 'Memory (KB)',
                    nameTextStyle: { color: '#64748b', fontSize: 10 },
                    axisLabel: { color: '#94a3b8', fontSize: 10 },
                    splitLine: { lineStyle: { color: '#1e293b' } },
                },
                {
                    type: 'value',
                    name: 'GC Pause (ms)',
                    nameTextStyle: { color: '#f43f5e', fontSize: 10 },
                    axisLabel: { color: '#f43f5e', fontSize: 10 },
                    splitLine: { show: false },
                },
            ],
            series: [
                {
                    name: 'Allocated (KB)',
                    type: 'bar',
                    data: series.map((p) => Number((p.allocatedBytes / 1024).toFixed(1))),
                    itemStyle: { color: '#38bdf8', borderRadius: [4, 4, 0, 0] },
                },
                {
                    name: 'Net Heap Delta (KB)',
                    type: 'bar',
                    data: series.map((p) => Number((p.netDeltaBytes / 1024).toFixed(1))),
                    itemStyle: { color: '#f59e0b', borderRadius: [4, 4, 0, 0] },
                },
                {
                    name: 'Cumulative Heap (KB)',
                    type: 'line',
                    smooth: true,
                    data: series.map((p) => Number((p.cumulativeHeapBytes / 1024).toFixed(1))),
                    lineStyle: { color: '#e879f9', width: 2.5 },
                    itemStyle: { color: '#e879f9' },
                },
                {
                    name: 'GC Pause (ms)',
                    type: 'scatter',
                    yAxisIndex: 1,
                    symbolSize: (val: number) => (val > 0 ? 14 : 0),
                    data: series.map((p) => p.gcPauseMs),
                    itemStyle: { color: '#f43f5e' },
                },
            ],
        };
    }, [report]);

    if (isLoading || !report) {
        return (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-6 text-xs text-cyan-400">
                Streaming V8 heap sampling profiles & eBPF kernel allocation probes...
            </div>
        );
    }

    if (error) {
        return (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-xs text-rose-300">
                {(error as Error).message}
            </div>
        );
    }

    return (
        <div className="space-y-5 rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100">
            {/* Top Header & KPI Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                    <Cpu className="h-5 w-5 text-cyan-400" />
                    <div>
                        <h2 className="text-sm font-semibold text-slate-100">
                            V8 Heap & eBPF Live Memory Profiler
                        </h2>
                        <p className="text-xs text-slate-400">
                            Run ID: <span className="font-mono text-cyan-300">{report.runId}</span> • WebGL
                            Call-Stack Flamegraph & Per-Iteration Waterfall
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap gap-3 text-xs">
                    <div className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5">
                        <span className="text-slate-400">Peak Heap: </span>
                        <strong className="font-mono text-fuchsia-300">
                            {(report.summary.peakHeapBytes / 1024).toFixed(1)} KB
                        </strong>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5">
                        <span className="text-slate-400">Total Allocated: </span>
                        <strong className="font-mono text-cyan-300">
                            {(report.summary.totalAllocatedBytes / 1024).toFixed(1)} KB
                        </strong>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5">
                        <span className="inline-flex items-center gap-1 text-slate-400">
                            <PauseCircle className="h-3.5 w-3.5 text-rose-400" /> GC Pauses:
                        </span>
                        <strong className="font-mono text-rose-300">
                            {report.summary.totalGcPauseMs} ms
                        </strong>
                    </div>
                </div>
            </div>

            {/* Hardware-Accelerated WebGL Flamegraph */}
            <WebGLFlamegraphCanvas
                rects={report.flamegraphRects}
                onSelectLine={(line) => setHighlightedLine(line)}
            />

            {/* ECharts Memory Waterfall & GC Pause Timeline */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                    <HardDrive className="h-4 w-4" />
                    <span>Memory Allocation Waterfall & GC Pauses per Loop Iteration</span>
                </div>
                <ReactECharts option={waterfallOption} style={{ height: '270px', width: '100%' }} />
            </div>

            {/* Automated Exact Line-Number Bottleneck & Memory Leak Diagnostics */}
            <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                    <Flame className="h-4 w-4" />
                    <span>
                        Automated Line-Level Memory Bottleneck & Leak Detection ({report.bottlenecks.length})
                    </span>
                </div>

                <div className="space-y-2.5">
                    {report.bottlenecks.map((item) => {
                        const isHighlighted = highlightedLine === item.lineNumber;
                        return (
                            <div
                                key={item.id}
                                className={`rounded-xl border p-3.5 text-xs transition-colors ${isHighlighted
                                        ? 'border-amber-400 bg-amber-950/25'
                                        : item.severity === 'critical'
                                            ? 'border-rose-500/50 bg-rose-950/20'
                                            : 'border-slate-800 bg-slate-900/80'
                                    }`}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <AlertTriangle
                                            className={`h-4 w-4 ${item.severity === 'critical' ? 'text-rose-400' : 'text-amber-400'
                                                }`}
                                        />
                                        <span className="font-mono font-semibold text-slate-100">
                                            {item.filePath}:{item.lineNumber}:{item.columnNumber}
                                        </span>
                                        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                                            {item.functionName}()
                                        </span>
                                    </div>

                                    <span
                                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${item.severity === 'critical'
                                                ? 'bg-rose-500/20 text-rose-300'
                                                : 'bg-amber-500/20 text-amber-300'
                                            }`}
                                    >
                                        {item.kind.replace(/_/g, ' ')} • {Math.round(item.confidence * 100)}% conf
                                    </span>
                                </div>

                                <p className="mt-1.5 text-slate-300">{item.summary}</p>

                                <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-2.5 py-1.5 text-[11px] text-emerald-200">
                                    <Wrench className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                    <span>{item.remediation}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}