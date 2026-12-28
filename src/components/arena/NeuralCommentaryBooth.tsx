'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
    Activity,
    Flame,
    Mic,
    Radio,
    Sparkles,
    Volume2,
    VolumeX,
    Zap,
} from 'lucide-react';
import { NeuralWebAudioEngine } from '@/lib/audio/neuralWebAudioEngine';
import type {
    BattleTelemetryEvent,
    CommentaryStreamChunk,
    CommentatorPersona,
} from '@/types/neuralCommentary';

interface NeuralCommentaryBoothProps {
    matchId: string;
    socketUrl?: string;
}

export default function NeuralCommentaryBooth({
    matchId,
    socketUrl,
}: NeuralCommentaryBoothProps) {
    const audioEngineRef = useRef<NeuralWebAudioEngine | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const [personaMode, setPersonaMode] = useState<'auto' | CommentatorPersona>('auto');
    const [muted, setMuted] = useState(false);
    const [activeChunk, setActiveChunk] = useState<CommentaryStreamChunk | null>(null);
    const [history, setHistory] = useState<CommentaryStreamChunk[]>([]);
    const [winProbA, setWinProbA] = useState(0.5);

    useEffect(() => {
        const engine = new NeuralWebAudioEngine();
        audioEngineRef.current = engine;
        return () => {
            engine.dispose();
        };
    }, []);

    const toggleMute = () => {
        const next = !muted;
        setMuted(next);
        audioEngineRef.current?.init();
        audioEngineRef.current?.setMuted(next);
    };

    /**
     * Stream battle telemetry event to `/api/commentary/stream` and pipe sub-250ms
     * NDJSON chunks directly into the WebAudio synthesizer & subtitle HUD.
     */
    const dispatchTelemetryEvent = useCallback(
        async (event: BattleTelemetryEvent) => {
            audioEngineRef.current?.init();
            if (typeof event.payload.winProbA === 'number') {
                setWinProbA(event.payload.winProbA);
            }

            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15_000);
            try {
                const response = await fetch('/api/commentary/stream', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        event,
                        preferredPersona: personaMode === 'auto' ? undefined : personaMode,
                    }),
                    signal: controller.signal,
                });
                clearTimeout(timer);

                if (!response.ok || !response.body) return;

                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    buffer += decoder.decode(value, { stream: true });

                    const lines = buffer.split('\n');
                    buffer = lines.pop() || '';

                    for (const line of lines) {
                        if (!line.trim()) continue;
                        let chunk: CommentaryStreamChunk;
                        try {
                            const parsed: unknown = JSON.parse(line);
                            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                                continue;
                            }
                            chunk = parsed as CommentaryStreamChunk;
                        } catch {
                            continue;
                        }
                        setActiveChunk(chunk);
                        audioEngineRef.current?.speakChunk(chunk);

                        if (chunk.isFinal) {
                            setHistory((prev) => [chunk, ...prev].slice(0, 8));
                        }
                    }
                }
            } catch {
                clearTimeout(timer);
            }
        },
        [personaMode]
    );

    // Subscribe to real-time Socket.IO battle telemetry channel when configured
    useEffect(() => {
        if (!socketUrl) return;
        const socket: Socket = io(socketUrl, { transports: ['websocket'] });
        socket.emit('join_match', { matchId });
        socket.on('battle_telemetry', (event: BattleTelemetryEvent) => {
            void dispatchTelemetryEvent(event);
        });
        return () => {
            socket.disconnect();
        };
    }, [socketUrl, matchId, dispatchTelemetryEvent]);

    // Real-time WebAudio speech + audience cheer waveform renderer
    useEffect(() => {
        let rafId: number;
        const renderWaveform = () => {
            rafId = requestAnimationFrame(renderWaveform);
            const canvas = canvasRef.current;
            const engine = audioEngineRef.current;
            if (!canvas || !engine) return;

            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            const samples = engine.getWaveformSamples();
            const { width, height } = canvas;
            ctx.clearRect(0, 0, width, height);

            ctx.lineWidth = 2;
            ctx.strokeStyle =
                activeChunk?.audioCue.momentumTier === 'overdrive'
                    ? '#f43f5e'
                    : activeChunk?.persona === 'hype_caster'
                        ? '#f59e0b'
                        : '#22d3ee';

            ctx.beginPath();
            const sliceWidth = width / samples.length;
            let x = 0;

            for (let i = 0; i < samples.length; i++) {
                const v = samples[i] / 128.0;
                const y = (v * height) / 2;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
                x += sliceWidth;
            }
            ctx.lineTo(width, height / 2);
            ctx.stroke();
        };

        renderWaveform();
        return () => cancelAnimationFrame(rafId);
    }, [activeChunk]);

    const simulateEvent = (type: BattleTelemetryEvent['eventType']) => {
        const sampleEvents: Record<BattleTelemetryEvent['eventType'], BattleTelemetryEvent> = {
            ast_mutation_diff: {
                matchId,
                timestamp: Date.now(),
                competitorId: 'A',
                competitorHandle: 'abhi_dev',
                eventType: 'ast_mutation_diff',
                payload: {
                    symbolName: 'shortestPathSolver',
                    mutationSummary: 'Replaced nested O(N^2) scan with binary min-heap priority queue',
                    complexityDelta: -1,
                },
            },
            unit_test_result: {
                matchId,
                timestamp: Date.now(),
                competitorId: 'A',
                competitorHandle: 'abhi_dev',
                eventType: 'unit_test_result',
                payload: {
                    passedCount: 18,
                    totalCount: 18,
                },
            },
            typing_cadence_surge: {
                matchId,
                timestamp: Date.now(),
                competitorId: 'B',
                competitorHandle: 'rival_x',
                eventType: 'typing_cadence_surge',
                payload: {
                    wpm: 142,
                    baselineWpm: 76,
                },
            },
            elo_probability_swing: {
                matchId,
                timestamp: Date.now(),
                competitorId: 'A',
                competitorHandle: 'abhi_dev',
                eventType: 'elo_probability_swing',
                payload: {
                    previousWinProbA: 0.44,
                    winProbA: 0.78,
                },
            },
        };
        void dispatchTelemetryEvent(sampleEvents[type]);
    };

    return (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100">
            {/* Top Broadcast Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
                <div className="flex items-center gap-2.5">
                    <Radio className="h-5 w-5 animate-pulse text-rose-500" />
                    <div>
                        <h3 className="text-sm font-semibold text-slate-100">
                            Neural Esports Commentary Booth
                        </h3>
                        <p className="text-xs text-slate-400">
                            Sub-250ms LLM prosody stream • Adaptive momentum stems & crowd cheer
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <select
                        aria-label="Commentator Persona"
                        value={personaMode}
                        onChange={(e) => setPersonaMode(e.target.value as 'auto' | CommentatorPersona)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
                    >
                        <option value="auto">Auto Dual-Caster</option>
                        <option value="hype_caster">NOVA (Hype Caster)</option>
                        <option value="technical_analyst">KAI (Technical Analyst)</option>
                    </select>

                    <button
                        type="button"
                        onClick={toggleMute}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                    >
                        {muted ? (
                            <>
                                <VolumeX className="h-3.5 w-3.5 text-rose-400" /> Muted
                            </>
                        ) : (
                            <>
                                <Volume2 className="h-3.5 w-3.5 text-emerald-400" /> Audio Live
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* ELO Win Probability Momentum Bar */}
            <div className="space-y-1 text-xs">
                <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-cyan-400">Competitor A: {Math.round(winProbA * 100)}%</span>
                    <span className="text-slate-400">ELO Win Probability</span>
                    <span className="text-amber-400">
                        Competitor B: {Math.round((1 - winProbA) * 100)}%
                    </span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                        className="bg-cyan-400 transition-all duration-500"
                        style={{ width: `${Math.round(winProbA * 100)}%` }}
                    />
                    <div
                        className="bg-amber-400 transition-all duration-500"
                        style={{ width: `${Math.round((1 - winProbA) * 100)}%` }}
                    />
                </div>
            </div>

            {/* Live Speech & Audience Cheer Waveform */}
            <div className="rounded-xl border border-slate-800/90 bg-[#060a12] p-3.5">
                <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1.5 font-mono text-cyan-300">
                        <Mic className="h-3.5 w-3.5" />
                        {activeChunk ? activeChunk.speakerName : 'Awaiting Live Telemetry...'}
                    </span>
                    {activeChunk && (
                        <span className="font-mono text-emerald-400">
                            Stream Latency: {activeChunk.latencyMs}ms • Emotion: {activeChunk.emotion}
                        </span>
                    )}
                </div>

                <canvas
                    ref={canvasRef}
                    width={640}
                    height={56}
                    className="h-14 w-full rounded bg-slate-950/90"
                />

                <p className="mt-2.5 min-h-[2.5rem] text-sm font-medium text-slate-100">
                    {activeChunk?.fullText ||
                        'Trigger a telemetry event or connect a live match WebSocket to start neural broadcast.'}
                </p>
            </div>

            {/* Interactive Telemetry Triggers for Live Demo / Testing */}
            <div className="flex flex-wrap gap-2 text-xs">
                <button
                    type="button"
                    onClick={() => simulateEvent('ast_mutation_diff')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/30 px-2.5 py-1.5 text-cyan-300 hover:bg-cyan-900/40"
                >
                    <Sparkles className="h-3.5 w-3.5" /> AST Optimization
                </button>
                <button
                    type="button"
                    onClick={() => simulateEvent('unit_test_result')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1.5 text-emerald-300 hover:bg-emerald-900/40"
                >
                    <Activity className="h-3.5 w-3.5" /> 18/18 Tests Passed
                </button>
                <button
                    type="button"
                    onClick={() => simulateEvent('typing_cadence_surge')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/30 px-2.5 py-1.5 text-amber-300 hover:bg-amber-900/40"
                >
                    <Zap className="h-3.5 w-3.5" /> 142 WPM Surge
                </button>
                <button
                    type="button"
                    onClick={() => simulateEvent('elo_probability_swing')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 px-2.5 py-1.5 text-rose-300 hover:bg-rose-900/40"
                >
                    <Flame className="h-3.5 w-3.5" /> +34% ELO Swing
                </button>
            </div>

            {/* Recent Commentary Feed */}
            {history.length > 0 && (
                <div className="space-y-1.5 border-t border-slate-800 pt-3 text-xs">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Broadcast Log
                    </div>
                    {history.map((item, idx) => (
                        <div
                            key={`${item.matchId}-${item.sequence}-${idx}`}
                            className="flex items-start justify-between gap-2 rounded bg-slate-900/60 px-2.5 py-1.5 text-slate-300"
                        >
                            <span>
                                <strong className="text-cyan-300">{item.speakerName.split(' ')[0]}:</strong>{' '}
                                {item.fullText}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-slate-500">
                                {item.latencyMs}ms
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}