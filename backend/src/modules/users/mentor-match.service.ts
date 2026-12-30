import { Injectable } from '@nestjs/common';

export interface DeveloperVector {
  userId: string;
  username: string;
  role: 'MENTOR' | 'MENTEE';
  languages: Record<string, number>; // e.g. { TypeScript: 0.9, Rust: 0.8, Python: 0.4 }
  experienceYears: number;
  availableHoursPerWeek: number;
}

export interface MatchResult {
  mentorId: string;
  mentorUsername: string;
  similarityScore: number; // 0 - 100%
  matchingTech: string[];
  experienceGap: number;
}

@Injectable()
export class MentorMatchService {
  /**
   * Calculates cosine similarity between tech stack vector profiles
   */
  findBestMatches(mentee: DeveloperVector, mentors: DeveloperVector[]): MatchResult[] {
    if (!mentee || !Array.isArray(mentors)) {
      return [];
    }

    const menteeLanguages = mentee.languages && typeof mentee.languages === 'object' ? mentee.languages : {};
    const safeWeight = (val: unknown): number =>
      typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : 0;

    const results: MatchResult[] = [];

    for (const mentor of mentors) {
      if (!mentor || mentor.role !== 'MENTOR') continue;

      const mentorLanguages = mentor.languages && typeof mentor.languages === 'object' ? mentor.languages : {};
      const techKeys = Array.from(
        new Set([...Object.keys(menteeLanguages), ...Object.keys(mentorLanguages)])
      );

      let dotProduct = 0;
      let magA = 0;
      let magB = 0;
      const matchingTech: string[] = [];

      for (const key of techKeys) {
        const valA = safeWeight(menteeLanguages[key]);
        const valB = safeWeight(mentorLanguages[key]);

        dotProduct += valA * valB;
        magA += valA * valA;
        magB += valB * valB;

        if (valA > 0 && valB > 0) {
          matchingTech.push(key);
        }
      }

      const magnitude = Math.sqrt(magA) * Math.sqrt(magB);
      const similarity = magnitude === 0 ? 0 : dotProduct / magnitude;
      const similarityPercent = Math.round(similarity * 100);

      results.push({
        mentorId: mentor.userId,
        mentorUsername: mentor.username,
        similarityScore: Number.isFinite(similarityPercent) ? similarityPercent : 0,
        matchingTech,
        experienceGap: Math.max(0, (mentor.experienceYears || 0) - (mentee.experienceYears || 0)),
      });
    }

    return results.sort((a, b) => b.similarityScore - a.similarityScore);
  }
}
