"use client";

import React, { useEffect, useState } from "react";
import { useLinkStatus } from "next/link";
import { Loader2 } from "lucide-react";

const SPINNER_DELAY_MS = 120;

export interface LinkPendingProps {
  className?: string;
  children: React.ReactNode;
}

/**
 * <Link> 안에서만 씁니다. 다음 화면이 늦어지면 children 자리에 돌아가는 표시를 보여 줍니다.
 * - 바로 열리는 화면에서는 깜빡이지 않도록 잠깐 기다렸다가 나타납니다.
 */
export function LinkPending({ className = "", children }: LinkPendingProps) {
  const { pending } = useLinkStatus();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!pending) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), SPINNER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  return visible ? (
    <Loader2
      role="status"
      aria-label="화면을 여는 중"
      className={`animate-spin ${className}`}
    />
  ) : (
    children
  );
}
