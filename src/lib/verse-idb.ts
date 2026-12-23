/**
 * 올 한해의 말씀 로컬 보관소 (IndexedDB)
 * - 교회 서버 DB 용량을 0MB로 유지하기 위해 성도 스마트폰 내부에만 저장합니다.
 */

const DB_NAME = "church-yoram-verse-db";
const DB_VERSION = 1;
const STORE_NAME = "verse-cards";
const CURRENT_KEY = "current";

/** 카드 사진에서 찾은 홈 화면용 정보 (modules/verse-card/card-look.ts) */
export interface VerseCardLook {
  /** 홈 창의 맨 위가 카드의 어디인지 (카드 높이 대비 0~1) */
  top: number;
  /** 홈 창의 왼쪽이 카드의 어디인지 (카드 너비 대비). 손으로 맞춘 카드에만 있습니다 */
  left?: number;
  /** 카드를 키우거나 줄인 배율. 손으로 맞춘 카드에만 있습니다 */
  zoom?: number;
  /** 카드의 세로/가로 비율 */
  ratio: number;
  hue: number;
  chroma: number;
}

/** 찍은 사진을 카드로 다듬은 방법 (modules/verse-card/card-photo.ts) */
export interface CardPhotoEdit {
  /** 왼쪽 위부터 시계 방향으로 카드의 네 모서리. 사진 너비·높이를 1로 봅니다 */
  corners: [CardPoint, CardPoint, CardPoint, CardPoint];
  /** 불빛의 색과 밝기를 자동으로 다듬었는지 */
  color: boolean;
  /** 손으로 고른 밝기 단계 (0이 그대로) */
  bright: number;
}

interface CardPoint {
  x: number;
  y: number;
}

export type VerseCardSource = "qr" | "gallery" | "camera" | "sample";

export interface StoredVerseCard {
  id: string;
  imageBlob: Blob;
  mimeType: string;
  source: VerseCardSource;
  sourceUrl?: string;
  savedAt: string;
  /** 다듬기 전 사진. 나중에 다시 고치거나 처음 사진으로 되돌릴 때 씁니다 */
  photo?: { original: Blob; edit: CardPhotoEdit };
  look?: VerseCardLook;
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

async function putVerseCard(record: StoredVerseCard): Promise<StoredVerseCard> {
  const db = await openVerseDb();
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

export type NewVerseCard = Pick<
  StoredVerseCard,
  "imageBlob" | "source" | "sourceUrl" | "photo"
>;

export async function saveVerseCard(
  params: NewVerseCard
): Promise<StoredVerseCard> {
  return putVerseCard({
    id: CURRENT_KEY,
    imageBlob: params.imageBlob,
    mimeType: params.imageBlob.type || "image/png",
    source: params.source,
    sourceUrl: params.sourceUrl,
    photo: params.photo,
    savedAt: new Date().toISOString(),
  });
}

/** 같은 카드의 홈 화면용 정보만 바꿔 저장합니다. */
export async function saveVerseCardLook(
  record: StoredVerseCard,
  look: VerseCardLook
): Promise<StoredVerseCard> {
  return putVerseCard({ ...record, look });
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
