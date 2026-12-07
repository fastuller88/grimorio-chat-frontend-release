import { ClerkProvider } from "@clerk/react";
import { esES } from "@clerk/localizations";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./app/app";
import { ConfigurationRequired } from "./app/configuration-required";
import { ClerkAuthBridge, TestAuthProvider } from "./auth/auth-context";
import { ThemeProvider } from "./theme/theme";
import "@fontsource-variable/newsreader";
import "./styles/prototype.css";
import "./styles/application.css";

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
document.documentElement.dataset.conversationTypography = "newsreader";
const application = (
  <ThemeProvider>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </ThemeProvider>
);

const root = createRoot(document.getElementById("root")!);

if (__GRIMORIO_TEST_AUTH__) {
  root.render(
    <StrictMode>
      <TestAuthProvider>{application}</TestAuthProvider>
    </StrictMode>,
  );
} else if (publishableKey) {
  root.render(
    <StrictMode>
      <ClerkProvider
        localization={esES}
        publishableKey={publishableKey}
        signInFallbackRedirectUrl="/"
        signInUrl="/login"
        signUpFallbackRedirectUrl="/"
        signUpUrl="/aceptar-invitacion"
      >
        <ClerkAuthBridge>{application}</ClerkAuthBridge>
      </ClerkProvider>
    </StrictMode>,
  );
} else {
  root.render(
    <ThemeProvider>
      <ConfigurationRequired />
    </ThemeProvider>,
  );
}
