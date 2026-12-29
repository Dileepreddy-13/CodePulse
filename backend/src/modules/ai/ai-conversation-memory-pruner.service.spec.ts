import { AiConversationMemoryPrunerService, ChatMessage } from './ai-conversation-memory-pruner.service';

describe('AiConversationMemoryPrunerService', () => {
  let service: AiConversationMemoryPrunerService;

  beforeEach(() => {
    service = new AiConversationMemoryPrunerService();
  });

  it('rejects non-array messages and clones retained messages', () => {
    expect(() => service.pruneHistory(null as unknown as ChatMessage[])).toThrow();
    const input: ChatMessage[] = [
      { role: 'system', content: 'sys' },
      { role: 'user', content: 'hi' },
    ];
    const out = service.pruneHistory(input);
    expect(out).not.toBe(input);
    out[0].content = 'mutated';
    expect(input[0].content).toBe('sys');
  });

  it('preserves system messages and keeps last 6 non-system turns', () => {
    const msgs: ChatMessage[] = [
      { role: 'system', content: 'rules' },
      ...Array.from({ length: 8 }, (_, i) => ({ role: 'user' as const, content: `m${i}` })),
    ];
    const pruned = service.pruneHistory(msgs);
    expect(pruned.length).toBe(7);
    expect(pruned[0].role).toBe('system');
    expect(pruned[1].content).toBe('m2');
  });
});
