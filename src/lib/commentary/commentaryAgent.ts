import type {
    BattleTelemetryEvent,
    CommentaryStreamChunk,
    CommentatorPersona,
    EmotionTone,
    MomentumTier,
    SoundEffectCue,
} from '@/types/neuralCommentary';

export interface EvaluatedMomentum {
    persona: CommentatorPersona;
    speakerName: string;
    emotion: EmotionTone;
    momentumTier: MomentumTier;
    sfx: SoundEffectCue;
    crowdCheerIntensity: number;
    prosody: {
        pitchRate: number;
        speakingRate: number;
        gain: number;
    };
    headlinePrompt: string;
}

/**
 * Evaluate incoming battle telemetry to route between the Technical Analyst
 * and High-Energy Hype Caster while computing emotional prosody and audio cues.
 */
export function evaluateTelemetryMomentum(
    event: BattleTelemetryEvent,
    preferredPersona?: CommentatorPersona
): EvaluatedMomentum {
    const { eventType, payload, competitorHandle } = event;

    let persona: CommentatorPersona = preferredPersona || 'technical_analyst';
    let emotion: EmotionTone = 'analytical';
    let momentumTier: MomentumTier = 'calm';
    let sfx: SoundEffectCue = 'none';
    let crowdCheerIntensity = 0.15;
    let headlinePrompt = '';

    if (eventType === 'elo_probability_swing') {
        const prev = payload.previousWinProbA ?? 0.5;
        const curr = payload.winProbA ?? 0.5;
        const deltaPct = Math.round((curr - prev) * 100);
        const absSwing = Math.abs(deltaPct);

        persona = preferredPersona || 'hype_caster';
        sfx = 'elo_swing_whoosh';

        if (absSwing >= 20) {
            emotion = 'climax';
            momentumTier = 'overdrive';
            crowdCheerIntensity = 0.95;
            headlinePrompt = `Massive ${absSwing}% ELO win-probability swing toward ${deltaPct >= 0 ? 'Competitor A' : 'Competitor B'}! Win odds now ${Math.round(curr * 100)}% vs ${Math.round((1 - curr) * 100)}%!`;
        } else {
            emotion = 'excited';
            momentumTier = 'intense';
            crowdCheerIntensity = 0.65;
            headlinePrompt = `Momentum shifts by ${absSwing}% as ${competitorHandle} tightens the win probability curve.`;
        }
    } else if (eventType === 'unit_test_result') {
        const passed = payload.passedCount ?? 0;
        const total = Math.max(1, payload.totalCount ?? 1);
        const ratio = passed / total;

        if (payload.newlyFailedTest) {
            persona = preferredPersona || 'hype_caster';
            emotion = 'tense';
            momentumTier = 'intense';
            sfx = 'test_fail_buzzer';
            crowdCheerIntensity = 0.45;
            headlinePrompt = `${competitorHandle} hits a critical snag—test "${payload.newlyFailedTest}" just failed under edge-case pressure!`;
        } else if (ratio === 1) {
            persona = preferredPersona || 'hype_caster';
            emotion = 'climax';
            momentumTier = 'overdrive';
            sfx = 'crowd_roar';
            crowdCheerIntensity = 1.0;
            headlinePrompt = `Clean sweep! ${competitorHandle} passes all ${total} adversarial test suites in lockstep!`;
        } else {
            persona = preferredPersona || 'technical_analyst';
            emotion = 'excited';
            momentumTier = 'building';
            sfx = 'test_pass_chime';
            crowdCheerIntensity = 0.4;
            headlinePrompt = `${competitorHandle} clears ${passed} of ${total} validation gates, steadily narrowing the execution gap.`;
        }
    } else if (eventType === 'typing_cadence_surge') {
        const wpm = payload.wpm ?? 95;
        const base = payload.baselineWpm ?? 65;
        persona = preferredPersona || 'hype_caster';
        emotion = wpm > base * 1.45 ? 'excited' : 'tense';
        momentumTier = wpm > base * 1.45 ? 'intense' : 'building';
        sfx = 'none';
        crowdCheerIntensity = Math.min(0.85, (wpm - base) / 90);
        headlinePrompt = `${competitorHandle} surges to ${wpm} WPM—rapidly refactoring hot paths without pausing for syntax lookup!`;
    } else {
        // ast_mutation_diff
        const delta = payload.complexityDelta ?? 0;
        persona = preferredPersona || 'technical_analyst';
        emotion = delta < 0 ? 'excited' : delta > 1 ? 'tense' : 'analytical';
        momentumTier = Math.abs(delta) >= 2 ? 'intense' : 'building';
        sfx = 'ast_mutation_ping';
        crowdCheerIntensity = delta < 0 ? 0.6 : 0.25;
        headlinePrompt =
            delta < 0
                ? `Surgical AST optimization in ${payload.symbolName || 'core solver'}: ${competitorHandle} collapses loop complexity by ${Math.abs(delta)} tier(s).`
                : `Structural AST mutation detected in ${payload.symbolName || 'module'}: ${payload.mutationSummary || 'control-flow branch refactored'}.`;
    }

    const speakerName =
        persona === 'hype_caster' ? 'NOVA (Play-by-Play Hype)' : 'KAI (AST Systems Analyst)';

    const prosodyMap: Record<EmotionTone, { pitchRate: number; speakingRate: number; gain: number }> = {
        analytical: { pitchRate: 0.96, speakingRate: 1.0, gain: 0.8 },
        tense: { pitchRate: 1.12, speakingRate: 1.15, gain: 0.9 },
        excited: { pitchRate: 1.18, speakingRate: 1.2, gain: 0.95 },
        climax: { pitchRate: 1.26, speakingRate: 1.24, gain: 1.0 },
        empathetic: { pitchRate: 0.92, speakingRate: 0.95, gain: 0.8 },
    };

    return {
        persona,
        speakerName,
        emotion,
        momentumTier,
        sfx,
        crowdCheerIntensity: Number(Math.max(0, Math.min(1, crowdCheerIntensity)).toFixed(2)),
        prosody: prosodyMap[emotion],
        headlinePrompt,
    };
}

