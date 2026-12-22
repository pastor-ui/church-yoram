import React from "react";

export interface ToastProps {
  /** 비어 있으면 아무것도 보이지 않습니다 */
  message: string;
}

/** 하단 메뉴 바로 위에 잠깐 떠 있는 안내 */
export function Toast({ message }: ToastProps) {
  if (!message) return null;
  return (
    <p
      role="status"
      className="fixed z-40 bottom-24 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[448px] rounded-2xl bg-ink text-white px-4 py-3 text-base font-semibold text-center"
    >
      {message}
    </p>
  );
}
