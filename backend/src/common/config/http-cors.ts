import { ConfigService } from '@nestjs/config';

const VERCEL_PREVIEW_PATTERN = /^https:\/\/code-pulse(-[a-zA-Z0-9-]+)?\.vercel\.app$/;
const LOCALHOST_PATTERN = /^http:\/\/localhost:\d+$/;

export function isAllowedHttpOrigin(
  origin: string | undefined,
  nodeEnv?: string,
  frontendUrl?: string,
  configService?: ConfigService,
): boolean {
  if (!origin) {
    return true;
  }

  const effectiveNodeEnv =
    nodeEnv ?? configService?.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
  const effectiveFrontendUrl =
    frontendUrl ??
    configService?.get<string>('FRONTEND_URL') ??
    process.env.FRONTEND_URL;

  const isProd = effectiveNodeEnv === 'production';
  const allowedOrigins = [
    'https://code-pulse-three.vercel.app',
    ...(isProd ? [] : ['http://localhost:3000', 'http://localhost:3001']),
    effectiveFrontendUrl,
  ].filter(Boolean) as string[];

  if (
    allowedOrigins.includes(origin) ||
    origin === 'https://code-pulse-three.vercel.app' ||
    VERCEL_PREVIEW_PATTERN.test(origin) ||
    (!isProd && LOCALHOST_PATTERN.test(origin))
  ) {
    return true;
  }

  return false;
}
