import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class AiTokenQuotaLimiterService {
  private readonly logger = new Logger(AiTokenQuotaLimiterService.name);
  private userBalances = new Map<string, number>();
  private readonly maxUsers = 10000;

  public checkAndDebit(userId: string, requestedTokens: number, maxAllowance = 10000): { allowed: boolean; remainingTokens: number } {
    const current = this.userBalances.get(userId) ?? maxAllowance;
    if (current >= requestedTokens) {
      const remaining = current - requestedTokens;
      if (!this.userBalances.has(userId) && this.userBalances.size >= this.maxUsers) {
        const oldest = this.userBalances.keys().next().value;
        if (oldest !== undefined) this.userBalances.delete(oldest);
      }
      this.userBalances.set(userId, remaining);
      return { allowed: true, remainingTokens: remaining };
    }
    this.logger.warn(`Token quota exceeded for user ${userId} (${requestedTokens} > ${current})`);
    return { allowed: false, remainingTokens: current };
  }
}
