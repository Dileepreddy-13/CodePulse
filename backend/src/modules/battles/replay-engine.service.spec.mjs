import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'path';

function resolveReplayFilePath(storageDir, battleId) {
  if (
    !battleId ||
    typeof battleId !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(battleId)
  ) {
    throw new Error('Invalid battleId for replay storage');
  }

  const resolvedDir = path.resolve(storageDir);
  const resolvedFile = path.resolve(resolvedDir, `${battleId}.replay.gz`);
  if (!resolvedFile.startsWith(`${resolvedDir}${path.sep}`)) {
    throw new Error('Invalid battleId path traversal rejected');
  }
  return resolvedFile;
}

function seekState(session, targetTimestampMs) {
  const clampedTime = Math.max(0, Math.min(session.metadata.durationMs, targetTimestampMs));
  const snapshots = session.snapshots ?? [];
  const actions = session.actions ?? [];

  let baseSeq = 0;
  let workingState = {};

  if (snapshots.length > 0) {
    let low = 0;
    let high = snapshots.length - 1;
    let snapshotIdx = 0;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      if (snapshots[mid].timestamp <= clampedTime) {
        snapshotIdx = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    const baseSnapshot = snapshots[snapshotIdx];
    baseSeq = baseSnapshot.seq;
    workingState = JSON.parse(JSON.stringify(baseSnapshot.players ?? {}));
  }

  let finalSeq = baseSeq;
  for (const act of actions) {
    if (act.seq <= baseSeq) continue;
    if (act.timestamp > clampedTime) break;
    if (!workingState[act.playerId]) {
      workingState[act.playerId] = { score: 0 };
    }
    if (act.type === 'SCORE_UPDATE' && act.payload.score !== undefined) {
      workingState[act.playerId].score = act.payload.score;
    }
    finalSeq = act.seq;
  }

  return { timestamp: clampedTime, seq: finalSeq, state: workingState };
}

describe('ReplayEngineService Security & Seek Resilience', () => {
  const storageDir = path.resolve(process.cwd(), 'data', 'replays');

  it('allows valid battle IDs inside storageDir and rejects traversal payloads', () => {
    const valid = resolveReplayFilePath(storageDir, 'battle-test-123');
    assert.ok(valid.startsWith(path.resolve(storageDir) + path.sep));

    for (const badId of ['../../etc/passwd', '..\\..\\secret', 'sub/dir', '', 'a.b']) {
      assert.throws(() => resolveReplayFilePath(storageDir, badId), /Invalid battleId/);
    }
  });

  it('handles empty snapshots safely and filters actions by seq > baseSeq', () => {
    const session = {
      metadata: { durationMs: 5000 },
      snapshots: [],
      actions: [
        { seq: 1, timestamp: 500, playerId: 'alice', type: 'SCORE_UPDATE', payload: { score: 40 } },
        { seq: 5, timestamp: 1500, playerId: 'alice', type: 'SCORE_UPDATE', payload: { score: 90 } },
      ],
    };

    const res = seekState(session, 2000);
    assert.equal(res.seq, 5);
    assert.equal(res.state.alice.score, 90);
  });
});
