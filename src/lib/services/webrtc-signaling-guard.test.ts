import { describe, expect, it } from 'vitest';
import { WebRtcSignalingGuard } from './webrtc-signaling-guard';

describe('WebRtcSignalingGuard (#8525)', () => {
  it('drops oversized SDP packets and logs peer with requestId', () => {
    const guard = new WebRtcSignalingGuard({ maxSdpBytes: 64, maxMessagesPerWindow: 5 });
    const res = guard.validate({
      peerId: 'peer-a',
      requestId: 'req-99',
      type: 'offer',
      sdp: 'x'.repeat(128),
    });

    expect(res.accepted).toBe(false);
    expect(guard.getRejections()[0]).toMatchObject({
      peerId: 'peer-a',
      requestId: 'req-99',
    });
  });

  it('rate-limits abusive signaling floods per peer', () => {
    const guard = new WebRtcSignalingGuard({ maxMessagesPerWindow: 2, windowMs: 1_000 });
    expect(guard.validate({ peerId: 'p1', requestId: 'r1', type: 'offer', sdp: 'ok' }, 100).accepted).toBe(true);
    expect(guard.validate({ peerId: 'p1', requestId: 'r2', type: 'answer', sdp: 'ok' }, 200).accepted).toBe(true);
    const third = guard.validate({ peerId: 'p1', requestId: 'r3', type: 'ice-candidate', candidate: 'c' }, 300);
    expect(third.accepted).toBe(false);
    expect(third.reason).toBe('rate_limit_exceeded');
  });
});
