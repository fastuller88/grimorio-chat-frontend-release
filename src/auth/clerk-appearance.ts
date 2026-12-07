export const clerkAppearance = {
  variables: {
    colorPrimary: "var(--ink)",
    colorBackground: "var(--surface-solid)",
    colorForeground: "var(--ink)",
    colorMutedForeground: "var(--muted)",
    colorInputBackground: "var(--paper)",
    colorInputText: "var(--ink)",
    borderRadius: "12px",
    fontFamily: "var(--sans)",
  },
  elements: {
    rootBox: { width: "100%" },
    cardBox: { width: "100%", boxShadow: "none" },
    card: {
      width: "100%",
      boxShadow: "none",
      border: "1px solid var(--line)",
      background: "var(--surface-solid)",
    },
    header: { display: "none" },
    socialButtonsBlockButton: { display: "none" },
    dividerRow: { display: "none" },
    footer: { display: "none" },
    formButtonPrimary: {
      background: "var(--ink)",
      color: "var(--inverse-ink)",
    },
  },
} as const;
