import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import type { AssistantResponse } from "../api/types";

export interface ComposerHandle {
  choosePhoto: () => void;
  focusText: () => void;
  startRecording: () => Promise<void>;
}

interface LocalAttachment {
  url: string;
}

interface LocalPhoto extends LocalAttachment {
  file: File;
  name: string;
}

interface LocalAudio extends LocalAttachment {
  blob: Blob;
  duration: number;
}

export const Composer = forwardRef<
  ComposerHandle,
  {
    activeResponse: AssistantResponse | null;
    nudge: boolean;
    onCancel: () => Promise<void>;
    onNotice: (message: string) => void;
    onSend: (input: { content?: string; photo?: File }) => Promise<boolean>;
    onTranscribe: (audio: Blob) => Promise<string | null>;
    sending: boolean;
  }
>(function Composer(
  { activeResponse, nudge, onCancel, onNotice, onSend, onTranscribe, sending },
  handle,
) {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<LocalPhoto | null>(null);
  const [audio, setAudio] = useState<LocalAudio | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingLevels, setRecordingLevels] = useState<number[]>(() =>
    Array.from({ length: 38 }, () => 0),
  );
  const textarea = useRef<HTMLTextAreaElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const audioPlayer = useRef<HTMLAudioElement>(null);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const mediaStream = useRef<MediaStream | null>(null);
  const recordingChunks = useRef<Blob[]>([]);
  const recordingTimer = useRef<number | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const audioMeterFrame = useRef<number | null>(null);
  const recordingDuration = useRef(0);
  const discardRecording = useRef(false);
  const blocked = Boolean(activeResponse) || sending;
  const hasLocalAttachment = Boolean(photo || audio);
  const hasDraft = Boolean(text.trim() || hasLocalAttachment);

  function stopAudioMeter() {
    if (audioMeterFrame.current !== null) {
      window.cancelAnimationFrame(audioMeterFrame.current);
      audioMeterFrame.current = null;
    }
    if (audioContext.current) void audioContext.current.close();
    audioContext.current = null;
    setRecordingLevels(Array.from({ length: 38 }, () => 0));
  }

  function startAudioMeter(stream: MediaStream) {
    if (!window.AudioContext) return;
    const context = new AudioContext();
    try {
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      context.createMediaStreamSource(stream).connect(analyser);
      audioContext.current = context;
      const samples = new Uint8Array(analyser.fftSize);
      let levels = Array.from({ length: 38 }, () => 0);
      let lastSampleAt = 0;
      let envelope = 0;
      const measure = (now: number) => {
        if (now - lastSampleAt >= 115) {
          analyser.getByteTimeDomainData(samples);
          let energy = 0;
          for (const sample of samples) {
            const amplitude = (sample - 128) / 128;
            energy += amplitude * amplitude;
          }
          const rms = Math.sqrt(energy / samples.length);
          const decibels = 20 * Math.log10(Math.max(rms, 0.00001));
          const perceptual = Math.min(1, Math.max(0, (decibels + 48) / 36));
          const gated = perceptual < 0.08 ? 0 : Math.pow(perceptual, 1.2);
          envelope =
            gated > envelope ? gated : Math.max(gated, envelope * 0.58);
          levels = [...levels.slice(1), envelope];
          setRecordingLevels(levels);
          lastSampleAt = now;
        }
        audioMeterFrame.current = window.requestAnimationFrame(measure);
      };
      audioMeterFrame.current = window.requestAnimationFrame(measure);
    } catch {
      void context.close();
      audioContext.current = null;
    }
  }

  function stopMediaTracks() {
    stopAudioMeter();
    mediaStream.current?.getTracks().forEach((track) => track.stop());
    mediaStream.current = null;
  }

  function stopTimer() {
    if (recordingTimer.current !== null) {
      window.clearInterval(recordingTimer.current);
      recordingTimer.current = null;
    }
  }

  function clearPhoto() {
    setPhoto((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
    if (photoInput.current) photoInput.current.value = "";
  }

  function clearAudio() {
    audioPlayer.current?.pause();
    setAudioPlaying(false);
    setAudio((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
  }

  async function startRecording() {
    if (blocked || recording) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      onNotice("Este navegador no permite grabar audio desde esta página");
      return;
    }
    try {
      clearAudio();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaStream.current = stream;
      mediaRecorder.current = recorder;
      startAudioMeter(stream);
      recordingChunks.current = [];
      discardRecording.current = false;
      recordingDuration.current = 0;
      setRecordingSeconds(0);
      recorder.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) recordingChunks.current.push(event.data);
      });
      recorder.addEventListener("stop", () => {
        void (async () => {
          stopTimer();
          stopMediaTracks();
          setRecording(false);
          const chunks = recordingChunks.current;
          const duration = Math.max(recordingDuration.current, 1);
          mediaRecorder.current = null;
          recordingChunks.current = [];
          if (discardRecording.current || chunks.length === 0) return;
          const blob = new Blob(chunks, {
            type: recorder.mimeType || "audio/webm",
          });
          onNotice("Transcribiendo tu nota de voz…");
          const transcription = await onTranscribe(blob);
          if (transcription !== null) {
            setText(transcription);
            textarea.current?.focus();
            onNotice("Transcripción lista para revisar.");
            return;
          }
          setAudio({
            blob,
            url: URL.createObjectURL(blob),
            duration,
          });
        })();
      });
      recorder.start();
      setRecording(true);
      recordingTimer.current = window.setInterval(() => {
        recordingDuration.current += 1;
        setRecordingSeconds(recordingDuration.current);
      }, 1000);
    } catch {
      stopTimer();
      stopMediaTracks();
      setRecording(false);
      onNotice("No se pudo usar el micrófono. Revisa el permiso del navegador");
    }
  }

  function finishRecording(discard: boolean) {
    discardRecording.current = discard;
    const recorder = mediaRecorder.current;
    if (recorder?.state !== "inactive") recorder?.stop();
  }

  function choosePhoto() {
    if (!blocked && !recording) photoInput.current?.click();
  }

  function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onNotice("Selecciona un archivo de imagen válido");
      event.target.value = "";
      return;
    }
    setPhoto((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return { file, name: file.name, url: URL.createObjectURL(file) };
    });
    onNotice("Fotografía lista para enviar.");
  }

  useImperativeHandle(handle, () => ({
    choosePhoto,
    focusText: () => textarea.current?.focus({ preventScroll: true }),
    startRecording,
  }));

  useEffect(
    () => () => {
      discardRecording.current = true;
      if (mediaRecorder.current?.state !== "inactive")
        mediaRecorder.current?.stop();
      if (recordingTimer.current !== null) {
        window.clearInterval(recordingTimer.current);
        recordingTimer.current = null;
      }
      if (audioMeterFrame.current !== null) {
        window.cancelAnimationFrame(audioMeterFrame.current);
        audioMeterFrame.current = null;
      }
      if (audioContext.current) void audioContext.current.close();
      audioContext.current = null;
      mediaStream.current?.getTracks().forEach((track) => track.stop());
      mediaStream.current = null;
      if (photo) URL.revokeObjectURL(photo.url);
      if (audio) URL.revokeObjectURL(audio.url);
    },
    [audio, photo],
  );

  useEffect(() => {
    const node = textarea.current;
    if (!node) return;
    node.style.height = "42px";
    node.style.height = Math.min(node.scrollHeight, 132) + "px";
  }, [text]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (blocked) return;
    if (audio) {
      const transcription = await onTranscribe(audio.blob);
      if (transcription !== null) {
        clearAudio();
        setText(transcription);
        textarea.current?.focus();
      }
      return;
    }
    const content = text.trim();
    if (!content && !photo) return;
    const submittedPhoto = photo;
    setText("");
    if (submittedPhoto) clearPhoto();
    const completed = await onSend({
      ...(content ? { content } : {}),
      ...(submittedPhoto ? { photo: submittedPhoto.file } : {}),
    });
    if (!completed) {
      setText(content);
      if (submittedPhoto) {
        setPhoto({
          file: submittedPhoto.file,
          name: submittedPhoto.name,
          url: URL.createObjectURL(submittedPhoto.file),
        });
      }
    }
  }

  const hideMicrophone = hasDraft || blocked;

  return (
    <div className="composer-zone">
      <form
        className={`composer${nudge ? " home-nudge" : ""}`}
        aria-label="Crear un fragmento"
        onSubmit={(event) => void submit(event)}
      >
        <input
          accept="image/*"
          aria-label="Seleccionar fotografía"
          hidden
          onChange={handlePhoto}
          ref={photoInput}
          type="file"
        />
        <div
          className={`attachment-tray${hasLocalAttachment ? " visible" : ""}`}
        >
          {photo && (
            <div className="attachment-thumb">
              <img alt={photo.name} src={photo.url} />
              <button
                aria-label="Quitar fotografía"
                className="remove-attachment"
                onClick={clearPhoto}
                type="button"
              >
                <CloseIcon />
              </button>
            </div>
          )}
          {audio && (
            <div className="audio-attachment">
              <button
                aria-label={audioPlaying ? "Pausar nota" : "Reproducir nota"}
                className="audio-play"
                onClick={() => {
                  const player = audioPlayer.current;
                  if (!player) return;
                  if (player.paused) void player.play();
                  else player.pause();
                }}
                type="button"
              >
                {audioPlaying ? <PauseIcon /> : <PlayIcon />}
              </button>
              <div className="wave-mini" aria-hidden="true">
                <WaveBars count={24} />
              </div>
              <span className="audio-duration">
                {formatDuration(audio.duration)}
              </span>
              <button
                aria-label="Quitar audio"
                className="remove-attachment"
                onClick={clearAudio}
                type="button"
              >
                <CloseIcon />
              </button>
              <audio
                onEnded={() => setAudioPlaying(false)}
                onPause={() => setAudioPlaying(false)}
                onPlay={() => setAudioPlaying(true)}
                preload="metadata"
                ref={audioPlayer}
                src={audio.url}
              />
            </div>
          )}
          {audio && (
            <p className="local-attachment-note">
              Se transcribirá antes de enviar
            </p>
          )}
        </div>
        <div className="composer-main" hidden={recording}>
          <button
            aria-label="Añadir fotografía"
            className="tool-button"
            disabled={blocked}
            onClick={choosePhoto}
            type="button"
          >
            <PhotoIcon />
          </button>
          <textarea
            aria-label="Escribir un mensaje"
            className="composer-text"
            disabled={blocked}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                window.innerWidth > 640
              ) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={
              activeResponse
                ? "El asistente está respondiendo…"
                : hasLocalAttachment
                  ? "Añade algo, si quieres…"
                  : "Cuéntame algo o muéstrame algo…"
            }
            ref={textarea}
            rows={1}
            value={text}
          />
          {!hideMicrophone && (
            <button
              aria-label="Grabar nota de voz"
              className="tool-button"
              disabled={blocked}
              onClick={() => void startRecording()}
              type="button"
            >
              <MicIcon />
            </button>
          )}
          {!activeResponse && hasDraft && (
            <button
              aria-label="Enviar fragmento"
              className="send-button visible"
              disabled={sending}
              type="submit"
            >
              <SendIcon />
            </button>
          )}
          {activeResponse && (
            <button
              aria-label="Detener respuesta"
              className="stop-response-button visible"
              disabled={sending}
              onClick={() => void onCancel()}
              title="Detener respuesta"
              type="button"
            >
              <span aria-hidden="true" />
            </button>
          )}
        </div>
        <div className={`recording-panel${recording ? " visible" : ""}`}>
          <span className="recording-time">
            {formatDuration(recordingSeconds)}
          </span>
          <div className="recording-wave" aria-hidden="true">
            <WaveBars count={38} levels={recordingLevels} />
          </div>
          <button
            className="recording-action recording-cancel"
            onClick={() => finishRecording(true)}
            type="button"
          >
            Cancelar
          </button>
          <button
            className="recording-action recording-stop"
            onClick={() => finishRecording(false)}
            type="button"
          >
            Terminar
          </button>
        </div>
      </form>
    </div>
  );
});

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function WaveBars({ count, levels }: { count: number; levels?: number[] }) {
  return Array.from({ length: count }, (_, index) => (
    <i
      key={index}
      style={{
        height:
          (levels
            ? 3 + Math.pow(levels[index] ?? 0, 0.82) * 29
            : 7 + ((index * 11 + 13) % 19)) + "px",
        opacity: levels
          ? 0.28 + Math.pow(levels[index] ?? 0, 0.7) * 0.72
          : undefined,
      }}
    />
  ));
}

function PhotoIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="3.5"
        y="5"
        width="17"
        height="14"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="9" cy="10" r="1.6" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="m5.5 17 4.4-4 3.2 2.8 2.3-2 3.1 3.2"
        stroke="currentColor"
        strokeWidth="1.5"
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
        x="8.5"
        y="3.5"
        width="7"
        height="11"
        rx="3.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 19V5M6.5 10.5 12 5l5.5 5.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 7 8 5-8 5V7Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 7h3v10H8zm5 0h3v10h-3z" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m7 7 10 10M17 7 7 17"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
