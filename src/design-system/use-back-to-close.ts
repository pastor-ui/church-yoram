"use client";

import { useEffect, useRef } from "react";

/**
 * 휴대폰의 "뒤로 가기"로 열린 창을 닫습니다.
 *
 * 창이 하나라도 열려 있는 동안 방문 기록에 표시된 칸 하나를 얹어 두고,
 * 뒤로 가기로 그 칸이 빠지면 맨 위의 창을 닫습니다. 창을 닫기 버튼으로 닫으면
 * 얹어 둔 칸도 함께 치웁니다. 한 창을 닫으며 다른 창을 열어도 칸은 하나로 이어집니다.
 */
const MARK = "yoramSheet";

interface OpenSheet {
  close: () => void;
}

const openSheets: OpenSheet[] = [];
let syncTimer = 0;

function syncHistory() {
  const marked = Boolean(window.history.state?.[MARK]);
  if (openSheets.length > 0 && !marked) {
    window.history.pushState({ [MARK]: true }, "");
  } else if (openSheets.length === 0 && marked) {
    window.history.back();
  }
}

function scheduleSync() {
  window.clearTimeout(syncTimer);
  syncTimer = window.setTimeout(syncHistory, 0);
}

function handlePopState() {
  if (openSheets.length === 0 || window.history.state?.[MARK]) return;
  openSheets[openSheets.length - 1].close();
  // 아래에 다른 창이 남아 있으면 칸을 다시 얹습니다
  scheduleSync();
}

export function useBackToClose(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const sheet: OpenSheet = { close: () => onCloseRef.current() };
    if (openSheets.length === 0) {
      window.addEventListener("popstate", handlePopState);
    }
    openSheets.push(sheet);
    scheduleSync();
    return () => {
      openSheets.splice(openSheets.indexOf(sheet), 1);
      if (openSheets.length === 0) {
        window.removeEventListener("popstate", handlePopState);
      }
      scheduleSync();
    };
  }, [open]);
}
