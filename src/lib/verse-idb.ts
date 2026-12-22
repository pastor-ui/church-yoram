/**
 * 올 한해의 말씀 로컬 보관소 (IndexedDB)
 * - 교회 서버 DB 용량을 0MB로 유지하기 위해 성도 스마트폰 내부에만 저장합니다.
 */

const DB_NAME = "church-yoram-verse-db";
const DB_VERSION = 1;
const STORE_NAME = "verse-cards";
const CURRENT_KEY = "current";

export interface StoredVerseCard {
  id: string;
  imageBlob: Blob;
  mimeType: string;
  source: "qr" | "gallery";
  sourceUrl?: string;
  savedAt: string;
}

function openVerseDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("이 브라우저에서는 로컬 말씀카드 보관이 지원되지 않습니다."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("말씀카드 저장소를 열지 못했습니다."));
  });
}

export async function saveVerseCard(params: {
  imageBlob: Blob;
  source: "qr" | "gallery";
  sourceUrl?: string;
}): Promise<StoredVerseCard> {
  const db = await openVerseDb();
  const record: StoredVerseCard = {
    id: CURRENT_KEY,
    imageBlob: params.imageBlob,
    mimeType: params.imageBlob.type || "image/png",
    source: params.source,
    sourceUrl: params.sourceUrl,
    savedAt: new Date().toISOString(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve(record);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("말씀카드를 저장하지 못했습니다."));
    };
  });
}

export async function loadVerseCard(): Promise<StoredVerseCard | null> {
  try {
    const db = await openVerseDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(CURRENT_KEY);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredVerseCard | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteVerseCard(): Promise<void> {
  const db = await openVerseDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.delete(CURRENT_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("말씀카드를 삭제하지 못했습니다."));
    };
  });
}
