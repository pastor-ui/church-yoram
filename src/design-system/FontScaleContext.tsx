"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type FontScaleMode = "normal" | "large";

const STORAGE_KEY = "yoram-font-scale";

interface FontScaleContextValue {
  mode: FontScaleMode;
  isLarge: boolean;
  setMode: (next: FontScaleMode) => void;
  toggle: () => void;
}

const FontScaleContext = createContext<FontScaleContextValue>({
  mode: "normal",
  isLarge: false,
  setMode: () => {},
  toggle: () => {},
});

function applyFontScaleToHtml(mode: FontScaleMode) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.fontScale = mode;
}

export function FontScaleProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mode, setModeState] = useState<FontScaleMode>("normal");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const initial: FontScaleMode = saved === "large" ? "large" : "normal";
      setModeState(initial);
      applyFontScaleToHtml(initial);
    } catch {
      applyFontScaleToHtml("normal");
    }
  }, []);

  const setMode = useCallback((next: FontScaleMode) => {
    setModeState(next);
    applyFontScaleToHtml(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage quota / private mode
    }
  }, []);

  const toggle = useCallback(() => {
    setModeState((prev) => {
      const next: FontScaleMode = prev === "large" ? "normal" : "large";
      applyFontScaleToHtml(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return (
    <FontScaleContext.Provider
      value={{
        mode,
        isLarge: mode === "large",
        setMode,
        toggle,
      }}
    >
      {children}
    </FontScaleContext.Provider>
  );
}

export function useFontScale() {
  return useContext(FontScaleContext);
}
