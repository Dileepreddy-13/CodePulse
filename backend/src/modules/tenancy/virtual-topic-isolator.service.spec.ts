import { VirtualTopicIsolatorService } from './virtual-topic-isolator.service';

describe('VirtualTopicIsolatorService', () => {
  let service: VirtualTopicIsolatorService;

  beforeEach(() => {
    service = new VirtualTopicIsolatorService('secret');
  });

  it('rejects empty sanitized segments and invalid tokens safely', () => {
    const badTok = service.generateTenantToken('!!!');
    expect(service.resolvePhysicalTopic('events', '!!!', badTok)).toEqual({
      authorized: false,
      physicalTopicName: null,
    });

    const goodTok = service.generateTenantToken('acme');
    expect(service.resolvePhysicalTopic('..', 'acme', goodTok).authorized).toBe(false);
    expect(service.resolvePhysicalTopic('events', 'acme', 'wrong').authorized).toBe(false);
    expect(service.resolvePhysicalTopic('events.created', 'acme', goodTok)).toEqual({
      authorized: true,
      physicalTopicName: 'cp.acme.events.created',
    });
  });
});
