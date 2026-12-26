/**
 * 구글 드라이브 주보 폴더 조회 공용 서버 유틸리티
 * - Google Drive API v3는 API 키(비로그인) 기반 files.get 요청에서 parents 필드를 생략하므로,
 *   파일 소속 검증도 반드시 files.list ('folderId' in parents) 기준으로 수행해야 합니다.
 * - 연결한 폴더 안에 "2026년 주보", "2027년 주보"처럼 연도로 시작하는 폴더가 있으면
 *   가장 최근 두 해의 폴더에서 주보를 읽습니다(해가 바뀌어도 다시 연결할 필요 없음).
 *   지난 주보만 연도 폴더로 치워 두고 새 주보는 바로 올리는 교회도 있으므로,
 *   연결한 폴더와 연도 폴더 가운데 더 최근 주보가 있는 쪽을 씁니다.
 */

export interface DriveBulletinFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
}

export interface DriveListResult {
  ok: boolean;
  status: number;
  reason?: "drive_auth_error" | "drive_permission_error" | "drive_not_found" | "drive_api_error" | "network_error";
  message?: string;
  files: DriveBulletinFile[];
}

const BULLETIN_FILE_QUERY =
  "(mimeType = 'application/pdf' or mimeType contains 'image/')";
const FOLDER_QUERY = "mimeType = 'application/vnd.google-apps.folder'";
const RECENT_YEAR_FOLDERS = 2;

function inParents(folderId: string): string {
  return `'${folderId.replace(/'/g, "\\'")}' in parents`;
}

/** "2027년 주보"처럼 연도로 시작하는 폴더만 골라 최근 연도부터 돌려줍니다. */
export function pickRecentYearFolders(
  folders: Pick<DriveBulletinFile, "id" | "name">[]
): string[] {
  return folders
    .map((f) => ({ id: f.id, year: Number(f.name.match(/^\s*(20\d{2})(?!\d)/)?.[1]) }))
    .filter((f) => f.year > 0)
    .sort((a, b) => b.year - a.year)
    .slice(0, RECENT_YEAR_FOLDERS)
    .map((f) => f.id);
}

export async function listDriveFolderBulletins(
  folderId: string,
  apiKey: string,
  keepWeeks: number
): Promise<DriveListResult> {
  const pageSize = Math.min(100, Math.max(keepWeeks * 6, 30));
  const [direct, folders] = await Promise.all([
    listDriveFiles(
      `${inParents(folderId)} and trashed = false and ${BULLETIN_FILE_QUERY}`,
      apiKey,
      pageSize
    ),
    listDriveFiles(
      `${inParents(folderId)} and trashed = false and ${FOLDER_QUERY}`,
      apiKey,
      100
    ),
  ]);

  if (!direct.ok) return direct;
  if (!folders.ok) return folders;

  const yearFolderIds = pickRecentYearFolders(folders.files);
  if (yearFolderIds.length === 0) return direct;

  // API 키(비로그인) 조회는 한 요청에 폴더를 둘 이상 묶으면 403으로 거절되므로 폴더마다 따로 읽습니다.
  const perYear = await Promise.all(
    yearFolderIds.map((id) =>
      listDriveFiles(
        `${inParents(id)} and trashed = false and ${BULLETIN_FILE_QUERY}`,
        apiKey,
        pageSize
      )
    )
  );
  const readable = perYear.filter((r) => r.ok);
  if (readable.length === 0) return perYear[0];

  const byYear: DriveListResult = {
    ok: true,
    status: 200,
    files: readable
      .flatMap((r) => r.files)
      .sort((a, b) => b.modifiedTime.localeCompare(a.modifiedTime))
      .slice(0, pageSize),
  };
  return hasNewerBulletin(direct.files, byYear.files) ? direct : byYear;
}

/** a 쪽의 주보가 더 최근인지. PDF가 하나라도 있으면 PDF끼리만 견줍니다(함께 둔 사진에 밀리지 않도록). */
export function hasNewerBulletin(
  a: DriveBulletinFile[],
  b: DriveBulletinFile[]
): boolean {
  const pdfOnly = [...a, ...b].some((f) => f.mimeType === "application/pdf");
  const newest = (files: DriveBulletinFile[]) =>
    files
      .filter((f) => !pdfOnly || f.mimeType === "application/pdf")
      .reduce((max, f) => (f.modifiedTime > max ? f.modifiedTime : max), "");
  return newest(a) > newest(b);
}

async function listDriveFiles(
  q: string,
  apiKey: string,
  pageSize: number
): Promise<DriveListResult> {
  try {
    const params = new URLSearchParams({
      q,
      orderBy: "modifiedTime desc",
      pageSize: String(pageSize),
      fields: "files(id,name,mimeType,modifiedTime,size)",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      key: apiKey,
    });

    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      {
        method: "GET",
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 120 },
      }
    );

    if (!res.ok) {
      if (res.status === 400 || res.status === 401) {
        return {
          ok: false,
          status: res.status,
          reason: "drive_auth_error",
          message: "Google Drive API 키 오류입니다. 서버 키 설정을 확인해 주세요.",
          files: [],
        };
      }
      if (res.status === 403) {
        return {
          ok: false,
          status: res.status,
          reason: "drive_permission_error",
          message:
            "구글 드라이브 폴더 접근 권한이 없습니다. 폴더 공유를 '링크가 있는 모든 사용자 보기 가능'으로 설정해 주세요.",
          files: [],
        };
      }
      if (res.status === 404) {
        return {
          ok: false,
          status: res.status,
          reason: "drive_not_found",
          message: "연결된 구글 드라이브 주보 폴더를 찾을 수 없습니다.",
          files: [],
        };
      }
      return {
        ok: false,
        status: res.status,
        reason: "drive_api_error",
        message: `구글 드라이브 조회 오류 (HTTP ${res.status})`,
        files: [],
      };
    }

    const json = (await res.json()) as { files?: DriveBulletinFile[] };
    const files = Array.isArray(json.files) ? json.files : [];
    return {
      ok: true,
      status: 200,
      files,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      reason: "network_error",
      message: "구글 드라이브 서버와 통신하지 못했습니다.",
      files: [],
    };
  }
}
