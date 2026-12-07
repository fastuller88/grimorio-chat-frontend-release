export function ConfigurationRequired() {
  return (
    <main className="registration-screen active configuration-screen">
      <section className="registration-layout">
        <div className="registration-story">
          <div className="registration-brand">
            <span className="point-brand-mark" aria-hidden="true">
              <span />
            </span>
            <span>Grimorio</span>
          </div>
          <div className="registration-message">
            <p className="registration-kicker">Configuración pendiente</p>
            <h1>El acceso todavía no está conectado.</h1>
          </div>
          <span />
        </div>
        <div className="registration-panel">
          <div className="clerk-card configuration-card">
            <h2>Configura Clerk</h2>
            <p className="clerk-subtitle">
              Añade una clave publicable segura en{" "}
              <code>VITE_CLERK_PUBLISHABLE_KEY</code> para iniciar la
              aplicación.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
