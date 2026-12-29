import type {
    CommentaryStreamChunk,
    MomentumTier,
    SoundEffectCue,
} from '@/types/neuralCommentary';

/**
 * Browser WebAudio API engine synchronizing streamed neural speech prosody,
 * adaptive match momentum synth beds, event SFX stingers, and filtered-noise
 * audience cheer waveforms with live `AnalyserNode` FFT telemetry.
 */
export class NeuralWebAudioEngine {
    private ctx: AudioContext | null = null;
    private masterGain: GainNode | null = null;
    private analyser: AnalyserNode | null = null;
    private crowdGain: GainNode | null = null;
    private musicGain: GainNode | null = null;
    private musicOsc: OscillatorNode | null = null;
    private currentTier: MomentumTier = 'calm';
    private muted = false;

    public init(): void {
        if (typeof window === 'undefined' || this.ctx) return;

        const rawWebkitAudio: unknown = Reflect.get(window, 'webkitAudioContext');
        const AudioCtx =
            window.AudioContext ||
            (typeof rawWebkitAudio === 'function'
                ? (rawWebkitAudio as typeof AudioContext)
                : undefined);
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.85;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 128;

        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);

        this.startMomentumBed();
        this.startCrowdCheerBed();
    }

    public setMuted(mute: boolean): void {
        this.muted = mute;
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.85, this.ctx.currentTime, 0.04);
        }
        if (mute && typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
    }

    /**
     * Continuous low-CPU adaptive harmonic pulse that shifts frequency & intensity
     * across `calm` -> `building` -> `intense` -> `overdrive` match tiers.
     */
    private startMomentumBed(): void {
        if (!this.ctx || !this.masterGain) return;

        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.value = 55; // A1 sub-pulse
        filter.type = 'lowpass';
        filter.frequency.value = 180;
        gain.gain.value = 0.04;

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start();

        this.musicOsc = osc;
        this.musicGain = gain;
    }

    /**
     * Bandpass-filtered pink/white noise generator driven by real-time crowd cheer intensity.
     */
    private startCrowdCheerBed(): void {
        if (!this.ctx || !this.masterGain) return;

        const bufferSize = this.ctx.sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        const chunk = new Uint32Array(16384);
        for (let offset = 0; offset < bufferSize; offset += chunk.length) {
            const len = Math.min(chunk.length, bufferSize - offset);
            const slice = len === chunk.length ? chunk : chunk.subarray(0, len);
            crypto.getRandomValues(slice);
            for (let i = 0; i < len; i++) {
                data[offset + i] = ((slice[i] / 0x100000000) * 2 - 1) * 0.6;
            }
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const bandpass = this.ctx.createBiquadFilter();
        bandpass.type = 'bandpass';
        bandpass.frequency.value = 950;
        bandpass.Q.value = 0.85;

        const gain = this.ctx.createGain();
        gain.gain.value = 0.005;

        noise.connect(bandpass);
        bandpass.connect(gain);
        gain.connect(this.masterGain);
        noise.start();

        this.crowdGain = gain;
    }

    public transitionMomentum(tier: MomentumTier, crowdIntensity: number): void {
        if (!this.ctx || !this.musicOsc || !this.musicGain || !this.crowdGain) return;
        if (this.ctx.state === 'suspended') {
            void this.ctx.resume();
        }

        const now = this.ctx.currentTime;
        const tierFreqMap: Record<MomentumTier, number> = {
            calm: 55,
            building: 65.41,
            intense: 73.42,
            overdrive: 82.41,
        };
        const tierGainMap: Record<MomentumTier, number> = {
            calm: 0.03,
            building: 0.055,
            intense: 0.085,
            overdrive: 0.12,
        };

        if (this.currentTier !== tier) {
            this.currentTier = tier;
            this.musicOsc.frequency.setTargetAtTime(tierFreqMap[tier], now, 0.15);
            this.musicGain.gain.setTargetAtTime(tierGainMap[tier], now, 0.15);
        }

        const targetCrowdGain = Math.max(0.004, Math.min(0.22, crowdIntensity * 0.22));
        this.crowdGain.gain.setTargetAtTime(targetCrowdGain, now, 0.12);
    }

    public triggerSfx(sfx: SoundEffectCue): void {
        if (!this.ctx || !this.masterGain || sfx === 'none' || this.muted) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        if (sfx === 'test_pass_chime') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.18);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        } else if (sfx === 'test_fail_buzzer') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.linearRampToValueAtTime(92, now + 0.28);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        } else if (sfx === 'elo_swing_whoosh') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        } else {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(660, now);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        }

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.35);
    }

    /**
     * Speak finalized neural commentary clause with emotion-modulated pitch & rate.
     */
    public speakChunk(chunk: CommentaryStreamChunk): void {
        this.init();
        this.transitionMomentum(chunk.audioCue.momentumTier, chunk.audioCue.crowdCheerIntensity);
        if (chunk.audioCue.sfx !== 'none') {
            this.triggerSfx(chunk.audioCue.sfx);
        }

        if (!chunk.isFinal || this.muted || typeof window === 'undefined') return;
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(chunk.fullText);
            utterance.pitch = chunk.prosody.pitchRate;
            utterance.rate = chunk.prosody.speakingRate;
            utterance.volume = chunk.prosody.gain;
            window.speechSynthesis.speak(utterance);
        }
    }

    /**
     * Sample time-domain waveform magnitudes for the live HUD visualizer.
     */
    public getWaveformSamples(): Uint8Array {
        if (!this.analyser) {
            return new Uint8Array(64).fill(128);
        }
        const data = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteTimeDomainData(data);
        return data;
    }

    public dispose(): void {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        if (this.ctx) {
            void this.ctx.close();
            this.ctx = null;
        }
    }
}