import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'leader-election.service.ts'), 'utf8');

class LeaderElectionMirror {
  constructor(localNodeId, priority) {
    this.localNodeId = localNodeId;
    this.priority = priority;
    this.role = 'FOLLOWER';
    this.currentLeaderId = null;
    this.term = 0;
    this.electionInProgress = false;
    this.peers = new Map();
    this.messageSender = undefined;
  }

  registerPeer(nodeId, priority) {
    this.peers.set(nodeId, { nodeId, priority });
  }

  setMessageSender(sender) {
    this.messageSender = sender;
  }

  async sendMessage(msg) {
    if (!this.messageSender) return false;
    return this.messageSender(msg);
  }

  handleCoordinator(msg) {
    if (msg.term >= this.term) {
      this.term = msg.term;
      this.role = 'FOLLOWER';
      this.currentLeaderId = msg.senderId;
    }
  }

  async startElection() {
    if (this.electionInProgress) return false;
    this.electionInProgress = true;
    this.term++;
    const electionTerm = this.term;
    this.role = 'CANDIDATE';

    try {
      const higherPeers = Array.from(this.peers.values()).filter((p) => p.priority > this.priority);
      if (higherPeers.length === 0) {
        await this.claimLeadership();
        return true;
      }

      let answered = false;
      for (const peer of higherPeers) {
        if (this.term !== electionTerm || this.role !== 'CANDIDATE') return false;
        const res = await this.sendMessage({
          type: 'ELECTION',
          senderId: this.localNodeId,
          senderPriority: this.priority,
          targetId: peer.nodeId,
          term: electionTerm,
        });
        if (res) answered = true;
      }

      if (this.term !== electionTerm || this.role !== 'CANDIDATE') return false;
      if (!answered) {
        await this.claimLeadership();
        return true;
      }
      this.role = 'FOLLOWER';
      return false;
    } finally {
      this.electionInProgress = false;
    }
  }

  async claimLeadership() {
    this.role = 'LEADER';
    this.currentLeaderId = this.localNodeId;
    const coordMsg = {
      type: 'COORDINATOR',
      senderId: this.localNodeId,
      senderPriority: this.priority,
      term: this.term,
    };
    for (const peer of this.peers.values()) {
      void this.sendMessage({ ...coordMsg, targetId: peer.nodeId });
    }
  }
}

describe('LeaderElectionService (Node verification)', () => {
  it('source uses try/finally, electionTerm guard, and per-peer message cloning', () => {
    assert.ok(source.includes('const electionTerm = this.term;'));
    assert.ok(source.includes('this.term !== electionTerm || this.role !== \'CANDIDATE\''));
    assert.ok(source.includes('finally {\r\n      this.electionInProgress = false;') || source.includes('finally {\n      this.electionInProgress = false;'));
    assert.ok(source.includes('...coordMsg'));
  });

  it('recovers electionInProgress after sendMessage error and blocks stale-term leadership', async () => {
    const node = new LeaderElectionMirror('low', 100);
    node.registerPeer('high', 900);

    let first = true;
    node.setMessageSender(async () => {
      if (first) {
        first = false;
        throw new Error('network down');
      }
      node.handleCoordinator({ senderId: 'high', term: 9 });
      return false;
    });

    await assert.rejects(() => node.startElection(), /network down/);
    assert.equal(node.electionInProgress, false);

    const won = await node.startElection();
    assert.equal(won, false);
    assert.equal(node.role, 'FOLLOWER');
    assert.equal(node.currentLeaderId, 'high');
  });

  it('sends distinct COORDINATOR targetId objects to each peer', async () => {
    const leader = new LeaderElectionMirror('leader', 900);
    leader.registerPeer('peer-a', 100);
    leader.registerPeer('peer-b', 200);
    const seen = [];
    leader.setMessageSender(async (msg) => {
      await Promise.resolve();
      seen.push(msg.targetId);
      return true;
    });
    await leader.claimLeadership();
    await Promise.resolve();
    await Promise.resolve();
    assert.deepEqual(seen.sort(), ['peer-a', 'peer-b']);
  });
});
