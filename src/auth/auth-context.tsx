import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth as useClerkAuth, useClerk, useUser } from "@clerk/react";

export interface GrimorioAuth {
  isLoaded: boolean;
  isSignedIn: boolean;
  email: string | null;
  getToken: () => Promise<string | null>;
  signInForTest: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<GrimorioAuth | null>(null);

export function ClerkAuthBridge({ children }: { children: ReactNode }) {
  const auth = useClerkAuth();
  const clerk = useClerk();
  const { user } = useUser();
  const clerkGetToken = auth.getToken;
  const getToken = useCallback(() => clerkGetToken(), [clerkGetToken]);
  const value = useMemo<GrimorioAuth>(
    () => ({
      isLoaded: auth.isLoaded,
      isSignedIn: auth.isSignedIn === true,
      email: user?.primaryEmailAddress?.emailAddress ?? null,
      getToken,
      signInForTest: () => undefined,
      signOut: async () => {
        await clerk.signOut({ redirectUrl: "/login" });
      },
    }),
    [auth.isLoaded, auth.isSignedIn, clerk, getToken, user],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const testAuthKey = "grimorio:test-authenticated";

export function TestAuthProvider({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(
    () => localStorage.getItem(testAuthKey) === "true",
  );
  const value = useMemo<GrimorioAuth>(
    () => ({
      isLoaded: true,
      isSignedIn: signedIn,
      email: signedIn ? "persona@ejemplo.test" : null,
      getToken: () => Promise.resolve(signedIn ? "test-clerk-token" : null),
      signInForTest: () => {
        localStorage.setItem(testAuthKey, "true");
        setSignedIn(true);
      },
      signOut: () => {
        localStorage.removeItem(testAuthKey);
        sessionStorage.clear();
        setSignedIn(false);
        return Promise.resolve();
      },
    }),
    [signedIn],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useGrimorioAuth(): GrimorioAuth {
  const value = useContext(AuthContext);
  if (!value) throw new Error("Grimorio authentication is not configured.");
  return value;
}
