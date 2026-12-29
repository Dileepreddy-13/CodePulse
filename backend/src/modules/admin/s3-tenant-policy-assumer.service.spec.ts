import { S3TenantPolicyAssumerService } from './s3-tenant-policy-assumer.service';

describe('S3TenantPolicyAssumerService', () => {
  let service: S3TenantPolicyAssumerService;

  beforeEach(() => {
    service = new S3TenantPolicyAssumerService();
  });

  it('rejects wildcards, path traversal, and invalid bucket names', () => {
    expect(() => service.generateScopedPolicy('codepulse-assets', '*')).toThrow();
    expect(() => service.generateScopedPolicy('codepulse-assets', '../other')).toThrow();
    expect(() => service.generateScopedPolicy('codepulse-assets', 't1/sub')).toThrow();
    expect(() => service.generateScopedPolicy('INVALID_BUCKET', 'tenant-1')).toThrow();
  });

  it('generates scoped IAM policy for valid bucketName and tenantId', () => {
    const policy = service.generateScopedPolicy('codepulse-assets', 'tenant_123') as {
      Statement: Array<{ Resource: string }>;
    };
    expect(policy.Statement[0].Resource).toBe('arn:aws:s3:::codepulse-assets/tenants/tenant_123/*');
  });
});
