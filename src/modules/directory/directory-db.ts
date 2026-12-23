/** 요람 명단과 사진을 잠시 담아 두는 휴대폰 안의 보관함 (IndexedDB) */

const DB_NAME = "church-yoram-directory-cache-v1";
/** 2: 명단에서 사진을 떼어 냄. 사진이 모두 담긴 예전 보관함은 지우고 새로 만듭니다 */
const DB_VERSION = 2;
const ENTRIES = "entries";
const PHOTOS = "photos";

export interface CacheEntry<T> {
  key: string;
  data: T;
  fetchedAt: number;
}

export interface MemberPhoto {
  id: string;
  url: string;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of Array.from(db.objectStoreNames)) {
          db.deleteObjectStore(name);
        }
        db.createObjectStore(ENTRIES, { keyPath: "key" });
        db.createObjectStore(PHOTOS, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** 보관함을 쓸 수 없는 휴대폰에서도 요람은 열려야 하므로, 실패하면 조용히 넘어갑니다 */
async function withStores(
  mode: IDBTransactionMode,
  work: (entries: IDBObjectStore, photos: IDBObjectStore) => void
): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([ENTRIES, PHOTOS], mode);
      work(tx.objectStore(ENTRIES), tx.objectStore(PHOTOS));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
  db.close();
}

export async function readEntry<T>(key: string): Promise<CacheEntry<T> | null> {
  let entry: CacheEntry<T> | null = null;
  await withStores("readonly", (entries) => {
    const req = entries.get(key);
    req.onsuccess = () => {
      entry = (req.result as CacheEntry<T> | undefined) ?? null;
    };
  });
  return entry;
}

export function writeEntry<T>(entry: CacheEntry<T>): Promise<void> {
  return withStores("readwrite", (entries) => {
    entries.put(entry);
  });
}

export async function readPhotos(ids: string[]): Promise<MemberPhoto[]> {
  const found: MemberPhoto[] = [];
  await withStores("readonly", (_, photos) => {
    for (const id of ids) {
      const req = photos.get(id);
      req.onsuccess = () => {
        if (req.result) found.push(req.result as MemberPhoto);
      };
    }
  });
  return found;
}

export function writePhotos(list: MemberPhoto[]): Promise<void> {
  return withStores("readwrite", (_, photos) => {
    for (const photo of list) photos.put(photo);
  });
}

export function clearPhotos(): Promise<void> {
  return withStores("readwrite", (_, photos) => {
    photos.clear();
  });
}

export function clearAll(): Promise<void> {
  return withStores("readwrite", (entries, photos) => {
    entries.clear();
    photos.clear();
  });
}
