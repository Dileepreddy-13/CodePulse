import { describe, expect, it, vi } from 'vitest';
import { GracefulDrainCoordinator } from './graceful-drain';

describe('GracefulDrainCoordinator (#8538)', () => {
  it('stops accepting new work, drains in-flight tasks, and closes hooks in order', async () => {
    const order: string[] = [];
    const coord = new GracefulDrainCoordinator();
    coord.registerHook({
      name: 'websocket',
      close: async () => {
        order.push('websocket');
      },
    });
    coord.registerHook({
      name: 'database',
      close: async () => {
        order.push('database');
      },
    });

    expect(coord.tryBeginWork()).toBe(true);
    const drainPromise = coord.drain('SIGTERM', 500);
    expect(coord.isDraining()).toBe(true);
    expect(coord.tryBeginWork()).toBe(false);

    coord.endWork();
    const report = await drainPromise;

    expect(report.signal).toBe('SIGTERM');
    expect(report.timedOut).toBe(false);
    expect(report.closedHooks).toEqual(['websocket', 'database']);
    expect(order).toEqual(['websocket', 'database']);
  });

  it('records failed hooks without aborting remaining shutdown hooks', async () => {
    const coord = new GracefulDrainCoordinator();
    const dbClose = vi.fn().mockResolvedValue(undefined);
    coord.registerHook({
      name: 'broken-hook',
      close: async () => {
        throw new Error('close failed');
      },
    });
    coord.registerHook({ name: 'db', close: dbClose });

    const report = await coord.drain('SIGINT', 500);
    expect(report.failedHooks).toEqual([{ name: 'broken-hook', error: 'close failed' }]);
    expect(report.closedHooks).toEqual(['db']);
    expect(dbClose).toHaveBeenCalledTimes(1);
  });
});
