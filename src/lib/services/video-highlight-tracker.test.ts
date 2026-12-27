import { describe, expect, it } from 'vitest';
import { VideoHighlightJobTracker } from './video-highlight-tracker';

describe('VideoHighlightJobTracker (#8550)', () => {
  it('tracks queued -> processing -> failed -> retry -> completed lifecycle', () => {
    const tracker = new VideoHighlightJobTracker();
    tracker.enqueue('job-1', 'battle-9', 2);
    expect(tracker.getStatus('job-1')?.status).toBe('queued');

    tracker.markProcessing('job-1');
    tracker.markFailed('job-1', 'ffmpeg timeout', true);
    expect(tracker.canRetry('job-1')).toBe(true);

    tracker.retry('job-1');
    expect(tracker.getStatus('job-1')?.status).toBe('queued');

    tracker.markProcessing('job-1');
    tracker.markCompleted('job-1', 'https://cdn.codepulse.dev/h/job-1.mp4');
    expect(tracker.getStatus('job-1')?.status).toBe('completed');
    expect(tracker.canRetry('job-1')).toBe(false);
  });

  it('refuses retry on permanent failures or exhausted attempts', () => {
    const tracker = new VideoHighlightJobTracker();
    tracker.enqueue('job-perm', 'battle-1', 3);
    tracker.markProcessing('job-perm');
    tracker.markFailed('job-perm', 'corrupt input', false);
    expect(tracker.canRetry('job-perm')).toBe(false);
    expect(() => tracker.retry('job-perm')).toThrow('not eligible for retry');
  });
});
