import { XpVelocityGovernorService } from './xp-velocity-governor.service';

describe('XpVelocityGovernorService', () => {
  let service: XpVelocityGovernorService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      xpDailyAccrual: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
    };
    service = new XpVelocityGovernorService(mockPrisma);
  });

  it('rejects non-positive or non-finite XP amounts without touching database', async () => {
    await expect(service.checkAndRecordVelocity('u1', 0)).rejects.toThrow('positive finite number');
    await expect(service.checkAndRecordVelocity('u1', -50)).rejects.toThrow('positive finite number');
    await expect(service.checkAndRecordVelocity('u1', Number.NaN)).rejects.toThrow('positive finite number');
    expect(mockPrisma.xpDailyAccrual.upsert).not.toHaveBeenCalled();
  });

  it('throws 429 before upserting when daily cap would be exceeded', async () => {
    mockPrisma.xpDailyAccrual.findUnique.mockResolvedValue({ gamificationXp: 2400 });

    await expect(service.checkAndRecordVelocity('u1', 200)).rejects.toThrow('ceiling exceeded');
    expect(mockPrisma.xpDailyAccrual.upsert).not.toHaveBeenCalled();
  });
});
