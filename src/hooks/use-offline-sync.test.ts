import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useOfflineSync } from './use-offline-sync';
import { offlineCache, MAX_MUTATION_RETRIES } from '@/lib/storage/indexeddb-cache';

describe('useOfflineSync (Issue #7562)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    vi.restoreAllMocks();
    const pending = await offlineCache.getPendingMutations();
    for (const mut of pending) {
      await offlineCache.removeMutation(mut.id);
    }
  });

  afterEach(async () => {
    globalThis.fetch = originalFetch;
    const pending = await offlineCache.getPendingMutations();
    for (const mut of pending) {
      await offlineCache.removeMutation(mut.id);
    }
  });

  it('dead-letters non-retryable HTTP 4xx errors immediately without infinite retry', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => ({}),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const onSyncFailure = vi.fn();
    const { result } = renderHook(() =>
      useOfflineSync({ onSyncFailure, heartbeatIntervalMs: 60000 }),
    );

    let mutId = '';
    await act(async () => {
      const mut = await result.current.queueSubmission({
        problemId: 'prob-422',
        code: 'invalid()',
        language: 'typescript',
      });
      mutId = mut.id;
    });

    await waitFor(() => {
      expect(result.current.isSyncing).toBe(false);
      expect(onSyncFailure).toHaveBeenCalledTimes(1);
    });

    expect(result.current.pendingCount).toBe(0);
    const deadLetters = await offlineCache.getDeadLetterMutations();
    expect(deadLetters.some((m) => m.id === mutId && m.status === 'DEAD_LETTER')).toBe(true);
  });

  it('drains concurrent queueSubmission triggered while syncNow is already running', async () => {
    let resolveFirstFetch!: (value: any) => void;
    let callCount = 0;
    const fetchMock = vi.fn().mockImplementation(() => {
      callCount++;
      if (callCount === 1) {
        return new Promise((resolve) => {
          resolveFirstFetch = resolve;
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ accepted: true }),
      });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { result } = renderHook(() =>
      useOfflineSync({ heartbeatIntervalMs: 60000 }),
    );

    // Enqueue first item via cache directly, then start syncNow
    await offlineCache.enqueueMutation('SUBMIT_SOLUTION', {
      problemId: 'prob-1',
      code: 'first()',
      language: 'typescript',
      clientTimestamp: Date.now(),
    });

    let syncPromise!: Promise<{ synced: number; failed: number }>;
    act(() => {
      syncPromise = result.current.syncNow();
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    // While first fetch is in flight, enqueue a second submission via queueSubmission
    await act(async () => {
      await result.current.queueSubmission({
        problemId: 'prob-2',
        code: 'second()',
        language: 'typescript',
      });
    });

    // Finish first fetch
    await act(async () => {
      resolveFirstFetch({
        ok: true,
        status: 200,
        json: async () => ({ accepted: true }),
      });
    });

    const summary = await syncPromise;
    expect(summary.synced).toBe(2);
    expect(summary.failed).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current.pendingCount).toBe(0);
  });

  it('does not re-register window online/offline listeners when pendingCount changes', async () => {
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({}),
    }) as unknown as typeof fetch;

    const { result } = renderHook(() =>
      useOfflineSync({ heartbeatIntervalMs: 60000 }),
    );

    const initialOnlineListeners = addSpy.mock.calls.filter(([ev]) => ev === 'online').length;
    expect(initialOnlineListeners).toBe(1);

    await act(async () => {
      for (let i = 0; i < MAX_MUTATION_RETRIES; i++) {
        await offlineCache.enqueueMutation('SUBMIT_SOLUTION', {
          problemId: `prob-churn-${i}`,
          code: 'x()',
          language: 'typescript',
          clientTimestamp: Date.now(),
        });
      }
      await result.current.syncNow();
    });

    const afterOnlineListeners = addSpy.mock.calls.filter(([ev]) => ev === 'online').length;
    const removedOnlineListeners = removeSpy.mock.calls.filter(([ev]) => ev === 'online').length;
    expect(afterOnlineListeners).toBe(1);
    expect(removedOnlineListeners).toBe(0);
  });
});
