import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import type { Request } from 'express';

export function resolveGithubWebhookSecret(
  configService?: ConfigService,
): string {
  const configured =
    configService?.get<string>('GITHUB_WEBHOOK_SECRET') ||
    process.env.GITHUB_WEBHOOK_SECRET;
  if (configured) {
    return configured;
  }
  const nodeEnv =
    configService?.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
  if (nodeEnv === 'production') {
    return '';
  }
  return 'codepulse-webhook-secret';
}

export function verifyGithubWebhookSignature(
  payload: string | Buffer,
  signature: string | undefined,
  secret: string,
): boolean {
  if (!signature || !secret) {
    return false;
  }
  const hmac = crypto.createHmac('sha256', secret);
  const digest = `sha256=${hmac.update(payload).digest('hex')}`;
  const sigBuf = Buffer.from(signature);
  const digestBuf = Buffer.from(digest);
  if (sigBuf.length !== digestBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(sigBuf, digestBuf);
}

@Injectable()
export class GithubWebhookGuard implements CanActivate {
  constructor(@Optional() private readonly configService?: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context
      .switchToHttp()
      .getRequest<Request & { rawBody?: Buffer }>();
    const rawSig = req.headers?.['x-hub-signature-256'];
    const signature = typeof rawSig === 'string' ? rawSig : undefined;
    const rawPayload = req.rawBody ?? JSON.stringify(req.body ?? {});
    const secret = resolveGithubWebhookSecret(this.configService);

    if (!verifyGithubWebhookSignature(rawPayload, signature, secret)) {
      throw new UnauthorizedException('Invalid or missing HMAC signature');
    }
    return true;
  }
}
