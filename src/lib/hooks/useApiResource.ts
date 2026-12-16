"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@/lib/api";
import { clearApiCache, readApiCache, writeApiCache } from "./apiResourceCache";

export interface ApiResource<T> {
  data: T | null;
  error: string | null;
  isLoading: boolean;
  /** Re-run the fetcher, bypassing any cached result. */
  refetch: () => void;
}

interface State<T> {
  data: T | null;
  error: string | null;
  isLoading: boolean;
}

/**
 * Runs an async fetcher on mount and whenever `deps` change. Ignores stale
 * responses if deps change mid-flight. Pass `enabled: false` to defer.
 *
 * `fetcher` is intentionally not a dependency — pass an inline closure and list
 * the values it closes over in `deps`.
 *
 * Pass `cacheKey` to keep the last result in localStorage for 24h (per key): a
 * remount or dep change within that window renders the cached data immediately
 * instead of refetching. Calling `refetch()` always hits the network and
 * refreshes the cached copy's 24h expiry.
 */
export function useApiResource<T>(
  fetcher: () => Promise<T>,
  deps: unknown[],
  options: { enabled?: boolean; cacheKey?: string } = {},
): ApiResource<T> {
  const { enabled = true, cacheKey } = options;
  const [nonce, setNonce] = useState(0);
  const forceRef = useRef(false);
  const [state, setState] = useState<State<T>>(() => {
    const cached = enabled && cacheKey ? readApiCache<T>(cacheKey) : null;
    return { data: cached, error: null, isLoading: enabled && cached === null };
  });

  useEffect(() => {
    if (!enabled) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clears the initial loading flag when a deferred fetch stays disabled
      setState((s) => (s.isLoading ? { ...s, isLoading: false } : s));
      return;
    }

    const bypassCache = forceRef.current;
    forceRef.current = false;

    const cached = !bypassCache && cacheKey ? readApiCache<T>(cacheKey) : null;
    if (cached !== null) {
      setState({ data: cached, error: null, isLoading: false });
      return;
    }

    let active = true;
    setState((s) => ({ ...s, isLoading: true, error: null }));

    fetcher()
      .then((result) => {
        if (active) {
          setState({ data: result, error: null, isLoading: false });
          if (cacheKey) writeApiCache(cacheKey, result);
        }
      })
      .catch((err) => {
        if (active) {
          setState((s) => ({ ...s, error: getErrorMessage(err), isLoading: false }));
        }
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, nonce, ...deps]);

  const refetch = useCallback(() => {
    forceRef.current = true;
    if (cacheKey) clearApiCache(cacheKey);
    setNonce((n) => n + 1);
  }, [cacheKey]);

  return { ...state, refetch };
}
