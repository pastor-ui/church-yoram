"use client";

import { useSyncExternalStore } from "react";
import { INSTALL_PROMPT_CHANGED } from "@/lib/install-prompt";

function subscribe(onChange: () => void) {
  window.addEventListener(INSTALL_PROMPT_CHANGED, onChange);
  return () => window.removeEventListener(INSTALL_PROMPT_CHANGED, onChange);
}

/** 지금 이 브라우저에서 바로 설치할 수 있으면 설치 창을 여는 함수, 아니면 null */
export function useInstallPrompt(): (() => Promise<boolean>) | null {
  const event = useSyncExternalStore(
    subscribe,
    () => window.__yoramInstallPrompt ?? null,
    () => null
  );
  if (!event) return null;

  return async () => {
    // 한 번 쓴 신호는 다시 쓸 수 없습니다
    window.__yoramInstallPrompt = null;
    await event.prompt();
    const { outcome } = await event.userChoice;
    window.dispatchEvent(new Event(INSTALL_PROMPT_CHANGED));
    return outcome === "accepted";
  };
}
