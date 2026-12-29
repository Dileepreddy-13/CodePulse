/**
 * Schema-Versioned Cache Key Builder [CACHE-SYS-15]
 * Embeds payload schema version in cache keys to avoid breaking rolling deploys.
 */
export class VersionedSchemaKeyService {
  private readonly schemaVersions = new Map<string, number>();

  public setSchemaVersion(entity: string, version: number): void {
    this.schemaVersions.set(entity, version);
  }

  public buildKey(entity: string, id: string): string {
    const ver = this.schemaVersions.get(entity) ?? 1;
    return `cp:v${ver}:${entity}:${id}`;
  }
}
