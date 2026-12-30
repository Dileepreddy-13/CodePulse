import type { AcousticTelemetry } from '@/types/voiceCoding';

/**
 * Browser WebAudio Delay-and-Sum Acoustic Beamformer + Mechanical Keyboard
 * Transient Click Suppressor.
 *
 * Isolates on-axis vocal frequencies (85 Hz - 3.4 kHz) while attenuating
 * sub-15ms broadband mechanical keystroke impulses (>2.2 kHz transient spikes).
 */
export class AcousticBeamformerProcessor {
    private ctx: AudioContext | null = null;
    private stream: MediaStream | null = null;
    private workNode: ScriptProcessorNode | null = null;
    private highpass: BiquadFilterNode | null = null;
    private lowpass: BiquadFilterNode | null = null;
    private steeringAngleDeg = 0;
    private suppressedClicks = 0;
    private noiseFloor = 0.008;
    private latestTelemetry: AcousticTelemetry = {
        beamformingAngleDeg: 0,
        estimatedSnrDb: 24,
        keyboardTransientsSuppressed: 0,
        voiceActivityDetected: false,
        noiseFloorRms: 0.008,
    };

    public async start(steeringAngleDeg = 0): Promise<void> {
        if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
        this.steeringAngleDeg = steeringAngleDeg;

        this.stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                channelCount: { ideal: 2 },
                echoCancellation: true,
                noiseSuppression: false, // Handled by our custom spectral/transient beamformer
                autoGainControl: true,
            },
        });

        if (typeof window === 'undefined') {
            throw new Error('Web Audio API is not available during SSR');
        }
        const rawWebkitAudio: unknown = Reflect.get(window, 'webkitAudioContext');
        const AudioCtx =
            window.AudioContext ||
            (typeof rawWebkitAudio === 'function'
                ? (rawWebkitAudio as typeof AudioContext)
                : undefined);
        if (!AudioCtx) {
            throw new Error('Web Audio API is not supported in this browser');
        }
        this.ctx = new AudioCtx();

        const source = this.ctx.createMediaStreamSource(this.stream);

        // Vocal bandpass shaping: strip desk rumble (<85Hz) and keycap click harmonics (>3.6kHz)
        this.highpass = this.ctx.createBiquadFilter();
        this.highpass.type = 'highpass';
        this.highpass.frequency.value = 85;

        this.lowpass = this.ctx.createBiquadFilter();
        this.lowpass.type = 'lowpass';
        this.lowpass.frequency.value = 3600;

        // Frame-level delay-and-sum beamforming + transient impulse gating
        this.workNode = this.ctx.createScriptProcessor(1024, 2, 1);
        const micSpacingMeters = 0.06; // 6cm laptop/headset dual-mic array
        const speedOfSound = 343;
        const rad = (this.steeringAngleDeg * Math.PI) / 180;
        const delaySamples = Math.round(
            ((micSpacingMeters * Math.sin(rad)) / speedOfSound) * this.ctx.sampleRate
        );

        this.workNode.onaudioprocess = (event) => {
            const inLeft = event.inputBuffer.getChannelData(0);
            const inRight =
                event.inputBuffer.numberOfChannels > 1
                    ? event.inputBuffer.getChannelData(1)
                    : inLeft;
            const out = event.outputBuffer.getChannelData(0);

            let sumSq = 0;
            let peakAbs = 0;
            let zeroCrossings = 0;

            for (let i = 0; i < inLeft.length; i++) {
                const delayedIdx = Math.max(0, Math.min(inRight.length - 1, i - delaySamples));
                // Coherent addition along steered vocal look-direction
                const beamSample = 0.5 * (inLeft[i] + inRight[delayedIdx]);
                const absVal = Math.abs(beamSample);
                sumSq += beamSample * beamSample;
                if (absVal > peakAbs) peakAbs = absVal;
                if (i > 0 && (beamSample >= 0) !== (inLeft[i - 1] >= 0)) {
                    zeroCrossings += 1;
                }
                out[i] = beamSample;
            }

            const rms = Math.sqrt(sumSq / inLeft.length);
            const crestFactor = rms > 1e-6 ? peakAbs / rms : 0;
            const zcrRatio = zeroCrossings / inLeft.length;

            // Mechanical keyboard switches exhibit high crest factor (>6.2) + high zero-crossing rate
            const isKeyboardTransient = crestFactor > 6.2 && zcrRatio > 0.28 && rms < 0.18;

            if (isKeyboardTransient) {
                this.suppressedClicks += 1;
                for (let i = 0; i < out.length; i++) {
                    out[i] *= 0.04; // -28 dB transient click attenuation
                }
            } else if (rms < this.noiseFloor * 1.4) {
                // Adaptive spectral noise floor tracking during silence
                this.noiseFloor = this.noiseFloor * 0.92 + rms * 0.08;
            }

            const vad = !isKeyboardTransient && rms > Math.max(0.015, this.noiseFloor * 2.3);
            const snrDb = Number(
                Math.max(0, Math.min(45, 20 * Math.log10(Math.max(rms, 1e-5) / Math.max(this.noiseFloor, 1e-5)))).toFixed(1)
            );

            this.latestTelemetry = {
                beamformingAngleDeg: this.steeringAngleDeg,
                estimatedSnrDb: snrDb,
                keyboardTransientsSuppressed: this.suppressedClicks,
                voiceActivityDetected: vad,
                noiseFloorRms: Number(this.noiseFloor.toFixed(4)),
            };
        };

        source.connect(this.highpass);
        this.highpass.connect(this.lowpass);
        this.lowpass.connect(this.workNode);
        this.workNode.connect(this.ctx.destination);
    }

    public getTelemetry(): AcousticTelemetry {
        return { ...this.latestTelemetry };
    }

    public stop(): void {
        this.workNode?.disconnect();
        this.lowpass?.disconnect();
        this.highpass?.disconnect();
        this.stream?.getTracks().forEach((t) => t.stop());
        if (this.ctx) {
            void this.ctx.close();
            this.ctx = null;
        }
    }
}