import { SignUp } from "@clerk/react";
import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router";
import { clerkAppearance } from "./clerk-appearance";
import { PublicDarkPage } from "./public-dark-page";
import { RegistrationLayout } from "./registration-layout";
import { TestAuthForm } from "./test-auth-form";
import { useGrimorioAuth } from "./auth-context";

const invitationIntroCompleteKey = "grimorio:invitation-intro-complete";

function hasCompletedInvitationIntro() {
  try {
    return window.sessionStorage.getItem(invitationIntroCompleteKey) === "true";
  } catch {
    return false;
  }
}

export function InvitationPage() {
  const auth = useGrimorioAuth();
  const location = useLocation();
  const [introComplete, setIntroComplete] = useState(
    hasCompletedInvitationIntro,
  );
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (auth.isSignedIn) {
      window.sessionStorage.removeItem(invitationIntroCompleteKey);
    }
  }, [auth.isSignedIn]);

  if (auth.isLoaded && auth.isSignedIn) return <Navigate to="/" replace />;

  // Clerk uses nested paths while the registration form advances. Keep the
  // introduction completed across that route transition instead of remounting it.
  const registrationStarted =
    introComplete || location.pathname !== "/aceptar-invitacion";

  if (!registrationStarted) {
    const finalStep = step === 2;
    return (
      <PublicDarkPage>
        <main
          className="screen intro-screen active"
          aria-label="Bienvenida al Grimorio"
        >
          <section
            className={`minimal-intro image-intro${finalStep ? " is-final" : ""}`}
          >
            <div className="image-sequence" aria-hidden="true">
              {[1, 2, 3, 4].map((frame, index) => (
                <img
                  alt=""
                  className={`sequence-frame${index === step ? " active" : ""}`}
                  key={frame}
                  src={`/intro/frame-${frame}.svg`}
                />
              ))}
              <div
                className="minimal-invitation image-invitation"
                aria-hidden={!finalStep}
              >
                <h1>Has recibido una invitación al chat</h1>
              </div>
            </div>
            <div className="manual-intro-controls">
              <div
                className="intro-dots"
                aria-label="Progreso de la introducción"
              >
                {[0, 1, 2].map((dot) => (
                  <button
                    aria-current={dot === step}
                    aria-label={`Imagen ${dot + 1}`}
                    className={`intro-dot${dot === step ? " active" : ""}`}
                    key={dot}
                    onClick={() => setStep(dot)}
                    type="button"
                  />
                ))}
              </div>
              <button
                className="minimal-enter manual-intro-enter"
                onClick={() => {
                  if (!finalStep) {
                    setStep(step + 1);
                    return;
                  }
                  window.sessionStorage.setItem(
                    invitationIntroCompleteKey,
                    "true",
                  );
                  setIntroComplete(true);
                }}
                type="button"
              >
                Continuar
              </button>
            </div>
          </section>
        </main>
      </PublicDarkPage>
    );
  }

  return (
    <PublicDarkPage>
      <RegistrationLayout invitation>
        {__GRIMORIO_TEST_AUTH__ ? (
          <TestAuthForm invitation />
        ) : (
          <SignUp
            appearance={clerkAppearance}
            fallbackRedirectUrl="/"
            path="/aceptar-invitacion"
            routing="path"
            signInUrl="/login"
          />
        )}
      </RegistrationLayout>
    </PublicDarkPage>
  );
}
