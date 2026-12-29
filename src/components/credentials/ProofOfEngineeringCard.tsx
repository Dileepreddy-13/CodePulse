'use client';

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    CheckCircle2,
    EyeOff,
    GitCommit,
    GitMerge,
    GitPullRequest,
    Link2,
    ShieldCheck,
    TreePine,
} from 'lucide-react';
import type {
    FederatedPlatform,
    ProofOfEngineeringDigest,
} from '@/types/federatedProof';

interface ProofOfEngineeringCardProps {
    developerId?: string;
    developerHandle?: string;
}

export default function ProofOfEngineeringCard({
    developerId = 'dev_abhi_01',
    developerHandle = 'code-with-abhi',
}: ProofOfEngineeringCardProps) {
    const queryClient = useQueryClient();
    const [verificationBadge, setVerificationBadge] = useState<string | null>(null);

    const { data: digest, isLoading } = useQuery<ProofOfEngineeringDigest>({
        queryKey: ['poea-digest', developerId],
        queryFn: async () => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 10_000);
            try {
                const res = await fetch(
                    `/api/federated/proof?developerId=${encodeURIComponent(developerId)}&handle=${encodeURIComponent(developerHandle)}`,
                    { signal: controller.signal }
                );
                if (!res.ok) throw new Error(`PoEA API failed (${res.status})`);
                return res.json();
            } finally {
                clearTimeout(timer);
            }
        },
    });

    const ingestMutation = useMutation({
        mutationFn: async (params: {
            platform: FederatedPlatform;
            eventType: 'commit_push' | 'pr_review' | 'pr_merged';
        }) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 10_000);
            try {
                const res = await fetch('/api/federated/proof', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'simulate_signed_event',
                        developerId,
                        developerHandle,
                        platform: params.platform,
                        eventType: params.eventType,
                    }),
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error(`Ingestion failed (${res.status})`);
                return res.json() as Promise<{ digest: ProofOfEngineeringDigest }>;
            } finally {
                clearTimeout(timer);
            }
        },
        onSuccess: (data) => {
            queryClient.setQueryData(['poea-digest', developerId], data.digest);
            setVerificationBadge(null);
        },
    });

    const verifyMutation = useMutation({
        mutationFn: async (currentDigest: ProofOfEngineeringDigest) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 10_000);
            try {
                const res = await fetch('/api/federated/proof', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'verify_digest',
                        digest: currentDigest,
                    }),
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error(`Verification failed (${res.status})`);
                return res.json() as Promise<{
                    verified: boolean;
                    validSignature: boolean;
                    validLedgerBlock: boolean;
                    validMerkleInclusion: boolean;
                }>;
            } finally {
                clearTimeout(timer);
            }
        },
        onSuccess: (res) => {
            setVerificationBadge(
                res.verified
                    ? 'Cryptographic Signature, Merkle Audit Path & Public Ledger Block Verified'
                    : 'Verification Failed: Digest Tampered'
            );
        },
    });

    if (isLoading || !digest) {
        return (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-6 text-xs text-cyan-400">
                Computing Merkle state root & ledger attestation...
            </div>
        );
    }

    const qrPayload = JSON.stringify({
        id: digest.digestId,
        dev: digest.developerHandle,
        root: digest.merkleRoot.slice(0, 24),
        block: digest.ledgerAnchor.blockHeight,
        sig: digest.cryptographicSignature.slice(0, 24),
    });

    return (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-emerald-400" />
                    <div>
                        <h3 className="text-sm font-semibold text-slate-100">
                            Proof of Engineering Activity (PoEA) — Federated Merkle Credential
                        </h3>
                        <p className="flex items-center gap-1.5 text-xs text-slate-400">
                            <EyeOff className="h-3.5 w-3.5 text-cyan-400" />
                            Zero-IP Attestation: Private source code & repo names stripped prior to Merkle hashing
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    disabled={verifyMutation.isPending}
                    onClick={() => verifyMutation.mutate(digest)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {verifyMutation.isPending ? 'Verifying...' : 'Verify Ledger Proof'}
                </button>
            </div>

            {verificationBadge && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs font-medium text-emerald-300">
                    {verificationBadge}
                </div>
            )}

            {/* Credential Body + QR Code */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto]">
                <div className="space-y-3">
                    {/* Verified Cross-Platform Counters */}
                    <div className="grid grid-cols-3 gap-2.5 text-center">
                        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                                <GitCommit className="h-3.5 w-3.5 text-cyan-400" /> Commits
                            </div>
                            <div className="mt-1 font-mono text-lg font-bold text-slate-100">
                                {digest.aggregatedStats.totalCommits}
                            </div>
                        </div>
                        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                                <GitPullRequest className="h-3.5 w-3.5 text-amber-400" /> PR Reviews
                            </div>
                            <div className="mt-1 font-mono text-lg font-bold text-slate-100">
                                {digest.aggregatedStats.totalPrReviews}
                            </div>
                        </div>
                        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                                <GitMerge className="h-3.5 w-3.5 text-fuchsia-400" /> Merged PRs
                            </div>
                            <div className="mt-1 font-mono text-lg font-bold text-slate-100">
                                {digest.aggregatedStats.totalMergedPrs}
                            </div>
                        </div>
                    </div>

                    {/* Merkle Root & Ledger Anchor Details */}
                    <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/80 p-3 font-mono text-[11px]">
                        <div className="flex items-center justify-between text-slate-400">
                            <span className="inline-flex items-center gap-1 text-cyan-300">
                                <TreePine className="h-3.5 w-3.5" /> Merkle State Root ({digest.leafCount} leaves)
                            </span>
                            <span>Network: {digest.ledgerAnchor.ledgerNetwork}</span>
                        </div>
                        <div className="truncate text-slate-200">{digest.merkleRoot}</div>

                        <div className="flex items-center justify-between pt-1 text-slate-400">
                            <span className="inline-flex items-center gap-1 text-fuchsia-300">
                                <Link2 className="h-3.5 w-3.5" /> Ledger Block #{digest.ledgerAnchor.blockHeight}
                            </span>
                            <span>HMAC Sig: {digest.cryptographicSignature.slice(0, 16)}...</span>
                        </div>
                        <div className="truncate text-slate-300">{digest.ledgerAnchor.txHash}</div>
                    </div>
                </div>

                {/* Shareable QR Verification Badge */}
                <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-white p-3.5 text-slate-950">
                    <QRCodeSVG value={qrPayload} size={118} level="M" />
                    <span className="mt-2 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-800">
                        {digest.digestId}
                    </span>
                </div>
            </div>

            {/* Signed OAuth Webhook Ingestion Triggers */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3 text-xs">
                <span className="text-slate-400">Ingest Signed Webhook:</span>
                <button
                    type="button"
                    disabled={ingestMutation.isPending}
                    onClick={() => ingestMutation.mutate({ platform: 'github', eventType: 'commit_push' })}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200 hover:border-cyan-500/50"
                >
                    + GitHub Commit Push
                </button>
                <button
                    type="button"
                    disabled={ingestMutation.isPending}
                    onClick={() => ingestMutation.mutate({ platform: 'gitlab', eventType: 'pr_review' })}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200 hover:border-amber-500/50"
                >
                    + GitLab PR Review
                </button>
                <button
                    type="button"
                    disabled={ingestMutation.isPending}
                    onClick={() => ingestMutation.mutate({ platform: 'bitbucket', eventType: 'pr_merged' })}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200 hover:border-fuchsia-500/50"
                >
                    + Bitbucket PR Merged
                </button>
            </div>
        </div>
    );
}