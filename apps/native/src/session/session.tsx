import { type Account, ApiError, type Profile } from "@streaming/api-client";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { currentDevice, isTV } from "../device/device";
import { catalogCache } from "../catalog/api";
import { mira, setSessionEndedHandler } from "./api";
import { initialProfile } from "./profile-choice";
import { lastProfile } from "./storage";

export type SessionState =
  /** Checking the saved session at launch (splash screen stays up). */
  | { status: "loading" }
  /** Saved session, but the API can't be reached: offer to retry. */
  | { status: "offline" }
  | { status: "signed-out"; reason?: "expired" }
  | { status: "signed-in"; account: Account; profiles: Profile[]; profile: Profile | null };

interface SessionActions {
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string, name: string): Promise<void>;
  selectProfile(profile: Profile): void;
  /** Back to "¿Quién está mirando?". */
  switchProfile(): void;
  signOut(): Promise<void>;
  retry(): void;
}

const SessionContext = createContext<(SessionState & SessionActions) | null>(null);

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession outside SessionProvider");
  return value;
}

async function enter(account: Account, profiles: Profile[]): Promise<SessionState> {
  const rememberedId = isTV ? null : await lastProfile.get();
  return {
    status: "signed-in",
    account,
    profiles,
    profile: initialProfile(profiles, { isTV, rememberedId }),
  };
}

/**
 * The saved session starts resuming as soon as the app's code loads, before the first
 * render, so the network request overlaps React's start-up. Used by the first attempt.
 */
let launchRestore: Promise<boolean> | null = mira.auth.restore();
// Errors are handled where it is awaited; this only avoids an "unhandled" warning meanwhile.
launchRestore.catch(() => undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // The API ended the session (signed out elsewhere, revoked): back to sign-in.
  useEffect(() => {
    setSessionEndedHandler(() => {
      catalogCache.clear();
      setState({ status: "signed-out", reason: "expired" });
    });
  }, []);

  // Launch: resume the saved session with no sign-in screen in between.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const restoring = launchRestore ?? mira.auth.restore();
        launchRestore = null;
        if (!(await restoring)) {
          if (!cancelled) setState({ status: "signed-out" });
          return;
        }
        const [account, profiles] = await Promise.all([
          mira.call(mira.api.GET("/auth/me")),
          mira.call(mira.api.GET("/profiles")),
        ]);
        const next = await enter(account, profiles);
        if (!cancelled) setState(next);
      } catch (error) {
        if (cancelled) return;
        const offline = error instanceof ApiError && error.code === "NETWORK";
        setState(offline ? { status: "offline" } : { status: "signed-out" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { account, profiles } = await mira.auth.login({
      email,
      password,
      device: currentDevice(),
    });
    setState(await enter(account, profiles));
  }, []);

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    const { account, profiles } = await mira.auth.signUp({
      email,
      password,
      name,
      device: currentDevice(),
    });
    setState(await enter(account, profiles));
  }, []);

  const selectProfile = useCallback((profile: Profile) => {
    setState((s) => (s.status === "signed-in" ? { ...s, profile } : s));
    if (!isTV) void lastProfile.set(profile.id);
  }, []);

  const switchProfile = useCallback(() => {
    setState((s) => (s.status === "signed-in" ? { ...s, profile: null } : s));
  }, []);

  const signOut = useCallback(async () => {
    await mira.auth.logout();
    catalogCache.clear();
    setState({ status: "signed-out" });
  }, []);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  const value = useMemo(
    () => ({ ...state, signIn, signUp, selectProfile, switchProfile, signOut, retry }),
    [state, signIn, signUp, selectProfile, switchProfile, signOut, retry],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
