import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "../api/api-error";
import { GrimorioApi } from "../api/grimorio-api";
import {
  terminalResponseStatuses,
  type AssistantResponse,
  type Conversation,
  type ResponseEvent,
  type SavedResponse,
  type TimelineItem,
} from "../api/types";
import { useGrimorioAuth } from "../auth/auth-context";
import {
  createSubmissionIds,
  reuseSubmission,
  type PendingSubmission,
} from "./idempotency";
import {
  mergeCanonicalTimeline,
  mergeChronologicalAfter,
  mergeChronologicalBefore,
  mergeOlderTimeline,
  shouldAcceptResponseState,
  upsertTimelineItem,
  type LatestResponseState,
} from "./timeline";

type LoadState = "loading" | "ready" | "error";

interface TimelineContextState {
  conversationId: string;
  responseId: string;
  olderCursor: string | null;
  newerCursor: string | null;
}

function responseToTimeline(response: AssistantResponse): TimelineItem | null {
  if (!terminalResponseStatuses.has(response.status)) return null;
  const status = response.status as TimelineItem["status"];
  return {
    id: response.id,
    conversationId: response.conversationId,
    role: "assistant",
    content: response.content,
    status,
    saved: response.saved,
    createdAt: response.createdAt,
  };
}

function sendFailureMessage(
  stage: "attachment" | "message" | "response" | "stream" | "reconcile",
  cause: unknown,
): string {
  const action = {
    attachment: "subir la fotografía",
    message: "guardar el mensaje",
    response: "iniciar la respuesta del asistente",
    stream: "recibir la respuesta del asistente",
    reconcile: "confirmar la respuesta del asistente",
  }[stage];
  if (cause instanceof ApiError) {
    const reference = cause.requestId ? " · ref. " + cause.requestId : "";
    if (cause.status === 503)
      return (
        "No pudimos " +
        action +
        ": el servicio no está disponible" +
        reference +
        ". Puedes reintentar sin duplicar."
      );
    return (
      "No pudimos " +
      action +
      " (" +
      cause.status +
      " · " +
      cause.code +
      reference +
      "). Puedes reintentar sin duplicar."
    );
  }
  return (
    "No pudimos " +
    action +
    " por un problema de conexión. Puedes reintentar sin duplicar."
  );
}

