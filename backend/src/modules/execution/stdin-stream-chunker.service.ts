import { BadRequestException } from '@nestjs/common';

/**
 * Bounded Stdin Test-Input Chunker [EXEC-SANDBOX-15]
 * Splits large judge input payloads into fixed-size chunks for pipe streaming.
 */
export class StdinStreamChunkerService {
  public chunkBuffer(input: Buffer, chunkSize = 4096): Buffer[] {
    if (chunkSize < 1) throw new BadRequestException('chunkSize must be >= 1');
    const chunks: Buffer[] = [];
    for (let offset = 0; offset < input.length; offset += chunkSize) {
      chunks.push(input.subarray(offset, offset + chunkSize));
    }
    return chunks;
  }
}
