import { BadRequestException } from '@nestjs/common';

export class MultiTenantDataGuardMiddleware {
  public injectTenantFilter(queryObj: Record<string, any>, tenantId: string): Record<string, any> {
    if (!tenantId) {
      throw new BadRequestException('Tenant context missing');
    }
    return {
      ...queryObj,
      where: {
        ...(queryObj.where || {}),
        tenantId
      }
    };
  }
}
