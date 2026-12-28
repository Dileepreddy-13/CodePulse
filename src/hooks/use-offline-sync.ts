'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  offlineCache,
  OfflineMutation,
  MutationType,
} from '@/lib/storage/indexeddb-cache';

export interface UseOfflineSyncOptions {
  onSyncSuccess?: (mutation: OfflineMutation, serverResponse: unknown) => void;
  onSyncFailure?: (mutation: OfflineMutation, error: Error) => void;
  heartbeatIntervalMs?: number; // Safari fallback heartbeat poll (default: 15000ms)
  apiEndpoint?: string; // Default: '/api/battles/submit'
}

export interface UseOfflineSyncReturn {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: number | null;
  queueSubmission: (params: {
    problemId: string;
    code: string;
    language: string;
    battleId?: string;
    type?: MutationType;
  }) => Promise<OfflineMutation>;
  saveDraft: (problemId: string, code: string, language?: string) => Promise<void>;
  syncNow: () => Promise<{ synced: number; failed: number }>;
}

class NonRetryableSyncError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NonRetryableSyncError';
  }
}

export function isNonRetryableHttpStatus(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

export function useOfflineSync(options: UseOfflineSyncOptions = {}): UseOfflineSyncReturn {
  const {
    onSyncSuccess,
    onSyncFailure,
    heartbeatIntervalMs = 15000,
    apiEndpoint = '/api/battles/submit',
  } = options;

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const isSyncingRef = useRef<boolean>(false);
  const pendingCountRef = useRef<number>(0);
  const resyncRequestedRef = useRef<boolean>(false);

  // Refresh pending count
  const refreshPendingCount = useCallback(async () => {
    try {
      const pending = await offlineCache.getPendingMutations();
      pendingCountRef.current = pending.length;
      setPendingCount(pending.length);
    } catch {
      // ignore
    }
  }, []);

  // Sync draining engine
  const syncNow = useCallback(async (): Promise<{ synced: number; failed: number }> => {
    if (isSyncingRef.current) {
      resyncRequestedRef.current = true;
      return { synced: 0, failed: 0 };
    }
    isSyncingRef.current = true;
    setIsSyncing(true);

    let synced = 0;
    let failed = 0;
    const attemptedInRun = new Set<string>();

    try {
      do {
        resyncRequestedRef.current = false;
        const pending = await offlineCache.getPendingMutations();
        const batch = pending.filter((mutation) => !attemptedInRun.has(mutation.id));

        for (const mutation of batch) {
          attemptedInRun.add(mutation.id);
          try {
            await offlineCache.updateMutationStatus(mutation.id, 'SYNCING');

            // POST submission to server with Idempotency Key header
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 10_000);
            let res: Response;
            try {
              res = await fetch(apiEndpoint, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Idempotency-Key': mutation.id,
                  'X-Client-Timestamp': String(mutation.payload.clientTimestamp),
                },
                body: JSON.stringify({
                  idempotencyKey: mutation.id,
                  problemId: mutation.payload.problemId,
                  battleId: mutation.payload.battleId,
                  code: mutation.payload.code,
                  language: mutation.payload.language,
                  clientTimestamp: mutation.payload.clientTimestamp,
                }),
                signal: controller.signal,
              });
            } finally {
              clearTimeout(timer);
            }

            if (!res.ok) {
              const message = `Server returned HTTP ${res.status}`;
              if (isNonRetryableHttpStatus(res.status)) {
                throw new NonRetryableSyncError(message);
              }
              throw new Error(message);
            }

            const responseData = await res.json().catch(() => ({}));
            await offlineCache.updateMutationStatus(mutation.id, 'COMPLETED');
            synced++;
            onSyncSuccess?.(mutation, responseData);
          } catch (err: unknown) {
            failed++;
            const errorMsg = err instanceof Error ? err.message : String(err);
            const nextStatus =
              err instanceof NonRetryableSyncError ? 'DEAD_LETTER' : 'FAILED';
            await offlineCache.updateMutationStatus(mutation.id, nextStatus, errorMsg);
            onSyncFailure?.(mutation, err instanceof Error ? err : new Error(errorMsg));
          }
        }
      } while (resyncRequestedRef.current);

      await offlineCache.clearCompletedMutations();
      setLastSyncedAt(Date.now());
    } finally {
      resyncRequestedRef.current = false;
      isSyncingRef.current = false;
      setIsSyncing(false);
      await refreshPendingCount();
    }

    return { synced, failed };
  }, [apiEndpoint, onSyncSuccess, onSyncFailure, refreshPendingCount]);

  // Handle Online / Offline network transition events
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      setIsOnline(true);
      // Trigger instant background sync drain on network restore
      void syncNow();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial async hydration from IndexedDB cache
    let cancelled = false;
    void offlineCache
      .getPendingMutations()
      .then((pending) => {
        if (!cancelled) {
          pendingCountRef.current = pending.length;
          setPendingCount(pending.length);
        }
      })
      .catch(() => {
        // ignore
      });

    // Safari & Mobile Chrome heartbeat fallback poll
    const heartbeat = setInterval(() => {
      if (typeof navigator !== 'undefined') {
        const currentlyOnline = navigator.onLine;
        setIsOnline(currentlyOnline);
        if (currentlyOnline && pendingCountRef.current > 0 && !isSyncingRef.current) {
          void syncNow();
        }
      }
    }, heartbeatIntervalMs);

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(heartbeat);
    };
  }, [syncNow, heartbeatIntervalMs]);

  // Queue an offline code submission
  const queueSubmission = useCallback(
    async (params: {
      problemId: string;
      code: string;
      language: string;
      battleId?: string;
      type?: MutationType;
    }): Promise<OfflineMutation> => {
      const mutation = await offlineCache.enqueueMutation(
        params.type ?? 'SUBMIT_SOLUTION',
        {
          problemId: params.problemId,
          battleId: params.battleId,
          code: params.code,
          language: params.language,
          clientTimestamp: Date.now(),
        },
      );

      await refreshPendingCount();

      // If currently online, attempt immediate sync
      if (isOnline) {
        syncNow();
      }

      return mutation;
    },
    [isOnline, syncNow, refreshPendingCount],
  );

  const saveDraft = useCallback(
    async (problemId: string, code: string, language = 'typescript'): Promise<void> => {
      await offlineCache.saveDraft(problemId, code, language);
    },
    [],
  );

  return {
    isOnline,
    isSyncing,
    pendingCount,
    lastSyncedAt,
    queueSubmission,
    saveDraft,
    syncNow,
  };
}
