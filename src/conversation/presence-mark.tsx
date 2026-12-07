export function PresenceMark({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      className={compact ? "abstract-presence-mark" : undefined}
      viewBox="0 0 32 32"
      fill="none"
    >
      <path
        className="warm"
        d="M7.5 21c3.5-3 3.1-7 5.7-9.8 2.6-2.8 5.1-2.2 6.5 0 1.7 2.8-.3 5.4-2.5 7.6-1.4 1.5-.7 3.7 1.3 5.3"
        stroke="currentColor"
        strokeWidth="1.55"
      />
      <path
        className="warm"
        d="M10.8 24.2c-1.8-3.4-.3-7 2.7-8.9 2.5-1.6 3.7-3.9 2.5-6.5"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        className="precise"
        d="m20 7.8 5 3.4-1.5 4 3.5 3-2.8 4.8"
        stroke="currentColor"
        strokeWidth="1.15"
      />
      <path
        className="precise"
        d="m25 11.2-3.5 3.1 1.9 3.7-3.1 3.2"
        stroke="currentColor"
        strokeWidth="1.05"
      />
      <circle
        className="core"
        cx="16.7"
        cy="16.4"
        r="1.9"
        fill="currentColor"
      />
    </svg>
  );
}

export function SageSigil() {
  return (
    <div className="sage-sigil" aria-hidden="true">
      <svg viewBox="0 0 28 28" fill="none">
        <circle
          cx="14"
          cy="14"
          r="10.5"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M14 7.5v13M9.5 12c3.1.2 4.6 1.8 4.6 4.9M18.9 9.2c-2.9.2-4.5 1.8-4.7 4.8"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
