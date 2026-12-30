import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class AutocompleteBloomCacheService {
  private readonly logger = new Logger(AutocompleteBloomCacheService.name);
  private filter = new Set<string>();
  private readonly maxFilterSize = 50000;

  public addPrefix(prefix: string): void {
    const key = prefix.toLowerCase();
    if (!this.filter.has(key) && this.filter.size >= this.maxFilterSize) {
      const oldest = this.filter.values().next().value;
      if (oldest !== undefined) this.filter.delete(oldest);
    }
    this.filter.add(key);
  }

  public mightContain(prefix: string): boolean {
    return this.filter.has(prefix.toLowerCase());
  }
}
