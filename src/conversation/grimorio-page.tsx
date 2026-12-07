import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Composer, type ComposerHandle } from "./composer";
import { PresenceMark } from "./presence-mark";
import { TimelineView } from "./timeline-view";
import { useConversation } from "./use-conversation";
import { isNearConversationEnd } from "./timeline";
import { GrimorioDrawer } from "../navigation/grimorio-drawer";

export function GrimorioPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const scrollContainer = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const composer = useRef<ComposerHandle>(null);
  const [toast, setToast] = useState("");
  const [homePulse, setHomePulse] = useState(false);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const conversation = useConversation();
  const section = location.pathname === "/guardadas" ? "saved" : null;

  useEffect(() => {
    if (conversation.loadState !== "ready" || !followLatest.current) return;
    requestAnimationFrame(() => {
      const node = scrollContainer.current;
      if (node) node.scrollTop = node.scrollHeight;
    });
  }, [
    conversation.activeResponse?.id,
    conversation.activeResponse?.status,
    conversation.items.length,
    conversation.loadState,
    conversation.streamingContent,
  ]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  function keepLatestInView(behavior: ScrollBehavior = "auto") {
    if (!followLatest.current) return;
    requestAnimationFrame(() => {
      const node = scrollContainer.current;
      node?.scrollTo({ top: node.scrollHeight, behavior });
    });
  }

  async function sendMessage(input: Parameters<typeof conversation.send>[0]) {
    followLatest.current = true;
    setShowJumpToLatest(false);
    keepLatestInView();
    return conversation.send(input);
  }

  async function loadOlderPreservingPosition() {
    const node = scrollContainer.current;
    if (!node || !conversation.nextCursor || conversation.loadingOlder) return;
    const previousHeight = node.scrollHeight;
    const previousTop = node.scrollTop;
    const loaded = await conversation.loadOlder();
    if (loaded) {
      requestAnimationFrame(() => {
        node.scrollTop = previousTop + (node.scrollHeight - previousHeight);
      });
    }
  }

  async function openSavedContext(
    item: Parameters<typeof conversation.openSavedContext>[0],
  ) {
    followLatest.current = false;
    if (await conversation.openSavedContext(item)) void navigate("/");
  }

  useEffect(() => {
    if (!conversation.timelineAnchorId) return;
    requestAnimationFrame(() => {
      const anchor = Array.from(
        scrollContainer.current?.querySelectorAll<HTMLElement>(
          "[data-timeline-id]",
        ) ?? [],
      ).find(
        (element) =>
          element.dataset.timelineId === conversation.timelineAnchorId,
      );
      anchor?.scrollIntoView?.({ block: "center" });
    });
  }, [conversation.items, conversation.timelineAnchorId]);

  async function goToLatestConversation() {
    followLatest.current = true;
    if (!(await conversation.showLatest())) return;
    const node = scrollContainer.current;
    const remaining = node
      ? node.scrollHeight - node.scrollTop - node.clientHeight
      : 0;
    node?.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
    setShowJumpToLatest(false);
    setHomePulse(false);
    requestAnimationFrame(() => setHomePulse(true));
    window.setTimeout(
      () => {
        setHomePulse(false);
        composer.current?.focusText();
      },
      remaining > 80 ? 520 : 300,
    );
  }

  async function toggleRemembered(
    item: Parameters<typeof conversation.toggleSaved>[0],
  ) {
    const remembered = item.saved;
    if (await conversation.toggleSaved(item)) {
      setToast(remembered ? "Huella olvidada" : "Huella recordada");
    }
  }

  async function forgetSaved(
    item: Parameters<typeof conversation.removeSaved>[0],
  ) {
    if (await conversation.removeSaved(item)) setToast("Huella olvidada");
  }

  if (conversation.loadState === "loading") {
    return (
      <main className="auth-loading">
        <span className="presence-loader" />
        <span>Recuperando la conversación…</span>
      </main>
    );
  }
  if (conversation.loadState === "error") {
    return (
      <main className="auth-loading error-state">
        <p>{conversation.error}</p>
        <button
          className="primary-button"
          onClick={() => void conversation.refreshBootstrap()}
          type="button"
        >
          Volver a intentar
        </button>
      </main>
    );
  }

  return (
    <main className="screen app-screen active">
      <header className="app-header">
        <div className="header-inner">
          <div className="identity" aria-label="El asistente">
            <button
              aria-label="Ir al final de la conversación"
              className={`identity-mark${homePulse ? " home-pulse" : ""}`}
              onClick={() => void goToLatestConversation()}
              type="button"
            >
              <PresenceMark compact />
            </button>
            <div className="identity-copy">
              <p className="identity-name">El asistente</p>
              <p className="identity-sub">Conversación</p>
            </div>
          </div>
          <button
            aria-label="Abrir menú"
            className="history-button"
            onClick={() => navigate("/guardadas")}
            type="button"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4.5 6.5h15M4.5 12h15M4.5 17.5h9"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <circle
                cx="18"
                cy="17.5"
                r="2"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
          </button>
        </div>
      </header>
      <div
        className="conversation-scroll"
        data-testid="conversation-scroll"
        onScroll={(event) => {
          const node = event.currentTarget;
          const nearConversationEnd = isNearConversationEnd(
            node.scrollTop,
            node.clientHeight,
            node.scrollHeight,
          );
          followLatest.current = nearConversationEnd;
          setShowJumpToLatest(!nearConversationEnd);
          if (node.scrollTop <= 12) void loadOlderPreservingPosition();
          if (
            conversation.newerCursor &&
            !conversation.loadingNewer &&
            isNearConversationEnd(
              node.scrollTop,
              node.clientHeight,
              node.scrollHeight,
              40,
            )
          )
            void conversation.loadNewer();
        }}
        ref={scrollContainer}
      >
        <section className="conversation" aria-label="Historia" aria-live="off">
          <div
            className={`history-loader${conversation.loadingOlder ? " visible" : ""}`}
            role="status"
          >
            Cargando fragmentos anteriores{" "}
            <span className="history-loader-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </div>
          <TimelineView
            activeResponse={conversation.activeResponse}
            anchorId={conversation.timelineAnchorId}
            items={conversation.items}
            onChoosePhoto={() => composer.current?.choosePhoto()}
            onFocusText={() => composer.current?.focusText()}
            onLoadImage={conversation.loadImage}
            onImageReady={() => keepLatestInView()}
            onStartRecording={() => void composer.current?.startRecording()}
            onToggleSaved={toggleRemembered}
            savingResponseIds={conversation.savingResponseIds}
            streamingContent={conversation.streamingContent}
          />
        </section>
      </div>
      {showJumpToLatest && (
        <button
          aria-label="Volver al final de la conversación"
          className="jump-to-latest"
          onClick={() => void goToLatestConversation()}
          type="button"
        >
          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
            <path
              d="m7 10 5 5 5-5"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
            />
          </svg>
        </button>
      )}
      {conversation.error && (
        <div className="conversation-error" role="alert">
          {conversation.error}
        </div>
      )}
      <Composer
        activeResponse={conversation.activeResponse}
        nudge={homePulse}
        onCancel={conversation.cancel}
        onNotice={setToast}
        onSend={sendMessage}
        onTranscribe={conversation.transcribeAudio}
        ref={composer}
        sending={conversation.sending}
      />
      <GrimorioDrawer
        loadingSaved={conversation.loadingSaved}
        onLoadSaved={conversation.loadSaved}
        onOpenSaved={openSavedContext}
        onRemoveSaved={forgetSaved}
        savedLoaded={conversation.savedLoaded}
        savedNextCursor={conversation.savedNextCursor}
        savedResponses={conversation.savedResponses}
        savingResponseIds={conversation.savingResponseIds}
        section={section}
      />
      <div className={`toast${toast ? " visible" : ""}`} role="status">
        {toast}
      </div>
    </main>
  );
}
