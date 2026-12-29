import { AiResponseFormatNormalizer } from './ai-response-format-normalizer.service';

describe('AiResponseFormatNormalizer', () => {
  let normalizer: AiResponseFormatNormalizer;

  beforeEach(() => {
    normalizer = new AiResponseFormatNormalizer();
  });

  it('extracts code blocks from CRLF fenced responses and handles nullish inputs safely', () => {
    const res = normalizer.normalizeResponse('Here:\r\n```ts\r\nconst x = 1;\r\n```\r\n');
    expect(res.isProperlyStructured).toBe(true);
    expect(res.extractedCodeBlocks).toEqual([{ language: 'ts', code: 'const x = 1;' }]);

    const empty = normalizer.normalizeResponse(null as unknown as string);
    expect(empty).toEqual({ markdown: '', extractedCodeBlocks: [], isProperlyStructured: false });
  });
});
