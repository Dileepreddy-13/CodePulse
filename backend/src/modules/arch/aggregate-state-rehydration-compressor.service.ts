import { Injectable, Logger } from '@nestjs/common';
import * as zlib from 'zlib';

@Injectable()
export class AggregateStateRehydrationCompressorService {
  private readonly logger = new Logger(AggregateStateRehydrationCompressorService.name);

  public compressSnapshot(stateObject: object): Buffer {
    const serialized = JSON.stringify(stateObject);
    return zlib.deflateSync(Buffer.from(serialized, 'utf8'));
  }

  public decompressSnapshot<T = unknown>(compressedBuffer: Buffer): T {
    try {
      const decompressed = zlib.inflateSync(compressedBuffer);
      const parsed: unknown = JSON.parse(decompressed.toString('utf8'));
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Invalid snapshot payload shape');
      }
      return parsed as T;
    } catch (err) {
      this.logger.warn(
        `Failed to decompress snapshot: ${err instanceof Error ? err.message : String(err)}`,
      );
      throw err;
    }
  }
}
