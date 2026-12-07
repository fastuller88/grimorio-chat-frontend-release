import type { ReactNode } from "react";

export function RegistrationLayout({
  invitation = false,
  children,
}: {
  invitation?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="screen registration-screen active">
      <section className="registration-layout">
        <div
          className={`registration-story${invitation ? "" : " login-story"}`}
        >
          <div className="registration-brand">
            <span className="point-brand-mark" aria-hidden="true">
              <span />
            </span>
            <span>Grimorio</span>
          </div>
          <div className="registration-message">
            {invitation && (
              <p className="registration-kicker">Invitación privada</p>
            )}
            <h1>
              {invitation
                ? "Tu cuenta está lista para continuar."
                : "Continúa tu conversación."}
            </h1>
          </div>
          <span aria-hidden="true" />
        </div>
        <div className="registration-panel">
          <div className="clerk-mock">{children}</div>
        </div>
      </section>
    </main>
  );
}
