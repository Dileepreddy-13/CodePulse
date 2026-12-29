import { LoggerService, shouldEmitLog } from './logger.service';
import { PiiRedactorService } from './pii-redactor.service';

describe('LoggerService (structured JSON + LOG_LEVEL)', () => {
  const originalLevel = process.env.LOG_LEVEL;

  afterEach(() => {
    if (originalLevel === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = originalLevel;
    jest.restoreAllMocks();
  });

  it('emits structured JSON containing level, service, timestamp, and requestId', () => {
    process.env.LOG_LEVEL = 'debug';
    const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const logger = new LoggerService(new PiiRedactorService());

    logger.log('request handled', { requestId: 'req-123' }, 'TestCtx');

    expect(spy).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(spy.mock.calls[0][0] as string);
    expect(parsed.level).toBe('log');
    expect(parsed.service).toBe('codepulse-backend');
    expect(parsed.requestId).toBe('req-123');
    expect(parsed.timestamp).toBeTruthy();
    expect(parsed.message).toBe('request handled');
    expect(parsed.sanitized).toBe(true);
  });

  it('suppresses logs below configured LOG_LEVEL', () => {
    process.env.LOG_LEVEL = 'warn';
    const debugSpy = jest.spyOn(console, 'debug').mockImplementation(() => undefined);
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    const logger = new LoggerService(new PiiRedactorService());
    logger.debug?.('hidden debug');
    logger.log('hidden info');
    logger.warn('visible warn');
    logger.error('visible error');

    expect(debugSpy).not.toHaveBeenCalled();
    expect(logSpy).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it('evaluates level priorities consistently', () => {
    expect(shouldEmitLog('debug', 'info')).toBe(false);
    expect(shouldEmitLog('info', 'info')).toBe(true);
    expect(shouldEmitLog('warn', 'error')).toBe(false);
    expect(shouldEmitLog('error', 'error')).toBe(true);
  });
});
