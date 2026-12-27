import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Test, TestingModule } from '@nestjs/testing';
import type { Request } from 'express';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PreviewOpaDecisionDto, VerifyWebAuthnDto } from './dto/auth.dto';
import { Fido2AttestationService } from './fido2-attestation.service';
import { BruteForceGuard } from './guards/brute-force.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PowChallengeGuard } from '../../common/guards/pow-challenge.guard';

describe('AuthController DTO validation', () => {
  let controller: AuthController;
  let fido2Mock: { verifyAttestation: jest.Mock };

  beforeEach(async () => {
    fido2Mock = {
      verifyAttestation: jest
        .fn()
        .mockReturnValue({ deviceType: 'HARDWARE_TOKEN' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: {} },
        { provide: Fido2AttestationService, useValue: fido2Mock },
      ],
    })
      .overrideGuard(PowChallengeGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(BruteForceGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('rejects invalid VerifyWebAuthnDto and PreviewOpaDecisionDto payloads', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });

    await expect(
      pipe.transform(
        { origin: '', rpId: 'example.com', unexpected: true },
        { type: 'body', metatype: VerifyWebAuthnDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        {
          user: { id: 'u1', roles: ['ADMIN'], tenantId: 't1' },
          action: 'read',
          resource: {
            type: 'battle',
            tenantId: 't1',
            battleState: 'invalid_state',
          },
          context: { clientIp: '127.0.0.1' },
        },
        { type: 'body', metatype: PreviewOpaDecisionDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('accepts valid WebAuthn and OPA preview DTOs', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });

    const webAuthnDto = (await pipe.transform(
      {
        origin: 'https://codepulse.dev',
        rpId: 'codepulse.dev',
        clientDataJSON: 'eyJvcmlnaW4iOiJodHRwczovL2NvZGVwdWxzZS5kZXYifQ==',
        authenticatorData: 'dGVzdA==',
      },
      { type: 'body', metatype: VerifyWebAuthnDto },
    )) as VerifyWebAuthnDto;

    expect(controller.verifyWebAuthnAttestation(webAuthnDto)).toEqual({
      deviceType: 'HARDWARE_TOKEN',
    });

    const opaDto = (await pipe.transform(
      {
        user: { id: 'u1', roles: ['ADMIN'], tenantId: 't1' },
        action: 'battle:read',
        resource: { type: 'battle', tenantId: 't1', battleState: 'waiting' },
        context: { clientIp: '127.0.0.1' },
      },
      { type: 'body', metatype: PreviewOpaDecisionDto },
    )) as PreviewOpaDecisionDto;

    const result = controller.previewOpaDecision(opaDto);
    expect(typeof result.allow).toBe('boolean');
  });
});

describe('AuthController 2FA auth & ownership enforcement', () => {
  let controller: AuthController;
  let authServiceMock: {
    generateTwoFactorSecret: jest.Mock;
    enableTwoFactor: jest.Mock;
    disableTwoFactor: jest.Mock;
  };

  beforeEach(async () => {
    authServiceMock = {
      generateTwoFactorSecret: jest.fn().mockResolvedValue({ secret: 'ABC' }),
      enableTwoFactor: jest.fn().mockResolvedValue({ enabled: true }),
      disableTwoFactor: jest.fn().mockResolvedValue({ enabled: false }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authServiceMock },
        { provide: Fido2AttestationService, useValue: { verifyAttestation: jest.fn() } },
      ],
    })
      .overrideGuard(PowChallengeGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(BruteForceGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('protects 2FA management endpoints with JwtAuthGuard', () => {
    for (const method of ['generateTwoFactor', 'enableTwoFactor', 'disableTwoFactor'] as const) {
      const guards = Reflect.getMetadata(GUARDS_METADATA, AuthController.prototype[method]) as unknown[];
      expect(guards).toContain(JwtAuthGuard);
    }
    const verifyGuards = (Reflect.getMetadata(GUARDS_METADATA, AuthController.prototype.verifyTwoFactor) as unknown[]) || [];
    expect(verifyGuards).not.toContain(JwtAuthGuard);
  });

  it('rejects unauthenticated requests and cross-user body.userId overrides', async () => {
    const unauthReq = {} as Request;
    await expect(controller.generateTwoFactor({ userId: 'victim' }, unauthReq)).rejects.toThrow(
      UnauthorizedException,
    );

    const req = { user: { id: 'user-1' } } as unknown as Request;
    await expect(controller.generateTwoFactor({ userId: 'user-2' }, req)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(controller.enableTwoFactor({ userId: 'user-2', code: '123456' }, req)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(controller.disableTwoFactor({ userId: 'user-2', code: '123456' }, req)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('uses authenticated userId when body.userId is omitted or matches', async () => {
    const req = { user: { sub: 'user-1' } } as unknown as Request;
    await controller.generateTwoFactor({}, req);
    expect(authServiceMock.generateTwoFactorSecret).toHaveBeenCalledWith('user-1');

    await controller.enableTwoFactor({ userId: 'user-1', code: '123456' }, req);
    expect(authServiceMock.enableTwoFactor).toHaveBeenCalledWith('user-1', '123456');

    await controller.disableTwoFactor({ code: '123456' }, req);
    expect(authServiceMock.disableTwoFactor).toHaveBeenCalledWith('user-1', '123456');
  });
});