export function useConversation() {
  const { getToken, signOut } = useGrimorioAuth();
  const apiBaseUrl =
    import.meta.env.VITE_API_BASE_URL ?? window.location.origin;
  const api = useMemo(
    () => new GrimorioApi(apiBaseUrl, getToken),
    [apiBaseUrl, getToken],
  );
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [activeResponse, setActiveResponse] =
    useState<AssistantResponse | null>(null);
  const [streamingContent, setStreamingContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadingNewer, setLoadingNewer] = useState(false);
  const [loadingContext, setLoadingContext] = useState(false);
  const [timelineContext, setTimelineContext] =
    useState<TimelineContextState | null>(null);
  const [sending, setSending] = useState(false);
  const [retryContent, setRetryContent] = useState<string | null>(null);
  const [savedResponses, setSavedResponses] = useState<SavedResponse[]>([]);
  const [savedNextCursor, setSavedNextCursor] = useState<string | null>(null);
  const [savedLoaded, setSavedLoaded] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [savingResponseIds, setSavingResponseIds] = useState<Set<string>>(
    () => new Set(),
  );
  const bootstrapPromise = useRef<ReturnType<GrimorioApi["bootstrap"]> | null>(
    null,
  );
  const revalidationPromise = useRef<ReturnType<
    GrimorioApi["bootstrap"]
  > | null>(null);
  const pendingSubmission = useRef<PendingSubmission | null>(null);
  const imageCache = useRef(new Map<string, Promise<Blob>>());
  const streamAbort = useRef<AbortController | null>(null);
  const ownsStream = useRef(false);
  const recoveryGeneration = useRef(0);
  const latestResponseState = useRef<LatestResponseState>({
    responseId: null,
    sequence: 0,
    terminal: false,
  });

  const applyBootstrap = useCallback(
    (result: Awaited<ReturnType<GrimorioApi["bootstrap"]>>) => {
      setConversation(result.conversation);
      setItems((current) =>
        mergeCanonicalTimeline(current, result.timeline.items),
      );
      setNextCursor(result.timeline.nextCursor);
      setActiveResponse(result.activeResponse);
      setStreamingContent(result.activeResponse?.content ?? "");
      latestResponseState.current = {
        responseId: result.activeResponse?.id ?? null,
        sequence: result.activeResponse?.sequence ?? 0,
        terminal: result.activeResponse
          ? terminalResponseStatuses.has(result.activeResponse.status)
          : false,
      };
      setLoadState("ready");
    },
    [],
  );

  const refreshBootstrap = useCallback(async () => {
    revalidationPromise.current ??= api
      .bootstrap()
      .then((result) => {
        applyBootstrap(result);
        return result;
      })
      .finally(() => {
        revalidationPromise.current = null;
      });
    return revalidationPromise.current;
  }, [api, applyBootstrap]);

  useEffect(() => {
    let current = true;
    const request = bootstrapPromise.current ?? api.bootstrap();
    bootstrapPromise.current = request;
    void request
      .then((result) => {
        if (current) applyBootstrap(result);
      })
      .catch(async (cause: unknown) => {
        if (!current) return;
        if (cause instanceof ApiError && cause.status === 401) await signOut();
        setError(
          "No pudimos abrir la conversación. Revisa la conexión e inténtalo de nuevo.",
        );
        setLoadState("error");
      })
      .finally(() => {
        if (bootstrapPromise.current === request)
          bootstrapPromise.current = null;
      });
    return () => {
      current = false;
    };
  }, [api, applyBootstrap, signOut]);

  useEffect(() => {
    if (loadState !== "ready" || timelineContext) return;
    const revalidate = () => {
      if (ownsStream.current || document.visibilityState === "hidden") return;
      void refreshBootstrap().catch(async (cause: unknown) => {
        if (cause instanceof ApiError && cause.status === 401) await signOut();
      });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") revalidate();
    };
    window.addEventListener("focus", revalidate);
    window.addEventListener("pageshow", revalidate);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("focus", revalidate);
      window.removeEventListener("pageshow", revalidate);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [signOut, loadState, refreshBootstrap, timelineContext]);

  const reconcile = useCallback((response: AssistantResponse) => {
    const incomingTerminal = terminalResponseStatuses.has(response.status);
    const latest = latestResponseState.current;
    if (!shouldAcceptResponseState(latest, response, incomingTerminal)) return;
    latestResponseState.current = {
      responseId: response.id,
      sequence: response.sequence,
      terminal: incomingTerminal,
    };
    setActiveResponse(incomingTerminal ? null : response);
    setStreamingContent(response.content ?? "");
    const timelineItem = responseToTimeline(response);
    if (timelineItem)
      setItems((current) => upsertTimelineItem(current, timelineItem));
  }, []);

  const handleStreamEvent = useCallback((event: ResponseEvent) => {
    if (event.type === "response.delta") {
      setStreamingContent((content) => content + event.delta);
    }
    if (event.type === "response.completed") setStreamingContent(event.content);
  }, []);

  const activeResponseId = activeResponse?.id ?? null;
  const activeResponseStatus = activeResponse?.status ?? null;

  useEffect(() => {
    if (
      !activeResponseId ||
      (activeResponseStatus &&
        terminalResponseStatuses.has(activeResponseStatus)) ||
      ownsStream.current
    ) {
      return;
    }
    let cancelled = false;
    let interval: number | null = null;
    const generation = recoveryGeneration.current;
    const controller = new AbortController();
    const poll = async () => {
      if (!conversation) return;
      try {
        const response = await api.getResponse(
          conversation.id,
          activeResponseId,
        );
        if (!cancelled && generation === recoveryGeneration.current)
          reconcile(response);
      } catch (cause) {
        setSavedLoaded(true);
        if (cause instanceof ApiError && cause.status === 401) await signOut();
      }
    };
    const startPolling = () => {
      if (cancelled || interval !== null) return;
      interval = window.setInterval(() => void poll(), 1800);
      void poll();
    };
    const recover = async () => {
      if (!conversation || activeResponseStatus !== "pending") {
        startPolling();
        return;
      }
      ownsStream.current = true;
      streamAbort.current = controller;
      try {
        await api.streamResponse(
          conversation.id,
          activeResponseId,
          handleStreamEvent,
          controller.signal,
        );
        if (!cancelled) await poll();
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError")
          return;
        if (cause instanceof ApiError && cause.status === 401) {
          await signOut();
          return;
        }
        startPolling();
      } finally {
        ownsStream.current = false;
        if (streamAbort.current === controller) streamAbort.current = null;
      }
    };
    void recover();
    return () => {
      cancelled = true;
      controller.abort();
      if (interval !== null) window.clearInterval(interval);
    };
  }, [
    activeResponseId,
    activeResponseStatus,
    api,
    signOut,
    conversation,
    handleStreamEvent,
    reconcile,
  ]);

  const loadOlder = useCallback(async () => {
    const cursor = timelineContext?.olderCursor ?? nextCursor;
    const conversationId = timelineContext?.conversationId ?? conversation?.id;
    if (!conversationId || !cursor || loadingOlder) return false;
    setLoadingOlder(true);
    try {
      if (timelineContext) {
        const page = await api.timelineContext(
          conversationId,
          timelineContext.responseId,
          cursor,
        );
        setItems((current) => mergeChronologicalBefore(current, page.items));
        setTimelineContext((current) =>
          current ? { ...current, olderCursor: page.olderCursor } : current,
        );
      } else {
        const page = await api.timeline(conversationId, cursor);
        setItems((current) => mergeOlderTimeline(current, page.items));
        setNextCursor(page.nextCursor);
      }
      return true;
    } finally {
      setLoadingOlder(false);
    }
  }, [api, conversation, loadingOlder, nextCursor, timelineContext]);

  const loadNewer = useCallback(async () => {
    if (!timelineContext?.newerCursor || loadingNewer) return false;
    setLoadingNewer(true);
    try {
      const page = await api.timelineContext(
        timelineContext.conversationId,
        timelineContext.responseId,
        timelineContext.newerCursor,
      );
      setItems((current) => mergeChronologicalAfter(current, page.items));
      setTimelineContext((current) =>
        current ? { ...current, newerCursor: page.newerCursor } : current,
      );
      return true;
    } finally {
      setLoadingNewer(false);
    }
  }, [api, loadingNewer, timelineContext]);

  const openSavedContext = useCallback(
    async (saved: SavedResponse) => {
      if (loadingContext) return false;
      setLoadingContext(true);
      setError(null);
      try {
        const page = await api.timelineContext(
          saved.conversationId,
          saved.responseId,
        );
        setItems(page.items);
        setTimelineContext({
          conversationId: saved.conversationId,
          responseId: page.anchorId,
          olderCursor: page.olderCursor,
          newerCursor: page.newerCursor,
        });
        setActiveResponse(null);
        setStreamingContent("");
        return true;
      } catch (cause) {
        if (cause instanceof ApiError && cause.status === 401) await signOut();
        setError(
          cause instanceof ApiError && cause.status === 404
            ? "Esta huella ya no está disponible."
            : "No pudimos abrir el momento de esta huella.",
        );
        return false;
      } finally {
        setLoadingContext(false);
      }
    },
    [api, loadingContext, signOut],
  );

  const showLatest = useCallback(async () => {
    if (!timelineContext) return true;
    setTimelineContext(null);
    setItems([]);
    try {
      await refreshBootstrap();
      return true;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) await signOut();
      setError("No pudimos volver a los mensajes recientes.");
      return false;
    }
  }, [refreshBootstrap, signOut, timelineContext]);

  const loadSaved = useCallback(
    async (older = false) => {
      if (loadingSaved || (older && !savedNextCursor)) return false;
      setLoadingSaved(true);
      try {
        const page = await api.savedResponses(
          older ? (savedNextCursor ?? undefined) : undefined,
        );
        setSavedResponses((current) =>
          older
            ? [
                ...current,
                ...page.items.filter(
                  (item) =>
                    !current.some(
                      (existing) => existing.responseId === item.responseId,
                    ),
                ),
              ]
            : page.items,
        );
        setSavedNextCursor(page.nextCursor);
        setSavedLoaded(true);
        return true;
      } catch (cause) {
        if (cause instanceof ApiError && cause.status === 401) await signOut();
        setError("No pudimos cargar tus huellas.");
        return false;
      } finally {
        setLoadingSaved(false);
      }
    },
    [api, signOut, loadingSaved, savedNextCursor],
  );

  const toggleSaved = useCallback(
    async (item: TimelineItem) => {
      if (
        item.role !== "assistant" ||
        item.status !== "completed" ||
        !item.content ||
        savingResponseIds.has(item.id)
      )
        return false;
      const wasSaved = item.saved;
      setSavingResponseIds((current) => new Set(current).add(item.id));
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, saved: !wasSaved } : entry,
        ),
      );
      if (wasSaved) {
        setSavedResponses((current) =>
          current.filter((entry) => entry.responseId !== item.id),
        );
      } else {
        setSavedResponses((current) => [
          {
            responseId: item.id,
            conversationId: item.conversationId,
            content: item.content as string,
            createdAt: item.createdAt,
            savedAt: new Date().toISOString(),
          },
          ...current.filter((entry) => entry.responseId !== item.id),
        ]);
      }
      try {
        const state = wasSaved
          ? await api.unsaveResponse(item.conversationId, item.id)
          : await api.saveResponse(item.conversationId, item.id);
        setItems((current) =>
          current.map((entry) =>
            entry.id === item.id ? { ...entry, saved: state.saved } : entry,
          ),
        );
        if (!state.saved) {
          setSavedResponses((current) =>
            current.filter((entry) => entry.responseId !== item.id),
          );
        } else if (state.savedAt) {
          setSavedResponses((current) =>
            current.map((entry) =>
              entry.responseId === item.id
                ? { ...entry, savedAt: state.savedAt as string }
                : entry,
            ),
          );
        }
        return true;
      } catch (cause) {
        setItems((current) =>
          current.map((entry) =>
            entry.id === item.id ? { ...entry, saved: wasSaved } : entry,
          ),
        );
        await loadSaved();
        if (cause instanceof ApiError && cause.status === 401) await signOut();
        setError(
          wasSaved
            ? "No pudimos olvidar esta huella."
            : "No pudimos recordar esta huella.",
        );
        return false;
      } finally {
        setSavingResponseIds((current) => {
          const next = new Set(current);
          next.delete(item.id);
          return next;
        });
      }
    },
    [api, signOut, loadSaved, savingResponseIds],
  );

  const removeSaved = useCallback(
    async (saved: SavedResponse) => {
      if (savingResponseIds.has(saved.responseId)) return false;
      setSavingResponseIds((current) => new Set(current).add(saved.responseId));
      setSavedResponses((current) =>
        current.filter((item) => item.responseId !== saved.responseId),
      );
      setItems((current) =>
        current.map((item) =>
          item.id === saved.responseId ? { ...item, saved: false } : item,
        ),
      );
      try {
        await api.unsaveResponse(saved.conversationId, saved.responseId);
        return true;
      } catch (cause) {
        setSavedResponses((current) =>
          [saved, ...current].sort((left, right) =>
            right.savedAt.localeCompare(left.savedAt),
          ),
        );
        setItems((current) =>
          current.map((item) =>
            item.id === saved.responseId ? { ...item, saved: true } : item,
          ),
        );
        if (cause instanceof ApiError && cause.status === 401) await signOut();
        setError("No pudimos olvidar esta huella.");
        return false;
      } finally {
        setSavingResponseIds((current) => {
          const next = new Set(current);
          next.delete(saved.responseId);
          return next;
        });
      }
    },
    [api, signOut, savingResponseIds],
  );

  const send = useCallback(
    async (input: { content?: string; photo?: File }) => {
      const content = input.content?.trim();
      if (
        (!content && !input.photo) ||
        !conversation ||
        activeResponse ||
        sending
      )
        return false;
      const semanticKey = `${content ?? ""}\u0000${input.photo?.name ?? ""}\u0000${input.photo?.size ?? ""}\u0000${input.photo?.lastModified ?? ""}`;
      const submission = reuseSubmission(
        pendingSubmission.current,
        semanticKey,
        createSubmissionIds,
      );
      pendingSubmission.current = submission;
      let createdResponse: AssistantResponse | null = null;
      let stage:
        "attachment" | "message" | "response" | "stream" | "reconcile" =
        input.photo ? "attachment" : "message";
      setSending(true);
      setError(null);
      setRetryContent(null);
      try {
        const attachment = input.photo
          ? await api.uploadImage(conversation.id, {
              clientAttachmentId: `web-attachment-${submission.clientMessageId}`,
              image: input.photo,
            })
          : null;
        stage = "message";
        const message = await api.appendMessage(conversation.id, {
          clientMessageId: submission.clientMessageId,
          ...(content ? { content } : {}),
          ...(attachment ? { imageAttachmentId: attachment.id } : {}),
        });
        setItems((current) =>
          upsertTimelineItem(current, {
            id: message.id,
            conversationId: message.conversationId,
            role: "user",
            content: message.content,
            imageAttachment: message.imageAttachment ?? attachment,
            status: "completed",
            saved: false,
            createdAt: message.createdAt,
          }),
        );
        stage = "response";
        const response = await api.createResponse(conversation.id, {
          clientResponseId: submission.clientResponseId,
          sourceMessageId: message.id,
        });
        createdResponse = response;
        ownsStream.current = true;
        latestResponseState.current = {
          responseId: response.id,
          sequence: response.sequence,
          terminal: terminalResponseStatuses.has(response.status),
        };
        setActiveResponse(response);
        setStreamingContent("");
        const controller = new AbortController();
        streamAbort.current = controller;
        stage = "stream";
        await api.streamResponse(
          conversation.id,
          response.id,
          handleStreamEvent,
          controller.signal,
        );
        stage = "reconcile";
        const durable = await api.getResponse(conversation.id, response.id);
        reconcile(durable);
        pendingSubmission.current = null;
        return true;
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError")
          return true;
        if (cause instanceof ApiError && cause.status === 401) {
          await signOut();
          return false;
        }
        if (
          cause instanceof ApiError &&
          cause.code === "response_already_active"
        ) {
          const recovered = await refreshBootstrap();
          setActiveResponse(recovered.activeResponse);
          return false;
        }
        if (createdResponse) {
          try {
            const durable = await api.getResponse(
              conversation.id,
              createdResponse.id,
            );
            reconcile(durable);
            pendingSubmission.current = null;
            setRetryContent(null);
            setError(
              terminalResponseStatuses.has(durable.status)
                ? null
                : "La respuesta continúa y se recuperará automáticamente.",
            );
            return true;
          } catch {
            // The stable submission identifiers remain available for retry.
          }
        }
        setRetryContent(content ?? null);
        setError(sendFailureMessage(stage, cause));
        return false;
      } finally {
        ownsStream.current = false;
        streamAbort.current = null;
        setSending(false);
      }
    },
    [
      activeResponse,
      api,
      signOut,
      conversation,
      handleStreamEvent,
      reconcile,
      refreshBootstrap,
      sending,
    ],
  );

  const loadImage = useCallback(
    (conversationId: string, attachmentId: string) => {
      const key = `${conversationId}:${attachmentId}`;
      const cached = imageCache.current.get(key);
      if (cached) return cached;
      const request = api
        .imageContent(conversationId, attachmentId)
        .catch((cause) => {
          imageCache.current.delete(key);
          throw cause;
        });
      imageCache.current.set(key, request);
      return request;
    },
    [api],
  );

  const transcribeAudio = useCallback(
    async (audio: Blob) => {
      setSending(true);
      setError(null);
      try {
        const result = await api.transcribeAudio({
          audio,
          clientTranscriptionId: `web-transcription-${crypto.randomUUID()}`,
          language: "es",
        });
        return typeof result.text === "string" ? result.text : null;
      } catch (cause) {
        if (cause instanceof ApiError && cause.status === 401) await signOut();
        setError("No pudimos transcribir la nota. Inténtalo de nuevo.");
        return null;
      } finally {
        setSending(false);
      }
    },
    [api, signOut],
  );

  const cancel = useCallback(async () => {
    if (!conversation || !activeResponse) return;
    recoveryGeneration.current += 1;
    streamAbort.current?.abort();
    setSending(true);
    try {
      const response = await api.cancelResponse(
        conversation.id,
        activeResponse.id,
      );
      reconcile(response);
      pendingSubmission.current = null;
      setRetryContent(null);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) await signOut();
      setError(
        "No pudimos confirmar la detención. El estado se recuperará al volver a abrir.",
      );
    } finally {
      setSending(false);
    }
  }, [activeResponse, api, signOut, conversation, reconcile]);

  return {
    activeResponse,
    cancel,
    error,
    items,
    loadImage,
    loadNewer,
    loadOlder,
    loadSaved,
    loadingSaved,
    loadingOlder,
    loadingNewer,
    loadingContext,
    loadState,
    nextCursor: timelineContext?.olderCursor ?? nextCursor,
    newerCursor: timelineContext?.newerCursor ?? null,
    openSavedContext,
    refreshBootstrap,
    removeSaved,
    retryContent,
    savedLoaded,
    savedNextCursor,
    savedResponses,
    savingResponseIds,
    send,
    sending,
    showLatest,
    streamingContent,
    transcribeAudio,
    toggleSaved,
    timelineAnchorId: timelineContext?.responseId ?? null,
  };
}
