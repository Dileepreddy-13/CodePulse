import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface MtlsConfigOptions {
  caCertPath?: string;
  serverCertPath?: string;
  serverKeyPath?: string;
  enforceMtls?: boolean;
}

export class MtlsMeshConfig {
  private static readonly logger = new Logger(MtlsMeshConfig.name);

  public static getHttpsServerOptions(
    options: MtlsConfigOptions = {},
    configService?: ConfigService,
  ): https.ServerOptions | null {
    const mtlsEnabledEnv =
      configService?.get<string>('MTLS_ENABLED') ?? process.env.MTLS_ENABLED;
    const isMtlsEnabled = options.enforceMtls ?? mtlsEnabledEnv === 'true';
    if (!isMtlsEnabled) {
      return null;
    }

    const caPath =
      options.caCertPath ||
      configService?.get<string>('MTLS_CA_CERT_PATH') ||
      process.env.MTLS_CA_CERT_PATH ||
      path.resolve('deploy/certs/ca-cert.pem');
    const certPath =
      options.serverCertPath ||
      configService?.get<string>('MTLS_SERVER_CERT_PATH') ||
      process.env.MTLS_SERVER_CERT_PATH ||
      path.resolve('deploy/certs/server-cert.pem');
    const keyPath =
      options.serverKeyPath ||
      configService?.get<string>('MTLS_SERVER_KEY_PATH') ||
      process.env.MTLS_SERVER_KEY_PATH ||
      path.resolve('deploy/certs/server-key.pem');

    try {
      if (!fs.existsSync(caPath) || !fs.existsSync(certPath) || !fs.existsSync(keyPath)) {
        this.logger.warn('mTLS certificates not found on disk; falling back to standard TLS');
        return null;
      }

      const ca = fs.readFileSync(caPath);
      const cert = fs.readFileSync(certPath);
      const key = fs.readFileSync(keyPath);

      return {
        ca,
        cert,
        key,
        requestCert: true,
        rejectUnauthorized: true,
        minVersion: 'TLSv1.3',
      };
    } catch (err: unknown) {
      this.logger.error(`Failed to configure mTLS mesh: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }

  public static validatePeerCertificate(
    cert: { subject?: { CN?: string } } | null | undefined,
    allowedCnPattern: RegExp = /^runner-worker-.*\.codepulse\.internal$/,
  ): boolean {
    if (!cert || !cert.subject || typeof cert.subject.CN !== 'string') return false;
    return allowedCnPattern.test(cert.subject.CN);
  }
}
