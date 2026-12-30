import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { randomInt } from 'node:crypto';

export type EdgeRegionId =
  | 'us-east-va'
  | 'us-west-ca'
  | 'eu-central-de'
  | 'ap-southeast-sg'
  | 'ap-northeast-jp'
  | 'sa-east-br';

export interface EdgeNodePoP {
  regionId: EdgeRegionId;
  anycastIp: string;
  locationName: string;
  latitude: number;
  longitude: number;
  healthy: boolean;
  activeSessions: number;
  avgRttMs: number;
}

export interface SignalingEnvelope {
  sessionId: string;
  battleId: string;
  senderId: string;
  targetId: string;
  senderRegion: EdgeRegionId;
  timestamp: number;
  lamportClock: number;
  payloadType: 'SDP_OFFER' | 'SDP_ANSWER' | 'TRICKLE_ICE' | 'WEBTRANSPORT_HANDSHAKE' | 'RELAY_PUNCH';
  payload: Record<string, unknown>;
}

export interface RelayRouteVerdict {
  primaryEdgeRegion: EdgeRegionId;
  secondaryEdgeRegion: EdgeRegionId;
  anycastGatewayUrl: string;
  turnRelayUrls: string[];
  webTransportEndpointUrl: string;
  estimatedCrossRegionRttMs: number;
  recommendDualPath: boolean;
}

