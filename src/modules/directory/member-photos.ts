import { getSupabaseClient } from "@/lib/supabase";
import {
  clearPhotos,
  readPhotos,
  writePhotos,
  type MemberPhoto,
} from "./directory-db";

/**
 * 교인 사진
 * 명단에는 사진이 있는지만 담겨 오고, 사진은 화면에 보이는 분의 것만 따로 받습니다.
 * 받은 사진은 그 명단을 쓰는 동안만 보관하고, 명단을 새로 받으면 함께 지웁니다.
 */

/** 거의 동시에 보이기 시작한 사진을 한 번에 묶어 부르는 시간 */
const GATHER_MS = 30;
const MAX_PER_CALL = 24;

const photos = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();
let queue = new Map<string, (url: string | null) => void>();

let version = 0;
const listeners = new Set<() => void>();

/** 명단을 새로 받을 때마다 바뀌는 번호. 화면의 사진을 다시 확인할 때 씁니다 */
export function getPhotoVersion(): number {
  return version;
}

export function subscribePhotoVersion(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function peekMemberPhoto(id: string): string | null {
  return photos.get(id) ?? null;
}

/** 지금까지 받은 사진을 모두 버립니다. next 는 명단과 함께 온 사진입니다 */
export async function resetMemberPhotos(next: MemberPhoto[] = []) {
  photos.clear();
  pending.clear();
  queue = new Map();
  for (const { id, url } of next) photos.set(id, url);
  version += 1;
  listeners.forEach((listener) => listener());
  await clearPhotos();
  if (next.length > 0) await writePhotos(next);
}

export function loadMemberPhoto(
  token: string,
  id: string
): Promise<string | null> {
  const ready = photos.get(id);
  if (ready) return Promise.resolve(ready);
  const waiting = pending.get(id);
  if (waiting) return waiting;

  const promise = new Promise<string | null>((resolve) => {
    if (queue.size === 0) window.setTimeout(() => void flush(token), GATHER_MS);
    queue.set(id, resolve);
  });
  pending.set(id, promise);
  return promise;
}

async function flush(token: string) {
  const batch = queue;
  if (batch.size === 0) return;
  queue = new Map();
  const startedAt = version;

  const deliver = (ids: string[], list: MemberPhoto[]) => {
    // 받는 동안 명단이 바뀌었거나 인증이 풀렸으면 이 사진은 쓰지 않습니다
    const fresh = startedAt === version;
    const byId = new Map(list.map((photo) => [photo.id, photo.url]));
    for (const id of ids) {
      const url = (fresh && byId.get(id)) || null;
      if (url) photos.set(id, url);
      if (fresh) pending.delete(id);
      batch.get(id)?.(url);
    }
    return fresh;
  };

  const ids = Array.from(batch.keys());
  const saved = await readPhotos(ids);
  const savedIds = new Set(saved.map((photo) => photo.id));
  deliver([...savedIds], saved);

  const missing = ids.filter((id) => !savedIds.has(id));
  const calls: Promise<void>[] = [];
  for (let i = 0; i < missing.length; i += MAX_PER_CALL) {
    const part = missing.slice(i, i + MAX_PER_CALL);
    calls.push(
      fetchPhotos(token, part).then(async (list) => {
        if (deliver(part, list) && list.length > 0) await writePhotos(list);
      })
    );
  }
  await Promise.all(calls);
}

async function fetchPhotos(
  token: string,
  ids: string[]
): Promise<MemberPhoto[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("yoram_get_photos", {
    p_token: token,
    p_ids: ids,
  });
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((r: Record<string, unknown>) =>
    typeof r.photo_url === "string" && r.photo_url
      ? [{ id: String(r.id ?? ""), url: r.photo_url }]
      : []
  );
}
