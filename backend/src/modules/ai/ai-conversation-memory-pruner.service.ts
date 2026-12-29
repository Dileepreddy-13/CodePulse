import { Injectable, Logger } from '@nestjs/common';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

@Injectable()
export class AiConversationMemoryPrunerService {
  private readonly logger = new Logger(AiConversationMemoryPrunerService.name);
  private readonly maxRetainedTurns = 6;

  public pruneHistory(messages: ChatMessage[]): ChatMessage[] {
    if (!Array.isArray(messages)) {
      throw new Error('messages must be an array');
    }

    const validMessages = messages.filter(
      (m): m is ChatMessage => Boolean(m && typeof m === 'object' && typeof m.role === 'string' && typeof m.content === 'string')
    );
    const system = validMessages.filter((m) => m.role === 'system');
    const nonSystem = validMessages.filter((m) => m.role !== 'system');

    if (nonSystem.length > this.maxRetainedTurns) {
      this.logger.log(`Pruned conversation history from ${nonSystem.length} to ${this.maxRetainedTurns} turns.`);
      return [...system, ...nonSystem.slice(-this.maxRetainedTurns)].map((m) => ({ ...m }));
    }
    return [...system, ...nonSystem].map((m) => ({ ...m }));
  }
}
