"use client";

import { useEffect, useState } from "react";
import type { YoramBootstrapData } from "./types";
import { fetchYoramConfig } from "./yoram-config";

const REFRESH_INTERVAL_MS = 60_000;

let latest: YoramBootstrapData | null = null;
let latestAt = 0;
let inFlight: Promise<YoramBootstrapData | null> | null = null;

function refresh(): Promise<YoramBootstrapData | null> {
  if (latest && Date.now() - latestAt < REFRESH_INTERVAL_MS) {
    return Promise.resolve(latest);
  }
  inFlight ??= fetchYoramConfig()
    .then((config) => {
      if (config) {
        latest = config;
        latestAt = Date.now();
      }
      return config;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** 내용이 같으면 기존 값을 그대로 써서 화면(특히 주보 PDF)을 다시 그리지 않게 합니다. */
export function keepIfSame<T>(current: T, next: T): T {
  return JSON.stringify(current) === JSON.stringify(next) ? current : next;
}

/**
 * 미리 만들어 둔 화면을 먼저 보여 준 뒤, 뒤에서 최신 설정을 읽어 바꿉니다.
 * - 관리자가 공지나 카드를 바꾸면 페이지 갱신(5분)을 기다리지 않고 바로 보입니다.
 * - 앱을 다시 열었을 때도 확인하며, 1분 안에는 다시 읽지 않습니다.
 */
export function useFreshConfig(initial: YoramBootstrapData): YoramBootstrapData {
  const [config, setConfig] = useState(() => latest ?? initial);

  useEffect(() => {
    let active = true;
    const update = () => {
      if (document.visibilityState !== "visible") return;
      void refresh().then((next) => {
        if (active && next) setConfig((prev) => keepIfSame(prev, next));
      });
    };

    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return config;
}
