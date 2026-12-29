jest.mock('../sync/sync.module', () => ({ SyncModule: class SyncModule {} }));
jest.mock('../crypto/crypto.module', () => ({ CryptoModule: class CryptoModule {} }));

import { InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { JwtModule } from '@nestjs/jwt';
import { AuthModule } from './auth.module';

describe('AuthModule', () => {
  it('throws InternalServerErrorException when JWT_SECRET is missing or blank', async () => {
    const imports: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.IMPORTS, AuthModule) ?? [];
    const jwtDynamicModule = imports.find(
      (imp): imp is { module: unknown; providers?: Array<{ provide?: unknown; useFactory?: (...args: unknown[]) => unknown }> } =>
        Boolean(imp && typeof imp === 'object' && 'module' in imp && (imp as { module: unknown }).module === JwtModule),
    );

    expect(jwtDynamicModule).toBeDefined();

    const optionsProvider = jwtDynamicModule?.providers?.find(
      (p) => typeof p?.useFactory === 'function',
    );
    expect(optionsProvider?.useFactory).toBeDefined();

    const missingSecretConfig = {
      get: jest.fn((key: string, defaultValue?: unknown) =>
        key === 'JWT_SECRET' ? undefined : defaultValue,
      ),
    } as unknown as ConfigService;

    expect(() => optionsProvider!.useFactory!(missingSecretConfig)).toThrow(
      InternalServerErrorException,
    );

    const blankSecretConfig = {
      get: jest.fn((key: string, defaultValue?: unknown) =>
        key === 'JWT_SECRET' ? '   ' : defaultValue,
      ),
    } as unknown as ConfigService;

    expect(() => optionsProvider!.useFactory!(blankSecretConfig)).toThrow(
      InternalServerErrorException,
    );
  });

  it('returns JWT configuration when JWT_SECRET is provided', () => {
    const imports: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.IMPORTS, AuthModule) ?? [];
    const jwtDynamicModule = imports.find(
      (imp): imp is { module: unknown; providers?: Array<{ provide?: unknown; useFactory?: (...args: unknown[]) => unknown }> } =>
        Boolean(imp && typeof imp === 'object' && 'module' in imp && (imp as { module: unknown }).module === JwtModule),
    );
    const optionsProvider = jwtDynamicModule?.providers?.find(
      (p) => typeof p?.useFactory === 'function',
    );

    const validConfig = {
      get: jest.fn((key: string, defaultValue?: unknown) => {
        if (key === 'JWT_SECRET') return 'super-secret-jwt-key';
        if (key === 'JWT_EXPIRES_IN') return '30m';
        return defaultValue;
      }),
    } as unknown as ConfigService;

    const result = optionsProvider!.useFactory!(validConfig);
    expect(result).toEqual({
      secret: 'super-secret-jwt-key',
      signOptions: { expiresIn: '30m' },
    });
  });
});
