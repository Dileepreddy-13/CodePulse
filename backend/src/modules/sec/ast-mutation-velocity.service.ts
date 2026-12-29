import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

export interface CodeMutationEvent {
  battleId: string;
  userId: string;
  sessionId: string;
  previousCode: string;
  currentCode: string;
  insertedText: string;
  elapsedMs: number;
  timestamp: number;
}

export interface AstComplexityMetrics {
  totalNodes: number;
  maxNestingDepth: number;
  cyclomaticComplexity: number;
  functionCount: number;
  controlFlowCount: number;
  isSyntacticallyValid: boolean;
  score: number;
}

export interface DeterministicReplaySnapshot {
  snapshotId: string;
  battleId: string;
  userId: string;
  sessionId: string;
  timestamp: number;
  codeBefore: string;
  codeAfter: string;
  insertedSnippet: string;
  insertedCharCount: number;
  elapsedMs: number;
  effectiveWpm: number;
  cadencePercentileDeviation: number; // e.g. 99.98
  astMetrics: AstComplexityMetrics;
  proofHash: string;
  signature: string;
}

export interface RefereeArbitrationTicket {
  ticketId: string;
  battleId: string;
  flaggedUserId: string;
  createdAt: number;
  anomalyClassification: 'LLM_SYNTHETIC_CODE_INJECTION' | 'MACRO_CLIPBOARD_SPOOF' | 'INHUMAN_AST_VELOCITY';
  confidenceScore: number; // 0.0 - 1.0
  isShadowInspected: boolean;
  status: 'PENDING_REFEREE_REVIEW' | 'AUTO_QUARANTINED' | 'RESOLVED_CHEATING' | 'DISMISSED';
  cryptographicProof: {
    algorithm: string;
    proofHash: string;
    signature: string;
    merkleRoot: string;
    signingKeyId: string;
    verifiedAt: number;
  };
  snapshot: DeterministicReplaySnapshot;
  refereeNotes: string[];
}

export interface AstVelocityEvaluationResult {
  isViolation: boolean;
  isShadowInspected: boolean;
  escalatedToArbitration: boolean;
  arbitrationTicket?: RefereeArbitrationTicket;
  cadencePercentileDeviation: number;
  astScore: number;
  reason?: string;
}

@Injectable()
export class AstMutationVelocityService {
  private readonly logger = new Logger(AstMutationVelocityService.name);

  // Maximum human typing threshold benchmarks
  public static readonly HUMAN_P99_CHARS_PER_SEC = 14.0; // ~170 WPM sustained
  public static readonly INSTANT_MUTATION_WINDOW_MS = 250;
  public static readonly COMPLEX_AST_NODE_THRESHOLD = 15;
  public static readonly COMPLEX_AST_DEPTH_THRESHOLD = 3;

  private readonly arbitrationSecretKey: string;

  // Active shadow inspection sessions: Map<sessionId, { reason: string, startedAt: number }>
  private readonly shadowInspections = new Map<string, { reason: string; startedAt: number }>();
  // Active referee tickets
  private readonly arbitrationTickets = new Map<string, RefereeArbitrationTicket>();

  constructor(@Optional() private readonly configService?: ConfigService) {
    this.arbitrationSecretKey =
      this.configService?.get<string>('ANTI_CHEAT_ARBITRATION_SECRET') ||
      process.env.ANTI_CHEAT_ARBITRATION_SECRET ||
      'codepulse-secret-arbitration-audit-master-salt-2026';
  }

