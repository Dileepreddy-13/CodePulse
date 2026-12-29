/**
 * Strict Queue Job Priority Validator (Issue #8510)
 */

export const QUEUE_JOB_PRIORITIES = ['low', 'normal', 'high', 'critical'] as const;
export type QueueJobPriority = (typeof QUEUE_JOB_PRIORITIES)[number];

export function isValidQueueJobPriority(value: unknown): value is QueueJobPriority {
  return (
    typeof value === 'string' &&
    QUEUE_JOB_PRIORITIES.includes(value.trim().toLowerCase() as QueueJobPriority)
  );
}

export function parseQueueJobPriority(value: unknown): QueueJobPriority {
  if (typeof value !== 'string') {
    throw new Error(`Invalid queue job priority: expected string`);
  }
  const normalized = value.trim().toLowerCase();
  if (!QUEUE_JOB_PRIORITIES.includes(normalized as QueueJobPriority)) {
    throw new Error(
      `Invalid queue job priority "${value}". Expected one of: ${QUEUE_JOB_PRIORITIES.join(', ')}`,
    );
  }
  return normalized as QueueJobPriority;
}
