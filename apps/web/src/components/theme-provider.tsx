"use client";

import { createContext, useContext, useEffect, useState, useMemo } from "react";

export type Theme = "system" | "light" | "dark" | "yellow" | "cyberpunk";

interface ThemeContextType {
  theme: Theme;
  actualTheme: Exclude<Theme, "system">; // The resolved theme when system is chosen
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "decanty-ui-theme",
}: {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
}) {
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [actualTheme, setActualTheme] = useState<Exclude<Theme, "system">>("light");

  useEffect(() => {
    const savedTheme = localStorage.getItem(storageKey) as Theme | null;
    if (savedTheme) {
        setThemeState(savedTheme);
    }
  }, [storageKey]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark", "yellow", "cyberpunk");
    root.removeAttribute("data-theme");

    let resolvedTheme = theme;

    if (theme === "system") {
      resolvedTheme = window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }

    setActualTheme(resolvedTheme as Exclude<Theme, "system">);
    root.setAttribute("data-theme", resolvedTheme);
    
    // Optional Tailwind dark mode fallback support
    if (resolvedTheme === 'dark' || resolvedTheme === 'cyberpunk') {
        root.classList.add('dark');
    }

  }, [theme]);

  // Listen for system theme changes if set to system
  useEffect(() => {
      if (theme !== "system") return;
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      const handler = (e: MediaQueryListEvent) => {
          const newTheme = e.matches ? "dark" : "light";
          setActualTheme(newTheme);
          const root = window.document.documentElement;
          root.setAttribute("data-theme", newTheme);
          if (newTheme === 'dark') {
              root.classList.add('dark');
          } else {
              root.classList.remove('dark');
          }
      };
      
      mediaQuery.addEventListener("change", handler);
      return () => mediaQuery.removeEventListener("change", handler);
  }, [theme]);


  const setTheme = (newTheme: Theme) => {
    localStorage.setItem(storageKey, newTheme);
    setThemeState(newTheme);
  };

  const value = useMemo(
    () => ({
      theme,
      actualTheme,
      setTheme,
    }),
    [theme, actualTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}

// In Next.js, we need a small script to inject the theme before React hydrate 
// to prevent FOUC (Flash of Unstyled Content).
export const ThemeInitScript = () => {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `
          try {
            let theme = localStorage.getItem('decanty-ui-theme') || 'system';
            let actualTheme = theme;
            if (theme === 'system') {
              actualTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
            }
            document.documentElement.setAttribute('data-theme', actualTheme);
            if (actualTheme === 'dark' || actualTheme === 'cyberpunk') {
              document.documentElement.classList.add('dark');
            }
          } catch (e) {}
        `,
      }}
    />
  );
};
