import { SwissPairingService, Participant, SwissMatch } from './swiss-pairing.service';

describe('SwissPairingService', () => {
  let service: SwissPairingService;

  beforeEach(() => {
    service = new SwissPairingService();
  });

  const makePlayer = (id: string, score: number, hadBye = false): Participant => ({
    id,
    name: id,
    rating: 1500,
    score,
    opponentsPlayed: [],
    hadBye,
    tiebreakers: { buchholz: 0, medianBuchholz: 0, sonnebornBerger: 0 },
    isActive: true,
  });

  it('awards fallback bye to lowest-ranked player when all players already had a bye', () => {
    const players = [makePlayer('p1', 2, true), makePlayer('p2', 1, true), makePlayer('p3', 0, true)];
    const pairings = service.generateRoundPairings(4, players, []);

    expect(pairings.length).toBe(2);
    expect(pairings.some((m) => m.isBye && m.player1Id === 'p3')).toBe(true);
  });

  it('rejects duplicate forfeits and bye forfeits', () => {
    const map = new Map<string, Participant>([
      ['p1', makePlayer('p1', 0)],
      ['p2', makePlayer('p2', 0)],
    ]);
    const match: SwissMatch = { matchId: 'm1', round: 1, player1Id: 'p1', player2Id: 'p2' };

    service.handleForfeit(match, 'p1', map);
    expect(map.get('p2')?.score).toBe(1);
    expect(() => service.handleForfeit(match, 'p1', map)).toThrow('already been resolved');
    expect(() => service.handleForfeit({ matchId: 'b1', round: 1, player1Id: 'p1', isBye: true }, 'p1', map)).toThrow('bye match');
  });
});
