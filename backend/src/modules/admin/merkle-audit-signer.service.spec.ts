import { MerkleAuditSignerService } from './merkle-audit-signer.service';

describe('MerkleAuditSignerService', () => {
  let service: MerkleAuditSignerService;

  beforeEach(() => {
    service = new MerkleAuditSignerService();
  });

  it('uses domain separation so internal node hashes cannot match single-leaf roots', () => {
    const root2 = service.computeMerkleRoot(['a', 'b']);
    const forgedLeaf = service.computeMerkleRoot([root2]);
    expect(root2).not.toBe('');
    expect(forgedLeaf).not.toBe(root2);
  });

  it('rejects non-string entries', () => {
    expect(() => service.computeMerkleRoot(['ok', null as unknown as string])).toThrow();
  });
});
