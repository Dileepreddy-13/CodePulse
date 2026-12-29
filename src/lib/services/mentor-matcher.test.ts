import { describe, expect, it } from 'vitest';
import { rankMentorMatches, type MentorProfile } from './mentor-matcher';

describe('Weighted Mentor-Mentee Matcher (#8551)', () => {
  const mentors: MentorProfile[] = [
    {
      id: 'm-full',
      name: 'Full Mentor',
      skills: ['TypeScript', 'NestJS'],
      timezoneOffsetHours: 5.5,
      available: true,
      activeMentees: 3,
      maxMentees: 3,
    },
    {
      id: 'm-unavail',
      name: 'Unavailable Mentor',
      skills: ['TypeScript', 'NestJS'],
      timezoneOffsetHours: 5.5,
      available: false,
      activeMentees: 0,
      maxMentees: 5,
    },
    {
      id: 'm-best',
      name: 'Best Mentor',
      skills: ['TypeScript', 'NestJS', 'Prisma'],
      timezoneOffsetHours: 5.5,
      available: true,
      activeMentees: 0,
      maxMentees: 4,
    },
    {
      id: 'm-partial',
      name: 'Partial Mentor',
      skills: ['TypeScript'],
      timezoneOffsetHours: -5,
      available: true,
      activeMentees: 2,
      maxMentees: 4,
    },
  ];

  it('excludes unavailable or full mentors and ranks matches deterministically', () => {
    const matches = rankMentorMatches(
      { id: 'mentee-1', desiredSkills: ['TypeScript', 'NestJS'], timezoneOffsetHours: 5.5 },
      mentors,
    );
    expect(matches.map((m) => m.mentor.id)).toEqual(['m-best', 'm-partial']);
    expect(matches[0].score).toBeGreaterThan(matches[1].score);
    expect(matches[0].skillOverlap).toEqual(['typescript', 'nestjs']);
  });
});
