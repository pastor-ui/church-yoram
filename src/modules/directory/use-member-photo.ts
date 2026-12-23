"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { useYoramAuth } from "@/modules/auth";
import {
  getPhotoVersion,
  loadMemberPhoto,
  peekMemberPhoto,
  subscribePhotoVersion,
} from "./member-photos";

/** 빠르게 넘겨 지나가는 분의 사진은 받지 않도록, 이만큼 머물러야 받습니다 */
const SETTLE_MS = 120;

/** ref 자리가 화면에 보일 때(조금 아래까지) 그분의 사진을 받아 옵니다 */
export function useMemberPhoto(
  ref: RefObject<HTMLElement | null>,
  id: string,
  hasPhoto: boolean
): string | null {
  const { token } = useYoramAuth();
  const version = useSyncExternalStore(
    subscribePhotoVersion,
    getPhotoVersion,
    () => 0
  );
  const [url, setUrl] = useState<string | null>(() => peekMemberPhoto(id));

  useEffect(() => {
    const target = ref.current;
    if (!hasPhoto || !token || !target) return;
    const ready = peekMemberPhoto(id);
    if (ready) {
      setUrl(ready);
      return;
    }

    let active = true;
    let timer = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        window.clearTimeout(timer);
        if (!entries[entries.length - 1].isIntersecting) return;
        timer = window.setTimeout(() => {
          void loadMemberPhoto(token, id).then((next) => {
            // 받지 못했으면 다시 보일 때 한 번 더 받아 봅니다
            if (!active || !next) return;
            setUrl(next);
            observer.disconnect();
          });
        }, SETTLE_MS);
      },
      { rootMargin: "200px 0px" }
    );
    observer.observe(target);
    return () => {
      active = false;
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [ref, id, hasPhoto, token, version]);

  return hasPhoto ? url : null;
}
