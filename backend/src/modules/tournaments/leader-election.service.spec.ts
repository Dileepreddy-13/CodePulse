import { ServiceUnavailableException } from '@nestjs/common';
import { LeaderElectionService } from './leader-election.service';
import { BullyMessage } from './leader-election.types';

describe('LeaderElectionService', () => {
  let leaderNode: LeaderElectionService;
  let followerNode: LeaderElectionService;

  beforeEach(() => {
    leaderNode = new LeaderElectionService({
      localNodeId: 'node-high-prio',
      priority: 900,
      heartbeatIntervalMs: 50,
      leaseDurationMs: 200,
      electionTimeoutMs: 150,
      minQuorumAcks: 1,
    });

    followerNode = new LeaderElectionService({
      localNodeId: 'node-low-prio',
      priority: 100,
      heartbeatIntervalMs: 50,
      leaseDurationMs: 200,
      electionTimeoutMs: 150,
      minQuorumAcks: 1,
    });
  });

  afterEach(() => {
    leaderNode.onModuleDestroy();
    followerNode.onModuleDestroy();
  });

  it('should allow highest priority node to immediately win election', async () => {
    leaderNode.registerPeer('node-low-prio', 100);

    const won = await leaderNode.startElection();
    expect(won).toBe(true);
    expect(leaderNode.getRole()).toBe('LEADER');
    expect(leaderNode.isLeader()).toBe(true);
    expect(() => leaderNode.assertLeader()).not.toThrow();
  });

  it('should finish election in sub-300ms benchmark', async () => {
    const start = Date.now();
    await leaderNode.startElection();
    const duration = Date.now() - start;

    expect(duration).toBeLessThan(300);
    expect(leaderNode.getMetrics().averageElectionDurationMs).toBeLessThan(300);
  });

  it('should bully lower-priority candidate when election message is received', () => {
    const electionMsg: BullyMessage = {
      type: 'ELECTION',
      senderId: 'node-low-prio',
      senderPriority: 100,
      term: 1,
      timestamp: Date.now(),
    };

    const reply = leaderNode.handleInboundMessage(electionMsg);
    expect(reply).not.toBeNull();
    expect(reply?.type).toBe('ANSWER');
    expect(reply?.senderPriority).toBe(900);
  });

  it('should reject tournament bracket mutation when node is not active leader', () => {
    expect(() => followerNode.assertLeader()).toThrow(ServiceUnavailableException);
  });

  it('should automatically step down when leader is isolated from peers', async () => {
    leaderNode.registerPeer('peer-1', 200);
    await leaderNode.startElection();
    expect(leaderNode.isLeader()).toBe(true);

    // Simulate network partition where heartbeat sends fail
    leaderNode.setMessageSender(async () => false);

    await leaderNode.sendHeartbeatLease();
    expect(leaderNode.getRole()).toBe('STEPPED_DOWN');
    expect(leaderNode.isLeader()).toBe(false);
    expect(leaderNode.getMetrics().totalStepDowns).toBe(1);
  });

  it('should extend sliding-window lease on coordinator / heartbeat reception', () => {
    const coordMsg: BullyMessage = {
      type: 'COORDINATOR',
      senderId: 'node-high-prio',
      senderPriority: 900,
      term: 1,
      leaseDurationMs: 500,
      timestamp: Date.now(),
    };

    followerNode.handleInboundMessage(coordMsg);
    const status = followerNode.getStatus();
    expect(status.currentLeaderId).toBe('node-high-prio');
    expect(status.currentLeaderPriority).toBe(900);
    expect(status.leaseRemainingMs).toBeGreaterThan(0);
  });

  it('should reset electionInProgress when messageSender throws during startElection', async () => {
    followerNode.registerPeer('node-high-prio', 900);
    let attempts = 0;
    followerNode.setMessageSender(async () => {
      attempts++;
      if (attempts === 1) {
        throw new Error('Transport offline');
      }
      return false;
    });

    await expect(followerNode.startElection()).rejects.toThrow('Transport offline');
    const secondResult = await followerNode.startElection();
    expect(secondResult).toBe(true);
    expect(followerNode.getRole()).toBe('LEADER');
  });

  it('should not claim leadership if a higher coordinator supersedes the election term mid-flight', async () => {
    followerNode.registerPeer('node-high-prio', 900);
    followerNode.setMessageSender(async () => {
      followerNode.handleInboundMessage({
        type: 'COORDINATOR',
        senderId: 'node-high-prio',
        senderPriority: 900,
        term: 5,
        leaseDurationMs: 500,
        timestamp: Date.now(),
      });
      return false;
    });

    const won = await followerNode.startElection();
    expect(won).toBe(false);
    expect(followerNode.getRole()).toBe('FOLLOWER');
    expect(followerNode.getStatus().currentLeaderId).toBe('node-high-prio');
  });

  it('should dispatch distinct COORDINATOR message objects per peer without mutating targetId', async () => {
    leaderNode.registerPeer('peer-a', 100);
    leaderNode.registerPeer('peer-b', 200);
    const sentMessages: BullyMessage[] = [];
    leaderNode.setMessageSender(async (msg) => {
      await Promise.resolve();
      sentMessages.push(msg);
      return true;
    });

    await leaderNode.claimLeadership();
    await Promise.resolve();
    await Promise.resolve();

    const targets = sentMessages.map((m) => m.targetId).sort();
    expect(targets).toEqual(['peer-a', 'peer-b']);
  });
});
