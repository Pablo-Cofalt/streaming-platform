import type { HomeResponse, TitleDetail, TitlePage } from "@streaming/api-client";
import { searchWords } from "@streaming/domain";
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { mira } from "../session/api";
import { QueryCache } from "./query-cache";

/** Catalog answers of this app run. Cleared on sign-out: nothing stays for the next person. */
export const catalogCache = new QueryCache(60_000, 100);

/** Page size of search results: enough to browse, refining the text finds the rest. */
const SEARCH_LIMIT = 60;

export const catalogQueries = {
  home: (profileId: string) => ({
    key: `home:${profileId}`,
    load: (): Promise<HomeResponse> =>
      mira.call(mira.api.GET("/catalog/home", { params: { query: { profileId } } })),
  }),
  title: (id: string, profileId: string) => ({
    key: `title:${profileId}:${id}`,
    load: (): Promise<TitleDetail> =>
      mira.call(
        mira.api.GET("/catalog/titles/{id}", {
          params: { path: { id }, query: { profileId } },
        }),
      ),
  }),
  search: (text: string, profileId: string) => {
    const q = searchWords(text).join(" ");
    return {
      key: `search:${profileId}:${q}`,
      load: (): Promise<TitlePage> =>
        mira.call(
          mira.api.GET("/catalog/search", {
            params: { query: { profileId, q, limit: SEARCH_LIMIT } },
          }),
        ),
    };
  },
};

/**
 * Data for a screen: painted from memory when it was fetched before, refreshed in
 * the background once older than a minute. A null query waits (nothing to fetch yet).
 */
export function useQuery<T>(query: { key: string; load: () => Promise<T> } | null) {
  const key = query?.key ?? null;
  const loadRef = useRef(query?.load);
  useLayoutEffect(() => {
    loadRef.current = query?.load;
  });
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [failure, setFailure] = useState<{ key: string; error: unknown } | null>(null);

  const run = useCallback(() => {
    const load = loadRef.current;
    if (!key || !load) return;
    setFailure(null);
    catalogCache.fetch(key, load).then(rerender, (error: unknown) => setFailure({ key, error }));
  }, [key]);

  useEffect(() => {
    if (key && !catalogCache.isFresh(key)) run();
  }, [key, run]);

  const data = key ? catalogCache.peek<T>(key) : undefined;
  const error = failure && failure.key === key ? failure.error : null;
  return { data, error, loading: !!key && data === undefined && !error, retry: run };
}

/** The value once it stopped changing for `ms`: search while typing without a request per key. */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/**
 * TV: fetches a title's detail when focus rests on its poster, so opening it builds the
 * screen once, with data, instead of a spinner first and the whole screen again after.
 * Only the last poster counts, and only after a short rest: moving along a row is free.
 */
export function usePrefetchTitle(profileId: string | undefined, restMs = 350) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  return useCallback(
    (title: { id: string }) => {
      if (timer.current) clearTimeout(timer.current);
      if (!profileId) return;
      const query = catalogQueries.title(title.id, profileId);
      if (catalogCache.isFresh(query.key)) return;
      timer.current = setTimeout(() => {
        catalogCache.fetch(query.key, query.load).catch(() => undefined);
      }, restMs);
    },
    [profileId, restMs],
  );
}
