import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class CrossTenantSchemaGuardService {
  private readonly logger = new Logger(CrossTenantSchemaGuardService.name);

  public sanitizeConnectionOnRelease(connection: { currentSchema: string }): { reset: boolean; currentSchema: string } {
    if (!connection || typeof connection !== 'object') {
      throw new Error('connection must be an object');
    }

    const normalized =
      typeof connection.currentSchema === 'string' ? connection.currentSchema.trim().toLowerCase() : '';

    if (normalized !== 'public') {
      this.logger.warn(`Resetting connection schema from ${connection.currentSchema || '<empty>'} back to public.`);
      connection.currentSchema = 'public';
      return { reset: true, currentSchema: 'public' };
    }

    connection.currentSchema = 'public';
    return { reset: false, currentSchema: 'public' };
  }
}
