import type { TitleCard } from "@streaming/api-client";
import { useRouter } from "expo-router";
import { useCallback } from "react";

/** Opens a title's detail; stable, so memoized posters don't redraw. */
export function useOpenTitle() {
  const router = useRouter();
  return useCallback(
    (title: Pick<TitleCard, "id">) =>
      router.push({ pathname: "/title/[id]", params: { id: title.id } }),
    [router],
  );
}
