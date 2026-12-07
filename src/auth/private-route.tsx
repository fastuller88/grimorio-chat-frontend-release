import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useGrimorioAuth } from "./auth-context";

export function PrivateRoute({ children }: { children: ReactNode }) {
  const auth = useGrimorioAuth();
  const location = useLocation();
  if (!auth.isLoaded) {
    return (
      <main className="auth-loading" aria-live="polite">
        <span className="presence-loader" />
        <span>Abriendo el Grimorio…</span>
      </main>
    );
  }
  if (!auth.isSignedIn) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
