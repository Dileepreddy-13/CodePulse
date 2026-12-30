/**
 * Architecture Service: Interactive API Documentation Try-It-Out Runner
 * Subsystem: Developer Experience & Sandbox API Testing
 */

import { randomUUID } from 'node:crypto';

export interface TestExecutionResult {
  allowed: boolean;
  mocked: boolean;
  status: number;
  data: unknown;
}

export class ApiDocumentationTryItOutService {
  private readonly sandboxTokens = new Set<string>();
  private readonly maxSandboxTokens = 10000;

  public issueSandboxToken(): string {
    const token = `sandbox_tok_${randomUUID()}`;
    if (this.sandboxTokens.size >= this.maxSandboxTokens) {
      const oldest = this.sandboxTokens.values().next().value;
      if (oldest !== undefined) this.sandboxTokens.delete(oldest);
    }
    this.sandboxTokens.add(token);
    return token;
  }

  public executeTestRequest(token: string, endpoint: string, method: string): TestExecutionResult {
    if (!this.sandboxTokens.has(token)) {
      return { allowed: false, mocked: false, status: 401, data: { error: 'Invalid sandbox test token' } };
    }

    return {
      allowed: true,
      mocked: true,
      status: 200,
      data: { message: `Mock response for ${method} ${endpoint}`, timestamp: Date.now() }
    };
  }
}
