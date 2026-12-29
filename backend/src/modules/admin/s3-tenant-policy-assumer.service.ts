import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class S3TenantPolicyAssumerService {
  private readonly logger = new Logger(S3TenantPolicyAssumerService.name);

  public generateScopedPolicy(bucketName: string, tenantId: string): object {
    if (typeof bucketName !== 'string' || !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucketName)) {
      throw new Error('Invalid S3 bucketName');
    }
    if (typeof tenantId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(tenantId)) {
      throw new Error('Invalid tenantId: wildcards and path traversal characters are forbidden');
    }

    return {
      Version: '2012-10-17',
      Statement: [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject'],
          Resource: `arn:aws:s3:::${bucketName}/tenants/${tenantId}/*`
        }
      ]
    };
  }
}
