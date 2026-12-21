import { Injectable, LoggerService as INestLogger } from '@nestjs/common';
import { PiiRedactorService } from './pii-redactor.service';

export type LogLevel = 'log' | 'info' | 'error' | 'warn' | 'debug' | 'verbose';

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  verbose: 0,
  debug: 1,
  log: 2,
  info: 2,
  warn: 3,
  error: 4,
};

export interface FormattedLogEntry {
  level: LogLevel;
  service: string;
  requestId?: string;
  message: string;
  context?: string;
  timestamp: string;
  metadata?: unknown;
  sanitized: boolean;
}

export function resolveConfiguredLogLevel(raw?: string): LogLevel {
  const normalized = (raw ?? process.env.LOG_LEVEL ?? 'info')
    .trim()
    .toLowerCase();
  if (
    normalized === 'debug' ||
    normalized === 'info' ||
    normalized === 'log' ||
    normalized === 'warn' ||
    normalized === 'error' ||
    normalized === 'verbose'
  ) {
    return normalized;
  }
  return 'info';
}

export function shouldEmitLog(level: LogLevel, minLevel: LogLevel): boolean {
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[minLevel];
}

@Injectable()
export class LoggerService implements INestLogger {
  private static instance: LoggerService;

  constructor(private readonly piiRedactor: PiiRedactorService) {
    LoggerService.instance = this;
  }

  public static getInstance(): LoggerService | undefined {
    return LoggerService.instance;
  }

  log(message: any, ...optionalParams: any[]) {
    this.printLog('log', message, optionalParams);
  }

  error(message: any, ...optionalParams: any[]) {
    this.printLog('error', message, optionalParams);
  }

  warn(message: any, ...optionalParams: any[]) {
    this.printLog('warn', message, optionalParams);
  }

  debug?(message: any, ...optionalParams: any[]) {
    this.printLog('debug', message, optionalParams);
  }

  verbose?(message: any, ...optionalParams: any[]) {
    this.printLog('verbose', message, optionalParams);
  }

  /**
   * Internal pipeline: redacts PII and tokens before printing to output stream (console/Winston/Pino)
   */
  public formatLog(
    level: LogLevel,
    message: any,
    optionalParams: any[],
  ): FormattedLogEntry {
    const timestamp = new Date().toISOString();
    let context: string | undefined;
    let metadata: unknown;

    if (optionalParams.length > 0) {
      const lastParam = optionalParams[optionalParams.length - 1];
      if (typeof lastParam === 'string' && optionalParams.length === 1) {
        context = lastParam;
      } else {
        metadata = this.piiRedactor.redactObject(optionalParams);
      }
    }

    let sanitizedMessage: string;
    if (typeof message === 'string') {
      sanitizedMessage = this.piiRedactor.redactString(message).redactedText;
    } else if (typeof message === 'object') {
      sanitizedMessage = JSON.stringify(this.piiRedactor.redactObject(message));
    } else {
      sanitizedMessage = String(message);
    }

    let requestId: string | undefined;
    if (message && typeof message === 'object' && 'requestId' in message && typeof message.requestId === 'string') {
      requestId = message.requestId;
    } else if (
      optionalParams.length > 0 &&
      optionalParams[0] &&
      typeof optionalParams[0] === 'object' &&
      typeof optionalParams[0].requestId === 'string'
    ) {
      requestId = optionalParams[0].requestId;
    }

    const service = process.env.SERVICE_NAME?.trim() || 'codepulse-backend';

    return {
      level,
      service,
      ...(requestId ? { requestId } : {}),
      message: sanitizedMessage,
      context,
      timestamp,
      metadata,
      sanitized: true,
    };
  }

  private printLog(level: LogLevel, message: any, optionalParams: any[]) {
    const minLevel = resolveConfiguredLogLevel();
    if (!shouldEmitLog(level, minLevel)) {
      return;
    }
    const entry = this.formatLog(level, message, optionalParams);
    const jsonLine = JSON.stringify(entry);

    switch (level) {
      case 'error':
        console.error(jsonLine);
        break;
      case 'warn':
        console.warn(jsonLine);
        break;
      case 'debug':
      case 'verbose':
        console.debug(jsonLine);
        break;
      case 'log':
      case 'info':
      default:
        console.log(jsonLine);
        break;
    }
  }
}
