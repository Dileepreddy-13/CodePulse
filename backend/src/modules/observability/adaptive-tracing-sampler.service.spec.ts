import { AdaptiveTracingSamplerService } from './adaptive-tracing-sampler.service';

describe('AdaptiveTracingSamplerService (#9774)', () => {
  it('promotes sampling to 100% on error surge and samples via CSPRNG default', () => {
    const sampler = new AdaptiveTracingSamplerService();
    expect(sampler.shouldSample(0.01)).toBe(true);
    expect(sampler.shouldSample(0.9)).toBe(false);
    expect(typeof sampler.shouldSample()).toBe('boolean');

    expect(sampler.adjustSamplingRate(0.2)).toBe(1.0);
    expect(sampler.shouldSample()).toBe(true);

    expect(sampler.adjustSamplingRate(0.01)).toBe(0.05);
  });
});
