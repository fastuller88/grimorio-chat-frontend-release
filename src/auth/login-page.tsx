import { SignIn } from "@clerk/react";
import { Navigate } from "react-router";
import { useGrimorioAuth } from "./auth-context";
import { clerkAppearance } from "./clerk-appearance";
import { PublicDarkPage } from "./public-dark-page";
import { RegistrationLayout } from "./registration-layout";
import { TestAuthForm } from "./test-auth-form";

export function LoginPage() {
  const auth = useGrimorioAuth();
  if (auth.isLoaded && auth.isSignedIn) return <Navigate to="/" replace />;
  return (
    <PublicDarkPage>
      <RegistrationLayout>
        {__GRIMORIO_TEST_AUTH__ ? (
          <TestAuthForm />
        ) : (
          <SignIn
            appearance={clerkAppearance}
            fallbackRedirectUrl="/"
            path="/login"
            routing="path"
            signUpUrl="/aceptar-invitacion"
          />
        )}
      </RegistrationLayout>
    </PublicDarkPage>
  );
}
