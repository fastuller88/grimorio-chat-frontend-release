import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useNavigate } from "react-router";
import { connectedCapabilities, type SavedResponse } from "../api/types";
import { useGrimorioAuth } from "../auth/auth-context";
import { useTheme } from "../theme/theme";

export type DrawerSection = "saved";

export function GrimorioDrawer({
  loadingSaved,
  onLoadSaved,
  onOpenSaved,
  onRemoveSaved,
  savedLoaded,
  savedNextCursor,
  savedResponses,
  savingResponseIds,
  section,
}: {
  loadingSaved: boolean;
  onLoadSaved: (older?: boolean) => Promise<boolean>;
  onOpenSaved: (saved: SavedResponse) => Promise<void>;
  onRemoveSaved: (saved: SavedResponse) => Promise<void>;
  savedLoaded: boolean;
  savedNextCursor: string | null;
  savedResponses: SavedResponse[];
  savingResponseIds: Set<string>;
  section: DrawerSection | null;
}) {
  const navigate = useNavigate();
  const auth = useGrimorioAuth();
  const { theme, setTheme } = useTheme();
  const closeButton = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const open = section !== null;

  useEffect(() => {
    if (section === "saved" && !savedLoaded && !loadingSaved)
      void onLoadSaved();
  }, [loadingSaved, onLoadSaved, savedLoaded, section]);

  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        void navigate("/");
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = drawer.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document
        .querySelector<HTMLElement>('button[aria-label="Abrir menú"]')
        ?.focus();
    };
  }, [navigate, open]);

  if (!open) return null;

  return (
    <>
      <button
        aria-label="Cerrar menú"
        className="drawer-backdrop open"
        onClick={() => navigate("/")}
        type="button"
      />
      <aside
        aria-label="Menú del Grimorio"
        aria-modal="true"
        className="history-drawer open"
        ref={drawer}
        role="dialog"
      >
        <header className="drawer-header">
          <h2 className="drawer-title">Huellas</h2>
          <button
            aria-label="Cerrar menú"
            className="icon-button"
            onClick={() => navigate("/")}
            ref={closeButton}
            type="button"
          >
            ×
          </button>
        </header>
        <div className="drawer-content">
          <section className="tab-panel active" role="tabpanel">
            <p className="section-intro">
              Respuestas que dejaron huella, conservadas junto al momento que
              las hizo aparecer.
            </p>
            {loadingSaved && !savedLoaded ? (
              <div className="empty-saved" role="status">
                <strong>Recuperando tus huellas…</strong>
              </div>
            ) : savedResponses.length === 0 ? (
              <div className="empty-saved">
                <strong>Todavía no has recordado huellas.</strong>
                <span>
                  Usa “Recordar huella” para volver a una respuesta aquí.
                </span>
              </div>
            ) : (
              <div className="saved-list">
                {savedResponses.map((item) => (
                  <article
                    aria-label={`Abrir huella del ${formatSavedDate(item.savedAt)}`}
                    className="saved-card"
                    key={item.responseId}
                    onClick={() => void onOpenSaved(item)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        void onOpenSaved(item);
                      }
                    }}
                    role="link"
                    tabIndex={0}
                  >
                    <div className="saved-quote">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {item.content}
                      </ReactMarkdown>
                    </div>
                    <footer className="saved-card-footer">
                      <time className="saved-origin" dateTime={item.savedAt}>
                        Huella del {formatSavedDate(item.savedAt)}
                      </time>
                      <button
                        aria-label="Olvidar huella"
                        className="saved-remove"
                        disabled={savingResponseIds.has(item.responseId)}
                        onClick={(event) => {
                          event.stopPropagation();
                          void onRemoveSaved(item);
                        }}
                        type="button"
                      >
                        {savingResponseIds.has(item.responseId)
                          ? "Olvidando…"
                          : "Olvidar huella"}
                      </button>
                    </footer>
                  </article>
                ))}
                {savedNextCursor && (
                  <button
                    className="secondary-button"
                    disabled={loadingSaved}
                    onClick={() => void onLoadSaved(true)}
                    type="button"
                  >
                    {loadingSaved ? "Cargando…" : "Ver más huellas"}
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
        <section
          className="drawer-settings"
          aria-labelledby="appearanceHeading"
        >
          <div className="settings-copy">
            <h3 id="appearanceHeading">Apariencia</h3>
            <p>Elige la apariencia del chat.</p>
          </div>
          <div
            className="appearance-control"
            role="group"
            aria-label="Elegir apariencia"
          >
            <button
              aria-pressed={theme === "light"}
              className={`appearance-choice${theme === "light" ? " active" : ""}`}
              onClick={() => setTheme("light")}
              type="button"
            >
              Claro
            </button>
            <button
              aria-pressed={theme === "dark"}
              className={`appearance-choice${theme === "dark" ? " active" : ""}`}
              onClick={() => setTheme("dark")}
              type="button"
            >
              Oscuro
            </button>
          </div>
        </section>
        <div className="capability-note" aria-label="Capacidades conectadas">
          Conversación textual{" "}
          {connectedCapabilities.text ? "conectada" : "no disponible"}
        </div>
        <div className="logout-setting">
          <button
            className="logout-button"
            onClick={async () => {
              await auth.signOut();
              void navigate("/login", { replace: true });
            }}
            type="button"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M10 5H6.5A2.5 2.5 0 0 0 4 7.5v9A2.5 2.5 0 0 0 6.5 19H10M14.5 8.5 18 12l-3.5 3.5M18 12H9"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Cerrar sesión
          </button>
        </div>
      </aside>
    </>
  );
}

function formatSavedDate(value: string): string {
  return new Intl.DateTimeFormat("es", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