@Injectable()
export class GlobalEdgeMeshSignalingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(GlobalEdgeMeshSignalingService.name);

  // Global Anycast Points of Presence (PoPs)
  private readonly edgePoPs: Map<EdgeRegionId, EdgeNodePoP> = new Map([
    [
      'us-east-va',
      {
        regionId: 'us-east-va',
        anycastIp: '198.51.100.10',
        locationName: 'Ashburn, Virginia',
        latitude: 39.0438,
        longitude: -77.4874,
        healthy: true,
        activeSessions: 0,
        avgRttMs: 12,
      },
    ],
    [
      'us-west-ca',
      {
        regionId: 'us-west-ca',
        anycastIp: '198.51.100.20',
        locationName: 'San Jose, California',
        latitude: 37.3382,
        longitude: -121.8863,
        healthy: true,
        activeSessions: 0,
        avgRttMs: 14,
      },
    ],
    [
      'eu-central-de',
      {
        regionId: 'eu-central-de',
        anycastIp: '198.51.100.30',
        locationName: 'Frankfurt, Germany',
        latitude: 50.1109,
        longitude: 8.6821,
        healthy: true,
        activeSessions: 0,
        avgRttMs: 18,
      },
    ],
    [
      'ap-southeast-sg',
      {
        regionId: 'ap-southeast-sg',
        anycastIp: '198.51.100.40',
        locationName: 'Singapore',
        latitude: 1.3521,
        longitude: 103.8198,
        healthy: true,
        activeSessions: 0,
        avgRttMs: 25,
      },
    ],
    [
      'ap-northeast-jp',
      {
        regionId: 'ap-northeast-jp',
        anycastIp: '198.51.100.50',
        locationName: 'Tokyo, Japan',
        latitude: 35.6762,
        longitude: 139.6503,
        healthy: true,
        activeSessions: 0,
        avgRttMs: 22,
      },
    ],
    [
      'sa-east-br',
      {
        regionId: 'sa-east-br',
        anycastIp: '198.51.100.60',
        locationName: 'São Paulo, Brazil',
        latitude: -23.5505,
        longitude: -46.6333,
        healthy: true,
        activeSessions: 0,
        avgRttMs: 32,
      },
    ],
  ]);

  // Active cross-region signaling channels: Map<sessionId, SignalingEnvelope[]>
  private readonly sessionRoutingTable = new Map<string, { challengerRegion: EdgeRegionId; opponentRegion: EdgeRegionId }>();
  private readonly maxSessionRoutes = 10000;
  private readonly crossRegionMessageQueue = new Map<string, SignalingEnvelope[]>();

  private lamportClock = 0;
  private healthCheckInterval?: NodeJS.Timeout;

  onModuleInit(): void {
    this.logger.log('Initializing Global Active-Active WebRTC Edge Mesh with Anycast Routing...');
    this.healthCheckInterval = setInterval(() => {
      this.pingEdgePoPs();
    }, 5000);
  }

  onModuleDestroy(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }
    this.sessionRoutingTable.clear();
    this.crossRegionMessageQueue.clear();
  }

  /**
   * Resolves the optimal Anycast edge Point of Presence based on client latitude/longitude
   */
  public resolveOptimalEdgePoP(clientLat: number, clientLon: number): EdgeNodePoP {
    let bestPoP = Array.from(this.edgePoPs.values())[0];
    let shortestDistance = Infinity;

    for (const pop of this.edgePoPs.values()) {
      if (!pop.healthy) continue;
      const dist = this.haversineDistance(clientLat, clientLon, pop.latitude, pop.longitude);
      if (dist < shortestDistance) {
        shortestDistance = dist;
        bestPoP = pop;
      }
    }

    return bestPoP;
  }

  /**
   * Computes geographic great-circle distance (Haversine formula in km)
   */
  private haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371; // Earth radius km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Generates dynamic routing plan with TURN and WebTransport fallbacks
   */
  public getRelayRoutePlan(
    sessionId: string,
    challengerGeo: { lat: number; lon: number },
    opponentGeo: { lat: number; lon: number }
  ): RelayRouteVerdict {
    const cPoP = this.resolveOptimalEdgePoP(challengerGeo.lat, challengerGeo.lon);
    const oPoP = this.resolveOptimalEdgePoP(opponentGeo.lat, opponentGeo.lon);

    if (!this.sessionRoutingTable.has(sessionId) && this.sessionRoutingTable.size >= this.maxSessionRoutes) {
      const oldest = this.sessionRoutingTable.keys().next().value;
      if (oldest !== undefined) this.sessionRoutingTable.delete(oldest);
    }
    this.sessionRoutingTable.set(sessionId, {
      challengerRegion: cPoP.regionId,
      opponentRegion: oPoP.regionId,
    });

    // Estimate cross-region RTT
    const geoDistKm = this.haversineDistance(cPoP.latitude, cPoP.longitude, oPoP.latitude, oPoP.longitude);
    // Speed of light in fiber (~5ms per 1000km + switching overhead)
    const estimatedRtt = Math.max(15, Math.round((geoDistKm / 1000) * 8.5 + cPoP.avgRttMs + oPoP.avgRttMs));
    const recommendDualPath = estimatedRtt > 60 || cPoP.regionId !== oPoP.regionId;

    return {
      primaryEdgeRegion: cPoP.regionId,
      secondaryEdgeRegion: oPoP.regionId,
      anycastGatewayUrl: `https://${cPoP.anycastIp}.anycast.codepulse.net/signaling`,
      turnRelayUrls: [
        `turn:${cPoP.anycastIp}:3478?transport=udp`,
        `turns:${cPoP.anycastIp}:5349?transport=tcp`,
        `turn:${oPoP.anycastIp}:3478?transport=udp`,
      ],
      webTransportEndpointUrl: `https://${cPoP.anycastIp}:4433/wt/battle-mesh`,
      estimatedCrossRegionRttMs: estimatedRtt,
      recommendDualPath,
    };
  }

  /**
   * Dispatches and synchronizes cross-region signaling messages active-actively
   */
  public routeSignalingMessage(envelope: Omit<SignalingEnvelope, 'lamportClock' | 'timestamp'>): SignalingEnvelope {
    this.lamportClock++;
    const fullEnvelope: SignalingEnvelope = {
      ...envelope,
      timestamp: Date.now(),
      lamportClock: this.lamportClock,
    };

    if (!this.crossRegionMessageQueue.has(envelope.sessionId)) {
      this.crossRegionMessageQueue.set(envelope.sessionId, []);
    }
    this.crossRegionMessageQueue.get(envelope.sessionId)!.push(fullEnvelope);

    return fullEnvelope;
  }

  public getSessionQueue(sessionId: string): SignalingEnvelope[] {
    return this.crossRegionMessageQueue.get(sessionId) || [];
  }

  private pingEdgePoPs(): void {
    for (const pop of this.edgePoPs.values()) {
      // Simulate sub-millisecond edge health check
      pop.healthy = true;
      pop.avgRttMs = Math.round(pop.avgRttMs * 0.95 + ((randomInt(0, 1_000_000) / 1_000_000) * 5 + 10) * 0.05);
    }
  }

  public getEdgeTopology(): EdgeNodePoP[] {
    return Array.from(this.edgePoPs.values());
  }
}
