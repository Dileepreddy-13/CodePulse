import { BadRequestException, ConflictException } from '@nestjs/common';

export class TournamentBracketEngineService {
  public generateSingleEliminationRound1(playerIds: string[]): [string, string][] {
    if (!Array.isArray(playerIds) || playerIds.length < 2) {
      throw new BadRequestException('At least 2 players are required to generate bracket pairings');
    }

    const seen = new Set<string>();
    for (const id of playerIds) {
      if (typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestException('All player IDs must be non-empty strings');
      }
      if (seen.has(id)) {
        throw new ConflictException(`Duplicate player ID '${id}' is not allowed`);
      }
      seen.add(id);
    }

    const pairings: [string, string][] = [];
    const pairCount = Math.floor(playerIds.length / 2);
    for (let i = 0; i < pairCount; i++) {
      pairings.push([playerIds[i], playerIds[playerIds.length - 1 - i]]);
    }
    return pairings;
  }
}
