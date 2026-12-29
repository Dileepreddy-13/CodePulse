import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions, Server } from 'socket.io';
import { INestApplicationContext, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const VERCEL_PREVIEW_PATTERN = /^https:\/\/code-pulse(-[a-zA-Z0-9-]+)?\.vercel\.app$/;
const LOCALHOST_PATTERN = /^http:\/\/localhost:\d+$/;

export class RedisIoAdapter extends IoAdapter {
  private readonly redisLogger = new Logger(RedisIoAdapter.name);
  private readonly configService?: ConfigService;

  constructor(app: INestApplicationContext) {
    super(app);
    try {
      this.configService = app.get(ConfigService, { strict: false });
    } catch {
      this.configService = undefined;
    }
  }

  public getAllowedOrigins(): string[] {
    const corsEnv =
      this.configService?.get<string>('CORS_ORIGINS') ?? '';
    const frontendUrl =
      this.configService?.get<string>('FRONTEND_URL') ?? '';
    const nodeEnv =
      this.configService?.get<string>('NODE_ENV');

    const configured = corsEnv
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);

    const devDefaults =
      nodeEnv === 'production'
        ? []
        : ['http://localhost:3000', 'http://localhost:3001'];

    return Array.from(
      new Set(
        [
          'https://code-pulse-three.vercel.app',
          ...devDefaults,
          frontendUrl,
          ...configured,
        ].filter(Boolean),
      ),
    );
  }

  public validateOrigin(
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void,
  ): void {
    if (!origin) {
      callback(null, true);
      return;
    }

    const nodeEnv =
      this.configService?.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
    const allowedOrigins = this.getAllowedOrigins();

    if (
      allowedOrigins.includes(origin) ||
      VERCEL_PREVIEW_PATTERN.test(origin) ||
      (nodeEnv !== 'production' && LOCALHOST_PATTERN.test(origin))
    ) {
      callback(null, true);
      return;
    }

    callback(null, false);
  }

  createIOServer(port: number, options?: ServerOptions): Server {
    const server: Server = super.createIOServer(port, {
      ...options,
      cors: {
        origin: (
          origin: string | undefined,
          callback: (err: Error | null, allow?: boolean) => void,
        ) => this.validateOrigin(origin, callback),
        methods: ['GET', 'POST'],
        credentials: true,
      },
      pingInterval: 10000,
      pingTimeout: 5000,
    });

    this.redisLogger.log(
      'Redis Pub/Sub WebSocket adapter initialized with restricted CORS allowlist',
    );
    return server;
  }
}
