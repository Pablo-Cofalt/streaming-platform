import { ApiError } from "@streaming/api-client";
import { errorMessage } from "@streaming/domain";
import { useCallback, useState } from "react";

/** Runs a form action once at a time and keeps the message to show if it fails. */
export function useSubmit() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (action: () => Promise<void>) => {
    setError(null);
    setLoading(true);
    try {
      await action();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : errorMessage("UNKNOWN"));
      setLoading(false);
      return;
    }
    // On success the screen is replaced; leave loading on to avoid a flash.
  }, []);

  return { loading, error, run };
}
