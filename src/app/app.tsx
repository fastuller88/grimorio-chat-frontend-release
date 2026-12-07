import { Navigate, Route, Routes } from "react-router";
import { InvitationPage } from "../auth/invitation-page";
import { LoginPage } from "../auth/login-page";
import { PrivateRoute } from "../auth/private-route";
import { GrimorioPage } from "../conversation/grimorio-page";

export function App() {
  return (
    <Routes>
      <Route path="/aceptar-invitacion/*" element={<InvitationPage />} />
      <Route path="/login/*" element={<LoginPage />} />
      {["/", "/guardadas"].map((path) => (
        <Route
          element={
            <PrivateRoute>
              <GrimorioPage />
            </PrivateRoute>
          }
          key={path}
          path={path}
        />
      ))}
      <Route path="/momentos" element={<Navigate to="/guardadas" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
