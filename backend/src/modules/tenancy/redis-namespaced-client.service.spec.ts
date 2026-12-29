import { RedisNamespacedClient } from './redis-namespaced-client.service';

describe('RedisNamespacedClient', () => {
  it('rejects tenantIds that sanitize to empty string and blank/whitespace keys', async () => {
    expect(() => new RedisNamespacedClient('!!!')).toThrow('valid character');
    expect(() => new RedisNamespacedClient('')).toThrow();

    const client = new RedisNamespacedClient('acme-1');
    expect(() => client.getQualifiedKey('')).toThrow();
    expect(() => client.getQualifiedKey('bad key')).toThrow();
    expect(client.getQualifiedKey('session:1')).toBe('tenant:acme-1:session:1');

    await client.set('k1', 'v1');
    expect(await client.get('k1')).toBe('v1');
  });
});
