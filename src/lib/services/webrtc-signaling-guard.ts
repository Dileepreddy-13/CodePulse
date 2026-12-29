/**
 * WebRTC Signaling Payload Validation & Rate Limiter (Issue #8525)
 */

export interface SignalingPacket {
  peerId: string;
  requestId: string;
  type: 'offer' | 'answer' | 'ice-candidate';
  sdp?: string;
  candidate?: string;
}

export interface SignalingRejectionLog {
  peerId: string;
  requestId: string;
  reason: string;
  timestamp: string;
}

export class WebRtcSignalingGuard {
  private readonly timestampsByPeer = new Map<string, number[]>();
  private readonly rejections: SignalingRejectionLog[] = [];

  constructor(
    private readonly options: {
      maxSdpBytes?: number;
      maxMessagesPerWindow?: number;
      windowMs?: number;
    } = {},
  ) {}

  validate(packet: SignalingPacket, nowMs: number = Date.now()): { accepted: boolean; reason?: string } {
    const maxSdpBytes = this.options.maxSdpBytes ?? 16_384;
    const maxPerWindow = this.options.maxMessagesPerWindow ?? 20;
    const windowMs = this.options.windowMs ?? 1_000;

    const payloadSize = Buffer.byteLength(packet.sdp ?? packet.candidate ?? '', 'utf8');
    if (payloadSize > maxSdpBytes) {
      return this.reject(packet, `payload_too_large:${payloadSize}`);
    }

    const recent = (this.timestampsByPeer.get(packet.peerId) ?? []).filter(
      (t) => nowMs - t < windowMs,
    );
    if (recent.length >= maxPerWindow) {
      this.timestampsByPeer.set(packet.peerId, recent);
      return this.reject(packet, 'rate_limit_exceeded');
    }

    recent.push(nowMs);
    this.timestampsByPeer.set(packet.peerId, recent);
    return { accepted: true };
  }

  private reject(packet: SignalingPacket, reason: string): { accepted: false; reason: string } {
    this.rejections.push({
      peerId: packet.peerId,
      requestId: packet.requestId,
      reason,
      timestamp: new Date().toISOString(),
    });
    return { accepted: false, reason };
  }

  getRejections(): SignalingRejectionLog[] {
    return this.rejections.map((r) => ({ ...r }));
  }
}
