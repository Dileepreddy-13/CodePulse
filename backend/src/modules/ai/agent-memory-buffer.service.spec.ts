import { AgentMemoryBuffer } from './agent-memory-buffer.service';

describe('AgentMemoryBuffer', () => {
  let buffer: AgentMemoryBuffer;

  beforeEach(() => {
    buffer = new AgentMemoryBuffer();
  });

  it('rejects blank userId and hintGiven', () => {
    expect(() => buffer.recordMistake('', 'syntax', 'check semi')).toThrow();
    expect(() => buffer.recordMistake('u1', 'syntax', '')).toThrow();
  });

  it('returns cloned records from getTopMistakes so external mutations do not corrupt state', () => {
    buffer.recordMistake('u1', 'syntax', 'missing brace');
    const top = buffer.getTopMistakes('u1');
    top[0].frequency = 999;
    expect(buffer.getTopMistakes('u1')[0].frequency).toBe(1);
  });
});
