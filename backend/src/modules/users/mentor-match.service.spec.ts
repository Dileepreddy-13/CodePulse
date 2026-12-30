import { MentorMatchService, DeveloperVector } from './mentor-match.service';

describe('MentorMatchService', () => {
  let service: MentorMatchService;

  beforeEach(() => {
    service = new MentorMatchService();
  });

  it('ignores NaN or negative language weights without producing NaN similarityScore', () => {
    const mentee: DeveloperVector = {
      userId: 'u1',
      username: 'mentee',
      role: 'MENTEE',
      languages: { TypeScript: 0.9, Rust: Number.NaN },
      experienceYears: 1,
      availableHoursPerWeek: 10,
    };
    const mentors: DeveloperVector[] = [
      {
        userId: 'm1',
        username: 'm1',
        role: 'MENTOR',
        languages: { TypeScript: 0.9, Rust: -5 },
        experienceYears: 5,
        availableHoursPerWeek: 5,
      },
    ];

    const matches = service.findBestMatches(mentee, mentors);
    expect(matches.length).toBe(1);
    expect(Number.isFinite(matches[0].similarityScore)).toBe(true);
    expect(matches[0].similarityScore).toBe(100);
  });
});
