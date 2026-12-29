import { WebhookDeliveryEngineService } from './webhook-delivery-engine.service';

describe('WebhookDeliveryEngineService', () => {
  let service: WebhookDeliveryEngineService;

  beforeEach(() => {
    service = new WebhookDeliveryEngineService();
  });

  it('rejects NaN or negative timestamps and negative maxClockSkewMs', () => {
    const sig = service.generateSignature('secret', '{"ok":true}', Number.NaN);
    expect(service.verifySignature('secret', '{"ok":true}', Number.NaN, sig)).toBe(false);
    expect(service.verifySignature('secret', '{"ok":true}', -1, sig)).toBe(false);
    expect(service.verifySignature('secret', '{"ok":true}', Date.now(), sig, -10)).toBe(false);
  });

  it('accepts valid signature within clock skew window', () => {
    const ts = Date.now();
    const sig = service.generateSignature('secret', '{"ok":true}', ts);
    expect(service.verifySignature('secret', '{"ok":true}', ts, sig)).toBe(true);
  });
});