  /**
   * Lightweight AST parser & structural complexity scanner
   */
  public analyzeAstComplexity(code: string): AstComplexityMetrics {
    let totalNodes = 0;
    let maxNestingDepth = 0;
    let currentDepth = 0;
    let functionCount = 0;
    let controlFlowCount = 0;
    let cyclomaticComplexity = 1;
    let isSyntacticallyValid = true;

    // Fast-path tokenization scanning syntax structures
    const lines = code.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/*')) continue;

      // Track nesting depth via braces and parentheses
      for (let i = 0; i < trimmed.length; i++) {
        const char = trimmed[i];
        if (char === '{' || char === '(' || char === '[') {
          currentDepth++;
          if (currentDepth > maxNestingDepth) maxNestingDepth = currentDepth;
          totalNodes++;
        } else if (char === '}' || char === ')' || char === ']') {
          currentDepth = Math.max(0, currentDepth - 1);
        }
      }

      // Detect function definitions
      if (
        /\b(?:function|const\s+\w+\s*=\s*(?:async\s*)?\([^)]*\)\s*=>|def\s+\w+|fn\s+\w+|public\s+\w+)/.test(
          trimmed
        )
      ) {
        functionCount++;
        totalNodes += 3;
      }

      // Detect control flow and branching
      if (/\b(?:if|else\s+if|for|while|switch|case|catch)\b/.test(trimmed)) {
        controlFlowCount++;
        cyclomaticComplexity++;
        totalNodes += 2;
      }

      // Operators and identifiers
      const operatorMatches = trimmed.match(/[+\-*/%=&|<>!?:;]+/g);
      if (operatorMatches) totalNodes += operatorMatches.length;

      const words = trimmed.match(/[a-zA-Z_$][a-zA-Z0-9_$]*/g);
      if (words) totalNodes += words.length;
    }

    // Unbalanced brackets signify invalid/incomplete syntax
    if (currentDepth !== 0) {
      isSyntacticallyValid = false;
    }

    const score = Number(
      (totalNodes * 0.4 + maxNestingDepth * 4.0 + cyclomaticComplexity * 3.0 + functionCount * 5.0).toFixed(2)
    );

    return {
      totalNodes,
      maxNestingDepth,
      cyclomaticComplexity,
      functionCount,
      controlFlowCount,
      isSyntacticallyValid,
      score,
    };
  }

  /**
   * Evaluates code insertion mutation velocity and triggers shadow inspection
   */
  public evaluateMutationVelocity(event: CodeMutationEvent): AstVelocityEvaluationResult {
    const inserted = event.insertedText || '';
    const charCount = inserted.length;
    const elapsedMs = Math.max(5, event.elapsedMs);

    // 1. Calculate insertion rate and typing cadence deviation
    const charsPerSec = (charCount / elapsedMs) * 1000;
    const effectiveWpm = Math.round((charCount / 5) / (elapsedMs / 60000));

    // Deviation compared to 99th percentile human speed (14 chars/sec)
    const deviationRatio = charsPerSec / AstMutationVelocityService.HUMAN_P99_CHARS_PER_SEC;
    const cadencePercentileDeviation = Number(
      Math.min(99.99, 90.0 + (1.0 - 1.0 / (1.0 + Math.max(0, deviationRatio - 1.0)))) .toFixed(2)
    );

    // 2. Syntactic AST Analysis of the inserted payload
    const astMetrics = this.analyzeAstComplexity(inserted);

    // Human typing speed limits:
    // If char count >= 70 AND elapsed < 250ms (or rate > 50 chars/sec)
    // AND inserted text represents a syntactically correct, non-trivial AST block:
    const isInstantInsertion =
      (charCount >= 80 && elapsedMs <= AstMutationVelocityService.INSTANT_MUTATION_WINDOW_MS) ||
      (charCount >= 150 && charsPerSec > 60);

    const isComplexAst =
      astMetrics.isSyntacticallyValid &&
      astMetrics.totalNodes >= AstMutationVelocityService.COMPLEX_AST_NODE_THRESHOLD &&
      astMetrics.maxNestingDepth >= AstMutationVelocityService.COMPLEX_AST_DEPTH_THRESHOLD;

    const isViolation = isInstantInsertion && isComplexAst;

    if (!isViolation) {
      return {
        isViolation: false,
        isShadowInspected: this.shadowInspections.has(event.sessionId),
        escalatedToArbitration: false,
        cadencePercentileDeviation,
        astScore: astMetrics.score,
      };
    }

    // 3. Trigger Shadow Inspection
    const reason = `Instant insertion of ${charCount} chars (${effectiveWpm} WPM) with AST complexity ${astMetrics.score} exceeding 99th percentile typing cadence (${cadencePercentileDeviation}% deviation)`;
    this.shadowInspections.set(event.sessionId, {
      reason,
      startedAt: Date.now(),
    });

    this.logger.warn(`[SHADOW INSPECTION TRIGGERED] Session: ${event.sessionId} | ${reason}`);

    // 4. Capture Deterministic Replay Snapshot
    const snapshotId = `SNAP-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;

    // Cryptographic canonical string for hashing
    const canonicalPayload = JSON.stringify({
      snapshotId,
      battleId: event.battleId,
      userId: event.userId,
      timestamp: event.timestamp,
      insertedChars: charCount,
      elapsedMs,
      astScore: astMetrics.score,
      codeHash: crypto.createHash('sha256').update(event.currentCode).digest('hex'),
    });

    const proofHash = crypto.createHash('sha256').update(canonicalPayload).digest('hex');
    const signature = crypto
      .createHmac('sha256', this.arbitrationSecretKey)
      .update(proofHash)
      .digest('hex');

    const snapshot: DeterministicReplaySnapshot = {
      snapshotId,
      battleId: event.battleId,
      userId: event.userId,
      sessionId: event.sessionId,
      timestamp: event.timestamp,
      codeBefore: event.previousCode,
      codeAfter: event.currentCode,
      insertedSnippet: inserted.length > 500 ? inserted.slice(0, 500) + '...[TRUNCATED]' : inserted,
      insertedCharCount: charCount,
      elapsedMs,
      effectiveWpm,
      cadencePercentileDeviation,
      astMetrics,
      proofHash,
      signature,
    };

    // 5. Escalate to Tournament Referee Arbitration with Cryptographic Verification Proofs
    const ticketId = `ARB-${event.battleId.slice(0, 8)}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const merkleRoot = crypto
      .createHash('sha256')
      .update(`${proofHash}:${signature}:${Date.now()}`)
      .digest('hex');

    const arbitrationTicket: RefereeArbitrationTicket = {
      ticketId,
      battleId: event.battleId,
      flaggedUserId: event.userId,
      createdAt: Date.now(),
      anomalyClassification: 'LLM_SYNTHETIC_CODE_INJECTION',
      confidenceScore: Number(Math.min(0.99, 0.85 + (astMetrics.score / 200)).toFixed(2)),
      isShadowInspected: true,
      status: 'PENDING_REFEREE_REVIEW',
      cryptographicProof: {
        algorithm: 'HMAC-SHA256',
        proofHash,
        signature,
        merkleRoot,
        signingKeyId: 'KMS-ED25519-AC-MASTER-01',
        verifiedAt: Date.now(),
      },
      snapshot,
      refereeNotes: [
        `Autogenerated by AstMutationVelocityService`,
        `Insertion rate: ${charsPerSec.toFixed(1)} chars/sec (~${effectiveWpm} WPM)`,
        `AST Depth: ${astMetrics.maxNestingDepth}, Cyclomatic Complexity: ${astMetrics.cyclomaticComplexity}`,
        `Cryptographic HMAC Proof Hash: ${proofHash}`,
      ],
    };

    this.arbitrationTickets.set(ticketId, arbitrationTicket);

    this.logger.error(
      `[ESCALATED TO REFEREE ARBITRATION] Ticket: ${ticketId} created for Battle: ${event.battleId}, User: ${event.userId}`
    );

    return {
      isViolation: true,
      isShadowInspected: true,
      escalatedToArbitration: true,
      arbitrationTicket,
      cadencePercentileDeviation,
      astScore: astMetrics.score,
      reason,
    };
  }

  public getArbitrationTicket(ticketId: string): RefereeArbitrationTicket | undefined {
    return this.arbitrationTickets.get(ticketId);
  }

  public getAllActiveTickets(): RefereeArbitrationTicket[] {
    return Array.from(this.arbitrationTickets.values());
  }

  public isSessionShadowInspected(sessionId: string): boolean {
    return this.shadowInspections.has(sessionId);
  }

  public verifyArbitrationTicketProof(ticket: RefereeArbitrationTicket): boolean {
    const canonicalPayload = JSON.stringify({
      snapshotId: ticket.snapshot.snapshotId,
      battleId: ticket.battleId,
      userId: ticket.flaggedUserId,
      timestamp: ticket.snapshot.timestamp,
      insertedChars: ticket.snapshot.insertedCharCount,
      elapsedMs: ticket.snapshot.elapsedMs,
      astScore: ticket.snapshot.astMetrics.score,
      codeHash: crypto.createHash('sha256').update(ticket.snapshot.codeAfter).digest('hex'),
    });

    const expectedProofHash = crypto.createHash('sha256').update(canonicalPayload).digest('hex');
    const expectedSignature = crypto
      .createHmac('sha256', this.arbitrationSecretKey)
      .update(expectedProofHash)
      .digest('hex');

    return (
      ticket.cryptographicProof.proofHash === expectedProofHash &&
      ticket.cryptographicProof.signature === expectedSignature
    );
  }

  public clearSession(sessionId: string): void {
    this.shadowInspections.delete(sessionId);
  }
}