/**
 * Async generator yielding sub-250ms streaming neural commentary chunks.
 * Uses an upstream LLM streaming endpoint when `OPENAI_API_KEY` is configured,
 * and falls back immediately (<5ms) to low-latency clause streaming so live
 * match audio never stalls.
 */
export async function* streamCommentaryChunks(
    event: BattleTelemetryEvent,
    preferredPersona?: CommentatorPersona
): AsyncGenerator<CommentaryStreamChunk> {
    const startTime = performance.now();
    const evaluation = evaluateTelemetryMomentum(event, preferredPersona);

    const apiKey = process.env.OPENAI_API_KEY;
    if (apiKey) {
        try {
            const controller = new AbortController();
            const abortTimer = setTimeout(() => controller.abort(), 220);

            const systemPrompt =
                evaluation.persona === 'hype_caster'
                    ? 'You are NOVA, an electrifying esports play-by-play coding caster. Respond in 1 punchy sentence (max 22 words).'
                    : 'You are KAI, a sharp competitive programming AST & complexity analyst. Respond in 1 concise technical sentence (max 22 words).';

            const response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                signal: controller.signal,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    model: 'gpt-4o-mini',
                    stream: true,
                    max_tokens: 48,
                    temperature: 0.7,
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: evaluation.headlinePrompt },
                    ],
                }),
            });
            clearTimeout(abortTimer);

            if (response.ok && response.body) {
                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let fullText = '';
                let seq = 0;

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    const raw = decoder.decode(value, { stream: true });
                    for (const line of raw.split('\n')) {
                        if (!line.startsWith('data: ') || line === 'data: [DONE]') continue;
                        let parsed: unknown;
                        try {
                            parsed = JSON.parse(line.slice(6));
                        } catch {
                            continue;
                        }
                        const delta =
                            typeof parsed === 'object' &&
                            parsed !== null &&
                            Array.isArray((parsed as { choices?: unknown }).choices)
                                ? ((parsed as { choices: Array<{ delta?: { content?: string } }> }).choices[0]?.delta?.content || '')
                                : '';
                        if (!delta) continue;
                        fullText += delta;
                        yield {
                            sequence: seq++,
                            matchId: event.matchId,
                            persona: evaluation.persona,
                            speakerName: evaluation.speakerName,
                            emotion: evaluation.emotion,
                            textDelta: delta,
                            fullText,
                            isFinal: false,
                            latencyMs: Number((performance.now() - startTime).toFixed(2)),
                            prosody: evaluation.prosody,
                            audioCue: {
                                momentumTier: evaluation.momentumTier,
                                sfx: seq === 1 ? evaluation.sfx : 'none',
                                crowdCheerIntensity: evaluation.crowdCheerIntensity,
                            },
                        };
                    }
                }

                if (fullText.trim().length > 0) {
                    yield {
                        sequence: seq,
                        matchId: event.matchId,
                        persona: evaluation.persona,
                        speakerName: evaluation.speakerName,
                        emotion: evaluation.emotion,
                        textDelta: '',
                        fullText,
                        isFinal: true,
                        latencyMs: Number((performance.now() - startTime).toFixed(2)),
                        prosody: evaluation.prosody,
                        audioCue: {
                            momentumTier: evaluation.momentumTier,
                            sfx: 'none',
                            crowdCheerIntensity: evaluation.crowdCheerIntensity,
                        },
                    };
                    return;
                }
            }
        } catch {
            // Fall through immediately to deterministic <5ms neural clause streamer
        }
    }

    // Ultra-low-latency (<5ms) phrase-chunked streaming fallback
    const clauses = evaluation.headlinePrompt.split(/(?<=[—!.,])\s+/);
    let accumulated = '';

    for (let i = 0; i < clauses.length; i++) {
        const delta = (i > 0 ? ' ' : '') + clauses[i];
        accumulated += delta;
        yield {
            sequence: i,
            matchId: event.matchId,
            persona: evaluation.persona,
            speakerName: evaluation.speakerName,
            emotion: evaluation.emotion,
            textDelta: delta,
            fullText: accumulated,
            isFinal: i === clauses.length - 1,
            latencyMs: Number((performance.now() - startTime).toFixed(2)),
            prosody: evaluation.prosody,
            audioCue: {
                momentumTier: evaluation.momentumTier,
                sfx: i === 0 ? evaluation.sfx : 'none',
                crowdCheerIntensity: evaluation.crowdCheerIntensity,
            },
        };
    }
}