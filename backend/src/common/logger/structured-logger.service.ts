import { AsyncLocalStorage } from 'async_hooks';
import * as os from 'os';
import { Injectable, LoggerService, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { trace } from '@opentelemetry/api';
import { PiiRedactorService } from '../logging/pii-redactor.service';

export type LogSeverityName =
  | 'FATAL'
  | 'ERROR'
  | 'WARN'
  | 'INFO'
  | 'DEBUG'
  | 'VERBOSE';

export interface LogCorrelationContext {
  traceId?: string;
  spanId?: string;
  userId?: string;
  requestId?: string;
  connectionId?: string;
}

export interface Rfc5424LogRecord {
  version: 1;
  timestamp: string;
  severityCode: number;
  level: LogSeverityName;
  facility: string;
  service: string;
  hostname: string;
  pid: number;
  context: string;
  traceId: string;
  spanId: string;
  userId?: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface LogCliQueryPreset {
  name: string;
  description: string;
  logql: string;
  command: string;
}

/**
 * RFC 5424 syslog severity levels mapped from NestJS logger levels.
 * 2=CRITICAL(FATAL), 3=ERROR, 4=WARNING, 6=INFO, 7=DEBUG
 */
const RFC5424_SEVERITY_MAP: Record<LogSeverityName, number> = {
  FATAL: 2,
  ERROR: 3,
  WARN: 4,
  INFO: 6,
  DEBUG: 7,
  VERBOSE: 7,
};

const correlationStorage = new AsyncLocalStorage<LogCorrelationContext>();

/**
 * Centralized RFC 5424 JSON structured logger with OpenTelemetry / AsyncLocalStorage
 * trace correlation, automatic PII redaction, and Loki-ready output streams.
 */
@Injectable()
export class StructuredLoggerService implements LoggerService {
  private readonly piiRedactor: PiiRedactorService;
  private readonly serviceName: string;
  private readonly hostname: string;
  private readonly writer: (line: string, isError: boolean) => void;

  constructor(
    @Optional() piiRedactor?: PiiRedactorService,
    @Optional() serviceName?: string,
    @Optional() writer?: (line: string, isError: boolean) => void,
    @Optional() configService?: ConfigService,
  ) {
    this.piiRedactor = piiRedactor ?? new PiiRedactorService();
    this.serviceName =
      serviceName ??
      configService?.get<string>('SERVICE_NAME') ??
      process.env.SERVICE_NAME ??
      'codepulse-backend';
    this.hostname = os.hostname();
    this.writer =
      writer ??
      ((line: string, isError: boolean) => {
        const stream = isError ? process.stderr : process.stdout;
        stream.write(`${line}\n`);
      });
  }

  /**
   * Executes an async or synchronous callback within a bound correlation context.
   */
  runWithContext<T>(context: LogCorrelationContext, fn: () => T): T {
    const parent = correlationStorage.getStore() ?? {};
    return correlationStorage.run({ ...parent, ...context }, fn);
  }

  /**
   * Updates fields on the current AsyncLocalStorage correlation context if active.
   */
  setContextFields(fields: Partial<LogCorrelationContext>): void {
    const store = correlationStorage.getStore();
    if (store) {
      Object.assign(store, fields);
    }
  }

  /**
   * Returns active correlation IDs from AsyncLocalStorage merged with the active OpenTelemetry span.
   */
  getCorrelationContext(): Required<Pick<LogCorrelationContext, 'traceId' | 'spanId'>> &
    Omit<LogCorrelationContext, 'traceId' | 'spanId'> {
    const store = correlationStorage.getStore() ?? {};
    const activeSpanContext = trace.getActiveSpan()?.spanContext();

    return {
      ...store,
      traceId: store.traceId || activeSpanContext?.traceId || '',
      spanId: store.spanId || activeSpanContext?.spanId || '',
    };
  }

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('INFO', message, optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('ERROR', message, optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('WARN', message, optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('DEBUG', message, optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('VERBOSE', message, optionalParams);
  }

  fatal(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('FATAL', message, optionalParams);
  }

  /**
   * Formats and returns a sanitized RFC 5424 structured JSON log record without writing.
   */
  formatRecord(
    level: LogSeverityName,
    message: unknown,
    context?: string,
    metadata?: Record<string, unknown>,
  ): Rfc5424LogRecord {
    const correlation = this.getCorrelationContext();
    const rawMessage =
      message instanceof Error
        ? `${message.name}: ${message.message}`
        : typeof message === 'string'
          ? message
          : JSON.stringify(message);

    const sanitizedMessage = this.piiRedactor.redactString(rawMessage).redactedText;

    const mergedMeta: Record<string, unknown> = {
      ...(metadata ?? {}),
    };
    if (correlation.requestId && mergedMeta.requestId === undefined) {
      mergedMeta.requestId = correlation.requestId;
    }
    if (correlation.connectionId && mergedMeta.connectionId === undefined) {
      mergedMeta.connectionId = correlation.connectionId;
    }
    if (message instanceof Error && message.stack) {
      mergedMeta.stack = this.piiRedactor.redactString(message.stack).redactedText;
    }

    const sanitizedMetadata =
      Object.keys(mergedMeta).length > 0
        ? this.piiRedactor.redactObject(mergedMeta)
        : undefined;

    return {
      version: 1,
      timestamp: new Date().toISOString(),
      severityCode: RFC5424_SEVERITY_MAP[level],
      level,
      facility: 'local0',
      service: this.serviceName,
      hostname: this.hostname,
      pid: process.pid,
      context: context || 'Application',
      traceId: correlation.traceId,
      spanId: correlation.spanId,
      ...(correlation.userId ? { userId: correlation.userId } : {}),
      message: sanitizedMessage,
      ...(sanitizedMetadata ? { metadata: sanitizedMetadata } : {}),
    };
  }

  /**
   * Pre-configured Grafana LogCLI / LogQL search queries for production monitoring.
   */
  getGrafanaLogCliQueries(): LogCliQueryPreset[] {
    return [
      {
        name: 'error-rate-5m',
        description: '5xx and ERROR/FATAL log rate over a 5-minute sliding window',
        logql: `sum(rate({service="${this.serviceName}"} | json | level=~"ERROR|FATAL" [5m])) by (context)`,
        command: `logcli query 'sum(rate({service="${this.serviceName}"} | json | level=~"ERROR|FATAL" [5m])) by (context)'`,
      },
      {
        name: 'trace-correlation',
        description: 'Correlate every backend and gateway log line for a distributed traceId',
        logql: `{service="${this.serviceName}"} | json | traceId="<TRACE_ID>"`,
        command: `logcli query '{service="${this.serviceName}"} | json | traceId="<TRACE_ID>"' --limit=200`,
      },
      {
        name: 'websocket-disconnects',
        description: 'Track WebSocket battle disconnects and reconnection anomalies by userId',
        logql: `{service="${this.serviceName}", context=~"BattlesGateway|BattleRoomGateway"} | json | level=~"WARN|ERROR"`,
        command: `logcli query '{service="${this.serviceName}", context=~"BattlesGateway|BattleRoomGateway"} | json | level=~"WARN|ERROR"'`,
      },
    ];
  }

  private emit(
    level: LogSeverityName,
    message: unknown,
    optionalParams: unknown[],
  ): void {
    const { context, metadata } = this.extractParams(level, optionalParams);
    const record = this.formatRecord(level, message, context, metadata);
    const isError = level === 'ERROR' || level === 'FATAL';
    this.writer(JSON.stringify(record), isError);
  }

  private extractParams(
    level: LogSeverityName,
    optionalParams: unknown[],
  ): { context?: string; metadata?: Record<string, unknown> } {
    if (optionalParams.length === 0) {
      return {};
    }

    const params = [...optionalParams];
    let context: string | undefined;
    let metadata: Record<string, unknown> | undefined;

    const last = params[params.length - 1];
    if (typeof last === 'string') {
      context = params.pop() as string;
    }

    if (level === 'ERROR' && typeof params[0] === 'string' && !context) {
      metadata = { stack: params.shift() };
    } else if (level === 'ERROR' && params.length === 1 && typeof params[0] === 'string') {
      metadata = { stack: params[0] };
      params.shift();
    }

    for (const item of params) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        metadata = { ...(metadata ?? {}), ...(item as Record<string, unknown>) };
      } else if (item !== undefined) {
        metadata = { ...(metadata ?? {}), extra: item };
      }
    }

    return { context, metadata };
  }
}
