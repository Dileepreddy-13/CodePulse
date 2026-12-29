import { TournamentBracketEngineService } from './tournament-bracket-engine.service';

describe('TournamentBracketEngineService', () => {
  let service: TournamentBracketEngineService;

  beforeEach(() => {
    service = new TournamentBracketEngineService();
  });

  it('does not self-pair the middle player when player count is odd', () => {
    const pairings = service.generateSingleEliminationRound1(['p1', 'p2', 'p3']);
    expect(pairings).toEqual([['p1', 'p3']]);
  });

  it('rejects fewer than 2 players, blank IDs, and duplicate player IDs', () => {
    expect(() => service.generateSingleEliminationRound1(['p1'])).toThrow();
    expect(() => service.generateSingleEliminationRound1(['p1', ''])).toThrow();
    expect(() => service.generateSingleEliminationRound1(['p1', 'p1'])).toThrow();
  });
});
