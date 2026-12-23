interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __yoramInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

/** 설치 신호를 받거나 다 썼을 때 화면에 알리는 이벤트 이름 */
export const INSTALL_PROMPT_CHANGED = "yoram-install-prompt";

/**
 * 브라우저는 "홈 화면에 추가" 신호를 첫 화면을 열 때 한 번만 보냅니다.
 * 내정보를 열기 전에 지나가 버리므로, 화면이 그려지기 전에 받아서 보관합니다.
 */
export const INSTALL_PROMPT_INIT_SCRIPT = `(function(){function set(e){window.__yoramInstallPrompt=e;window.dispatchEvent(new Event('${INSTALL_PROMPT_CHANGED}'));}window.addEventListener('beforeinstallprompt',set);window.addEventListener('appinstalled',function(){set(null);});})();`;
