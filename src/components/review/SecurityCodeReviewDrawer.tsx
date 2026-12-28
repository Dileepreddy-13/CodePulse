'use client';

import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
    CheckCircle2,
    GitPullRequest,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    Wrench,
    X,
} from 'lucide-react';
import VisualExploitPlayer from './VisualExploitPlayer';
import type {
    ApplyPatchPrResult,
    SecurityAuditReport,
    SecurityVulnerabilityFinding,
} from '@/types/securityReview';

interface SecurityCodeReviewDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    matchId: string;
    filePath: string;
    sourceCode: string;
    onCodePatched?: (patchedCode: string) => void;
}

export default function SecurityCodeReviewDrawer({
    isOpen,
    onClose,
    matchId,
    filePath,
    sourceCode,
    onCodePatched,
}: SecurityCodeReviewDrawerProps) {
    const [createdPrMap, setCreatedPrMap] = useState<Record<string, ApplyPatchPrResult>>({});

    const { data: report, isLoading, error } = useQuery<SecurityAuditReport>({
        queryKey: ['security-audit', matchId, filePath, sourceCode],
        enabled: isOpen && sourceCode.trim().length > 0,
        queryFn: async () => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15_000);
            try {
                const res = await fetch('/api/review/security-audit', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ matchId, filePath, sourceCode }),
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error(`Security Audit API failed (${res.status})`);
                return res.json();
            } finally {
                clearTimeout(timer);
            }
        },
    });

    const applyPrMutation = useMutation({
        mutationFn: async (finding: SecurityVulnerabilityFinding) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15_000);
            try {
                const res = await fetch('/api/review/security-audit', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        filePath: finding.filePath,
                        cwe: finding.cwe,
                        title: finding.title,
                        unifiedDiff: finding.patch.unifiedDiff,
                        patchedCode: finding.patch.patchedCode,
                    }),
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error(`PR creation failed (${res.status})`);
                return { findingId: finding.findingId, pr: (await res.json()) as ApplyPatchPrResult, patchedCode: finding.patch.patchedCode };
            } finally {
                clearTimeout(timer);
            }
        },
        onSuccess: ({ findingId, pr, patchedCode }) => {
            setCreatedPrMap((prev) => ({ ...prev, [findingId]: pr }));
            onCodePatched?.(patchedCode);
        },
    });

    if (!isOpen) return null;

    return (
        <aside
            aria-label="Security Code Review Drawer"
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-slate-800 bg-slate-950 text-slate-100 shadow-2xl"
        >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
                <div className="flex items-center gap-2.5">
                    <ShieldAlert className="h-5 w-5 text-rose-400" />
                    <div>
                        <h2 className="text-sm font-semibold text-slate-100">
                            Semgrep + CFG Taint Security Review Drawer
                        </h2>
                        <p className="font-mono text-xs text-slate-400">{filePath}</p>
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

            {/* Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {isLoading && (
                    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 text-center text-xs text-cyan-400">
                        Building Control-Flow Graph (CFG) & running Semgrep taint propagation rules...
                    </div>
                )}

                {error && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-xs text-rose-300">
                        {(error as Error).message}
                    </div>
                )}

                {report && (
                    <>
                        {/* Telemetry Strip */}
                        <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                                <div className="text-slate-400">CFG Basic Blocks</div>
                                <div className="mt-0.5 font-mono text-base font-bold text-cyan-300">
                                    {report.cfgBlocksAnalyzed}
                                </div>
                            </div>
                            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                                <div className="text-slate-400">Semgrep Rules</div>
                                <div className="mt-0.5 font-mono text-base font-bold text-slate-100">
                                    {report.rulesEvaluated}
                                </div>
                            </div>
                            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                                <div className="text-slate-400">Vulnerabilities</div>
                                <div
                                    className={`mt-0.5 font-mono text-base font-bold ${report.findings.length > 0 ? 'text-rose-400' : 'text-emerald-400'
                                        }`}
                                >
                                    {report.findings.length}
                                </div>
                            </div>
                        </div>

                        {report.findings.length === 0 ? (
                            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4 text-xs text-emerald-300">
                                <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
                                <span>
                                    Zero tainted CFG sink paths detected across {report.cfgBlocksAnalyzed} basic
                                    blocks. Ready for battle certification.
                                </span>
                            </div>
                        ) : (
                            <div className="space-y-5">
                                {report.findings.map((finding) => {
                                    const prReceipt = createdPrMap[finding.findingId];

                                    return (
                                        <div
                                            key={finding.findingId}
                                            className="space-y-3.5 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs"
                                        >
                                            {/* Finding Title */}
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <span className="rounded bg-rose-500/20 px-2 py-0.5 font-mono font-bold text-rose-300">
                                                        {finding.cwe}
                                                    </span>
                                                    <span className="font-semibold text-slate-100">{finding.title}</span>
                                                </div>
                                                <span className="font-mono text-[11px] text-slate-400">
                                                    Source L{finding.sourceLine} → Sink L{finding.sinkLine}
                                                </span>
                                            </div>

                                            {/* Interactive Visual Exploit Demonstration */}
                                            <VisualExploitPlayer demo={finding.exploitDemo} cwe={finding.cwe} />

                                            {/* Synthesized Semantics-Preserving Patch */}
                                            <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-slate-950 p-3.5">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                                                        <Wrench className="h-3.5 w-3.5" />
                                                        Synthesized Semantics-Preserving Security Patch
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                                                        <CheckCircle2 className="h-3 w-3" />
                                                        {finding.patch.regressionVerification.testsPassed}/
                                                        {finding.patch.regressionVerification.testsExecuted} Tests Passed (
                                                        {finding.patch.regressionVerification.durationMs}ms)
                                                    </span>
                                                </div>

                                                <p className="text-[11px] text-slate-300">
                                                    {finding.patch.strategySummary}
                                                </p>

                                                <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#05080f] p-2.5 font-mono text-[11px] text-emerald-200">
                                                    {finding.patch.unifiedDiff}
                                                </pre>

                                                {/* One-Click "Apply Security Patch" Pull Request */}
                                                <div className="flex items-center justify-between pt-1">
                                                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                                        <Sparkles className="h-3 w-3 text-cyan-400" /> Zero functional regressions
                                                        verified
                                                    </span>

                                                    {prReceipt ? (
                                                        <a
                                                            href={prReceipt.prUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-950/40 px-3 py-1.5 font-semibold text-cyan-300 hover:bg-cyan-900/50"
                                                        >
                                                            <GitPullRequest className="h-3.5 w-3.5" />
                                                            PR #{prReceipt.prNumber} Opened ({prReceipt.branchName})
                                                        </a>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            disabled={applyPrMutation.isPending}
                                                            onClick={() => applyPrMutation.mutate(finding)}
                                                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                                                        >
                                                            <GitPullRequest className="h-3.5 w-3.5" />
                                                            {applyPrMutation.isPending
                                                                ? 'Opening Security PR...'
                                                                : 'Apply Security Patch'}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
            </div>
        </aside>
    );
}