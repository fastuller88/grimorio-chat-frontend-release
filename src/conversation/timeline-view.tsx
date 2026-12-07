import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { AssistantResponse, TimelineItem } from "../api/types";
import { SageSigil } from "./presence-mark";

export function TimelineView({
  activeResponse,
  anchorId,
  items,
  onChoosePhoto,
  onFocusText,
  onLoadImage,
  onImageReady,
  onToggleSaved,
  savingResponseIds,
  onStartRecording,
  streamingContent,
}: {
  activeResponse: AssistantResponse | null;
  anchorId?: string | null;
  items: TimelineItem[];
  onChoosePhoto: () => void;
  onFocusText: () => void;
  onLoadImage: (
    conversationId: string,
    attachmentId: string,
    signal?: AbortSignal,
  ) => Promise<Blob>;
  onImageReady: () => void;
  onStartRecording: () => void;
  onToggleSaved: (item: TimelineItem) => Promise<void>;
  savingResponseIds: Set<string>;
  streamingContent: string;
}) {
  return (
    <>
      {items.length === 0 && !activeResponse && (
        <Welcome
          onChoosePhoto={onChoosePhoto}
          onFocusText={onFocusText}
          onStartRecording={onStartRecording}
        />
      )}
      {items.map((item) =>
        item.role === "user" ? (
          <article
            className={`human-fragment${item.imageAttachment ? " has-image" : ""}`}
            data-timeline-id={item.id}
            key={item.id}
          >
            {item.imageAttachment && (
              <AuthenticatedImage
                attachmentId={item.imageAttachment.id}
                conversationId={item.conversationId}
                load={onLoadImage}
                onReady={onImageReady}
              />
            )}
            {item.content && (
              <div className="fragment-text">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {item.content}
                </ReactMarkdown>
              </div>
            )}
          </article>
        ) : (
          <SageMessage
            anchored={item.id === anchorId}
            item={item}
            key={item.id}
            onToggleSaved={onToggleSaved}
            saving={savingResponseIds.has(item.id)}
          />
        ),
      )}
      {activeResponse &&
        (streamingContent ? (
          <article
            className="sage-entry active-response"
            data-response-id={activeResponse.id}
          >
            <SageSigil />
            <div
              className="sage-body response-copy"
              aria-live="polite"
              aria-atomic="true"
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {streamingContent}
              </ReactMarkdown>
            </div>
          </article>
        ) : (
          <div className="processing" data-response-id={activeResponse.id}>
            <SageSigil />
            <div className="processing-copy">
              Leyendo con atención
              <span className="thinking-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </div>
          </div>
        ))}
    </>
  );
}

function AuthenticatedImage({
  attachmentId,
  conversationId,
  load,
  onReady,
}: {
  attachmentId: string;
  conversationId: string;
  load: (
    conversationId: string,
    attachmentId: string,
    signal?: AbortSignal,
  ) => Promise<Blob>;
  onReady: () => void;
}) {
  const [source, setSource] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const thumbnailButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    void load(conversationId, attachmentId, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setSource(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachmentId, conversationId, load]);

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    const thumbnail = thumbnailButton.current;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("keydown", close);
      document.body.style.overflow = previousOverflow;
      thumbnail?.focus();
    };
  }, [expanded]);

  if (!source) {
    return (
      <div
        className="message-image-thumbnail message-image-loading"
        aria-label="Cargando fotografía"
      />
    );
  }

  return (
    <>
      <button
        aria-label="Ampliar fotografía"
        className="message-image-button"
        onClick={() => setExpanded(true)}
        ref={thumbnailButton}
        type="button"
      >
        <img
          className="message-image-thumbnail"
          onLoad={onReady}
          src={source}
          alt="Fotografía enviada"
        />
      </button>
      {expanded &&
        createPortal(
          <div
            aria-label="Fotografía ampliada"
            aria-modal="true"
            className="image-lightbox"
            onClick={() => setExpanded(false)}
            role="dialog"
          >
            <button
              aria-label="Cerrar fotografía"
              className="image-lightbox-close"
              onClick={() => setExpanded(false)}
              ref={closeButton}
              type="button"
            >
              ×
            </button>
            <img
              alt="Fotografía enviada en tamaño completo"
              className="image-lightbox-content"
              onClick={(event) => event.stopPropagation()}
              src={source}
            />
          </div>,
          document.body,
        )}
    </>
  );
}

function SageMessage({
  anchored,
  item,
  onToggleSaved,
  saving,
}: {
  anchored: boolean;
  item: TimelineItem;
  onToggleSaved: (item: TimelineItem) => Promise<void>;
  saving: boolean;
}) {
  return (
    <article
      aria-label={anchored ? "Huella seleccionada" : undefined}
      className={`sage-entry response-${item.status}${anchored ? " timeline-anchor" : ""}`}
      data-timeline-id={item.id}
    >
      <SageSigil />
      <div>
        <div className="sage-body response-copy">
          {item.content ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {item.content}
            </ReactMarkdown>
          ) : (
            <p className="response-state">
              {item.status === "cancelled"
                ? "Respuesta detenida."
                : "Esta respuesta no pudo completarse."}
            </p>
          )}
        </div>
        <div className="sage-meta">
          <button
            aria-label={item.saved ? "Olvidar huella" : "Recordar huella"}
            aria-pressed={item.saved}
            className={`save-button${item.saved ? " saved" : ""}`}
            disabled={saving || item.status !== "completed" || !item.content}
            onClick={() => void onToggleSaved(item)}
            type="button"
          >
            <span aria-hidden="true">{item.saved ? "♥" : "♡"}</span>
            <span>
              {saving
                ? item.saved
                  ? "Olvidando…"
                  : "Recordando…"
                : item.saved
                  ? "Huella recordada"
                  : "Recordar huella"}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}

function Welcome({
  onChoosePhoto,
  onFocusText,
  onStartRecording,
}: {
  onChoosePhoto: () => void;
  onFocusText: () => void;
  onStartRecording: () => void;
}) {
  return (
    <>
      <article className="sage-entry" id="welcomeEntry">
        <SageSigil />
        <div className="sage-body">
          <p>No voy a fingir que ya te conozco.</p>
          <p>
            Puedes preguntarme algo, contarme algo o mostrarme algo de tu mundo.
            Puede ser una foto, una página, una idea o algo que prefieras contar
            con tu voz.
          </p>
          <p>No tiene que ser importante ni profundo. Empieza como te salga.</p>
        </div>
      </article>
      <div className="welcome-actions" aria-label="Formas de comenzar">
        <button className="quick-action" onClick={onFocusText} type="button">
          <MessageIcon />
          Escribir
        </button>
        <button className="quick-action" onClick={onChoosePhoto} type="button">
          <PhotoIcon />
          Mostrar una foto
        </button>
        <button
          className="quick-action"
          onClick={onStartRecording}
          type="button"
        >
          <MicIcon />
          Contarlo con mi voz
        </button>
      </div>
    </>
  );
}

function MessageIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 5.5h14v10H9l-4 3v-13Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PhotoIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="3.5"
        y="5"
        width="17"
        height="14"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle cx="9" cy="10" r="1.7" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="m5.5 17 4.5-4 3.2 2.7 2.6-2.2 2.7 3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="8"
        y="3.5"
        width="8"
        height="12"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
