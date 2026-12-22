/** 말씀카드에서 뽑은 색을 화면 전체에 입힙니다. (값의 쓰임은 globals.css 참고) */

const STORAGE_KEY = "yoram-card-theme";

/** 첫 화면이 그려지기 전에 저장된 색을 먼저 입혀, 색이 바뀌며 깜빡이지 않게 합니다. */
export const CARD_THEME_INIT_SCRIPT = `(function(){try{var t=(localStorage.getItem('${STORAGE_KEY}')||'').split(',');if(t.length===2&&!isNaN(+t[0])&&!isNaN(+t[1])){var s=document.documentElement.style;s.setProperty('--card-h',t[0]);s.setProperty('--card-c',t[1]);}}catch(e){}})();`;

export function applyCardTheme(
  theme: { hue: number; chroma: number } | null
): void {
  const { style } = document.documentElement;
  if (theme) {
    style.setProperty("--card-h", String(theme.hue));
    style.setProperty("--card-c", String(theme.chroma));
  } else {
    style.removeProperty("--card-h");
    style.removeProperty("--card-c");
  }
  try {
    if (theme) {
      window.localStorage.setItem(STORAGE_KEY, `${theme.hue},${theme.chroma}`);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // 저장소를 못 쓰면 이번 화면에만 적용됩니다
  }
}
