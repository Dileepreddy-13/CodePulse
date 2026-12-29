'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
    CheckCircle2,
    GitMerge,
    Keyboard,
    Mic,
    MicOff,
    Sparkles,
    Wand2,
} from 'lucide-react';
import { AcousticBeamformerProcessor } from '@/lib/voice/acousticBeamformer';
import type { AcousticTelemetry, VoiceTransformResult } from '@/types/voiceCoding';

const INITIAL_SAMPLE_CODE = `export async function handleAuthRequest(req: Request, rawHeader: string) {
  const traceId = crypto.randomUUID();
  const bearer = rawHeader.replace('Bearer ', '').trim();
  if (!bearer) {
    throw new Error('Missing token');
  }
  const verified = await jwtVerify(bearer, new TextEncoder().encode('secret'));
  const parsed = z.object({ sub: z.string() }).parse(verified.payload);
  return { traceId, userId: parsed.sub };
}
`;

export default function VoiceCodingController() {
    const beamformerRef = useRef<AcousticBeamformerProcessor | null>(null);
    const [micActive, setMicActive] = useState(false);
    const [telemetry, setTelemetry] = useState<AcousticTelemetry>({
        beamformingAngleDeg: 0,
        estimatedSnrDb: 26.4,
        keyboardTransientsSuppressed: 0,
        voiceActivityDetected: false,
        noiseFloorRms: 0.007,
    });

    const [documentText, setDocumentText] = useState(INITIAL_SAMPLE_CODE);
    const [transcript, setTranscript] = useState(
        'extract lines 3 to 8 into an async helper function called validateToken'
    );
    const [lastResult, setLastResult] = useState<VoiceTransformResult | null>(null);

    useEffect(() => {
        if (!micActive) return;
        const interval = setInterval(() => {
            if (beamformerRef.current) {
                setTelemetry(beamformerRef.current.getTelemetry());
            }
        }, 250);
        return () => clearInterval(interval);
    }, [micActive]);

    const toggleMicBeamformer = async () => {
        if (micActive) {
            beamformerRef.current?.stop();
            setMicActive(false);
            return;
        }
        const processor = new AcousticBeamformerProcessor();
        beamformerRef.current = processor;
        await processor.start(0);
        setMicActive(true);
    };

    const voiceMutation = useMutation({
        mutationFn: async () => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15_000);
            try {
                const res = await fetch('/api/voice-code', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        documentText,
                        transcript,
                        clientId: 'voice_abhi_edge',
                        baseRevision: 1,
                        lamportClock: 1,
                    }),
                    signal: controller.signal,
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err.error || `Voice AST API error (${res.status})`);
                }
                return res.json() as Promise<VoiceTransformResult>;
            } finally {
                clearTimeout(timer);
            }
        },
        onSuccess: (data) => {
            setLastResult(data);
            setDocumentText(data.formattedDocument);
        },
    });

    return (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100">
            {/* Top Beamforming & Acoustic Noise Suppression Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                    <Wand2 className="h-5 w-5 text-cyan-400" />
                    <div>
                        <h3 className="text-sm font-semibold text-slate-100">
                            Edge AST-Aware Voice Coding & Yjs CRDT Engine
                        </h3>
                        <p className="text-xs text-slate-400">
                            Delay-and-sum acoustic beamforming + keyboard click suppression + LSP auto-import & Prettier
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                    <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 font-mono text-[11px]">
                        <Keyboard className="h-3.5 w-3.5 text-amber-400" />
                        <span>Clicks Filtered: {telemetry.keyboardTransientsSuppressed}</span>
                        <span className="text-slate-600">|</span>
                        <span className="text-emerald-400">SNR: {telemetry.estimatedSnrDb} dB</span>
                    </div>

                    <button
                        type="button"
                        onClick={toggleMicBeamformer}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${micActive
                                ? 'bg-rose-500 text-white hover:bg-rose-400'
                                : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                            }`}
                    >
                        {micActive ? (
                            <>
                                <MicOff className="h-3.5 w-3.5" /> Stop Beamformer
                            </>
                        ) : (
                            <>
                                <Mic className="h-3.5 w-3.5 text-cyan-400" /> Arm Mic Beamformer
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Verbal Instruction Command Bar */}
            <div className="flex flex-col gap-2 sm:flex-row">
                <input
                    type="text"
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    placeholder='e.g. "extract lines 3 to 8 into an async helper function called validateToken"'
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
                <button
                    type="button"
                    disabled={voiceMutation.isPending || !transcript.trim()}
                    onClick={() => voiceMutation.mutate()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                    <Sparkles className="h-3.5 w-3.5" />
                    {voiceMutation.isPending ? 'Compiling AST...' : 'Execute Voice AST Edit'}
                </button>
            </div>

            {voiceMutation.isError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-300">
                    {(voiceMutation.error as Error).message}
                </div>
            )}

            {/* CRDT & LSP Telemetry Diagnostics */}
            {lastResult && (
                <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                            <CheckCircle2 className="h-4 w-4" />
                            {lastResult.astDiagnostics[0]}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-cyan-300">
                            <GitMerge className="h-3.5 w-3.5" /> Yjs CRDT Op: {lastResult.crdtDelta.opId} (
                            {lastResult.crdtDelta.ops.length} delta ops)
                        </span>
                    </div>

                    {lastResult.resolvedImports.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                            <span className="text-slate-400">LSP Auto-Imports:</span>
                            {lastResult.resolvedImports.map((imp) => (
                                <span
                                    key={imp.symbol}
                                    className="rounded border border-cyan-500/40 bg-slate-900 px-2 py-0.5 font-mono text-cyan-300"
                                >
                                    {imp.symbol} from &apos;{imp.importPath}&apos;
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Live Line-Numbered Collaborative Buffer */}
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#060a12]">
                <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/70 px-3.5 py-2 text-[11px] text-slate-400">
                    <span className="font-mono">authHandler.ts (Prettier Formatted • Yjs Synced)</span>
                    <button
                        type="button"
                        onClick={() => {
                            setDocumentText(INITIAL_SAMPLE_CODE);
                            setLastResult(null);
                        }}
                        className="text-cyan-400 hover:underline"
                    >
                        Reset Buffer
                    </button>
                </div>

                <div className="grid grid-cols-[auto_1fr] font-mono text-xs">
                    <div className="select-none border-r border-slate-800/80 bg-slate-950/80 px-3 py-3 text-right text-slate-600">
                        {documentText.split('\n').map((_, idx) => (
                            <div key={idx}>{idx + 1}</div>
                        ))}
                    </div>
                    <textarea
                        rows={Math.max(12, documentText.split('\n').length)}
                        value={documentText}
                        onChange={(e) => setDocumentText(e.target.value)}
                        spellCheck={false}
                        className="w-full resize-none bg-transparent p-3 text-slate-200 focus:outline-none"
                    />
                </div>
            </div>
        </div>
    );
}