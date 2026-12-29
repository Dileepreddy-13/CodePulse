import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'xp-velocity-governor.service.ts'), 'utf8');

describe('XpVelocityGovernorService (Node verification)', () => {
  it('validates amount and checks daily cap before calling upsert', () => {
    assert.ok(source.includes('!Number.isFinite(amount) || amount <= 0'));
    const findIdx = source.indexOf('this.prisma.xpDailyAccrual.findUnique');
    const upsertIdx = source.indexOf('this.prisma.xpDailyAccrual.upsert');
    assert.ok(findIdx > -1 && upsertIdx > -1 && findIdx < upsertIdx);
  });
});
