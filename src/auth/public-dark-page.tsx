import { useEffect, type ReactNode } from "react";
import { useTheme } from "../theme/theme";

export function PublicDarkPage({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  useEffect(() => {
    document.documentElement.dataset.theme = "dark";
    return () => {
      document.documentElement.dataset.theme = theme;
    };
  }, [theme]);
  return children;
}
