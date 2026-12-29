import { describe, expect, it } from 'vitest';
import {
  isValidQueueJobPriority,
  parseQueueJobPriority,
} from './queue-priority';

describe('Queue Job Priority Validation (#8510)', () => {
  it('validates allowed priority levels and rejects invalid values', () => {
    expect(isValidQueueJobPriority('critical')).toBe(true);
    expect(parseQueueJobPriority('HIGH')).toBe('high');
    expect(isValidQueueJobPriority('urgent')).toBe(false);
    expect(() => parseQueueJobPriority('urgent')).toThrow('Invalid queue job priority');
  });
});
