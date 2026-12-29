'use client';

import React from 'react';
import { useMutation } from '@tanstack/react-query';
import {
    AlertOctagon,
    Bug,
    CheckCircle2,
    Cpu,
    Flame,
    Play,
    ShieldCheck,
    Timer,
} from 'lucide-react';
import type {
    DifferentialFuzzReport,
    DifferentialFuzzRequest,
} from '@/types/differentialFuzzing';

interface DifferentialFuzzingPanelProps {
    matchPayload: DifferentialFuzzRequest;
    onCertified?: (report: DifferentialFuzzReport) => void;
}

export default function DifferentialFuzzingPanel({
    matchPayload,
    onCertified,
}: DifferentialFuzzingPanelProps) {
    const fuzzMutation = useMutation<DifferentialFuzzReport, Error, DifferentialFuzzRequest>({
        mutationFn: async (payload) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15_000);
            try {
                const res = await fetch('/api/fuzzing', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                    signal: controller.signal,
                });
                if (!res.ok) {
                    const errBody = await res.json().catch(() => ({}));
                    throw new Error(errBody.error || `Fuzzing API failed (${res.status})`);
                }
                return res.json();
            } finally {
                clearTimeout(timer);
            }
        },
        onSuccess: (report) => {
            onCertified?.(report);
        },
    });

    const report = fuzzMutation.data;

    return (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100">
            {/* Header & Trigger */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                    <Flame className="h-5 w-5 text-amber-400" />
                    <div>
                        <h3 className="text-sm font-semibold text-slate-100">
                            On-the-Fly Differential Fuzzing & Oracle Certifier
                        </h3>
                        <p className="text-xs text-slate-400">
                            Symbolic AST constraint extraction + adversarial boundary mutation engine
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    disabled={fuzzMutation.isPending}
                    onClick={() => fuzzMutation.mutate(matchPayload)}
                    className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                    <Play className="h-3.5 w-3.5" />
                    {fuzzMutation.isPending ? 'Synthesizing Adversarial Vectors...' : 'Certify Match'}
                </button>
            </div>

            {fuzzMutation.isError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-300">
                    {fuzzMutation.error.message}
                </div>
            )}

            {report && (
                <div className="space-y-4">
                    {/* Certification Verdict Banner */}
                    <div
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${report.certified
                                ? 'border-emerald-500/40 bg-emerald-950/20'
                                : 'border-rose-500/40 bg-rose-950/20'
                            }`}
                    >
                        <div className="flex items-center gap-2.5">
                            {report.certified ? (
                                <ShieldCheck className="h-6 w-6 text-emerald-400" />
                            ) : (
                                <AlertOctagon className="h-6 w-6 text-rose-400" />
                            )}
                            <div>
                                <div className="text-sm font-bold">
                                    {report.certified
                                        ? `Match Certified — Winner: ${report.winner}`
                                        : 'Match Blocked — Both Competitors Failed Adversarial Certification'}
                                </div>
                                <div className="text-xs text-slate-400">
                                    Executed {report.totalVectorsExecuted} vectors ({report.symbolicConstraintsExtracted}{' '}
                                    symbolic AST constraints extracted)
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Competitor A vs Competitor B Telemetry Cards */}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {(
                            [
                                { label: 'Competitor A', summary: report.competitorASummary },
                                { label: 'Competitor B', summary: report.competitorBSummary },
                            ] as const
                        ).map(({ label, summary }) => (
                            <div
                                key={label}
                                className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs"
                            >
                                <div className="flex items-center justify-between font-semibold">
                                    <span className="text-cyan-300">{label}</span>
                                    <span
                                        className={
                                            summary.failed === 0 ? 'text-emerald-400' : 'text-rose-400'
                                        }
                                    >
                                        {summary.passed}/{report.totalVectorsExecuted} Passed
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2 pt-1 text-slate-300">
                                    <div className="flex items-center gap-1.5">
                                        <Timer className="h-3.5 w-3.5 text-slate-400" />
                                        <span>Mean: {summary.avgDurationMs} ms</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Cpu className="h-3.5 w-3.5 text-slate-400" />
                                        <span>
                                            Peak Heap: {(summary.maxHeapDeltaBytes / (1024 * 1024)).toFixed(2)} MB
                                        </span>
                                    </div>
                                </div>

                                {summary.disqualificationReasons.length > 0 && (
                                    <ul className="space-y-1 pt-1 text-[11px] text-rose-300">
                                        {summary.disqualificationReasons.map((reason, idx) => (
                                            <li key={idx}>• {reason}</li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Exposed Counterexamples */}
                    {report.counterexamples.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                                <Bug className="h-4 w-4" />
                                <span>Adversarial Counterexamples ({report.counterexamples.length})</span>
                            </div>

                            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                                {report.counterexamples.map((ce) => (
                                    <div
                                        key={ce.vectorId}
                                        className="rounded-lg border border-rose-500/30 bg-slate-900/90 p-3 text-xs"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-mono font-semibold text-amber-300">
                                                [{ce.category}] {ce.vectorId}
                                            </span>
                                            <span className="text-[11px] text-slate-400">
                                                Oracle: {ce.oracle.durationMs}ms
                                            </span>
                                        </div>
                                        <p className="mt-1 text-slate-300">{ce.description}</p>
                                        <div className="mt-2 space-y-1">
                                            {ce.anomalies.map((anom, i) => (
                                                <div key={i} className="text-[11px] text-rose-300">
                                                    <strong>Competitor {anom.competitor}</strong> ({anom.type}):{' '}
                                                    {anom.details}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {report.counterexamples.length === 0 && (
                        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-300">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>
                                Zero differential divergence across symbolic, Unicode, recursion, and circular
                                reference stress vectors.
                            </span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}