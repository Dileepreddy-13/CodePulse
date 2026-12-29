'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
    CheckCircle2,
    Cpu,
    EyeOff,
    Fingerprint,
    Lock,
    ScanSearch,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react';
import type {
    EphemeralWasmBundle,
    HomomorphicVerificationProof,
    LeakForensicReport,
} from '@/types/zeroLeakage';

interface ZeroLeakageChallengeRunnerProps {
    candidateId: string;
    sessionId: string;
    challengeId: string;
    starterCode: string;
}

export default function ZeroLeakageChallengeRunner({
    candidateId,
    sessionId,
    challengeId,
    starterCode,
}: ZeroLeakageChallengeRunnerProps) {
    const [bundle, setBundle] = useState<EphemeralWasmBundle | null>(null);
    const [proof, setProof] = useState<HomomorphicVerificationProof | null>(null);
    const [leakInput, setLeakInput] = useState('');
    const [forensicReport, setForensicReport] = useState<LeakForensicReport | null>(null);

    const compileMutation = useMutation({
        mutationFn: async () => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15_000);
            try {
                const res = await fetch('/api/challenges/compile', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        candidateId,
                        sessionId,
                        challengeId,
                        starterCode,
                    }),
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error(`Compilation failed (${res.status})`);
                return res.json() as Promise<{ bundle: EphemeralWasmBundle }>;
            } finally {
                clearTimeout(timer);
            }
        },
        onSuccess: (data) => {
            setBundle(data.bundle);
            setProof(null);
            setLeakInput(data.bundle.watermarkedStarterCode);
        },
    });

    const verifyMutation = useMutation({
        mutationFn: async (bundleId: string) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15_000);
            try {
                const res = await fetch('/api/challenges/compile', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'verify', bundleId }),
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error(`Homomorphic verification failed (${res.status})`);
                return res.json() as Promise<HomomorphicVerificationProof>;
            } finally {
                clearTimeout(timer);
            }
        },
        onSuccess: (data) => setProof(data),
    });

    const traceMutation = useMutation({
        mutationFn: async (leakedSnippet: string) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15_000);
            try {
                const res = await fetch('/api/challenges/compile', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'trace_leak', leakedSnippet }),
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error(`Forensic trace failed (${res.status})`);
                return res.json() as Promise<LeakForensicReport>;
            } finally {
                clearTimeout(timer);
            }
        },
        onSuccess: (data) => setForensicReport(data),
    });

    return (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                    <Lock className="h-5 w-5 text-cyan-400" />
                    <div>
                        <h3 className="text-sm font-semibold text-slate-100">
                            Zero-Leakage WASM Challenge Compiler & Homomorphic Executor
                        </h3>
                        <p className="text-xs text-slate-400">
                            Control-flow flattened WebAssembly + encrypted assertion commitments + AST stego watermark
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={compileMutation.isPending}
                        onClick={() => compileMutation.mutate()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                    >
                        <Cpu className="h-3.5 w-3.5" />
                        {compileMutation.isPending ? 'Flattening WASM...' : 'Compile Ephemeral Bundle'}
                    </button>

                    {bundle && (
                        <button
                            type="button"
                            disabled={verifyMutation.isPending}
                            onClick={() => verifyMutation.mutate(bundle.bundleId)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-950/40 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/50 disabled:opacity-50"
                        >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {verifyMutation.isPending ? 'Verifying Proof...' : 'Execute Homomorphic Proof'}
                        </button>
                    )}
                </div>
            </div>

            {/* Ephemeral Bundle Telemetry */}
            {bundle && (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                    <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                        <div className="flex items-center gap-1.5 text-slate-400">
                            <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                            <span>Control-Flow Flattened WASM</span>
                        </div>
                        <div className="mt-1 font-mono text-slate-100">
                            {bundle.dispatcherStateCount} Opaque Dispatcher States
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                            {bundle.wasmBinaryBase64.slice(0, 32)}...
                        </div>
                    </div>

                    <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                        <div className="flex items-center gap-1.5 text-slate-400">
                            <EyeOff className="h-3.5 w-3.5 text-amber-400" />
                            <span>Encrypted Assertion Boundary</span>
                        </div>
                        <div className="mt-1 font-mono text-slate-100">
                            {bundle.encryptedCommitments.length} Masked Commitments
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-amber-300/80">
                            Zero plaintext assertions in RAM
                        </div>
                    </div>

                    <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                        <div className="flex items-center gap-1.5 text-slate-400">
                            <Fingerprint className="h-3.5 w-3.5 text-fuchsia-400" />
                            <span>AST Cryptographic Watermark</span>
                        </div>
                        <div className="mt-1 font-mono text-fuchsia-300">
                            HMAC: {bundle.watermarkSignature}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                            Dual-layer ZWJ + AST literal parity
                        </div>
                    </div>
                </div>
            )}

            {/* Homomorphic Proof Result */}
            {proof && (
                <div
                    className={`rounded-xl border p-4 text-xs ${proof.verified
                            ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
                            : 'border-rose-500/40 bg-rose-950/20 text-rose-200'
                        }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 font-semibold">
                            <CheckCircle2 className="h-4 w-4" />
                            Homomorphic Boundary Proof: {proof.passedVectors}/{proof.totalVectors} Verified (
                            {proof.elapsedMs}ms)
                        </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 font-mono text-[11px]">
                        {proof.executionProofHashes.map((hash) => (
                            <span
                                key={hash}
                                className="rounded border border-slate-700 bg-slate-950/80 px-2 py-0.5 text-cyan-300"
                            >
                                {hash}
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* Leak Forensic Attribution Scanner */}
            <div className="space-y-2.5 border-t border-slate-800 pt-4 text-xs">
                <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-fuchsia-300">
                        <ScanSearch className="h-4 w-4" /> AST Steganographic Leak Forensic Tracer
                    </span>
                    <button
                        type="button"
                        disabled={!leakInput.trim() || traceMutation.isPending}
                        onClick={() => traceMutation.mutate(leakInput)}
                        className="rounded-lg border border-fuchsia-500/50 bg-fuchsia-950/40 px-3 py-1 text-fuchsia-200 hover:bg-fuchsia-900/50 disabled:opacity-50"
                    >
                        Trace Source Snippet
                    </button>
                </div>

                <textarea
                    rows={4}
                    value={leakInput}
                    onChange={(e) => setLeakInput(e.target.value)}
                    placeholder="Paste copied or OCR-transcribed challenge source snippet to verify embedded candidate watermark..."
                    className="w-full rounded-lg border border-slate-800 bg-slate-900/90 p-2.5 font-mono text-[11px] text-slate-200 focus:border-fuchsia-500 focus:outline-none"
                />

                {forensicReport && (
                    <div
                        className={`rounded-lg border p-3 ${forensicReport.traced
                                ? 'border-fuchsia-500/50 bg-fuchsia-950/30 text-fuchsia-100'
                                : 'border-slate-800 bg-slate-900/60 text-slate-400'
                            }`}
                    >
                        {forensicReport.traced && forensicReport.identity ? (
                            <div className="space-y-1">
                                <div className="flex items-center gap-1.5 font-semibold text-fuchsia-300">
                                    <ShieldAlert className="h-4 w-4" />
                                    Watermark Verified ({forensicReport.extractionMethod} •{' '}
                                    {Math.round(forensicReport.confidence * 100)}% confidence)
                                </div>
                                <div className="font-mono text-[11px]">
                                    Candidate: <strong>{forensicReport.identity.candidateId}</strong> | Session:{' '}
                                    <strong>{forensicReport.identity.sessionId}</strong> | Challenge:{' '}
                                    <strong>{forensicReport.identity.challengeId}</strong>
                                </div>
                            </div>
                        ) : (
                            <span>No valid cryptographic AST watermark detected in snippet.</span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}