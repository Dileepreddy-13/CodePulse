'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    AlertTriangle,
    Check,
    Copy,
    Eye,
    EyeOff,
    FileCode2,
    GitCommit,
    ShieldAlert,
    X,
} from 'lucide-react';
import CodeEvolutionGraph from './CodeEvolutionGraph';
import type {
    ClassifiedMutation,
    SemanticDiffFileInput,
    SemanticDiffReport,
} from '@/types/semanticDiff';

interface CodeReviewDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    files: SemanticDiffFileInput[];
    pullRequestTitle?: string;
}

const KIND_BADGE_LABELS: Record<ClassifiedMutation['kind'], string> = {
    formatting_only: 'Formatting',
    comment_update: 'Comment Update',
    identifier_rename: 'Identifier Rename',
    api_contract_change: 'API Contract',
    control_flow_alteration: 'Control Flow',
    complexity_modification: 'Algorithmic Complexity',
    symbol_added: 'Symbol Added',
    symbol_removed: 'Symbol Removed',
};

export default function CodeReviewDrawer({
    isOpen,
    onClose,
    files,
    pullRequestTitle = 'Pull Request Semantic Review',
}: CodeReviewDrawerProps) {
    const [hideCosmetic, setHideCosmetic] = useState(true);
    const [copiedCommit, setCopiedCommit] = useState(false);
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) {
                clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    const { data: report, isLoading, error } = useQuery<SemanticDiffReport>({
        queryKey: ['semantic-diff', files],
        enabled: isOpen && files.length > 0,
        queryFn: async () => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15_000);
            try {
                const res = await fetch('/api/semantic-diff', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ files }),
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error(`Semantic Diff API failed (${res.status})`);
                return res.json();
            } finally {
                clearTimeout(timer);
            }
        },
    });

    const visibleMutations = useMemo(() => {
        if (!report) return [];
        return hideCosmetic
            ? report.mutations.filter((m) => m.category === 'semantic')
            : report.mutations;
    }, [report, hideCosmetic]);

    const handleCopyCommit = async () => {
        if (!report) return;
        const text = `${report.commitTitle}\n\n${report.commitBullets.map((b) => `- ${b}`).join('\n')}`;
        await navigator.clipboard.writeText(text);
        setCopiedCommit(true);
        if (copyTimerRef.current) {
            clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => {
            setCopiedCommit(false);
            copyTimerRef.current = null;
        }, 2000);
    };

    if (!isOpen) return null;

    return (
        <aside
            aria-label="Semantic Code Review Drawer"
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-slate-800 bg-slate-950 text-slate-100 shadow-2xl"
        >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
                <div className="flex items-center gap-2.5">
                    <FileCode2 className="h-5 w-5 text-cyan-400" />
                    <div>
                        <h2 className="text-sm font-semibold text-slate-100">{pullRequestTitle}</h2>
                        <p className="text-xs text-slate-400">
                            Tree-Sitter CST Semantic Diff & Runtime Regression Guard
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {isLoading && (
                    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-cyan-400">
                        Parsing Concrete Syntax Trees (CSTs) and computing semantic deltas...
                    </div>
                )}

                {error && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-xs text-rose-300">
                        {(error as Error).message}
                    </div>
                )}

                {report && (
                    <>
                        {/* Summary Metrics Strip */}
                        <div className="grid grid-cols-4 gap-2.5 text-center">
                            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                                <div className="text-[11px] text-slate-400">Semantic</div>
                                <div className="mt-0.5 font-mono text-base font-bold text-cyan-300">
                                    {report.stats.semanticCount}
                                </div>
                            </div>
                            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                                <div className="text-[11px] text-slate-400">Cosmetic</div>
                                <div className="mt-0.5 font-mono text-base font-bold text-slate-300">
                                    {report.stats.cosmeticCount}
                                </div>
                            </div>
                            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                                <div className="text-[11px] text-slate-400">High Risk</div>
                                <div className="mt-0.5 font-mono text-base font-bold text-rose-400">
                                    {report.stats.highRiskCount}
                                </div>
                            </div>
                            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                                <div className="text-[11px] text-slate-400">Files</div>
                                <div className="mt-0.5 font-mono text-base font-bold text-slate-100">
                                    {report.stats.filesAnalyzed}
                                </div>
                            </div>
                        </div>

                        {/* Synthesized Semantic Commit Breakdown */}
                        <section className="space-y-2.5 rounded-xl border border-cyan-500/30 bg-slate-900/80 p-4">
                            <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                                    <GitCommit className="h-4 w-4" /> Synthesized Semantic Commit Breakdown
                                </span>
                                <button
                                    type="button"
                                    onClick={handleCopyCommit}
                                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                                >
                                    {copiedCommit ? (
                                        <>
                                            <Check className="h-3 w-3 text-emerald-400" /> Copied
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="h-3 w-3" /> Copy Commit
                                        </>
                                    )}
                                </button>
                            </div>
                            <div className="rounded bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300">
                                {report.commitTitle}
                            </div>
                            <ul className="space-y-1.5 text-xs text-slate-300">
                                {report.commitBullets.map((bullet, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                                        <span>{bullet}</span>
                                    </li>
                                ))}
                            </ul>
                        </section>

                        {/* Interactive Code Evolution Graph */}
                        <CodeEvolutionGraph
                            nodes={report.evolutionGraph.nodes}
                            edges={report.evolutionGraph.edges}
                        />

                        {/* Classified CST Mutations List */}
                        <section className="space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                    CST Mutation Breakdown ({visibleMutations.length})
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setHideCosmetic((prev) => !prev)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-700"
                                >
                                    {hideCosmetic ? (
                                        <>
                                            <Eye className="h-3.5 w-3.5 text-cyan-400" /> Show Cosmetic Noise (
                                            {report.stats.cosmeticCount})
                                        </>
                                    ) : (
                                        <>
                                            <EyeOff className="h-3.5 w-3.5 text-slate-400" /> Hide Cosmetic Noise
                                        </>
                                    )}
                                </button>
                            </div>

                            <div className="space-y-2.5">
                                {visibleMutations.map((mutation) => (
                                    <div
                                        key={mutation.id}
                                        className={`rounded-xl border p-3.5 text-xs ${mutation.severity === 'high'
                                                ? 'border-rose-500/50 bg-rose-950/20'
                                                : mutation.category === 'semantic'
                                                    ? 'border-slate-800 bg-slate-900/80'
                                                    : 'border-slate-800/60 bg-slate-900/30 opacity-80'
                                            }`}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono font-semibold text-slate-100">
                                                    {mutation.symbolName}
                                                </span>
                                                <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-cyan-300">
                                                    {KIND_BADGE_LABELS[mutation.kind]}
                                                </span>
                                            </div>
                                            <span
                                                className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${mutation.severity === 'high'
                                                        ? 'bg-rose-500/20 text-rose-300'
                                                        : mutation.severity === 'medium'
                                                            ? 'bg-amber-500/20 text-amber-300'
                                                            : 'bg-slate-800 text-slate-400'
                                                    }`}
                                            >
                                                {mutation.category === 'cosmetic'
                                                    ? 'Cosmetic'
                                                    : `${mutation.severity} risk`}
                                            </span>
                                        </div>

                                        <p className="mt-1.5 text-slate-300">{mutation.explanation}</p>

                                        {mutation.regressionWarnings.length > 0 && (
                                            <div className="mt-2 space-y-1 rounded-lg border border-rose-500/30 bg-rose-950/40 p-2 text-[11px] text-rose-200">
                                                {mutation.regressionWarnings.map((warn, idx) => (
                                                    <div key={idx} className="flex items-center gap-1.5">
                                                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                                                        <span>{warn}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </section>
                    </>
                )}
            </div>
        </aside>
    );
}