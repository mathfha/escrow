import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";

const STORAGE_KEY = "escrow-theme";

function readInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  const queryTheme = new URLSearchParams(window.location.search).get("theme");
  if (queryTheme === "dark" || queryTheme === "light") return queryTheme;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Storage dapat diblokir pada mode privat browser.
  }
  return "dark";
}

function suppressTransitionsBriefly() {
  const style = document.createElement("style");
  style.textContent = "*,*::before,*::after{transition:none !important;}";
  document.head.appendChild(style);
  void window.getComputedStyle(document.body).opacity;
  window.requestAnimationFrame(() => {
    style.remove();
  });
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    suppressTransitionsBriefly();
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Abaikan jika penyimpanan lokal tidak tersedia.
      }
      return next;
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}
