import { EndpointCircuitBreakerService } from './endpoint-circuit-breaker.service';

describe('EndpointCircuitBreakerService', () => {
  let service: EndpointCircuitBreakerService;

  beforeEach(() => {
    service = new EndpointCircuitBreakerService();
  });

  it('keeps SUSPENDED endpoints suspended on late 2xx responses until reactivateEndpoint is called', () => {
    service.registerEndpoint('ep-1', 'https://example.com/hook');
    for (let i = 0; i < EndpointCircuitBreakerService.SUSPENSION_THRESHOLD; i++) {
      service.recordAttempt('ep-1', 500);
    }
    expect(service.canDispatch('ep-1')).toBe(false);

    const statusAfterLate200 = service.recordAttempt('ep-1', 200);
    expect(statusAfterLate200).toBe('SUSPENDED');
    expect(service.canDispatch('ep-1')).toBe(false);

    expect(service.reactivateEndpoint('ep-1')).toBe(true);
    expect(service.canDispatch('ep-1')).toBe(true);
    expect(service.getEndpointState('ep-1')?.status).toBe('ACTIVE');
  });

  it('rejects invalid statusCode and blank endpointId/url inputs', () => {
    expect(() => service.registerEndpoint('', 'https://example.com')).toThrow();
    expect(() => service.registerEndpoint('ep-1', '')).toThrow();
    expect(() => service.recordAttempt('', 200)).toThrow();
    expect(() => service.recordAttempt('ep-1', Number.NaN)).toThrow();
    expect(() => service.recordAttempt('ep-1', 99)).toThrow();
    expect(() => service.recordAttempt('ep-1', 600)).toThrow();
  });

  it('returns shallow clones from state accessors so external mutations do not corrupt state', () => {
    service.registerEndpoint('ep-clone', 'https://example.com/hook');
    const state = service.getEndpointState('ep-clone')!;
    state.status = 'SUSPENDED';
    expect(service.canDispatch('ep-clone')).toBe(true);
    expect(service.getEndpointState('ep-clone')?.status).toBe('ACTIVE');
  });
});
