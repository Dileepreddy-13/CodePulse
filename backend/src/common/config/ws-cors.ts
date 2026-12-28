import { ConfigService } from '@nestjs/config';

export type WsCorsCallback = (err: Error | null, allow?: boolean) => void;

const DEFAULT_ALLOWED_ORIGINS = [
  'https://code-pulse-three.vercel.app',
];

const VERCEL_PREVIEW_PATTERN = /^https:\/\/code-pulse(-[a-zA-Z0-9-]+)?\.vercel\.app$/;
const LOCALHOST_PATTERN = /^http:\/\/localhost:\d+$/;

export function getAllowedWsOrigins(configService?: ConfigService): string[] {
  const corsOriginsRaw =
    configService?.get<string>('CORS_ORIGINS') ??
    process.env.CORS_ORIGINS ??
    '';
  const nodeEnv = configService?.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
  const frontendUrl =
    configService?.get<string>('FRONTEND_URL') ??
    process.env.FRONTEND_URL ??
    '';

  const envCorsOrigins = corsOriginsRaw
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
        ...DEFAULT_ALLOWED_ORIGINS,
        ...devDefaults,
        frontendUrl,
        ...envCorsOrigins,
      ].filter(Boolean),
    ),
  );
}

export function validateWsCorsOrigin(
  origin: string | undefined,
  callback: WsCorsCallback,
  configService?: ConfigService,
): void {
  if (!origin) {
    callback(null, true);
    return;
  }

  const nodeEnv = configService?.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
  const allowedOrigins = getAllowedWsOrigins(configService);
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

export const WS_CORS_OPTIONS = {
  origin: validateWsCorsOrigin,
  credentials: true,
};
