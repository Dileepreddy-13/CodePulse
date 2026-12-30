/**
 * Weighted Mentor-Mentee Matching Algorithm (Issue #8551)
 */

export interface MentorProfile {
  id: string;
  name: string;
  skills: string[];
  timezoneOffsetHours: number;
  available: boolean;
  activeMentees: number;
  maxMentees: number;
}

export interface MenteeRequest {
  id: string;
  desiredSkills: string[];
  timezoneOffsetHours: number;
}

export interface MentorMatchResult {
  mentor: MentorProfile;
  score: number;
  skillOverlap: string[];
  timezoneDiffHours: number;
}

/**
 * Ranks available mentors deterministically by skill overlap (70%), timezone
 * proximity (20%), and remaining capacity (10%), excluding unavailable or full mentors.
 */
export function rankMentorMatches(
  mentee: MenteeRequest,
  mentors: MentorProfile[],
): MentorMatchResult[] {
  const desired = new Set(mentee.desiredSkills.map((s) => s.trim().toLowerCase()));

  const results: MentorMatchResult[] = [];

  for (const mentor of mentors) {
    if (!mentor.available || mentor.activeMentees >= mentor.maxMentees || mentor.maxMentees <= 0) {
      continue;
    }

    const mentorSkills = mentor.skills.map((s) => s.trim().toLowerCase());
    const skillOverlap = mentorSkills.filter((s) => desired.has(s));
    const skillScore = desired.size === 0 ? 0 : (skillOverlap.length / desired.size) * 70;

    const tzDiff = Math.abs(mentor.timezoneOffsetHours - mentee.timezoneOffsetHours);
    const wrappedDiff = Math.min(tzDiff, 24 - tzDiff);
    const tzScore = Math.max(0, (1 - wrappedDiff / 12) * 20);

    const capacityRatio = (mentor.maxMentees - mentor.activeMentees) / mentor.maxMentees;
    const capacityScore = capacityRatio * 10;

    results.push({
      mentor,
      score: Number((skillScore + tzScore + capacityScore).toFixed(2)),
      skillOverlap,
      timezoneDiffHours: wrappedDiff,
    });
  }

  return [...results].sort(
    (a, b) => b.score - a.score || a.mentor.id.localeCompare(b.mentor.id),
  );
}
