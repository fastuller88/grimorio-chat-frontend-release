import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { useGrimorioAuth } from "./auth-context";

export function TestAuthForm({ invitation = false }: { invitation?: boolean }) {
  const auth = useGrimorioAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    auth.signInForTest();
    void navigate("/", { replace: true });
  }

  return (
    <form
      className={`clerk-card${invitation ? "" : " login-card"}`}
      onSubmit={submit}
    >
      {invitation ? (
        <div className="clerk-invite-note">
          Invitación para persona@ejemplo.test
        </div>
      ) : (
        <>
          <h2>Volver al Grimorio</h2>
          <p className="clerk-email">
            Grimorio de <strong>persona@ejemplo.test</strong>
          </p>
        </>
      )}
      <label className="clerk-field">
        <span>Contraseña</span>
        <input
          aria-label="Contraseña"
          autoComplete={invitation ? "new-password" : "current-password"}
          minLength={8}
          onChange={(event) => setPassword(event.target.value)}
          placeholder={
            invitation ? "8 caracteres como mínimo" : "Tu contraseña"
          }
          required
          type="password"
          value={password}
        />
      </label>
      {invitation && (
        <p className="clerk-password-hint">Usa al menos 8 caracteres.</p>
      )}
      <p className="clerk-error" role="alert">
        {error}
      </p>
      <button className="clerk-submit" type="submit">
        {invitation ? "Aceptar invitación" : "Seguir conversando"}
      </button>
    </form>
  );
}
